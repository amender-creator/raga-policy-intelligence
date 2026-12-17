"""HTTP API for the grounded policy assistant."""

import logging
import os
from functools import lru_cache

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Raga Policy Assistant API",
    description="Grounded question answering over your policy documents.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

origins = [origin.strip() for origin in os.getenv(
    "CORS_ORIGINS", "http://localhost:5173,http://localhost:3000"
).split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


class ChatRequest(BaseModel):
    query: str = Field(min_length=3, max_length=2000, description="Question about the indexed documents")


class ChatResponse(BaseModel):
    answer: str
    sources: list[str]
    refused: bool


@lru_cache(maxsize=1)
def _answerer():
    # Delay loading ML dependencies until the first question. This keeps health
    # checks and API schema available while models initialize.
    from melody import generate_answer

    return generate_answer


@app.get("/api/health", tags=["operations"])
def health():
    return {"status": "ok", "service": "raga-policy-assistant"}


@app.post("/api/chat", response_model=ChatResponse, tags=["chat"])
def chat(request: ChatRequest) -> ChatResponse:
    query = request.query.strip()
    if len(query) < 3:
        raise HTTPException(status_code=422, detail="Please enter a question with at least 3 characters.")
    try:
        result = _answerer()(query)
    except Exception as exc:
        logger.exception("Question answering failed")
        raise HTTPException(
            status_code=503,
            detail="The assistant is not ready. Check that the document index, model dependencies, and Ollama service are available.",
        ) from exc
    # The model can retrieve several chunks from a single source. Present a
    # compact, stable citation list to clients.
    sources = list(dict.fromkeys(str(source) for source in result.get("sources", [])))
    return ChatResponse(
        answer=str(result.get("answer", "")),
        sources=sources,
        refused=bool(result.get("refused", False)),
    )
