import json
import os
from app.database.db import engine, Base, SessionLocal
from app.models.domain import Hotel, RoomType, Tour, Location

def seed_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    # Check if already seeded
    if db.query(Hotel).first():
        print("Database already seeded!")
        db.close()
        return

    seed_file_path = os.path.join(os.path.dirname(__file__), "data", "db_seed.json")
    if not os.path.exists(seed_file_path):
        print("Seed file not found at", seed_file_path)
        db.close()
        return

    from app.models.domain import Location
    
    with open(seed_file_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    # Insert Locations
    for loc in data.get("locations", []):
        location = Location(
            code=loc["code"],
            name=loc["name"]
        )
        db.add(location)

    # Insert Hotels
    for h in data.get("hotels", []):
        hotel = Hotel(
            id=h["id"],
            name=h["name"],
            city=h["city"],
            starRating=h["starRating"],
            currency=h["currency"],
            vatIncluded=h.get("vatIncluded", True),
            url=h.get("url", ""),
            earlyCheckinRate=h.get("earlyCheckinRate"),
            focRule=h.get("focRule"),
            highSeason=h.get("highSeason"),
            flags=h.get("flags", [])
        )
        db.add(hotel)
        
        for rt in h.get("roomTypes", []):
            room_type = RoomType(
                id=rt["id"],
                hotel_id=h["id"],
                name=rt["name"],
                capacity=rt.get("capacity", 2),
                basePrice=rt.get("basePrice", 50.0),
                rates=rt.get("rates", {}),
                extraBedAllowed=rt.get("extraBedAllowed", False),
                extraBedRate=rt.get("extraBedRate"),
                shareBed=rt.get("shareBed"),
                flexiblePrice=rt.get("flexiblePrice", False),
                flags=rt.get("flags", []),
                notes=rt.get("notes", "")
            )
            db.add(room_type)

    # Hỗ trợ cả trường hợp file db_seed.json dùng tên "tours" hoặc "templates"
    raw_tours = data.get("tours", data.get("templates", []))
    for t in raw_tours:
        tour = Tour(
            city=t["city"],
            key=t["key"],
            text=t["text"],
            extraIncludes=t.get("extraIncludes", []),
            extraExcludes=t.get("extraExcludes", [])
        )
        db.add(tour)

    db.commit()
    db.close()
    print("Database seeded successfully!")

if __name__ == "__main__":
    seed_db()
