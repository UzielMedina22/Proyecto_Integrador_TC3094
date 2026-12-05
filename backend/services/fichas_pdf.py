import io
from pathlib import Path
import chromadb
import httpx
from pypdf import PdfReader
from config import OLLAMA_URL


BACKEND = Path(__file__).resolve().parent.parent
CHROMA_PATH = BACKEND / ".chroma"
COLLECTION_NAME = "fichas_tecnicas"
EMBED_MODEL = "embeddinggemma"


def _obtener_embeddings(textos: list[str]) -> list[list[float]]:
    """Genera embeddings en Ollama para una lista de textos."""
    vectores = []
    try:
        with httpx.Client(base_url=OLLAMA_URL, timeout=180.0) as client:
            for start in range(0, len(textos), 16):
                response = client.post(
                    "/api/embed",
                    json={"model": EMBED_MODEL, "input": textos[start:start + 16]},
                )
                response.raise_for_status()
                vectores.extend(response.json()["embeddings"])
    except httpx.ConnectError as error:
        raise RuntimeError(
            "No se pude conectar con el modelo para procesar el PDF. Verifica que Ollama esté encendido."
        ) from error
    except httpx.TimeoutException as error:
        raise RuntimeError(
            "Ollama tardó demasiado en generar los embeddings del PDF."
        ) from error
    except httpx.HTTPStatusError as error:
        raise RuntimeError(
            f"Ollama devolvió un error al procesar el PDF: {error.response.text}"
        ) from error
    return vectores


def indexar_pdf_en_chroma(nombre_archivo: str, archivo: io.BytesIO) -> dict:
    """Extrae texto por página de un PDF, genera embeddings y los guarda en ChromaDB."""
    try:
        reader = PdfReader(archivo)
    except Exception as error:
        raise ValueError(f'No se pudo leer el archivo PDF "{nombre_archivo}": {error}') from error

    total_paginas = len(reader.pages)
    if total_paginas == 0:
        raise ValueError(f'El archivo PDF "{nombre_archivo}" no tiene páginas.')

    documents = []
    metadatas = []

    for page_number, page in enumerate(reader.pages, start=1):
        words = (page.extract_text() or "").split()
        if not words:
            continue

        # Fragmentos de hasta 150 palabras con solapamiento de 25 palabras.
        for start in range(0, len(words), 125):
            end = start + 150
            documents.append(" ".join(words[start:end]))
            metadatas.append({"file": nombre_archivo, "page": page_number})
            if end >= len(words):
                break

    if not documents:
        raise ValueError(
            f'El PDF "{nombre_archivo}" no contiene texto extraíble (puede ser una imagen escaneada).'
        )

    vectors = _obtener_embeddings(documents)

    db = chromadb.PersistentClient(path=str(CHROMA_PATH))
    collection = db.get_or_create_collection(COLLECTION_NAME, embedding_function=None)

    # Reemplazar fragmentos previos de este mismo archivo si ya existía.
    collection.delete(where={"file": nombre_archivo})

    ids = [f"{nombre_archivo}::chunk_{idx}" for idx in range(len(documents))]
    collection.upsert(
        ids=ids,
        documents=documents,
        metadatas=metadatas,
        embeddings=vectors,
    )

    return {
        "fuente": nombre_archivo,
        "total_paginas": total_paginas,
        "fragmentos_indexados": len(documents),
    }


def consultar_fichas_pdf(pregunta: str, n_results: int = 4) -> dict:
    """Busca los fragmentos más relevantes en las fichas técnicas PDF indexadas."""
    if not CHROMA_PATH.is_dir():
        return {
            "error": (
                "No hay fichas técnicas PDF cargadas todavía. "
                "Solicita al usuario que cargue un archivo PDF primero."
            )
        }

    db = chromadb.PersistentClient(path=str(CHROMA_PATH))
    
    try:
        collection = db.get_collection(COLLECTION_NAME, embedding_function=None)
    except Exception:
        return {
            "error": (
                "No hay fichas técnicas PDF indexadas todavía. "
                "Solicita al usuario que cargue un archivo PDF primero."
            )
        }

    fragment_count = collection.count()
    
    if fragment_count == 0:
        return {
            "error": (
                "El índice de fichas técnicas PDF está vacío. "
                "Solicita al usuario que cargue un archivo PDF primero."
            )
        }

    query_embedding = _obtener_embeddings([pregunta])
    results = collection.query(
        query_embeddings=query_embedding,
        n_results=min(n_results, fragment_count),
        include=["documents", "metadatas"],
    )
    
    fragments = results["documents"][0] if results.get("documents") else []
    sources = results["metadatas"][0] if results.get("metadatas") else []
    
    extractos = [
        {
            "numero": idx,
            "archivo": source.get("file"),
            "pagina": source.get("page"),
            "contenido": fragment,
        }
        for idx, (fragment, source) in enumerate(zip(fragments, sources), start=1)
    ]

    return {
        "pregunta": pregunta,
        "total_extractos": len(extractos),
        "extractos": extractos,
    }
