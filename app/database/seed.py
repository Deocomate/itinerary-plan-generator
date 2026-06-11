import json

from app.database.db import Base, SessionLocal, engine
from app.models.domain import Hotel, Location, RoomType, Tour, TourCondition
from app.paths import resource_path


def seed_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    if db.query(Hotel).first():
        print("Database already seeded!")
        db.close()
        return

    seed_file_path = resource_path("app", "database", "data", "db_seed.json")
    if not seed_file_path.exists():
        print("Seed file not found at", seed_file_path)
        db.close()
        return

    with seed_file_path.open("r", encoding="utf-8") as f:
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


def seed_tour_conditions():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    if db.query(TourCondition).first():
        print("Tour conditions already seeded!")
        db.close()
        return

    seed_file_path = resource_path(
        "app", "database", "data", "tour_conditions_seed.json"
    )
    if not seed_file_path.exists():
        print("Tour conditions seed file not found at", seed_file_path)
        db.close()
        return

    with seed_file_path.open("r", encoding="utf-8") as f:
        data = json.load(f)

    for item in data:
        db.add(
            TourCondition(
                type=item["type"],
                location_code=item["location_code"],
                content=item["content"],
                display_order=item.get("display_order", 0),
            )
        )

    db.commit()
    db.close()
    print("Tour conditions seeded successfully!")


if __name__ == "__main__":
    seed_db()
    seed_tour_conditions()
