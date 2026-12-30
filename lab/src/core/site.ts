/* Shared site bar, topic accent and previous/next navigation. */

import type { Catalog, LabEntry } from "../catalog";
import { $, $$, el } from "./dom";
import { getMotion, initMotion, onMotion, setMotion } from "./motion";
import { markLabVisited, readSolvedLabs } from "./progress";
import { FACETS } from "./tags";

const THEME_ICONS = `
  <svg class="i-light" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><g stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4L17 7M7 17l-1.6 1.6"/></g></svg>
  <svg class="i-dark" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.6 8.6 0 0 1 9.5 4a8.6 8.6 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
`;

const THEME_NAMES = { light: "светлая", dark: "тёмная" } as const;
const THEME_ORDER = ["light", "dark"] as const;

export function mountSiteBar(catalog: Catalog): void {
  initMotion();
  const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  const currentLab = catalog.labs.find((lab) => lab.file.split("?")[0].toLowerCase() === page) || null;
  const isHub = page === "" || page === "index.html";

  if (currentLab) {
    document.body.dataset.module = currentLab.module;
    const moduleInfo = catalog.moduleOf(currentLab.module);
    document.body.style.setProperty("--module-accent", moduleInfo.accent);
    document.body.style.setProperty("--module-soft", moduleInfo.soft);
    document.body.style.setProperty("--accent", moduleInfo.accent);
    document.body.style.setProperty("--accent-soft", moduleInfo.soft);
    markLabVisited(currentLab.id);
  }

  if (!document.querySelector(".sitebar")) sitebar();
  else {
    const bar = document.querySelector<HTMLElement>(".sitebar");
    if (bar) bindSitebar(bar);
  }
  prepareMain();
  if (!isHub) pager(catalog, currentLab);
  if (currentLab) {
    decorateHeader(currentLab);
    backToTop();
  }

  function sitebar(): void {
    const bar = el("div", { class: "sitebar" });
    bar.innerHTML = `
      <a class="skip-link" href="#lab-main">К содержанию</a>
      <a class="sitebar-brand" href="index.html">
        <span class="sitebar-mark">ДМ</span>
        <span class="sitebar-title"><b>Лаборатории</b><small>дискретная математика</small></span>
      </a>
      <nav class="sitebar-nav" aria-label="Навигация">
        <a href="index.html">Главная</a>
        <a href="index.html#labs">Каталог</a>
      </nav>
      <div class="sitebar-actions">
        <a class="sitebar-gh" href="https://github.com/Lipen/discrete-math-course" target="_blank" rel="noopener" aria-label="Исходники на GitHub" title="Исходники на GitHub">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5C5.73.5.99 5.24.99 11.5c0 4.85 3.15 8.96 7.5 10.42.55.1.75-.24.75-.53v-1.9c-3.05.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.07-.67.07-.67 1.1.08 1.68 1.13 1.68 1.13.98 1.68 2.57 1.2 3.2.92.1-.71.38-1.2.7-1.48-2.44-.28-5-1.22-5-5.42 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.9 0 0 .92-.3 3.01 1.12.87-.24 1.8-.36 2.73-.36.93 0 1.86.12 2.73.36 2.09-1.42 3.01-1.12 3.01-1.12.6 1.5.22 2.62.11 2.9.7.77 1.13 1.75 1.13 2.95 0 4.21-2.57 5.13-5.02 5.41.39.34.74 1.01.74 2.04v3.02c0 .3.2.64.76.53 4.35-1.46 7.49-5.57 7.49-10.42C23.01 5.24 18.27.5 12 .5z"/></svg>
        </a>
        <button class="sitebar-motion" id="motion" type="button" aria-label="Анимация переходов" title="Анимация переходов">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15c2.5-7 5.5 7 8 0s5.5 7 8 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
        <button class="sitebar-theme" id="theme" type="button" aria-label="Тема оформления" title="Тема оформления">
          ${THEME_ICONS}
        </button>
      </div>
    `;
    document.body.insertBefore(bar, document.body.firstChild);
    bindSitebar(bar);
  }

  function bindSitebar(bar: HTMLElement): void {
    bindTheme(bar.querySelector<HTMLButtonElement>(".sitebar-theme"));
    bindMotion(bar.querySelector<HTMLButtonElement>(".sitebar-motion"));
  }

  function bindMotion(button: HTMLButtonElement | null): void {
    if (!button) return;
    const sync = (): void => {
      const on = getMotion();
      button.classList.toggle("is-on", on);
      button.setAttribute("aria-pressed", String(on));
      button.title = `Анимация переходов: ${on ? "включена" : "выключена"}`;
      button.setAttribute("aria-label", `Анимация переходов: ${on ? "включена" : "выключена"}. Переключить`);
    };
    sync();
    button.addEventListener("click", () => {
      setMotion(!getMotion());
      sync();
    });
    onMotion(sync);
  }

  function bindTheme(button: HTMLButtonElement | null): void {
    const api = window.__theme;
    if (!button || !api) return;
    const label = (): void => {
      const pref = api.get();
      button.title = `Тема: ${THEME_NAMES[pref]}`;
      button.setAttribute("aria-label", `Тема оформления: ${THEME_NAMES[pref]}. Переключить`);
    };
    label();
    button.addEventListener("click", () => {
      const pref = api.get();
      api.set(THEME_ORDER[(THEME_ORDER.indexOf(pref) + 1) % THEME_ORDER.length]);
      label();
    });
  }

  function prepareMain(): void {
    const main = $<HTMLElement>("main.lab-main");
    if (!main) return;
    if (!main.id) main.id = "lab-main";
    for (const status of $$(".status")) {
      if (!status.hasAttribute("role")) status.setAttribute("role", "status");
      if (!status.hasAttribute("aria-live")) status.setAttribute("aria-live", "polite");
      status.setAttribute("aria-atomic", "true");
    }
    const firstH3 = main.querySelector("h3");
    if (!firstH3) return;
    const headingBefore = $$("h2", main).some(
      (heading) => heading.compareDocumentPosition(firstH3) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    if (headingBefore) return;
    const card = firstH3.closest("section.card") || main;
    const heading = el("h2", { class: "sr-only", text: "Интерактивная модель" });
    card.prepend(heading);
  }

  function pager(cat: Catalog, current: LabEntry | null): void {
    if (!current) return;
    const index = cat.labs.indexOf(current);
    const previous = index > 0 ? cat.labs[index - 1] : null;
    const next = index < cat.labs.length - 1 ? cat.labs[index + 1] : null;
    const nav = el("nav", { class: "lab-pager", "aria-label": "Соседние лаборатории" });

    if (previous) {
      const link = el("a", { href: previous.file, class: "pager-link prev" });
      link.innerHTML = `<span class="pager-kicker"><span class="ui-chev left" aria-hidden="true"></span>предыдущая</span><span class="pager-title">${previous.title}</span>`;
      nav.appendChild(link);
    } else {
      nav.appendChild(document.createElement("span"));
    }

    const all = el("a", { href: "index.html#labs", class: "pager-all", text: "Все лаборатории" });
    nav.appendChild(all);

    if (next) {
      const link = el("a", { href: next.file, class: "pager-link next" });
      link.innerHTML = `<span class="pager-kicker">следующая<span class="ui-chev right" aria-hidden="true"></span></span><span class="pager-title">${next.title}</span>`;
      nav.appendChild(link);
    } else {
      nav.appendChild(document.createElement("span"));
    }

    const footer = $(".footer");
    const parent = footer?.parentNode;
    if (footer && parent) parent.insertBefore(nav, footer);
    else document.body.appendChild(nav);
  }

  function backToTop(): void {
    const button = el("button", { class: "lab-top", type: "button", "aria-label": "Наверх", title: "Наверх" });
    button.innerHTML = '<span class="ui-chev up" aria-hidden="true"></span>';
    button.tabIndex = -1;
    document.body.appendChild(button);
    const sync = (): void => {
      const visible = window.scrollY > 640;
      button.classList.toggle("is-visible", visible);
      button.tabIndex = visible ? 0 : -1;
    };
    button.addEventListener("click", () => {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
    window.addEventListener("scroll", sync, { passive: true });
    sync();
  }

  function decorateHeader(current: LabEntry): void {
    const header = $(".lab-header");
    if (!header) return;
    if (!header.querySelector(".lab-header-mark")) {
      const length = [...current.mark].length;
      const markClass = "lab-header-mark" + (length >= 2 ? " is-long" : "") + (length >= 3 ? " is-wide" : "");
      const mark = el("span", { class: markClass, "aria-hidden": "true", text: current.mark });
      header.prepend(mark);
    }
    let meta = header.querySelector<HTMLElement>(".lab-meta");
    const hadMeta = Boolean(meta);
    if (!meta) {
      meta = el("div", { class: "lab-meta" });
      const lead = header.querySelector(".lead");
      const leadParent = lead?.parentNode;
      if (lead && leadParent) leadParent.insertBefore(meta, lead.nextSibling);
      else header.appendChild(meta);
    }
    if (!meta.querySelector(".pill.module")) {
      const moduleInfo = catalog.moduleOf(current.module);
      const modulePill = el("span", { class: "pill module", title: moduleInfo.name });
      modulePill.innerHTML = `<span class="facet-glyph" aria-hidden="true">■</span>${moduleInfo.short}`;
      meta.prepend(modulePill);
    }
    if (!hadMeta) {
      for (const facet of FACETS) {
        const pill = el("span", {
          class: `pill facet-${facet.key}`,
          title: `${facet.label}: ${facet.hint}`,
        });
        pill.setAttribute("aria-label", `${facet.label}: ${current.tags[facet.key]}`);
        pill.innerHTML = `<span class="facet-glyph" aria-hidden="true">${facet.glyph}</span>${current.tags[facet.key]}`;
        meta.appendChild(pill);
      }
    }
    if (current.top && !meta.querySelector(".pill.top")) {
      const star = el("span", { class: "pill top" });
      star.innerHTML = '<span aria-hidden="true">★</span> эталон';
      meta.prepend(star);
    }
    if (readSolvedLabs().has(current.file) && !meta.querySelector(".pill.solved")) {
      const solved = el("span", { class: "pill solved" });
      solved.innerHTML = '<span aria-hidden="true">✓</span> мини-задача';
      meta.appendChild(solved);
    }
  }
}
