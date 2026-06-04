import os
from io import BytesIO
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

def build_docx(doc_data: dict) -> BytesIO:
    doc = Document()

    # Title
    title = doc_data.get("title", "Tour Itinerary")
    title_para = doc.add_paragraph()
    title_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_run = title_para.add_run(title)
    title_run.bold = True
    title_run.font.size = Pt(32)

    # Subtitle
    if doc_data.get("subtitle"):
        sub_para = doc.add_paragraph()
        sub_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        sub_run = sub_para.add_run(doc_data["subtitle"])
        sub_run.font.size = Pt(22)

    # Indian Group
    if doc_data.get("isIndian"):
        ind_para = doc.add_paragraph()
        ind_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        ind_run = ind_para.add_run("INDIAN GROUP")
        ind_run.bold = True
        ind_run.font.size = Pt(22)

    # ITINERARY BRIEF
    doc.add_heading("ITINERARY BRIEF", level=1)
    brief_rows = doc_data.get("briefRows", [])
    if brief_rows:
        table = doc.add_table(rows=1, cols=3)
        table.style = 'Table Grid'
        hdr_cells = table.rows[0].cells
        hdr_cells[0].text = 'Date'
        hdr_cells[1].text = 'Itinerary'
        hdr_cells[2].text = 'Meals'

        for row in brief_rows:
            row_cells = table.add_row().cells
            day_num = row.get("dayNum", "")
            date_label = row.get("dateLabel", "")
            date_display = f"Day {day_num}"
            if date_label:
                date_display += f" ({date_label})"
            
            row_cells[0].text = date_display
            row_cells[1].text = row.get("title", "")
            
            meals = row.get("meals")
            if isinstance(meals, str):
                meal_str = meals or "—"
            else:
                m = meals or {}
                meal_list = []
                meal_list.append("B" if m.get("B") else ("BR" if m.get("BR") else "-"))
                meal_list.append("L" if m.get("L") else "-")
                meal_list.append("D" if m.get("D") else "-")
                meal_str = "/".join(meal_list)
            
            row_cells[2].text = meal_str

    # ITINERARY DETAILS
    doc.add_page_break()
    doc.add_heading("ITINERARY DETAILS", level=1)
    for row in brief_rows:
        day_num = row.get("dayNum", "")
        date_label = row.get("dateLabel", "")
        title = row.get("title", "")
        day_title = f"Day {day_num}"
        if date_label:
            day_title += f" ({date_label})"
        day_title += f": {title}"
        
        p = doc.add_paragraph()
        r = p.add_run(day_title)
        r.bold = True
        
        template_text = row.get("templateText", "")
        if template_text:
            doc.add_paragraph(template_text)
        else:
            doc.add_paragraph("[No template selected for this day]")

    # ACCOMMODATION (Simplistic for now)
    doc.add_heading("ACCOMMODATION", level=1)
    doc.add_paragraph(f"Group type: {str(doc_data.get('groupType', 'fit')).upper()}")

    stays = doc_data.get("stays", [])
    for stay in stays:
        city = stay.get("city", "")
        nights = stay.get("nights", 0)
        doc.add_paragraph(f"{city} - {nights} nights")

    # Save to BytesIO
    f = BytesIO()
    doc.save(f)
    f.seek(0)
    return f
