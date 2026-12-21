"""Vercel entry: FastAPI app + /api/health alias."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.main import app  # noqa: E402

@app.get("/api/health")
def api_health():
    return {"status": "ok", "pipeline": "backend.pipeline.analyse_students"}

class StripFunctionPrefix:
    """Map /api/index.py/... or /api/index/... back to the real route."""
    def __init__(self, inner): self.inner = inner
    async def __call__(self, scope, receive, send):
        if scope.get("type") in ("http", "websocket"):
            path = scope.get("path", "")
            for prefix in ("/api/index.py", "/api/index"):
                if path == prefix:
                    scope = dict(scope); scope["path"] = "/"; break
                if path.startswith(prefix + "/"):
                    scope = dict(scope); scope["path"] = path[len(prefix):]; break
        await self.inner(scope, receive, send)

app = StripFunctionPrefix(app)
