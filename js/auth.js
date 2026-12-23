import {supabase,isConfigured,traduz,setupCommon} from "./supabase.js";
setupCommon();
const msg=document.querySelector("#message");
if(!isConfigured()&&msg)msg.textContent="Configure primeiro a URL e a chave pública do Supabase em js/supabase.js.";
const login=document.querySelector("#login-form");
login?.addEventListener("submit",async e=>{e.preventDefault();if(!isConfigured())return;const email=document.querySelector("#email").value.trim();const password=document.querySelector("#password").value;msg.textContent="Entrando...";const {error}=await supabase.auth.signInWithPassword({email,password});if(error){msg.textContent=traduz(error);return;}location.href="dashboard.html";});
const register=document.querySelector("#register-form");
register?.addEventListener("submit",async e=>{e.preventDefault();if(!isConfigured())return;const name=document.querySelector("#name").value.trim();const email=document.querySelector("#email").value.trim();const password=document.querySelector("#password").value;msg.textContent="Criando conta...";const {data,error}=await supabase.auth.signUp({email,password,options:{data:{name,level:document.querySelector("#level").value}}});if(error){msg.textContent=traduz(error);return;}if(data.user){msg.textContent="Conta criada! Se a confirmação de e-mail estiver habilitada, confirme seu endereço antes de entrar.";}});
document.querySelector("#forgot")?.addEventListener("click",async()=>{
  const email=document.querySelector("#email").value.trim();
  if(!email){msg.textContent="Digite seu e-mail acima primeiro.";return;}
  const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:new URL("reset.html",location.href).href});
  msg.textContent=error?traduz(error):"Se houver uma conta com esse e-mail, você receberá um link.";
});
document.querySelector("#reset-form")?.addEventListener("submit",async e=>{
  e.preventDefault();
  const {error}=await supabase.auth.updateUser({password:document.querySelector("#password").value});
  msg.textContent=error?traduz(error):"Senha alterada!";
});
