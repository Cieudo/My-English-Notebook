import {supabase} from "./supabase.js";
// Quem já está logado vai direto ao painel. getUser confirma a sessão no servidor.
if(!document.querySelector("#profile-form")){
  const {data:{user}}=await supabase.auth.getUser();
  if(user)location.replace("dashboard.html");
}
const button=document.querySelector("#install");
let prompt=window.installPrompt;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e;});
if(matchMedia("(display-mode: standalone)").matches||navigator.standalone)button.hidden=true;
button.onclick=async()=>{
  if(prompt){prompt.prompt();prompt=null;return;}
  let help=document.querySelector("#install-help");
  if(!help){help=document.createElement("p");help.id="install-help";help.className="muted";button.after(help);}
  help.textContent=/iphone|ipad|ipod/i.test(navigator.userAgent)?"No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.":"No menu do navegador (⋮), escolha “Instalar app” ou “Adicionar à tela inicial”.";
};
