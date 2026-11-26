import { api } from "./api.js";
import { button, badge, chip, emptyState, escapeHTML } from "./components/ui/index.js";

const MODES = [
  { id: "speech_llm", title: "Percakapan informasi", icon: "◖", short: "Percakapan", lead: "Sapa asisten dan tanyakan informasi yang Anda perlukan." },
  { id: "fashion_recommender", title: "Rekomendasi busana", icon: "◇", short: "Rekomendasi", lead: "Lihat beberapa ide busana yang disesuaikan dengan pilihan Anda." },
  { id: "virtual_tryon", title: "Virtual try-on video", icon: "◉", short: "Try-on", lead: "Pilih warna, gunakan kamera, dan pratinjau pakaian secara langsung." },
  { id: "ai_photobooth", title: "AI Photobooth", icon: "✧", short: "Photobooth", lead: "Pilih gaya potret, lalu simpan atau bagikan hasil yang tersedia." }
];
const app = document.querySelector("#app");
const toast = document.querySelector("#toast");
const sessions = new Map();
let mode = "home", stream = null, generation = 0, lastActivity = Date.now(), toastTimer;
const activeRequests = new Set();
const getData = id => { if (!sessions.has(id)) sessions.set(id, {}); return sessions.get(id); };
const showToast = message => { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 3200); };

function setNav() {
  const nav = document.querySelector("#serviceNav");
  nav.innerHTML = MODES.map(item => `<button class="nav-item" type="button" data-mode="${item.id}" aria-current="${mode === item.id ? "page" : "false"}"><span class="nav-icon" aria-hidden="true">${item.icon}</span><span>${item.short}</span></button>`).join("");
  nav.querySelectorAll("[data-mode]").forEach(item => item.addEventListener("click", () => openMode(item.dataset.mode)));
}

function home() {
  generation++;
  stopCamera();
  mode = "home";
  setNav();
  app.innerHTML = `<section class="screen home-screen"><div class="home-hero"><span class="screen-kicker">PENGALAMAN UNTUK ANDA</span><h1>Empat cara untuk<br><span>mencoba hal baru.</span></h1><p>Pilih layanan yang ingin dicoba. Sentuh salah satu pilihan untuk memulai pengalaman.</p></div><div class="home-label">Pilih layanan</div><div class="service-grid">${MODES.map(item => `<button type="button" class="service-card" data-mode="${item.id}"><span class="service-card__icon" aria-hidden="true">${item.icon}</span><h2>${item.title}</h2><p>${item.lead}</p><span class="service-card__open">Buka layanan&nbsp; ↗</span></button>`).join("")}</div><p class="home-foot">Mode simulasi diberi penanda. Layanan dapat memerlukan waktu untuk disiapkan.</p></section>`;
  app.querySelectorAll(".service-card").forEach(item => item.addEventListener("click", () => openMode(item.dataset.mode)));
}

async function openMode(id) {
  if (!MODES.some(item => item.id === id)) return;
  stopCamera();
  mode = id;
  const view = ++generation;
  lastActivity = Date.now();
  setNav();
  renderMode(id, "Menyiapkan layanan…", "loading");
  try {
    let status = await api.status(id);
    if (generation !== view) return;
    if (status.state !== "READY") {
      await api.start(id);
      const deadline = Date.now() + (window.KIOSK_CONFIG?.readyTimeoutMs || 90000);
      do {
        await new Promise(resolve => setTimeout(resolve, 900));
        status = await api.status(id);
        if (generation !== view) return;
        if (status.state === "ERROR") throw new Error(status.error || "Layanan mengalami kendala saat disiapkan.");
        updateStatus(status.state, "loading");
      } while (status.state !== "READY" && Date.now() < deadline);
      if (status.state !== "READY") throw new Error("Layanan belum siap. Silakan coba lagi sebentar.");
    }
    if (generation !== view) return;
    getData(id).mock = Boolean(status.mock_mode);
    renderMode(id, status.mock_mode ? "Mode simulasi" : "Layanan siap", status.mock_mode ? "mock" : "ready");
  } catch (error) {
    if (generation !== view) return;
    renderMode(id, error.message, "error");
  }
}

function updateStatus(message, tone) {
  const slot = document.querySelector("#modeStatus");
  if (slot) slot.innerHTML = badge(message, tone);
}

