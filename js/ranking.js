import {supabase,requireUser,traduz} from "./supabase.js";
const user=await requireUser();
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Fortaleza"}).format(new Date());
const panel=document.createElement("section");
panel.className="panel ranking";
panel.innerHTML='<div class="rank-head"><h2>🏆 Ranking</h2><select id="period" aria-label="Período"><option value="week">Semana</option><option value="all">Geral</option></select></div><p id="pending"></p><div id="rank-list">Carregando...</div>';
document.querySelector(".stats-grid").after(panel);
const list=panel.querySelector("#rank-list");
let rows=[],all=false;

function draw(){
  const row=(r,i)=>`<div class="rank-row${r.is_me?" me":""}"><b>${["🥇","🥈","🥉"][i]||i+1+"º"}</b>${r.avatar_url?`<img src="${esc(r.avatar_url)}" alt="">`:`<i>${esc(r.name.slice(0,2).toUpperCase())}</i>`}<span>${esc(r.name)}</span><b>${r.points} pts</b></div>`;
  // Mostra os 3 primeiros e a posição da própria pessoa.
  list.innerHTML=rows.map((r,i)=>all||i<3||r.is_me?row(r,i):"").join("")||"<p>Ninguém pontuou ainda. Seja o primeiro!</p>";
  if(rows.length>3){
    const more=document.createElement("button");more.className="btn ghost";more.textContent=all?"Ver menos":"Ver todos";
    more.onclick=()=>{all=!all;draw();};list.append(more);
  }
}
async function load(){
  const {data,error}=await supabase.rpc("get_ranking",{p_week:panel.querySelector("#period").value==="week"});
  if(error){list.textContent=traduz(error);return;}
  rows=data;draw();
}
async function pending(){
  const [e,f]=await Promise.all(["exercises","phrase_days"].map(t=>supabase.from(t).select("*").eq("user_id",user.id).eq("day",today).maybeSingle()));
  if(e.error||f.error)return;
  const links=[];
  if(!e.data||e.data.answers.length<e.data.questions.length)links.push('<a href="review.html">exercício</a>');
  if(!f.data||f.data.data.choice===null)links.push('<a href="phrase.html">frase</a>');
  panel.querySelector("#pending").innerHTML=links.length?`Falta hoje: ${links.join(" e ")}`:"Tudo feito por hoje ✅";
}
panel.querySelector("#period").onchange=load;
await Promise.all([load(),pending()]);
