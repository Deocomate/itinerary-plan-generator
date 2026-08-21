"""Smoke test for docx generation with rich HTML and structured cancellation."""

from __future__ import annotations

from app.services.docx_builder import build_docx


def main() -> int:
    context = {
        "title": "Test Tour",
        "days_nights": "3D2N",
        "date_from": "Mon, 1st Jan 2026",
        "date_to": "Wed, 3rd Jan 2026",
        "pax_adults": 2,
        "pax_children": 2,
        "pax_children_age": "8, 11",
        "pax_children_status": "& 2 Children (8, 11 years old)",
        "total_pax": 4,
        "is_indian": False,
        "brief_rows": [
            {"day": 1, "date": "Mon", "title": "Arrival", "meals": "B/L/D"},
        ],
        "detail_rows": [
            {
                "day_title": "Day 1: Arrival",
                "accommodation": "Hotel in Hanoi",
                "meals": "B/L/D",
                "meals_full": "Breakfast, Lunch, Dinner",
                "transport": "16 Seater",
                "guide": "E",
                "overnight": "Overnight in Hanoi.",
                "content_html": (
                    "<p>Line one</p><p></p>"
                    "<p><strong>Bold</strong> and "
                    '<span style="color: #dc2626">red</span></p>'
                    '<p><mark data-color="#fef08a" '
                    'style="background-color: #fef08a">highlighted</mark></p>'
                    "<ul><li>Item A</li><li>Item B</li></ul>"
                ),
            }
        ],
        "accommodation_groups": [
            {
                "tier_label": "4-star standard accommodation",
                "stays": [
                    {
                        "city_label": "Hanoi",
                        "hotel_name": "Test Hotel",
                        "room_type": "Deluxe",
                        "nights": 2,
                        "surcharge": "",
                    }
                ],
            }
        ],
        "price_summary_rows": [
            {
                "option": "4* standard accommodation",
            }
        ],
        "includes": [
            "Private air-conditioned vehicles (16 Seater) for all transfers and tours",
            "Accommodation (Double/Twin Rooms)",
        ],
        "excludes": ["Travel insurance"],
        "notes": [
            "The rooms have not been blocked yet.",
            "Children from 11 years old are considered adults, share bed is only available for below 9 years old child",
        ],
    }

    out = build_docx(context)
    data = out.getvalue()
    if len(data) < 5000:
        raise RuntimeError(f"Unexpected small output: {len(data)} bytes")

    print(f"OK: docx generated {len(data)} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
