/* Hub page: catalog by module, search, filters, poster and visited progress. */

import type { ModuleEntry } from "../catalog";
import { catalog } from "../catalog";
import { el, must } from "../core/dom";
import { getMotion } from "../core/motion";
import { readLastLabId, readSolvedLabs, readVisitedLabs } from "../core/progress";
import { FACETS } from "../core/tags";

const listNode = must<HTMLElement>("#module-list");
const filtersNode = must<HTMLElement>("#filters");
const posterModules = must<HTMLElement>("#poster-modules");
const heroActions = must<HTMLElement>("#hero-actions");
const searchNode = must<HTMLInputElement>("#lab-search");
const summaryNode = must<HTMLElement>("#catalog-summary");
const emptyNode = must<HTMLElement>("#catalog-empty");
const resetButton = must<HTMLButtonElement>("#catalog-reset");
const randomButton = must<HTMLButtonElement>("#random-lab");
const progressBox = must<HTMLElement>("#hub-progress");
const progressCount = must<HTMLElement>("#hub-progress-count");
const progressTrack = must<HTMLElement>("#hub-progress-track");

const visitedIds = readVisitedLabs();
const solvedFiles = readSolvedLabs();
const lastLab = catalog.byId.get(readLastLabId());

if (lastLab) {
  const continueLink = el("a", { class: "btn continue-btn", href: lastLab.file });
  continueLink.innerHTML = `<span class="continue-kicker">Продолжить:</span> ${lastLab.title}`;
  heroActions.insertBefore(continueLink, heroActions.firstChild);
}

const solvedTotal = catalog.labs.filter((lab) => solvedFiles.has(lab.file)).length;
progressCount.textContent = `${solvedTotal} / ${catalog.labs.length}`;
progressBox.classList.toggle("is-complete", solvedTotal === catalog.labs.length);
progressTrack.setAttribute("aria-valuemax", String(catalog.labs.length));
progressTrack.setAttribute("aria-valuenow", String(solvedTotal));
progressTrack.style.setProperty("--progress", `${(solvedTotal / catalog.labs.length) * 100}%`);

randomButton.addEventListener("click", () => {
  const pool = catalog.labs.filter((lab) => lab.id !== lastLab?.id);
  const labs = pool.length ? pool : catalog.labs;
  const pick = labs[Math.floor(Math.random() * labs.length)];
  if (pick) location.href = pick.file;
});

function moduleVars(moduleInfo: ModuleEntry): string {
  return "--m:" + moduleInfo.accent + ";--m-soft:" + moduleInfo.soft;
}

function normalize(value: string): string {
  return value.toLowerCase().replaceAll("ё", "е").replace(/\s+/g, " ").trim();
}

for (const moduleInfo of catalog.modules) {
  const row = el("a", { class: "poster-module", href: "#module-" + moduleInfo.id });
  row.style.cssText = moduleVars(moduleInfo);
  row.innerHTML = `<i></i><span>${moduleInfo.short}</span>`;
  row.addEventListener("click", (event) => {
    event.preventDefault();
    activeModule = "all";
    topOnly = false;
    syncFilters();
    applyFilters();
    document.getElementById("module-" + moduleInfo.id)?.scrollIntoView({
      behavior: getMotion() ? "smooth" : "auto",
      block: "start",
    });
    history.replaceState(null, "", "#module-" + moduleInfo.id);
  });
  posterModules.appendChild(row);
}

catalog.modules.forEach((moduleInfo, moduleIndex) => {
  const block = el("section", { class: "module-block", id: "module-" + moduleInfo.id });
  block.dataset.module = moduleInfo.id;
  block.style.cssText = moduleVars(moduleInfo);
  const labs = catalog.labsOf(moduleInfo.id);
  const seen = labs.filter((lab) => visitedIds.has(lab.id)).length;
  const solved = labs.filter((lab) => solvedFiles.has(lab.file)).length;
  const progressParts = [];
  if (seen) progressParts.push(`просмотрено ${seen} из ${labs.length}`);
  if (solved) progressParts.push(`решено ${solved} из ${labs.length}`);
  const progress = progressParts.length ? ` <span class="module-progress">· ${progressParts.join(" · ")}</span>` : "";
  block.innerHTML = `
    <div class="module-head">
      <span class="module-index" aria-hidden="true">${String(moduleIndex + 1).padStart(2, "0")}</span>
      <div>
        <h3>${moduleInfo.name}</h3>
        <p>${moduleInfo.blurb}${progress}</p>
      </div>
    </div>
    <div class="module-grid"></div>
  `;
  const grid = block.querySelector<HTMLElement>(".module-grid");
  if (!grid) throw new Error("Нет сетки карточек для модуля " + moduleInfo.id);
  for (const lab of labs) {
    const visited = visitedIds.has(lab.id);
    const solved = solvedFiles.has(lab.file);
    const tagMarkup = FACETS.map(
      (facet) =>
        `<span class="tag facet-${facet.key}" title="${facet.label}: ${facet.hint}"><span class="facet-glyph" aria-hidden="true">${facet.glyph}</span>${lab.tags[facet.key]}</span>`,
    ).join("");
    const card = el("a", {
      class: "lab-card" + (lab.top ? " is-top" : "") + (visited ? " is-visited" : "") + (solved ? " is-solved" : ""),
      href: lab.file,
    });
    card.dataset.top = lab.top ? "1" : "0";
    card.dataset.search = normalize(
      [lab.id, lab.title, lab.topic, lab.blurb, moduleInfo.name, moduleInfo.short, ...Object.values(lab.tags)].join(
        " ",
      ),
    );
    card.style.cssText = moduleVars(moduleInfo);
    const flags = [
      visited ? '<span class="visited-flag">✓ просмотрено</span>' : "",
      solved ? '<span class="solved-flag">✓ мини-задача</span>' : "",
    ]
      .filter(Boolean)
      .join(" · ");
    card.innerHTML = `
      ${lab.top ? '<span class="top-star" title="Эталонная лаборатория"><span aria-hidden="true">★</span><span class="sr-only">эталонная лаборатория</span></span>' : ""}
      ${solved ? '<span class="solved-badge" title="Мини-задача решена"><span aria-hidden="true">✓</span><span class="sr-only">мини-задача решена</span></span>' : ""}
      <div class="mark">${lab.mark}</div>
      <span class="topic">${lab.topic}</span>
      <h4>${lab.title}</h4>
      <p>${lab.blurb}</p>
      <div class="tags">${tagMarkup}</div>
      <span class="go">${flags ? `${flags} · ` : ""}Открыть →</span>
    `;
    grid.appendChild(card);
  }
  listNode.appendChild(block);
});

