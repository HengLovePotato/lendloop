"""Seed the database with categories and realistic demo data.

Usage:
    python -m app.seed            # categories + demo data (skips if users exist)
    python -m app.seed --reset    # wipe all rows first

Every demo account uses the password: lendloop123
"""

from __future__ import annotations

import argparse
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models import Category, Item, ItemCondition, Loan, LoanStatus, Review, User
from app.security import hash_password

DEMO_PASSWORD = "lendloop123"

CATEGORIES = [
    ("Tools", "tools", "🔧"),
    ("Garden", "garden", "🌱"),
    ("Kitchen", "kitchen", "🍳"),
    ("Outdoor & Camping", "outdoor", "⛺"),
    ("Kids & Baby", "kids", "🧸"),
    ("Electronics", "electronics", "🔌"),
    ("Party & Events", "party", "🎉"),
    ("Sports", "sports", "⚽"),
    ("Books & Games", "books-games", "🎲"),
    ("Cleaning", "cleaning", "🧽"),
]

USERS = [
    (
        "aisha@example.com",
        "Aisha Rahman",
        "Bangsar",
        "Weekend DIYer. Happy to show you how the drill works.",
    ),
    ("daniel@example.com", "Daniel Tan", "Bangsar", "Gardener, cyclist, occasional baker."),
    ("priya@example.com", "Priya Nair", "Mont Kiara", "Two kids, too many toys. Borrow them!"),
    (
        "marcus@example.com",
        "Marcus Lee",
        "Taman Tun",
        "Camping most weekends; gear is yours midweek.",
    ),
    (
        "siti@example.com",
        "Siti Hassan",
        "Bangsar",
        "Event planner with a garage full of party kit.",
    ),
    (
        "ken@example.com",
        "Ken Wong",
        "Mont Kiara",
        "Board game collector. Please return all the pieces :)",
    ),
]

# (owner_index, category_slug, title, description, condition, max_days)
ITEMS = [
    (
        0,
        "tools",
        "Cordless drill (18V) with bit set",
        "Two batteries, charger and a 30-piece bit set.",
        ItemCondition.good,
        5,
    ),
    (
        0,
        "tools",
        "Laser level",
        "Self-levelling cross-line laser. Great for hanging shelves.",
        ItemCondition.new,
        3,
    ),
    (
        0,
        "tools",
        "Step ladder (6 ft)",
        "Aluminium, folds flat. Fits in most hatchbacks.",
        ItemCondition.fair,
        3,
    ),
    (
        1,
        "garden",
        "Electric hedge trimmer",
        "50 cm blade, 10 m extension cable included.",
        ItemCondition.good,
        3,
    ),
    (
        1,
        "garden",
        "Pressure washer",
        "1800W. Patios, cars, bikes. Bring your own detergent.",
        ItemCondition.good,
        2,
    ),
    (
        1,
        "kitchen",
        "Stand mixer",
        "5L bowl with dough hook, whisk and paddle.",
        ItemCondition.good,
        7,
    ),
    (
        2,
        "kids",
        "Baby travel cot",
        "Folds into a carry bag. Mattress included.",
        ItemCondition.good,
        14,
    ),
    (2, "kids", "Kids' balance bike", "For ages 2–5. Adjustable seat.", ItemCondition.worn, 14),
    (
        3,
        "outdoor",
        "4-person tent",
        "Waterproof dome tent, pitched in 10 minutes.",
        ItemCondition.good,
        7,
    ),
    (
        3,
        "outdoor",
        "Camping stove + 2 gas canisters",
        "Single burner, piezo ignition.",
        ItemCondition.good,
        7,
    ),
    (3, "sports", "Kayak paddle pair", "Adjustable aluminium paddles.", ItemCondition.fair, 5),
    (
        4,
        "party",
        "Folding tables (set of 4)",
        "180 cm trestle tables. Seats 24.",
        ItemCondition.good,
        3,
    ),
    (
        4,
        "party",
        "Bluetooth PA speaker",
        "100W with wireless mic. 8 hour battery.",
        ItemCondition.good,
        3,
    ),
    (
        4,
        "electronics",
        "Mini projector",
        "1080p, HDMI + USB-C. Movie nights sorted.",
        ItemCondition.new,
        4,
    ),
    (
        5,
        "books-games",
        "Catan board game",
        "Base game plus 5–6 player extension.",
        ItemCondition.good,
        14,
    ),
    (
        5,
        "books-games",
        "Ticket to Ride: Europe",
        "Complete, all trains counted.",
        ItemCondition.good,
        14,
    ),
    (
        5,
        "cleaning",
        "Carpet cleaner",
        "Deep-cleaning machine with upholstery tool.",
        ItemCondition.good,
        2,
    ),
]


