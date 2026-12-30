#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools"]
# ///
"""Download the pinned upstream Golos Text Regular and verify its provenance.

This is a manual maintenance script.
Run it with `uv run scripts/prepare-golos-font.py` when updating the font.
"""

from __future__ import annotations

import hashlib
import io
import re
import sys
import urllib.request
from pathlib import Path

from fontTools.ttLib import TTFont

LAB_ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = LAB_ROOT / "src" / "static" / "fonts"
PROVENANCE = FONT_DIR / "GolosText-PROVENANCE.md"
OUTPUT = FONT_DIR / "GolosText-Regular.ttf"
SCAN_DIRS = [LAB_ROOT / "src", LAB_ROOT / "tests"]


def field(name: str) -> str:
    text = PROVENANCE.read_text(encoding="utf-8")
    match = re.search(rf"^- {re.escape(name)}:\s*(.+)$", text, re.MULTILINE)
    if not match:
        raise SystemExit(f"prepare-golos-font: missing '{name}' in {PROVENANCE}")
    value = match.group(1).strip()
    if value.startswith("`") and value.endswith("`"):
        value = value[1:-1]
    return value


def text_coverage_strings() -> list[str]:
    pattern = re.compile(r"\\+text\{([^{}]*)\}")
    strings: list[str] = []
    seen: set[str] = set()
    for directory in SCAN_DIRS:
        if not directory.exists():
            continue
        for path in sorted(directory.rglob("*")):
            if (
                path.suffix not in {".ts", ".svelte", ".html", ".js", ".mjs"}
                or not path.is_file()
            ):
                continue
            source = path.read_text(encoding="utf-8")
            for match in pattern.finditer(source):
                value = match.group(1)
                if value not in seen:
                    seen.add(value)
                    strings.append(value)
    return strings


def download(url: str) -> bytes:
    request = urllib.request.Request(
        url, headers={"User-Agent": "dm-lab-font-prepare/1"}
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def main() -> int:
    source_url = field("Source URL")
    expected_hash = field("Source SHA-256")
    data = download(source_url)
    actual_hash = hashlib.sha256(data).hexdigest()
    if actual_hash != expected_hash:
        raise SystemExit(
            "prepare-golos-font: source SHA-256 mismatch\n"
            f"expected {expected_hash}\n"
            f"actual   {actual_hash}"
        )

    font = TTFont(io.BytesIO(data))
    if "fvar" in font:
        raise SystemExit("prepare-golos-font: expected a static font, got variable")
    cmap = font.getBestCmap() or {}
    strings = text_coverage_strings()
    if not strings:
        raise SystemExit(
            "prepare-golos-font: no \\text{...} strings found in lab sources"
        )
    missing: list[str] = []
    for value in strings:
        chars = sorted({char for char in value if ord(char) not in cmap})
        if chars:
            missing.append(f"{value!r}: {''.join(chars)}")
    if missing:
        raise SystemExit(
            "prepare-golos-font: coverage failed for " + " | ".join(missing)
        )

    OUTPUT.write_bytes(data)
    print(f"prepare-golos-font: wrote {OUTPUT}")
    print(f"prepare-golos-font: checked {len(strings)} \\text{{...}} strings")
    print(f"prepare-golos-font: sha256 {actual_hash}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
