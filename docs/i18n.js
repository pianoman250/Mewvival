"use strict";

const I18n = (() => {
  function detect(language = navigator.language) { return /^ko(?:-|$)/i.test(language) ? "ko" : "en"; }
  const messages = { ko: MESSAGES_KO, en: MESSAGES_EN };
  const locales = { ko: "ko-KR", en: "en-US" };
  const listeners = new Set();
  const bindings = [];
  const hangul = /[가-힣]/;
  const placeholder = /\{(\d+)\}/g;
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = Object.keys(MESSAGES_KO).filter(key => key.includes("{0}"))
    .sort((a, b) => b.replace(placeholder, "").length - a.replace(placeholder, "").length)
    .map(key => {
      const fragments = key.split(placeholder);
      return [key, new RegExp("^" + fragments.map((value, i) => i % 2 ? "(.+?)" : escape(value)).join("") + "$")];
    });
  let language = detect();

  function t(key, ...values) {
    const label = messages[language][key] ?? MESSAGES_KO[key] ?? key;
    return values.length ? label.replace(placeholder, (token, index) => values[index] ?? token) : label;
  }

  // Saved v0.10.2 descriptions have no message keys. Match their original templates.
  function text(value) {
    if (typeof value !== "string" || language === "ko" || !hangul.test(value)) return value;
    const key = value.trim();
    if (Object.hasOwn(MESSAGES_EN, key)) return value.replace(key, () => MESSAGES_EN[key]);
    for (const [template, pattern] of patterns) {
      const match = key.match(pattern);
      if (match && match.slice(1).every(part => part.length < key.length)) {
        return value.replace(key, () => t(template, ...match.slice(1).map(text)));
      }
    }
    const enemySetting = key.match(/^(일반형|신속형|중장형) (.+)$/);
    if (enemySetting) return value.replace(key, () => t(enemySetting[1]) + " · " + text(enemySetting[2]));
    if (key.includes(" · ")) return value.replace(key, () => key.split(" · ").map(text).join(" · "));
    if (key.includes(" → ")) return value.replace(key, () => key.split(" → ").map(text).join(" → "));
    const level = key.match(/^(.+?)( Lv\.\d+(?: \(.+\))?)$/);
    return level ? value.replace(key, () => text(level[1]) + level[2]) : value;
  }

  function bind(node, property, key) {
    const update = () => {
      if (property === "nodeValue") node.nodeValue = text(key);
      else node.setAttribute(property, text(key));
    };
    bindings.push(update);
    update();
  }

  function bindMarkup(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (hangul.test(node.nodeValue) && !node.parentElement.closest("script,style")) {
        bind(node, "nodeValue", node.nodeValue);
      }
    }
    for (const attribute of ["aria-label", "placeholder", "alt", "data-tooltip"]) {
      for (const el of root.querySelectorAll("[" + attribute + "]")) {
        const value = el.getAttribute(attribute);
        if (hangul.test(value)) bind(el, attribute, value);
      }
    }
  }

  function set(next) {
    const selected = Object.hasOwn(messages, next) ? next : detect();
    document.documentElement.lang = selected;
    if (selected === language) return false;
    language = selected;
    for (const update of bindings) update();
    for (const callback of listeners) callback();
    return true;
  }

  return { detect, set, t, text, bindMarkup, locale: () => locales[language],
    onChange: callback => listeners.add(callback),
    rarity: (id, label) => id === "common" ? t("rarity.common") : text(label) };
})();
const t = I18n.t;
