import { supabase, requireUser, setupCommon, showToast } from "./supabase.js";
import { speak } from "./pronunciation.js";

setupCommon();
const user = await requireUser();

if (user) {
  const name = user.user_metadata?.name || user.email?.split("@")[0] || "estudante";
  document.querySelector("#greeting").textContent = `Olá, ${name}!`;
  document.querySelector("#avatar").textContent = name.slice(0, 2).toUpperCase();

  const dateFormatter = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone: "America/Fortaleza"
  });
  const dateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
    year: "numeric", month: "2-digit", day: "2-digit",
    timeZone: "America/Fortaleza"
  });

  async function loadDailyWord() {
    const holder = document.querySelector("#daily-content");
    holder.innerHTML = '<p class="muted">Carregando palavra do dia...</p>';
    const { data, error } = await supabase.rpc("get_daily_word");

    if (error) {
      holder.innerHTML = `<p class="muted">Não foi possível carregar a palavra do dia: ${escapeHtml(error.message)}</p>`;
      return;
    }

    const word = data?.[0];
    if (!word) {
      holder.innerHTML = '<p class="muted">Ainda não há palavras cadastradas no banco de palavras.</p>';
      return;
    }

    document.querySelector("#today").textContent = dateFormatter.format(
      new Date(`${word.display_date}T12:00:00-03:00`)
    );

    holder.innerHTML = `
      <div class="daily-word">${escapeHtml(word.english_word)}</div>
      <div class="daily-translation">${escapeHtml(word.portuguese_translation)}</div>
      <p class="muted">${escapeHtml(word.pronunciation || "")}${word.grammatical_class ? " · " + escapeHtml(word.grammatical_class) : ""}</p>
      <button class="btn secondary" id="speak-daily">🔊 Ouvir pronúncia</button>
      <div class="daily-example">
        <strong>Exemplo</strong>
        <p>${escapeHtml(word.example_sentence || "")}</p>
        <p class="muted">${escapeHtml(word.sentence_translation || "")}</p>
      </div>
      <p>${escapeHtml(word.learning_tip || "")}</p>
      <button class="btn primary" id="save-daily">Adicionar ao meu vocabulário</button>
    `;

    document.querySelector("#speak-daily").onclick = () => speak(word.english_word);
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
          pronunciation: word.pronunciation,
          grammatical_class: word.grammatical_class,
          example_sentence: word.example_sentence,
          sentence_translation: word.sentence_translation,
          mastery_level: "learning"
        });
        if (saveError) throw saveError;
        showToast(`“${word.english_word}” foi adicionada ao seu vocabulário!`, "success");
        await loadVocabularySummary();
        button.textContent = "Adicionada ao vocabulário";
      } catch (err) {
        showToast(err.message || "Não foi possível adicionar a palavra.", "error");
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
      document.querySelector("#message").textContent = error.message;
      return;
    }

    document.querySelector("#total-words").textContent = words.length;
    document.querySelector("#mastered-words").textContent = words.filter(w => w.mastery_level === "mastered").length;
    document.querySelector("#shared-words").textContent = "—";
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
