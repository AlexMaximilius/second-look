"use strict";
// The Misfits Fund: static demo. Two models run in the browser; nothing is uploaded.
const $ = (s) => document.querySelector(s);
{ const n = document.getElementById("needjs"); if (n) n.hidden = true; }   // scripts are running, so take the warning away
const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; return e; };
const money = (n) => "$" + n.toFixed(2).replace(/\.00$/, "");

// ---------- ledger (sandbox, this browser only) ----------
const Ledger = {
  key: "secondlook.ledger.v1",
  all() { try { return JSON.parse(localStorage.getItem(this.key)) || []; } catch { return []; } },
  add(e) { const a = this.all(); a.push(e); try { localStorage.setItem(this.key, JSON.stringify(a)); } catch {} },
  forPet(id) { return this.all().filter((e) => e.pet === id).reduce((s, e) => s + e.amount, 0); },
  total() { return this.all().reduce((s, e) => s + e.amount, 0); },
};

// ---------- synthetic animals ----------
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const NAMES = ["Milo","Luna","Coco","Bobby","Kopi","Mochi","Teddy","Oyen","Lucky","Bella","Max","Nala","Simba","Ginger","Shadow","Tiger","Snowy","Brownie","Comot","Putih","Hitam","Daisy","Rocky","Pepper","Toffee","Biskut","Rusty","Honey","Smokey","Peanut","Kiki","Momo","Bubu","Jojo","Lola","Oreo","Sunny","Patch","Misty","Bandit"];
const SHELTERS = ["Riverside Rescue", "Second Chance Shelter", "Kampung Paws", "Harbour Street Cats", "Hilltop Dog Home"];
function makePets(n) {
  const r = rng(20261215), pick = (a) => a[Math.floor(r() * a.length)], out = [];
  for (let i = 0; i < n; i++) {
    const cat = r() < 0.46 ? 1 : 0, ageRoll = r();
    const age = ageRoll < 0.4 ? 1 + Math.floor(r() * 3) : ageRoll < 0.7 ? 4 + Math.floor(r() * 9) : ageRoll < 0.92 ? 13 + Math.floor(r() * 36) : 49 + Math.floor(r() * 90);
    const three = () => (r() < 0.45 ? 1 : r() < 0.75 ? 2 : 3);
    const p = { id: "demo-" + i, name: pick(NAMES), shelter: pick(SHELTERS), is_cat: cat, age_months: age,
      mixed_breed: r() < 0.72 ? 1 : 0, has_second_breed: r() < 0.25 ? 1 : 0, gender: r() < 0.5 ? 1 : 2,
      color1: 1 + Math.floor(r() * 7), n_colors: 1 + Math.floor(r() * 3), maturity_size: cat ? (r() < 0.6 ? 1 : 2) : 1 + Math.floor(r() * 3),
      fur_length: r() < 0.6 ? 1 : r() < 0.85 ? 2 : 3, vaccinated: three(), dewormed: three(), sterilized: three(),
      health: r() < 0.93 ? 1 : r() < 0.8 ? 2 : 3, quantity: 1, fee: r() < 0.8 ? 0 : 20 + Math.floor(r() * 10) * 10,
      photos: r() < 0.06 ? 0 : 1 + Math.floor(r() * 6), videos: 0, has_name: 1, desc_words: 5 + Math.floor(r() * 90) };
    out.push(p);
  }
  return out;
}
const ageText = (m) => (m < 12 ? m + (m === 1 ? " month" : " months") : (m / 12 >= 2 ? Math.floor(m / 12) + " years" : "1 year"));
function reasons(p) {
  // Plain-language reading of the listing fields that the validation data ties to long waits.
  const r = [];
  if (p.age_months >= 12) r.push("adult, not a puppy or kitten");
  if (p.photos === 0) r.push("no photo on the listing"); else if (p.photos === 1) r.push("only one photo");
  if (p.mixed_breed) r.push("mixed breed");
  if (p.health > 1) r.push("has an injury");
  if (p.fee > 0) r.push("has an adoption fee");
  return r.slice(0, 3);
}

