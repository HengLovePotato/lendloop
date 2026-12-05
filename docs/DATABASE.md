# Database design

LendLoop stores everything in PostgreSQL 16. The schema is defined in
[`backend/app/models.py`](../backend/app/models.py) (SQLAlchemy 2 typed models) and
versioned with Alembic in [`backend/alembic/versions/`](../backend/alembic/versions/).

## Entity–relationship diagram

```mermaid
erDiagram
    USERS ||--o{ ITEMS : "owns"
    CATEGORIES ||--o{ ITEMS : "classifies"
    ITEMS ||--o{ LOANS : "is lent in"
    USERS ||--o{ LOANS : "borrows"
    LOANS ||--o{ REVIEWS : "receives (max 2)"
    USERS ||--o{ REVIEWS : "writes"
    USERS ||--o{ REVIEWS : "is reviewed in"

    USERS {
        int id PK
        varchar email UK "unique, indexed"
        varchar full_name
        varchar password_hash "bcrypt"
        varchar neighbourhood
        text bio
        timestamptz created_at
        timestamptz updated_at
    }
    CATEGORIES {
        int id PK
        varchar name UK
        varchar slug UK "indexed"
        varchar icon
    }
    ITEMS {
        int id PK
        int owner_id FK "-> users.id, cascade"
        int category_id FK "-> categories.id, restrict"
        varchar title
        text description
        enum condition "new|good|fair|worn"
        bool is_available
        int max_loan_days "CHECK 1..60"
        timestamptz created_at
        timestamptz updated_at
    }
    LOANS {
        int id PK
        int item_id FK "-> items.id, cascade"
        int borrower_id FK "-> users.id, cascade"
        enum status "requested|approved|declined|cancelled|active|returned"
        date start_date
        date end_date "CHECK end >= start"
        text message
        timestamptz decided_at
        timestamptz picked_up_at
        timestamptz returned_at
        timestamptz created_at
        timestamptz updated_at
    }
    REVIEWS {
        int id PK
        int loan_id FK "-> loans.id"
        int reviewer_id FK "-> users.id"
        int reviewee_id FK "-> users.id, indexed"
        smallint rating "CHECK 1..5"
        text comment
        timestamptz created_at
    }
```

<sub>Source: [`diagrams/erd.mmd`](diagrams/erd.mmd) · Rendered: [`diagrams/erd.svg`](diagrams/erd.svg)</sub>

## Tables

### `users`
People in the neighbourhood. `email` is unique and compared case-insensitively
at the application layer (emails are stored lower-cased). Passwords are stored only
as bcrypt hashes.

### `categories`
Reference data (Tools, Garden, Kitchen, …) seeded by `python -m app.seed`.
`slug` is used in URLs and filters (`/api/items?category=tools`).

### `items`
Things a user is willing to lend.

| Column | Notes |
| --- | --- |
| `owner_id` | FK → `users.id`, `ON DELETE CASCADE` (deleting a user removes their listings). |
| `category_id` | FK → `categories.id`, `ON DELETE RESTRICT` (a category in use can't be deleted). |
| `condition` | PostgreSQL enum `item_condition`: `new`, `good`, `fair`, `worn`. |
| `is_available` | Owner's pause switch. Paused items are hidden from browse and can't be requested. |
| `max_loan_days` | `CHECK (max_loan_days BETWEEN 1 AND 60)`. Enforced again in the loan rules. |

### `loans`
A request to borrow an item for an inclusive date range, and its progress.

| Column | Notes |
| --- | --- |
| `status` | PostgreSQL enum `loan_status`. See the state machine in [ARCHITECTURE.md](ARCHITECTURE.md#loan-lifecycle). |
| `start_date`, `end_date` | `DATE`, inclusive. `CHECK (end_date >= start_date)`. |
| `decided_at`, `picked_up_at`, `returned_at` | Audit timestamps set by the matching transitions. |

"Overdue" is **derived** (`status = 'active' AND end_date < today`) rather than stored,
so it can never go stale.

### `reviews`
Each party can review the other once per returned loan:
`UNIQUE (loan_id, reviewer_id)` and `CHECK (rating BETWEEN 1 AND 5)`.
`reviewee_id` is stored (not derived) so profile ratings are a single indexed
aggregate: `SELECT avg(rating) FROM reviews WHERE reviewee_id = ?`.

## Indexes

| Index | Why |
| --- | --- |
| `ix_users_email` (unique) | Login lookup. |
| `ix_categories_slug` (unique) | Category filter. |
| `ix_items_owner_id` | "My items", profile pages, dashboard counts. |
| `ix_items_category_available (category_id, is_available)` | Browse filter. |
| `ix_loans_item_status (item_id, status)` | Overlap check on every request/approval. |
| `ix_loans_borrower_id` | "I'm borrowing" lists and dashboard. |
| `ix_reviews_reviewee_id` | Profile ratings. |

## Preventing double bookings

Two loans for the same item conflict when their date ranges overlap and at least one
is `approved` or `active`:

```sql
SELECT 1 FROM loans
WHERE item_id = :item
  AND status IN ('approved', 'active')
  AND start_date <= :end
  AND end_date   >= :start
LIMIT 1;
```

The check runs when a loan is requested **and** again when it is approved, because
several pending requests may overlap and only the first approval should win.
A future hardening step is a PostgreSQL exclusion constraint
(`EXCLUDE USING gist (item_id WITH =, daterange(start_date, end_date, '[]') WITH &&)
WHERE (status IN ('approved','active'))`) to guarantee this even under concurrent
approvals.

## Migrations

```bash
cd backend
alembic upgrade head                                 # apply
alembic revision --autogenerate -m "add item photos" # create after changing models.py
alembic downgrade -1                                 # roll back one step
```

CI applies every migration and rolls it back on each push, so broken downgrades are
caught early.