function renderMode(id, statusText, statusTone) {
  const meta = MODES.find(item => item.id === id);
  const header = `<div class="screen-head"><div><span class="screen-kicker">SMART KIOSK / ${meta.short.toUpperCase()}</span><h1>${meta.title}</h1><p>${meta.lead}</p></div><div class="mode-status" id="modeStatus">${badge(statusText, statusTone)}</div></div>`;
  const data = getData(id);
  const content = id === "speech_llm" ? conversationMarkup(header, data) : id === "fashion_recommender" ? fashionMarkup(header, data) : id === "virtual_tryon" ? tryOnMarkup(header, data) : photoMarkup(header, data);
  app.innerHTML = content;
  if (statusTone === "error") {
    const alert = document.createElement("div"); alert.className = "service-error"; alert.setAttribute("role", "alert");
    const message = document.createElement("p"); message.textContent = statusText;
    const retry = document.createElement("button"); retry.className = "button button--secondary"; retry.type = "button"; retry.textContent = "Coba siapkan lagi"; retry.addEventListener("click", () => openMode(id));
    alert.append(message, retry); app.querySelector(".screen").insertBefore(alert, app.querySelector(".screen").children[1] || null);
  }
  bindMode(id, data);
}

function conversationMarkup(header, data) {
  const language = data.language || "id-ID";
  data.messages ||= [{ role: "assistant", text: "Halo. Silakan tanyakan informasi yang Anda perlukan." }];
  const sending = activeRequests.has("speech_llm");
  return `<section class="screen conversation-screen">${header}<div class="language-switch" role="group" aria-label="Bahasa pengenalan suara"><button type="button" data-language="id-ID" class="${language === "id-ID" ? "is-selected" : ""}" aria-pressed="${language === "id-ID"}">ID</button><button type="button" data-language="en-US" class="${language === "en-US" ? "is-selected" : ""}" aria-pressed="${language === "en-US"}">EN</button></div><div class="avatar-stage" role="img" aria-label="Avatar asisten informasi"><div class="avatar-orbit"></div><div class="avatar-figure" id="assistantAvatar" aria-hidden="true"><span class="avatar-head"></span><span class="avatar-neck"></span><span class="avatar-body"></span></div><div class="avatar-caption"><b>Asisten informasi</b><span>Siap membantu Anda</span></div></div><section class="chat-panel" aria-label="Riwayat percakapan"><div class="chat-panel-head"><span>PERCAKAPAN</span><button type="button" class="button button--quiet" id="clearChat" ${sending ? "disabled" : ""}>Hapus riwayat</button></div><div class="chat-log" id="chatLog">${data.messages.map((item, index) => `<div class="message message--${item.role === "user" ? "user" : "assistant"}">${escapeHTML(item.text)}${item.role !== "user" && !item.pending ? `<button type="button" class="message__speaker" data-speak="${index}" aria-label="Bacakan jawaban">▶ Bacakan</button>` : ""}</div>`).join("")}</div><form class="voice-tools" id="chatForm"><input class="voice-input" id="chatInput" aria-label="Tulis pertanyaan" autocomplete="off" placeholder="Tulis pertanyaan Anda…" ${sending ? "disabled" : ""}><button class="voice-send" type="submit" ${sending ? "disabled" : ""}>${sending ? "Menunggu" : "Kirim"}</button></form></section><button type="button" class="voice-mic" id="voiceMic" aria-label="Mulai bicara" title="Mulai bicara" ${sending ? "disabled" : ""}>♩</button><p class="voice-hint" id="voiceHint">Tekan mikrofon dan bicara, atau ketik pertanyaan di atas.</p><div class="notice" id="conversationNotice">Balasan mengikuti layanan percakapan yang terhubung. Respons simulasi akan ditandai.</div></section>`;
}

