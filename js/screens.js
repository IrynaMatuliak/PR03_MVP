(function (root) {
  "use strict";
  const NT = root.NT;
  const { esc } = NT;
  const S = () => NT.S;
  const SCREEN = {};
  NT.SCREEN = SCREEN;

  const fv = (form, name, d = "") => { const f = S().form[form]; return f && name in f ? f[name] : d; };
  const fe = (form, name) => (S().errors[form] || {})[name] || "";
  const fld = (form, o) => {
    const err = fe(form, o.name);
    const val = fv(form, o.name, o.value ?? "");
    const attrs = o.attrs || "";
    const control = o.type === "select"
      ? `<select id="${form}-${o.name}" name="${o.name}" ${attrs}>${o.options.map(([v, t]) => `<option value="${esc(v)}" ${String(val) === String(v) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`
      : o.type === "textarea"
        ? `<textarea id="${form}-${o.name}" name="${o.name}" ${attrs}>${esc(val)}</textarea>`
        : `<input id="${form}-${o.name}" name="${o.name}" type="${o.type || "text"}" value="${esc(val)}" ${o.inputmode ? `inputmode="${o.inputmode}"` : ""} ${o.autocomplete ? `autocomplete="${o.autocomplete}"` : ""} ${attrs}>`;
    return `<div class="field ${err ? "bad" : ""}"><label for="${form}-${o.name}">${esc(o.label)}</label>${control}${o.hint ? `<div class="hint">${esc(o.hint)}</div>` : ""}<div class="error" role="alert">${esc(err)}</div></div>`;
  };
  const kc = (n) => `${Math.round(n)} ккал`;
  const mealEmoji = (m) => m.emoji || ({ breakfast: "", lunch: "", dinner: "", snack: "" }[m.type] || "");
  const dateLabel = (k) => (k === NT.dayKey() ? "Сьогодні" : k === NT.shiftDay(NT.dayKey(), -1) ? "Вчора" : k.slice(8) + "." + k.slice(5, 7));
  const macroLine = (t) => `Б ${t.p} · Ж ${t.f} · В ${t.c}`;
  const bar = (label, v, max, color) => `<div class="macro"><div class="row between small"><span>${label}</span><b>${Math.round(v)} / ${Math.round(max)} г</b></div><div class="bar" role="img" aria-label="${label}: ${Math.round(v)} із ${Math.round(max)} г"><i style="--c:${color};width:${Math.min(100, max ? (v / max) * 100 : 0)}%"></i></div></div>`;
  const ring = (v, max) => {
    const r = 54, c = 2 * Math.PI * r, pct = Math.min(1, max ? v / max : 0);
    return `<div class="ring"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--track)" stroke-width="12"/><circle cx="66" cy="66" r="${r}" fill="none" stroke="var(--c-kcal)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg><div class="t"><b>${Math.round(v)}</b><span class="tiny muted">із ${max} ккал</span></div></div>`;
  };
  const mic = (target) => `<button type="button" class="iconbtn mic" data-act="mic" data-for="${target}" aria-label="Диктувати голосом" title="Диктувати голосом"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button>`;
  const footerBtns = (...b) => `<div class="stack" style="margin-top:auto">${b.join("")}</div>`;
  const btn = (act, text, cls = "", extra = "") => `<button type="button" class="btn ${cls}" data-act="${act}" ${extra}>${text}</button>`;
  NT.ui = { fld, fv, fe, kc, bar, ring, mic, btn, mealEmoji, dateLabel, macroLine, footerBtns };

  const dayData = (k) => { const d = S().d.days[k]; return d || { meals: [], water: 0 }; };
  const dayTotals = (k) => NT.sumMeals(dayData(k).meals.map((m) => NT.sumItems(m.items)));
  NT.dayTotals = dayTotals;
  NT.dayData = dayData;

  const OB = [
    { e: "1", t: "Рахуйте їжу за хвилину", d: "Сфотографуйте страву, продиктуйте або напишіть, що з’їли, — застосунок порахує калорії та БЖВ." },
    { e: "2", t: "Результат завжди можна поправити", d: "Розпізнавання буває неточним, тому кожен інгредієнт і порцію можна змінити в грамах або додати свій." },
    { e: "3", t: "Підказки під вашу ціль", d: "Вкажіть ціль, дієту та продукти, які не любите, — отримаєте норму й рекомендації, чим закрити залишок дня." },
  ];
  OB.forEach((o, i) => {
    SCREEN["ob" + (i + 1)] = () => ({
      title: "", back: i > 0,
      right: `<button type="button" class="link" data-act="obSkip">Пропустити</button>`,
      body: `<div class="hero" aria-hidden="true">${o.e}</div><h2 class="big center">${o.t}</h2><p class="muted center">${o.d}</p>
        <div class="dots" role="img" aria-label="Крок ${i + 1} з 3">${OB.map((_, j) => `<i class="${j === i ? "on" : ""}"></i>`).join("")}</div>
        ${footerBtns(btn("obNext", i === 2 ? "Почати" : "Далі", "primary block"), i === 2 ? btn("go", "У мене вже є акаунт", "ghost block", 'data-to="auth" data-mode="login"') : "")}`,
    });
  });

  SCREEN.auth = () => {
    const reg = S().authMode === "register";
    return {
      title: reg ? "Створіть акаунт" : "Вхід", back: S().stack.length > 1,
      body: `<div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="${!reg}" data-act="authMode" data-mode="login">Вхід</button><button type="button" role="tab" aria-selected="${reg}" data-act="authMode" data-mode="register">Реєстрація</button></div>
      <form class="stack" data-form="auth" novalidate>
        ${reg ? fld("auth", { name: "name", label: "Ім’я", autocomplete: "name" }) : ""}
        ${fld("auth", { name: "email", label: "E-mail", type: "email", autocomplete: "email", inputmode: "email" })}
        ${fld("auth", { name: "password", label: "Пароль", type: S().showPw ? "text" : "password", autocomplete: reg ? "new-password" : "current-password", hint: reg ? "Мінімум 8 символів, літери та цифри" : "" })}
        ${reg ? fld("auth", { name: "confirm", label: "Повторіть пароль", type: S().showPw ? "text" : "password", autocomplete: "new-password" }) : ""}
        <label class="check"><input type="checkbox" data-act="togglePw" ${S().showPw ? "checked" : ""}> Показати пароль</label>
        ${S().errors.auth && S().errors.auth._form ? `<div class="card err small" role="alert">${esc(S().errors.auth._form)}</div>` : ""}
        <button class="btn primary block" type="submit">${reg ? "Створити акаунт" : "Увійти"}</button>
        ${reg ? "" : btn("go", "Забули пароль?", "ghost block", 'data-to="forgot"')}
      </form>
      <p class="tiny muted center">Прототип: акаунт і дані зберігаються лише в цьому браузері.</p>`,
    };
  };

  SCREEN.forgot = () => {
    const step = S().forgotStep;
    return {
      title: "Відновлення пароля",
      body: step === 1
        ? `<p class="muted">Вкажіть e-mail акаунта — у прототипі ви одразу зможете задати новий пароль.</p>
           <form class="stack" data-form="forgot" novalidate>${fld("forgot", { name: "email", label: "E-mail", type: "email", inputmode: "email" })}
           <button class="btn primary block" type="submit">Далі</button></form>`
        : `<div class="card soft small">Акаунт знайдено: <b>${esc(S().forgotEmail)}</b></div>
           <form class="stack" data-form="forgot2" novalidate>${fld("forgot2", { name: "password", label: "Новий пароль", type: "password", hint: "Мінімум 8 символів, літери та цифри", autocomplete: "new-password" })}
           <button class="btn primary block" type="submit">Зберегти пароль</button></form>`,
    };
  };

  SCREEN.setup = () => {
    const d = S().d, p = d.profile || {};
    const f = (n, def) => fv("setup", n, p[n] ?? def);
    const manualOn = fv("setup", "manualOn", p.manual ? "on" : "") === "on";
    const diets = S().form.setup && S().form.setup.diets ? S().form.setup.diets : (p.diets || []);
    return {
      title: d.profile ? "Мої параметри" : "Розкажіть про себе", back: Boolean(d.profile),
      body: `<p class="muted small">Ці дані потрібні, щоб розрахувати вашу добову норму калорій і білка. Їх можна змінити будь-коли.</p>
      <form class="stack" data-form="setup" novalidate>
        ${fld("setup", { name: "name", label: "Ім’я", value: d.name || "" })}
        <div class="two">${fld("setup", { name: "sex", label: "Стать", type: "select", value: p.sex || "m", options: [["m", "Чоловіча"], ["f", "Жіноча"]] })}
        ${fld("setup", { name: "age", label: "Вік, років", type: "number", inputmode: "numeric", value: p.age ?? "" })}</div>
        <div class="two">${fld("setup", { name: "height", label: "Зріст, см", type: "number", inputmode: "numeric", value: p.height ?? "" })}
        ${fld("setup", { name: "weight", label: "Вага, кг", type: "number", inputmode: "decimal", attrs: 'step="0.1"', value: p.weight ?? "" })}</div>
        ${fld("setup", { name: "activity", label: "Активність", type: "select", value: p.activity ?? 1.375, options: NT.ACTIVITY })}
        ${fld("setup", { name: "goal", label: "Ціль", type: "select", value: p.goal || "maintain", options: Object.entries(NT.GOALS) })}
        <div class="field"><span class="lbl">Дієтичні обмеження</span>
          ${Object.entries(NT.DIETS).map(([k, v]) => `<label class="check"><input type="checkbox" name="diets" value="${k}" ${diets.includes(k) ? "checked" : ""}> ${v}</label>`).join("")}</div>
        <div class="field"><span class="lbl">Свої обмеження</span>
          <div class="row"><input type="text" id="ownDiet" maxlength="30" placeholder="Напр.: гриби, цукор, свинина" aria-label="Власне обмеження" autocomplete="off">${mic("ownDiet")}<button type="button" class="btn" data-act="addOwn">Додати</button></div>
          <div class="hint">Продукти й страви з цим словом не з’являться в рекомендаціях.</div>
          ${d.ownRestr.length ? `<div class="chips">${d.ownRestr.map((w, i) => `<button type="button" class="chip" aria-pressed="true" data-act="delOwn" data-i="${i}" title="Прибрати">${esc(w)} ✕</button>`).join("")}</div>` : ""}</div>
        <div class="field"><span class="lbl">Не пропонувати в рекомендаціях</span>
          <div class="chips">${NT.FOODS.filter((x) => x.rec).map((x) => `<button type="button" class="chip" aria-pressed="${d.disliked.includes(x.id)}" data-act="dislike" data-id="${x.id}">${esc(x.n.split(" (")[0])}</button>`).join("")}</div></div>
        <label class="check"><input type="checkbox" name="manualOn" value="on" ${manualOn ? "checked" : ""} data-act="manualToggle"> Задати норму вручну</label>
        <div class="two" ${manualOn ? "" : "hidden"} id="manualBox">${fld("setup", { name: "mk", label: "Калорії, ккал", type: "number", inputmode: "numeric", value: p.manual ? p.manual.kcal : "" })}
        ${fld("setup", { name: "mp", label: "Білок, г", type: "number", inputmode: "numeric", value: p.manual ? p.manual.p : "" })}</div>
        <div class="card soft" id="normPreview" aria-live="polite"></div>
        <button class="btn primary block" type="submit">${d.profile ? "Зберегти" : "Зберегти й перейти до щоденника"}</button>
      </form>`,
      mount: () => NT.updatePreview && NT.updatePreview(),
    };
  };

  SCREEN.home = () => {
    const s = S(), d = s.d, t = d.targets, k = s.date, day = dayData(k), tot = dayTotals(k);
    const isToday = k === NT.dayKey();
    const over = tot.kcal - t.kcal;
    const yKey = NT.shiftDay(k, -1);
    const canCopy = !day.meals.length && dayData(yKey).meals.length;
    const wGoal = d.settings.waterGoal, glasses = Math.round(wGoal / 250);
    const sections = Object.entries(NT.MEALS).map(([type, label]) => {
      const ms = day.meals.filter((m) => m.type === type).sort((a, b) => a.time.localeCompare(b.time));
      const sum = NT.sumMeals(ms.map((m) => NT.sumItems(m.items)));
      return `<section class="card"><div class="row between"><h3 class="h2">${label}</h3><span class="small muted">${ms.length ? kc(sum.kcal || 0) : ""}</span></div>
        ${ms.length ? ms.map((m) => { const x = NT.sumItems(m.items); return `<button type="button" class="meal" data-act="openMeal" data-id="${m.id}"><span class="emoji">${mealEmoji(m)}</span><span class="grow"><b>${esc(m.name)}</b><br><span class="small muted">${esc(m.time)} · ${macroLine(x)}</span></span><b>${x.kcal}</b></button>`; }).join("") : `<p class="small muted" style="padding:8px 0">Нічого не додано</p>`}
        <button type="button" class="btn sm ghost" data-act="addTo" data-type="${type}">+ Додати</button></section>`;
    }).join("");
    return {
      title: `Привіт, ${esc((d.name || "").split(" ")[0] || "друже")}`, nav: true,
      body: `<div class="row between"><button type="button" class="iconbtn" data-act="day" data-d="-1" aria-label="Попередній день">‹</button><div class="center"><b>${dateLabel(k)}</b><div class="tiny muted">${k}</div></div><button type="button" class="iconbtn" data-act="day" data-d="1" aria-label="Наступний день" ${isToday ? "disabled" : ""}>›</button></div>
      <div class="card"><div class="row">${ring(tot.kcal, t.kcal)}<div class="stack grow">${bar("Білки", tot.p, t.p, "var(--c-p)")}${bar("Жири", tot.f, t.f, "var(--c-f)")}${bar("Вуглеводи", tot.c, t.c, "var(--c-c)")}</div></div>
        <p class="small ${over > 0 ? "" : "muted"}" style="margin-top:10px">${over > 0 ? `Норму перевищено на ${over} ккал — це нормально, завтра новий день.` : `Залишилось ${t.kcal - tot.kcal} ккал і ${Math.max(0, t.p - tot.p)} г білка.`}</p></div>
      ${btn("go", "＋ Додати прийом їжі", "primary block", 'data-to="add"')}
      ${canCopy ? btn("copyDay", "Скопіювати прийоми з вчора", "block") : ""}
      ${sections}
      <div class="card"><div class="row between"><h3 class="h2">Вода</h3><b>${day.water} / ${wGoal} мл</b></div>
        <div class="bar" style="margin:8px 0"><i style="--c:var(--c-p);width:${Math.min(100, (day.water / wGoal) * 100)}%"></i></div>
        <div class="row"><button type="button" class="btn sm" data-act="water" data-d="-250" ${day.water ? "" : "disabled"}>− склянка</button><button type="button" class="btn sm primary" data-act="water" data-d="250">+ склянка (250 мл)</button><span class="tiny muted">ціль ≈ ${glasses} скл.</span></div></div>`,
    };
  };

  SCREEN.add = () => {
    const s = S(), d = s.d;
    const recent = [];
    Object.keys(d.days).sort().reverse().forEach((k) => d.days[k].meals.forEach((m) => { if (recent.length < 6 && !recent.some((r) => r.name === m.name)) recent.push(m); }));
    return {
      title: "Додати їжу",
      body: `<div class="field"><span class="lbl">Прийом їжі</span><div class="chips" role="group">${Object.entries(NT.MEALS).map(([k, v]) => `<button type="button" class="chip" aria-pressed="${s.addType === k}" data-act="addType" data-type="${k}">${v}</button>`).join("")}</div></div>
      <div class="tiles">
        <button type="button" class="tile" data-act="capture" data-tab="photo"><span class="e"></span><b>Фото страви</b><span class="tiny muted">Розпізнавання (демо, рідко)</span></button>
        <button type="button" class="tile" data-act="capture" data-tab="voice"><span class="e"></span><b>Голосом</b><span class="tiny muted">Продиктуйте, що з’їли</span></button>
        <button type="button" class="tile" data-act="capture" data-tab="text"><span class="e"></span><b>Текстом</b><span class="tiny muted">«2 яйця і тост 50 г»</span></button>
        <button type="button" class="tile" data-act="catalog"><span class="e"></span><b>Каталог</b><span class="tiny muted">${NT.FOODS.length}+ продуктів</span></button>
        <button type="button" class="tile" data-act="go" data-to="custom"><span class="e"></span><b>Свій продукт</b><span class="tiny muted">Вказати БЖВ самому</span></button>
        <button type="button" class="tile" data-act="dishList"><span class="e"></span><b>Готові страви</b><span class="tiny muted">${NT.DISHES.length} рецептів</span></button>
      </div>
      ${d.favorites.length ? `<section class="card"><h3 class="h2">Улюблене</h3>${d.favorites.map((f) => `<div class="item"><div><b>${f.emoji || ""} ${esc(f.name)}</b><div class="small muted">${kc(NT.sumItems(f.items).kcal)}</div></div><div class="row"><button type="button" class="btn sm primary" data-act="useFav" data-id="${f.id}">Додати</button><button type="button" class="iconbtn" data-act="delFav" data-id="${f.id}" aria-label="Прибрати з улюбленого">✕</button></div></div>`).join("")}</section>` : ""}
      ${recent.length ? `<section class="card"><h3 class="h2">Нещодавнє</h3>${recent.map((m, i) => `<div class="item"><div><b>${esc(m.name)}</b><div class="small muted">${kc(NT.sumItems(m.items).kcal)}</div></div><button type="button" class="btn sm" data-act="useRecent" data-i="${i}">Повторити</button></div>`).join("")}</section>` : ""}`,
    };
  };

  const EXAMPLES = ["2 яйця, тост 50 г і кава з молоком", "гречка 200 г і куряче філе 120 г", "салат цезар", "банан, йогурт і жменя мигдалю", "півтори порції борщу", "протеїновий коктейль"];
  SCREEN.capture = () => {
    const s = S(), tab = s.capTab;
    if (s.busy) return { title: "Аналізуємо…", back: false, body: `<div class="spin" role="status" aria-label="Завантаження"></div><p class="center muted">${tab === "photo" ? "Розпізнаємо страву на фото" : "Розбираємо ваш опис на інгредієнти"}…</p>` };
    const photo = s.photo;
    const body = tab === "photo"
      ? `<div class="card stack"><label class="btn block" for="photoFile">${photo ? "Змінити фото" : "Зробити або вибрати фото"}</label>
          <input class="sr" id="photoFile" type="file" accept="image/*" capture="environment" data-act="photoFile">
          ${photo ? `<img src="${photo.url}" alt="Ваше фото страви" style="width:100%;max-height:200px;object-fit:cover;border-radius:12px"><div class="tiny muted">${esc(photo.name)} · ${Math.round(photo.size / 1024)} КБ</div>` : ""}
          <div class="field ${fe("cap", "sample") ? "bad" : ""}"><label for="cap-sample">або оберіть зразок страви (демо без камери)</label><select id="cap-sample" name="sample" data-act="sample"><option value="">— не обрано —</option>${NT.DISHES.map((x) => `<option value="${x.id}" ${s.sample === x.id ? "selected" : ""}>${x.e} ${esc(x.n)}</option>`).join("")}</select><div class="error" role="alert">${esc(fe("cap", "sample"))}</div></div>
          <div class="field"><label for="hintText">Підказка (необов’язково)</label><div class="row"><textarea id="hintText" style="min-height:60px" placeholder="Напр.: куряче філе 150 г, без соусу">${esc(s.form.hint || "")}</textarea>${mic("hintText")}</div></div></div>
        <p class="tiny muted">Демо: у прототипі розпізнавання фото імітоване і впізнає лише прості страви — найчастіше потрібно обрати продукти в каталозі.</p>`
      : tab === "voice"
        ? `<div class="card stack center"><button type="button" class="iconbtn mic bigmic" data-act="mic" data-for="voiceText" aria-label="Почати диктування"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg></button><p class="small muted" id="micHint">${NT.dictation.supported() ? "Натисніть і розкажіть, що ви з’їли. Наприклад: «на обід гречка з куркою і салат»." : "Диктування в цьому браузері недоступне — введіть текст нижче."}</p>
          <div class="field ${fe("cap", "text") ? "bad" : ""}" style="text-align:left"><label for="voiceText">Розпізнаний текст (можна редагувати)</label><textarea id="voiceText" placeholder="Тут з’явиться ваш голос…">${esc(s.form.voice || "")}</textarea><div class="error" role="alert">${esc(fe("cap", "text"))}</div></div></div>`
        : `<div class="card stack"><div class="field ${fe("cap", "text") ? "bad" : ""}"><label for="txtText">Що ви з’їли?</label><div class="row" style="align-items:flex-start"><textarea id="txtText" placeholder="Напр.: 2 яйця, тост 50 г і кава з молоком">${esc(s.form.text || "")}</textarea>${mic("txtText")}</div><div class="hint">Розділяйте комою або «і». Можна вказувати грами, штуки, ложки, склянки.</div><div class="error" role="alert">${esc(fe("cap", "text"))}</div></div>
          <div class="chips">${EXAMPLES.map((e) => `<button type="button" class="chip" data-act="example" data-text="${esc(e)}">${esc(e)}</button>`).join("")}</div></div>`;
    return {
      title: "Що ви з’їли?",
      body: `<div class="tabs" role="tablist">${[["photo", "Фото"], ["voice", "Голос"], ["text", "Текст"]].map(([k, v]) => `<button type="button" role="tab" aria-selected="${tab === k}" data-act="capTab" data-tab="${k}">${v}</button>`).join("")}</div>
      ${body}${footerBtns(btn("analyze", "Розпізнати", "primary block"))}`,
    };
  };

  const itemRow = (i) => { const m = NT.itemMacros(i); return `<div class="item"><div><b>${esc(i.name)}</b><div class="small muted">${Math.round(i.g)} г · ${macroLine(m)}</div></div><b>${m.kcal}</b></div>`; };
  SCREEN.result = () => {
    const dr = S().draft, tot = NT.sumItems(dr.items), conf = dr.conf;
    return {
      title: "Результат",
      body: `<div class="card"><div class="row between"><div><h2 class="h2">${dr.emoji || ""} ${esc(NT.draftName(dr))}</h2><div class="small muted">${NT.MEALS[dr.type]} · ${dr.time}</div></div>${conf != null ? `<span class="badge ${conf < 70 ? "warn" : ""}">${conf}% впевн.</span>` : ""}</div>
        <div class="row" style="margin:12px 0"><div class="big">${tot.kcal}</div><div class="muted">ккал<br><span class="small">${macroLine(tot)}</span></div></div>
        <div>${dr.items.map(itemRow).join("")}</div></div>
      ${dr.unknown.length ? `<div class="card note small"><b>Не впізнано:</b> ${dr.unknown.map(esc).join(", ")}. Додайте ці продукти вручну на екрані редагування.</div>` : ""}
      ${dr.src === "photo" ? `<div class="card note small">Це демонстраційне розпізнавання: перевірте інгредієнти та порцію.</div>` : ""}
      <div class="card"><span class="lbl">Швидко змінити порцію</span><div class="chips" style="margin-top:6px">${[[0.5, "½"], [0.75, "¾"], [1.25, "×1,25"], [1.5, "×1,5"], [2, "×2"]].map(([k, t]) => `<button type="button" class="chip" data-act="scale" data-k="${k}">${t}</button>`).join("")}</div></div>
      ${footerBtns(btn("saveDraft", "Зберегти в щоденник", "primary block"), btn("go", "Редагувати інгредієнти", "block", 'data-to="editor"'), btn("go", "Це не те — спробувати інакше", "ghost block", 'data-to="problem" data-kind="nomatch"'))}`,
    };
  };

  SCREEN.editor = () => {
    const dr = S().draft, t = S().d.targets, tot = NT.sumItems(dr.items);
    const day = NT.dayTotals(dr.date); const after = day.kcal + (dr.id ? 0 : tot.kcal);
    return {
      title: dr.id ? "Редагування" : "Складіть страву",
      right: dr.id ? "" : "",
      body: `<div class="card stack">
        <div class="field"><label for="ed-name">Назва</label><input id="ed-name" type="text" data-draft="name" value="${esc(dr.name)}" placeholder="${esc(NT.autoName(dr))}" maxlength="60"></div>
        <div class="two"><div class="field"><label for="ed-type">Прийом їжі</label><select id="ed-type" data-draft="type">${Object.entries(NT.MEALS).map(([k, v]) => `<option value="${k}" ${dr.type === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
        <div class="field"><label for="ed-time">Час</label><input id="ed-time" type="time" data-draft="time" value="${dr.time}"></div></div>
        <div class="field"><label for="ed-date">Дата</label><input id="ed-date" type="date" data-draft="date" value="${dr.date}" max="${NT.dayKey()}" min="${NT.shiftDay(NT.dayKey(), -30)}"></div></div>
      <div class="card"><div class="row between"><h3 class="h2">Інгредієнти</h3><span class="small muted">${dr.items.length} поз.</span></div>
        ${dr.items.length ? dr.items.map((i) => { const m = NT.itemMacros(i); return `<div class="item"><div><b>${esc(i.name)}</b><div class="small muted">${macroLine(m)} · ${m.kcal} ккал</div></div>
          <div class="row"><button type="button" class="iconbtn" data-act="replaceItem" data-id="${i.id}" aria-label="Замінити ${esc(i.name)}" title="Замінити">⇄</button><button type="button" class="iconbtn" data-act="removeItem" data-id="${i.id}" aria-label="Видалити ${esc(i.name)}">✕</button></div>
          <div class="stepper" style="grid-column:1/-1"><button type="button" data-act="grams" data-id="${i.id}" data-d="-10" aria-label="Менше на 10 грамів">−</button><input type="number" inputmode="numeric" min="1" max="2000" value="${Math.round(i.g)}" data-gram="${i.id}" aria-label="Грами: ${esc(i.name)}"><span class="small muted">г</span><button type="button" data-act="grams" data-id="${i.id}" data-d="10" aria-label="Більше на 10 грамів">+</button></div></div>`; }).join("") : `<p class="muted small" style="padding:8px 0">Список порожній — додайте інгредієнти нижче.</p>`}
        <div class="row wrap" style="margin-top:8px"><button type="button" class="btn sm" data-act="catalogAdd">＋ З каталогу</button><button type="button" class="btn sm" data-act="go" data-to="custom">＋ Свій продукт</button><button type="button" class="btn sm" data-act="favPick"> З улюбленого</button></div></div>
      <div class="card stack"><label class="lbl" for="addText">Додати текстом або голосом</label><div class="row" style="align-items:flex-start"><textarea id="addText" style="min-height:56px" placeholder="Напр.: ложка оливкової олії і 30 г сиру"></textarea>${mic("addText")}</div><button type="button" class="btn sm" data-act="addByText">Додати до страви</button></div>
      <div class="card"><span class="lbl">Змінити всю порцію</span><div class="chips" style="margin-top:6px">${[[0.5, "½"], [0.75, "¾"], [1.25, "×1,25"], [1.5, "×1,5"], [2, "×2"]].map(([k, v]) => `<button type="button" class="chip" data-act="scale" data-k="${k}">${v}</button>`).join("")}</div></div>
      <div class="card stack"><div class="field"><label for="ed-note">Нотатка</label><input id="ed-note" type="text" data-draft="note" maxlength="120" value="${esc(dr.note)}" placeholder="Напр.: домашня, без солі"></div><label class="check"><input type="checkbox" data-draft="fav" ${dr.fav ? "checked" : ""}>  Додати до улюбленого</label></div>
      <div class="card soft"><div class="row between"><div><div class="big">${tot.kcal} <span class="small">ккал</span></div><div class="small">${macroLine(tot)}</div></div><div class="small muted" style="text-align:right">Після цього за день:<br><b>${after} / ${t.kcal}</b></div></div></div>
      ${footerBtns(btn("saveDraft", dr.id ? "Зберегти зміни" : "Зберегти в щоденник", "primary block"), dr.id ? (S().confirmDel ? btn("deleteMeal", "Так, видалити прийом їжі", "danger block") : btn("askDelete", "Видалити прийом їжі", "danger block")) : "")}`,
    };
  };

  SCREEN.saved = () => {
    const m = S().lastSaved, t = S().d.targets, tot = NT.sumItems(m.items), day = NT.dayTotals(m.date);
    return {
      title: "Збережено", back: false,
      body: `<div class="hero" aria-hidden="true"></div><h2 class="big center">Додано до щоденника</h2><p class="center muted">${esc(m.name)} · ${tot.kcal} ккал</p>
      <div class="card"><div class="small muted">Стан за ${NT.ui.dateLabel(m.date).toLowerCase()}</div>${bar("Калорії", day.kcal, t.kcal, "var(--c-kcal)").replace("г</b>", "</b>")}${bar("Білки", day.p, t.p, "var(--c-p)")}<p class="small" style="margin-top:8px">${day.kcal <= t.kcal ? `Залишилось ${t.kcal - day.kcal} ккал і ${Math.max(0, t.p - day.p)} г білка.` : `Норму калорій перевищено на ${day.kcal - t.kcal} ккал.`}</p></div>
      ${footerBtns(btn("go", "Що з’їсти далі? Рекомендації", "primary block", 'data-to="recs"'), btn("addAgain", "Додати ще", "block"), btn("toHome", "До щоденника", "ghost block"))}`,
    };
  };

  const PROBLEMS = {
    nomatch: { e: "?", t: "Не вдалося впізнати страву", d: "Ми не знайшли в описі відомих продуктів. Спробуйте описати інакше або виберіть вручну." },
    lowconf: { e: "?", t: "Не впевнені у результаті", d: "Розпізнавання вдалося лише частково. Перевірте припущення або уточніть текстом." },
    service: { e: "!", t: "Сервіс розпізнавання не відповів", d: "Таке буває. Ваш запис не втрачено — спробуйте ще раз або додайте вручну." },
    photo: { e: "?", t: "Фото не розпізнано", d: "Не вдалося впізнати страву на знімку. Оберіть продукти або готову страву в каталозі — це займе кілька секунд." },
    offline: { e: "!", t: "Немає підключення до інтернету", d: "Розпізнавання фото потребує мережі. Описати страву текстом або обрати з каталогу можна й без неї." },
  };
  SCREEN.problem = () => {
    const s = S(), kind = s.problemKind, P = PROBLEMS[kind];
    const guess = s.draft && s.draft.items.length ? s.draft : null;
    return {
      title: "Щось пішло не так",
      body: `<div class="hero" aria-hidden="true">${P.e}</div><h2 class="h2 center">${P.t}</h2><p class="muted center">${P.d}</p>
      ${kind === "lowconf" && guess ? `<div class="card"><span class="lbl">Наше припущення (${guess.conf}%)</span>${guess.items.map(itemRow).join("")}${guess.unknown.length ? `<p class="small muted">Не впізнано: ${guess.unknown.map(esc).join(", ")}</p>` : ""}${btn("acceptGuess", "Прийняти й перевірити", "primary block")}</div>` : ""}
      ${kind === "photo" ? btn("catalog", "Обрати в каталозі", "primary block") + btn("back", "Зробити інше фото", "block") : ""}
      ${kind === "service" || kind === "offline" ? btn("retry", "Спробувати ще раз", "primary block") : ""}
      <div class="card stack"><label class="lbl" for="probText">Опишіть словами</label><div class="row" style="align-items:flex-start"><textarea id="probText" style="min-height:64px" placeholder="Напр.: омлет із сиром і тост">${esc(s.form.prob || "")}</textarea>${mic("probText")}</div>${btn("probText", "Розпізнати текст", "block")}</div>
      <div class="card stack"><div class="field"><label for="probDish">Або оберіть готову страву</label><select id="probDish" data-act="probDish"><option value="">— обрати —</option>${NT.DISHES.map((x) => `<option value="${x.id}">${x.e} ${esc(x.n)}</option>`).join("")}</select></div>${btn("catalog", "Шукати в каталозі продуктів", "block")}</div>`,
    };
  };

  SCREEN.foodpick = () => {
    const fp = S().fp;
    const cats = [["all", "Усі"], ["dish", "Страви"], ...Object.entries(NT.CATS), ["mine", "Мої"]];
    return {
      title: fp.mode === "replace" ? "Замінити продукт" : "Каталог",
      body: `<div class="row"><input type="text" id="fpQ" placeholder="Пошук: продукт або страва (цезар, млинці…)" value="${esc(fp.q)}" aria-label="Пошук" autocomplete="off" data-act="fpSearch">${mic("fpQ")}</div>
      <div class="chips" role="group">${cats.map(([k, v]) => `<button type="button" class="chip" aria-pressed="${fp.cat === k}" data-act="fpCat" data-cat="${k}">${v}</button>`).join("")}</div>
      <div id="fpList" class="card"></div>
      ${btn("go", "Не знайшли? Створити власний продукт", "ghost block", 'data-to="custom"')}`,
      mount: () => NT.refreshFoodList(),
    };
  };

  SCREEN.custom = () => {
    const d = S().d;
    return {
      title: "Власний продукт",
      body: `<p class="muted small">Вкажіть поживність на 100 г — за етикеткою на упаковці. Продукт збережеться й з’явиться в каталозі та розпізнаванні тексту.</p>
      <form class="stack" data-form="custom" novalidate>
        ${fld("custom", { name: "name", label: "Назва", attrs: 'maxlength="50"' })}
        <div class="three">${fld("custom", { name: "p", label: "Білки, г", type: "number", inputmode: "decimal", attrs: 'step="0.1"' })}${fld("custom", { name: "f", label: "Жири, г", type: "number", inputmode: "decimal", attrs: 'step="0.1"' })}${fld("custom", { name: "c", label: "Вуглев., г", type: "number", inputmode: "decimal", attrs: 'step="0.1"' })}</div>
        ${fld("custom", { name: "g", label: "Типова порція, г", type: "number", inputmode: "numeric", value: 100, hint: "Скільки грамів додавати за замовчуванням" })}
        <div class="card soft small" id="customPreview" aria-live="polite">Калорійність: —</div>
        <button class="btn primary block" type="submit">Зберегти продукт</button></form>
      ${d.custom.length ? `<section class="card"><h3 class="h2">Мої продукти</h3>${d.custom.map((x) => `<div class="item"><div><b>${esc(x.n)}</b><div class="small muted">${Math.round(NT.kcalOf(x.p, x.f, x.c))} ккал/100 г · Б ${x.p} Ж ${x.f} В ${x.c}</div></div><button type="button" class="iconbtn" data-act="delCustom" data-id="${x.id}" aria-label="Видалити ${esc(x.n)}">✕</button></div>`).join("")}</section>` : ""}`,
    };
  };

  SCREEN.recs = () => {
    const s = S(), d = s.d, t = d.targets, k = NT.dayKey(), eaten = dayTotals(k);
    const defP = Math.max(0, t.p - eaten.p), room = t.kcal - eaten.kcal;
    const diets = (d.profile && d.profile.diets) || [];
    const cards = NT.recommend({ targets: t, eaten, strategy: s.recStrategy, diets, disliked: d.disliked, own: d.ownRestr, skipped: s.skipped, custom: d.custom, offset: s.recOffset });
    s.recCards = cards;
    const dishes = NT.DISHES.filter((x) => NT.allowed(x, diets, [], d.ownRestr) && !x.items.some(([f]) => d.disliked.includes(f)))
      .map((x) => ({ x, tot: NT.sumItems(NT.itemsFromDish(x)) })).filter((o) => o.tot.kcal <= Math.max(250, room + 80))
      .sort((a, b) => b.tot.p - a.tot.p).slice(0, 3);
    const tips = [];
    const hour = new Date().getHours();
    if (!dayData(k).meals.length) tips.push("Сьогодні ще нічого не додано — почніть із сніданку.");
    if (defP > 40 && hour >= 15) tips.push(`До норми бракує ${defP} г білка — додайте порцію м’яса, риби, сиру або бобових.`);
    if (dayData(k).water < d.settings.waterGoal / 2 && hour >= 14) tips.push("Води випито менше половини цілі — склянка зараз не завадить.");
    if (room < 0) tips.push("Калорійність дня вже вище норми: оберіть легший варіант — овочі, кисломолочне.");
    if (d.profile && d.profile.goal === "gain" && room > 400) tips.push("Для набору маси не пропускайте прийоми їжі: додайте щільний перекус.");
    if (!tips.length) tips.push("День іде за планом. Дотримуйтесь регулярних прийомів їжі.");
    const names = { protein: "Закрити білок", calories: "Закрити калорії", balanced: "Збалансовано" };
    return {
      title: "Рекомендації", nav: true,
      body: `<div class="card soft"><b>Залишок на сьогодні</b><div class="row between small" style="margin-top:4px"><span>${Math.max(0, room)} ккал</span><span>${defP} г білка</span></div></div>
      <div class="tabs" role="tablist">${Object.entries(names).map(([k2, v]) => `<button type="button" role="tab" aria-selected="${s.recStrategy === k2}" data-act="strategy" data-s="${k2}">${v}</button>`).join("")}</div>
      ${cards.length ? cards.map((c, i) => `<article class="card stack"><div><h3 class="h2">${esc(c.items.map((x) => x.name.split(" (")[0]).join(" + "))}</h3><div class="small muted">${c.items.map((x) => `${x.g} г`).join(" + ")}</div></div>
        <div class="row small"><span class="badge">${c.kcal} ккал</span><span>Б ${c.p} · Ж ${c.f} · В ${c.c}</span></div>
        <div class="row wrap"><button type="button" class="btn sm primary" data-act="addRec" data-i="${i}">Додати</button><button type="button" class="btn sm" data-act="why" data-i="${i}">Чому це?</button><button type="button" class="btn sm ghost" data-act="skipRec" data-i="${i}">Сховати</button></div></article>`).join("")
        : `<div class="card note small">${s.recStrategy === "protein" ? "Норму білка на сьогодні вже закрито — чудово!" : s.recStrategy === "calories" ? "Калорійний ліміт дня вичерпано — додаткових порцій не потрібно." : "Немає підходящих варіантів за вашими фільтрами. Змініть обмеження в профілі."}</div>`}
      ${cards.length ? btn("moreRecs", "Показати інші варіанти", "block") : btn("clearSkips", "Скинути сховані", "block")}
      ${dishes.length ? `<h3 class="h2" style="margin-top:6px">Готові страви на сьогодні</h3>${dishes.map(({ x, tot }) => `<article class="card"><div class="row"><span class="emoji">${x.e}</span><div class="grow"><b>${esc(x.n)}</b><div class="small muted">${tot.kcal} ккал · Б ${tot.p} Ж ${tot.f} В ${tot.c}</div></div><button type="button" class="btn sm primary" data-act="addDishRec" data-id="${x.id}">Додати</button></div></article>`).join("")}` : ""}
      <h3 class="h2" style="margin-top:6px">Поради дня</h3><div class="card"><ul class="small" style="margin:0;padding-left:18px">${tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>
      ${btn("go", "Змінити дієту та обмеження", "ghost block", 'data-to="setup"')}`,
    };
  };

  SCREEN.why = () => {
    const w = S().whyRec, d = S().d, t = d.targets, eaten = dayTotals(NT.dayKey());
    const diets = (d.profile && d.profile.diets) || [];
    const strat = { protein: "максимум білка на калорію", calories: "закрити залишок калорій щільними продуктами", balanced: "пара «білок + вуглеводи»" }[S().recStrategy];
    return {
      title: "Чому ця порада",
      body: `<div class="card"><h2 class="h2">${esc(w.items.map((x) => x.name.split(" (")[0]).join(" + "))}</h2><p class="small muted">${w.items.map((x) => `${x.g} г`).join(" + ")} · ${w.kcal} ккал · Б ${w.p} Ж ${w.f} В ${w.c}</p></div>
      <div class="card stack"><h3 class="h2">Обґрунтування</h3><p class="small">${esc(w.why)}</p>
      <ul class="small" style="margin:0;padding-left:18px"><li>Ваш залишок: ${Math.max(0, t.kcal - eaten.kcal)} ккал і ${Math.max(0, t.p - eaten.p)} г білка.</li><li>Стратегія: ${strat}.</li><li>Ціль: ${d.profile ? NT.GOALS[d.profile.goal] : "—"}.</li><li>Враховано обмеження: ${diets.length ? diets.map((x) => NT.DIETS[x]).join(", ") : "немає"}${d.disliked.length ? `; виключено продуктів: ${d.disliked.length}` : ""}.</li></ul></div>
      <p class="tiny muted">Поради довідкові та не є медичною рекомендацією. За хронічних захворювань узгодьте раціон з лікарем.</p>
      ${footerBtns(btn("addRecFromWhy", "Додати до щоденника", "primary block"), btn("back", "Назад до рекомендацій", "block"))}`,
    };
  };

  SCREEN.stats = () => {
    const d = S().d, t = d.targets, today = NT.dayKey();
    const days = Array.from({ length: 7 }, (_, i) => NT.shiftDay(today, i - 6));
    const vals = days.map((k) => ({ k, tot: dayTotals(k), has: dayData(k).meals.length > 0 }));
    const max = Math.max(t.kcal * 1.15, ...vals.map((v) => v.tot.kcal));
    const logged = vals.filter((v) => v.has);
    const avg = (key) => (logged.length ? Math.round(logged.reduce((s, v) => s + v.tot[key], 0) / logged.length) : 0);
    const A = { kcal: avg("kcal"), p: avg("p"), f: avg("f"), c: avg("c") };
    const en = 4 * A.p + 9 * A.f + 4 * A.c || 1;
    const pct = (x) => Math.round((x / en) * 100);
    let streak = 0; for (let i = 0; i < 60; i++) { if (dayData(NT.shiftDay(today, -i)).meals.length) streak++; else if (i > 0) break; else continue; }
    const ws = d.weights.slice(-5).reverse();
    const delta = d.weights.length > 1 ? Math.round((d.weights.at(-1).kg - d.weights[0].kg) * 10) / 10 : null;
    return {
      title: "Статистика", nav: true,
      body: `<div class="card"><h3 class="h2">Калорії за 7 днів</h3>
        <div class="chart" role="img" aria-label="Стовпчики калорій по днях">${vals.map((v) => `<div class="col"><i class="${v.tot.kcal > t.kcal ? "over" : ""}" style="height:${(v.tot.kcal / max) * 100}%" title="${v.tot.kcal} ккал"></i><span>${v.k.slice(8)}</span></div>`).join("")}</div>
        <p class="tiny muted">Норма: ${t.kcal} ккал. Помаранчевим — дні вище норми.</p></div>
      <div class="three"><div class="card center"><div class="big">${A.kcal}</div><div class="tiny muted">ккал / день</div></div><div class="card center"><div class="big">${A.p}</div><div class="tiny muted">г білка / день</div></div><div class="card center"><div class="big">${streak}</div><div class="tiny muted">днів поспіль</div></div></div>
      <div class="card"><h3 class="h2">Розподіл калорій</h3><div class="stack-bar" style="margin:10px 0" role="img" aria-label="Білки ${pct(4 * A.p)}%, жири ${pct(9 * A.f)}%, вуглеводи ${pct(4 * A.c)}%"><i style="width:${pct(4 * A.p)}%;background:var(--c-p)"></i><i style="width:${pct(9 * A.f)}%;background:var(--c-f)"></i><i style="width:${pct(4 * A.c)}%;background:var(--c-c)"></i></div>
        <div class="row wrap small"><span><i class="dot" style="background:var(--c-p)"></i>Білки ${pct(4 * A.p)}%</span><span><i class="dot" style="background:var(--c-f)"></i>Жири ${pct(9 * A.f)}%</span><span><i class="dot" style="background:var(--c-c)"></i>Вуглеводи ${pct(4 * A.c)}%</span></div>${logged.length ? "" : `<p class="small muted">Додайте їжу, щоб побачити розподіл.</p>`}</div>
      <div class="card stack"><h3 class="h2">Вага</h3>
        <form class="row" data-form="weight" novalidate style="align-items:flex-start"><div class="grow">${fld("weight", { name: "kg", label: "Поточна вага, кг", type: "number", inputmode: "decimal", attrs: 'step="0.1"', value: d.profile ? d.profile.weight : "" })}</div><button class="btn primary" type="submit" style="margin-top:22px">Записати</button></form>
        ${ws.length ? `<div class="small">${ws.map((w) => `<div class="row between"><span class="muted">${w.date}</span><b>${w.kg} кг</b></div>`).join("")}</div>` : `<p class="small muted">Записів ще немає.</p>`}
        ${delta !== null ? `<p class="small">Зміна від першого запису: <b>${delta > 0 ? "+" : ""}${delta} кг</b></p>` : ""}
        ${d.profile && d.weights.length && Math.abs(d.weights.at(-1).kg - d.profile.weight) >= 1 ? btn("recalcWeight", "Оновити норму за новою вагою", "block") : ""}</div>`,
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
