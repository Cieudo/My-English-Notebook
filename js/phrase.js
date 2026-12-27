import {supabase,requireUser,setupCommon,showToast,traduz} from "./supabase.js";
import {speak} from "./pronunciation.js";
import {phrases} from "./phrases.js";
setupCommon();
const user=await requireUser();
const box=document.querySelector("#phrase");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza"}).format(new Date());
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const check=r=>{if(r.error)throw r.error;return r;};
const find=async()=>check(await supabase.from("phrase_days").select("data").eq("user_id",user.id).eq("day",today).maybeSingle()).data?.data;
let level="beginner";

async function load(){
  level=check(await supabase.from("profiles").select("level").eq("id",user.id).single()).data.level||level;
  const saved=await find();
  if(saved)return saved;
  const {count}=check(await supabase.from("phrase_days").select("day",{count:"exact",head:true}).eq("user_id",user.id));
  const [en,pt]=phrases[level][count%phrases[level].length];
  const {error}=await supabase.from("phrase_days").insert({day:today,data:{en,pt,level,choice:null}});
  if(error&&error.code!=="23505")throw error;
  return find();
}
function slow(text){
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text);u.lang="en-US";u.rate=.5;
  u.voice=speechSynthesis.getVoices().find(v=>v.lang==="en-US")||null;
  speechSynthesis.speak(u);
}
function show(d){
  const done=d.choice!==null;
  const others=mix(phrases[d.level].map(p=>p[1]).filter(p=>p!==d.pt)).slice(0,3);
  box.innerHTML=`<p class="muted">Ouça e escolha a tradução</p><div class="account"><button class="btn primary" id="play">🔊 Ouvir</button><button class="btn secondary" id="slow">🐢 Lento</button>${done?"":'<button class="btn ghost" id="reveal">Mostrar texto</button>'}</div><h2 id="text" ${done?"":"hidden"}>${esc(d.en)}</h2>${done
    ?`<p>${d.choice===d.pt?"Você acertou! ✅":`Você marcou: ${esc(d.choice)}`}</p><p><strong>${esc(d.pt)}</strong></p><h3>Monte a frase</h3><p id="built" class="daily-example"></p><div class="account" id="chips"></div>`
    :`<div class="options">${mix([d.pt,...others]).map(o=>`<button class="btn secondary full" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>`}`;
  box.querySelector("#play").onclick=()=>speak(d.en);
  box.querySelector("#slow").onclick=()=>slow(d.en);
  if(done)return build(d.en);
  box.querySelector("#reveal").onclick=()=>{box.querySelector("#text").hidden=false;};
  const buttons=box.querySelectorAll("[data-o]");
  buttons.forEach(b=>b.onclick=async()=>{
    buttons.forEach(o=>o.disabled=true);
    const next={...d,choice:b.dataset.o};
    const {error}=await supabase.from("phrase_days").update({data:next}).eq("user_id",user.id).eq("day",today);
    if(error){showToast(traduz(error),"error");buttons.forEach(o=>o.disabled=false);return;}
    show(next);
  });
}
function build(sentence){
  const words=sentence.split(" "),picked=[];
  const built=box.querySelector("#built"),chips=box.querySelector("#chips");
  const draw=order=>{
    picked.length=0;built.textContent="Toque nas palavras na ordem certa.";chips.innerHTML="";
    order.forEach(w=>{
      const b=document.createElement("button");b.className="btn secondary";b.textContent=w;chips.append(b);
      b.onclick=()=>{
        picked.push(w);b.remove();built.textContent=picked.join(" ");
        if(picked.length<words.length)return;
        const ok=picked.join(" ")===sentence;
        built.textContent+=ok?" ✅":" ❌";
        const again=document.createElement("button");again.className="btn ghost";again.textContent=ok?"Praticar de novo":"Tentar de novo";
        again.onclick=()=>draw(mix([...words]));chips.append(again);
      };
    });
  };
  draw(mix([...words]));
}
try{show(await load());}catch(error){box.textContent=traduz(error);console.error(error);}