// ---------- sandbox checkout with basic abuse checks ----------
const Pay = (() => {
  const dlg = $("#pay"); let openedAt = 0, done = null, sessionCount = 0;
  $("#payCancel").onclick = () => dlg.close();
  $("#payOk").onclick = () => {
    const err = $("#payErr");
    if (!dlg.open || !done) return;                                                                                   // one confirm per checkout
    if ($("#payForm").website.value) { err.textContent = "This payment could not be processed."; return; }       // honeypot
    if (Date.now() - openedAt < 1200) { err.textContent = "That was very quick. Please confirm again."; openedAt = 0; return; } // scripted clicks
    if (sessionCount >= 8) { err.textContent = "Sandbox limit reached for this visit."; return; }                     // cap
    sessionCount++; dlg.close(); const cb = done; done = null; cb();
  };
  return { ask(title, text, cb) { $("#payTitle").textContent = title; $("#payText").textContent = text; $("#payErr").textContent = ""; done = cb; openedAt = Date.now(); dlg.showModal(); } };
})();
document.querySelectorAll(".amounts").forEach((box) => box.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
}));
const chosen = (box) => Number((box.querySelector("button.on") || box.querySelector("button")).dataset.amt);

// ---------- sponsor queue ----------
let pets = [], shown = 9;
function petCard(p) {
  const c = el("article", "pet" + (p.mine ? " mine" : ""));
  const top = el("div", "top"), av = el("div", "av", p.is_cat ? "🐱" : "🐶");
  av.style.background = ["#f6e3c5", "#dfeee6", "#e3e8f6", "#f4dfe6", "#e9e4f6", "#e6f1d8", "#f1ead7"][p.color1 % 7];
  av.setAttribute("aria-hidden", "true");
  const hd = el("div"); hd.append(el("h3", "", p.name || "Unnamed"), el("div", "meta", `${p.is_cat ? "Cat" : "Dog"}, ${ageText(p.age_months)} · ${p.shelter}`));
  top.append(av, hd);
  const pct = Math.round(p.score * 100);
  const wait = el("div", "wait", `Likely to wait 100+ days: ${pct}%`);
  const bar = el("div", "bar"); const fill = el("i"); fill.style.width = pct + "%"; bar.append(fill);
  const rs = reasons(p); const why = el("div", "why", rs.length ? "On the listing: " + rs.join(", ") + "." : "");
  const raised = el("div", "raised"); const upd = () => { const t = Ledger.forPet(p.id); raised.textContent = t ? `${money(t)} sponsored in this demo` : "Not sponsored yet"; }; upd();
  const amts = el("div", "amounts"); [3, 5, 10].forEach((a, i) => { const b = el("button", i === 1 ? "on" : "", "$" + a); b.dataset.amt = a; b.type = "button"; amts.append(b); });
  amts.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) amts.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b)); });
  const go = el("button", "primary", "Sponsor monthly"); go.type = "button";
  go.onclick = () => { const a = chosen(amts); Pay.ask("Sponsor " + (p.name || "this animal"), `${money(a)} a month towards food and vet care for ${p.name || "this animal"} at ${p.shelter}.`,
    () => { Ledger.add({ pet: p.id, amount: a, kind: "sponsor", at: Date.now() }); upd(); totals(); }); };
  c.append(top, wait, bar, why, raised, amts, go); return c;
}
function totals() {
  const t = Ledger.total(), n = Ledger.all().length;
  $("#totals").textContent = n ? `Sponsored in this demo so far: ${money(t)} across ${n} sandbox payment${n === 1 ? "" : "s"}.` : "No sandbox payments yet in this browser.";
}
function renderQueue() {
  pets.sort((a, b) => b.score - a.score);
  const q = $("#queue"); q.replaceChildren(...pets.slice(0, shown).map(petCard));
  $("#moreBtn").hidden = shown >= pets.length; totals();
  // The animal at the top of the list is who every payment on this page goes to; show it up front.
  const top = pets[0], hp = $("#heroPet");
  if (hp && top) { hp.replaceChildren(el("div", "av", top.is_cat ? "🐱" : "🐶"), el("div", "", ""));
    hp.lastChild.append(el("strong", "", `Right now your help goes to ${top.name}`), el("div", "meta", `${top.is_cat ? "Cat" : "Dog"}, ${ageText(top.age_months)}, at ${top.shelter}. Estimated chance of still waiting after 100 days: ${Math.round(top.score * 100)}%.` + (Ledger.forPet(top.id) ? ` Raised in this demo: ${money(Ledger.forPet(top.id))}.` : "")));
    document.querySelectorAll(".heroName").forEach((n) => (n.textContent = top.name)); }
}
$("#moreBtn").onclick = () => { shown += 9; renderQueue(); };

