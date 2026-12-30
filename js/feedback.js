import {supabase,showToast,traduz} from "./supabase.js";
const open=document.createElement("button");
open.className="btn ghost full";open.textContent="💬 Enviar sugestão / Reportar erro";
document.querySelector(".main").append(open);
open.onclick=()=>{
  const d=document.createElement("dialog");d.className="panel news";
  d.innerHTML='<h2>Fale com a gente</h2><label>Tipo<select><option>Sugestão</option><option>Erro no site</option><option>Tradução errada</option></select></label><label>Mensagem<textarea rows="5" maxlength="1000"></textarea></label><div class="account"><button class="btn primary" data-send>Enviar</button><button class="btn ghost" data-close>Cancelar</button></div>';
  d.querySelector("[data-close]").onclick=()=>d.close();
  d.onclose=()=>d.remove();
  const send=d.querySelector("[data-send]");
  send.onclick=async()=>{
    const message=d.querySelector("textarea").value.trim();
    if(message.length<3)return showToast("Escreva sua mensagem.","error");
    send.disabled=true;
    const {error}=await supabase.from("feedback").insert({kind:d.querySelector("select").value,message});
    if(error){showToast(traduz(error),"error");send.disabled=false;return;}
    d.close();showToast("Enviado. Obrigado!");
  };
  document.body.append(d);d.showModal();
};
