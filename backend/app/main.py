"""FastAPI application entrypoint."""

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.config import get_settings
from app.db import engine
from app.routers import auth, categories, dashboard, items, loans, users
from app.services.loans import LoanError

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description=(
        "LendLoop lets neighbours lend and borrow tools and everyday things. "
        "Authenticate with `POST /api/auth/login` and send the token as `Authorization: Bearer`."
    ),
    openapi_url="/api/openapi.json",
    docs_url="/api/docs",
    swagger_ui_oauth2_redirect_url="/api/docs/oauth2-redirect",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(LoanError)
def handle_loan_error(_: Request, exc: LoanError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.get("/api/health", tags=["meta"])
def health() -> dict[str, str]:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"status": "ok"}


ROUTERS = (auth, users, categories, items, loans, dashboard)
for module in ROUTERS:
    app.include_router(module.router, prefix="/api")
