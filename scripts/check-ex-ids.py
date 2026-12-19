#!/usr/bin/env -S uv run --script
"""Validate exercise IDs and hint references in the book.

Contract:
- every #task-id("ns:slug") in book/chapters/m*.typ has a unique id;
- every #ex-ref("ns:slug") in book/hints.typ points to an existing id.

Usage:
    uv run scripts/check-ex-ids.py
"""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / "book"
TASK_ID = re.compile(r'#task-id\("([^"]+)"\)')
EX_REF = re.compile(r'#ex-ref\("([^"]+)"\)')


def collect_ids() -> tuple[dict[str, str], list[str]]:
    ids: dict[str, str] = {}
    errors: list[str] = []
    for path in sorted((BOOK / "chapters").glob("m*.typ")):
        source = path.read_text(encoding="utf-8")
        for task_id in TASK_ID.findall(source):
            if task_id in ids:
                errors.append(
                    f"{path.name}: duplicate id {task_id} (already in {ids[task_id]})"
                )
            else:
                ids[task_id] = path.name
    return ids, errors


def check_refs(ids: dict[str, str]) -> list[str]:
    hints_path = BOOK / "hints.typ"
    if not hints_path.is_file():
        return [f"missing file: {hints_path.relative_to(ROOT)}"]
    hints = hints_path.read_text(encoding="utf-8")
    return [
        f"hints.typ: ex-ref({ref!r}) does not resolve to an id"
        for ref in EX_REF.findall(hints)
        if ref not in ids
    ]


def main() -> int:
    ids, errors = collect_ids()
    errors.extend(check_refs(ids))
    print(f"ids: {len(ids)}  chapters with ids: {len(set(ids.values()))}")
    if errors:
        print(f"ERRORS ({len(errors)}):")
        for error in errors[:30]:
            print("  -", error)
        return 1
    print("Exercise ids and hint references are consistent.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
