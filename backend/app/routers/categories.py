"""Item categories (seeded reference data)."""

from fastapi import APIRouter
from sqlalchemy import func, select

from app.deps import DbSession
from app.models import Category, Item
from app.schemas import CategoryOut

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryOut])
def list_categories(db: DbSession) -> list[CategoryOut]:
    stmt = (
        select(Category, func.count(Item.id))
        .outerjoin(Item, Item.category_id == Category.id)
        .group_by(Category.id)
        .order_by(Category.name)
    )
    return [
        CategoryOut(id=c.id, name=c.name, slug=c.slug, icon=c.icon, item_count=n)
        for c, n in db.execute(stmt)
    ]
