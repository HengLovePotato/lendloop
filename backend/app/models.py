"""SQLAlchemy ORM models.

Entities: User, Category, Item, Loan, Review.
See docs/DATABASE.md for the ERD and design notes.
"""

from __future__ import annotations

import enum
from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class ItemCondition(str, enum.Enum):
    new = "new"
    good = "good"
    fair = "fair"
    worn = "worn"


class LoanStatus(str, enum.Enum):
    requested = "requested"
    approved = "approved"
    declined = "declined"
    cancelled = "cancelled"
    active = "active"
    returned = "returned"


# Statuses that block an item's calendar for the requested dates.
BLOCKING_STATUSES = (LoanStatus.approved, LoanStatus.active)
# Statuses where the loan is still "open" (not finished).
OPEN_STATUSES = (LoanStatus.requested, LoanStatus.approved, LoanStatus.active)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )


class User(TimestampMixin, Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(255))
    neighbourhood: Mapped[str] = mapped_column(String(120), default="")
    bio: Mapped[str] = mapped_column(Text, default="")

    items: Mapped[list[Item]] = relationship(back_populates="owner", cascade="all, delete-orphan")
    loans: Mapped[list[Loan]] = relationship(back_populates="borrower")


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True, index=True)
    icon: Mapped[str] = mapped_column(String(8), default="📦")

    items: Mapped[list[Item]] = relationship(back_populates="category")


class Item(TimestampMixin, Base):
    __tablename__ = "items"
    __table_args__ = (
        CheckConstraint("max_loan_days BETWEEN 1 AND 60", name="ck_items_max_loan_days"),
        Index("ix_items_category_available", "category_id", "is_available"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"))
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text, default="")
    condition: Mapped[ItemCondition] = mapped_column(
        Enum(ItemCondition, name="item_condition"), default=ItemCondition.good
    )
    is_available: Mapped[bool] = mapped_column(default=True)
    max_loan_days: Mapped[int] = mapped_column(Integer, default=7)

    owner: Mapped[User] = relationship(back_populates="items")
    category: Mapped[Category] = relationship(back_populates="items")
    loans: Mapped[list[Loan]] = relationship(back_populates="item", cascade="all, delete-orphan")


class Loan(TimestampMixin, Base):
    __tablename__ = "loans"
    __table_args__ = (
        CheckConstraint("end_date >= start_date", name="ck_loans_dates"),
        Index("ix_loans_item_status", "item_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("items.id", ondelete="CASCADE"))
    borrower_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[LoanStatus] = mapped_column(
        Enum(LoanStatus, name="loan_status"), default=LoanStatus.requested
    )
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    message: Mapped[str] = mapped_column(Text, default="")
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    picked_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    returned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    item: Mapped[Item] = relationship(back_populates="loans")
    borrower: Mapped[User] = relationship(back_populates="loans")
    reviews: Mapped[list[Review]] = relationship(
        back_populates="loan", cascade="all, delete-orphan"
    )

    @property
    def is_overdue(self) -> bool:
        return self.status == LoanStatus.active and self.end_date < date.today()


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint("loan_id", "reviewer_id", name="uq_reviews_loan_reviewer"),
        CheckConstraint("rating BETWEEN 1 AND 5", name="ck_reviews_rating"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id", ondelete="CASCADE"))
    reviewer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    reviewee_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    rating: Mapped[int] = mapped_column(SmallInteger)
    comment: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    loan: Mapped[Loan] = relationship(back_populates="reviews")
    reviewer: Mapped[User] = relationship(foreign_keys=[reviewer_id])
    reviewee: Mapped[User] = relationship(foreign_keys=[reviewee_id])
