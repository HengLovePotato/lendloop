"""Loan lifecycle rules.

State machine (see docs/diagrams/loan-state.mmd):

    requested --approve--> approved --pickup--> active --return--> returned
        |                    |
        |--decline--> declined
        |--cancel---> cancelled <--cancel--|

Only the item owner may approve / decline / mark pickup / confirm return.
Only the borrower may cancel a requested loan; either party may cancel an approved one.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime

from sqlalchemy import and_, select
from sqlalchemy.orm import Session

from app.models import BLOCKING_STATUSES, Item, Loan, LoanStatus, User


class LoanError(Exception):
    """A business-rule violation. `status_code` maps it to an HTTP response."""

    def __init__(self, detail: str, status_code: int = 400):
        super().__init__(detail)
        self.detail = detail
        self.status_code = status_code


@dataclass(frozen=True)
class Transition:
    source: tuple[LoanStatus, ...]
    target: LoanStatus
    actor: str  # "owner", "borrower" or "either"


TRANSITIONS: dict[str, Transition] = {
    "approve": Transition((LoanStatus.requested,), LoanStatus.approved, "owner"),
    "decline": Transition((LoanStatus.requested,), LoanStatus.declined, "owner"),
    "pickup": Transition((LoanStatus.approved,), LoanStatus.active, "owner"),
    "return": Transition((LoanStatus.active,), LoanStatus.returned, "owner"),
    "cancel": Transition(
        (LoanStatus.requested, LoanStatus.approved), LoanStatus.cancelled, "either"
    ),
}


def _now() -> datetime:
    return datetime.now(UTC)


def has_overlap(
    db: Session, item_id: int, start: date, end: date, exclude_loan_id: int | None = None
) -> bool:
    """True if [start, end] overlaps an approved or active loan for the item."""
    stmt = select(Loan.id).where(
        and_(
            Loan.item_id == item_id,
            Loan.status.in_(BLOCKING_STATUSES),
            Loan.start_date <= end,
            Loan.end_date >= start,
        )
    )
    if exclude_loan_id is not None:
        stmt = stmt.where(Loan.id != exclude_loan_id)
    return db.execute(stmt.limit(1)).first() is not None


def request_loan(
    db: Session,
    borrower: User,
    item: Item,
    start: date,
    end: date,
    message: str = "",
    today: date | None = None,
) -> Loan:
    today = today or date.today()
    if item.owner_id == borrower.id:
        raise LoanError("You can't borrow your own item")
    if not item.is_available:
        raise LoanError("This item is not currently available for lending", 409)
    if start < today:
        raise LoanError("start_date can't be in the past")
    if end < start:
        raise LoanError("end_date must be on or after start_date")
    days = (end - start).days + 1
    if days > item.max_loan_days:
        raise LoanError(f"The owner allows loans of up to {item.max_loan_days} days")
    if has_overlap(db, item.id, start, end):
        raise LoanError("The item is already booked for some of those dates", 409)

    loan = Loan(
        item=item,
        borrower=borrower,
        start_date=start,
        end_date=end,
        message=message,
        status=LoanStatus.requested,
    )
    db.add(loan)
    db.commit()
    db.refresh(loan)
    return loan


def transition(db: Session, loan: Loan, action: str, actor: User) -> Loan:
    rule = TRANSITIONS.get(action)
    if rule is None:
        raise LoanError(f"Unknown action '{action}'", 404)

    is_owner = loan.item.owner_id == actor.id
    is_borrower = loan.borrower_id == actor.id
    if not (is_owner or is_borrower):
        raise LoanError("Loan not found", 404)

    allowed = {
        "owner": is_owner,
        "borrower": is_borrower,
        "either": is_owner or is_borrower,
    }[rule.actor]
    # Borrowers can cancel a pending request; once approved either side may cancel.
    if action == "cancel" and loan.status == LoanStatus.requested and not is_borrower:
        allowed = False
    if not allowed:
        raise LoanError("You are not allowed to perform this action", 403)

    if loan.status not in rule.source:
        raise LoanError(f"Can't {action} a loan that is {loan.status.value}", 409)

    if action == "approve" and has_overlap(
        db, loan.item_id, loan.start_date, loan.end_date, exclude_loan_id=loan.id
    ):
        raise LoanError("Another loan was already approved for overlapping dates", 409)

    loan.status = rule.target
    now = _now()
    if action in ("approve", "decline"):
        loan.decided_at = now
    elif action == "pickup":
        loan.picked_up_at = now
    elif action == "return":
        loan.returned_at = now

    db.commit()
    db.refresh(loan)
    return loan
