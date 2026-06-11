from __future__ import annotations

import argparse
import shutil
from copy import deepcopy
from pathlib import Path
from typing import Iterable

from docx import Document
from docx.oxml import OxmlElement
from docx.table import _Cell, _Row, Table
from docx.text.paragraph import Paragraph


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_TEMPLATE = PROJECT_ROOT / "template" / "template.docx"
DEFAULT_BACKUP = PROJECT_ROOT / "template" / "template.docx.bak"


def main() -> int:
    parser = argparse.ArgumentParser(description="Tag template.docx with docxtpl placeholders.")
    parser.add_argument("--template", type=Path, default=DEFAULT_TEMPLATE)
    parser.add_argument("--backup", type=Path, default=DEFAULT_BACKUP)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    template_path = args.template.resolve()
    backup_path = args.backup.resolve()
    if not template_path.exists():
        raise FileNotFoundError(f"Template not found: {template_path}")

    document = Document(template_path)
    tables = document.tables
    actions = [
        f"Detected {len(tables)} tables",
        "Tag cover/header table",
        "Convert itinerary brief sample rows to brief_rows loop",
        "Keep one itinerary detail table and wrap it in detail_rows loop",
        "Convert one price table to price_summary_rows loop and remove alternate price tables",
        "Convert one accommodation table to accommodation_groups nested loops",
        "Convert includes/excludes table to paragraph loops",
        "Convert Notes, Important Notes, and Cancellation sections to paragraph loops",
    ]

    if len(tables) < 18:
        raise RuntimeError(f"Expected at least 18 tables, found {len(tables)}")

    for action in actions:
        print(action)

    if args.dry_run:
        print("Dry run only; template was not modified.")
        return 0

    if not backup_path.exists():
        shutil.copy2(template_path, backup_path)
        print(f"Created backup: {backup_path}")
    else:
        print(f"Backup already exists: {backup_path}")

    tag_cover_table(tables[0])
    tag_itinerary_brief(tables[1])
    tag_itinerary_details(document, tables[2], tables[3:12])
    tag_price_summary(tables[12])
    remove_elements([tables[13], tables[14]])
    tag_accommodations(document, tables[15])
    remove_elements([tables[16]])
    tag_includes_excludes(tables[17])
    tag_list_sections(document)

    document.save(template_path)
    print(f"Tagged template saved: {template_path}")
    return 0


def tag_cover_table(table: Table) -> None:
    set_cell_paragraphs(
        table.cell(0, 0),
        ["Best of Vietnam - {{ days_nights }} Vietnam ({{ title }})"],
    )
    set_cell_paragraphs(
        table.cell(1, 0),
        [
            "Travel Dates: From {{ date_from }} to {{ date_to }}",
            "Number of pax: {{ pax_adults }} Adults & {{ pax_children }} Child ({{ pax_children_age }} years old)",
            "{%p if is_indian %}",
            "INDIAN GROUP",
            "{%p endif %}",
        ],
    )


def tag_itinerary_brief(table: Table) -> None:
    data_template = deepcopy(table.rows[1]._tr)
    remove_rows_from(table, start_index=1)
    append_row_from_xml(table, data_template, ["{%tr for row in brief_rows %}", "", ""])
    append_row_from_xml(
        table,
        data_template,
        ["Day {{ row.day }} ({{ row.date }})", "{{ row.title }}", "{{ row.meals }}"],
    )
    append_row_from_xml(table, data_template, ["{%tr endfor %}", "", ""])


def tag_itinerary_details(document: Document, detail_table: Table, tables_to_remove: Iterable[Table]) -> None:
    insert_control_paragraph_before(document, detail_table._tbl, "{%p for row in detail_rows %}")
    insert_control_paragraph_after(document, detail_table._tbl, "{%p endfor %}")
    remove_elements(tables_to_remove)

    set_cell_paragraphs(detail_table.cell(0, 0), ["{{ row.day_title }} ({{ row.meals }})"])
    set_cell_paragraphs(
        detail_table.cell(1, 0),
        [
            "Accommodation: {{ row.accommodation }}",
            "Meals: {{ row.meals_full }}",
            "Private car {{ row.transport }} - {{ row.guide }}",
            "{{p row.content_doc }}",
            "{{ row.overnight }}",
        ],
    )


def tag_price_summary(table: Table) -> None:
    data_template = deepcopy(table.rows[1]._tr)
    set_row_text(table.rows[0], ["Options", "Group of {{ total_pax }} Pax", "Surcharge"])
    remove_rows_from(table, start_index=1)
    append_row_from_xml(table, data_template, ["{%tr for row in price_summary_rows %}", "", ""])
    append_row_from_xml(table, data_template, ["{{ row.option }}", "{{ row.adult_price }}", "{{ row.surcharge }}"])
    append_row_from_xml(table, data_template, ["{%tr endfor %}", "", ""])


