---
name: python-docxtpl
version: 1.0.0
last_updated: 2026-06-04
description: Use this skill whenever the user needs to generate, fill, render, validate, debug, or automate Microsoft Word .docx documents using python-docx-template/docxtpl. This includes preserving an existing Word template's formatting, replacing Jinja2 placeholders, rendering tables/lists/loops/conditions/images/rich text/sub-documents, batch-generating Word files, or deciding between docxtpl, python-docx, and mail-merge libraries. Prefer this skill for template-based .docx rendering even if the user only says “fill a Word file”, “replace placeholders”, “keep Word format”, or “generate certificates/invoices/contracts/reports from a template”.
compatibility: Python 3.12.10; recommended package pin docxtpl==0.20.2. Optional sub-document support requires docxtpl[subdoc]==0.20.2.
---

# Python `docxtpl` Skill

This skill helps an AI agent create robust `.docx` template-rendering workflows with `python-docx-template` (`docxtpl`). Use it when the user has an existing Microsoft Word file and wants to inject data without rebuilding the whole document from scratch.

## Core decision rule

Use `docxtpl` when the `.docx` file is a template and the task is to render placeholders into an output `.docx` while preserving Word formatting, tables, headers, footers, images, spacing, and layout.

Use alternatives only when they fit better:

| Need | Recommended tool | Reason |
|---|---|---|
| Fill `{{ variable }}` placeholders inside an existing `.docx` | `docxtpl` | Designed for Word templates using Jinja2-like syntax. |
| Create a new Word file from scratch by code | `python-docx` | Better for programmatic document construction. |
| Existing Word template already uses Microsoft Mail Merge fields | `docx-mailmerge2` | Matches Word merge-field workflow. |
| Convert `.docx` to HTML | `mammoth` | Conversion-focused, not template rendering. |
| Convert rendered `.docx` to PDF | `docxtpl` + LibreOffice/headless converter | `docxtpl` renders `.docx`; PDF conversion is separate. |

## Installation and version policy

For Python 3.12.10, prefer a pinned install:

```bash
python -m venv .venv
source .venv/bin/activate      # macOS/Linux
# .venv\Scripts\activate       # Windows PowerShell/CMD equivalent
python -m pip install --upgrade pip
python -m pip install "docxtpl==0.20.2"
```

For sub-document insertion:

```bash
python -m pip install "docxtpl[subdoc]==0.20.2"
```

Recommended `requirements.txt`:

```txt
docxtpl==0.20.2
```

Recommended `requirements-subdoc.txt`:

```txt
docxtpl[subdoc]==0.20.2
```

Do not pin transitive dependencies such as `python-docx`, `jinja2`, `lxml`, or `docxcompose` unless the project has a reproducibility or dependency-conflict requirement. Let `pip` resolve them first. If there is a resolver conflict, create a clean virtual environment before changing package pins.

## Standard workflow

1. Start from the user's existing `.docx` template.
2. Put Jinja2-like placeholders directly inside Word, for example `{{ student_name }}`.
3. Keep template files separate from rendered output files. Never overwrite the template unless explicitly asked.
4. Validate the template variables before rendering.
5. Render with a context dictionary.
6. Save to a new `.docx` path.
7. Open/check the output manually or through automated smoke tests.

Minimal render script:

```python
from pathlib import Path
from docxtpl import DocxTemplate

TEMPLATE_PATH = Path("templates/student_form_template.docx")
OUTPUT_PATH = Path("outputs/student_form_filled.docx")

context = {
    "student_name": "Nguyễn Văn A",
    "birthday": "01/01/2010",
    "phone": "0123456789",
    "course": "Python App Intensive",
}

OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

doc = DocxTemplate(TEMPLATE_PATH)
doc.render(context, autoescape=True)
doc.save(OUTPUT_PATH)
```

Template text inside Word:

```txt
PHIẾU THÔNG TIN HỌC SINH

Họ và tên: {{ student_name }}
Ngày sinh: {{ birthday }}
Số điện thoại: {{ phone }}
Khóa học: {{ course }}
```

## Template syntax rules

### Variables

Use spaces inside variable delimiters:

```txt
{{ student_name }}
{{ birthday }}
{{ total_price }}
```

Avoid compact tags because they are easier to break in Word XML:

```txt
{{student_name}}      # avoid
{{birthday}}          # avoid
```

String values support these control characters:

