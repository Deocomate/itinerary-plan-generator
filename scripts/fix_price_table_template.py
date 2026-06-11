"""Fix price summary table: replace hardcoded '- USD/pax' with {{ row.adult_price }}."""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path

from docx import Document

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_TEMPLATE = PROJECT_ROOT / "template" / "template.docx"
ADULT_PRICE_TAG = "{{ row.adult_price }}"


def find_price_table(document: Document):
    for table in document.tables:
        if not table.rows:
            continue
        header = " ".join(cell.text for cell in table.rows[0].cells).lower()
        if "options" in header and "surcharge" in header:
            return table
    raise RuntimeError("Price summary table not found (expected Options / Surcharge header).")


def fix_price_table(template_path: Path) -> bool:
    document = Document(template_path)
    table = find_price_table(document)
    changed = False

    for row in table.rows:
        for cell in row.cells:
            text = cell.text.strip()
            if text in {"- USD/pax", "- USD/Pax", "- usd/pax"}:
                cell.text = ADULT_PRICE_TAG
                changed = True
            elif "{%tr for row in price_summary_rows %}" in text:
                continue
            elif "{{ row.option }}" in text:
                for c in row.cells:
                    if c.text.strip() in {"- USD/pax", "- USD/Pax", "- usd/pax"}:
                        c.text = ADULT_PRICE_TAG
                        changed = True

    if not changed:
        for row in table.rows:
            if any("{{ row.option }}" in c.text for c in row.cells):
                if len(row.cells) > 1 and ADULT_PRICE_TAG not in row.cells[1].text:
                    row.cells[1].text = ADULT_PRICE_TAG
                    changed = True
                break

    if not changed:
        return False

    try:
        document.save(template_path)
    except PermissionError:
        fallback = template_path.with_name("template_patched.docx")
        document.save(fallback)
        print(
            f"WARNING: Could not overwrite {template_path} (file may be open in Word).\n"
            f"Patched copy saved to: {fallback}\n"
            "Close Word, then replace template.docx with template_patched.docx."
        )
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description="Fix price table adult_price placeholder.")
    parser.add_argument("--template", type=Path, default=DEFAULT_TEMPLATE)
    args = parser.parse_args()

    template_path = args.template.resolve()
    if not template_path.exists():
        raise FileNotFoundError(f"Template not found: {template_path}")

    backup = template_path.with_suffix(".docx.bak")
    if not backup.exists():
        shutil.copy2(template_path, backup)
        print(f"Backup created: {backup}")

    if fix_price_table(template_path):
        print(f"Updated: {template_path}")
    else:
        print("No changes needed (adult_price tag already present).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
