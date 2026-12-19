#!/usr/bin/env -S uv run --script
"""Детектор AI-шлака и Typst-ошибок для .typ и .html файлов курса.

Проверяет только изменённые строки (diff против HEAD) на:
  - Мета-комментарии о процессе письма
  - Filler-фразы и речевые костыли
  - Паттерны машинной генерации текста
  - Избыточные клише
  - Typst: subscript без пробела перед '(' в math mode

Все срабатывания — WARNING. Скрипт не блокирует, только сигнализирует.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

# ---------------------------------------------------------------------------
# Конфигурация
# ---------------------------------------------------------------------------
PROJECT_ROOT = Path(__file__).resolve().parent.parent
BOOK_DIR = PROJECT_ROOT / "book"

# AI-слоп паттерны — фразы, характерные для машинной генерации текста.
# Сгруппированы по категориям с пояснением почему это слоп.
SLOP_PATTERNS: list[tuple[str, str, str]] = [
    # === Речевые костыли / filler ===
    (
        r"Стоит отметить,? что",
        "Костыль: «стоит отметить» → убери или замени на факт",
        "filler",
    ),
    (
        r"Важно понимать,? что",
        "Костыль: «важно понимать» → покажи важность, не объявляй",
        "filler",
    ),
    (
        r"Необходимо подчеркнуть,? что",
        "Костыль: не подчёркивай — структура покажет",
        "filler",
    ),
    (r"Следует отметить,? что", "Костыль: «следует отметить» → убери", "filler"),
    (
        r"Хотелось бы отметить,? что",
        "Костыль: «хотелось бы отметить» → убери",
        "filler",
    ),
    (r"Нельзя не отметить,? что", "Костыль: двойное отрицание-паразит", "filler"),
    (r"Надо сказать,? что", "Костыль: «надо сказать» → убери, просто скажи", "filler"),
    (r"Дело в том, что", "Костыль: «дело в том, что» → убери, оставь суть", "filler"),
    (r"Всё дело в том, что", "Костыль: усиленный вариант — тем более убери", "filler"),
    (
        r"В контексте (этого|данного|нашего) (обсуждения|разговора|рассмотрения)",
        "Канцелярит: «в контексте» → перестрой предложение",
        "filler",
    ),
    (r"Не секрет, что", "Штамп: «не секрет, что» → убери", "filler"),
    # === Избыточные связки (overused transitions) ===
    (
        r"Более того,",
        "Избыточная связка: «более того» — используй редко, не каждый абзац",
        "overused",
    ),
    (r"Кроме того,", "Избыточная связка: «кроме того» — используй редко", "overused"),
    (
        r"В свою очередь,",
        "Избыточная связка: «в свою очередь» — используй редко",
        "overused",
    ),
    (
        r"Вместе с тем,",
        "Избыточная связка: «вместе с тем» — используй редко",
        "overused",
    ),
    (
        r"В то же время,",
        "Избыточная связка: «в то же время» — используй редко",
        "overused",
    ),
    (
        r"Тем не менее,",
        "Избыточная связка: «тем не менее» — используй редко",
        "overused",
    ),
    (
        r"Иными словами,",
        "Избыточное переформулирование: «иными словами» — скажи один раз хорошо",
        "overused",
    ),
    (
        r"Другими словами,",
        "Избыточное переформулирование: «другими словами» — скажи один раз хорошо",
        "overused",
    ),
    # === Говоришь читателю что он чувствует/делает (book/AGENTS.md: «Не говорить читателю что он чувствует») ===
    (
        r"Читатель,? (возможно |вероятно |уже |)заметил",
        "Читатель не обязан замечать — покажи, не утверждай за него",
        "mind-reading",
    ),
    (
        r"Читатель,? (возможно |вероятно |уже |)догадался",
        "Читатель не обязан догадываться — покажи, не утверждай за него",
        "mind-reading",
    ),
    (
        r"Читателю (предлагается|стоит|следует|нужно|необходимо)",
        "Бюрократический залог — используй «мы»: «проверим», «построим»",
        "mind-reading",
    ),
    (r"Пусть читатель", "Не командуй читателем", "mind-reading"),
    # === Псевдо-глубина (из book/AGENTS.md табу) ===
    (
        r"Глубокая (красота|истина|связь|мысль|идея)",
        "Псевдо-глубина: не «глубокая красота» — покажи структуру",
        "pseudo-deep",
    ),
    (
        r"Поразительная (красота|связь|глубина)",
        "Псевдо-глубина: не оценивай, показывай",
        "pseudo-deep",
    ),
    (
        r"Удивительная (связь|закономерность|структура|красота)",
        "Псевдо-глубина: не «удивительная» — читатель сам удивится",
        "pseudo-deep",
    ),
    (
        r"В этом факте —",
        "Псевдо-поэзия: не «в этом факте — глубокая...»",
        "pseudo-deep",
    ),
    # === Прочее ===
    (
        r"Так сложилось исторически",
        "Анти-объяснение: не «так сложилось» — покажи почему",
        "lazy",
    ),
    (
        r"По историческим причинам",
        "Анти-объяснение: не ссылайся на историю вместо объяснения",
        "lazy",
    ),
    (
        r"Это (очень |весьма |крайне |чрезвычайно )?(важно|интересно|замечательно|прекрасно)",
        "Суперлатив: не оценивай — демонстрируй",
        "superlative",
    ),
    # === Телеграфный стиль: предложения-обрубки (из book/AGENTS.md «Ритм прозы») ===
    (
        r"^[А-Я][а-яё]{1,10}\.$",
        "Телеграф: строка из одного слова с точкой — перепиши в полновесное предложение",
        "fragment",
    ),
    (
        r"^[А-Я][а-яё]+ [А-Я][а-яё]+\.$",
        "Телеграф: строка из двух слов с точкой — вероятный фрагмент, проверь контекст",
        "fragment",
    ),
    (
        r"^Ни [а-яё]+\.$",
        "Телеграф: «Ни X.» — перестрой в перечисление внутри предложения",
        "fragment",
    ),
    (
        r"^Стоп\.$",
        "Телеграф: «Стоп.» как отдельный абзац — убери, перестрой",
        "fragment",
    ),
    (
        r"^Вот как это выглядит\.$",
        "Телеграф: «Вот как это выглядит.» — убери, покажи сразу",
        "fragment",
    ),
    (
        r"^Никаких [а-яё]+\.$",
        "Телеграф: «Никаких X.» — перестрой в перечисление внутри предложения",
        "fragment",
    ),
    # === Negative parallelism: только хеджи «не просто/только X, а Y» ===
    # Обычный контраст «не X, а Y» («это не граф, а дерево») и «а» как соединитель
    # независимых фактов или параллельных случаев («не найден, а случай ...») — законная
    # русская конструкция, НЕ слоп. Регекс требует хедж «просто/только/лишь».
    (
        r"не (просто |только |лишь )[а-яёa-z0-9$][а-яёa-z0-9$ ]{1,40}, а [а-яёa-z0-9$]",
        "Negative parallelism (hedge): «не просто/только X, а Y» — назови Y прямо",
        "negative-parallelism",
    ),
    (
        r"не потому (что|,? что) [а-яёa-z0-9$][^,.]{1,60}, а потому",
        "Negative parallelism: «не потому что X, а потому что Y» — назови причину Y прямо",
        "negative-parallelism",
    ),
    # === Слоп-триада: «X работает, Y нет, разница в Z» ===
    # Не путать с законным контрастом «X, а не Y»: здесь обязательны
    # три удара подряд и пустая связка «разница/различие в».
    (
        r"\b[^.!?;\n]{1,80}\bработает\s*,\s*(?:а\s+)?[^.!?;\n]{1,80}\bнет\s*,\s*(?:разница|различие|дело|вопрос)\b",
        "Слоп-триада: «X работает, Y нет, разница в Z» — распиши конкретно, без лозунга",
        "slogan-triad",
    ),
    (
        r"Дальше глава устроена так",
        "Роадмап в прозе введения — запрещён; маршрут живёт в #chapter-overview",
        "roadmap",
    ),
    (
        r"этой книги|эту книгу|в этой книге",
        "Самореференция «эта книга» — говори «мы уже встречались», «в главе X»",
        "self-ref",
    ),
    # === Typst: subscript без пробела перед '(' ===
    # f_i(x) парсится Typst как f_(i(x)) — вызов i(x) становится подстрочником.
    # Пробел f_i (x) обязателен. См. https://laurmaedje.github.io/posts/math-mode-problem/
    (
        r"[a-zA-Z]_[a-zA-Z0-9]+\([a-zA-Z0-9]",
        "❌ Typst: f_i(x) парсится как f_(i(x)) — нужен пробел: f_i (x)",
        "error",
    ),
]

# Строки, которые выглядят как AI-самореференция (агент говорит о себе)
AGENT_SELF_REF = re.compile(
    r"(Я (проверю|исправлю|добавил|изменил|написал|создал|обновил|переписал|поправил|убрал|убедился|посмотрел|прочитал))"
    r"|(Давайте (проверим|исправим|начнём|посмотрим|убедимся))"
    r"|(Позвольте (мне |)проверить|исправить|начать)"
)


# ---------------------------------------------------------------------------
# Вывод
# ---------------------------------------------------------------------------
def yellow(msg: str) -> None:
    print(f"\033[33m{msg}\033[0m", file=sys.stderr)


def cyan(msg: str) -> None:
    print(f"\033[36m{msg}\033[0m", file=sys.stderr)


# ---------------------------------------------------------------------------
# Чтение stdin
# ---------------------------------------------------------------------------
def read_event() -> dict:
    try:
        raw = sys.stdin.read().strip()
        if not raw:
            return {}
        return json.loads(raw)
    except (json.JSONDecodeError, OSError):
        return {}


# ---------------------------------------------------------------------------
# Поиск изменённых файлов
# ---------------------------------------------------------------------------
def find_changed_files() -> list[Path]:
    try:
        result = subprocess.run(
            ["git", "-C", str(PROJECT_ROOT), "status", "--porcelain"],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if result.returncode == 0 and result.stdout.strip():
            files = []
            for line in result.stdout.splitlines():
                if not line.strip():
                    continue
                path = line[3:].strip()
                if not path.endswith(".typ"):
                    continue
                full = PROJECT_ROOT / path
                if full.exists():
                    files.append(full)
            if files:
                return sorted(set(files))
    except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
        pass
    return []


# ---------------------------------------------------------------------------
# Получение изменившихся строк из git diff
# ---------------------------------------------------------------------------
def get_added_lines(filepath: Path) -> set[int]:
    """Возвращает номера строк, добавленных/изменённых относительно HEAD."""
    added = set()
    try:
        result = subprocess.run(
            ["git", "-C", str(PROJECT_ROOT), "diff", "HEAD", "--", str(filepath)],
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        if result.returncode != 0:
            return added

        current_line = 0
        for line in result.stdout.splitlines():
            if line.startswith("@@") and "@@" in line[3:]:
                # Парсим @@ -old_start,old_count +new_start,new_count @@
                parts = line.split()
                if len(parts) >= 3:
                    new_info = parts[2].lstrip("+").split(",")
                    current_line = int(new_info[0]) - 1
            elif line.startswith("+") and not line.startswith("+++"):
                current_line += 1
                added.add(current_line)
            elif line.startswith("-"):
                pass  # не меняем current_line для удалённых строк
            elif line.startswith(" "):
                current_line += 1

    except (subprocess.TimeoutExpired, FileNotFoundError, OSError):
        pass
    return added


# ---------------------------------------------------------------------------
# Проверка
# ---------------------------------------------------------------------------
def check_slop(filepath: Path, added_lines: set[int] | None = None) -> int:
    """Проверяет AI-слоп в файле. Возвращает количество срабатываний."""
    try:
        text = filepath.read_text(encoding="utf-8")
    except OSError:
        return 0

    lines = text.splitlines()
    fname = filepath.name
    hits = 0
    seen_patterns: set[str] = (
        set()
    )  # дедупликация: один паттерн на файл одно предупреждение

    # Строки внутри fenced-блоков кода (```...```) — это код (напр. Rust),
    # а не Typst-маркдаун: слоп-паттерны и f_i(x) там не применимы.
    code_lines: set[int] = set()
    in_code = False
    for i, line in enumerate(lines, start=1):
        if line.strip().startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            code_lines.add(i)

    for pattern_str, explanation, category in SLOP_PATTERNS:
        pattern = re.compile(pattern_str, re.IGNORECASE)
        for i, line in enumerate(lines, start=1):
            # Если знаем изменённые строки — проверяем только их
            if added_lines is not None and i not in added_lines:
                continue
            if i in code_lines:
                continue

            match = pattern.search(line)
            if match:
                # Дедупликация: одно предупреждение на паттерн на файл
                dedup_key = f"{fname}:{category}:{pattern_str}"
                if dedup_key in seen_patterns:
                    continue
                seen_patterns.add(dedup_key)

                matched_text = match.group(0)
                yellow(f"🫤 {fname}:{i}: {explanation}:")
                yellow(f"   «{matched_text}»")
                yellow(f"   → {line.strip()[:120]}")
                hits += 1

    return hits


def check_semicolons(filepath: Path, added_lines: set[int] | None = None) -> int:
    """Проверяет точки с запятой в прозе — не в коде, математике, списках, сносках и комментариях."""
    try:
        text = filepath.read_text(encoding="utf-8")
    except OSError:
        return 0
    lines = text.splitlines()
    fname = filepath.name
    hits = 0
    in_math = False
    in_code = False
    for i, line in enumerate(lines, start=1):
        stripped = line.strip()
        if stripped.startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            continue
        if stripped == "$":
            in_math = not in_math
            continue
        if in_math:
            continue
        if added_lines is not None and i not in added_lines:
            continue
        if re.match(r"^[+\-*]\s", stripped) or re.match(r"^\(\w+\)\s", stripped):
            continue
        if stripped.startswith(("//", "#")) or "|" in stripped:
            continue
        if re.search(r"^[0-9A-Za-z$_.^, ()=+\-\\]+;", stripped):
            continue
        prose = re.sub(r"\$[^$\n]*\$", "", line)
        if ";" in prose:
            yellow(
                f"\U0001f4a4 {fname}:{i}: Точка с запятой в прозе — замени на точку или разбей на предложения:"
            )
            yellow(f"   → {line.strip()[:120]}")
            hits += 1
    return hits


def check_colons(filepath: Path, added_lines: set[int] | None = None) -> int:
    """Проверяет 'риторическое' двоеточие: короткая фраза + ':' + развёрнутое пояснение. Рекомендация."""
    try:
        text = filepath.read_text(encoding="utf-8")
    except OSError:
        return 0
    lines = text.splitlines()
    fname = filepath.name
    hits = 0
    in_math = False
    in_code = False
    for i, line in enumerate(lines, start=1):
        stripped = line.strip()
        if stripped.startswith("```"):
            in_code = not in_code
            continue
        if in_code:
            continue
        if stripped == "$":
            in_math = not in_math
            continue
        if in_math:
            continue
        if added_lines is not None and i not in added_lines:
            continue
        if stripped.startswith(("//", "#")) or "|" in stripped:
            continue
        if re.match(r"^[+\-*]\s", stripped) or re.match(r"^\(\w+\)\s", stripped):
            continue
        prose = re.sub(r"\$[^$\n]*\$", "", line)
        s = prose.strip()
        if re.match(
            r"^(Заметим|Вопрос|Итог|Вывод|Разница|Цена|Ключ|Проверка|Действительно|Формально|Причина|Пример|Идея|Мысль|Главное)[^.!?]{0,30}:\s",
            s,
        ):
            yellow(
                f"\U0001f4a4 {fname}:{i}: Возможно риторическое двоеточие — проверь, не заменить ли на связку/предложение:"
            )
            yellow(f"   → {s[:120]}")
            hits += 1
    return hits


def check_heading_spacing(filepath: Path, added_lines: set[int] | None = None) -> int:
    """Проверяет, что перед h1/h2/h3 заголовками стоит пустая строка."""
    try:
        text = filepath.read_text(encoding="utf-8")
    except OSError:
        return 0

    lines = text.splitlines()
    fname = filepath.name
    hits = 0

    in_math = False
    for i, line in enumerate(lines, start=1):
        if added_lines is not None and i not in added_lines:
            continue
        stripped = line.strip()
        if stripped == "$":
            in_math = not in_math
            continue
        if in_math:
            continue
        if re.match(r"^(={1,3}) [^=]", stripped):
            prev_blank = (i == 1) or (lines[i - 2].strip() == "")
            if not prev_blank:
                yellow(f"🫤 {fname}:{i}: Перед заголовком должна быть пустая строка:")
                yellow(f"   → {stripped[:120]}")
                hits += 1
    return hits


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
def explicit_files(args: list[str]) -> list[Path]:
    files: list[Path] = []
    for arg in args:
        fp = Path(arg).expanduser()
        if not fp.is_absolute():
            fp = Path.cwd() / fp
        if fp.is_file():
            files.append(fp)
        else:
            print(f"Файл не найден: {arg}", file=sys.stderr)
    return files


def run_checks(files: list[Path], changed_only: bool) -> int:
    total_hits = 0
    for fp in files:
        added = get_added_lines(fp) if changed_only else None
        lines = added if added else None
        hits = check_slop(fp, lines)
        hits += check_semicolons(fp, lines)
        hits += check_colons(fp, lines)
        hits += check_heading_spacing(fp, lines)
        total_hits += hits
    return total_hits


def report(total_hits: int) -> None:
    print()
    if total_hits > 0:
        cyan(f"🫤 Найдено подозрительных паттернов: {total_hits}")
        cyan("   Это НЕ ошибки — проверь контекст и реши, нужно ли править.")
    else:
        print("✅ AI-слоп не обнаружен")


def main() -> int:
    args = sys.argv[1:]
    if args:
        files = explicit_files(args)
        if not files:
            return 1
        print(f"Проверка AI-слопа в {len(files)} файлах…")
        print()
        report(run_checks(files, changed_only=False))
        return 0

    event = read_event()
    hook_name = event.get("hook_event_name", "?")
    agent_type = event.get("agent_type", "")

    changed = find_changed_files()
    if not changed:
        return 0

    # Для SubagentStop — выводим от какого агента
    if agent_type:
        print(
            f"[{hook_name}:{agent_type}] Проверка AI-слопа в {len(changed)} изм. файлах…"
        )
    else:
        print(f"[{hook_name}] Проверка AI-слопа в {len(changed)} изм. файлах…")
    print()
    report(run_checks(changed, changed_only=True))

    # Никогда не блокируем — только информируем
    return 0


if __name__ == "__main__":
    sys.exit(main())
