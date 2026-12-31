# AGENTS.md — лаборатории (`lab/`)

## Стек и сборка

- Bun, TypeScript в строгом режиме, Vite 8, Svelte 5 для компонентных лабораторий; статические страницы собираются в `lab/dist`.
- `site/build.py` копирует `lab/dist` в `site/dist/lab/` без преобразований.
- `bun run build` — сборка `dist`; `bun run dev` — Vite dev-сервер на `http://localhost:8765`; `bun run lint` / `bun run lint:fix` — Biome; `bun test` — тесты и гейты; `bun run smoke` — браузерный smoke.
- Сборка ничего не запрашивает из сети во время работы страницы: все вычисления и ассеты локальные.

## Устройство

```
lab/
├── vite.config.ts                # Vite: все страницы, тема, строгий head, плоский dist
├── public/                       # статические ассеты Vite, копируются в dist как есть
├── src/core/                     # dom, bits, math, text-font, site, motion, gestures, ...
├── src/domain/                   # чистые модели и алгоритмы
├── src/catalog.ts                # каталог лабораторий и модулей
├── src/pages/<name>.html|ts      # разметка и поведение страницы
├── src/labs/                     # Svelte-приложения лабораторий
├── src/labs/shared/              # общие компоненты: Panel, Modal, Tabs, Help, timing, circuit...
├── src/static/                   # CSS и шрифты, обрабатываются Vite
└── tests/                        # bun test и smoke
```

- В `src/catalog.ts` у лаборатории есть `id`, `file`, `module`, `mark`, `topic`, `title`, `blurb`, `tags`.
- Обязательные DOM-узлы получаются через `must<T>("#id")`, необязательные — через `$<T>("#id")`.
- Данные, которые считаются и проверяются, живут в `src/domain/`, а не в странице.
- Общие интерактивные компоненты: `TimingDiagram`, `SequenceEditor`, `Help`, `Modal`, `Tabs` (`initialTab`/hash), `Panel` с пропом `help`, `motion`, `longPress`, `wire-router`, `FormulaInspector`, `ChallengeCard`.
- Прогресс пользователя хранится в `localStorage` через `src/core/progress.ts`: посещённые лаборатории, последняя лаборатория и решённые мини-задачи. Каталог показывает прогресс и отметки решённых карточек, шапка лаборатории — знак темы, метку модуля и статус мини-задачи.
- В каждой лаборатории ровно одна карточка `ChallengeCard`: короткая задача с ответом, подсказкой, разбором и, где есть смысл, кнопкой «показать на стенде». Необязательный snippet `solution` рисует визуальное решение (например, диаграмму автомата) только в раскрытом блоке «Решение», рядом с текстом разбора. Smoke требует наличие карточки на каждой странице-лаборатории и не меньше двух отрендеренных формул в ней; ответы проверяются в `tests/mini-challenges.test.ts`.
- Страница в `src/pages/<name>.html` содержит `<!-- @head -->`, ссылки на `../static/*.css`, затем внизу module-скрипты `../entries/site.ts` и `./<name>.ts`.
- Формулы рисует `<mathwright-formula>` из `@mathwright/wasm/element`: импорт находится в `src/entries/site.ts`, `src/core/math.ts` апгрейдит `[data-tex]`, а Svelte-компоненты `Formula` и `MathTex` ставят атрибут `source`. Математический шрифт — встроенный Latin Modern Math, собственный `font-url` не задаётся. Базовый размер `1.23em` выравнивает его x-height по Golos Text. `GolosText-Regular.ttf` из `src/static/fonts/` подключается через `text-font-url` и покрывает русский `\text{}`. Для смешанного текста с инлайн-математикой есть `MathText`: он разбирает `$...$` и рендерит сегменты через `Formula`.
- `Formula` по пропу `sync` включает `source-sync`, слушает `mathwright-source-hover` и `mathwright-source-pick`, отдаёт `highlightSpan` и умеет копировать TeX, UnicodeMath и MathML. `FormulaInspector` показывает выбранный фрагмент, роль, глубину, доменное пояснение и кнопки копирования с подтверждением. `core/formula-sync.ts` держит типы, подписи ролей и Svelte-действие, `core/clipboard.ts` — запись в буфер с fallback; без `sync` поведение формул прежнее. Пилот — формула принадлежности в `sets`, пояснение живёт в `labs/sets/model.ts` как чистая функция `explainMembership`.
- Dev-сервер открывает исходники по `/src/pages/<name>.html` (корень `/` ведёт на каталог); сборка emits плоские `dist/<name>.html` и переносит относительные ссылки на `./assets/...`.
- Тяжёлые вычисления подключают воркер через `?worker` (см. `latches/checker.worker.ts`, `sat/solver.worker.ts`).

## Добавить лабораторию

1. `src/pages/<name>.html` с `<!-- @head -->`, общими CSS, включая `../static/challenge.css`, и module-скриптами `../entries/site.ts` и `./<name>.ts`.
2. `src/pages/<name>.ts` с поведением.
3. Запись в `src/catalog.ts`.
4. `ChallengeCard` с мини-задачей и тест её ответа в `tests/mini-challenges.test.ts`.
5. `bun test`: гейты проверяют каталог, разметку, скрипты, отсутствие глобалов и существование `must("#id")`.

## Проверка перед коммитом

```sh
just lab-check      # tsc, biome, bun test, Vite build со строгим <!-- @head -->
just lab-smoke      # все страницы в headless Chromium
just site           # сборка хаба поверх lab/dist
uv run scripts/check-site-links.py site/dist/index.html site/dist/lab/index.html
```

- Перед запуском `lab-check`/`lab-smoke` остановить `lab-dev`: вотчер пересобирает `dist` и может уронить smoke.
- UI-изменения проверять в браузере или smoke-сценарием: обе темы, ширина 390 px, клавиатура, отсутствие ошибок в консоли.
- В Playwright искать кнопку по имени с `exact: true`, если рядом есть кнопка справки: подстрока совпадает с её `aria-label`.
- Конкретные визуальные правила, аудит-критерии и локальные проверки прозы ведутся в приватных правилах агента.