function fashionMarkup(header, data) {
  const outfitMarkup = (data.outfits || []).map((item, index) => {
    const name = Array.isArray(item) ? item[0] : item.title || item.name || "Pilihan busana";
    const detail = Array.isArray(item) ? item[1] : item.description || item.detail || "";
    const image = item.image_url || item.image;
    const tone = ["", "mauve", "blue", "plum"][index % 4];
    return `<button type="button" class="outfit-card" data-outfit="${index}" data-tone="${tone}" aria-pressed="${data.selectedOutfit === index}"><span class="outfit-art" aria-hidden="true">${image ? `<img class="outfit-art__image" src="${escapeHTML(image)}" alt="">` : `<span class="outfit-art__tag">Ilustrasi contoh</span>`}</span><b>${escapeHTML(name)}</b><small>${escapeHTML(detail)}</small></button>`;
  }).join("");
  return `<section class="screen fashion-screen">${header}<div class="fashion-source"><div class="fashion-photo" id="fashionPhoto">${data.image ? `<img src="${data.image}" alt="Foto untuk analisis gaya">` : emptyState({ title: "Foto Anda", description: "Unggah foto untuk membantu memilih gaya.", icon: "◌" })}</div><div class="fashion-analysis"><h2>Busana yang cocok untuk Anda</h2><ul class="analysis-list"><li>Bentuk tubuh dan warna kulit</li><li>Busana yang sedang dikenakan</li><li>Saran gaya dari preferensi Anda</li></ul><label class="button button--secondary" style="margin-top:14px;min-height:46px;cursor:pointer"><span class="button__icon" aria-hidden="true">＋</span><span>Pilih foto</span><input id="fashionUpload" type="file" accept="image/*" class="sr-only"></label></div></div><div class="fashion-controls"><label class="field-label" for="occasion">Kesempatan</label><select class="text-input" id="occasion"><option value="Sehari-hari">Sehari-hari</option><option value="Kampus">Kampus</option><option value="Acara">Acara khusus</option><option value="Kerja">Kerja</option></select><span class="field-label">Arah gaya</span><div class="chip-row">${["Kasual", "Formal", "Streetwear", "Warna hangat"].map(name => chip(name, (data.style || "Kasual") === name)).join("")}</div><div class="control-row">${button({ id: "recommend", label: data.outfits ? "Perbarui saran" : "Tampilkan rekomendasi", variant: "primary", icon: "✦" })}<span class="helper-text" id="recommendStatus" role="status">${data.outfits ? `${data.outfits.length} pilihan tersedia` : "Foto opsional · Pilih preferensi lalu mulai"}</span></div></div><div class="outfit-heading"><h2>Ide busana</h2><span id="outfitCount">${data.outfits?.length ? `${data.outfits.length} pilihan` : "Pilih busana untuk melanjutkan"}</span></div><div class="outfit-grid" id="outfitGrid">${outfitMarkup || emptyState({ title: "Pilihan akan muncul di sini", description: "Tentukan preferensi, lalu minta rekomendasi.", icon: "◇" })}</div><div class="control-row">${button({ id: "trySelected", label: "Coba pilihan ini", variant: "secondary", icon: "◉", disabled: data.selectedOutfit == null })}<span class="helper-text">Pilihan dapat diteruskan ke ruang try-on.</span></div><div class="notice" id="fashionNotice">${data.mock ? "MODE SIMULASI · Rekomendasi contoh, bukan hasil inferensi AI." : "Hasil disediakan oleh layanan rekomendasi terpisah."}</div></section>`;
}

function tryOnMarkup(header, data) {
  return `<section class="screen tryon-screen">${header}<div class="tryon-stage ${data.camera ? "has-camera" : ""}" id="tryOnStage" style="--garment:${data.color || "#C18DB4"}">${data.camera ? `<video id="cameraVideo" autoplay playsinline muted aria-label="Pratinjau kamera langsung"></video>` : data.image ? `<img id="tryOnImage" src="${data.image}" alt="Foto Anda untuk pratinjau pakaian">` : `<div class="tryon-empty"><div class="tryon-silhouette"><span class="tryon-leg tryon-leg--left"></span><span class="tryon-leg tryon-leg--right"></span></div><span class="helper-text">Aktifkan kamera atau unggah foto</span></div>`}<div class="tryon-voice-layer"><span class="live-badge">● ${data.camera ? "LIVE" : "PRATINJAU"}</span>${data.selectedOutfit ? `<span class="badge">Pilihan: ${escapeHTML(data.selectedOutfit)}</span>` : `<span class="badge">video real-time</span>`}</div></div><div class="tryon-controls"><div class="panel-label">PILIH WARNA BUSANA</div><div class="swatches" role="group" aria-label="Warna busana">${["#C18DB4", "#735289", "#416995", "#368c83"].map((color, index) => `<button type="button" class="swatch" data-color="${color}" aria-label="Warna pilihan ${index + 1}" aria-pressed="${(data.color || "#C18DB4") === color}"></button>`).join("")}</div><div class="tryon-actions"><p class="helper-text">Ucapkan “berikutnya” untuk mengganti warna.</p><div class="control-row" style="margin:0"><label class="button button--secondary" style="cursor:pointer"><span>Unggah foto</span><input id="tryOnUpload" type="file" accept="image/*" class="sr-only"></label>${button({ id: "cameraToggle", label: data.camera ? "Matikan kamera" : "Nyalakan kamera", variant: "secondary" })}</div></div><div class="control-row">${button({ id: "captureTryOn", label: "Ambil foto", variant: "secondary", disabled: !data.camera })}${button({ id: "voiceNext", label: "Ucapkan ‘berikutnya’", variant: "quiet", icon: "♩" })}${button({ id: "tryOnSubmit", label: "Minta pratinjau try-on", variant: "primary", icon: "◉", disabled: !data.image })}</div>${tryOnResultMarkup(data)}<p class="helper-text">Kamera hanya aktif setelah Anda menyalakannya. Hasil simulasi ditandai dengan jelas.</p></div></section>`;
}

