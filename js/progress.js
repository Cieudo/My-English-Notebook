import {supabase,requireUser,traduz} from "./supabase.js";
import {speak} from "./pronunciation.js";
const user=await requireUser();
const box=document.querySelector("#progress");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const bar=(label,value,max,text)=>`<div class="bar"><span>${label}</span><div><i style="width:${max?value/max*100:0}%"></i></div><b>${text}</b></div>`;
const [w,e,f]=await Promise.all([
  supabase.from("words").select("*").eq("user_id",user.id).order("created_at"),
  supabase.from("exercises").select("questions,answers").eq("user_id",user.id),
  supabase.from("phrase_days").select("data").eq("user_id",user.id)
]);
const error=w.error||e.error||f.error;
if(error)box.textContent=traduz(error);
else{
  // Para reforçar: primeiro as erradas na revisão, depois as mais antigas em "Aprendendo".
  const missed=x=>x.review_due&&x.review_streak===0?0:1;
  const weak=w.data.filter(x=>x.mastery_level==="learning").sort((a,b)=>missed(a)-missed(b)).slice(0,5);
  const weeks=[5,4,3,2,1,0].map(n=>({n,total:w.data.filter(x=>Math.floor((Date.now()-new Date(x.created_at))/6048e5)===n).length}));
  const top=Math.max(...weeks.map(x=>x.total),1);
  const rate=(label,hit,all)=>bar(label,hit,all,all?Math.round(hit/all*100)+"%":"—");
  const answered=e.data.flatMap(r=>r.answers.map((a,i)=>a===r.questions[i].a));
  const phrases=f.data.filter(r=>r.data.choice!==null);
  box.innerHTML=`<h2>Meu progresso</h2>
    <h3>Para reforçar</h3>${weak.map((x,i)=>`<div class="weak"><button class="action-btn" data-i="${i}">🔊</button><strong>${esc(x.english_word)}</strong><button class="action-btn" data-show="${esc(x.portuguese_translation)}">Ver tradução</button></div>`).join("")||"<p>Nenhuma palavra pendente. 🎉</p>"}
    <h3>Palavras salvas por semana</h3>${weeks.map(x=>bar(x.n?`há ${x.n} sem.`:"últimos 7 dias",x.total,top,x.total)).join("")}
    <h3>Acertos</h3>${rate("Exercício",answered.filter(Boolean).length,answered.length)}${rate("Frase",phrases.filter(r=>r.data.choice===r.data.pt).length,phrases.length)}`;
  box.onclick=ev=>{
    const show=ev.target.closest("[data-show]"),audio=ev.target.closest("[data-i]");
    if(show)show.textContent=show.dataset.show;
    if(audio)speak(weak[audio.dataset.i].english_word);
  };
}
