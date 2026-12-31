"""Process-local request limits. Use shared limits at the gateway for multiple workers."""

from threading import Lock
from time import monotonic

from cachetools import TTLCache
from fastapi import HTTPException
from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.api.deps.auth import CurrentUserId

MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_BODY_BYTES = MAX_IMAGE_BYTES + 128 * 1024


class MinuteLimit:
    """Bound both the number of keys retained and requests per fixed window."""

    def __init__(self, limit: int):
        self.limit = limit
        self.counts = TTLCache(maxsize=10000, ttl=60)
        self.lock = Lock()

    def allow(self, key: str) -> bool:
        window = int(monotonic() // 60)
        with self.lock:
            count = self.counts.get((key, window), 0)
            if count >= self.limit:
                return False
            self.counts[key, window] = count + 1
            return True


scan_limit = MinuteLimit(12)


def limit_scan(current: CurrentUserId) -> None:
    if not scan_limit.allow(current):
        raise HTTPException(429, "Too many scans. Try again later.", headers={"Retry-After": "60"})


class RequestLimits:
    def __init__(self, app: ASGIApp):
        self.app = app
        self.requests = MinuteLimit(180)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            await self.app(scope, receive, send)
            return

        client = scope.get("client")
        if client and not self.requests.allow(client[0]):
            await JSONResponse({"detail": "Too many requests."}, 429, headers={"Retry-After": "60"})(
                scope, receive, send
            )
            return

        length = Headers(scope=scope).get("content-length")
        if length and (not length.isdecimal() or len(length) > 10 or int(length) > MAX_BODY_BYTES):
            await JSONResponse({"detail": "Request too large."}, 413)(scope, receive, send)
            return

        size = 0

        async def limited_receive() -> Message:
            nonlocal size
            message = await receive()
            size += len(message.get("body", b""))
            if size > MAX_BODY_BYTES:
                raise HTTPException(413, "Request too large.")
            return message

        async def private_send(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)["Cache-Control"] = "private, no-store"
            await send(message)

        await self.app(scope, limited_receive, private_send)
