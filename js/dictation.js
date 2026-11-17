(function (root) {
  "use strict";
  const NT = (root.NT = root.NT || {});

  const MESSAGES = {
    "not-allowed": "Браузер заборонив мікрофон. Дозвольте доступ у налаштуваннях сайту або введіть текст вручну.",
    "service-not-allowed": "Браузер заборонив розпізнавання мовлення на цій сторінці. Введіть текст вручну.",
    unavailable: "Диктування тут недоступне. Введіть текст вручну.",
    "no-speech": "Мовлення не почуто. Говоріть ближче до мікрофона.",
    "audio-capture": "Мікрофон не знайдено. Підключіть його або введіть текст вручну.",
    network: "Немає зв’язку із сервісом розпізнавання. Перевірте інтернет.",
    aborted: "Диктування перервано.",
  };

  let target = null;
  let recognition = null;
  let ready = false;
  let active = false;

  const speechApi = () => root.SpeechRecognition || root.webkitSpeechRecognition || null;

  function setState(state, reason) {
    active = state === "listening" || state === "starting";
    if (target) target.onState(state, reason);
  }

  NT.dictation = {
    async init() {
      ready = true;
      return NT.dictation.supported();
    },
    supported: () => Boolean(speechApi()),
    isReady: () => ready,
    isActive: () => active,
    message: (code) => MESSAGES[code] || MESSAGES.unavailable,

    start(consumer, language = "uk-UA") {
      target = consumer;
      const Api = speechApi();
      if (!Api) {
        consumer.onError("unavailable");
        return false;
      }
      try {
        recognition = new Api();
        recognition.lang = language;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onstart = () => setState("listening");
        recognition.onresult = (ev) => {
          let interim = "";
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            if (r.isFinal) consumer.onFinal(r[0].transcript.trim() + " ");
            else interim += r[0].transcript;
          }
          if (interim) consumer.onPartial(interim);
        };
        recognition.onerror = (ev) => {
          setState("idle", "error");
          consumer.onError(ev.error || "unavailable");
        };
        recognition.onend = () => setState("idle", "stopped");
        setState("starting");
        recognition.start();
        return true;
      } catch (e) {
        setState("idle", "error");
        consumer.onError("unavailable");
        return false;
      }
    },

    async stop() {
      try {
        if (recognition) recognition.stop();
      } catch (e) {
        active = false;
      }
    },
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
