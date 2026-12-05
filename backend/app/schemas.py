"""Pydantic request/response schemas (the public API contract)."""

from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, model_validator

from app.models import ItemCondition, LoanStatus

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Neighbourhood = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=120)]
LongText = Annotated[str, StringConstraints(max_length=4000)]
ShortText = Annotated[str, StringConstraints(max_length=1000)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- Auth & users ----------


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: Name
    neighbourhood: Neighbourhood = ""


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserPublic(ORMModel):
    id: int
    full_name: str
    neighbourhood: str
    bio: str
    created_at: datetime


class UserMe(UserPublic):
    email: EmailStr


class UserProfile(UserPublic):
    average_rating: float | None
    review_count: int
    item_count: int


class UserUpdate(BaseModel):
    full_name: Name | None = None
    neighbourhood: Neighbourhood | None = None
    bio: ShortText | None = None


# ---------- Categories ----------


class CategoryOut(ORMModel):
    id: int
    name: str
    slug: str
    icon: str
    item_count: int = 0


# ---------- Items ----------


class ItemBase(BaseModel):
    title: Title
    description: LongText = ""
    category_id: int
    condition: ItemCondition = ItemCondition.good
    max_loan_days: int = Field(default=7, ge=1, le=60)
    is_available: bool = True


class ItemCreate(ItemBase):
    pass


class ItemUpdate(BaseModel):
    title: Title | None = None
    description: LongText | None = None
    category_id: int | None = None
    condition: ItemCondition | None = None
    max_loan_days: int | None = Field(default=None, ge=1, le=60)
    is_available: bool | None = None


class ItemOut(ORMModel):
    id: int
    title: str
    description: str
    condition: ItemCondition
    max_loan_days: int
    is_available: bool
    created_at: datetime
    updated_at: datetime
    owner: UserPublic
    category: CategoryOut


class ItemPage(BaseModel):
    items: list[ItemOut]
    total: int
    page: int
    size: int


class BookedRange(BaseModel):
    start_date: date
    end_date: date
    status: LoanStatus


# ---------- Loans ----------


class LoanCreate(BaseModel):
    item_id: int
    start_date: date
    end_date: date
    message: ShortText = ""

    @model_validator(mode="after")
    def check_dates(self) -> "LoanCreate":
        if self.end_date < self.start_date:
            raise ValueError("end_date must be on or after start_date")
        return self


class LoanItemSummary(ORMModel):
    id: int
    title: str
    owner: UserPublic
    category: CategoryOut


class LoanOut(ORMModel):
    id: int
    status: LoanStatus
    start_date: date
    end_date: date
    message: str
    is_overdue: bool
    created_at: datetime
    decided_at: datetime | None
    picked_up_at: datetime | None
    returned_at: datetime | None
    item: LoanItemSummary
    borrower: UserPublic
    reviewed_by_me: bool = False


# ---------- Reviews ----------


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: ShortText = ""


class ReviewOut(ORMModel):
    id: int
    loan_id: int
    rating: int
    comment: str
    created_at: datetime
    reviewer: UserPublic
    reviewee: UserPublic


# ---------- Dashboard ----------


class DashboardOut(BaseModel):
    items_listed: int
    items_lent_now: int
    items_borrowed_now: int
    pending_requests_to_me: int
    my_pending_requests: int
    overdue_to_return: int
    overdue_from_others: int
    completed_loans: int


class Message(BaseModel):
    detail: str
