#!/usr/bin/env -S uv run --script
"""Check that relative href and src targets in published HTML pages exist.

Point it at the pages about to be published, after artefacts are copied:

    uv run scripts/check-site-links.py public/index.html public/tex/index.html

Every relative target is resolved against the page and reported when the file
is missing. Fragments on HTML pages must match an `id` in the target page.
Pass a directory to check each index.html inside it.
External URLs and mailto/tel/data/javascript links are ignored.
"""

from __future__ import annotations

import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

LINK_ATTRS = ("href", "src")
IGNORED_SCHEMES = {"mailto", "tel", "data", "javascript"}


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[str] = []
        self.ids: set[str] = set()

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        # <base> sets how relative URLs resolve on the page; its href is not a file target.
        if tag.lower() == "base":
            return
        for name, value in attrs:
            if value is None:
                continue
            key = name.lower()
            if key in LINK_ATTRS:
                self.links.append(value)
            elif key == "id":
                self.ids.add(value)


class PageInfo:
    __slots__ = ("ids", "links")

    def __init__(self, markup: str) -> None:
        parser = PageParser()
        parser.feed(markup)
        parser.close()
        self.links = parser.links
        self.ids = parser.ids


def parse_page(page: Path, cache: dict[Path, PageInfo]) -> PageInfo:
    info = cache.get(page)
    if info is None:
        info = PageInfo(page.read_text(encoding="utf-8"))
        cache[page] = info
    return info


def check_page(page: Path, cache: dict[Path, PageInfo]) -> list[str]:
    problems: list[str] = []
    info = parse_page(page, cache)
    for target in info.links:
        target = target.strip()
        if not target:
            continue
        parts = urlsplit(target)
        if parts.scheme.lower() in IGNORED_SCHEMES or parts.scheme or parts.netloc:
            continue
        path = unquote(parts.path)
        fragment = unquote(parts.fragment)
        if not path:
            if fragment and fragment not in info.ids:
                problems.append(f"{page}: missing anchor {target}")
            continue
        resolved = page.parent / path.lstrip("/")
        if resolved.is_dir():
            resolved = resolved / "index.html"
        if not resolved.is_file():
            problems.append(f"{page}: missing {target}")
            continue
        if (
            fragment
            and resolved.suffix == ".html"
            and fragment not in parse_page(resolved, cache).ids
        ):
            problems.append(f"{page}: missing anchor {target}")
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
    cache: dict[Path, PageInfo] = {}
    problems = [
        problem
        for page in targets
        if page.is_file()
        for problem in check_page(page, cache)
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
