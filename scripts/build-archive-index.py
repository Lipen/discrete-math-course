#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["pyyaml"]
# ///
"""Build an archive index page listing exactly the PDFs in a directory.

Usage:
    uv run scripts/build-archive-index.py <dir> <kind>

`kind` is `tex` or `typst` and selects the archive title from `site/build.py`.
The deploy copies built PDFs first and then calls this script, so the page
cannot advertise a file that the build did not produce. The page reuses the
course site chrome, theme and file list from `site/build.py`.
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import yaml

REPO = Path(__file__).resolve().parent.parent
SITE = REPO / "site"


def site_build():
    spec = importlib.util.spec_from_file_location(
        "course_site_build", SITE / "build.py"
    )
    if spec is None or spec.loader is None:
        raise SystemExit("site/build.py не найден")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def titles(kind: str, content: dict) -> dict[str, str]:
    key = "cheatsheets" if kind == "tex" else "legacy"
    return {entry["file"]: entry["title"] for entry in content.get(key) or []}


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    build = site_build()
    if len(args) != 2 or args[1] not in build.ARCHIVES:
        kinds = "|".join(build.ARCHIVES)
        print(f"usage: build-archive-index.py <dir> <{kinds}>", file=sys.stderr)
        return 2

    directory, kind = Path(args[0]), args[1]
    if not directory.is_dir():
        print(f"{directory}: not a directory", file=sys.stderr)
        return 2

    content = yaml.safe_load((SITE / "course.yml").read_text(encoding="utf-8"))
    names = sorted(path.name for path in directory.glob("*.pdf"))
    page = build.archive_page(kind, names, titles(kind, content), content["title"])
    (directory / "index.html").write_text(page, encoding="utf-8")
    print(f"archive {directory}: {len(names)} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
