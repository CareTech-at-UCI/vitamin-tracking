from fastapi import FastAPI, Request
from fastapi.exception_handlers import http_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

from app.api.core.config import get_settings
from app.api.core.security import RequestLimits
from app.api.v1.router import router as v1_router

app = FastAPI()
settings = get_settings()
app.add_middleware(RequestLimits)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(HTTPException)
async def safe_http_error(request: Request, exc: HTTPException):
    # Database and upstream exceptions may include queries or personal data.
    if exc.status_code >= 500:
        return JSONResponse({"detail": "Unable to complete the request."}, exc.status_code)
    return await http_exception_handler(request, exc)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    errors = [{"loc": e["loc"], "type": e["type"]} for e in exc.errors()]
    return JSONResponse({"detail": errors}, 422)


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(v1_router, prefix="/api/v1")
