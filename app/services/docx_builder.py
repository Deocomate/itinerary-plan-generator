from __future__ import annotations

from copy import deepcopy
from io import BytesIO
from pathlib import Path
from typing import Any, Iterable
from xml.etree import ElementTree as ET
import zipfile

from bs4 import BeautifulSoup, NavigableString, Tag
from docxtpl import DocxTemplate


TEMPLATE_PATH = Path(__file__).resolve().parents[2] / "template" / "template.docx"


class DocxRenderError(RuntimeError):
    pass


def build_docx(context_data: dict[str, Any]) -> BytesIO:
    if not TEMPLATE_PATH.exists():
        raise FileNotFoundError(f"Template not found: {TEMPLATE_PATH}")
    if TEMPLATE_PATH.suffix.lower() != ".docx":
        raise ValueError(f"Template must be a .docx file: {TEMPLATE_PATH}")

    doc = DocxTemplate(TEMPLATE_PATH)
    context = _build_render_context(doc, context_data)

    declared_vars = doc.get_undeclared_template_variables()
    legacy_placeholders = _find_legacy_placeholders(TEMPLATE_PATH)
    if not declared_vars and legacy_placeholders:
        raise DocxRenderError(
            "Template has not been tagged with docxtpl variables yet. "
            f"Legacy placeholders remain: {legacy_placeholders}. "
            "Open template/template.docx in Word and replace placeholders with "
            "{{ ... }}, {%p ... %}, {%tr ... %}, and {{p row.content_doc }} tags."
        )

    missing = doc.get_undeclared_template_variables(context=context)
    if missing:
        raise DocxRenderError(f"Missing template variables: {sorted(missing)}")

    try:
        doc.render(context, autoescape=True)
        output = BytesIO()
        doc.save(output)
        output.seek(0)
        return output
    except Exception as exc:
        raise DocxRenderError(f"Failed to render template {TEMPLATE_PATH}: {exc}") from exc


def _build_render_context(
    doc: DocxTemplate,
    context_data: dict[str, Any],
) -> dict[str, Any]:
    context = deepcopy(context_data)
    detail_rows = []

    for row in context.get("detail_rows") or []:
        detail = dict(row)
        content_html = detail.pop("content_html", "")
        detail["content_doc"] = _html_to_subdoc(doc, content_html)
        detail_rows.append(detail)

    context["detail_rows"] = detail_rows
    return context


def _find_legacy_placeholders(template_path: Path) -> dict[str, int]:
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


def _html_to_subdoc(doc: DocxTemplate, html: str):
    subdoc = doc.new_subdoc()
    soup = BeautifulSoup(html or "", "html.parser")
    blocks = _top_level_blocks(soup)

    if not blocks:
        subdoc.add_paragraph("")
        return subdoc

    for block in blocks:
        if isinstance(block, NavigableString):
            text = str(block).strip()
            if text:
                subdoc.add_paragraph(text)
            continue

        if not isinstance(block, Tag):
            continue

        _render_block(subdoc, block)

    return subdoc


def _top_level_blocks(soup: BeautifulSoup) -> list[Tag | NavigableString]:
    body = soup.body if soup.body else soup
    return [child for child in body.children if _has_renderable_content(child)]


def _has_renderable_content(node: Tag | NavigableString) -> bool:
    if isinstance(node, NavigableString):
        return bool(str(node).strip())
    if not isinstance(node, Tag):
        return False
    if node.name == "br":
        return True
    return bool(node.get_text(strip=True)) or any(
        isinstance(child, Tag) and child.name in {"br", "ul", "ol"}
        for child in node.children
    )


def _render_block(subdoc, node: Tag) -> None:
    name = (node.name or "").lower()

    if name in {"ul", "ol"}:
        _render_list(subdoc, node)
        return

    if name == "br":
        subdoc.add_paragraph("")
        return

    paragraph = subdoc.add_paragraph()
    _add_inline_children(paragraph, node.children, {})


def _render_list(subdoc, list_node: Tag) -> None:
    ordered = (list_node.name or "").lower() == "ol"
    style_name = "List Number" if ordered else "List Bullet"

    for item in list_node.find_all("li", recursive=False):
        paragraph = _add_paragraph_with_style(subdoc, style_name)
        inline_children = [
            child
            for child in item.children
            if not (isinstance(child, Tag) and (child.name or "").lower() in {"ul", "ol"})
        ]
        _add_inline_children(paragraph, inline_children, {})

        for child in item.children:
            if isinstance(child, Tag) and (child.name or "").lower() in {"ul", "ol"}:
                _render_list(subdoc, child)


def _add_paragraph_with_style(subdoc, style_name: str):
    try:
        return subdoc.add_paragraph(style=style_name)
    except KeyError:
        return subdoc.add_paragraph()


def _add_inline_children(paragraph, children: Iterable[Any], marks: dict[str, bool]) -> None:
    for child in children:
        _add_inline_node(paragraph, child, marks)


def _add_inline_node(paragraph, node: Any, marks: dict[str, bool]) -> None:
    if isinstance(node, NavigableString):
        text = str(node)
        if text:
            run = paragraph.add_run(text)
            run.bold = marks.get("bold") or None
            run.italic = marks.get("italic") or None
            run.font.strike = marks.get("strike") or None
        return

    if not isinstance(node, Tag):
        return

    name = (node.name or "").lower()
    if name == "br":
        paragraph.add_run().add_break()
        return

    next_marks = dict(marks)
    if name in {"b", "strong"}:
        next_marks["bold"] = True
    elif name in {"i", "em"}:
        next_marks["italic"] = True
    elif name in {"s", "strike", "del"}:
        next_marks["strike"] = True

    _add_inline_children(paragraph, node.children, next_marks)
