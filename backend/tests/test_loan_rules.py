"""Unit tests for the loan state machine (service layer, no HTTP)."""

from datetime import date, timedelta

import pytest

from app.models import Category, Item, LoanStatus, User
from app.services.loans import LoanError, request_loan, transition


@pytest.fixture
def world(db):
    cat = Category(name="Tools", slug="tools")
    owner = User(email="o@example.com", full_name="Owner", password_hash="x")
    borrower = User(email="b@example.com", full_name="Borrower", password_hash="x")
    other = User(email="c@example.com", full_name="Other", password_hash="x")
    item = Item(owner=owner, category=cat, title="Ladder", max_loan_days=3)
    db.add_all([cat, owner, borrower, other, item])
    db.commit()
    return {"owner": owner, "borrower": borrower, "other": other, "item": item}


def d(n: int) -> date:
    return date.today() + timedelta(days=n)


def test_happy_path_through_all_states(db, world):
    loan = request_loan(db, world["borrower"], world["item"], d(1), d(2))
    assert loan.status == LoanStatus.requested
    for action, expected in [
        ("approve", LoanStatus.approved),
        ("pickup", LoanStatus.active),
        ("return", LoanStatus.returned),
    ]:
        loan = transition(db, loan, action, world["owner"])
        assert loan.status == expected
    assert loan.decided_at and loan.picked_up_at and loan.returned_at


@pytest.mark.parametrize(
    "start,end,msg",
    [
        (-1, 1, "past"),
        (1, 5, "up to 3 days"),
    ],
)
def test_invalid_dates_are_rejected(db, world, start, end, msg):
    with pytest.raises(LoanError, match=msg):
        request_loan(db, world["borrower"], world["item"], d(start), d(end))


def test_cannot_borrow_own_item(db, world):
    with pytest.raises(LoanError, match="own item"):
        request_loan(db, world["owner"], world["item"], d(1), d(1))


def test_unavailable_item_is_rejected(db, world):
    world["item"].is_available = False
    db.commit()
    with pytest.raises(LoanError) as exc:
        request_loan(db, world["borrower"], world["item"], d(1), d(1))
    assert exc.value.status_code == 409


def test_overlapping_approved_loan_blocks_new_requests(db, world):
    first = request_loan(db, world["borrower"], world["item"], d(2), d(4))
    transition(db, first, "approve", world["owner"])
    with pytest.raises(LoanError, match="already booked"):
        request_loan(db, world["other"], world["item"], d(4), d(5))
    # Adjacent dates are fine.
    ok = request_loan(db, world["other"], world["item"], d(5), d(6))
    assert ok.status == LoanStatus.requested


def test_cannot_approve_two_overlapping_requests(db, world):
    a = request_loan(db, world["borrower"], world["item"], d(1), d(2))
    b = request_loan(db, world["other"], world["item"], d(2), d(3))
    transition(db, a, "approve", world["owner"])
    with pytest.raises(LoanError, match="overlapping"):
        transition(db, b, "approve", world["owner"])


def test_only_owner_can_approve(db, world):
    loan = request_loan(db, world["borrower"], world["item"], d(1), d(1))
    with pytest.raises(LoanError) as exc:
        transition(db, loan, "approve", world["borrower"])
    assert exc.value.status_code == 403


def test_strangers_get_not_found(db, world):
    loan = request_loan(db, world["borrower"], world["item"], d(1), d(1))
    with pytest.raises(LoanError) as exc:
        transition(db, loan, "cancel", world["other"])
    assert exc.value.status_code == 404


def test_owner_cannot_cancel_pending_request_but_can_cancel_approved(db, world):
    loan = request_loan(db, world["borrower"], world["item"], d(1), d(1))
    with pytest.raises(LoanError):
        transition(db, loan, "cancel", world["owner"])
    transition(db, loan, "approve", world["owner"])
    loan = transition(db, loan, "cancel", world["owner"])
    assert loan.status == LoanStatus.cancelled


def test_illegal_transition_returns_conflict(db, world):
    loan = request_loan(db, world["borrower"], world["item"], d(1), d(1))
    with pytest.raises(LoanError) as exc:
        transition(db, loan, "return", world["owner"])
    assert exc.value.status_code == 409


def test_overdue_flag(db, world):
    loan = request_loan(db, world["borrower"], world["item"], d(0), d(0))
    transition(db, loan, "approve", world["owner"])
    transition(db, loan, "pickup", world["owner"])
    assert not loan.is_overdue
    loan.end_date = d(-1)
    loan.start_date = d(-2)
    db.commit()
    assert loan.is_overdue
