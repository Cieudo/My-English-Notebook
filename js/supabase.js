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
export function setupCommon(){if(!document.querySelector("#toast-container")){const host=document.createElement("div");host.id="toast-container";host.setAttribute("aria-live","polite");host.setAttribute("aria-atomic","true");document.body.appendChild(host);}const toggle=document.querySelector("#theme-toggle");const saved=localStorage.getItem("men-theme");if(saved==="dark")document.body.classList.add("dark");toggle?.addEventListener("click",()=>{document.body.classList.toggle("dark");localStorage.setItem("men-theme",document.body.classList.contains("dark")?"dark":"light");});document.querySelector("#logout")?.addEventListener("click",async()=>{await supabase.auth.signOut();location.href="login.html";});}