| Sequence | Effect |
|---|---|
| `\n` | newline |
| `\a` | new paragraph |
| `\t` | tab |
| `\f` | page break |

Example:

```python
context = {
    "notes": "Line 1\nLine 2\aNew paragraph\fNew page",
}
```

```txt
{{ notes }}
```

### Conditions inside normal text

Use regular Jinja syntax only when the entire tag stays inside the same Word run/paragraph:

```txt
Trạng thái: {% if paid %}Đã thanh toán{% else %}Chưa thanh toán{% endif %}
```

For complete optional paragraphs, use paragraph tags instead.

### Paragraph-level conditions

Use `{%p ... %}` when a whole paragraph should be conditionally included or removed.

Template:

```txt
{%p if show_parent_note %}
Phụ huynh cần xác nhận lịch học trước ngày {{ confirm_date }}.
{%p endif %}
```

Python:

```python
context = {
    "show_parent_note": True,
    "confirm_date": "10/06/2026",
}
```

Rules:

- Put `{%p ... %}` on its own paragraph.
- Do not put two `{%p ... %}` tags in the same paragraph.
- The paragraphs containing `{%p ... %}` are control paragraphs and will be removed from the final output.

### Loops in normal text

Template:

```txt
{% for skill in skills %}
- {{ skill }}
{% endfor %}
```

Python:

```python
context = {
    "skills": ["Biến", "Vòng lặp", "Hàm", "JSON"],
}
```

Use this only when simple line-based output is acceptable. For real Word tables, prefer table-row loops.

## Tables

### Repeat table rows

Best pattern: create one table row as the repeated template row. Put `{%tr for ... %}` in a control row before it and `{%tr endfor %}` in a control row after it.

Word table structure:

| STT | Tên học sinh | Điểm | Nhận xét |
|---|---|---|---|
| `{%tr for student in students %}` |  |  |  |
| `{{ loop.index }}` | `{{ student.name }}` | `{{ student.score }}` | `{{ student.comment }}` |
| `{%tr endfor %}` |  |  |  |

Python:

```python
context = {
    "students": [
        {"name": "Minh", "score": 9.0, "comment": "Tốt"},
        {"name": "An", "score": 8.5, "comment": "Cần luyện thêm"},
    ]
}
```

The control rows are removed in the rendered document. Only the repeated content rows remain.

### Conditional table rows

Template:

| Nội dung | Giá trị |
|---|---|
| `{%tr if show_discount %}` |  |
| Giảm giá | `{{ discount }}` |
| `{%tr endif %}` |  |

Python:

```python
context = {
    "show_discount": True,
    "discount": "10%",
}
```

### Dynamic cell background color

Place `{% cellbg color_var %}` at the very beginning of the cell.

Template cell:

```txt
{% cellbg status_color %}{{ status_text }}
```

Python:

```python
context = {
    "status_color": "C6EFCE",  # hex without #
    "status_text": "Đạt",
}
```

### Horizontal and vertical cell merge

Use these inside table loops when needed:

```txt
{% colspan number_of_columns %}
{% hm %}
{% vm %}
```

Guidelines:

- Use `{% colspan var %}` when one cell should span a dynamic number of columns.
- Use `{% hm %}` for horizontal merge within a loop.
- Use `{% vm %}` for vertical merge within a loop.
- Keep merge tags isolated and test the output in Word; merged-cell XML is easy to break.

## Rich text

Use `RichText`/`R` when part of the output needs dynamic character styling such as color, bold, italic, font, size, superscript/subscript, or hyperlinks.

Important: when using rich text, the Word template must use `{{r variable }}` instead of `{{ variable }}`.

Python:

```python
from docxtpl import DocxTemplate, RichText

 doc = DocxTemplate("template.docx")
status = RichText()
status.add("Đạt", color="008000", bold=True)

context = {"status": status}
doc.render(context, autoescape=True)
doc.save("output.docx")
```

Template:

```txt
Kết quả: {{r status }}
```

Shortcut with `R`:

```python
from docxtpl import R

context = {
    "student_name_rich": R("Nguyễn Văn A", bold=True, color="2C5EAD"),
}
```

Template:

```txt
Họ tên: {{r student_name_rich }}
```

Font region example for East Asian fonts:

```python
from docxtpl import R

context = {
    "cn_text": R("测试TEST", font="eastAsia:微软雅黑"),
}
```

### Hyperlinks

Use `build_url_id()` and `RichText.add()`.

