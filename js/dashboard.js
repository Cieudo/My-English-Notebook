import { supabase, requireUser, setupCommon, showToast, traduz } from "./supabase.js";
import { speak } from "./pronunciation.js";

setupCommon();
const user = await requireUser();

if (user) {
  const name = user.user_metadata?.name || user.email?.split("@")[0] || "estudante";
  document.querySelector("#greeting").textContent = `Olá, ${name}!`;

  const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone: "America/Fortaleza"
  });
  const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit",
    timeZone: "America/Fortaleza"
  });

  async function loadDailyWord(skip = false) {
    const holder = document.querySelector("#daily-content");
    holder.innerHTML = '<p class="muted">Carregando palavra do dia...</p>';
    const { data, error } = await supabase.rpc("daily_v2", { p_skip: skip });

    if (error) {
      holder.innerHTML = `<p class="muted">Não foi possível carregar a palavra do dia: ${traduz(error)}</p>`;
      return;
    }

    const word = data;
    if (word?.need_level) {
      holder.innerHTML = '<p>Qual é o seu nível de inglês?</p><div class="account"><button class="btn secondary" data-level="beginner">Iniciante</button><button class="btn secondary" data-level="intermediate">Intermediário</button><button class="btn secondary" data-level="advanced">Avançado</button></div>';
      holder.querySelectorAll("[data-level]").forEach(b => b.onclick = async () => {
        const { error: e } = await supabase.from("profiles").update({ level: b.dataset.level }).eq("id", user.id);
        if (e) showToast(traduz(e), "error"); else loadDailyWord();
      });
      return;
    }
    if (!word || word.empty) {
      holder.innerHTML = '<p class="muted">Você já viu todas as palavras deste nível. Mude de nível no perfil.</p>';
      return;
    }

    document.querySelector("#today").textContent = dateFormatter.format(
      new Date(`${word.display_date}T12:00:00-03:00`)
    );

    holder.innerHTML = `
      <div class="daily-word">${escapeHtml(word.english_word)}</div>
      <div class="daily-translation">${escapeHtml(word.portuguese_translation)}</div>
      <button class="btn secondary" id="speak-daily">🔊 Ouvir pronúncia</button>
      ${word.meaning2 ? '<div class="account"><button class="btn secondary" data-sense="0">Sentido 1</button><button class="btn ghost" data-sense="1">Sentido 2</button></div>' : ""}
      <div class="daily-example" id="example-box"></div>
      <p class="muted">🔥 ${word.streak} dia(s) seguido(s)</p>
      ${word.skips_left ? `<button class="btn secondary" id="skip">Já conheço (${word.skips_left} pulo(s))</button>` : ""}
      <button class="btn primary" id="save-daily">Adicionar ao meu vocabulário</button>
    `;

    const senses = [[word.portuguese_translation, word.example_sentence, word.sentence_translation], [word.meaning2, word.example2, word.translation2]];
    const showSense = n => {
      const [meaning, example, translated] = senses[n];
      document.querySelector("#example-box").innerHTML = `<strong>${escapeHtml(meaning)}</strong><p>${escapeHtml(example || "")}</p><p class="muted">${escapeHtml(translated || "")}</p>`;
      holder.querySelectorAll("[data-sense]").forEach(b => b.className = `btn ${Number(b.dataset.sense) === n ? "secondary" : "ghost"}`);
    };
    holder.querySelectorAll("[data-sense]").forEach(b => b.onclick = () => showSense(Number(b.dataset.sense)));
    showSense(0);
    document.querySelector("#speak-daily").onclick = () => speak(word.english_word);
    const skipButton = document.querySelector("#skip");
    if (skipButton) skipButton.onclick = () => { skipButton.disabled = true; loadDailyWord(true); };
    document.querySelector("#save-daily").onclick = async () => {
      const button = document.querySelector("#save-daily");
      button.disabled = true;
      button.textContent = "Adicionando...";
      try {
        const { data: existing, error: checkError } = await supabase
          .from("words").select("id").eq("user_id", user.id)
          .ilike("english_word", word.english_word).limit(1);
        if (checkError) throw checkError;
        if (existing?.length) {
          showToast("Essa palavra já está no seu vocabulário.", "warning");
          return;
        }
        const { error: saveError } = await supabase.from("words").insert({
          user_id: user.id,
          english_word: word.english_word,
          portuguese_translation: word.portuguese_translation,
          example_sentence: word.example_sentence,
          sentence_translation: word.sentence_translation,
          grammatical_class: word.grammatical_class,
          meaning2: word.meaning2,
          example2: word.example2,
          translation2: word.translation2,
          mastery_level: "learning"
        });
        if (saveError) throw saveError;
        showToast(`“${word.english_word}” foi adicionada ao seu vocabulário!`, "success");
        await loadVocabularySummary();
        button.textContent = "Adicionada ao vocabulário";
      } catch (err) {
        showToast(traduz(err) || "Não foi possível adicionar a palavra.", "error");
        button.textContent = "Tentar novamente";
        button.disabled = false;
      }
    };
  }

  async function loadVocabularySummary() {
    const { data: words, error } = await supabase
      .from("words")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      document.querySelector("#message").textContent = traduz(error);
      return;
    }

    document.querySelector("#total-words").textContent = words.length;
    document.querySelector("#mastered-words").textContent = words.filter(w => w.mastery_level === "mastered").length;
    document.querySelector("#recent-words").innerHTML = words.slice(0, 5).map(w => `
      <div class="recent-item">
        <div><strong>${escapeHtml(w.english_word)}</strong><small>${escapeHtml(w.portuguese_translation)}</small></div>
        <span class="status">${label(w.mastery_level)}</span>
      </div>
    `).join("") || '<p class="muted">Você ainda não cadastrou palavras. Comece pelo seu vocabulário!</p>';
  }

  await Promise.all([loadDailyWord(), loadVocabularySummary()]);

  // Se o dashboard ficar aberto durante a virada do dia, atualiza sem exigir F5.
  let lastLocalDate = dateKeyFormatter.format(new Date());
  setInterval(async () => {
    const currentDate = dateKeyFormatter.format(new Date());
    if (currentDate !== lastLocalDate) {
      lastLocalDate = currentDate;
      await loadDailyWord();
    }
  }, 30_000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      const currentDate = dateKeyFormatter.format(new Date());
      if (currentDate !== lastLocalDate) {
        lastLocalDate = currentDate;
        loadDailyWord();
      }
    }
  });
}

