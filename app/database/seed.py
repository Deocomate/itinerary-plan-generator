import json

from app.database.db import Base, SessionLocal, engine
from app.models.domain import Hotel, Location, RoomType, Tour, TourCondition
from app.paths import resource_path


def seed_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    seed_file_path = resource_path("app", "database", "data", "db_seed.json")
    if not seed_file_path.exists():
        print("Seed file not found at", seed_file_path)
        db.close()
        return

    try:
        with seed_file_path.open("r", encoding="utf-8") as f:
            data = json.load(f)

        # 1. Insert Locations if not exist
        existing_locs = {loc.code for loc in db.query(Location.code).all()}
        for loc in data.get("locations", []):
            code = (loc.get("code") or "").strip().upper()
            name = (loc.get("name") or "").strip()
            if code and code not in existing_locs:
                db.add(Location(code=code, name=name))
                existing_locs.add(code)

        # 2. Insert Hotels and RoomTypes if not exist
        existing_hotels = {h.id for h in db.query(Hotel.id).all()}
        existing_room_types = {rt.id for rt in db.query(RoomType.id).all()}
        for h in data.get("hotels", []):
            hid = (h.get("id") or "").strip()
            if not hid:
                continue
            if hid not in existing_hotels:
                hotel = Hotel(
                    id=hid,
                    name=h.get("name", ""),
                    city=h.get("city", "").upper(),
                    starRating=int(h.get("starRating") or 4),
                    currency=h.get("currency", "USD"),
                    vatIncluded=h.get("vatIncluded", True),
                    url=h.get("url", ""),
                    earlyCheckinRate=h.get("earlyCheckinRate"),
                    focRule=h.get("focRule"),
                    highSeason=h.get("highSeason", []),
                    flags=h.get("flags", []),
                    promotions=h.get("promotions", [])
                )
                db.add(hotel)
                existing_hotels.add(hid)

                for rt in h.get("roomTypes", []):
                    rt_id = (rt.get("id") or "").strip()
                    if rt_id and rt_id not in existing_room_types:
                        room_type = RoomType(
                            id=rt_id,
                            hotel_id=hid,
                            name=rt.get("name", ""),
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
                        existing_room_types.add(rt_id)

        # 3. Insert Tours if not exist
        raw_tours = data.get("tours", data.get("templates", []))
        existing_tours = {(t.city, t.key) for t in db.query(Tour.city, Tour.key).all()}
        for t in raw_tours:
            city = (t.get("city") or "").strip().upper()
            key = (t.get("key") or "").strip()
            if city and key and (city, key) not in existing_tours:
                tour = Tour(
                    city=city,
                    key=key,
                    text=t.get("text", ""),
                    extraIncludes=t.get("extraIncludes", []),
                    extraExcludes=t.get("extraExcludes", [])
                )
                db.add(tour)
                existing_tours.add((city, key))

        db.commit()
        print("Database seeded successfully!")
    except Exception as e:
        db.rollback()
        print(f"Error seeding database: {e}")
    finally:
        db.close()


def seed_tour_conditions():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    seed_file_path = resource_path(
        "app", "database", "data", "tour_conditions_seed.json"
    )
    if not seed_file_path.exists():
        print("Tour conditions seed file not found at", seed_file_path)
        db.close()
        return

    try:
        with seed_file_path.open("r", encoding="utf-8") as f:
            data = json.load(f)

        existing_conditions = {
            (c.type, c.location_code, c.content)
            for c in db.query(TourCondition.type, TourCondition.location_code, TourCondition.content).all()
        }

        for item in data:
            c_type = (item.get("type") or "").strip().upper()
            c_loc = (item.get("location_code") or "").strip().upper()
            c_content = (item.get("content") or "").strip()
            key = (c_type, c_loc, c_content)
            if c_type and c_loc and c_content and key not in existing_conditions:
                db.add(
                    TourCondition(
                        type=c_type,
                        location_code=c_loc,
                        content=c_content,
                        display_order=item.get("display_order", 0),
                    )
                )
                existing_conditions.add(key)

        db.commit()
        print("Tour conditions seeded successfully!")
    except Exception as e:
        db.rollback()
        print(f"Error seeding tour conditions: {e}")
    finally:
        db.close()


def reset_db_to_defaults():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        db.query(RoomType).delete()
        db.query(Hotel).delete()
        db.query(Tour).delete()
        db.query(TourCondition).delete()
        db.query(Location).delete()
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

    seed_db()
    seed_tour_conditions()
    print("Database reset to defaults successfully!")


if __name__ == "__main__":
    seed_db()
    seed_tour_conditions()