def tag_accommodations(document: Document, table: Table) -> None:
    data_template = deepcopy(table.rows[2]._tr)
    set_row_text(table.rows[0], ["{{ group.tier_label }}", "", "", ""])
    remove_rows_from(table, start_index=2)
    append_row_from_xml(table, data_template, ["{%tr for row in group.stays %}", "", "", ""])
    append_row_from_xml(
        table,
        data_template,
        [
            "{{ row.city_label }}\n({{ row.nights }} nights)",
            "{{ row.hotel_name }}",
            "{{ row.room_type }}",
            "{{ row.surcharge }}",
        ],
    )
    append_row_from_xml(table, data_template, ["{%tr endfor %}", "", "", ""])
    insert_control_paragraph_before(document, table._element, "{%p for group in accommodation_groups %}")
    insert_control_paragraph_after(document, table._element, "")
    insert_control_paragraph_after(document, table._element.getnext(), "{%p endfor %}")


def tag_includes_excludes(table: Table) -> None:
    set_cell_paragraphs(
        table.cell(0, 0),
        [
            "TOUR INCLUDES:",
            "{%p for item in includes %}",
            "✓ {{ item }}",
            "{%p endfor %}",
        ],
    )
    set_cell_paragraphs(
        table.cell(0, 1),
        [
            "TOUR EXCLUDES:",
            "{%p for item in excludes %}",
            "✓ {{ item }}",
            "{%p endfor %}",
        ],
    )


def tag_list_sections(document: Document) -> None:
    replace_section_between(
        document,
        "Notes:",
        "IMPORTANT NOTES:",
        ["{%p for item in notes %}", "• {{ item }}", "{%p endfor %}"],
    )
    replace_section_between(
        document,
        "IMPORTANT NOTES:",
        "CANCELLATION TERM:",
        ["{%p for item in important_notes %}", "✓ {{ item }}", "{%p endfor %}"],
    )
    replace_section_after(
        document,
        "CANCELLATION TERM:",
        [
            "{%p for item in cancellation_terms %}",
            "{%p if item.kind == 'heading' %}",
            "{{ item.text }}",
            "{%p endif %}",
            "{%p if item.kind == 'bullet' %}",
            "    {{ item.text }}",
            "{%p endif %}",
            "{%p if item.kind == 'paragraph' %}",
            "{{ item.text }}",
            "{%p endif %}",
            "{%p endfor %}",
        ],
    )


def replace_section_between(document: Document, start_text: str, end_text: str, replacement: list[str]) -> None:
    paragraphs = document.paragraphs
    start = find_paragraph_index(paragraphs, start_text)
    end = find_paragraph_index(paragraphs, end_text)
    if start is None or end is None or end <= start:
        raise RuntimeError(f"Could not locate section: {start_text} -> {end_text}")

    for paragraph in reversed(paragraphs[start + 1 : end]):
        remove_paragraph(paragraph)
    insert_paragraphs_after(document, paragraphs[start]._p, replacement)


def replace_section_after(document: Document, start_text: str, replacement: list[str]) -> None:
    paragraphs = document.paragraphs
    start = find_paragraph_index(paragraphs, start_text)
    if start is None:
        raise RuntimeError(f"Could not locate section: {start_text}")

    for paragraph in reversed(paragraphs[start + 1 :]):
        remove_paragraph(paragraph)
    insert_paragraphs_after(document, paragraphs[start]._p, replacement)


def find_paragraph_index(paragraphs: list[Paragraph], text: str) -> int | None:
    needle = text.strip().lower()
    for index, paragraph in enumerate(paragraphs):
        if paragraph.text.strip().lower() == needle:
            return index
    return None


def set_row_text(row: _Row, values: list[str]) -> None:
    for index, value in enumerate(values):
        set_cell_paragraphs(row.cells[index], [value])


def append_row_from_xml(table: Table, row_xml, values: list[str]) -> _Row:
    table._tbl.append(deepcopy(row_xml))
    row = table.rows[-1]
    set_row_text(row, values)
    return row


def remove_rows_from(table: Table, start_index: int) -> None:
    for index in range(len(table.rows) - 1, start_index - 1, -1):
        table._tbl.remove(table.rows[index]._tr)


def set_cell_paragraphs(cell: _Cell, texts: list[str]) -> None:
    cell._tc.clear_content()
    for text in texts:
        paragraph = cell.add_paragraph()
        paragraph.add_run(text)


def insert_control_paragraph_before(document: Document, element, text: str) -> Paragraph:
    paragraph_element = OxmlElement("w:p")
    element.addprevious(paragraph_element)
    paragraph = Paragraph(paragraph_element, document)
    paragraph.add_run(text)
    return paragraph


def insert_control_paragraph_after(document: Document, element, text: str) -> Paragraph:
    paragraph_element = OxmlElement("w:p")
    element.addnext(paragraph_element)
    paragraph = Paragraph(paragraph_element, document)
    paragraph.add_run(text)
    return paragraph


def insert_paragraphs_after(document: Document, element, texts: list[str]) -> None:
    cursor = element
    for text in texts:
        paragraph_element = OxmlElement("w:p")
        cursor.addnext(paragraph_element)
        paragraph = Paragraph(paragraph_element, document)
        paragraph.add_run(text)
        cursor = paragraph_element


def remove_elements(elements: Iterable[Table]) -> None:
    for item in elements:
        element = item._element
        parent = element.getparent()
        if parent is not None:
            parent.remove(element)


def remove_paragraph(paragraph: Paragraph) -> None:
    element = paragraph._element
    parent = element.getparent()
    if parent is not None:
        parent.remove(element)


if __name__ == "__main__":
    raise SystemExit(main())
