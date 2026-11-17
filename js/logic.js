(function (root) {
  "use strict";
  const NT = (root.NT = root.NT || {});

  const KEYS = ["kcal", "p", "f", "c"];
  const kcalOf = (p, f, c) => 4 * p + 9 * f + 4 * c;
  const round = (v, d = 0) => { const k = 10 ** d; return Math.round(v * k) / k; };
  let uidSeed = 0;
  const uid = () => `${Date.now().toString(36)}${(uidSeed++).toString(36)}`;

  NT.kcalOf = kcalOf;
  NT.uid = uid;
  NT.round = round;

  NT.foodById = (id, custom = []) => NT.FOODS.find((x) => x.id === id) || custom.find((x) => x.id === id) || null;
  NT.dishById = (id) => NT.DISHES.find((x) => x.id === id) || null;

  NT.itemFromFood = (food, g) => ({ id: uid(), fid: food.id, name: food.n, g: Math.round(g), p: food.p, f: food.f, c: food.c });

  NT.defaultGrams = (food) => { const u = food.u || {}; const k = Object.keys(u)[0]; return k ? u[k] : 100; };

  NT.itemsFromDish = (dish, k = 1, custom = []) =>
    dish.items.map(([fid, g]) => NT.itemFromFood(NT.foodById(fid, custom), g * k));

  NT.sumItems = (items) => {
    const t = items.reduce((s, i) => ({ p: s.p + (i.p * i.g) / 100, f: s.f + (i.f * i.g) / 100, c: s.c + (i.c * i.g) / 100 }), { p: 0, f: 0, c: 0 });
    return { kcal: Math.round(kcalOf(t.p, t.f, t.c)), p: Math.round(t.p), f: Math.round(t.f), c: Math.round(t.c) };
  };
  NT.itemMacros = (i) => NT.sumItems([i]);
  NT.mealGrams = (items) => items.reduce((s, i) => s + i.g, 0);
  NT.sumMeals = (meals) => KEYS.reduce((o, k) => ({ ...o, [k]: meals.reduce((s, m) => s + m[k], 0) }), {});
  NT.mealSnapshot = (items) => NT.sumItems(items);

  const GOAL_DELTA = { lose: -400, maintain: 0, gain: 300 };
  const PROTEIN_PER_KG = { lose: 1.8, maintain: 1.6, gain: 2 };

  NT.computeTargets = (p) => {
    const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === "m" ? 5 : -161);
    const floor = p.sex === "m" ? 1500 : 1200;
    let kcal = Math.round(Math.max(floor, bmr * p.activity + GOAL_DELTA[p.goal]) / 10) * 10;
    let prot = Math.round(p.weight * PROTEIN_PER_KG[p.goal]);
    if (p.manual) { kcal = p.manual.kcal; prot = p.manual.p; }
    const f = Math.round((kcal * 0.27) / 9);
    return { kcal, p: prot, f, c: Math.max(0, Math.round((kcal - 4 * prot - 9 * f) / 4)) };
  };
  NT.waterGoal = (weight) => Math.round((weight * 30) / 250) * 250;

  const WORD = "[а-яіїєґa-z0-9'’]";
  const NUMWORDS = { півтора: 1.5, півтори: 1.5, пів: 0.5, одну: 1, один: 1, одна: 1, одне: 1, два: 2, дві: 2, три: 3, чотири: 4, "п'ять": 5, шість: 6, сім: 7, вісім: 8 };
  const UNITRE = "(кг|мл|грам[а-яіїєґa-z]*|гр|г|шт[а-яіїєґa-z]*|ложк[а-яіїєґa-z]*|ч\\.?\\s?л\\.?|склянк[а-яіїєґa-z]*|чашк[а-яіїєґa-z]*|скибк[а-яіїєґa-z]*|шматк[а-яіїєґa-z]*|шматоч[а-яіїєґa-z]*|жмен[а-яіїєґa-z]*|порці[а-яіїєґa-z]*|тарілк[а-яіїєґa-z]*|банк[а-яіїєґa-z]*|плитк[а-яіїєґa-z]*)";
  const NUMRE = "(\\d+(?:[.,]\\d+)?|півтор[а-яіїєґa-z]*|пів|одн[а-яіїєґa-z]*|дв[а-яіїєґa-z]*|три|чотир[а-яіїєґa-z]*|п'ят[а-яіїєґa-z]*|шіст[а-яіїєґa-z]*)";

  const unitKey = (u) => {
    if (!u) return null;
    if (/^(кг)$/.test(u)) return "кг";
    if (/^(г|гр|грам)/.test(u)) return "г";
    if (u === "мл") return "г";
    if (u.startsWith("шт")) return "шт";
    if (u.startsWith("ложк")) return "ложка";
    if (/^ч/.test(u)) return "чл";
    if (u.startsWith("склянк")) return "склянка";
    if (u.startsWith("чашк")) return "чашка";
    if (u.startsWith("скибк")) return "скибка";
    if (u.startsWith("шматк") || u.startsWith("шматоч")) return "шматок";
    if (u.startsWith("жмен")) return "жменя";
    if (u.startsWith("порці") || u.startsWith("тарілк")) return "порція";
    if (u.startsWith("банк")) return "банка";
    if (u.startsWith("плитк")) return "плитка";
    return null;
  };
  const numVal = (s) => { const k = s.toLowerCase().replace(",", "."); if (/^\d/.test(k)) return parseFloat(k); const key = Object.keys(NUMWORDS).find((w) => k.startsWith(w.slice(0, 3))); return key ? NUMWORDS[key] : NaN; };

  NT.normalize = (s) => s.toLowerCase().replace(/[ʼ`]/g, "'").replace(/\s+/g, " ").trim();

  function candidates(custom) {
    const list = [];
    NT.DISHES.forEach((d) => d.kw.forEach((k) => list.push({ k, dish: d })));
    NT.FOODS.forEach((f) => f.kw.forEach((k) => list.push({ k, food: f })));
    custom.forEach((f) => list.push({ k: NT.normalize(f.n), food: f }));
    return list.sort((a, b) => b.k.length - a.k.length);
  }

  NT.parseMeal = (raw, custom = []) => {
    const text = NT.normalize(raw || "");
    const segments = text.split(/[,;+\n]|\s+(?:і|й|та|плюс|and|а також)\s+/).map((s) => s.trim()).filter(Boolean);
    const cands = candidates(custom);
    const items = [];
    const unknown = [];
    let dishFound = null;
    let matched = 0;

    for (const seg of segments) {
      let masked = seg;
      const hits = [];
      for (const c of cands) {
        const re = new RegExp(`(?<!${WORD})${c.k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "g");
        let m;
        while ((m = re.exec(masked))) {
          hits.push({ ...c, pos: m.index, end: m.index + c.k.length });
          masked = masked.slice(0, m.index) + "·".repeat(c.k.length) + masked.slice(m.index + c.k.length);
          re.lastIndex = m.index + c.k.length;
        }
      }
      if (!hits.length) { unknown.push(seg); continue; }
      matched++;
      hits.sort((a, b) => a.pos - b.pos);
      for (let i = hits.length - 1; i >= 0; i--) {
        const key = (hits[i].food || hits[i].dish).id;
        if (hits.findIndex((h) => (h.food || h.dish).id === key) !== i) hits.splice(i, 1);
      }

      const tokens = [];
      const qre = new RegExp(`(?<!${WORD})${NUMRE}(?:\\s*${UNITRE}(?!${WORD}))?`, "gi");
      let q;
      while ((q = qre.exec(seg))) {
        const val = numVal(q[1]);
        if (!Number.isNaN(val)) tokens.push({ pos: q.index, end: q.index + q[0].length, val, unit: unitKey((q[2] || "").toLowerCase()), used: false });
      }
      for (const h of hits) {
        let best = null, bd = 99;
        for (const t of tokens) {
          if (t.used) continue;
          const d = t.end <= h.pos ? h.pos - t.end : t.pos >= h.end ? t.pos - h.end : 0;
          if (d < bd) { bd = d; best = t; }
        }
        const tok = best && bd <= 18 ? best : null;
        if (tok) tok.used = true;
        if (h.dish) {
          dishFound = dishFound || h.dish;
          const base = h.dish.items.reduce((s, [, g]) => s + g, 0);
          let k = 1;
          if (tok) k = tok.unit === "г" ? tok.val / base : tok.unit === "кг" ? (tok.val * 1000) / base : tok.val >= 20 ? tok.val / base : tok.val;
          items.push(...NT.itemsFromDish(h.dish, Math.min(5, Math.max(0.1, k)), custom));
        } else {
          const f = h.food, u = f.u || {};
          let g = NT.defaultGrams(f);
          if (tok) {
            if (tok.unit === "г") g = tok.val;
            else if (tok.unit === "кг") g = tok.val * 1000;
            else if (tok.unit) g = tok.val * (u[tok.unit] || NT.UNITS[tok.unit]);
            else g = tok.val >= 20 ? tok.val : tok.val * (u.шт || NT.defaultGrams(f));
          }
          items.push(NT.itemFromFood(f, Math.min(2000, Math.max(1, g))));
        }
      }
    }
    const confidence = segments.length ? Math.round((matched / segments.length) * 100) : 0;
    return { items, unknown, dish: dishFound, confidence };
  };

  NT.matchesOwn = (entity, own = []) => {
    if (!own.length) return false;
    const text = [entity.n, ...(entity.kw || [])].map(NT.normalize).join(" ");
    return own.some((w) => { const k = NT.normalize(w); return k && new RegExp(`(?<!${WORD})${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text); });
  };
  NT.allowed = (entity, diets = [], disliked = [], own = []) => {
    if (NT.matchesOwn(entity, own)) return false;
    const blocked = new Set(diets.flatMap((d) => NT.DIET_BLOCKS[d] || []));
    if ((entity.t || []).some((t) => blocked.has(t))) return false;
    return !disliked.includes(entity.id);
  };

  NT.recommend = ({ targets, eaten, strategy = "protein", diets = [], disliked = [], own = [], skipped = [], custom = [], offset = 0 }) => {
    const defP = Math.max(0, targets.p - eaten.p);
    const room = targets.kcal - eaten.kcal;
    const pool = NT.FOODS.filter((f) => f.rec && NT.allowed(f, diets, disliked, own) && !skipped.includes(f.id));
    const make = (parts, why) => {
      const items = parts.map(([f, g]) => NT.itemFromFood(f, g));
      const t = NT.sumItems(items);
      return { id: parts.map(([f]) => f.id).join("+"), title: parts.map(([f, g]) => `${f.n} — ${g} г`).join(" + "), items, ...t, why };
    };
    const snap = (g) => Math.max(10, Math.round(g / 10) * 10);
    let out = [];
    if (strategy === "protein") {
      if (defP < 5) return [];
      out = pool.filter((f) => f.p >= 8).map((f) => {
        const g = Math.min(300, Math.max(40, snap((defP / f.p) * 100)));
        return make([[f, g]], `Закриває ≈ ${Math.min(defP, Math.round((f.p * g) / 100))} г із ${defP} г білка, що бракує, і додає найменше калорій на кожен грам білка.`);
      }).sort((a, b) => a.kcal / Math.max(1, a.p) - b.kcal / Math.max(1, b.p));
    } else if (strategy === "calories") {
      const need = Math.max(0, room);
      if (need < 80) return [];
      out = pool.map((f) => {
        const per = kcalOf(f.p, f.f, f.c) / 100;
        const g = Math.min(250, Math.max(30, snap(Math.min(need, 450) / per)));
        return make([[f, g]], `Дає ≈ ${Math.round(per * g)} ккал із ${need} ккал, що залишились до норми.`);
      }).sort((a, b) => b.p - a.p);
    } else {
      const prot = pool.filter((f) => f.p >= 15);
      const carb = NT.FOODS.filter((f) => f.rec && f.c >= 15 && NT.allowed(f, diets, disliked, own) && !skipped.includes(f.id));
      for (const a of prot) for (const b of carb) {
        const ga = Math.min(200, Math.max(40, snap(defP > 5 ? (defP * 0.7 / a.p) * 100 : 100)));
        const gb = Math.max(50, snap(room > 300 ? 100 : 60));
        out.push(make([[a, ga], [b, gb]], `Білок із «${a.n}» і вуглеводи з «${b.n}» дають збалансований перекус: ${a.p >= 15 ? "білка достатньо" : "доповнює білок"} без складного приготування.`));
      }
      out.sort((x, y) => Math.abs(room - 300 - x.kcal) - Math.abs(room - 300 - y.kcal));
    }
    const n = out.length;
    if (!n) return [];
    const start = ((offset % n) + n) % n;
    return [...out.slice(start), ...out.slice(0, start)].slice(0, 4);
  };

  NT.dayKey = (d = new Date()) => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
  NT.shiftDay = (key, delta) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + delta); return NT.dayKey(d); };
  NT.mealByHour = (h = new Date().getHours()) => (h < 11 ? "breakfast" : h < 16 ? "lunch" : h < 21 ? "dinner" : "snack");
})(typeof globalThis !== "undefined" ? globalThis : window);
