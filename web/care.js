"use strict";
// Care streaks: an owner's daily care list for their own pet. A day counts when the list is done and a
// fresh photo of the pet is added. The photo is checked on the device by the same image model as the
// photo picker (see the notebook): it must look like a dog or cat, must not be a photo already used,
// and must look like the pet that was enrolled. Each counted day releases a sandbox sponsor match to a
// long-waiting shelter animal, and every seventh counted day can release the owner's own pledge.
const Care = (() => {
  const KEY = "secondlook.care.v1";
  const TASKS = {
    dog: ["Fresh water", "Meals", "Walk or toilet breaks", "Play or exercise", "Some company"],
    cat: ["Fresh water", "Meals", "Litter box scooped", "Play", "Some company"],
  };
  const MATCH = 0.25, MATCH_CAP = 7.5;       // demo sponsor: 25 cents a counted day, up to $7.50 per pet
  const REUSE_MAX = 0.90;                    // similarity at or above this = a photo already used (flags 1.6% of fresh photos)
  const SAME_MIN = 0.25;                     // similarity below this to every earlier photo = a different animal (flags 2.1% of own-pet photos)
  const KEEP = 40;                           // how many past photo fingerprints to keep (fingerprints only, never the photos)
  let st = load();
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} }
  const day = (off = 0) => { const d = new Date(Date.now() + ((st.offset || 0) + off) * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const today = () => (st.days[day()] = st.days[day()] || { done: [], counted: false });
  const tasks = () => TASKS[st.pet.is_cat ? "cat" : "dog"];
  const counted = () => Object.values(st.days).filter((d) => d.counted).length;
  function streak() { let n = 0, off = st.days[day()] && st.days[day()].counted ? 0 : -1; while (st.days[day(off)] && st.days[day(off)].counted) { n++; off--; } return n; }
  // Fingerprints are stored as 1,280 signed bytes in base64 (about 1.7 KB each).
  const pack = (f) => { const b = new Int8Array(f.length); for (let i = 0; i < f.length; i++) b[i] = Math.max(-127, Math.min(127, Math.round(f[i] * 127 * 4))); return btoa(String.fromCharCode(...new Uint8Array(b.buffer))); };
  const unpack = (s) => { const u = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); return new Int8Array(u.buffer); };
  function cosine(a, b) { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / (Math.sqrt(na * nb) || 1); }
  function target() { return pets.find((p) => p.id === st.target) || pets[0]; }

  async function addPhoto(file) {
    const msg = $("#careMsg"), t = today();
    if (t.counted) { msg.textContent = "Today already counts. Come back tomorrow."; return; }
    if (t.done.length < tasks().length) { msg.textContent = "Tick off the whole list first, then add the photo."; return; }
    let s; try { s = await photoSession(); } catch { msg.textContent = "The photo model could not load in this browser."; return; }
    let o; try { o = await s.run({ image: toTensor(await loadImg(file)) }); } catch (e) { msg.textContent = "That file could not be read as a photo (" + String(e && e.message || e).slice(0, 80) + ")."; return; }
    $("#photoStatus").textContent = "";
    if (!o.embed) { msg.textContent = "This copy of the model cannot check photos."; return; }
    if (o.pet.data[0] < PET_MIN) { msg.textContent = "That doesn't look like a dog or cat, so the day is not counted. Try another photo."; return; }
    const now = pack(o.embed.data), cur = unpack(now), sims = (st.prints || []).map((p) => cosine(cur, unpack(p)));
    const top = sims.length ? Math.max(...sims) : null;
    if (top !== null && top >= REUSE_MAX) { msg.textContent = "That looks like a photo you have already used. Take a new one today."; return; }
    if (top !== null && top < SAME_MIN) { msg.textContent = `That doesn't look like ${st.pet.name}. Try a clearer photo of ${st.pet.name}.`; return; }
    st.prints = [...(st.prints || []), now].slice(-KEEP); t.counted = true;
    const a = target(); let line = `Counted. That is ${counted()} day${counted() === 1 ? "" : "s"} for ${st.pet.name}.`;
    if ((st.matched || 0) + MATCH <= MATCH_CAP) { st.matched = (st.matched || 0) + MATCH; Ledger.add({ pet: a.id, amount: MATCH, kind: "care-match", at: Date.now() }); line += ` The demo sponsor added ${money(MATCH)} for ${a.name}.`; }
    save(); render(); renderQueue(); $("#careMsg").textContent = line;   // render() rebuilt the box, so look the message line up again
    if (st.pledge && counted() % 7 === 0) Pay.ask("Your weekly pledge", `${money(st.pledge)} for seven counted days of care, to ${a.name} at ${a.shelter}.`,
      () => { Ledger.add({ pet: a.id, amount: st.pledge, kind: "care-pledge", at: Date.now() }); st.pledged = (st.pledged || 0) + st.pledge; save(); render(); renderQueue(); });
  }

  function render() {
    const box = $("#careBox"); if (!box) return; box.replaceChildren();
    if (!st.pet) {
      const f = el("form", "form"); f.innerHTML = '<label>Your pet\'s name <input name="name" maxlength="24" required></label>' +
        '<label>Species <select name="is_cat"><option value="0">Dog</option><option value="1">Cat</option></select></label><button class="primary">Start a care streak</button>';
      f.addEventListener("submit", (e) => { e.preventDefault(); st = { pet: { name: f.name.value.trim().slice(0, 24) || "My pet", is_cat: Number(f.is_cat.value) }, days: {}, prints: [], target: pets[0] && pets[0].id, pledge: 0 }; save(); render(); });
      box.append(f); return;
    }
    const t = today(), a = target(), n = counted();
    box.append(el("h3", "", `${st.pet.name}'s care for ${day()}`));
    const list = el("div", "checks");
    tasks().forEach((name, i) => { const l = el("label", "check"), c = el("input"); c.type = "checkbox"; c.checked = t.done.includes(i); c.disabled = t.counted;
      c.onchange = () => { t.done = c.checked ? [...new Set([...t.done, i])] : t.done.filter((x) => x !== i); save(); }; l.append(c, document.createTextNode(" " + name)); list.append(l); });
    box.append(list);
    const up = el("label", "drop small"), inp = el("input"); inp.type = "file"; inp.accept = "image/*"; inp.hidden = true;
    inp.onchange = async () => { const f = inp.files[0]; if (!f) return;     // copy the bytes before the chooser is cleared (camera photos are temporary files)
      $("#careMsg").textContent = "Reading your photo…"; let keep = f; try { keep = new File([await f.arrayBuffer()], f.name || "photo.jpg", { type: f.type || "image/jpeg" }); } catch {}
      inp.value = ""; addPhoto(keep); };
    up.append(inp, el("span", "", t.counted ? "Today is counted ✓" : `Add today's photo of ${st.pet.name}`)); box.append(up);
    const m = el("p", "status"); m.id = "careMsg"; m.setAttribute("role", "status"); box.append(m);
    box.append(el("p", "totals", `Counted days: ${n} · Current streak: ${streak()} · Sponsor match so far: ${money(st.matched || 0)}` + (st.pledged ? ` · Your pledges: ${money(st.pledged)}` : "")));
    box.append(el("p", "", `Your care days fund ${a.name}, a ${a.is_cat ? "cat" : "dog"} at ${a.shelter} with a ${Math.round(a.score * 100)}% estimated chance of waiting 100+ days.`));
    const pl = el("div", "amounts"); pl.append(el("span", "note", "My own pledge for every 7 counted days: "));
    [0, 1, 3, 5].forEach((v) => { const b = el("button", (st.pledge || 0) === v ? "on" : "", v ? "$" + v : "None"); b.type = "button"; b.onclick = () => { st.pledge = v; save(); render(); }; pl.append(b); });
    box.append(pl);
    const row = el("div", "row left"), next = el("button", "", "Demo: jump to the next day"), reset = el("button", "", "Start over");
    next.type = reset.type = "button"; next.onclick = () => { st.offset = (st.offset || 0) + 1; save(); render(); };
    reset.onclick = () => { st = {}; save(); render(); }; row.append(next, reset); box.append(row);
    box.append(el("p", "note", "A day counts when the list is done and a new photo passes three checks on your device: it shows a dog or cat, it is not a photo used before, and it looks like the pet you started with. Photos are never uploaded or stored; only a small fingerprint of each is kept in this browser."));
  }
  return { render, get state() { return st; }, cosine, pack, unpack };
})();