const allButton = el("button", { class: "filter active", type: "button", text: "Все" });
allButton.dataset.module = "all";
allButton.setAttribute("aria-pressed", "true");
filtersNode.appendChild(allButton);

for (const moduleInfo of catalog.modules) {
  const button = el("button", { class: "filter", type: "button", text: moduleInfo.short });
  button.dataset.module = moduleInfo.id;
  button.setAttribute("aria-pressed", "false");
  filtersNode.appendChild(button);
}

const topButton = el("button", { class: "filter top-filter", type: "button" });
topButton.dataset.top = "1";
topButton.setAttribute("aria-pressed", "false");
topButton.setAttribute("aria-label", "Только эталонные лаборатории");
topButton.innerHTML = '<span aria-hidden="true">★</span> эталон';
filtersNode.appendChild(topButton);

let activeModule = "all";
let topOnly = false;

function syncFilters(): void {
  for (const item of Array.from(filtersNode.querySelectorAll<HTMLElement>(".filter"))) {
    const active = topOnly ? item.dataset.top === "1" : !topOnly && item.dataset.module === activeModule;
    item.classList.toggle("active", active);
    item.setAttribute("aria-pressed", String(active));
  }
}

function applyFilters(): void {
  const tokens = normalize(searchNode.value).split(" ").filter(Boolean);
  let shown = 0;
  for (const block of Array.from(listNode.querySelectorAll<HTMLElement>(".module-block"))) {
    let visible = 0;
    for (const card of Array.from(block.querySelectorAll<HTMLElement>(".lab-card"))) {
      const moduleOk = activeModule === "all" || block.dataset.module === activeModule;
      const topOk = !topOnly || card.dataset.top === "1";
      const searchOk = tokens.every((token) => (card.dataset.search ?? "").includes(token));
      const show = moduleOk && topOk && searchOk;
      card.hidden = !show;
      if (show) {
        visible++;
        shown++;
      }
    }
    block.classList.toggle("is-hidden", visible === 0);
  }
  const filtered = tokens.length > 0 || activeModule !== "all" || topOnly;
  if (!filtered) {
    summaryNode.textContent = "";
  } else if (tokens.length > 0) {
    summaryNode.textContent = `Поиск: «${searchNode.value.trim()}»`;
  } else if (topOnly) {
    summaryNode.textContent = "Только эталонные лаборатории";
  } else {
    const active = catalog.modules.find((moduleInfo) => moduleInfo.id === activeModule);
    summaryNode.textContent = active ? `Раздел: ${active.name}` : "";
  }
  emptyNode.hidden = shown > 0;
}

filtersNode.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>(".filter");
  if (!button) return;
  if (button.dataset.top === "1") {
    activeModule = "all";
    topOnly = true;
  } else if (button.dataset.module === "all") {
    activeModule = "all";
    topOnly = false;
  } else {
    activeModule = button.dataset.module || "all";
    topOnly = false;
  }
  syncFilters();
  applyFilters();
});

searchNode.addEventListener("input", () => {
  if (searchNode.value) {
    activeModule = "all";
    topOnly = false;
    syncFilters();
  }
  applyFilters();
});

searchNode.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !searchNode.value) return;
  event.preventDefault();
  searchNode.value = "";
  activeModule = "all";
  topOnly = false;
  syncFilters();
  applyFilters();
});

window.addEventListener("keydown", (event) => {
  const target = event.target;
  const editing =
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
  if (event.key === "/" && !editing) {
    event.preventDefault();
    searchNode.focus();
    searchNode.select();
  }
});

resetButton.addEventListener("click", () => {
  searchNode.value = "";
  activeModule = "all";
  topOnly = false;
  syncFilters();
  applyFilters();
});

applyFilters();