function tryOnResultMarkup(data) {
  const result = data.tryOnResult;
  if (!result) return `<div class="result-box" id="tryOnResult"></div>`;
  const media = result.video_url ? `<video src="${escapeHTML(result.video_url)}" autoplay muted loop controls aria-label="Video hasil try-on"></video>` : result.image_url ? `<img src="${escapeHTML(result.image_url)}" alt="Hasil try-on">` : `<p class="helper-text">${escapeHTML(result.message || "Layanan belum mengembalikan media hasil.")}</p>`;
  const comparison = (result.image_url || result.video_url) && data.image ? `<div class="comparison"><figure><img src="${data.image}" alt="Foto sumber"><figcaption>Foto sumber</figcaption></figure><figure>${media}<figcaption>Hasil layanan</figcaption></figure></div>` : media;
  return `<div class="result-box show" id="tryOnResult">${result.mock ? `<div class="notice">HASIL SIMULASI · Hasil video atau gambar AI belum dibuat.</div>` : ""}${comparison}</div>`;
}

function photoMarkup(header, data) {
  const image = data.result?.image_url || data.image;
  const hasResult = Boolean(data.result);
  return `<section class="screen photo-screen">${header}<div class="photo-canvas ${image ? "has-image" : ""}" id="photoCanvas" data-style="${escapeHTML(data.style || "Kartun")}" data-result-image="${Boolean(data.result?.image_url)}">${image ? `<img id="photoPreview" src="${escapeHTML(image)}" alt="${hasResult ? "Hasil photobooth" : "Foto sumber"}">` : `<span class="photo-canvas__sun"></span><span class="photo-canvas__orb"></span><span class="photo-canvas__hill"></span><span class="photo-canvas__figure"></span>`}<span class="photo-canvas-tag">${image ? hasResult ? (data.result.mock ? "HASIL SIMULASI" : "HASIL LAYANAN") : "PRATINJAU LOKAL" : "STUDIO POTRET"}</span></div><div class="control-row"><label class="button button--secondary" style="cursor:pointer"><span class="button__icon" aria-hidden="true">＋</span><span>Unggah foto</span><input id="photoUpload" type="file" accept="image/*" class="sr-only"></label>${button({ id: "photoCamera", label: data.camera ? "Tutup kamera" : "Ambil dengan kamera", variant: "secondary" })}${button({ id: "capturePhoto", label: "Ambil foto", variant: "secondary", disabled: !data.camera })}</div>${data.camera ? `<div class="photo-camera"><video id="photoVideo" autoplay playsinline muted></video></div>` : ""}<span class="field-label">Pilih gaya potret</span><div class="photo-style-row" role="group" aria-label="Pilihan gaya potret">${["Kartun", "Lukisan", "Astronaut"].map(style => `<button type="button" class="style-option" data-photo-style="${style}" aria-pressed="${(data.style || "Kartun") === style}">${style}</button>`).join("")}</div><div class="photo-footer">${button({ id: "generatePhoto", label: hasResult ? "Buat variasi baru" : "Buat potret", variant: "primary", icon: "✧", disabled: !data.image })}${button({ id: "resetPhoto", label: "Atur ulang", variant: "quiet" })}</div><div class="photo-result" id="photoResult" ${hasResult ? "" : "hidden"}>${hasResult ? `<div>${data.result.mock ? `<div class="notice">HASIL SIMULASI · AI belum membuat gambar.</div>` : ""}<p>${escapeHTML(data.result.message || "Hasil diterima dari layanan photobooth.")}</p>${data.result.image_url ? `<a class="button button--secondary" href="${escapeHTML(data.result.image_url)}" download>Unduh hasil</a>` : data.image ? `<button class="button button--secondary" id="downloadSource">Unduh foto sumber</button>` : ""}<p>${data.result.qr_code_url ? "Pindai kode untuk mengunduh." : "Kode QR tersedia setelah layanan menyediakan tautan hasil."}</p></div>${data.result.qr_code_url ? `<span class="qr-preview"><img src="${escapeHTML(data.result.qr_code_url)}" alt="Kode QR hasil photobooth"></span>` : ""}</div>` : ""}<p class="helper-text">Pratinjau gaya di layar ini hanya filter lokal. Efek AI hanya berasal dari layanan photobooth.</p></section>`;
}

