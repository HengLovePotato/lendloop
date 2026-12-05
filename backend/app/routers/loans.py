"""Borrowing workflow: request, approve/decline, pickup, return, cancel, review."""

from typing import Literal

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import selectinload

from app.deps import CurrentUser, DbSession
from app.models import Item, Loan, LoanStatus, Review, User
from app.schemas import LoanCreate, LoanOut, ReviewCreate, ReviewOut
from app.services import loans as loan_service

router = APIRouter(prefix="/loans", tags=["loans"])

LOAN_OPTIONS = [
    selectinload(Loan.item).selectinload(Item.owner),
    selectinload(Loan.item).selectinload(Item.category),
    selectinload(Loan.borrower),
    selectinload(Loan.reviews),
]


def _serialize(loan: Loan, me: User) -> LoanOut:
    out = LoanOut.model_validate(loan)
    out.reviewed_by_me = any(r.reviewer_id == me.id for r in loan.reviews)
    return out


def _get_visible_loan(db: DbSession, loan_id: int, user: User) -> Loan:
    loan = db.get(Loan, loan_id, options=LOAN_OPTIONS)
    if loan is None or user.id not in (loan.borrower_id, loan.item.owner_id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Loan not found")
    return loan


@router.post("", response_model=LoanOut, status_code=status.HTTP_201_CREATED)
def create_loan(payload: LoanCreate, user: CurrentUser, db: DbSession) -> LoanOut:
    item = db.get(Item, payload.item_id)
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Item not found")
    loan = loan_service.request_loan(
        db, user, item, payload.start_date, payload.end_date, payload.message
    )
    return _serialize(_get_visible_loan(db, loan.id, user), user)


@router.get("", response_model=list[LoanOut])
def list_loans(
    user: CurrentUser,
    db: DbSession,
    role: Literal["borrower", "lender", "all"] = Query(default="all"),
    status_filter: LoanStatus | None = Query(default=None, alias="status"),
) -> list[LoanOut]:
    stmt = select(Loan).join(Loan.item).options(*LOAN_OPTIONS)
    if role == "borrower":
        stmt = stmt.where(Loan.borrower_id == user.id)
    elif role == "lender":
        stmt = stmt.where(Item.owner_id == user.id)
    else:
        stmt = stmt.where(or_(Loan.borrower_id == user.id, Item.owner_id == user.id))
    if status_filter is not None:
        stmt = stmt.where(Loan.status == status_filter)
    loans = db.scalars(stmt.order_by(Loan.created_at.desc(), Loan.id.desc()))
    return [_serialize(loan, user) for loan in loans]


@router.get("/{loan_id}", response_model=LoanOut)
def get_loan(loan_id: int, user: CurrentUser, db: DbSession) -> LoanOut:
    return _serialize(_get_visible_loan(db, loan_id, user), user)


@router.post("/{loan_id}/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def review_loan(loan_id: int, payload: ReviewCreate, user: CurrentUser, db: DbSession) -> Review:
    loan = _get_visible_loan(db, loan_id, user)
    if loan.status != LoanStatus.returned:
        raise HTTPException(status.HTTP_409_CONFLICT, "You can review a loan once it's returned")
    if any(r.reviewer_id == user.id for r in loan.reviews):
        raise HTTPException(status.HTTP_409_CONFLICT, "You already reviewed this loan")
    reviewee_id = loan.item.owner_id if user.id == loan.borrower_id else loan.borrower_id
    review = Review(
        loan_id=loan.id,
        reviewer_id=user.id,
        reviewee_id=reviewee_id,
        rating=payload.rating,
        comment=payload.comment,
    )
    db.add(review)
    db.commit()
    return db.get(
        Review, review.id, options=[selectinload(Review.reviewer), selectinload(Review.reviewee)]
    )


# Declared after /reviews so that path isn't captured by {action}.
@router.post("/{loan_id}/{action}", response_model=LoanOut)
def act_on_loan(
    loan_id: int,
    action: Literal["approve", "decline", "pickup", "return", "cancel"],
    user: CurrentUser,
    db: DbSession,
) -> LoanOut:
    loan = _get_visible_loan(db, loan_id, user)
    loan_service.transition(db, loan, action, user)
    return _serialize(_get_visible_loan(db, loan_id, user), user)