// ---------- rescuer form ----------
$("#rescForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target), p = { id: "mine-" + Date.now(), mine: true, shelter: "Your listing", quantity: 1, videos: 0, has_second_breed: 0, color1: 1, n_colors: 1 };
  for (const [k, v] of f) p[k] = k === "name" || k === "description" ? String(v).trim() : Number(v);
  p.has_name = p.name ? 1 : 0; p.desc_words = p.description ? p.description.split(/\s+/).length : 0;
  p.age_months = Math.min(255, Math.max(0, Math.round((p.age_years || 0) * 12 + (p.age_extra || 0))));   // the model was trained on ages in months; nobody should have to work that out p.photos = Math.min(30, Math.max(0, p.photos || 0)); p.fee = Math.min(3000, Math.max(0, p.fee || 0));
  p.score = Adoption.score(p);
  pets = pets.filter((x) => !x.mine); pets.push(p); renderQueue();
  const rank = 1 + pets.filter((x) => x.score > p.score).length, out = $("#rescOut"); out.hidden = false; out.replaceChildren();
  out.append(el("div", "big", `Estimated chance of waiting 100+ days: ${Math.round(p.score * 100)}%`),
    el("p", "", `That puts ${p.name || "this animal"} at number ${rank} of ${pets.length} in the sponsor queue (decile ${Adoption.decile(p.score)} of 10 among past listings).`));
  // No "what if you added photos" numbers: within one rescuer's listings, photo count and description
  // length show no reliable link to waiting time (see the notebook), so the model's what-ifs would mislead.
  const drivers = [];
  if (p.age_months >= 12) drivers.push("it is an adult"); else if (p.age_months >= 4) drivers.push("it is past the youngest ages");
  if (p.mixed_breed) drivers.push("it is a mixed breed");
  if (p.is_cat) drivers.push("it is a cat");
  if (p.health > 1) drivers.push("it has an injury");
  if (drivers.length) out.append(el("p", "", "What the estimate mostly rests on: " + drivers.join(", ") + ". None of that is something you can change, which is the reason to ask for sponsorship."));
  out.append(el("p", "note", "Photos and a fuller description are still worth adding, but in past listings from the same rescuer they did not reliably shorten the wait, so no number is shown for them."));
  out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "nearest" });
});

