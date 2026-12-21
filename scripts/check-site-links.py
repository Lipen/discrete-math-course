#!/usr/bin/env -S uv run --script
"""Check that relative href targets in published HTML pages exist.

Point it at the pages about to be published, after artefacts are copied:

    uv run scripts/check-site-links.py public/index.html public/tex/index.html

Every relative href is resolved against the page and reported when the target
does not exist. Pass a directory to check each index.html inside it.
External URLs, fragment-only links and mailto/tel/data/javascript links are ignored.
"""

from __future__ import annotations

import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


class LinkParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        # <base> sets how relative URLs resolve on the page; its href is not a file target.
        if tag.lower() == "base":
            return
        for name, value in attrs:
            if name.lower() == "href" and value is not None:
                self.links.append(value)


def links(html: str) -> list[str]:
    parser = LinkParser()
    parser.feed(html)
    parser.close()
    return parser.links


def is_external(target: str) -> bool:
    if target.startswith(("#", "mailto:", "tel:", "data:", "javascript:")):
        return True
    parts = urlsplit(target)
    return bool(parts.scheme or parts.netloc)


def check_page(page: Path) -> list[str]:
    problems: list[str] = []
    for target in links(page.read_text(encoding="utf-8")):
        target = target.strip()
        if not target or is_external(target):
            continue
        path = unquote(urlsplit(target).path)
        if not path:
            continue
        resolved = page.parent / path.lstrip("/")
        if not resolved.exists():
            problems.append(f"{page}: missing {target}")
    return problems


def collect_pages(args: list[str]) -> list[Path]:
    found: list[Path] = []
    for arg in args:
        path = Path(arg)
        if path.is_dir():
            found.extend(sorted(path.rglob("index.html")))
        else:
            found.append(path)
    return found


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    if not args:
        print("usage: check-site-links.py <page.html|dir>...", file=sys.stderr)
        return 2

    targets = collect_pages(args)
    missing_pages = [str(page) for page in targets if not page.is_file()]
    problems = [
        problem for page in targets if page.is_file() for problem in check_page(page)
    ]

    for page in missing_pages:
        print(f"no such page: {page}", file=sys.stderr)
    if problems:
        print("\n".join(problems), file=sys.stderr)
    if problems or missing_pages:
        count = len(problems) + len(missing_pages)
        print(f"\n{count} broken link(s) in {len(targets)} page(s)", file=sys.stderr)
        return 1

    print(f"site links ok in {len(targets)} page(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
