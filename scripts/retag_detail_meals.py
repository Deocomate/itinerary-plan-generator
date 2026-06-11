"""Update ITINERARY DETAILS: header keeps row.meals, Meals line uses row.meals_full."""

from __future__ import annotations

import io
import re
import zipfile
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
TEMPLATE_PATH = PROJECT_ROOT / "template" / "template.docx"
MEALS_LINE_PATTERN = re.compile(
    r"(Meals: </w:t></w:r>.*?<w:t>){{ row\.meals }}(</w:t>)",
    re.DOTALL,
)


def patch_template_xml(xml: str) -> tuple[str, int]:
    return MEALS_LINE_PATTERN.subn(r"\1{{ row.meals_full }}\2", xml, count=1)


def main() -> int:
    if not TEMPLATE_PATH.exists():
        raise FileNotFoundError(f"Template not found: {TEMPLATE_PATH}")

    buffer = io.BytesIO()
    changed = 0

    with zipfile.ZipFile(TEMPLATE_PATH, "r") as archive_in:
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive_out:
            for item in archive_in.infolist():
                data = archive_in.read(item.filename)
                if item.filename == "word/document.xml":
                    text = data.decode("utf-8")
                    text, changed = patch_template_xml(text)
                    data = text.encode("utf-8")
                archive_out.writestr(item, data)

    if changed == 0:
        print(f"No changes needed: {TEMPLATE_PATH}")
        return 0

    try:
        TEMPLATE_PATH.write_bytes(buffer.getvalue())
        print(f"Updated Meals line tag in {TEMPLATE_PATH}")
    except OSError as exc:
        fallback = TEMPLATE_PATH.with_name("template_meals_patched.docx")
        fallback.write_bytes(buffer.getvalue())
        raise OSError(
            f"Could not overwrite {TEMPLATE_PATH} ({exc}). "
            f"Close Word and replace it with {fallback}."
        ) from exc

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
