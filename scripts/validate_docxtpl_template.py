from __future__ import annotations

import argparse
import json
import sys
import zipfile
from pathlib import Path
from typing import Any
from xml.etree import ElementTree as ET

from docxtpl import DocxTemplate


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_TEMPLATE = PROJECT_ROOT / "template" / "template.docx"


SAMPLE_CONTEXT: dict[str, Any] = {
    "title": "Best of Vietnam",
    "days_nights": "5D4N",
    "date_from": "Mon, 12th October 2026",
    "date_to": "Fri, 16th October 2026",
    "pax_adults": 2,
    "pax_children": 1,
    "pax_children_age": "5",
    "total_pax": 3,
    "is_indian": True,
    "brief_rows": [
        {"day": 1, "date": "Mon, 12th October 2026", "title": "Hanoi Arrival", "meals": "-/-/-"}
    ],
    "detail_rows": [
        {
            "day_title": "Day 1: Hanoi Arrival",
            "accommodation": "Hotel in Hanoi",
            "meals": "-/-/-",
            "transport": "Private car 16s",
            "guide": "English-speaking guide",
            "overnight": "Overnight in Hanoi.",
            "content_doc": "",
        }
    ],
    "accommodations": [
        {
            "city": "HN",
            "city_label": "Hanoi",
            "hotel_name": "Pan Pacific",
            "room_type": "2 x Deluxe",
            "nights": 2,
            "surcharge": "Early check-in = $50 USD total",
        }
    ],
    "price_summary_rows": [
        {
            "option": "4* Hanoi - Pan Pacific",
            "pax_label": "3 pax",
            "adult_price": "$120 USD/pax",
            "child_sharebed_price": "",
            "child_extrabed_price": "",
            "surcharge": "Early check-in = $50 USD total",
        }
    ],
    "includes": ["Private air-conditioned vehicles"],
    "excludes": ["International flights"],
    "notes": ["The rooms have not been blocked yet."],
    "important_notes": ["Prices are subject to change without prior notice."],
    "cancellation_terms": ["More than 15 days before departure: 10% of total tour cost"],
}


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate the docxtpl Word template.")
    parser.add_argument("--template", type=Path, default=DEFAULT_TEMPLATE)
    parser.add_argument("--context", type=Path, help="Optional JSON context file.")
    args = parser.parse_args()

    template_path = args.template.resolve()
    if not template_path.exists():
        print(f"ERROR: template not found: {template_path}", file=sys.stderr)
        return 1

    context = load_context(args.context)
    errors: list[str] = []

    try:
        doc = DocxTemplate(template_path)
        declared_vars = doc.get_undeclared_template_variables()
        missing_context = sorted(declared_vars - set(context.keys()))
        if missing_context:
            errors.append(f"Missing sample context values: {missing_context}")

        missing_required_nested = find_missing_nested_fields(context)
        if missing_required_nested:
            errors.append(f"Missing required nested sample fields: {missing_required_nested}")
    except Exception as exc:
        errors.append(f"Failed to parse docxtpl tags: {exc}")

    leftovers = find_legacy_placeholders(template_path)
    if leftovers:
        errors.append(f"Legacy placeholders remain: {leftovers}")

    if errors:
        for error in errors:
            print(f"ERROR: {error}", file=sys.stderr)
        return 1

    print(f"OK: {template_path}")
    return 0


def load_context(context_path: Path | None) -> dict[str, Any]:
    if not context_path:
        return SAMPLE_CONTEXT
    with context_path.open("r", encoding="utf-8") as file:
        data = json.load(file)
    if not isinstance(data, dict):
        raise ValueError("JSON context must be an object")
    return data


def find_missing_nested_fields(context: dict[str, Any]) -> list[str]:
    required = {
        "brief_rows": {"day", "date", "title", "meals"},
        "detail_rows": {
            "day_title",
            "accommodation",
            "meals",
            "transport",
            "guide",
            "overnight",
            "content_doc",
        },
        "accommodations": {"city", "city_label", "hotel_name", "room_type", "nights", "surcharge"},
        "price_summary_rows": {
            "option",
            "pax_label",
            "adult_price",
            "child_sharebed_price",
            "child_extrabed_price",
            "surcharge",
        },
    }
    missing: list[str] = []

    for list_key, fields in required.items():
        rows = context.get(list_key)
        if not isinstance(rows, list) or not rows:
            missing.append(list_key)
            continue
        first = rows[0]
        if not isinstance(first, dict):
            missing.append(f"{list_key}[0]")
            continue
        for field in sorted(fields - set(first.keys())):
            missing.append(f"{list_key}[0].{field}")

    return missing


def find_legacy_placeholders(template_path: Path) -> dict[str, int]:
    leftovers: dict[str, int] = {}

    with zipfile.ZipFile(template_path, "r") as archive:
        for info in archive.infolist():
            if not info.filename.endswith(".xml"):
                continue
            try:
                root = ET.fromstring(archive.read(info.filename))
            except ET.ParseError:
                continue

            count = 0
            for element in root.iter():
                text = element.text or ""
                count += text.count("\u2026")
                count += text.count("{variable}")

            if count:
                leftovers[info.filename] = count

    return leftovers


if __name__ == "__main__":
    raise SystemExit(main())
