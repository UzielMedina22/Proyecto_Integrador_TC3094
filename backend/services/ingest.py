from pathlib import Path
import chromadb
import httpx
from pypdf import PdfReader


backend = Path(__file__).resolve().parent
pdf_files = sorted((backend / "data").glob("*.pdf"))

if not pdf_files:
    raise SystemExit("No encontré archivos PDF en backend/data.")

documents = []
metadata = []

for pdf_file in pdf_files:
    for page_number, page in enumerate(PdfReader(pdf_file).pages, start=1):
        words = (page.extract_text() or "").split()

        if not words:
            print(f"Sin texto extraíble: {pdf_file.name}, página {page_number}")
            continue

        # Cada fragmento tiene hasta 150 palabras y comparte 25 con el siguiente.
        for start in range(0, len(words), 125):
            end = start + 150
            documents.append(" ".join(words[start:end]))
            metadata.append({"file": pdf_file.name, "page": page_number})

            if end >= len(words):
                break

if not documents:
    raise SystemExit("Ningún PDF tenía texto extraíble.")

vectors = []
with httpx.Client(timeout=120.0) as client:
    for start in range(0, len(documents), 16):
        response = client.post(
            "http://127.0.0.1:11434/api/embed",
            json={"model": "embeddinggemma", "input": documents[start:start + 16]},
        )
        response.raise_for_status()
        vectors.extend(response.json()["embeddings"])

db = chromadb.PersistentClient(path=str(backend / ".chroma"))
collection = db.get_or_create_collection("fichas_tecnicas", embedding_function=None)

ids = [str(index) for index in range(len(documents))]
previous_ids = set(collection.get(include=[])["ids"])

collection.upsert(
    ids=ids,
    documents=documents,
    metadatas=metadata,
    embeddings=vectors,
)

stale_ids = previous_ids.difference(ids)
if stale_ids:
    collection.delete(ids=sorted(stale_ids))

print(f"Fragmentos indexados: {collection.count()}")