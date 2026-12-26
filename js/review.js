import {supabase,requireUser,setupCommon,showToast,traduz} from "./supabase.js";
import {speak} from "./pronunciation.js";
setupCommon();
const user=await requireUser();
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const card=document.querySelector("#card");
const day=n=>new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza"}).format(Date.now()+n*864e5);
const {data,error}=await supabase.from("words").select("*").eq("user_id",user.id).or(`review_due.is.null,review_due.lte.${day(0)}`).order("review_due",{nullsFirst:false}).limit(10);
let i=0,hits=0;
function show(){
  const w=data[i];
  if(!w){card.innerHTML=data.length?`<h2>Rodada concluída 🎉</h2><p>Você acertou ${hits} de ${data.length}.</p>`:"<p>Nada para revisar hoje. Salve novas palavras ou volte amanhã.</p>";return;}
  card.innerHTML=`<p class="muted">${i+1} de ${data.length}</p><div class="daily-word">${esc(w.english_word)}</div><div class="account"><button class="btn secondary" id="audio">🔊 Ouvir</button><button class="btn primary" id="flip">Ver resposta</button></div>`;
  card.querySelector("#audio").onclick=()=>speak(w.english_word);
  card.querySelector("#flip").onclick=()=>{
    card.querySelector("#flip").remove();
    card.insertAdjacentHTML("beforeend",`<div class="daily-translation">${esc([w.portuguese_translation,w.meaning2].filter(Boolean).join(" / "))}</div><p>${esc(w.example_sentence)}</p><div class="account"><button class="btn secondary" data-ok="0">Errei</button><button class="btn primary" data-ok="1">Acertei</button></div>`);
    card.querySelectorAll("[data-ok]").forEach(b=>b.onclick=()=>answer(w,b.dataset.ok==="1"));
  };
}
async function answer(w,ok){
  card.querySelectorAll("[data-ok]").forEach(b=>b.disabled=true);
  const s=ok?w.review_streak+1:0;
  const {error}=await supabase.from("words").update({review_streak:s,review_due:day([1,3,7,14][Math.min(s,3)]),mastery_level:s>=3?"mastered":s===2?"known":"learning"}).eq("id",w.id);
  if(error){showToast(traduz(error),"error");card.querySelectorAll("[data-ok]").forEach(b=>b.disabled=false);return;}
  if(ok)hits++;i++;show();
}
if(error)card.textContent=traduz(error);else show();
