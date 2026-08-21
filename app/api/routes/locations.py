from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.database.db import get_db
from app.models.domain import Location
from app.models.schemas import LocationSchema, LocationCreate

router = APIRouter()

@router.get("", response_model=List[LocationSchema])
def get_locations(db: Session = Depends(get_db)):
    return db.query(Location).all()

@router.post("", response_model=LocationSchema)
def save_location(location_in: LocationCreate, db: Session = Depends(get_db)):
    try:
        clean_code = (location_in.code or "").strip().upper()
        clean_name = (location_in.name or "").strip()
        if not clean_code or not clean_name:
            raise HTTPException(status_code=400, detail="Mã (Code) và Tên (Name) địa điểm không được để trống.")

        location = db.query(Location).filter(Location.code == clean_code).first()
        if location:
            location.name = clean_name
        else:
            location = Location(code=clean_code, name=clean_name)
            db.add(location)
        db.commit()
        db.refresh(location)
        return location
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))

@router.post("/batch-delete")
def batch_delete_locations(payload: dict, db: Session = Depends(get_db)):
    codes = payload.get("codes", [])
    if not codes:
        return {"status": "success", "count": 0}
    try:
        deleted = db.query(Location).filter(Location.code.in_(codes)).delete(synchronize_session=False)
        db.commit()
        return {"status": "success", "count": deleted}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/{code}")
def delete_location(code: str, db: Session = Depends(get_db)):
    location = db.query(Location).filter(Location.code == code).first()
    if not location:
        raise HTTPException(status_code=404, detail="Location not found")
    
    try:
        db.delete(location)
        db.commit()
        return {"status": "success"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