function bindMode(id, data) {
  if (id === "speech_llm") bindConversation(data);
  if (id === "fashion_recommender") bindFashion(data);
  if (id === "virtual_tryon") bindTryOn(data);
  if (id === "ai_photobooth") bindPhoto(data);
}

function bindConversation(data) {
  document.querySelectorAll("[data-language]").forEach(item => item.addEventListener("click", () => { data.language = item.dataset.language; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); }));
  document.querySelector("#clearChat").addEventListener("click", () => { data.messages = [{ role: "assistant", text: "Percakapan dihapus. Silakan mulai lagi." }]; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); });
  document.querySelectorAll("[data-speak]").forEach(item => item.addEventListener("click", () => { const message = data.messages[Number(item.dataset.speak)]; if (!window.speechSynthesis || !message) return showToast("Fitur pembacaan teks tidak tersedia di perangkat ini."); const utterance = new SpeechSynthesisUtterance(message.text); utterance.lang = data.language || "id-ID"; window.speechSynthesis.cancel(); window.speechSynthesis.speak(utterance); document.querySelector("#assistantAvatar")?.classList.add("is-speaking"); utterance.onend = () => document.querySelector("#assistantAvatar")?.classList.remove("is-speaking"); }));
  document.querySelector("#chatForm").addEventListener("submit", event => { event.preventDefault(); const input = document.querySelector("#chatInput"); sendMessage(input.value.trim(), data); });
  document.querySelector("#voiceMic").addEventListener("click", startSpeechRecognition);
}

async function sendMessage(text, data) {
  if (!text || activeRequests.has("speech_llm")) return;
  activeRequests.add("speech_llm");
  const pending = { role: "assistant", text: "Menunggu respons…", pending: true };
  data.messages.push({ role: "user", text }, pending);
  const view = generation;
  renderMode(mode, document.querySelector("#modeStatus .badge")?.textContent || "Siap", "ready");
  const log = document.querySelector("#chatLog"); if (log) log.scrollTop = log.scrollHeight;
  try {
    const result = await api.infer("speech_llm", { message: text, history: data.messages.filter(item => !item.pending).slice(-12) });
    data.mock = Boolean(result.mock);
    const index = data.messages.indexOf(pending);
    if (index >= 0) data.messages.splice(index, 1, { role: "assistant", text: result.message || result.response || "Layanan belum mengembalikan teks balasan yang dikenali." });
    if (result.mock) showToast("Balasan simulasi ditampilkan.");
  } catch (error) { const index = data.messages.indexOf(pending); if (index >= 0) data.messages.splice(index, 1, { role: "assistant", text: `Pesan belum terkirim. ${error.message}` }); }
  finally { activeRequests.delete("speech_llm"); if (mode === "speech_llm") renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); }
}

function startSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return showToast("Pengenalan suara tidak tersedia. Silakan ketik pertanyaan.");
  const data = getData("speech_llm"), recognition = new SpeechRecognition();
  recognition.lang = data.language || "id-ID"; recognition.interimResults = false; recognition.maxAlternatives = 1;
  const mic = document.querySelector("#voiceMic"), hint = document.querySelector("#voiceHint");
  mic.classList.add("is-listening"); mic.setAttribute("aria-label", "Sedang mendengarkan"); hint.textContent = "Silakan bicara sekarang…";
  recognition.onresult = event => { const text = event.results[0][0].transcript; sendMessage(text, data); };
  recognition.onerror = () => showToast("Suara belum tertangkap. Periksa izin mikrofon atau ketik pertanyaan.");
  recognition.onend = () => { mic?.classList.remove("is-listening"); mic?.setAttribute("aria-label", "Mulai bicara"); if (hint) hint.textContent = "Tekan mikrofon dan bicara, atau ketik pertanyaan di atas."; };
  try { recognition.start(); } catch { showToast("Mikrofon sedang digunakan. Silakan coba kembali."); }
}

function bindFashion(data) {
  const select = document.querySelector("#occasion"); if (data.occasion) select.value = data.occasion;
  const upload = document.querySelector("#fashionUpload"); upload.addEventListener("change", () => readImage(upload.files[0], image => { data.image = image; if (mode === "fashion_recommender") renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); }));
  document.querySelectorAll("[data-chip]").forEach(item => item.addEventListener("click", () => { data.style = item.dataset.chip; document.querySelectorAll("[data-chip]").forEach(chipItem => { chipItem.classList.toggle("is-selected", chipItem === item); chipItem.setAttribute("aria-pressed", String(chipItem === item)); }); }));
  document.querySelector("#recommend").addEventListener("click", () => requestRecommendations(data));
  document.querySelector("#outfitGrid").querySelectorAll("[data-outfit]").forEach(item => item.addEventListener("click", () => { data.selectedOutfit = Number(item.dataset.outfit); document.querySelectorAll("[data-outfit]").forEach(card => card.setAttribute("aria-pressed", String(card === item))); document.querySelector("#trySelected").disabled = false; }));
  document.querySelector("#trySelected").addEventListener("click", () => { const selected = data.outfits?.[data.selectedOutfit]; const tryData = getData("virtual_tryon"); tryData.selectedOutfit = Array.isArray(selected) ? selected[0] : selected?.title || selected?.name || "Pilihan busana"; if (data.image) tryData.image = data.image; openMode("virtual_tryon"); });
}

