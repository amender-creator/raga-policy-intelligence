# API contract

## `POST /api/chat`

Request body:

```json
{ "query": "What benefits are payable at maturity?" }
```

The query must contain at least 3 and at most 2,000 characters. A successful response is:

```json
{
  "answer": "...",
  "sources": ["policy-name.txt"],
  "refused": false
}
```

The assistant is instructed to answer only from retrieved context and to refuse unsupported questions. `sources` contains unique document filenames represented among the retrieved chunks. A `503` response indicates that a local dependency (model runtime or document index) is unavailable. `GET /api/health` reports HTTP service availability only.
