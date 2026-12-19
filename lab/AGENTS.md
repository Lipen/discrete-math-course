# AGENTS.md — лаборатории (`lab/`)

## Стек и сборка

- Bun, TypeScript в строгом режиме, Svelte 5 для компонентных лабораторий; статические страницы собираются в `lab/dist`.
- `site/build.py` копирует `lab/dist` в `site/dist/lab/` без преобразований.
- `bun run build` — сборка `dist`; `bun run dev` — dev-сервер на `http://localhost:8765`; `bun run lint` / `bun run lint:fix` — Biome; `bun test` — тесты и гейты; `bun run smoke` — браузерный smoke.
- Сборка ничего не запрашивает из сети во время работы страницы: все вычисления и ассеты локальные.

## Устройство

```
lab/
├── build.ts, dev.ts
├── src/partials/head.html        # <!-- @head --> → theme, CSS, KaTeX
├── src/core/                     # dom, bits, math, site, motion, gestures, ...
├── src/domain/                   # чистые модели и алгоритмы
├── src/catalog.ts                # каталог лабораторий и модулей
├── src/pages/<name>.html|ts      # разметка и поведение страницы
├── src/labs/                     # Svelte-приложения лабораторий
├── src/labs/shared/              # общие компоненты: Panel, Modal, Tabs, Help, timing, circuit...
├── src/static/                   # CSS, шрифты, KaTeX
└── tests/                        # bun test и smoke
```

- В `src/catalog.ts` у лаборатории есть `id`, `file`, `module`, `mark`, `topic`, `title`, `blurb`, `tags`.
- Обязательные DOM-узлы получаются через `must<T>("#id")`, необязательные — через `$<T>("#id")`.
- Данные, которые считаются и проверяются, живут в `src/domain/`, а не в странице.
- Общие интерактивные компоненты: `TimingDiagram`, `SequenceEditor`, `Help`, `Modal`, `Tabs` (`initialTab`/hash), `Panel` с пропом `help`, `motion`, `longPress`, `wire-router`.

## Добавить лабораторию

1. `src/pages/<name>.html` с `<!-- @head -->` и скриптами внизу.
2. `src/pages/<name>.ts` с поведением.
3. Запись в `src/catalog.ts`.
4. `bun test`: гейты проверяют каталог, скрипты, отсутствие глобалов и существование `must("#id")`.

## Проверка перед коммитом

```sh
just lab-check      # tsc, biome, bun test, strict build
just lab-smoke      # все страницы в headless Chromium
just site           # сборка хаба поверх lab/dist
uv run scripts/check-site-links.py site/dist/index.html site/dist/lab/index.html
```

- Перед запуском `lab-check`/`lab-smoke` остановить `lab-dev`: вотчер пересобирает `dist` и может уронить smoke.
- UI-изменения проверять в браузере или smoke-сценарием: обе темы, ширина 390 px, клавиатура, отсутствие ошибок в консоли.
- В Playwright искать кнопку по имени с `exact: true`, если рядом есть кнопка справки: подстрока совпадает с её `aria-label`.
- Конкретные визуальные правила, аудит-критерии и локальные проверки прозы ведутся в приватных правилах агента.
