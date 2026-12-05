"""Item listing, search and CRUD."""

from datetime import date

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload

from app.deps import CurrentUser, DbSession
from app.models import BLOCKING_STATUSES, OPEN_STATUSES, Category, Item, Loan
from app.schemas import BookedRange, ItemCreate, ItemOut, ItemPage, ItemUpdate

router = APIRouter(prefix="/items", tags=["items"])


def _get_item(db: DbSession, item_id: int) -> Item:
    item = db.get(Item, item_id, options=[selectinload(Item.owner), selectinload(Item.category)])
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Item not found")
    return item


def _ensure_category(db: DbSession, category_id: int) -> None:
    if db.get(Category, category_id) is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Unknown category_id")


@router.get("", response_model=ItemPage)
def list_items(
    db: DbSession,
    q: str | None = Query(default=None, max_length=100, description="Search title/description"),
    category: str | None = Query(default=None, description="Category slug"),
    owner_id: int | None = None,
    available: bool | None = None,
    page: int = Query(default=1, ge=1),
    size: int = Query(default=12, ge=1, le=50),
) -> ItemPage:
    stmt = select(Item).options(selectinload(Item.owner), selectinload(Item.category))
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(Item.title.ilike(like), Item.description.ilike(like)))
    if category:
        stmt = stmt.join(Item.category).where(Category.slug == category)
    if owner_id is not None:
        stmt = stmt.where(Item.owner_id == owner_id)
    if available is not None:
        stmt = stmt.where(Item.is_available == available)

    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    rows = db.scalars(
        stmt.order_by(Item.created_at.desc(), Item.id.desc()).offset((page - 1) * size).limit(size)
    )
    return ItemPage(items=list(rows), total=total, page=page, size=size)


@router.post("", response_model=ItemOut, status_code=status.HTTP_201_CREATED)
def create_item(payload: ItemCreate, user: CurrentUser, db: DbSession) -> Item:
    _ensure_category(db, payload.category_id)
    item = Item(owner_id=user.id, **payload.model_dump())
    db.add(item)
    db.commit()
    return _get_item(db, item.id)


@router.get("/{item_id}", response_model=ItemOut)
def get_item(item_id: int, db: DbSession) -> Item:
    return _get_item(db, item_id)


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(item_id: int, payload: ItemUpdate, user: CurrentUser, db: DbSession) -> Item:
    item = _get_item(db, item_id)
    if item.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the owner can edit this item")
    data = payload.model_dump(exclude_unset=True, exclude_none=True)
    if "category_id" in data:
        _ensure_category(db, data["category_id"])
    for field, value in data.items():
        setattr(item, field, value)
    db.commit()
    return _get_item(db, item_id)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(item_id: int, user: CurrentUser, db: DbSession) -> Response:
    item = _get_item(db, item_id)
    if item.owner_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only the owner can delete this item")
    open_loan = db.scalar(
        select(Loan.id).where(Loan.item_id == item_id, Loan.status.in_(OPEN_STATUSES)).limit(1)
    )
    if open_loan:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "This item has open loan requests. Resolve them before deleting it.",
        )
    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{item_id}/availability", response_model=list[BookedRange])
def item_availability(item_id: int, db: DbSession) -> list[BookedRange]:
    _get_item(db, item_id)
    stmt = (
        select(Loan)
        .where(
            Loan.item_id == item_id,
            Loan.status.in_(BLOCKING_STATUSES),
            Loan.end_date >= date.today(),
        )
        .order_by(Loan.start_date)
    )
    return [
        BookedRange(start_date=loan.start_date, end_date=loan.end_date, status=loan.status)
        for loan in db.scalars(stmt)
    ]
