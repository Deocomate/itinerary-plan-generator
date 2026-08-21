"""Normalize template fonts to Monterrast."""

from __future__ import annotations

import io
import zipfile
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
TEMPLATE_PATH = PROJECT_ROOT / "template" / "template.docx"
TARGET_FONT = "Monterrast"

FONT_REPLACEMENTS = {
    "Montserrat": TARGET_FONT,
    "Times New Roman": TARGET_FONT,
    "Times": TARGET_FONT,
    "Calibri": TARGET_FONT,
    "Arial": TARGET_FONT,
}

XML_PARTS = (
    "word/document.xml",
    "word/styles.xml",
    "word/fontTable.xml",
    "word/header1.xml",
    "word/header2.xml",
    "word/header3.xml",
    "word/footer1.xml",
    "word/footer2.xml",
    "word/footer3.xml",
    "word/footnotes.xml",
    "word/endnotes.xml",
)


def patch_xml(text: str) -> tuple[str, int]:
    changed = 0
    for old, new in FONT_REPLACEMENTS.items():
        count = text.count(old)
        if count:
            text = text.replace(old, new)
            changed += count
    return text, changed


def main() -> int:
    if not TEMPLATE_PATH.exists():
        raise FileNotFoundError(f"Template not found: {TEMPLATE_PATH}")

    buffer = io.BytesIO()
    total_changes = 0

    with zipfile.ZipFile(TEMPLATE_PATH, "r") as archive_in:
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive_out:
            for item in archive_in.infolist():
                data = archive_in.read(item.filename)
                if item.filename in XML_PARTS:
                    text = data.decode("utf-8")
                    text, changed = patch_xml(text)
                    if changed:
                        total_changes += changed
                        data = text.encode("utf-8")
                archive_out.writestr(item, data)

    if total_changes == 0:
        print(f"No font changes needed: {TEMPLATE_PATH}")
        return 0

    try:
        TEMPLATE_PATH.write_bytes(buffer.getvalue())
        print(f"Updated {total_changes} font reference(s) to {TARGET_FONT} in {TEMPLATE_PATH}")
    except OSError as exc:
        fallback = TEMPLATE_PATH.with_name("template_monterrast.docx")
        fallback.write_bytes(buffer.getvalue())
        raise OSError(
            f"Could not overwrite {TEMPLATE_PATH} ({exc}). "
            f"Close Word and replace it with {fallback}."
        ) from exc

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