// ---------- photo model ----------
let session = null, photos = [], unlocked = false;
async function photoSession() {
  if (session) return session;
  if (typeof WebAssembly !== "object") throw new Error("this browser has WebAssembly switched off, which the photo model needs");
  ort.env.wasm.wasmPaths = new URL("vendor/ort/", document.baseURI).href; ort.env.wasm.numThreads = 1;
  $("#photoStatus").textContent = "Loading the photo model (20 MB, first time only)…";
  session = await ort.InferenceSession.create("assets/photo_model.onnx", { executionProviders: ["wasm"] });
  return session;
}
function toTensor(img) {
  // Same framing as training: shorter side to 256, centre crop 224, RGB 0..255, channels first.
  const s = 256 / Math.min(img.naturalWidth, img.naturalHeight), w = Math.max(224, Math.round(img.naturalWidth * s)), h = Math.max(224, Math.round(img.naturalHeight * s));
  const c = document.createElement("canvas"); c.width = 224; c.height = 224; const g = c.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high"; g.drawImage(img, -(w - 224) / 2, -(h - 224) / 2, w, h);
  const d = g.getImageData(0, 0, 224, 224).data, out = new Float32Array(3 * 224 * 224), n = 224 * 224;
  for (let i = 0; i < n; i++) { out[i] = d[i * 4]; out[n + i] = d[i * 4 + 1]; out[2 * n + i] = d[i * 4 + 2]; }
  return new ort.Tensor("float32", out, [1, 3, 224, 224]);
}
const loadImg = (file) => new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error("not an image")); i.src = URL.createObjectURL(file); });
// A photo taken with the phone's camera from the file chooser lives in a temporary file that some
// browsers take back as soon as the chooser's value is cleared, and some report it with no file type.
// So: copy the bytes into memory first, and judge a file by whether it decodes, not by its label.
async function keepFiles(list) {
  const out = [];
  for (const f of [...list]) {
    if (f.type && !f.type.startsWith("image/")) continue;
    try { out.push(new File([await f.arrayBuffer()], f.name || "photo.jpg", { type: f.type || "image/jpeg" })); } catch { out.push(f); }
  }
  return out;
}
async function addFiles(list) {
  $("#photoStatus").textContent = "Reading your photo…";
  const files = (await keepFiles(list)).slice(0, 12 - photos.length);
  if (!files.length) { $("#photoStatus").textContent = "Nothing was added: those files are not photos this browser can read."; return; }
  let s; try { s = await photoSession(); } catch (e) { $("#photoStatus").textContent = "The photo model could not load in this browser (" + String(e && e.message || e).slice(0, 80) + ")."; return; }
  let bad = 0, why = "";
  for (const f of files) {
    $("#photoStatus").textContent = `Scoring ${f.name}…`;
    try { const img = await loadImg(f); const t0 = performance.now(); const o = await s.run({ image: toTensor(img) });
      photos.push({ img, name: f.name, score: o.score.data[0], pet: o.pet ? o.pet.data[0] : 1, ms: performance.now() - t0 }); } catch (e) { bad++; why = String(e && e.message || e).slice(0, 80); }
  }
  $("#photoStatus").textContent = bad ? `${bad} photo${bad === 1 ? "" : "s"} could not be read and ${bad === 1 ? "was" : "were"} skipped (${why}).`
    : `${photos.length} photo${photos.length === 1 ? "" : "s"} added.`;
  renderPhotos();
}
const PET_MIN = 0.10;   // below this the image network sees no dog or cat (flags 1.5% of real pet photos; see notebook)
function renderPhotos() {
  const g = $("#photoGrid"), ok = photos.filter((p) => p.pet >= PET_MIN), odd = photos.filter((p) => p.pet < PET_MIN);
  const sorted = [...ok].sort((a, b) => b.score - a.score), best = sorted[0];
  const lo = Math.min(...ok.map((p) => p.score)), hi = Math.max(...ok.map((p) => p.score));
  const tile = (p) => {
    const isOdd = p.pet < PET_MIN, lead = p === best && ok.length > 1;
    const d = el("div", "ph" + (lead ? " best" : "") + (isOdd ? " odd" : "")); const im = el("img"); im.src = p.img.src; im.alt = p.name; d.append(im);
    if (lead) d.append(el("span", "badge", "Lead with this"));
    const cap = el("div", "cap", isOdd ? "Doesn't look like a dog or cat. Not ranked." : unlocked ? `#${sorted.indexOf(p) + 1} of ${sorted.length}` : p.name.slice(0, 22));
    if (unlocked && !isOdd) { const bar = el("div", "bar"), f = el("i"); f.style.width = (hi > lo ? 20 + 80 * (p.score - lo) / (hi - lo) : 100) + "%"; bar.append(f); cap.append(bar); }
    d.append(cap); return d; };
  g.replaceChildren(...(unlocked ? sorted : ok).map(tile), ...odd.map(tile));
  const res = $("#photoResult"); res.hidden = photos.length === 0; if (!photos.length) return;
  const v = $("#photoVerdict");
  if (ok.length === 0) v.textContent = "None of these look like a dog or cat photo, so there is nothing to rank. Try a clearer photo of the pet.";
  else if (ok.length === 1) v.textContent = "Add at least one more photo of the same pet to compare.";
  else { const gap = best.score - sorted[1].score;
    // Wording follows the validation notebook: how often the model ordered two photos correctly at each predicted gap.
    v.textContent = gap >= 20 ? "One photo is clearly ahead. Lead with it. (At this gap the model was right about 4 times in 5.)"
      : gap >= 12 ? "The marked photo is likely the stronger lead. (Right about 3 times in 4 at this gap.)"
      : gap >= 5 ? "The marked photo has a slight edge. (Right a little under 2 times in 3 at this gap.)"
      : "The top photos are too close to call. Use your own judgement."; }
  $("#unlockBox").hidden = unlocked || ok.length < 2; $("#cardBox").hidden = !unlocked || ok.length === 0;
}
const drop = $("#drop");
$("#files").addEventListener("change", async (e) => { const input = e.target; await addFiles(input.files); input.value = ""; });
["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", (e) => addFiles(e.dataTransfer.files));
$("#unlockBtn").onclick = () => { const a = chosen($("#unlockBox .amounts")), top = pets[0];
  Pay.ask("Unlock full ranking", `${money(a)} one time. It goes to ${top.name} at ${top.shelter}, the animal currently at the top of the long-wait list.`,
    () => { Ledger.add({ pet: top.id, amount: a, kind: "photo-unlock", at: Date.now() }); unlocked = true; renderPhotos(); renderQueue(); }); };
