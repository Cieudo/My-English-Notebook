import {supabase,requireUser,showToast,traduz} from "./supabase.js";
const user=await requireUser();
const box=document.querySelector("#exercise"),cards=document.querySelector("#card");
const tabs=document.querySelectorAll("[data-tab]");
tabs.forEach(t=>t.onclick=()=>{
  box.hidden=t.dataset.tab!=="exercise";cards.hidden=!box.hidden;
  tabs.forEach(o=>o.className=`btn ${o===t?"primary":"secondary"}`);
});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza"}).format(new Date());
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const check=({data,error})=>{if(error)throw error;return data;};
const find=async()=>check(await supabase.from("exercises").select("*").eq("user_id",user.id).eq("day",today).maybeSingle());

// Monta 5 questões: palavras da pessoa primeiro e, se faltar, do banco do nível dela.
async function create(){
  const [history,own,profile,bank]=(await Promise.all([
    supabase.from("user_daily").select("word_bank(english_word,portuguese_translation,example_sentence)").eq("user_id",user.id),
    supabase.from("words").select("english_word,portuguese_translation,example_sentence").eq("user_id",user.id),
    supabase.from("profiles").select("level").eq("id",user.id).single(),
    supabase.from("word_bank").select("level,english_word,portuguese_translation,example_sentence").limit(1000)
  ])).map(check);
  const unique=new Map();
  const add=w=>{const k=w.english_word.toLowerCase();if(!unique.has(k))unique.set(k,w);};
  mix([...history.map(h=>h.word_bank),...own]).forEach(add);
  mix(bank.filter(w=>w.level===(profile.level||"beginner"))).forEach(add);
  const questions=mix([...unique.values()].slice(0,5)).map((w,i)=>{
    const key=i%2?"english_word":"portuguese_translation";
    const wrong=[...new Set(mix([...bank]).map(b=>b[key]))].filter(v=>v.toLowerCase()!==w[key].toLowerCase()).slice(0,3);
    const options=mix([w[key],...wrong]);
    return {q:i%2?w.portuguese_translation:w.english_word,options,a:options.indexOf(w[key]),ex:w.example_sentence};
  });
  const {error}=await supabase.from("exercises").insert({day:today,questions});
  // 23505: o exercício de hoje já foi criado em outro aparelho ou aba.
  if(error&&error.code!=="23505")throw error;
  return find();
}

const score=r=>r.answers.filter((a,i)=>a===r.questions[i].a).length;
async function finish(row){
  const past=check(await supabase.from("exercises").select("day,questions,answers").eq("user_id",user.id).order("day",{ascending:false}).limit(7));
  const text=encodeURIComponent(`Acertei ${score(row)}/${row.questions.length} no exercício de inglês de hoje! ${new URL("index.html",location.href).href}`);
  box.innerHTML=`<h2>Você acertou ${score(row)} de ${row.questions.length} 🎉</h2><p class="muted">Volte amanhã para um novo exercício.</p><div class="account"><a class="btn secondary" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${text}">Compartilhar no X</a><a class="btn secondary" target="_blank" rel="noopener" href="https://wa.me/?text=${text}">WhatsApp</a></div><h3>Últimos resultados</h3>`+past.filter(r=>r.answers.length===r.questions.length).map(r=>`<p>${r.day.split("-").reverse().join("/")}: ${score(r)}/${r.questions.length}</p>`).join("");
}
function show(row){
  const i=row.answers.length,item=row.questions[i];
  if(!item)return finish(row).catch(fail);
  box.innerHTML=`<p class="muted">Questão ${i+1} de ${row.questions.length}</p><div class="daily-word">${esc(item.q)}</div><div class="options">${item.options.map((o,n)=>`<button class="btn secondary full" data-n="${n}">${esc(o)}</button>`).join("")}</div><div id="feedback"></div>`;
  const buttons=box.querySelectorAll("[data-n]");
  buttons.forEach(b=>b.onclick=async()=>{
    buttons.forEach(o=>o.disabled=true);
    const n=Number(b.dataset.n),answers=[...row.answers,n];
    const {error}=await supabase.from("exercises").update({answers}).eq("user_id",user.id).eq("day",row.day);
    if(error){showToast(traduz(error),"error");buttons.forEach(o=>o.disabled=false);return;}
    row.answers=answers;
    buttons[item.a].classList.add("right");
    if(n!==item.a)b.classList.add("wrong");
    box.querySelector("#feedback").innerHTML=`<p>${n===item.a?"Acertou!":"Resposta certa em verde."}</p><p class="muted">${esc(item.ex)}</p><button class="btn primary full">Continuar</button>`;
    box.querySelector("#feedback button").onclick=()=>show(row);
  });
}
function fail(error){box.textContent=traduz(error);console.error(error);}
try{show(await find()||await create());}catch(error){fail(error);}
