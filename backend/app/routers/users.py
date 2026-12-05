"""User profiles and reviews."""

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import func, select

from app.deps import CurrentUser, DbSession
from app.models import Item, Review, User
from app.schemas import ReviewOut, UserMe, UserProfile, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


@router.patch("/me", response_model=UserMe)
def update_me(payload: UserUpdate, user: CurrentUser, db: DbSession) -> User:
    for field, value in payload.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@router.get("/{user_id}", response_model=UserProfile)
def get_profile(user_id: int, db: DbSession) -> UserProfile:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    avg, count = db.execute(
        select(func.avg(Review.rating), func.count(Review.id)).where(Review.reviewee_id == user_id)
    ).one()
    item_count = db.scalar(select(func.count(Item.id)).where(Item.owner_id == user_id)) or 0
    return UserProfile(
        id=user.id,
        full_name=user.full_name,
        neighbourhood=user.neighbourhood,
        bio=user.bio,
        created_at=user.created_at,
        average_rating=round(float(avg), 2) if avg is not None else None,
        review_count=count,
        item_count=item_count,
    )


@router.get("/{user_id}/reviews", response_model=list[ReviewOut])
def list_reviews(user_id: int, db: DbSession) -> list[Review]:
    if db.get(User, user_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")
    stmt = select(Review).where(Review.reviewee_id == user_id).order_by(Review.created_at.desc())
    return list(db.scalars(stmt))
