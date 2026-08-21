from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database.db import get_db
from app.models.domain import TourCondition
from app.models.schemas import TourConditionCreate, TourConditionSchema

router = APIRouter()

VALID_TYPES = {"INCLUDE", "EXCLUDE"}


def _validate_condition(payload: TourConditionCreate) -> None:
    if payload.type not in VALID_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"type must be one of: {', '.join(sorted(VALID_TYPES))}",
        )
    if not (payload.location_code or "").strip():
        raise HTTPException(status_code=400, detail="location_code is required")
    if not (payload.content or "").strip():
        raise HTTPException(status_code=400, detail="content is required")


@router.get("", response_model=list[TourConditionSchema])
def get_conditions(db: Session = Depends(get_db)):
    return (
        db.query(TourCondition)
        .order_by(TourCondition.display_order, TourCondition.id)
        .all()
    )


@router.post("", response_model=TourConditionSchema)
def save_condition(payload: TourConditionCreate, db: Session = Depends(get_db)):
    _validate_condition(payload)
    try:
        if payload.id:
            condition = (
                db.query(TourCondition)
                .filter(TourCondition.id == payload.id)
                .first()
            )
            if not condition:
                raise HTTPException(status_code=404, detail="Condition not found")
            condition.type = payload.type
            condition.location_code = payload.location_code.strip()
            condition.content = payload.content.strip()
            condition.display_order = payload.display_order
        else:
            condition = TourCondition(
                type=payload.type,
                location_code=payload.location_code.strip(),
                content=payload.content.strip(),
                display_order=payload.display_order,
            )
            db.add(condition)
        db.commit()
        db.refresh(condition)
        return condition
    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/batch-delete")
def batch_delete_conditions(payload: dict, db: Session = Depends(get_db)):
    ids = payload.get("ids", [])
    if not ids:
        return {"status": "success", "count": 0}
    try:
        deleted = db.query(TourCondition).filter(TourCondition.id.in_(ids)).delete(synchronize_session=False)
        db.commit()
        return {"status": "success", "count": deleted}
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("/{condition_id}")
def delete_condition(condition_id: int, db: Session = Depends(get_db)):
    condition = (
        db.query(TourCondition).filter(TourCondition.id == condition_id).first()
    )
    if not condition:
        raise HTTPException(status_code=404, detail="Condition not found")
    try:
        db.delete(condition)
        db.commit()
        return {"status": "success"}
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(exc)) from exc
