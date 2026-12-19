#!/usr/bin/env -S uv run --script
"""Build an archive index page listing exactly the PDFs in a directory.

Usage:
    uv run scripts/build-archive-index.py <dir> <title>

The deploy copies built PDFs first and then calls this script, so the page
cannot advertise a file that the build did not produce.
"""

from __future__ import annotations

import html
import sys
from pathlib import Path

PAGE = """<!doctype html>
<meta charset="utf-8">
<title>Archive: {title}</title>
<body style="font-family:system-ui,sans-serif;max-width:46em;margin:2.5em auto;padding:0 1.2em;color:#1a1a2e">
<h1 style="font-size:1.5em">📁 Archive: {title}</h1>
<p style="color:#777">{count} legacy PDF {word}.</p>
<ul style="columns:2;column-gap:2.5em;list-style:none;padding:0;line-height:1.9">
{items}
</ul>
<p style="margin-top:2em;color:#777"><a href="../" style="color:#4f46e5">← На главную курса</a></p>
"""


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if len(args) != 2:
        print("usage: build-archive-index.py <dir> <title>", file=sys.stderr)
        return 2

    directory, title = Path(args[0]), args[1]
    if not directory.is_dir():
        print(f"{directory}: not a directory", file=sys.stderr)
        return 2

    names = sorted(path.name for path in directory.glob("*.pdf"))
    items = "\n".join(
        f'<li><a href="{html.escape(name, quote=True)}">{html.escape(name)}</a></li>'
        for name in names
    )
    page = PAGE.format(
        title=html.escape(title),
        count=len(names),
        word="file" if len(names) == 1 else "files",
        items=items,
    )
    (directory / "index.html").write_text(page, encoding="utf-8")
    print(f"archive {directory}: {len(names)} files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
