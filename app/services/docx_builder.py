from __future__ import annotations

import re
from copy import deepcopy
from io import BytesIO
from pathlib import Path
from typing import Any, Iterable
from xml.etree import ElementTree as ET
import zipfile

from bs4 import BeautifulSoup, NavigableString, Tag
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor
from docxtpl import DocxTemplate

from app.paths import resource_path

TEMPLATE_PATH = resource_path("template", "template.docx")
DEFAULT_RENDER_FONT = "Monterrast"
_LEGACY_TEMPLATE_FONTS = frozenset(
    {
        "Times New Roman",
        "Times",
        "Calibri",
        "Arial",
    }
)

_HEX_COLOR_RE = re.compile(r"#([0-9a-fA-F]{3,8})")
_RGB_COLOR_RE = re.compile(
    r"rgb\s*\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)",
)
_MEAL_LABELS = {"B": "Breakfast", "L": "Lunch", "D": "Dinner", "BR": "Brunch"}
_VALID_MEAL_TOKENS = frozenset({"B", "L", "D", "BR", "-"})

_HIGHLIGHT_COLOR_MAP = {
    "#ffff00": WD_COLOR_INDEX.YELLOW,
    "#fef08a": WD_COLOR_INDEX.YELLOW,
    "#fde047": WD_COLOR_INDEX.YELLOW,
    "#facc15": WD_COLOR_INDEX.YELLOW,
    "#00ff00": WD_COLOR_INDEX.BRIGHT_GREEN,
    "#00ffff": WD_COLOR_INDEX.TURQUOISE,
    "#ff00ff": WD_COLOR_INDEX.PINK,
    "#0000ff": WD_COLOR_INDEX.BLUE,
    "#ff0000": WD_COLOR_INDEX.RED,
    "#000080": WD_COLOR_INDEX.DARK_BLUE,
    "#008080": WD_COLOR_INDEX.TEAL,
    "#800080": WD_COLOR_INDEX.VIOLET,
    "#808000": WD_COLOR_INDEX.DARK_YELLOW,
    "#c0c0c0": WD_COLOR_INDEX.GRAY_25,
    "#808080": WD_COLOR_INDEX.GRAY_50,
}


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
        return _normalize_docx_fonts(output)
    except Exception as exc:
        raise DocxRenderError(f"Failed to render template {TEMPLATE_PATH}: {exc}") from exc


def _normalize_docx_fonts(output: BytesIO, target_font: str = DEFAULT_RENDER_FONT) -> BytesIO:
    output.seek(0)
    buffer = BytesIO()
    with zipfile.ZipFile(output, "r") as archive_in:
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive_out:
            for item in archive_in.infolist():
                data = archive_in.read(item.filename)
                if item.filename.endswith(".xml") and (item.filename.startswith("word/") or "fontTable" in item.filename):
                    text = data.decode("utf-8")
                    changed = False
                    for old_font in ("Montserrat", "Times New Roman", "Times", "Calibri", "Arial"):
                        if old_font != target_font and old_font in text:
                            text = text.replace(old_font, target_font)
                            changed = True
                    if changed:
                        data = text.encode("utf-8")
                archive_out.writestr(item, data)
    buffer.seek(0)
    return buffer


def _build_render_context(
    doc: DocxTemplate,
    context_data: dict[str, Any],
) -> dict[str, Any]:
    context = deepcopy(context_data)
    detail_rows = []
    default_font = _get_template_default_font(doc)

    if not context.get("pax_children_status"):
        context["pax_children_status"] = _build_pax_children_status(
            context.get("pax_children", 0),
            context.get("pax_children_age", ""),
        )

    for row in context.get("detail_rows") or []:
        detail = dict(row)
        content_html = detail.pop("content_html", "")
        detail["content_doc"] = _html_to_subdoc(doc, content_html, default_font)
        detail["meals_full"] = _expand_meals_full(detail.get("meals", ""))

        day_title = str(detail.get("day_title", "")).lower()
        overnight = str(detail.get("overnight", "")).strip()
        accom = str(detail.get("accommodation", "")).strip()

        if "depart" in day_title and "arrival" not in day_title:
            detail["overnight"] = ""
        elif "overnight in departure" in overnight.lower():
            detail["overnight"] = ""

        if "hotel in departure" in accom.lower() or accom.lower() == "departure":
            detail["accommodation"] = ""

        detail_rows.append(detail)

    context["detail_rows"] = detail_rows
    return context


def _build_pax_children_status(children: Any, ages_str: Any) -> str:
    try:
        count = int(children or 0)
    except (ValueError, TypeError):
        count = 0

    if count <= 0:
        return ""

    raw_ages = str(ages_str or "").strip()
    age_suffix = f" ({raw_ages} years old)" if raw_ages else ""
    if count == 1:
        return f"& 1 Child{age_suffix}"
    return f"& {count} Children{age_suffix}"


def _expand_meals_full(meals: str) -> str:
    raw = (meals or "").strip()
    if not raw:
        return ""

    parts = [p.strip() for p in raw.upper().split("/")]
    if not 1 <= len(parts) <= 4:
        return raw

    labels: list[str] = []
    for part in parts:
        if not part or part not in _VALID_MEAL_TOKENS:
            return raw
        if part != "-":
            labels.append(_MEAL_LABELS[part])

    return ", ".join(labels)


