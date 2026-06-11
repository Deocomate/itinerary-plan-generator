"""Retag accommodation table for nested accommodation_groups + group.stays loops."""

from __future__ import annotations

import argparse
import shutil
from copy import deepcopy
from pathlib import Path

from docx import Document
from docx.oxml import OxmlElement
from docx.table import Table
from docx.text.paragraph import Paragraph

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_TEMPLATE = PROJECT_ROOT / "template" / "template.docx"
DEFAULT_BACKUP = PROJECT_ROOT / "template" / "template.docx.bak"

P_FOR_TAG = "{%p for group in accommodation_groups %}"
P_ENDFOR_TAG = "{%p endfor %}"


def find_accommodation_table(document: Document) -> Table:
    for table in document.tables:
        for row in table.rows:
            for cell in row.cells:
                text = cell.text
                if (
                    "accommodations" in text
                    or "group.stays" in text
                    or "Accommodation Table" in text
                    or "group.tier_label" in text
                ):
                    return table
    raise RuntimeError("Accommodation table not found.")


def paragraph_text(element, document: Document) -> str:
    if element is None:
        return ""
    return Paragraph(element, document).text.strip()


def ensure_paragraph_before(document: Document, element, text: str) -> None:
    previous = element.getprevious()
    if paragraph_text(previous, document) == text:
        return
    paragraph_element = OxmlElement("w:p")
    element.addprevious(paragraph_element)
    Paragraph(paragraph_element, document).add_run(text)


def ensure_paragraphs_after(document: Document, element, texts: list[str]) -> None:
    cursor = element
    for text in texts:
        nxt = cursor.getnext()
        if paragraph_text(nxt, document) == text:
            cursor = nxt
            continue
        paragraph_element = OxmlElement("w:p")
        cursor.addnext(paragraph_element)
        Paragraph(paragraph_element, document).add_run(text)
        cursor = paragraph_element


def set_cell_text(cell, text: str) -> None:
    cell._tc.clear_content()
    cell.add_paragraph().add_run(text)


def set_row_text(row, values: list[str]) -> None:
    for index, value in enumerate(values):
        if index < len(row.cells):
            set_cell_text(row.cells[index], value)


def set_merged_header(row, text: str) -> None:
    set_cell_text(row.cells[0], text)


def retag_accommodation_groups(document: Document) -> None:
    table = find_accommodation_table(document)
    data_template = deepcopy(table.rows[3]._tr)

    set_merged_header(table.rows[0], "{{ group.tier_label }}")
    set_row_text(
        table.rows[1],
        ["City", "Hotel & Cruise Name", "Type of room", "Surcharge\n(Adults Only)"],
    )

    while len(table.rows) > 2:
        table._tbl.remove(table.rows[-1]._tr)

    table._tbl.append(deepcopy(data_template))
    set_row_text(table.rows[2], ["{%tr for row in group.stays %}", "", "", ""])

    table._tbl.append(deepcopy(data_template))
    set_row_text(
        table.rows[3],
        [
            "{{ row.city_label }}\n({{ row.nights }} nights)",
            "{{ row.hotel_name }}",
            "{{ row.room_type }}",
            "{{ row.surcharge }}",
        ],
    )

    table._tbl.append(deepcopy(data_template))
    set_row_text(table.rows[4], ["{%tr endfor %}", "", "", ""])

    table_element = table._element
    ensure_paragraph_before(document, table_element, P_FOR_TAG)
    ensure_paragraphs_after(document, table_element, ["", P_ENDFOR_TAG])


def save_document(document: Document, template_path: Path) -> Path:
    try:
        document.save(template_path)
        return template_path
    except PermissionError:
        fallback = template_path.with_name("template_accommodation_groups.docx")
        document.save(fallback)
        print(
            f"WARNING: Could not overwrite {template_path} (file may be open in Word).\n"
            f"Saved to: {fallback}"
        )
        return fallback


def main() -> int:
    parser = argparse.ArgumentParser(description="Retag accommodation table for accommodation_groups.")
    parser.add_argument("--template", type=Path, default=DEFAULT_TEMPLATE)
    parser.add_argument("--backup", type=Path, default=DEFAULT_BACKUP)
    args = parser.parse_args()

    template_path = args.template.resolve()
    if not template_path.exists():
        raise FileNotFoundError(f"Template not found: {template_path}")

    if not args.backup.exists():
        shutil.copy2(template_path, args.backup)
        print(f"Backup created: {args.backup}")

    document = Document(template_path)
    retag_accommodation_groups(document)
    output = save_document(document, template_path)
    print(f"Retagged: {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
