// Переключатель темы и кнопка «наверх».
const NAMES = { light: "светлая", dark: "тёмная" };
const ORDER = ["light", "dark"];
const theme = document.getElementById("theme");

if (theme && window.__theme) {
  const label = () => {
    const pref = window.__theme.get();
    theme.title = `Тема: ${NAMES[pref]}`;
    theme.setAttribute("aria-label", `Тема оформления: ${NAMES[pref]}. Переключить`);
  };
  label();
  theme.addEventListener("click", () => {
    const pref = window.__theme.get();
    window.__theme.set(ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length]);
    label();
  });
}

// Текущая неделя: считается в браузере по Москве, поэтому статичная страница не стареет.
function moscowDate() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type) => parts.find((item) => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const topics = [...document.querySelectorAll(".topic[data-start]")];
if (topics.length) {
  const today = moscowDate();
  for (const topic of topics) {
    topic.classList.toggle("now", topic.dataset.start <= today && today <= topic.dataset.end);
  }
}

// Кнопка «наверх» появляется, когда шапка уехала, и не сдвигает табы: место под неё занято всегда.
const up = document.getElementById("up");
if (up) {
  const mark = () => document.body.classList.toggle("scrolled", window.scrollY > 320);
  mark();
  addEventListener("scroll", mark, { passive: true });
  up.addEventListener("click", () => {
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
}

// Активная вкладка: подсвечивается раздел, заголовок которого прошёл линию вкладок.
const tabLinks = [...document.querySelectorAll(".tabs a")];
if (tabLinks.length) {
  const targets = tabLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);
  const bar = document.querySelector(".tabs");
  const first = targets[0];
  const margin = first ? parseFloat(getComputedStyle(first).scrollMarginTop) || 0 : 0;
  const sync = () => {
    const barBottom = bar ? bar.getBoundingClientRect().bottom : 0;
    const line = Math.max(barBottom, margin) + 4;
    const atEnd =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 2;
    let current = atEnd ? targets[targets.length - 1] : null;
    if (!atEnd) {
      for (const target of targets) {
        if (target.getBoundingClientRect().top <= line) current = target;
      }
    }
    let active = null;
    for (const link of tabLinks) {
      const on = current !== null && link.getAttribute("href") === `#${current.id}`;
      link.classList.toggle("is-on", on);
      if (on) {
        link.setAttribute("aria-current", "location");
        active = link;
      } else {
        link.removeAttribute("aria-current");
      }
    }
    const scroller = active?.parentElement;
    if (active && scroller && scroller.scrollWidth > scroller.clientWidth) {
      const box = scroller.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.left < box.left) scroller.scrollLeft += item.left - box.left - 8;
      else if (item.right > box.right) scroller.scrollLeft += item.right - box.right + 8;
    }
  };
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      sync();
    });
  };
  addEventListener("scroll", schedule, { passive: true });
  addEventListener("resize", schedule);
  sync();
}