```python
from docxtpl import DocxTemplate, RichText

tpl = DocxTemplate("template.docx")
rt = RichText("Xem chi tiết tại ")
rt.add("website", url_id=tpl.build_url_id("https://example.com"), color="0000FF", underline=True)

context = {"link_text": rt}
tpl.render(context, autoescape=True)
tpl.save("output.docx")
```

Template:

```txt
{{r link_text }}
```

## Paragraph rich text

Use `RichTextParagraph`/`RP` when the dynamic content needs paragraph-level formatting. The template must use `{{p variable }}`.

```python
from docxtpl import DocxTemplate, RP

tpl = DocxTemplate("template.docx")
context = {
    "dynamic_paragraph": RP("Đây là đoạn văn được render động."),
}
tpl.render(context, autoescape=True)
tpl.save("output.docx")
```

Template:

```txt
{{p dynamic_paragraph }}
```

## Images

### Insert inline images

Use `InlineImage` for images placed inside the document body.

```python
from docxtpl import DocxTemplate, InlineImage
from docx.shared import Mm

tpl = DocxTemplate("template.docx")
context = {
    "student_avatar": InlineImage(tpl, "assets/avatar.png", width=Mm(30)),
}
tpl.render(context, autoescape=True)
tpl.save("output.docx")
```

Template:

```txt
Ảnh học sinh: {{ student_avatar }}
```

Size units:

```python
from docx.shared import Mm, Inches, Pt
```

### Replace existing/dummy pictures

Use this for header/footer images or images that need to preserve the same position and aspect behavior as a dummy image in the Word template.

```python
from docxtpl import DocxTemplate

tpl = DocxTemplate("template.docx")
tpl.render(context, autoescape=True)
tpl.replace_pic("dummy_logo.png", "assets/real_logo.png")
tpl.save("output.docx")
```

Notes:

- `dummy_logo.png` is the basename originally inserted into the Word template.
- The replacement applies in the body, headers, and footers.
- Preserve the intended aspect ratio by preparing the dummy image correctly.

### Replace media or embedded objects

Use only when the user explicitly needs to swap an embedded file or media object.

```python
tpl.replace_media("dummy_header_pic.jpg", "header_pic_i_want.jpg")
tpl.replace_embedded("embedded_dummy.docx", "embedded_docx_i_want.docx")
tpl.replace_zipname("word/embeddings/Feuille_Microsoft_Office_Excel1.xlsx", "my_excel_file.xlsx")
```

`replace_media()` and `replace_embedded()` require the original dummy file to exist and match the one inserted into the template.

## Sub-documents

Use sub-documents when the output must insert a complex document section, another `.docx`, or a dynamically constructed block using `python-docx` APIs.

Install:

```bash
python -m pip install "docxtpl[subdoc]==0.20.2"
```

Merge existing `.docx` into template:

```python
from docxtpl import DocxTemplate

tpl = DocxTemplate("templates/master.docx")
subdoc = tpl.new_subdoc("templates/appendix.docx")

context = {"appendix": subdoc}
tpl.render(context, autoescape=True)
tpl.save("outputs/final.docx")
```

Template:

```txt
{{p appendix }}
```

Create a sub-document by code:

```python
from docxtpl import DocxTemplate

tpl = DocxTemplate("templates/master.docx")
subdoc = tpl.new_subdoc()
subdoc.add_heading("Phụ lục", level=1)
subdoc.add_paragraph("Nội dung phụ lục được tạo bằng python-docx API.")

context = {"appendix": subdoc}
tpl.render(context, autoescape=True)
tpl.save("outputs/final.docx")
```

## Escaping and unsafe characters

Word `.docx` content is XML. Raw values containing `<`, `>`, or `&` can break rendering if not escaped.

Default policy for agent-generated code: use `autoescape=True` unless there is a specific reason not to.

```python
doc.render(context, autoescape=True)
```

Other valid escaping patterns:

```txt
{{ value|e }}
```

```python
from markupsafe import escape
context = {"value": escape("A < B & C > D")}
```

```python
from docxtpl import R
context = {"value": R("A < B & C > D")}
```

Template for RichText escaping pattern:

```txt
{{r value }}
```

For code blocks, logs, or multi-line listings, use `Listing`:

```python
from docxtpl import Listing

context = {
    "code_block": Listing("if a < b:\n    print('A & B')\aNew paragraph"),
}
```