def _get_template_default_font(doc: DocxTemplate) -> str:
    try:
        normal = doc.docx.styles["Normal"]
        font_name = (normal.font.name or "").strip()
        if font_name and font_name not in _LEGACY_TEMPLATE_FONTS:
            return font_name
    except (AttributeError, KeyError):
        pass
    return DEFAULT_RENDER_FONT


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


def _apply_content_paragraph_style(paragraph) -> None:
    fmt = paragraph.paragraph_format
    fmt.alignment = WD_ALIGN_PARAGRAPH.LEFT
    fmt.space_before = Pt(0)
    fmt.space_after = Pt(0)
    fmt.line_spacing = 1.15


def _add_content_paragraph(subdoc, style_name: str | None = None):
    if style_name:
        paragraph = _add_paragraph_with_style(subdoc, style_name)
    else:
        paragraph = subdoc.add_paragraph()
    _apply_content_paragraph_style(paragraph)
    return paragraph


def _html_to_subdoc(doc: DocxTemplate, html: str, default_font: str | None = None):
    default_font = default_font or DEFAULT_RENDER_FONT
    subdoc = doc.new_subdoc()
    soup = BeautifulSoup(html or "", "html.parser")
    blocks = _top_level_blocks(soup)

    if not blocks:
        return subdoc

    for block in blocks:
        if isinstance(block, NavigableString):
            _render_plain_text_block(subdoc, str(block), default_font)
            continue

        if not isinstance(block, Tag):
            continue

        _render_block(subdoc, block, default_font)

    return subdoc


def _top_level_blocks(soup: BeautifulSoup) -> list[Tag | NavigableString]:
    body = soup.body if soup.body else soup
    return [child for child in body.children if _has_renderable_content(child)]


def _has_renderable_content(node: Tag | NavigableString) -> bool:
    if isinstance(node, NavigableString):
        return bool(str(node).strip()) or "\n" in str(node)
    if not isinstance(node, Tag):
        return False
    name = (node.name or "").lower()
    if name in {"br", "p", "div"}:
        return True
    if name in {"ul", "ol"}:
        return True
    return bool(node.get_text(strip=True)) or any(
        isinstance(child, Tag) and (child.name or "").lower() in {"br", "ul", "ol"}
        for child in node.children
    )


def _render_plain_text_block(subdoc, text: str, default_font: str | None) -> None:
    stripped = text.strip()
    if not stripped:
        return

    paragraph = _add_content_paragraph(subdoc)
    if "\n" in text:
        parts = [part.strip() for part in text.split("\n") if part.strip()]
        for index, part in enumerate(parts):
            if index > 0:
                paragraph.add_run().add_break()
            run = paragraph.add_run(part)
            _apply_default_font(run, default_font)
        return

    run = paragraph.add_run(stripped)
    _apply_default_font(run, default_font)


def _render_block(subdoc, node: Tag, default_font: str | None) -> None:
    name = (node.name or "").lower()

    if name in {"ul", "ol"}:
        _render_list(subdoc, node, default_font)
        return

    if name == "br":
        return

    if name in {"p", "div"}:
        if _is_empty_block(node):
            return

        if _block_is_only_break(node):
            return

        paragraph = _add_content_paragraph(subdoc)
        _add_inline_children(paragraph, node.children, {}, default_font)
        return

    paragraph = _add_content_paragraph(subdoc)
    _add_inline_children(paragraph, node.children, {}, default_font)


def _is_empty_block(node: Tag) -> bool:
    if not list(node.children):
        return True
    return not node.get_text(strip=True) and not any(
        isinstance(child, Tag) and (child.name or "").lower() == "br"
        for child in node.children
    )


def _block_is_only_break(node: Tag) -> bool:
    children = [child for child in node.children if _node_has_content(child)]
    if len(children) != 1:
        return False
    child = children[0]
    return isinstance(child, Tag) and (child.name or "").lower() == "br"


def _node_has_content(node: Any) -> bool:
    if isinstance(node, NavigableString):
        return bool(str(node).strip())
    if isinstance(node, Tag):
        return (node.name or "").lower() == "br" or bool(node.get_text(strip=True))
    return False


def _render_list(subdoc, list_node: Tag, default_font: str | None) -> None:
    ordered = (list_node.name or "").lower() == "ol"
    style_name = "List Number" if ordered else "List Bullet"

    for item in list_node.find_all("li", recursive=False):
        paragraph = _add_content_paragraph(subdoc, style_name)
        inline_children = [
            child
            for child in item.children
            if not (isinstance(child, Tag) and (child.name or "").lower() in {"ul", "ol"})
        ]
        _add_inline_children(paragraph, inline_children, {}, default_font)

        for child in item.children:
            if isinstance(child, Tag) and (child.name or "").lower() in {"ul", "ol"}:
                _render_list(subdoc, child, default_font)


