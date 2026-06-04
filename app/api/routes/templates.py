from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict
from app.database.db import get_db
from app.models.domain import Template
from app.models.schemas import TemplateSchema, TemplateCreate

router = APIRouter()

@router.get("", response_model=Dict[str, List[TemplateSchema]])
def get_templates(db: Session = Depends(get_db)):
    templates = db.query(Template).all()
    result = {}
    for t in templates:
        city = t.city
        if city not in result:
            result[city] = []
        result[city].append(t)
    return result

@router.post("", response_model=TemplateSchema)
def save_template(template_in: TemplateCreate, db: Session = Depends(get_db)):
    try:
        if template_in.id:
            template = db.query(Template).filter(Template.id == template_in.id).first()
            if not template:
                raise HTTPException(status_code=404, detail="Template not found")
            template.city = template_in.city
            template.key = template_in.key
            template.text = template_in.text
        else:
            template = Template(
                city=template_in.city,
                key=template_in.key,
                text=template_in.text
            )
            db.add(template)
        db.commit()
        db.refresh(template)
        return template
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.delete("/{template_id}")
def delete_template(template_id: int, db: Session = Depends(get_db)):
    template = db.query(Template).filter(Template.id == template_id).first()
    if not template:
        raise HTTPException(status_code=404, detail="Template not found")
    
    try:
        db.delete(template)
        db.commit()
        return {"success": True}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
