import io
import os
import zipfile

def fix_template(docx_path):
    print(f"Processing {docx_path}")
    with open(docx_path, "rb") as f:
        in_buf = io.BytesIO(f.read())

    out_buf = io.BytesIO()
    with zipfile.ZipFile(in_buf, "r") as zin, zipfile.ZipFile(out_buf, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename == "word/document.xml":
                text = data.decode("utf-8")
                # Look for 'Private car ' text node
                if "Private car " in text:
                    text = text.replace(">Private car </", "></")
                    text = text.replace("Private car {{ row.transport }}", "{{ row.transport }}")
                    print(f"Replaced Private car prefix in {docx_path}")
                    data = text.encode("utf-8")
            zout.writestr(item, data)

    with open(docx_path, "wb") as f:
        f.write(out_buf.getvalue())
    print(f"Saved {docx_path}")

if __name__ == "__main__":
    fix_template("template/template.docx")
    dist_path = "dist_app/AsiaMystika_Itinerary_Generator/_internal/template/template.docx"
    if os.path.exists(dist_path):
        fix_template(dist_path)
