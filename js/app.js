(function (root) {
  "use strict";
  const NT = root.NT, doc = root.document;
  const { esc, store } = NT;
  const U = NT.ui;

  const S = (NT.S = {
    user: null, d: null, stack: [], date: NT.dayKey(), form: {}, errors: {}, authMode: "register", showPw: false,
    forgotStep: 1, forgotEmail: "", draft: null, lastSaved: null, capTab: "photo", photo: null, sample: "", busy: false,
    problemKind: "nomatch", lastRun: null, fp: { q: "", cat: "all", mode: "add", replaceId: null }, addType: NT.mealByHour(),
    recStrategy: "protein", recOffset: 0, skipped: [], whyRec: null, recCards: [], dishTab: "dish", appendDraft: false, confirmDel: false, confirmAcct: false, ob: 0,
  });
  const SCREEN = NT.SCREEN;
  const PUBLIC = new Set(["ob1", "ob2", "ob3", "auth", "forgot"]);
  const NEEDS_DRAFT = new Set(["result", "editor", "problem"]);
  const hhmm = () => new Date().toTimeString().slice(0, 5);
  const app = () => doc.getElementById("app");
  const $ = (id) => doc.getElementById(id);

  NT.autoName = (dr) => (dr.items.length ? dr.items.slice(0, 2).map((i) => i.name.split(" (")[0]).join(" + ") + (dr.items.length > 2 ? " …" : "") : "Прийом їжі");
  NT.draftName = (dr) => (dr.name || "").trim() || NT.autoName(dr);
  const save = () => { if (S.user) store.set("nt4.data." + S.user, S.d); };
  const dayRef = (k) => (S.d.days[k] = S.d.days[k] || { meals: [], water: 0 });
  const clone = (items) => items.map((i) => ({ ...i, id: NT.uid() }));
  const newDraft = (o = {}) => ({ id: null, origDate: null, date: S.date, type: S.addType || NT.mealByHour(), time: hhmm(), name: "", emoji: "", items: [], note: "", fav: false, src: "manual", conf: null, unknown: [], ...o });

  let toastEl = null, toastTimer = null;
  function toast(msg, undo) {
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    toastEl = doc.createElement("div");
    toastEl.className = "toast"; toastEl.setAttribute("role", "status");
    toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button">Скасувати</button>` : ""}`;
    if (undo) toastEl.querySelector("button").onclick = () => { undo(); toastEl.remove(); };
    doc.body.appendChild(toastEl);
    toastTimer = setTimeout(() => toastEl && toastEl.remove(), 5000);
  }
  const fail = (form, errs) => { S.errors[form] = errs; NT.metrics.log("error", { form, fields: Object.keys(errs).join(",") }); render(); const first = app().querySelector(".field.bad input, .field.bad select, .field.bad textarea"); if (first) first.focus(); };
  const readForm = (f) => {
    const o = {}; const fd = new FormData(f);
    for (const k of new Set(fd.keys())) o[k] = k === "diets" ? fd.getAll(k) : fd.get(k);
    if (f.dataset.form === "setup") { if (!("diets" in o)) o.diets = []; if (!("manualOn" in o)) o.manualOn = ""; }
    return o;
  };

  const pendingHash = [];
  function setHash(id) { try { if (root.location.hash !== "#" + id) { pendingHash.push(id); root.location.hash = id; } } catch (e) {  } }
  const top = () => S.stack[S.stack.length - 1];
  function go(id, o = {}) {
    if (!PUBLIC.has(id) && !S.user) id = "auth";
    if (NEEDS_DRAFT.has(id) && !S.draft && id !== "problem") id = "home";
    if (o.replace) S.stack[S.stack.length - 1] = id; else if (top() !== id) S.stack.push(id);
    S.errors = {}; S.confirmDel = false; show();
  }
  function reroot(...ids) { S.stack = ids; S.errors = {}; show(); }
  function back() { if (S.stack.length > 1) { S.stack.pop(); S.errors = {}; S.confirmDel = false; show(); } else go(S.user ? "home" : "ob1", { replace: true }); }
  function show() { const id = top(); setHash(id); NT.metrics.log("screen", { id }); render(); const c = app().parentElement; if (c) c.scrollTop = 0; root.scrollTo && root.scrollTo(0, 0); }

  function render() {
    if (NT.dictation.isActive()) NT.dictation.stop();
    const id = top(); const fn = SCREEN[id] || SCREEN.home;
    const v = fn();
    const canBack = S.stack.length > 1 && v.back !== false;
    app().innerHTML = `<header class="top">${canBack ? `<button type="button" class="iconbtn" data-act="back" aria-label="Назад">←</button>` : ""}<h1>${v.title || ""}</h1>${v.right || ""}</header><div class="content" data-screen="${id}">${v.body}</div>${v.nav ? navHtml(id) : ""}`;
    if (v.mount) v.mount();
    renderSide();
  }
  function navHtml(id) {
    const items = [["home", "", "Щоденник"], ["recs", "", "Поради"], ["stats", "", "Статистика"], ["profile", "", "Профіль"]];
    return `<nav class="nav" aria-label="Основна навігація">${items.map(([k, e, t]) => `<button type="button" data-act="nav" data-to="${k}" ${id === k ? 'aria-current="page"' : ""}><span class="ico" aria-hidden="true">${e}</span>${t}</button>`).join("")}</nav>`;
  }

  function applyTheme(t) { const h = doc.documentElement; if (!t || t === "auto") h.removeAttribute("data-theme"); else h.setAttribute("data-theme", t); }
  function loadUser(email) {
    S.user = email;
    const base = NT.emptyData(NT.users()[email] ? NT.users()[email].name : "");
    const d = store.get("nt4.data." + email) || base;
    d.settings = { ...base.settings, ...d.settings }; d.disliked = d.disliked || []; d.ownRestr = d.ownRestr || []; d.favorites = d.favorites || []; d.custom = d.custom || []; d.weights = d.weights || [];
    S.d = d; store.set("nt4.session", email); applyTheme(d.settings.theme); S.date = NT.dayKey(); S.skipped = [];
  }
  const afterAuth = () => (S.d.profile ? reroot("home") : reroot("setup"));

  NT.refreshFoodList = () => {
    const box = $("fpList"); if (!box) return;
    const fp = S.fp, q = NT.normalize(fp.q || "");
    let list = [...S.d.custom.map((x) => ({ ...x, mine: true })), ...NT.FOODS];
    if (fp.cat === "mine") list = list.filter((x) => x.mine); else if (fp.cat !== "all") list = list.filter((x) => x.cat === fp.cat);
    if (q) list = list.filter((x) => NT.normalize(x.n).includes(q) || (x.kw || []).some((k) => k.startsWith(q) || q.startsWith(k)));
    const dishes = fp.mode === "replace" || fp.cat === "mine" || (fp.cat !== "all" && fp.cat !== "dish") ? [] : NT.DISHES.filter((x) => !q || NT.normalize(x.n).includes(q) || x.kw.some((k) => k.startsWith(q) || q.startsWith(k) || NT.normalize(x.n).split(" ").some((w) => w.startsWith(q))));
    if (fp.cat === "dish") list = [];
    const shown = list.slice(0, 40);
    const dishHtml = dishes.map((x) => { const t = NT.sumItems(NT.itemsFromDish(x)); return `<div class="item"><div><b>${x.e} ${esc(x.n)}</b><div class="small muted">Страва · ${t.kcal} ккал/порція · Б ${t.p} Ж ${t.f} В ${t.c}</div></div>
      <div class="row"><input type="number" id="dp-${x.id}" value="1" min="0.25" max="5" step="0.25" inputmode="decimal" style="width:70px" aria-label="Порцій: ${esc(x.n)}"><button type="button" class="btn sm primary" data-act="fpAddDish" data-id="${x.id}">Додати</button></div></div>`; }).join("");
    box.innerHTML = dishHtml + (shown.length ? shown.map((x) => `<div class="item"><div><b>${esc(x.n)}</b><div class="small muted">${Math.round(NT.kcalOf(x.p, x.f, x.c))} ккал/100 г · Б ${x.p} Ж ${x.f} В ${x.c}</div></div>
      <div class="row"><input type="number" id="fg-${x.id}" value="${NT.defaultGrams(x)}" min="1" max="2000" inputmode="numeric" style="width:76px" aria-label="Грами: ${esc(x.n)}"><button type="button" class="btn sm primary" data-act="fpAdd" data-id="${x.id}">${fp.mode === "replace" ? "Замінити" : "Додати"}</button></div></div>`).join("") + (list.length > 40 ? `<p class="tiny muted">Показано 40 із ${list.length}. Уточніть пошук.</p>` : "")
      : "") + (!shown.length && !dishes.length ? `<p class="muted small">Нічого не знайдено за запитом «${esc(fp.q)}».</p><button type="button" class="btn block" data-act="ownFromSearch">＋ Додати «${esc(fp.q || "свій продукт")}» як власний</button>` : "");
  };
  NT.updatePreview = () => {
    const f = doc.querySelector('form[data-form="setup"]'); const box = $("normPreview"); if (!f || !box) return;
    const g = (n) => (f.elements[n] ? f.elements[n].value : "");
    const p = { sex: g("sex"), age: +g("age"), height: +g("height"), weight: +g("weight"), activity: +g("activity"), goal: g("goal") };
    const mb = $("manualBox"); if (mb) mb.hidden = !(f.elements.manualOn && f.elements.manualOn.checked);
    if (!(p.age >= 14 && p.height >= 120 && p.weight >= 30)) { box.innerHTML = `<span class="small">Заповніть вік, зріст і вагу — тут з’явиться ваша норма.</span>`; return; }
    if (f.elements.manualOn && f.elements.manualOn.checked && +g("mk") > 0 && +g("mp") > 0) p.manual = { kcal: +g("mk"), p: +g("mp") };
    const t = NT.computeTargets(p);
    box.innerHTML = `<b>Ваша норма на день</b><div class="big">${t.kcal} <span class="small">ккал</span></div><div class="small">Білки ${t.p} г · Жири ${t.f} г · Вуглеводи ${t.c} г · Вода ≈ ${NT.waterGoal(p.weight)} мл</div>${p.manual ? `<div class="tiny muted">Використано ручні значення.</div>` : ""}`;
  };

  SCREEN.dishes = () => {
    const fav = S.dishTab === "fav";
    return {
      title: S.appendDraft ? "Додати до страви" : "Готові страви",
      body: `<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="${!fav}" data-act="dishTab" data-t="dish">Страви</button><button type="button" role="tab" aria-selected="${fav}" data-act="dishTab" data-t="fav"> Улюблене (${S.d.favorites.length})</button></div>
      ${fav ? (S.d.favorites.length ? S.d.favorites.map((f) => `<div class="card row"><span class="emoji">${f.emoji || ""}</span><div class="grow"><b>${esc(f.name)}</b><div class="small muted">${NT.sumItems(f.items).kcal} ккал</div></div><button type="button" class="btn sm primary" data-act="useFav" data-id="${f.id}">Вибрати</button></div>`).join("") : `<div class="card note small">Улюблених поки немає. Позначте  у редакторі страви перед збереженням.</div>`)
        : NT.DISHES.map((x) => { const t = NT.sumItems(NT.itemsFromDish(x)); return `<div class="card row"><span class="emoji">${x.e}</span><div class="grow"><b>${esc(x.n)}</b><div class="small muted">${t.kcal} ккал · ${U.macroLine(t)}</div></div><button type="button" class="btn sm primary" data-act="useDish" data-id="${x.id}">Вибрати</button></div>`; }).join("")}`,
    };
  };

  SCREEN.profile = () => {
    const d = S.d, st = d.settings, p = d.profile, t = d.targets, m = NT.metrics.summary();
    const REQ = [["Онбординг (3 екрани)", "ob1"], ["Авторизація", "auth"], ["Дашборд", "home"], ["Основна дія (введення)", "capture"], ["Результат / зворотний зв’язок", "result"], ["Помилка / Edge case", "problem"], ["Налаштування / профіль", "profile"]];
    return {
      title: "Профіль", nav: true,
      body: `<div class="card"><div class="row"><span class="emoji"></span><div class="grow"><b>${esc(d.name || "Без імені")}</b><div class="small muted">${esc(S.user)}</div></div></div>
        ${p ? `<p class="small" style="margin-top:8px">${NT.GOALS[p.goal]} · ${p.weight} кг · норма ${t.kcal} ккал, білок ${t.p} г</p>` : ""}
        ${U.btn("go", "Змінити параметри та норму", "block", 'data-to="setup"')}</div>
      <section class="card stack"><h3 class="h2">Налаштування</h3>
        <div class="field"><label for="theme">Тема</label><select id="theme" data-act="theme"><option value="auto" ${st.theme === "auto" ? "selected" : ""}>Як у системі</option><option value="light" ${st.theme === "light" ? "selected" : ""}>Світла</option><option value="dark" ${st.theme === "dark" ? "selected" : ""}>Темна</option></select></div>
        <div class="field"><label for="waterGoal">Ціль по воді, мл (сьогодні ≈ ${NT.waterGoal(p ? p.weight : 70)} за вагою)</label><input id="waterGoal" type="number" min="500" max="5000" step="250" value="${st.waterGoal}" data-act="waterGoal"></div>
        <label class="switch"><span>Нагадування про запис їжі<br><span class="tiny muted">У прототипі налаштування лише зберігається</span></span><input type="checkbox" data-act="remind" ${st.reminders ? "checked" : ""}></label>
        ${st.reminders ? `<div class="field"><label for="remindAt">Час нагадування</label><input id="remindAt" type="time" value="${st.remindAt}" data-act="remindAt"></div>` : ""}</section>
      <section class="card stack"><h3 class="h2">Дані</h3>${U.btn("exportData", "Експортувати дані (JSON)", "block")}
        <div id="exportBox"></div>${U.btn("clearDiary", S.confirmDel ? "Так, очистити весь щоденник" : "Очистити щоденник", S.confirmDel ? "danger block" : "block")}</section>
      <section class="card stack"><h3 class="h2">Тестовий режим</h3><p class="small muted">Для юзабіліті-тесту (Think-Aloud) та перевірки крайніх випадків.</p>
        <label class="switch"><span>Імітувати збій розпізнавання фото</span><input type="checkbox" data-act="simFail" ${st.simulateFail ? "checked" : ""}></label>
        <label class="switch"><span>Завжди розпізнавати фото (демо)</span><input type="checkbox" data-act="photoAlways" ${st.photoAlways ? "checked" : ""}></label>
        <div class="small">Екранів: <b>${m.screens}</b> · кліків: <b>${m.clicks}</b> · промахів: <b>${m.misclicks}</b> · правок: <b>${m.corrections}</b> · помилок форм: <b>${m.errors}</b></div>
        <div class="row wrap">${U.btn("showMetrics", "Показати метрики", "sm")}${U.btn("resetMetrics", "Скинути", "sm")}</div><div id="metricsBox"></div>
        <details><summary class="small">Карта обов’язкових екранів (таблиця 3.7)</summary><div class="stack" style="margin-top:8px">${REQ.map(([n, id]) => `<button type="button" class="btn sm" data-act="jump" data-to="${id}">${n} → ${id}</button>`).join("")}</div></details></section>
      <section class="card stack"><h3 class="h2">Акаунт</h3>${U.btn("logout", "Вийти", "block")}${S.confirmAcct ? `<p class="small">Усі дані акаунта буде видалено без можливості відновлення.</p>${U.btn("deleteAccount", "Так, видалити акаунт", "danger block")}${U.btn("cancelAcct", "Скасувати", "ghost block")}` : U.btn("askAcct", "Видалити акаунт", "danger block")}</section>`,
    };
  };

  function renderSide() {
    const el = $("side"); if (!el) return;
    const m = NT.metrics.summary();
    el.innerHTML = `<h2>NutriTrack · клікабельний MVP</h2><p>Прототип застосунку обліку калорій. Дані зберігаються лише у вашому браузері.</p>
      <h2>Сценарій Think-Aloud</h2><ol><li>Створіть акаунт і вкажіть параметри.</li><li>Додайте сніданок голосом або текстом: «2 яйця, тост 50 г і кава з молоком».</li><li>Змініть порцію й видаліть зайвий інгредієнт.</li><li>Додайте страву за фото, спровокуйте помилку (Профіль → Тестовий режим).</li><li>Знайдіть пораду для закриття білка й додайте її.</li><li>Перегляньте статистику та змініть тему.</li></ol>
      <h2>Швидкий перехід</h2><div class="jump">${[["ob1", "Онбординг"], ["auth", "Вхід"], ["home", "Щоденник"], ["add", "Додати"], ["capture", "Введення"], ["result", "Результат"], ["editor", "Редактор"], ["problem", "Помилка"], ["recs", "Поради"], ["stats", "Статистика"], ["profile", "Профіль"]].map(([k, v]) => `<button type="button" class="btn sm" data-act="jump" data-to="${k}">${v}</button>`).join("")}</div>
      <p class="tiny">Сесія: екранів ${m.screens}, кліків ${m.clicks}, промахів ${m.misclicks}.</p>`;
  }

  const val = (id) => ($(id) ? $(id).value : "");
  function problem(kind, extra) { S.problemKind = kind; NT.metrics.log("error", { kind }); if (extra) Object.assign(S, extra); go("problem"); }
  function photoRecognized(run) {
    if (run.hint && run.hint.trim() && NT.parseMeal(run.hint, S.d.custom).items.length) return true;
    const seed = (run.size || 0) * 7 + String(run.name || run.sample || "").length * 13 + String(run.sample || "").length * 5;
    return seed % 7 === 0;
  }
  function startRun(run) {
    S.lastRun = run;
    if (run.tab === "photo" && !navigator.onLine) return problem("offline");
    S.busy = true; render();
    setTimeout(() => {
      S.busy = false;
      if (run.tab === "photo" && S.d.settings.simulateFail) return problem("service");
      if (run.tab === "photo" && !S.d.settings.photoAlways && !photoRecognized(run)) return problem("photo");
      finishRun(run);
    }, 900);
  }
  function finishRun(run) {
    let dr;
    if (run.tab === "photo") {
      let dish, conf;
      if (run.sample) { dish = NT.dishById(run.sample); conf = 88; }
      else { const seed = run.size * 7 + run.name.length * 13; dish = NT.DISHES[(run.size + run.name.length) % NT.DISHES.length]; conf = 40 + (seed % 55); }
      dr = newDraft({ items: NT.itemsFromDish(dish, 1, S.d.custom), name: dish.n, emoji: dish.e, src: "photo", conf });
      if (run.hint && run.hint.trim()) { const r = NT.parseMeal(run.hint, S.d.custom); if (r.items.length) { dr.items = r.items; dr.name = r.dish ? r.dish.n : ""; dr.unknown = r.unknown; dr.conf = Math.max(conf, 82); } }
    } else {
      const r = NT.parseMeal(run.text, S.d.custom);
      if (!r.items.length) { S.draft = null; S.form.prob = run.text; return problem("nomatch"); }
      dr = newDraft({ items: r.items, name: r.dish && r.items.length === r.dish.items.length ? r.dish.n : "", emoji: r.dish ? r.dish.e : "", src: run.tab, conf: r.confidence, unknown: r.unknown, raw: run.text });
    }
    S.draft = dr;
    if (dr.conf < 55) return problem("lowconf");
    go("result");
  }

  function saveDraft() {
    const dr = S.draft;
    if (!dr.items.length) return toast("Додайте хоча б один інгредієнт");
    if (!dr.date) dr.date = NT.dayKey();
    const meal = { id: dr.id || NT.uid(), time: dr.time || hhmm(), type: dr.type, name: NT.draftName(dr), emoji: dr.emoji, items: dr.items.map((i) => ({ ...i })), note: dr.note, src: dr.src };
    if (dr.id && dr.origDate) { const od = S.d.days[dr.origDate]; if (od) od.meals = od.meals.filter((m) => m.id !== dr.id); }
    dayRef(dr.date).meals.push(meal);
    const fi = S.d.favorites.findIndex((f) => f.name === meal.name);
    if (dr.fav && fi < 0) S.d.favorites.push({ id: NT.uid(), name: meal.name, emoji: meal.emoji, items: meal.items.map((i) => ({ ...i })) });
    if (!dr.fav && fi >= 0 && dr.wasFav) S.d.favorites.splice(fi, 1);
    S.lastSaved = { ...meal, date: dr.date }; S.date = dr.date; S.draft = null; save();
    reroot("home", "saved");
  }
  function openMeal(id) {
    const m = S.d.days[S.date].meals.find((x) => x.id === id); if (!m) return;
    const fav = S.d.favorites.some((f) => f.name === m.name);
    S.draft = newDraft({ ...m, items: m.items.map((i) => ({ ...i })), id: m.id, origDate: S.date, date: S.date, fav, wasFav: fav, unknown: [], conf: null });
    go("editor");
  }
  const itemById = (id) => S.draft.items.find((i) => i.id === id);
  function addFoodToDraft(food, g) {
    if (!S.draft) S.draft = newDraft({ src: "catalog" });
    const it = NT.itemFromFood(food, g);
    if (S.fp.mode === "replace") { const idx = S.draft.items.findIndex((i) => i.id === S.fp.replaceId); if (idx >= 0) S.draft.items[idx] = it; else S.draft.items.push(it); NT.metrics.log("correction", { kind: "replace" }); } else S.draft.items.push(it);
    S.fp.mode = "add"; S.fp.replaceId = null;
    toast(`Додано: ${food.n.split(" (")[0]}, ${Math.round(g)} г`);
    if (S.stack[S.stack.length - 2] === "editor") back(); else go("editor", { replace: top() === "foodpick" });
  }

  const joinTxt = (base, t) => (base ? base + (/\s$/.test(base) || /^\s/.test(t) ? "" : " ") + t : t.replace(/^\s+/, ""));
  const SYNC = { voiceText: "voice", txtText: "text", hintText: "hint", probText: "prob" };
  function syncField(id) { if (SYNC[id]) S.form[SYNC[id]] = val(id); }
  function markMic(btn, on) { doc.querySelectorAll(".mic").forEach((b) => { b.classList.toggle("on", on && b === btn); b.setAttribute("aria-pressed", on && b === btn ? "true" : "false"); }); }
  function micClick(btn) {
    const id = btn.dataset.for;
    if (NT.dictation.isActive()) { NT.dictation.stop(); return; }
    if (!NT.dictation.supported()) { toast(NT.dictation.message("unavailable")); NT.metrics.log("error", { kind: "dictation_unavailable" }); const t = $(id); if (t) t.focus(); return; }
    let base = val(id);
    const write = (txt) => { const t = $(id); if (t) { t.value = txt; t.dispatchEvent(new Event("input", { bubbles: true })); } };
    NT.dictation.start({
      onPartial: (t) => write(joinTxt(base, t)),
      onFinal: (t) => { base = joinTxt(base, t); write(base); },
      onState: (st) => { const on = st === "listening" || st === "starting"; markMic(on ? $(id) && doc.querySelector(`.mic[data-for="${id}"]`) : null, on); if (!on) { write(base); const h = $("micHint"); if (h) h.textContent = "Готово. Перевірте текст і натисніть «Розпізнати»."; } else { const h = $("micHint"); if (h) h.textContent = st === "starting" ? "Запускаємо мікрофон…" : "Слухаємо… говоріть природно."; } },
      onError: (code) => { markMic(null, false); NT.metrics.log("error", { kind: "dictation_" + code }); toast(NT.dictation.message(code)); },
    });
  }

  function ensureCapture() { const i = S.stack.lastIndexOf("capture"); if (i >= 0) S.stack.length = i + 1; else S.stack.push("capture"); }
  const A = {
    back, go: (el) => { if (el.dataset.mode) S.authMode = el.dataset.mode; if (el.dataset.kind) S.problemKind = el.dataset.kind; if (el.dataset.to === "forgot") { S.forgotStep = 1; S.form.forgot = {}; } if (el.dataset.to === "custom") S.form.custom = { g: 100 }; if (el.dataset.to === "setup") S.form.setup = null; go(el.dataset.to); },
    nav: (el) => (el.dataset.to === "home" ? reroot("home") : reroot("home", el.dataset.to)),
    obNext: () => { const i = Number(top().slice(2)); if (i < 3) go("ob" + (i + 1)); else { S.authMode = "register"; go("auth"); } },
    obSkip: () => { S.authMode = "register"; go("auth"); },
    authMode: (el) => { S.authMode = el.dataset.mode; S.errors = {}; render(); },
    togglePw: (el) => { S.form.auth = { ...(S.form.auth || {}), ...readForm(el.closest("form")) }; S.showPw = el.checked; render(); },
    dislike: (el) => { const a = S.d.disliked, i = a.indexOf(el.dataset.id); if (i >= 0) a.splice(i, 1); else a.push(el.dataset.id); save(); el.setAttribute("aria-pressed", String(i < 0)); },
    manualToggle: () => NT.updatePreview(),
    day: (el) => { const n = NT.shiftDay(S.date, Number(el.dataset.d)); if (n <= NT.dayKey()) { S.date = n; render(); } },
    copyDay: () => { const y = NT.dayData(NT.shiftDay(S.date, -1)).meals; dayRef(S.date).meals.push(...y.map((m) => ({ ...m, id: NT.uid(), items: clone(m.items) }))); save(); toast(`Скопійовано прийомів: ${y.length}`); render(); },
    water: (el) => { const d = dayRef(S.date); d.water = Math.max(0, d.water + Number(el.dataset.d)); save(); render(); },
    openMeal: (el) => openMeal(el.dataset.id),
    addTo: (el) => { S.addType = el.dataset.type; go("add"); },
    addType: (el) => { S.addType = el.dataset.type; render(); },
    capture: (el) => { S.capTab = el.dataset.tab; S.errors = {}; go("capture"); },
    catalog: () => { if (!S.draft) S.draft = newDraft({ src: "catalog" }); S.fp = { q: "", cat: "all", mode: "add", replaceId: null }; go("foodpick"); },
    catalogAdd: () => { S.fp = { q: "", cat: "all", mode: "add", replaceId: null }; go("foodpick"); },
    dishList: () => { S.dishTab = "dish"; S.appendDraft = false; go("dishes"); },
    favPick: () => { S.dishTab = "fav"; S.appendDraft = true; go("dishes"); },
    dishTab: (el) => { S.dishTab = el.dataset.t; render(); },
    useDish: (el) => { const x = NT.dishById(el.dataset.id), items = NT.itemsFromDish(x, 1, S.d.custom); if (S.appendDraft && S.draft) { S.draft.items.push(...items); toast("Додано до страви"); S.appendDraft = false; back(); } else { S.draft = newDraft({ items, name: x.n, emoji: x.e, src: "dish" }); go("editor"); } },
    useFav: (el) => { const f = S.d.favorites.find((x) => x.id === el.dataset.id); if (!f) return; if (S.appendDraft && S.draft) { S.draft.items.push(...clone(f.items)); S.appendDraft = false; toast("Додано до страви"); back(); } else { S.draft = newDraft({ items: clone(f.items), name: f.name, emoji: f.emoji, fav: true, wasFav: true, src: "favorite" }); go("editor"); } },
    delFav: (el) => { const i = S.d.favorites.findIndex((x) => x.id === el.dataset.id); const [rm] = S.d.favorites.splice(i, 1); save(); render(); toast(`Прибрано з улюбленого: ${rm.name}`, () => { S.d.favorites.splice(i, 0, rm); save(); render(); }); },
    useRecent: (el) => { const recent = []; Object.keys(S.d.days).sort().reverse().forEach((k) => S.d.days[k].meals.forEach((m) => { if (recent.length < 6 && !recent.some((r) => r.name === m.name)) recent.push(m); })); const m = recent[Number(el.dataset.i)]; S.draft = newDraft({ items: clone(m.items), name: m.name, emoji: m.emoji, src: "recent" }); go("editor"); },
    capTab: (el) => { ["voiceText", "txtText", "hintText"].forEach(syncField); S.capTab = el.dataset.tab; S.errors = {}; render(); },
    photoFile: (el) => { const f = el.files && el.files[0]; if (!f) return; if (!/^image\//.test(f.type)) return toast("Оберіть файл зображення (JPG, PNG, HEIC)"); if (f.size > 15 * 1024 * 1024) return toast("Фото завелике — максимум 15 МБ"); S.photo = { name: f.name, size: f.size, url: URL.createObjectURL(f) }; S.errors = {}; syncField("hintText"); render(); },
    sample: (el) => { S.sample = el.value; },
    example: (el) => { const t = $("txtText"); t.value = joinTxt(t.value, el.dataset.text); syncField("txtText"); t.focus(); },
    mic: micClick,
    analyze: () => {
      const tab = S.capTab; ["voiceText", "txtText", "hintText"].forEach(syncField);
      if (tab === "photo") { if (!S.photo && !S.sample) return fail("cap", { sample: "Додайте фото або виберіть зразок страви" }); S.errors = {}; return startRun({ tab, sample: S.photo ? "" : S.sample, name: S.photo ? S.photo.name : "", size: S.photo ? S.photo.size : 0, hint: S.form.hint || "" }); }
      const text = (tab === "voice" ? S.form.voice : S.form.text) || "";
      if (!text.trim()) return fail("cap", { text: tab === "voice" ? "Продиктуйте або введіть, що ви з’їли" : "Опишіть, що ви з’їли" });
      if (text.length > 400) return fail("cap", { text: "Занадто довгий опис — розділіть на кілька прийомів" });
      S.errors = {}; startRun({ tab, text });
    },
    retry: () => { if (S.lastRun) { ensureCapture(); startRun(S.lastRun); } else go("capture"); },
    probText: () => { const t = val("probText").trim(); S.form.prob = t; if (!t) return toast("Спершу опишіть страву словами"); S.capTab = "text"; S.form.text = t; ensureCapture(); startRun({ tab: "text", text: t }); },
    probDish: (el) => { if (!el.value) return; const x = NT.dishById(el.value); S.draft = newDraft({ items: NT.itemsFromDish(x, 1, S.d.custom), name: x.n, emoji: x.e, src: "dish", conf: null }); go("result", { replace: true }); },
    acceptGuess: () => go("result", { replace: true }),
    scale: (el) => { const k = Number(el.dataset.k); S.draft.items.forEach((i) => (i.g = Math.min(2000, Math.max(1, Math.round(i.g * k))))); NT.metrics.log("correction", { kind: "scale" }); render(); },
    grams: (el) => { const i = itemById(el.dataset.id); i.g = Math.min(2000, Math.max(1, Math.round(i.g) + Number(el.dataset.d))); NT.metrics.log("correction", { kind: "grams" }); render(); },
    removeItem: (el) => { const idx = S.draft.items.findIndex((i) => i.id === el.dataset.id); const [rm] = S.draft.items.splice(idx, 1); NT.metrics.log("correction", { kind: "remove" }); render(); toast(`Прибрано: ${rm.name.split(" (")[0]}`, () => { S.draft.items.splice(idx, 0, rm); render(); }); },
    replaceItem: (el) => { S.fp = { q: "", cat: "all", mode: "replace", replaceId: el.dataset.id }; go("foodpick"); },
    addByText: () => { const t = val("addText").trim(); if (!t) return toast("Введіть або продиктуйте, що додати"); const r = NT.parseMeal(t, S.d.custom); if (!r.items.length) return toast("Не впізнали жодного продукту — уточніть назву або оберіть з каталогу"); S.draft.items.push(...r.items); NT.metrics.log("correction", { kind: "addText" }); render(); toast(r.unknown.length ? `Додано ${r.items.length}. Не впізнано: ${r.unknown.join(", ")}` : `Додано позицій: ${r.items.length}`); },
    saveDraft, askDelete: () => { S.confirmDel = true; render(); },
    deleteMeal: () => { const dr = S.draft, day = S.d.days[dr.origDate || dr.date]; const idx = day.meals.findIndex((m) => m.id === dr.id); const [rm] = day.meals.splice(idx, 1); const dk = dr.origDate || dr.date; S.draft = null; S.confirmDel = false; save(); reroot("home"); toast(`Видалено: ${rm.name}`, () => { S.d.days[dk].meals.push(rm); save(); render(); }); },
    addAgain: () => reroot("home", "add"), toHome: () => reroot("home"),
    fpSearch: (el) => { S.fp.q = el.value; NT.refreshFoodList(); },
    fpCat: (el) => { S.fp.cat = el.dataset.cat; render(); },
    fpAdd: (el) => { const g = Number(val("fg-" + el.dataset.id)); if (!(g >= 1 && g <= 2000)) return toast("Вкажіть вагу від 1 до 2000 г"); const food = NT.foodById(el.dataset.id, S.d.custom); addFoodToDraft(food, g); },
    fpAddDish: (el) => { const x = NT.dishById(el.dataset.id), k = Number(val("dp-" + x.id)); if (!(k >= 0.25 && k <= 5)) return toast("Порцій: від 0,25 до 5"); if (!S.draft) S.draft = newDraft({ src: "catalog" }); S.draft.items.push(...NT.itemsFromDish(x, k, S.d.custom)); if (!S.draft.name && !S.draft.items.some((i) => !x.items.some(([f]) => f === i.fid))) { S.draft.name = x.n; S.draft.emoji = x.e; } toast(`Додано страву: ${x.n}`); if (S.stack[S.stack.length - 2] === "editor") back(); else go("editor", { replace: top() === "foodpick" }); },
    ownFromSearch: () => { S.form.custom = { name: S.fp.q.trim(), g: 100 }; go("custom"); },
    addOwn: () => { const f = doc.querySelector('form[data-form="setup"]'); const w = val("ownDiet").trim(); if (w.length < 2) return toast("Введіть слово від 2 символів, напр. «гриби»"); if (S.d.ownRestr.some((x) => x.toLowerCase() === w.toLowerCase())) return toast("Таке обмеження вже є"); if (S.d.ownRestr.length >= 20) return toast("Максимум 20 власних обмежень"); if (f) S.form.setup = readForm(f); S.d.ownRestr.push(w); save(); render(); toast(`Додано обмеження: ${w}`); },
    delOwn: (el) => { const f = doc.querySelector('form[data-form="setup"]'); if (f) S.form.setup = readForm(f); const [rm] = S.d.ownRestr.splice(Number(el.dataset.i), 1); save(); render(); toast(`Прибрано: ${rm}`, () => { S.d.ownRestr.push(rm); save(); render(); }); },
    delCustom: (el) => { const i = S.d.custom.findIndex((x) => x.id === el.dataset.id); const [rm] = S.d.custom.splice(i, 1); save(); render(); toast(`Видалено продукт: ${rm.n}`, () => { S.d.custom.splice(i, 0, rm); save(); render(); }); },
    strategy: (el) => { S.recStrategy = el.dataset.s; S.recOffset = 0; render(); },
    addRec: (el) => { const c = S.recCards[Number(el.dataset.i)]; S.draft = newDraft({ items: clone(c.items), src: "rec", type: NT.mealByHour() }); go("editor"); },
    why: (el) => { S.whyRec = S.recCards[Number(el.dataset.i)]; go("why"); },
    addRecFromWhy: () => { S.draft = newDraft({ items: clone(S.whyRec.items), src: "rec", type: NT.mealByHour() }); go("editor"); },
    skipRec: (el) => { const c = S.recCards[Number(el.dataset.i)]; S.skipped.push(c.items[0].fid); toast("Сховано до кінця сесії", () => { S.skipped.pop(); render(); }); render(); },
    moreRecs: () => { S.recOffset += 4; render(); }, clearSkips: () => { S.skipped = []; S.recOffset = 0; render(); },
    addDishRec: (el) => { const x = NT.dishById(el.dataset.id); S.draft = newDraft({ items: NT.itemsFromDish(x, 1, S.d.custom), name: x.n, emoji: x.e, src: "dish", type: NT.mealByHour() }); go("editor"); },
    recalcWeight: () => { const p = S.d.profile; p.weight = S.d.weights.at(-1).kg; S.d.targets = NT.computeTargets(p); save(); toast(`Норму оновлено: ${S.d.targets.kcal} ккал`); render(); },
    theme: (el) => { S.d.settings.theme = el.value; applyTheme(el.value); store.set("nt4.theme", el.value); save(); },
    waterGoal: (el) => { const v = Number(el.value); if (!(v >= 500 && v <= 5000)) { el.value = S.d.settings.waterGoal; return toast("Ціль по воді: від 500 до 5000 мл"); } S.d.settings.waterGoal = v; save(); },
    remind: (el) => { S.d.settings.reminders = el.checked; save(); render(); }, remindAt: (el) => { S.d.settings.remindAt = el.value; save(); },
    photoAlways: (el) => { S.d.settings.photoAlways = el.checked; save(); toast(el.checked ? "Демо: фото розпізнається завжди" : "Фото розпізнається рідко — частіше потрібен каталог"); },
    simFail: (el) => { S.d.settings.simulateFail = el.checked; save(); toast(el.checked ? "Режим збою ввімкнено: фото не розпізнається" : "Режим збою вимкнено"); },
    exportData: async () => {
      const data = JSON.stringify({ exportedAt: new Date().toISOString(), user: S.user, name: S.d.name, profile: S.d.profile, targets: S.d.targets, days: S.d.days, weights: S.d.weights, favorites: S.d.favorites, customFoods: S.d.custom }, null, 2);
      try {
        const a = doc.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" })); a.download = "nutritrack-export.json"; doc.body.appendChild(a); a.click(); a.remove(); toast("Файл збережено");
      } catch (e) { $("exportBox").innerHTML = `<p class="small muted">Не вдалося зберегти файл — скопіюйте дані вручну:</p><textarea readonly style="min-height:120px">${esc(data)}</textarea>`; }
    },
    showMetrics: () => { $("metricsBox").innerHTML = `<pre class="json">${esc(JSON.stringify({ summary: NT.metrics.summary(), misclicks: NT.metrics.events().filter((e) => e.type === "misclick") }, null, 1))}</pre>`; },
    resetMetrics: () => { NT.metrics.reset(); toast("Метрики скинуто"); render(); },
    jump: (el) => {
      const id = el.dataset.to;
      if (!S.user && !PUBLIC.has(id)) { toast("Спершу увійдіть або створіть акаунт"); return reroot("auth"); }
      if (NEEDS_DRAFT.has(id) && !S.draft) { const x = NT.dishById("caesar"); S.draft = newDraft({ items: NT.itemsFromDish(x), name: x.n, emoji: x.e, src: "dish", conf: 82 }); }
      if (id === "problem") S.problemKind = "nomatch";
      reroot(...(PUBLIC.has(id) || id === "home" ? [id] : ["home", id]));
    },
    clearDiary: () => { if (!S.confirmDel) { S.confirmDel = true; return render(); } S.d.days = {}; S.confirmDel = false; save(); toast("Щоденник очищено"); render(); },
    logout: () => { store.del("nt4.session"); S.user = null; S.d = null; S.draft = null; S.form = {}; applyTheme(store.get("nt4.theme")); S.authMode = "login"; reroot("auth"); },
    askAcct: () => { S.confirmAcct = true; render(); }, cancelAcct: () => { S.confirmAcct = false; render(); },
    deleteAccount: () => { const u = NT.users(); delete u[S.user]; NT.saveUsers(u); store.del("nt4.data." + S.user); A.logout(); S.confirmAcct = false; toast("Акаунт видалено"); },
  };

  const FORMS = {
    async auth(v) {
      const reg = S.authMode === "register", e = {};
      const email = (v.email || "").trim().toLowerCase();
      if (reg) { const x = NT.validate.name(v.name); if (x) e.name = x; }
      const em = NT.validate.email(email); if (em) e.email = em;
      const pw = NT.validate.password(v.password || ""); if (pw) e.password = reg ? pw : (v.password ? "" : pw);
      if (reg && !e.password && v.confirm !== v.password) e.confirm = "Паролі не збігаються";
      if (Object.keys(e).filter((k) => e[k]).length) return fail("auth", e);
      const users = NT.users(), hash = await NT.hashPw(email, v.password);
      if (reg) {
        if (users[email]) return fail("auth", { email: "Акаунт із таким e-mail вже існує — увійдіть" });
        users[email] = { name: v.name.trim(), hash }; NT.saveUsers(users);
        store.set("nt4.data." + email, NT.emptyData(v.name.trim())); loadUser(email); S.form = {}; reroot("setup"); toast("Акаунт створено. Залишилось вказати параметри.");
      } else {
        if (!users[email] || users[email].hash !== hash) return fail("auth", { _form: "Невірний e-mail або пароль. Спробуйте ще раз або відновіть пароль." });
        loadUser(email); S.form = {}; afterAuth();
      }
    },
    forgot(v) { const email = (v.email || "").trim().toLowerCase(); const m = NT.validate.email(email); if (m) return fail("forgot", { email: m }); if (!NT.users()[email]) return fail("forgot", { email: "Акаунт з таким e-mail не знайдено" }); S.forgotEmail = email; S.forgotStep = 2; S.errors = {}; render(); },
    async forgot2(v) { const m = NT.validate.password(v.password || ""); if (m) return fail("forgot2", { password: m }); const u = NT.users(); u[S.forgotEmail].hash = await NT.hashPw(S.forgotEmail, v.password); NT.saveUsers(u); S.form = {}; S.authMode = "login"; reroot("auth"); toast("Пароль змінено — увійдіть із новим"); },
    setup(v) {
      const e = {}; const R = NT.validate.range;
      const nm = NT.validate.name(v.name); if (nm) e.name = nm;
      [["age", R("вік", 14, 100)], ["height", R("зріст", 120, 230)], ["weight", R("вага", 30, 250)]].forEach(([k, fn]) => { const m = fn(v[k]); if (m) e[k] = m; });
      const manual = v.manualOn === "on";
      if (manual) { const a = R("калорії", 1000, 6000)(v.mk); if (a) e.mk = a; const b = R("білок", 20, 400)(v.mp); if (b) e.mp = b; }
      if (Object.keys(e).length) { S.form.setup = { ...v }; return fail("setup", e); }
      const p = { sex: v.sex, age: +v.age, height: +v.height, weight: +v.weight, activity: +v.activity, goal: v.goal, diets: v.diets || [], manual: manual ? { kcal: +v.mk, p: +v.mp } : null };
      const first = !S.d.profile; S.d.profile = p; S.d.name = v.name.trim(); S.d.targets = NT.computeTargets(p);
      if (first) S.d.settings.waterGoal = NT.waterGoal(p.weight);
      const users = NT.users(); if (users[S.user]) { users[S.user].name = S.d.name; NT.saveUsers(users); }
      if (!S.d.weights.length) S.d.weights.push({ date: NT.dayKey(), kg: p.weight });
      save(); S.form.setup = null; if (first) { reroot("home"); toast(`Норма: ${S.d.targets.kcal} ккал на день`); } else { back(); toast("Параметри збережено"); }
    },
    custom(v) {
      const e = {}; const R = NT.validate.range;
      if (!v.name || v.name.trim().length < 2) e.name = "Вкажіть назву (від 2 символів)";
      ["p", "f", "c"].forEach((k) => { const m = R("значення", 0, 100)(v[k]); if (m) e[k] = m; });
      const g = R("порція", 1, 2000)(v.g); if (g) e.g = g;
      if (!Object.keys(e).length && +v.p + +v.f + +v.c > 100) { e.p = "Сума Б+Ж+В на 100 г не може перевищувати 100 г"; }
      if (Object.keys(e).length) { S.form.custom = v; return fail("custom", e); }
      const food = { id: "c" + NT.uid(), n: v.name.trim(), cat: "mine", p: +v.p, f: +v.f, c: +v.c, u: { порція: +v.g }, kw: [NT.normalize(v.name)], t: [], custom: true };
      S.d.custom.push(food); save(); S.form.custom = { g: 100 };
      toast(`Продукт «${food.n}» збережено`);
      if (S.draft) { S.fp = { q: "", cat: "mine", mode: S.fp.mode, replaceId: S.fp.replaceId }; back(); } else render();
    },
    weight(v) { const m = NT.validate.range("вага", 30, 250)(v.kg); if (m) return fail("weight", { kg: m }); S.d.weights.push({ date: NT.dayKey(), kg: Math.round(+v.kg * 10) / 10 }); S.form.weight = null; save(); toast("Вагу записано"); render(); },
  };

  doc.addEventListener("submit", (ev) => { const f = ev.target.closest("form[data-form]"); if (!f) return; ev.preventDefault(); const name = f.dataset.form; const v = readForm(f); S.form[name] = v; FORMS[name](v); });
  doc.addEventListener("click", (ev) => {
    const t = ev.target;
    const dev = doc.querySelector(".device"); const r = dev ? dev.getBoundingClientRect() : null;
    const act = t.closest("[data-act]");
    const interactive = t.closest("button,a,input,select,textarea,label,summary,[data-act]");
    if (r && r.width && ev.clientX >= r.left && ev.clientX <= r.right && t.closest(".device")) {
      NT.metrics.log("click", { screen: top() });
      if (!interactive) NT.metrics.log("misclick", { screen: top(), x: Math.round(((ev.clientX - r.left) / r.width) * 100), y: Math.round(((ev.clientY - r.top) / r.height) * 100) });
    }
    if (!act) return;
    const name = act.dataset.act;
    if (["fpSearch", "photoFile", "sample", "theme", "waterGoal", "remindAt", "probDish"].includes(name)) return;
    if (act.tagName === "SELECT" || (act.tagName === "INPUT" && act.type !== "checkbox")) return;
    if (A[name]) A[name](act, ev);
  });
  doc.addEventListener("change", (ev) => {
    const el = ev.target;
    if (el.dataset.draft && S.draft) { const k = el.dataset.draft; S.draft[k] = el.type === "checkbox" ? el.checked : el.value; if (k === "date" && !el.value) S.draft.date = NT.dayKey(); if (k === "type") S.addType = el.value; if (k === "date" || k === "type") NT.metrics.log("correction", { kind: k }); return; }
    if (el.dataset.gram && S.draft) { const i = itemById(el.dataset.gram), g = Math.round(Number(el.value)); if (!(g >= 1 && g <= 2000)) { toast("Вкажіть вагу від 1 до 2000 г"); el.value = Math.round(i.g); return; } i.g = g; NT.metrics.log("correction", { kind: "grams" }); render(); return; }
    const name = el.dataset.act; if (["photoFile", "sample", "theme", "waterGoal", "remindAt", "probDish"].includes(name) && A[name]) A[name](el);
  });
  doc.addEventListener("input", (ev) => {
    const el = ev.target;
    if (el.dataset.draft === "name" && S.draft) S.draft.name = el.value;
    if (el.id === "fpQ") { S.fp.q = el.value; NT.refreshFoodList(); }
    if (SYNC[el.id]) syncField(el.id);
    const f = el.closest && el.closest("form[data-form]");
    if (f && f.dataset.form === "setup") NT.updatePreview();
    if (f && f.dataset.form === "custom") { const g = (n) => Number(f.elements[n].value) || 0; const b = $("customPreview"); if (b) b.textContent = `Калорійність: ${Math.round(NT.kcalOf(g("p"), g("f"), g("c")))} ккал на 100 г`; }
  });
  doc.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && ev.target.id === "ownDiet") { ev.preventDefault(); A.addOwn(); return; } if (ev.key === "Escape" && NT.dictation.isActive()) NT.dictation.stop(); });
  root.addEventListener("hashchange", () => {
    const id = (root.location.hash || "").slice(1);
    const pi = pendingHash.indexOf(id);
    if (pi >= 0) { pendingHash.splice(0, pi + 1); return; }
    if (!SCREEN[id] || id === top()) return;
    if (S.stack[S.stack.length - 2] === id) { S.stack.pop(); show(); } else go(id);
  });

  async function init() {
    const th = store.get("nt4.theme"); if (th) applyTheme(th);
    NT.dictation.init().then(() => { if (top() === "capture" && !S.busy && S.capTab === "voice") render(); });
    const email = store.get("nt4.session");
    if (email && NT.users()[email]) { loadUser(email); S.stack = [S.d.profile ? "home" : "setup"]; }
    else S.stack = [NT.users() && Object.keys(NT.users()).length ? "auth" : "ob1"];
    if (!S.user) S.authMode = Object.keys(NT.users()).length ? "login" : "register";
    show();
  }
  NT.actions = A; NT.go = go; NT.render = render;
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})(typeof globalThis !== "undefined" ? globalThis : window);
