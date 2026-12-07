from enum import Enum
from typing import Optional
from pydantic import BaseModel


class ChatMessage(BaseModel):
    """Modelo de un mensaje individual en el historial del chat."""
    role: str
    message: str
    timestamp: str
    response_timelapse_seconds: float = 0.0
    estimated_response_tokens: int = 0
    error: Optional[str] = None


class InputPrompt(BaseModel):
    """Cuerpo de entrada esperado al enviar una consulta al chatbot."""
    user_query: str


class UploadFileResponse(BaseModel):
    """Respuesta estructurada tras cargar y procesar un archivo Excel o PDF."""
    message: str
    file_name: str
    file_type: str
    fecha_corte: Optional[str] = None
    periodo_inicio: Optional[str] = None
    periodo_fin: Optional[str] = None
    total_productos: Optional[int] = None
    total_alertas_reposicion: Optional[int] = None
    total_paginas: Optional[int] = None
    fragmentos_indexados: Optional[int] = None


class ChatRoles(str, Enum):
    """Roles permitidos en los mensajes de la conversación."""
    USER = "Usuario"
    BOT = "StockBot"
