# API reference

The LendLoop API is a JSON REST API served under `/api`.

- **Interactive docs (Swagger UI):** `http://localhost:8000/api/docs` (or `:8080/api/docs` via Docker)
- **ReDoc:** `/api/redoc`
- **OpenAPI 3.1 spec:** [`openapi.yaml`](openapi.yaml) — regenerate with
  `cd backend && python -m scripts.export_openapi`

## Conventions

| Topic | Convention |
| --- | --- |
| Auth | `Authorization: Bearer <token>` from `/auth/register` or `/auth/login`. Tokens expire after 24 h. |
| Dates | `YYYY-MM-DD` for loan dates (inclusive); ISO 8601 UTC timestamps elsewhere. |
| Errors | `{"detail": "Human readable message"}`; validation errors (`422`) return FastAPI's list of `{loc, msg, type}`. |
| Pagination | `?page=1&size=12` (max 50). Responses include `total`, `page`, `size`. |
| Privacy | Resources you can't see return `404`, not `403`. |

### Status codes

| Code | Meaning |
| --- | --- |
| `200` / `201` / `204` | OK / created / deleted |
| `400` | Business rule broken (e.g. borrowing your own item, loan longer than allowed) |
| `401` | Missing, invalid or expired token; wrong password |
| `403` | Authenticated but not allowed (e.g. editing someone else's item) |
| `404` | Not found or not visible to you |
| `409` | Conflict with current state (double booking, illegal status transition, duplicate review/email) |
| `422` | Request body/query failed validation |

## Endpoints

### Auth

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | — | Create an account, returns a token |
| `POST` | `/auth/login` | — | Exchange email + password for a token |
| `GET` | `/auth/me` | ✓ | Current user (includes email) |

### Users

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `PATCH` | `/users/me` | ✓ | Update name, neighbourhood, bio |
| `GET` | `/users/{id}` | — | Public profile with average rating, review and item counts |
| `GET` | `/users/{id}/reviews` | — | Reviews received, newest first |

### Categories & items

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/categories` | — | All categories with item counts |
| `GET` | `/items` | — | Search/list. Query: `q`, `category` (slug), `owner_id`, `available`, `page`, `size` |
| `POST` | `/items` | ✓ | List a new item |
| `GET` | `/items/{id}` | — | Item detail with owner and category |
| `PATCH` | `/items/{id}` | owner | Partial update |
| `DELETE` | `/items/{id}` | owner | Delete (409 if it has open loans) |
| `GET` | `/items/{id}/availability` | — | Upcoming approved/active date ranges |

### Loans & reviews

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/loans` | ✓ | Request to borrow: `{item_id, start_date, end_date, message}` |
| `GET` | `/loans` | ✓ | Your loans. Query: `role=borrower\|lender\|all`, `status` |
| `GET` | `/loans/{id}` | party | Loan detail (`reviewed_by_me` tells the UI whether to show the review form) |
| `POST` | `/loans/{id}/approve` | owner | requested → approved |
| `POST` | `/loans/{id}/decline` | owner | requested → declined |
| `POST` | `/loans/{id}/pickup` | owner | approved → active |
| `POST` | `/loans/{id}/return` | owner | active → returned |
| `POST` | `/loans/{id}/cancel` | party | requested (borrower) or approved (either) → cancelled |
| `POST` | `/loans/{id}/reviews` | party | Review the other party after return: `{rating: 1-5, comment}` |

### Dashboard & health

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/dashboard` | ✓ | Counts: listed, lent now, borrowing now, pending in/out, overdue both ways, completed |
| `GET` | `/health` | — | Liveness + database connectivity |

## Example session (curl)

```bash
API=http://localhost:8000/api

# Log in as a demo user
TOKEN=$(curl -s -X POST $API/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"daniel@example.com","password":"lendloop123"}' | jq -r .access_token)

# Find a ladder
curl -s "$API/items?q=ladder" | jq '.items[] | {id, title, owner: .owner.full_name}'

# Ask to borrow item 3 for two days
curl -s -X POST $API/loans -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"item_id":3,"start_date":"2030-01-10","end_date":"2030-01-11","message":"Painting the hallway"}'

# Error example: asking for longer than the owner allows
# → 400 {"detail":"The owner allows loans of up to 3 days"}
```
