// IsyaratKu website — progressive enhancements only.
// Every page is fully usable without JavaScript.

// Scatter twinkling stars across the night sky (decorative only).
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!reduceMotion) {
  const GLYPHS = ["✦", "✧", "✶", "✷", "•"];
  for (let i = 0; i < 26; i++) {
    const star = document.createElement("span");
    star.className = "star";
    star.textContent = GLYPHS[i % GLYPHS.length];
    star.style.left = Math.random() * 100 + "vw";
    star.style.top = Math.random() * 100 + "vh";
    star.style.fontSize = 6 + Math.random() * 10 + "px";
    star.style.animationDelay = Math.random() * 4 + "s";
    star.style.animationDuration = 3 + Math.random() * 4 + "s";
    document.body.appendChild(star);
  }
}

// Reveal cards as they scroll into view.
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
    }
  },
  { threshold: 0.15 }
);

document.querySelectorAll(".card, .feature, .hero-card, .banner-inner, .stage, .cta-card").forEach((el) => {
  el.classList.add("reveal");
  observer.observe(el);
});

// ---- Words page: vocabulary + search + speak ----
const WORDS = [
  "abang", "ada", "adik lelaki", "adik perempuan", "air", "ambil", "anak",
  "anak lelaki", "anak perempuan", "apa", "apa khabar", "arah",
  "assalamualaikum", "awak", "ayah", "baca", "bagaimana", "bahasa isyarat",
  { w: "baik", v: 2 }, "bapa saudara", "bas", "bawa", "belajar", { w: "beli", v: 2 },
  "berapa", "berjalan", "berlari", "bila", "bola", "boleh", "bomba", "buang",
  "buat", "cuaca", "curi", "dapat", "dari", "datuk", "duit", "emak",
  "emak saudara", "esok", "gambar", "hari", "hi", "hilang habis", "hospital",
  "hujan", "jahat", "jalan", "jam", "jangan", "jumpa", "kacau", "kafetaria",
  "kakak", "kedai", "keluarga", "kereta", "keretapi", "kesakitan", "khabar baik",
  "lelaki", "lemak", "lupa", "main", "makan", "mana", { w: "marah", v: 2 },
  { w: "mari", v: 2 }, "masa", "masalah", "minum", { w: "mohon", v: 2 }, "nama",
  "nasi", "nasi lemak", "nenek", { w: "panas", v: 2 }, { w: "pandai", v: 2 },
  "payung", "pen", "pensil", "perempuan", { w: "pergi", v: 2 },
  { w: "perlahan", v: 2 }, "pinjam", "polis", "pukul", "ribut", "sampai",
  "saudara", "saya", "sejuk", "sekolah", "selamat pagi", "siapa", "sudah",
  "suka", "tandas", "tanya", "teh tarik", "teksi", "terima kasih", "tidur",
  { w: "tolong", v: 2 }, "waalaikumussalam",
];

const wordGrid = document.getElementById("word-grid");
if (wordGrid) {
  const shownCount = document.getElementById("shown-count");
  const search = document.querySelector(".word-search");

  const render = (filter = "") => {
    wordGrid.innerHTML = "";
    const q = filter.trim().toLowerCase();
    let shown = 0;
    for (const entry of WORDS) {
      const word = typeof entry === "string" ? entry : entry.w;
      const variants = typeof entry === "string" ? 1 : entry.v;
      if (q && !word.toLowerCase().includes(q)) continue;
      shown++;
      const cell = document.createElement("div");
      cell.className = "word";
      const label = document.createElement("span");
      label.textContent = word;
      cell.appendChild(label);
      if (variants > 1) {
        const v = document.createElement("span");
        v.className = "variant";
        v.textContent = `×${variants}`;
        cell.appendChild(v);
      }
      const btn = document.createElement("button");
      btn.className = "word-play";
      btn.setAttribute("aria-label", `Play ${word}`);
      btn.textContent = "🔊";
      btn.addEventListener("click", () => {
        if ("speechSynthesis" in window) {
          const utter = new SpeechSynthesisUtterance(word);
          utter.lang = "ms-MY";
          speechSynthesis.cancel();
          speechSynthesis.speak(utter);
        }
      });
      cell.appendChild(btn);
      wordGrid.appendChild(cell);
    }
    if (shownCount) shownCount.textContent = shown;
  };

  render();
  if (search) {
    search.addEventListener("input", () => render(search.value));
  }
}

// ---- Demo page: static front-end interactions ----
const glossesEl = document.getElementById("glosses");
if (glossesEl) {
  const translationEl = document.getElementById("translation");
  const chatEl = document.getElementById("chat");
  let glosses = [];

  const repaint = () => {
    glossesEl.textContent = glosses.length
      ? glosses.join(" · ")
      : "Glosses will appear here as signs are recognised...";
  };

  document.getElementById("clear-btn")?.addEventListener("click", () => {
    glosses = [];
    repaint();
  });

  document.getElementById("translate-btn")?.addEventListener("click", () => {
    if (!glosses.length) return;
    translationEl.textContent = `ILMU: ${glosses.join(" ")} → (contoh ayat Melayu)`;
  });

  document.getElementById("replay-btn")?.addEventListener("click", () => {
    if ("speechSynthesis" in window && translationEl.textContent) {
      const utter = new SpeechSynthesisUtterance(translationEl.textContent);
      utter.lang = "ms-MY";
      speechSynthesis.speak(utter);
    }
  });

  document.getElementById("camera-btn")?.addEventListener("click", (e) => {
    e.target.textContent = e.target.textContent.includes("Launch")
      ? "⏹ Camera OFF"
      : "📷 Launch Kamera ✦";
  });

  document.getElementById("voice-btn")?.addEventListener("click", () => {
    chatEl.textContent = "Voice-to-Text listening... (ms-MY)";
  });

  document.getElementById("chat-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = e.target.querySelector("input");
    if (!input.value.trim()) return;
    chatEl.textContent = `You: ${input.value}`;
    input.value = "";
  });
}
