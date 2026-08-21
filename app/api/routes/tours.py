from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict
from app.database.db import get_db
from app.models.domain import Tour
from app.models.schemas import TourSchema, TourCreate

router = APIRouter()

@router.get("", response_model=Dict[str, List[TourSchema]])
def get_tours(db: Session = Depends(get_db)):
    tours = db.query(Tour).all()
    result = {}
    for t in tours:
        city = t.city
        if city not in result:
            result[city] = []
        result[city].append(t)
    return result

@router.post("", response_model=TourSchema)
def save_tour(tour_in: TourCreate, db: Session = Depends(get_db)):
    try:
        if tour_in.id:
            tour = db.query(Tour).filter(Tour.id == tour_in.id).first()
            if not tour:
                raise HTTPException(status_code=404, detail="Tour not found")
            tour.city = tour_in.city
            tour.key = tour_in.key
            tour.text = tour_in.text
            tour.extraIncludes = tour_in.extraIncludes or []
            tour.extraExcludes = tour_in.extraExcludes or []
        else:
            tour = Tour(
                city=tour_in.city,
                key=tour_in.key,
                text=tour_in.text,
                extraIncludes=tour_in.extraIncludes or [],
                extraExcludes=tour_in.extraExcludes or []
            )
            db.add(tour)
        db.commit()
        db.refresh(tour)
        return tour
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/batch-delete")
def batch_delete_tours(payload: dict, db: Session = Depends(get_db)):
    ids = payload.get("ids", [])
    if not ids:
        return {"success": True, "count": 0}
    try:
        deleted = db.query(Tour).filter(Tour.id.in_(ids)).delete(synchronize_session=False)
        db.commit()
        return {"success": True, "count": deleted}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{tour_id}")
def delete_tour(tour_id: int, db: Session = Depends(get_db)):
    tour = db.query(Tour).filter(Tour.id == tour_id).first()
    if not tour:
        raise HTTPException(status_code=404, detail="Tour not found")
    
    try:
        db.delete(tour)
        db.commit()
        return {"success": True}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