Template:

```txt
{{ code_block }}
```

## Custom Jinja filters

Use custom filters for formatting dates, money, percentages, masking phone numbers, or translating statuses.

```python
import jinja2
from docxtpl import DocxTemplate


def vnd(value: int | float) -> str:
    return f"{value:,.0f} VNĐ".replace(",", ".")


def yes_no(value: bool) -> str:
    return "Có" if value else "Không"


tpl = DocxTemplate("template.docx")
jinja_env = jinja2.Environment(autoescape=True)
jinja_env.filters["vnd"] = vnd
jinja_env.filters["yes_no"] = yes_no

context = {
    "tuition_fee": 2500000,
    "paid": False,
}

tpl.render(context, jinja_env=jinja_env, autoescape=True)
tpl.save("output.docx")
```

Template:

```txt
Học phí: {{ tuition_fee|vnd }}
Đã thanh toán: {{ paid|yes_no }}
```

## Validate template variables

Before rendering real production documents, inspect required variables.

```python
from docxtpl import DocxTemplate


def validate_template(template_path: str, context: dict) -> set[str]:
    tpl = DocxTemplate(template_path)
    missing = tpl.get_undeclared_template_variables(context=context)
    return missing


context = {"student_name": "Nguyễn Văn A"}
missing = validate_template("template.docx", context)

if missing:
    raise ValueError(f"Missing template variables: {sorted(missing)}")
```

To list all variables in a template:

```python
tpl = DocxTemplate("template.docx")
all_vars = tpl.get_undeclared_template_variables()
print(sorted(all_vars))
```

Use this when debugging a user-uploaded template or when generating a schema for required input data.

## Batch generation

Use one `DocxTemplate` object per output unless performance testing shows a need for reuse. This avoids accidental state leakage and replacement side effects.

```python
from pathlib import Path
from docxtpl import DocxTemplate

TEMPLATE = Path("templates/certificate.docx")
OUTPUT_DIR = Path("outputs/certificates")
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

students = [
    {"name": "Minh", "course": "Python", "date": "04/06/2026"},
    {"name": "An", "course": "Web", "date": "04/06/2026"},
]

for student in students:
    tpl = DocxTemplate(TEMPLATE)
    tpl.render(student, autoescape=True)
    safe_name = student["name"].replace(" ", "_")
    tpl.save(OUTPUT_DIR / f"certificate_{safe_name}.docx")
```

If reusing the same `DocxTemplate` object with media/embedded replacements, call `reset_replacements()` at the start of each rendering loop.

```python
tpl = DocxTemplate("template.docx")
for context in contexts:
    tpl.reset_replacements()
    tpl.render(context, autoescape=True)
    tpl.replace_pic("dummy_logo.png", context["logo_path"])
    tpl.save(context["output_path"])
```

## Command-line usage

`docxtpl` can render a template from a JSON context file.

```bash
python -m docxtpl template.docx context.json output.docx
python -m docxtpl -o template.docx context.json output.docx
python -m docxtpl -q template.docx context.json output.docx
```

Example `context.json`:

```json
{
  "student_name": "Nguyễn Văn A",
  "course": "Python App Intensive"
}
```

Use CLI mode for simple automation scripts, CI smoke tests, or non-Python workflows.

## Robust project structure

Recommended layout:

```txt
project/
├── templates/
│   └── student_form_template.docx
├── assets/
│   ├── logo.png
│   └── avatar.png
├── data/
│   └── students.json
├── outputs/
├── scripts/
│   ├── render_student_form.py
│   └── validate_template.py
└── requirements.txt
```

Rules:

- Treat `templates/` as source files.
- Treat `outputs/` as generated files.
- Do not edit generated files and then reuse them as templates unless the user intentionally wants a new template.
- Store input data separately as JSON, CSV, database rows, or API responses.

## Debugging checklist

When rendering fails or output is malformed, check these in order:

1. The file is a real `.docx`, not `.doc` renamed to `.docx`.
2. The template path exists and is readable.
3. The output directory exists or is created before `save()`.
4. Placeholder names match context keys exactly.
5. Tags have spaces: `{{ name }}`, not `{{name}}`.
6. Special tags are valid: `{%p ... %}`, `{%tr ... %}`, `{%tc ... %}`, `{%r ... %}`.
7. Do not use `{%p`, `{%tr`, `{%tc`, or `{%r` twice in the same paragraph/row/cell/run.
8. Paragraph/table-row control tags are placed in their own paragraph or row.
9. Values containing `<`, `>`, or `&` are escaped or `autoescape=True` is enabled.
10. RichText variables use `{{r variable }}` in the template.
11. Paragraph rich text/subdocs use `{{p variable }}` in the template.
12. Inline images use file paths that exist and dimensions from `Mm`, `Inches`, or `Pt`.
13. Header/footer images use `replace_pic()` with the original dummy image basename.
14. The placeholder was not split across Word runs. If suspicious, delete and retype the whole tag in Word in one typing action.
15. If Word autocorrect converted quotes or braces, retype tags manually as plain text.
16. If a tag is very long, split it across lines with Jinja whitespace control only when the control tags are alone on their lines.
17. If Word 2016 ignores tabs or leading spaces, use `RichText` with `{{r variable }}`.

## Handling Word run-splitting

Word internally stores text as runs. Formatting only part of a placeholder can split it into multiple runs and break template parsing.

Bad pattern:

```txt
{{ stu[different style here]dent_name }}
```

Correct pattern:

```txt
{{ student_name }}
```

Agent instruction: when a user reports that a placeholder “looks correct” but does not render, advise them to delete the whole placeholder and retype it in one continuous action in Word. Avoid using `python-docx` string replacement as the default fix because run splitting is exactly why direct placeholder replacement is fragile.

## Data-shaping patterns

### Flatten simple form data

```python
context = {
    "student_name": student["name"],
    "parent_phone": student["parent"]["phone"],
    "course_name": course["name"],
}
```

Template:

```txt
Học sinh: {{ student_name }}
SĐT phụ huynh: {{ parent_phone }}
Khóa học: {{ course_name }}
```

### Keep nested data for tables and loops

```python
context = {
    "invoice": {
        "code": "INV-001",
        "customer": "Nguyễn Văn A",
    },
    "items": [
        {"name": "Buổi học Python", "qty": 8, "price": 250000},
        {"name": "Tài liệu", "qty": 1, "price": 150000},
    ],
}
```

Template:

```txt
Mã hóa đơn: {{ invoice.code }}
Khách hàng: {{ invoice.customer }}
```

Table row:

```txt
{{ loop.index }} | {{ item.name }} | {{ item.qty }} | {{ item.price }}
```

### Precompute complex formatting in Python

Prefer preparing complex values before rendering instead of embedding too much logic in Word.

```python
for item in items:
    item["subtotal"] = item["qty"] * item["price"]
    item["price_text"] = f"{item['price']:,.0f} VNĐ".replace(",", ".")
    item["subtotal_text"] = f"{item['subtotal']:,.0f} VNĐ".replace(",", ".")

context = {
    "items": items,
    "total_text": f"{sum(i['subtotal'] for i in items):,.0f} VNĐ".replace(",", "."),
}
```

## Production-safe render helper

Use this helper as a reliable baseline for user projects.

```python
from __future__ import annotations

from pathlib import Path
from typing import Any

from docxtpl import DocxTemplate


class DocxRenderError(RuntimeError):
    pass


def render_docx_template(
    template_path: str | Path,
    output_path: str | Path,
    context: dict[str, Any],
    *,
    autoescape: bool = True,
    validate_missing: bool = True,
) -> Path:
    template_path = Path(template_path)
    output_path = Path(output_path)

    if not template_path.exists():
        raise FileNotFoundError(f"Template not found: {template_path}")
    if template_path.suffix.lower() != ".docx":
        raise ValueError(f"Template must be a .docx file: {template_path}")

    output_path.parent.mkdir(parents=True, exist_ok=True)

    doc = DocxTemplate(template_path)

    if validate_missing:
        missing = doc.get_undeclared_template_variables(context=context)
        if missing:
            raise DocxRenderError(f"Missing template variables: {sorted(missing)}")

    try:
        doc.render(context, autoescape=autoescape)
        doc.save(output_path)
    except Exception as exc:
        raise DocxRenderError(f"Failed to render {template_path} -> {output_path}: {exc}") from exc

    return output_path
```

Example usage:

```python
render_docx_template(
    "templates/student_form_template.docx",
    "outputs/student_form_filled.docx",
    {
        "student_name": "Nguyễn Văn A",
        "course": "Python App Intensive",
    },
)
```

## Common task recipes

### Fill a student profile form

Template:

