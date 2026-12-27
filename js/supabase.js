// Substitua pelos dados do seu projeto em Supabase > Project Settings > API.
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const SUPABASE_URL = "https://erckxgxbmorreupjhkhe.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_oyOHv2r0qqzBSNnhmw2tDQ_HxtYEbmR";
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export function isConfigured(){return !SUPABASE_URL.startsWith("COLE_") && !SUPABASE_ANON_KEY.startsWith("COLE_");}
export async function requireUser(){if(!isConfigured()){alert("Configure a URL e a chave pública do Supabase no arquivo js/supabase.js.");location.href="login.html";return null;}const {data:{user}}=await supabase.auth.getUser();if(!user)location.href="login.html";return user;}
export function showToast(message,type="success"){
  let host=document.querySelector("#toast-container");
  if(!host){host=document.createElement("div");host.id="toast-container";host.setAttribute("aria-live","polite");host.setAttribute("aria-atomic","true");document.body.appendChild(host);}
  const toast=document.createElement("div");
  toast.className=`toast toast-${type}`;
  toast.textContent=message;
  host.appendChild(toast);
  requestAnimationFrame(()=>toast.classList.add("show"));
  window.setTimeout(()=>{toast.classList.remove("show");window.setTimeout(()=>toast.remove(),250);},3500);
}
export function traduz(error){
  const m=error?.message||"";
  const t=[[/invalid login/i,"E-mail ou senha incorretos."],[/not confirmed/i,"Confirme seu e-mail antes de entrar."],[/already registered/i,"Este e-mail já tem conta."],[/rate limit|security purposes/i,"Muitas tentativas. Aguarde um pouco."],[/not authorized|sending/i,"Não foi possível enviar o e-mail."],[/at least 6/i,"A senha precisa ter 6 caracteres ou mais."],[/different from/i,"Use uma senha diferente da atual."],[/session missing/i,"Link expirado. Peça um novo na tela de entrada."],[/fetch/i,"Sem conexão. Verifique sua internet."]];
  return t.find(([r])=>r.test(m))?.[1]||"Algo deu errado. Tente novamente.";
}
export async function showAvatar(){
  const {data:{session}}=await supabase.auth.getSession();
  if(!session)return;
  const {data}=await supabase.from("profiles").select("name,avatar_url").eq("id",session.user.id).single();
  if(!data)return;
  document.querySelectorAll(".avatar").forEach(el=>{
    if(!data.avatar_url){el.textContent=data.name.slice(0,2).toUpperCase();return;}
    const img=new Image();img.src=data.avatar_url;img.alt="Sua foto";el.replaceChildren(img);
  });
}
export function setupCommon(){
  if(!location.pathname.endsWith("profile.html"))document.querySelectorAll(".avatar").forEach(el=>{
    el.setAttribute("role","link");el.tabIndex=0;el.title="Abrir perfil";el.style.cursor="pointer";
    el.onclick=()=>location.href="profile.html";el.onkeydown=e=>{if(e.key==="Enter")el.click();};
  });showAvatar();if(!document.querySelector("#toast-container")){const host=document.createElement("div");host.id="toast-container";host.setAttribute("aria-live","polite");host.setAttribute("aria-atomic","true");document.body.appendChild(host);}const toggle=document.querySelector("#theme-toggle");const saved=localStorage.getItem("men-theme");if(saved==="dark")document.body.classList.add("dark");toggle?.addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("men-theme",document.body.classList.contains("dark")?"dark":"light");});document.querySelector("#logout")?.addEventListener("click",async()=>{await supabase.auth.signOut();location.href="login.html";});}