$("#cardBtn").onclick = () => {
  const best = photos.filter((p) => p.pet >= PET_MIN).sort((a, b) => b.score - a.score)[0], c = $("#cardCanvas"), g = c.getContext("2d"), name = $("#cardName").value.trim() || "Meet me";
  g.fillStyle = "#1f6f54"; g.fillRect(0, 0, 1080, 1350);
  const i = best.img, s = Math.max(1000 / i.naturalWidth, 1000 / i.naturalHeight), w = i.naturalWidth * s, h = i.naturalHeight * s;
  g.save(); g.beginPath(); g.rect(40, 40, 1000, 1000); g.clip(); g.drawImage(i, 40 + (1000 - w) / 2, 40 + (1000 - h) / 2, w, h); g.restore();
  g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "bold 96px system-ui, sans-serif"; g.fillText(name, 540, 1170, 1000);
  g.font = "44px system-ui, sans-serif"; g.fillText("Looking for a home. Share me.", 540, 1250, 1000);
  const a = $("#cardLink"); a.href = c.toDataURL("image/png"); a.hidden = false; a.textContent = "Download card";
};

// ---------- start ----------
(async function start() {
  try { await Adoption.load(); } catch { $("#queue").textContent = "The long-wait model could not be loaded."; return; }
  const cv = Adoption.cv; $("#cvPrec").textContent = Math.round(cv.top20_precision * 100) + "%"; $("#cvBase").textContent = Math.round(cv.base_rate * 100) + "%";
  pets = makePets(60); pets.forEach((p) => (p.score = Adoption.score(p))); renderQueue();
  if (typeof Care !== "undefined") Care.render();
})();