function label(value) {
  return ({ learning: "Aprendendo", known: "Conheço", mastered: "Dominada" })[value] || value;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

// Aviso de novidades: aparece uma vez por usuário em cada aparelho.
const newsKey = `men-news-3.1-${user?.id}`;
let seen = false;
try { seen = localStorage.getItem(newsKey); } catch {}
if (user && !seen) {
  const dialog = document.createElement("dialog");
  dialog.className = "panel news";
  dialog.innerHTML = `<h2>Novidades da versão 3.1 🎉</h2>
    <ul>
      <li><strong>Exercício diário:</strong> 5 questões na aba Revisão.</li>
      <li><strong>Revisão:</strong> treine suas palavras salvas com flashcards.</li>
      <li><strong>Histórico:</strong> reveja as palavras do dia anteriores.</li>
      <li><strong>Dois sentidos:</strong> algumas palavras agora mostram mais de um uso.</li>
      <li><strong>Mais pulos:</strong> até 5 palavras por dia.</li>
      <li><strong>Vocabulário:</strong> ordene de A-Z ou Z-A e veja a categoria.</li>
    </ul>
    <button class="btn primary full">Entendi</button>`;
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.addEventListener("close", () => { try { localStorage.setItem(newsKey, "1"); } catch {} dialog.remove(); });
  document.body.appendChild(dialog);
  dialog.showModal();
}
