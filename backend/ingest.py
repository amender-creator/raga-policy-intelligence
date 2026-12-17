"""Index UTF-8 text documents from data/clean_txts into ChromaDB."""

import argparse
import re
from pathlib import Path

from vector_store import CLEAN_DIR, collection, ingest_chunks


def chunk_text(text: str, size: int = 900, overlap: int = 120) -> list[str]:
    """Split text into readable, bounded chunks with a small overlap."""
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        return []
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            boundary = text.rfind(". ", start + size // 2, end)
            if boundary > start:
                end = boundary + 1
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return chunks


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", nargs="?", type=Path, default=CLEAN_DIR, help="File or directory of UTF-8 .txt documents")
    args = parser.parse_args()
    files = [args.path] if args.path.is_file() else sorted(args.path.rglob("*.txt"))
    files = [path for path in files if path.is_file() and path.suffix.lower() == ".txt"]
    if not files:
        parser.error(f"No .txt files found at {args.path}")

    chunks: list[str] = []
    sources: list[str] = []
    for path in files:
        pieces = chunk_text(path.read_text(encoding="utf-8"))
        chunks.extend(pieces)
        sources.extend([path.name] * len(pieces))
    if not chunks:
        parser.error("The selected documents contain no text to index")
    # Replace the previous index entries for these sources so removed or
    # shortened text does not leave stale chunks behind.
    collection.delete(where={"source": {"$in": sorted(set(sources))}})
    ingest_chunks(chunks, sources)
    print(f"Indexed {len(chunks)} chunks from {len(files)} document(s).")


if __name__ == "__main__":
    main()