def _add_paragraph_with_style(subdoc, style_name: str):
    try:
        return subdoc.add_paragraph(style=style_name)
    except KeyError:
        return subdoc.add_paragraph()


def _add_inline_children(
    paragraph,
    children: Iterable[Any],
    marks: dict[str, Any],
    default_font: str | None,
) -> None:
    for child in children:
        _add_inline_node(paragraph, child, marks, default_font)


def _add_inline_node(
    paragraph,
    node: Any,
    marks: dict[str, Any],
    default_font: str | None,
) -> None:
    if isinstance(node, NavigableString):
        text = str(node)
        if not text:
            return
        if "\n" in text:
            parts = text.split("\n")
            for index, part in enumerate(parts):
                if index > 0:
                    paragraph.add_run().add_break()
                if part:
                    run = paragraph.add_run(part)
                    _apply_marks(run, marks, default_font)
            return

        run = paragraph.add_run(text)
        _apply_marks(run, marks, default_font)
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
    elif name == "span":
        style = node.get("style", "")
        color = _parse_text_color(style)
        if color is not None:
            next_marks["color"] = color
        highlight = _parse_background_highlight(style)
        if highlight is not None:
            next_marks["highlight"] = highlight
    elif name == "mark":
        highlight = _parse_background_highlight(node.get("style", ""))
        if highlight is None:
            highlight = _parse_highlight_from_data_color(node.get("data-color", ""))
        if highlight is None:
            highlight = WD_COLOR_INDEX.YELLOW
        next_marks["highlight"] = highlight

    _add_inline_children(paragraph, node.children, next_marks, default_font)


def _apply_marks(run, marks: dict[str, Any], default_font: str | None) -> None:
    if marks.get("bold"):
        run.bold = True
    if marks.get("italic"):
        run.italic = True
    if marks.get("strike"):
        run.font.strike = True
    if marks.get("color") is not None:
        run.font.color.rgb = marks["color"]
    if marks.get("highlight") is not None:
        run.font.highlight_color = marks["highlight"]
    _apply_default_font(run, default_font)


def _apply_default_font(run, default_font: str | None) -> None:
    font_name = default_font or DEFAULT_RENDER_FONT
    run.font.name = font_name
    run_properties = run._element.get_or_add_rPr()
    run_fonts = run_properties.get_or_add_rFonts()
    for attr in ("ascii", "hAnsi", "cs", "eastAsia"):
        run_fonts.set(qn(f"w:{attr}"), font_name)


def _parse_text_color(style: str) -> RGBColor | None:
    if not style:
        return None

    color_match = re.search(r"(?:^|;)\s*color\s*:\s*([^;]+)", style, re.IGNORECASE)
    if not color_match:
        return None

    return _color_value_to_rgb(color_match.group(1).strip())


def _parse_background_highlight(style: str) -> WD_COLOR_INDEX | None:
    if not style:
        return None

    bg_match = re.search(
        r"(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)",
        style,
        re.IGNORECASE,
    )
    if not bg_match:
        return None

    return _color_value_to_highlight(bg_match.group(1).strip())


def _parse_highlight_from_data_color(value: str) -> WD_COLOR_INDEX | None:
    if not value:
        return None
    return _color_value_to_highlight(value.strip())


def _color_value_to_rgb(value: str) -> RGBColor | None:
    normalized = value.strip().lower()
    if normalized in {"inherit", "transparent", "initial", "unset"}:
        return None

    rgb_match = _RGB_COLOR_RE.match(normalized)
    if rgb_match:
        r, g, b = (int(rgb_match.group(i)) for i in range(1, 4))
        return RGBColor(min(r, 255), min(g, 255), min(b, 255))

    hex_match = _HEX_COLOR_RE.match(normalized)
    if hex_match:
        hex_value = hex_match.group(1)
        if len(hex_value) == 3:
            hex_value = "".join(ch * 2 for ch in hex_value)
        if len(hex_value) >= 6:
            return RGBColor(
                int(hex_value[0:2], 16),
                int(hex_value[2:4], 16),
                int(hex_value[4:6], 16),
            )

    return None


def _color_value_to_highlight(value: str) -> WD_COLOR_INDEX | None:
    normalized = value.strip().lower()
    if normalized in {"inherit", "transparent", "initial", "unset", "none"}:
        return None

    if normalized in _HIGHLIGHT_COLOR_MAP:
        return _HIGHLIGHT_COLOR_MAP[normalized]

    rgb_match = _RGB_COLOR_RE.match(normalized)
    if rgb_match:
        hex_value = "#{:02x}{:02x}{:02x}".format(
            int(rgb_match.group(1)),
            int(rgb_match.group(2)),
            int(rgb_match.group(3)),
        )
        return _HIGHLIGHT_COLOR_MAP.get(hex_value)

    hex_match = _HEX_COLOR_RE.match(normalized)
    if hex_match:
        hex_value = "#" + hex_match.group(1).lower()
        if len(hex_match.group(1)) == 3:
            short = hex_match.group(1).lower()
            hex_value = "#" + "".join(ch * 2 for ch in short)
        return _HIGHLIGHT_COLOR_MAP.get(hex_value)

    return WD_COLOR_INDEX.YELLOW