async function requestRecommendations(data) {
  if (activeRequests.has("fashion_recommender")) return;
  activeRequests.add("fashion_recommender");
  const buttonEl = document.querySelector("#recommend"), status = document.querySelector("#recommendStatus"), view = generation;
  const occasion = document.querySelector("#occasion").value, style = data.style || "Kasual";
  buttonEl.disabled = true; buttonEl.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Meminta saran…</span>`;
  status.innerHTML = `<span class="loading"><i class="spinner" aria-hidden="true"></i> Menunggu layanan rekomendasi</span>`;
  try {
    const result = await api.infer("fashion_recommender", { image: data.image || null, occasion, style });
    data.outfits = result.outfits || result.recommendations || [];
    data.mock = Boolean(result.mock); data.selectedOutfit = null; data.occasion = occasion;
    if (!data.outfits.length) showToast("Layanan belum mengembalikan pilihan busana.");
    if (mode === "fashion_recommender") renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready");
    if (data.mock) showToast("Ide busana simulasi ditampilkan.");
  } catch (error) { if (view === generation) { status.textContent = error.message; showToast(error.message); } }
  finally { activeRequests.delete("fashion_recommender"); if (mode === "fashion_recommender") { if (view !== generation) renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); const button = document.querySelector("#recommend"); if (button) { button.disabled = false; button.innerHTML = `<span class="button__icon" aria-hidden="true">✦</span><span>${data.outfits?.length ? "Perbarui saran" : "Tampilkan rekomendasi"}</span>`; } } }
}

function bindTryOn(data) {
  document.querySelectorAll("[data-color]").forEach(item => item.addEventListener("click", () => { data.color = item.dataset.color; document.querySelectorAll("[data-color]").forEach(swatch => swatch.setAttribute("aria-pressed", String(swatch === item))); const stage = document.querySelector("#tryOnStage"); stage.style.setProperty("--garment", data.color); }));
  document.querySelector("#cameraToggle").addEventListener("click", async () => { if (stream) { stopCamera(); data.camera = false; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); return; } await openCamera(data, "tryon"); });
  const upload = document.querySelector("#tryOnUpload"); upload.addEventListener("change", () => readImage(upload.files[0], image => { data.image = image; data.camera = false; stopCamera(); if (mode === "virtual_tryon") renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); }));
  document.querySelector("#captureTryOn").addEventListener("click", () => { const video = document.querySelector("#cameraVideo"); if (!video?.videoWidth) return showToast("Kamera belum siap. Silakan tunggu sebentar."); const canvas = document.createElement("canvas"); canvas.width = video.videoWidth; canvas.height = video.videoHeight; canvas.getContext("2d").drawImage(video, 0, 0); data.image = canvas.toDataURL("image/jpeg", .88); stopCamera(); data.camera = false; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); });
  document.querySelector("#voiceNext").addEventListener("click", startTryOnVoice);
  document.querySelector("#tryOnSubmit").addEventListener("click", () => inferTryOn(data));
  if (data.camera && stream) attachVideo("cameraVideo");
}

async function openCamera(data, kind) {
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("Kamera tidak tersedia di browser ini.");
    const requestedMode = mode, nextStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    if (mode !== requestedMode) { nextStream.getTracks().forEach(track => track.stop()); return; }
    stream = nextStream;
    if (requestedMode === "virtual_tryon") { data.image = null; data.tryOnResult = null; }
    data.camera = true; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready");
    attachVideo(kind === "photo" ? "photoVideo" : "cameraVideo");
  } catch (error) { showToast(`${error.message || "Izin kamera tidak tersedia."} Anda dapat mengunggah foto.`); }
}

function attachVideo(id) { const video = document.querySelector(`#${id}`); if (video && stream) video.srcObject = stream; }
function stopCamera() { if (stream) { stream.getTracks().forEach(track => track.stop()); stream = null; } sessions.forEach(data => { data.camera = false; }); }

function startTryOnVoice() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return showToast("Perintah suara tidak tersedia. Pilih warna dengan menyentuh swatch.");
  const view = generation, recognition = new Recognition(); recognition.lang = "id-ID"; recognition.interimResults = false;
  recognition.onresult = event => { if (view !== generation || mode !== "virtual_tryon") return; const text = event.results[0][0].transcript.toLowerCase(); if (text.includes("berikutnya")) { const colors = [...document.querySelectorAll("[data-color]")], index = colors.findIndex(item => item.getAttribute("aria-pressed") === "true"); colors[(index + 1) % colors.length]?.click(); showToast("Warna busana diganti."); } else showToast("Ucapkan ‘berikutnya’ untuk mengganti warna."); };
  recognition.onerror = () => showToast("Perintah suara tidak tertangkap. Silakan pilih swatch.");
  try { recognition.start(); } catch { showToast("Mikrofon sedang digunakan."); }
}

async function inferTryOn(data) {
  if (activeRequests.has("virtual_tryon") || !data.image) return showToast("Ambil foto atau unggah foto terlebih dahulu.");
  activeRequests.add("virtual_tryon"); const resultEl = document.querySelector("#tryOnResult"), buttonEl = document.querySelector("#tryOnSubmit");
  resultEl.classList.add("show"); resultEl.innerHTML = `<span class="loading"><i class="spinner" aria-hidden="true"></i> Meminta hasil dari layanan try-on…</span>`; buttonEl.disabled = true;
  try {
    const result = await api.infer("virtual_tryon", { image: data.image, color: data.color || "#C18DB4", outfit: data.selectedOutfit || "Pilihan pengguna" });
    data.mock = Boolean(result.mock); data.tryOnResult = result;
    if (mode === "virtual_tryon") renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready");
  } catch (error) { if (mode === "virtual_tryon") { resultEl.innerHTML = `<p class="helper-text">Permintaan belum berhasil: ${escapeHTML(error.message)}</p>`; resultEl.classList.add("show"); } }
  finally { activeRequests.delete("virtual_tryon"); if (mode === "virtual_tryon") { if (document.querySelector("#tryOnSubmit")) document.querySelector("#tryOnSubmit").disabled = false; } }
}

