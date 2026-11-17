(function (root) {
  "use strict";
  const NT = (root.NT = root.NT || {});

  const mem = {};
  NT.store = {
    get(k) {
      try { const v = root.localStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch (e) {  }
      return k in mem ? mem[k] : null;
    },
    set(k, v) { mem[k] = v; try { root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {  } },
    del(k) { delete mem[k]; try { root.localStorage.removeItem(k); } catch (e) {  } },
  };

  NT.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  NT.hashPw = async (email, pw) => {
    const raw = `${email.toLowerCase()}::${pw}`;
    try {
      const buf = await root.crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch (e) { let h = 5381; for (const ch of raw) h = ((h << 5) + h + ch.charCodeAt(0)) | 0; return `x${h}`; }
  };
  NT.users = () => NT.store.get("nt4.users") || {};
  NT.saveUsers = (u) => NT.store.set("nt4.users", u);

  NT.emptyData = (name) => ({
    profile: null, targets: null, name, days: {}, weights: [], favorites: [], custom: [],
    settings: { theme: "auto", reminders: false, remindAt: "13:00", waterGoal: 2000, simulateFail: false },
    disliked: [], ownRestr: [],
  });

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  NT.validate = {
    email: (v) => (!v ? "Введіть e-mail" : EMAIL.test(v.trim()) ? "" : "Перевірте формат e-mail, наприклад name@mail.com"),
    password: (v) => (!v ? "Введіть пароль" : v.length < 8 ? "Мінімум 8 символів" : !/[a-zа-яіїє]/i.test(v) || !/\d/.test(v) ? "Додайте хоча б одну літеру та одну цифру" : ""),
    name: (v) => (!v || v.trim().length < 2 ? "Вкажіть ім’я (від 2 символів)" : v.length > 40 ? "Не більше 40 символів" : ""),
    range: (label, min, max) => (v) => {
      if (v === "" || v == null) return `Вкажіть: ${label}`;
      const n = Number(v);
      if (!Number.isFinite(n)) return "Введіть число";
      return n < min || n > max ? `Допустимо від ${min} до ${max}` : "";
    },
  };

  const M = { events: NT.store.get("nt4.metrics") || [], t0: Date.now() };
  NT.metrics = {
    log(type, data) {
      M.events.push({ t: Date.now() - M.t0, type, ...data });
      if (M.events.length > 400) M.events.shift();
      NT.store.set("nt4.metrics", M.events);
    },
    reset() { M.events.length = 0; M.t0 = Date.now(); NT.store.set("nt4.metrics", []); },
    summary() {
      const ev = M.events;
      const c = (t) => ev.filter((e) => e.type === t).length;
      const screens = ev.filter((e) => e.type === "screen");
      const mis = ev.filter((e) => e.type === "misclick");
      const by = {};
      mis.forEach((e) => { by[e.screen] = (by[e.screen] || 0) + 1; });
      return { screens: screens.length, uniqueScreens: new Set(screens.map((e) => e.id)).size, clicks: c("click"), misclicks: mis.length,
        corrections: c("correction"), errors: c("error"), misclicksByScreen: by, durationSec: Math.round((Date.now() - M.t0) / 1000) };
    },
    events: () => M.events,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
