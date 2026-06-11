"""One-off script to update only the CANCELLATION TERM section in template.docx."""

from __future__ import annotations

from pathlib import Path

from docx import Document

from tag_docxtpl_template import replace_section_after


PROJECT_ROOT = Path(__file__).resolve().parents[1]
TEMPLATE_PATH = PROJECT_ROOT / "template" / "template.docx"


def main() -> int:
    document = Document(TEMPLATE_PATH)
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
    document.save(TEMPLATE_PATH)
    print(f"Updated cancellation section: {TEMPLATE_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