def reset(db: Session) -> None:
    db.execute(text("TRUNCATE reviews, loans, items, categories, users RESTART IDENTITY CASCADE"))
    db.commit()


def seed_categories(db: Session) -> dict[str, Category]:
    existing = {c.slug: c for c in db.scalars(select(Category))}
    for name, slug, icon in CATEGORIES:
        if slug not in existing:
            existing[slug] = Category(name=name, slug=slug, icon=icon)
            db.add(existing[slug])
    db.commit()
    return existing


def seed_demo(db: Session, categories: dict[str, Category]) -> None:
    pw = hash_password(DEMO_PASSWORD)
    users = [
        User(email=e, full_name=n, neighbourhood=h, bio=b, password_hash=pw) for e, n, h, b in USERS
    ]
    db.add_all(users)
    db.flush()

    items = [
        Item(
            owner=users[o],
            category=categories[slug],
            title=title,
            description=desc,
            condition=cond,
            max_loan_days=days,
        )
        for o, slug, title, desc, cond, days in ITEMS
    ]
    db.add_all(items)
    db.flush()

    today = date.today()
    now = datetime.now(UTC)

    def loan(
        item: Item, borrower: User, status: LoanStatus, start_offset: int, length: int, msg=""
    ):
        start = today + timedelta(days=start_offset)
        obj = Loan(
            item=item,
            borrower=borrower,
            status=status,
            start_date=start,
            end_date=start + timedelta(days=length - 1),
            message=msg,
        )
        if status != LoanStatus.requested:
            obj.decided_at = now - timedelta(days=max(1, -start_offset + 1))
        if status in (LoanStatus.active, LoanStatus.returned):
            obj.picked_up_at = now - timedelta(days=max(0, -start_offset))
        if status == LoanStatus.returned:
            obj.returned_at = now - timedelta(days=max(0, -(start_offset + length)))
        db.add(obj)
        return obj

    # A realistic mix of loan states.
    done1 = loan(
        items[0], users[1], LoanStatus.returned, -20, 3, "Putting up shelves this weekend."
    )
    done2 = loan(
        items[8], users[0], LoanStatus.returned, -14, 4, "Family trip to Cameron Highlands."
    )
    done3 = loan(items[14], users[2], LoanStatus.returned, -10, 7, "Game night with the in-laws!")
    loan(items[3], users[0], LoanStatus.active, -2, 3, "Hedge is out of control 😅")
    loan(items[12], users[5], LoanStatus.active, -6, 3, "Office party")  # overdue
    loan(items[5], users[4], LoanStatus.approved, 2, 3, "Baking for a bake sale.")
    loan(items[1], users[3], LoanStatus.requested, 3, 2, "Hanging a gallery wall, is Saturday ok?")
    loan(items[0], users[5], LoanStatus.requested, 5, 2, "Assembling a wardrobe.")
    loan(items[9], users[1], LoanStatus.requested, 7, 3, "")
    loan(items[13], users[2], LoanStatus.declined, 1, 2, "Kids' movie night")
    loan(items[16], users[3], LoanStatus.cancelled, 4, 1, "")
    db.flush()

    db.add_all(
        [
            Review(
                loan=done1,
                reviewer=users[1],
                reviewee=users[0],
                rating=5,
                comment="Drill was perfect, batteries fully charged. Thanks Aisha!",
            ),
            Review(
                loan=done1,
                reviewer=users[0],
                reviewee=users[1],
                rating=5,
                comment="Returned clean and on time.",
            ),
            Review(
                loan=done2,
                reviewer=users[0],
                reviewee=users[3],
                rating=4,
                comment="Great tent, one peg was missing but no big deal.",
            ),
            Review(
                loan=done3,
                reviewer=users[2],
                reviewee=users[5],
                rating=5,
                comment="All pieces there, we loved it.",
            ),
        ]
    )
    db.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reset", action="store_true", help="Delete all data before seeding")
    args = parser.parse_args()

    with SessionLocal() as db:
        if args.reset:
            reset(db)
        categories = seed_categories(db)
        if db.scalar(select(User.id).limit(1)) is not None:
            print("Users already exist; seeded categories only. Use --reset for fresh demo data.")
            return
        seed_demo(db, categories)
        print(f"Seeded {len(USERS)} users and {len(ITEMS)} items. Password: {DEMO_PASSWORD}")


if __name__ == "__main__":
    main()
