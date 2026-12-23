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
      <div class="daily-example">
        <strong>Exemplo</strong>
        <p>${escapeHtml(word.example_sentence || "")}</p>
        <p class="muted">${escapeHtml(word.sentence_translation || "")}</p>
      </div>
      <p class="muted">🔥 ${word.streak} dia(s) seguido(s)</p>
      ${word.skips_left ? `<button class="btn secondary" id="skip">Já conheço (${word.skips_left} pulo(s))</button>` : ""}
      <button class="btn primary" id="save-daily">Adicionar ao meu vocabulário</button>
    `;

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
