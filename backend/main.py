import time
import datetime
import io
from pathlib import Path
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from config import api_clients_list
from agent import generate_response
from models.prompt_models import ChatRoles, InputPrompt, UploadFileResponse
from states import estado_datos_sesion
from services.fichas_pdf import indexar_pdf_en_chroma
from services.reporte_inventario import generar_datos_reposicion, guardar_excel
from utils.tokens import estimate_text_tokens


# Extensiones de archivo soportadas e historial de conversación en memoria.
ALLOWED_EXCEL_EXTENSIONS = {".xlsx", ".xls"}
ALLOWED_PDF_EXTENSIONS = {".pdf"}

chat_history = []

# Inicialización de la aplicación FastAPI y configuración de CORS.
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_headers=["*"],
    allow_methods=["*"],
    allow_origins=api_clients_list,
)


# Ruta raíz.
@app.get("/")
async def root():
    return {"message": "Bienvenido a Stock Analytics AI."}


# Endpoint para la recepción y procesamiento de archivos Excel o PDF desde el frontend.
@app.post("/upload-file", response_model=UploadFileResponse)
async def upload_file(file: UploadFile = File(...)):
    """Valida el archivo recibido, procesa reportes Excel o indexa fichas técnicas PDF en ChromaDB."""
    file_name = file.filename or "archivo_sin_nombre"
    extension = Path(file_name).suffix.lower()

    if extension not in (ALLOWED_EXCEL_EXTENSIONS | ALLOWED_PDF_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail=(
                f'El archivo "{file_name}" no es compatible. '
                "Sube un archivo Excel (.xlsx, .xls) o una ficha técnica en PDF (.pdf)."
            ),
        )

    try:
        content = await file.read()
    finally:
        await file.close()
    
    if not content:
        raise HTTPException(
            status_code=400,
            detail=f'El archivo "{file_name}" está vacío. Selecciona un archivo válido.',
        )

    # Procesar archivo Excel y actualizar el reporte activo en la sesión.
    if extension in ALLOWED_EXCEL_EXTENSIONS:
        try:
            reporte = generar_datos_reposicion(nombre_archivo=file_name, archivo=io.BytesIO(content))
            guardar_excel(file_name, content)
        except (ValueError, KeyError, OSError, ImportError) as error:
            raise HTTPException(
                status_code=400,
                detail=f"No se pudo procesar el reporte Excel: {error}",
            ) from error

        estado_datos_sesion["reporte"] = reporte
        productos = reporte["productos"]
        total_alertas = sum(
            1 for p in productos if p.get("alerta") == "Revisar reposición"
        )

        return UploadFileResponse(
            message="Archivo Excel procesado correctamente.",
            file_name=reporte["fuente"],
            file_type="excel",
            fecha_corte=reporte["fecha_corte"],
            periodo_inicio=reporte["periodo_inicio"],
            periodo_fin=reporte["periodo_fin"],
            total_productos=len(productos),
            total_alertas_reposicion=total_alertas,
        )

    # Indexar ficha técnica PDF en ChromaDB y registrar sus metadatos en la sesión.
    try:
        resultado_pdf = indexar_pdf_en_chroma(
            nombre_archivo=file_name,
            archivo=io.BytesIO(content),
        )
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error)) from error
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    fichas_actuales = [
        f for f in estado_datos_sesion["fichas_pdf"] if f["file_name"] != file_name
    ]
    fichas_actuales.append(
        {
            "file_name": resultado_pdf["fuente"],
            "total_paginas": resultado_pdf["total_paginas"],
            "fragmentos_indexados": resultado_pdf["fragmentos_indexados"],
        }
    )
    estado_datos_sesion["fichas_pdf"] = fichas_actuales

    return UploadFileResponse(
        message="Archivo PDF indexado correctamente.",
        file_name=resultado_pdf["fuente"],
        file_type="pdf",
        total_paginas=resultado_pdf["total_paginas"],
        fragmentos_indexados=resultado_pdf["fragmentos_indexados"],
    )


# Endpoint para el envío de prompt y recepción de chat.
@app.post("/send-prompt")
async def chat(payload: InputPrompt):
    """Recibe una consulta del usuario, genera la respuesta del agente y actualiza el historial."""
    global chat_history

    if not payload.user_query.strip():
        raise HTTPException(status_code=400, detail="La consulta está vacía.")

    history_snapshot = list(chat_history)
    is_first_message = len(history_snapshot) == 0
    user_timestamp = datetime.datetime.now().isoformat()
    user_input_tokens = estimate_text_tokens(payload.user_query)

    try:
        time_start = time.time_ns()
        llm_response = generate_response(
            query=payload.user_query,
            history=history_snapshot,
            is_first_message=is_first_message,
        )
        total_response_time = (time.time_ns() - time_start) * (10 ** (-9))
        response_tokens = estimate_text_tokens(llm_response)
    except Exception as error:
        raise HTTPException(
            status_code=503,
            detail=f"No se pudo generar la respuesta del modelo: {error}",
        ) from error

    user_prompt = {
        "role": ChatRoles.USER,
        "timestamp": user_timestamp,
        "message": payload.user_query,
        "estimated_response_tokens": user_input_tokens,
        "error": "",
    }
    bot_response = {
        "role": ChatRoles.BOT,
        "timestamp": datetime.datetime.now().isoformat(),
        "response_timelapse_seconds": total_response_time,
        "estimated_response_tokens": response_tokens,
        "message": llm_response,
        "error": "",
    }
    chat_history.extend([user_prompt, bot_response])
    return chat_history