```txt
Họ và tên: {{ student.name }}
Ngày sinh: {{ student.birthday }}
Lớp: {{ student.grade }}
Phụ huynh: {{ parent.name }} - {{ parent.phone }}
```

Python:

```python
context = {
    "student": {
        "name": "Nguyễn Văn A",
        "birthday": "01/01/2010",
        "grade": "Lớp 8",
    },
    "parent": {
        "name": "Nguyễn Văn B",
        "phone": "0123456789",
    },
}
```

### Generate an invoice table

Template table:

| STT | Dịch vụ | SL | Đơn giá | Thành tiền |
|---|---|---:|---:|---:|
| `{%tr for item in items %}` |  |  |  |  |
| `{{ loop.index }}` | `{{ item.name }}` | `{{ item.qty }}` | `{{ item.price_text }}` | `{{ item.subtotal_text }}` |
| `{%tr endfor %}` |  |  |  |  |
|  |  |  | Tổng | `{{ total_text }}` |

Python:

```python
items = [
    {"name": "Khóa Python", "qty": 1, "price": 2500000},
    {"name": "Tài liệu", "qty": 1, "price": 150000},
]

for item in items:
    item["subtotal"] = item["qty"] * item["price"]
    item["price_text"] = f"{item['price']:,.0f} VNĐ".replace(",", ".")
    item["subtotal_text"] = f"{item['subtotal']:,.0f} VNĐ".replace(",", ".")

context = {
    "items": items,
    "total_text": f"{sum(i['subtotal'] for i in items):,.0f} VNĐ".replace(",", "."),
}
```

### Conditional certificate section

Template:

```txt
{%p if has_award %}
Danh hiệu: {{ award_name }}
{%p endif %}
```

Python:

```python
context = {
    "has_award": True,
    "award_name": "Học viên xuất sắc",
}
```

### Insert QR code or signature image

```python
from docxtpl import DocxTemplate, InlineImage
from docx.shared import Mm

tpl = DocxTemplate("certificate.docx")
context = {
    "student_name": "Nguyễn Văn A",
    "qr_code": InlineImage(tpl, "assets/qr.png", width=Mm(25)),
    "signature": InlineImage(tpl, "assets/signature.png", width=Mm(35)),
}
tpl.render(context, autoescape=True)
tpl.save("certificate_output.docx")
```

Template:

```txt
Mã xác thực: {{ qr_code }}
Chữ ký: {{ signature }}
```

## Output expectations for the AI agent

When answering user requests with this skill:

- Give a direct recommendation and use `docxtpl==0.20.2` for Python 3.12.10 unless the user has an existing constraint.
- Provide both the Word template syntax and the Python context/render code.
- Preserve the user's format/layout requirement by keeping the `.docx` template as the source of truth.
- Use `autoescape=True` in default examples.
- Mention `{{r variable }}` whenever using `RichText`.
- Mention `{{p variable }}` whenever using sub-documents or paragraph-level rich text.
- Use `{%tr ... %}` for table row loops, not a plain text loop placed inside a single table cell.
- Include a validation step for non-trivial templates.
- Avoid telling the user to rewrite the whole Word file in Python unless they specifically want programmatic document construction.

## Optional eval prompts for this skill

Use these prompts to test whether the skill works well:

1. “Tôi có file Word phiếu thông tin học sinh, muốn thay `{{ name }}`, `{{ birthday }}`, `{{ phone }}` nhưng giữ nguyên format. Viết code Python đầy đủ cho tôi.”
2. “Tạo ví dụ `docxtpl` render hóa đơn có bảng danh sách dịch vụ, tự tính tổng tiền, lặp nhiều dòng trong table Word.”
3. “Tôi cần chèn ảnh chữ ký và QR code vào file `.docx` template, đồng thời có đoạn điều kiện chỉ hiện khi học viên đạt chứng chỉ. Hướng dẫn syntax trong Word và code Python.”
4. “Template Word của tôi có lỗi render khi data chứa ký tự `&` và `<`. Hãy debug và sửa code.”
5. “Tôi cần gộp một file phụ lục `.docx` vào template chính bằng `docxtpl`, dùng Python 3.12.10.”

## Source basis

This skill is based on the official `python-docx-template/docxtpl` documentation and PyPI metadata checked on 2026-06-04. The recommended version is `docxtpl==0.20.2` because PyPI lists it as the latest release at the time of research and classifies it for Python 3.12.
