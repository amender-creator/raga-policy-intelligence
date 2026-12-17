# Raga — Policy Intelligence

A locally hosted question-answering workspace for policy documents. Raga combines hybrid retrieval (BM25 + dense vectors), cross-encoder reranking, and a local Ollama model to produce grounded answers with source references.

> Raga answers only from the documents you index. The included sample text is illustrative and is not an insurance policy or financial advice.

## Highlights

- React chat workspace with saved conversations and source chips
- FastAPI service with request validation, health endpoint, and OpenAPI docs
- ChromaDB persistent vector storage, BGE-M3 embeddings, BM25 + dense retrieval, and BGE reranking
- Local Ollama generation; no hosted LLM API key is required
- Docker Compose deployment with persistent data and frontend API proxy

## Architecture

```text
Browser → React / Nginx → FastAPI → hybrid retrieval → ChromaDB
                                      └──────────────→ Ollama
```

## Requirements

- Python 3.11
- Node.js 22 and npm
- Ollama, with the configured model pulled locally
- Docker Desktop (optional, for Compose)

The first backend request downloads the embedding and reranking models if they are not cached. Model files and indexed data are kept outside Git.

## Quick start (local development)

1. Install and start Ollama, then pull the default generation model:

   ```bash
   ollama pull phi4-mini
   ```

2. Prepare the backend environment:

   ```bash
   cd backend
   python -m venv .venv
   # Windows PowerShell: .venv\Scripts\Activate.ps1
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn main:app --reload --port 8000
   ```

3. In another terminal, prepare the frontend:

   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

4. Open the Vite URL (normally `http://localhost:5173`). API documentation is at `http://localhost:8000/docs`.

## Add your documents

Place UTF-8 `.txt` files in `data/clean_txts/`. For PDFs, first extract their text with a tool appropriate for your documents, then review the output before indexing. Index or refresh the Chroma collection with:

```bash
cd backend
python ingest.py
```

You can also pass a text file or directory: `python ingest.py ../data/clean_txts`. Re-indexing a source replaces its prior chunks, including chunks removed from a shortened document. Source filenames are shown in citations. Keep only documents you are authorized to process, and do not commit private policy files.

## Docker Compose

Copy `.env.example` to `.env`, pull the Ollama model on the host, then run:

```bash
ollama pull phi4-mini
docker compose up --build
```

Open `http://localhost:3000`. Put text files in `data/clean_txts/` and run ingestion inside the backend container:

```bash
docker compose exec backend python ingest.py
```

The Compose stack uses host Ollama at `http://host.docker.internal:11434`. Set `OLLAMA_HOST` in `.env` if it runs elsewhere. Persistent Chroma data is stored under `data/chroma_db/`.

## Publish to GitHub

This folder is a standalone Git repository. After creating an empty repository on GitHub, connect it and push:

```bash
git remote add origin https://github.com/YOUR-USERNAME/raga-policy-intelligence.git
git push -u origin main
```

Do not upload private policy files, local model files, `.env` credentials, or the Chroma index.
## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `OLLAMA_HOST` | `http://localhost:11434` locally | Ollama server URL |
| `OLLAMA_MODEL` | `phi4-mini` | Local generation model |
| `RAGA_CHROMA_PATH` | `backend/chroma_db` | Chroma persistence directory |
| `RAGA_DOCUMENTS_DIR` | `data/clean_txts` | Source text directory |
| `RAGA_EMBEDDING_MODEL` | `BAAI/bge-m3` | Dense embedding model |
| `RAGA_USE_FP16` | `false` | Enable half precision where supported |
| `CORS_ORIGINS` | local Vite and port 3000 | Comma-separated browser origins |
| `VITE_API_BASE_URL` | empty (same origin) | Optional frontend API base URL |

## API

- `GET /api/health` — lightweight service health
- `POST /api/chat` — accepts `{ "query": "..." }` and returns an answer, source filenames, and refusal status
- `GET /docs` — interactive API reference

The health endpoint checks that the HTTP service is running; it does not guarantee that Ollama is reachable or documents are indexed. The first answer can take longer while local ML models load.

## Repository layout

```text
backend/       FastAPI API, retrieval, vector store, ingestion
frontend/      React + Vite client and Nginx config
data/          Small illustrative text; local index is ignored by Git
```

## Development

```bash
cd frontend && npm run lint && npm run build
```

Contributions should keep model artifacts, credentials, local indexes, and private source documents out of version control. See `.gitignore` for excluded local data.
