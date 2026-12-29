import {supabase,requireUser,setupCommon,showToast,traduz} from "./supabase.js";
import {speak} from "./pronunciation.js";

setupCommon();
const user=await requireUser();
if(!user) throw new Error("Usuário não autenticado.");

let words=[];
const hidden={en:false,pt:false};
const cell=(text,key)=>`<td data-col="${key}" class="${hidden[key]?"masked":""}"><span>${esc(text)}</span> <button class="action-btn desk" data-eye aria-label="Ocultar ou mostrar">👁</button></td>`;
const form=document.querySelector("#word-form");
const msg=document.querySelector("#form-message");
const body=document.querySelector("#words-body");
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const labels={learning:"Aprendendo",known:"Conheço",mastered:"Dominada"};

async function load(){
  const {data,error}=await supabase.from("words").select("*").eq("user_id",user.id).order("created_at",{ascending:false});
  if(error){$("page-message").textContent=traduz(error);showToast("Erro ao carregar o vocabulário.","error");return;}
  words=data||[];
  render();
}
function render(){
  const q=$("search").value.toLowerCase();
  const f=$("filter").value;
  const list=words.filter(w=>(w.english_word.toLowerCase().includes(q)||w.portuguese_translation.toLowerCase().includes(q))&&(f==="all"||w.mastery_level===f));
  const order=$("sort").value;
  if(order!=="new")list.sort((a,b)=>a.english_word.localeCompare(b.english_word,"en",{sensitivity:"base"})*(order==="az"?1:-1));
  $("word-count").textContent=`${words.length} palavra(s)`;
  body.innerHTML=list.map(w=>`<tr>${cell(w.english_word,"en")}${cell([w.portuguese_translation,w.meaning2].filter(Boolean).join(" / "),"pt")}<td>${esc(w.grammatical_class||"—")}</td><td><span class="status">${labels[w.mastery_level]||"Aprendendo"}</span><button class="action-btn mob" data-card aria-label="Ocultar ou mostrar">👁</button></td><td><button class="action-btn" data-action="audio" data-id="${w.id}">🔊 Ouvir</button><button class="action-btn mob more" data-more aria-label="Mais opções">⋮</button><button class="action-btn" data-action="edit" data-id="${w.id}">Editar</button><button class="action-btn danger" data-action="delete" data-id="${w.id}">Excluir</button></td></tr>`).join("")||'<tr><td colspan="5" class="empty">Nenhuma palavra encontrada.</td></tr>';
}
form.addEventListener("submit",async e=>{
  e.preventDefault();
  const submit=form.querySelector('button[type="submit"]');
  if(submit.disabled)return;
  const id=$("word-id").value;
  const payload={user_id:user.id,english_word:$("english").value.trim(),portuguese_translation:$("translation").value.trim(),grammatical_class:$("grammatical").value||null,mastery_level:$("mastery").value,example_sentence:$("example").value.trim()||null,sentence_translation:$("example-translation").value.trim()||null,notes:$("notes").value.trim()||null};
  submit.disabled=true;const original=submit.textContent;submit.textContent="Salvando...";
  try{
    const query=id?supabase.from("words").update(payload).eq("id",id).eq("user_id",user.id):supabase.from("words").insert(payload);
    const {error}=await query;
    if(error)throw error;
    showToast(id?"Palavra atualizada com sucesso!":"Palavra adicionada ao seu vocabulário!","success");
    form.reset();$("word-id").value="";$("form-title").textContent="Adicionar palavra";$("cancel-edit").hidden=true;
    await load();$("form-panel").hidden=true;
  }catch(err){showToast(traduz(err),"error");}
  finally{submit.disabled=false;submit.textContent=original;}
});
$("cancel-edit").onclick=()=>{form.reset();$("word-id").value="";$("form-title").textContent="Adicionar palavra";$("cancel-edit").hidden=true;};
body.addEventListener("click",async e=>{
  const b=e.target.closest("button[data-action]");if(!b)return;
  const w=words.find(x=>String(x.id)===b.dataset.id);if(!w)return;
  if(b.dataset.action==="audio"){speak(w.english_word);return;}
  if(b.dataset.action==="edit"){
    $("word-id").value=w.id;$("english").value=w.english_word;$("translation").value=w.portuguese_translation;$("grammatical").value=w.grammatical_class||"";$("mastery").value=w.mastery_level;$("example").value=w.example_sentence||"";$("example-translation").value=w.sentence_translation||"";$("notes").value=w.notes||"";
    $("form-panel").hidden=false;$("form-title").textContent="Editar palavra";$("cancel-edit").hidden=false;window.scrollTo({top:0,behavior:"smooth"});return;
  }
  if(b.dataset.action==="delete"&&confirm(`Excluir "${w.english_word}"?`)){
    b.disabled=true;
    const {error}=await supabase.from("words").delete().eq("id",w.id).eq("user_id",user.id);
    if(error)showToast(traduz(error),"error");else showToast(`“${w.english_word}” foi excluída.`,"success");
    await load();
  }
});
body.addEventListener("click",e=>e.target.closest("[data-eye]")?.parentElement.classList.toggle("masked"));
// Um olho por cartão (celular): revela o que está oculto ou oculta o lado do modo atual.
body.addEventListener("click",e=>{
  const more=e.target.closest("[data-more]");
  if(more){more.closest("tr").classList.toggle("menu");return;}
  const eye=e.target.closest("[data-card]");
  if(!eye)return;
  const row=eye.closest("tr"),masked=row.querySelectorAll("td.masked");
  if(masked.length)masked.forEach(td=>td.classList.remove("masked"));
  else row.querySelector(`[data-col="${hidden.en?"en":"pt"}"]`).classList.add("masked");
});
const modes=document.querySelectorAll("[data-mode]");
modes.forEach(b=>b.onclick=()=>{
  hidden.en=b.dataset.mode==="en";hidden.pt=b.dataset.mode==="pt";
  modes.forEach(o=>o.className=`btn ${o===b?"primary":"secondary"}`);
  render();
});
$("sort").addEventListener("change",render);
$("add-toggle").onclick=()=>{$("form-panel").hidden=!$("form-panel").hidden;};
$("search").addEventListener("input",render);
$("filter").addEventListener("change",render);
await load();
