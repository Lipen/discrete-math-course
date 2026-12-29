#!/usr/bin/env python3
"""Instance the pinned upstream Golos Text variable font as static Regular.

This is a maintenance script and is intentionally not part of predev or prebuild.
Run it manually when updating the vendored text font.
"""

from __future__ import annotations

import hashlib
import io
import re
import sys
import urllib.request
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

LAB_ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = LAB_ROOT / "src" / "static" / "fonts"
PROVENANCE = FONT_DIR / "GolosText-PROVENANCE.md"
OUTPUT = FONT_DIR / "GolosText-Regular.ttf"
WEIGHT = 400
SCAN_DIRS = [LAB_ROOT / "src", LAB_ROOT / "tests"]


def field(name: str, required: bool = True) -> str | None:
    text = PROVENANCE.read_text(encoding="utf-8")
    match = re.search(rf"^- {re.escape(name)}:\s*(.+)$", text, re.MULTILINE)
    if not match:
        if required:
            raise SystemExit(f"prepare-golos-font: missing '{name}' in {PROVENANCE}")
        return None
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
    expected_source_hash = field("Source SHA-256")
    data = download(source_url)
    actual_source_hash = hashlib.sha256(data).hexdigest()
    if actual_source_hash != expected_source_hash:
        raise SystemExit(
            "prepare-golos-font: source SHA-256 mismatch\n"
            f"expected {expected_source_hash}\n"
            f"actual   {actual_source_hash}"
        )

    font = TTFont(io.BytesIO(data), recalcTimestamp=False)
    if "fvar" not in font:
        raise SystemExit("prepare-golos-font: upstream font is not variable")
    axes = {axis.axisTag: axis for axis in font["fvar"].axes}
    weight_axis = axes.get("wght")
    if weight_axis is None or not (
        weight_axis.minValue <= WEIGHT <= weight_axis.maxValue
    ):
        raise SystemExit(f"prepare-golos-font: wght axis does not support {WEIGHT}")
    instantiateVariableFont(font, {"wght": WEIGHT}, inplace=True)
    buffer = io.BytesIO()
    font.save(buffer)
    output_bytes = buffer.getvalue()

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

    OUTPUT.write_bytes(output_bytes)
    output_hash = hashlib.sha256(output_bytes).hexdigest()
    expected_output_hash = field("Output SHA-256", required=False)
    if expected_output_hash and expected_output_hash != output_hash:
        raise SystemExit(
            "prepare-golos-font: output SHA-256 mismatch\n"
            f"expected {expected_output_hash}\n"
            f"actual   {output_hash}"
        )
    print(f"prepare-golos-font: wrote {OUTPUT}")
    print(f"prepare-golos-font: checked {len(strings)} \\text{{...}} strings")
    print(f"prepare-golos-font: output SHA-256 {output_hash}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
