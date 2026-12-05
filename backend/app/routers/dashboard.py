"""Personal dashboard statistics."""

from datetime import date

from fastapi import APIRouter
from sqlalchemy import func, select

from app.deps import CurrentUser, DbSession
from app.models import Item, Loan, LoanStatus
from app.schemas import DashboardOut

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardOut)
def my_dashboard(user: CurrentUser, db: DbSession) -> DashboardOut:
    today = date.today()

    def count_lender(*conds) -> int:
        stmt = select(func.count(Loan.id)).join(Loan.item).where(Item.owner_id == user.id, *conds)
        return db.scalar(stmt) or 0

    def count_borrower(*conds) -> int:
        stmt = select(func.count(Loan.id)).where(Loan.borrower_id == user.id, *conds)
        return db.scalar(stmt) or 0

    active = Loan.status == LoanStatus.active
    return DashboardOut(
        items_listed=db.scalar(select(func.count(Item.id)).where(Item.owner_id == user.id)) or 0,
        items_lent_now=count_lender(active),
        items_borrowed_now=count_borrower(active),
        pending_requests_to_me=count_lender(Loan.status == LoanStatus.requested),
        my_pending_requests=count_borrower(Loan.status == LoanStatus.requested),
        overdue_to_return=count_borrower(active, Loan.end_date < today),
        overdue_from_others=count_lender(active, Loan.end_date < today),
        completed_loans=count_lender(Loan.status == LoanStatus.returned)
        + count_borrower(Loan.status == LoanStatus.returned),
    )