function bindPhoto(data) {
  document.querySelectorAll("[data-photo-style]").forEach(item => item.addEventListener("click", () => { data.style = item.dataset.photoStyle; if (data.result) data.result = null; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); }));
  const upload = document.querySelector("#photoUpload"); upload.addEventListener("change", () => readImage(upload.files[0], image => { data.image = image; data.result = null; if (mode === "ai_photobooth") renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); }));
  document.querySelector("#photoCamera").addEventListener("click", async () => { if (stream) { stopCamera(); data.camera = false; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); } else await openCamera(data, "photo"); });
  document.querySelector("#capturePhoto").addEventListener("click", () => { const video = document.querySelector("#photoVideo"); if (!video?.videoWidth) return showToast("Kamera belum siap. Silakan tunggu sebentar."); const canvas = document.createElement("canvas"); canvas.width = video.videoWidth; canvas.height = video.videoHeight; canvas.getContext("2d").drawImage(video, 0, 0); data.image = canvas.toDataURL("image/jpeg", .88); stopCamera(); data.camera = false; data.result = null; renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); });
  document.querySelector("#generatePhoto").addEventListener("click", () => createPhoto(data));
  document.querySelector("#resetPhoto").addEventListener("click", () => { stopCamera(); Object.assign(data, { image: null, result: null, camera: false, style: "Kartun" }); renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready"); });
  const sourceDownload = document.querySelector("#downloadSource"); if (sourceDownload) sourceDownload.addEventListener("click", () => download(data.image, "smart-kiosk-foto-sumber.jpg"));
  if (data.camera && stream) attachVideo("photoVideo");
}

async function createPhoto(data) {
  if (activeRequests.has("ai_photobooth") || !data.image) return;
  activeRequests.add("ai_photobooth"); const buttonEl = document.querySelector("#generatePhoto"); buttonEl.disabled = true; buttonEl.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>Memproses permintaan…</span>`;
  try {
    data.result = await api.infer("ai_photobooth", { image: data.image, style: data.style || "Kartun" });
    data.mock = Boolean(data.result.mock);
    if (mode === "ai_photobooth") renderMode(mode, data.mock ? "Mode simulasi" : "Layanan siap", data.mock ? "mock" : "ready");
    if (data.mock) showToast("Respons simulasi diterima. Foto AI belum dibuat.");
  } catch (error) { if (mode === "ai_photobooth") showToast(`Permintaan belum berhasil: ${error.message}`); }
  finally { activeRequests.delete("ai_photobooth"); if (mode === "ai_photobooth") { const submit = document.querySelector("#generatePhoto"); if (submit) { submit.disabled = false; submit.innerHTML = `<span class="button__icon" aria-hidden="true">✧</span><span>${data.result ? "Buat variasi baru" : "Buat potret"}</span>`; } } }
}

function readImage(file, callback) {
  if (!file) return;
  if (!file.type.startsWith("image/")) return showToast("Pilih berkas gambar.");
  if (file.size > 8 * 1024 * 1024) return showToast("Ukuran foto maksimal 8 MB.");
  const reader = new FileReader(); reader.onload = () => callback(reader.result); reader.onerror = () => showToast("Foto tidak dapat dibaca."); reader.readAsDataURL(file);
}

function download(url, name) { if (!url) return; const link = document.createElement("a"); link.href = url; link.download = name; link.target = "_blank"; link.rel = "noopener"; link.click(); }

document.querySelector("#brandHome").addEventListener("click", home);
document.addEventListener("pointerdown", () => { lastActivity = Date.now(); }, { passive: true });
document.addEventListener("keydown", () => { lastActivity = Date.now(); });
setInterval(() => { document.querySelector("#clock").textContent = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }); }, 1000);
setInterval(() => { if (mode !== "home" && activeRequests.size === 0 && Date.now() - lastActivity > (window.KIOSK_CONFIG?.idleTimeoutMs || 180000)) { home(); showToast("Sesi berakhir. Sentuh layanan untuk memulai kembali."); } }, 5000);
const connection = document.querySelector("#connectionLabel");
api.config().then(config => { window.KIOSK_CONFIG = { ...window.KIOSK_CONFIG, idleTimeoutMs: config.idle_timeout_ms, readyTimeoutMs: config.ready_timeout_ms }; }).catch(() => {});
api.services().then(data => { connection.dataset.state = data.mock_mode ? "mock" : "online"; connection.querySelector("span").textContent = data.mock_mode ? "SIMULASI" : "TERHUBUNG"; }).catch(() => { connection.dataset.state = "offline"; connection.querySelector("span").textContent = "OFFLINE"; });
home();
window.addEventListener("beforeunload", stopCamera);
