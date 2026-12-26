import {supabase,requireUser,setupCommon,showToast,traduz} from "./supabase.js";
import {speak} from "./pronunciation.js";
setupCommon();
const user=await requireUser();
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const list=document.querySelector("#list");
const {data,error}=await supabase.from("user_daily").select("day,seq,word_bank(*)").order("day",{ascending:false}).order("seq",{ascending:false}).limit(100);
if(error)list.textContent=traduz(error);
else{
  list.innerHTML=data.map((r,i)=>`<div class="recent-item"><div><strong>${esc(r.word_bank.english_word)}</strong><small>${esc(r.word_bank.portuguese_translation)} · ${r.day.split("-").reverse().join("/")}</small></div><button class="action-btn" data-i="${i}">Ouvir</button></div>`).join("")||"<p>Nenhuma palavra ainda.</p>";
  list.onclick=e=>{const b=e.target.closest("[data-i]");if(b)speak(data[b.dataset.i].word_bank.english_word);};
}
