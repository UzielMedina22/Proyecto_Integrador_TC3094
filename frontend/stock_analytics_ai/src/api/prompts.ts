import axios from "axios";
import { apiClient } from ".";

// Estructura de un mensaje dentro del historial de conversación.
export type ChatMessage = {
    role: string;
    timestamp: string;
    response_timelapse_seconds?: number;
    estimated_response_tokens?: number;
    message: string;
    error?: string | null;
};

// Resumen devuelto por el backend tras procesar un archivo Excel o PDF.
export type UploadedFileSummary = {
    message: string;
    file_name: string;
    file_type: "excel" | "pdf";
    fecha_corte?: string | null;
    periodo_inicio?: string | null;
    periodo_fin?: string | null;
    total_productos?: number | null;
    total_alertas_reposicion?: number | null;
    total_paginas?: number | null;
    fragmentos_indexados?: number | null;
};

// Nombres de roles utilizados en la interfaz de chat.
export const chatRoles = {
    user: "Usuario",
    stockBot: "StockBot",
};


// Extrae el mensaje de detalle de una respuesta de error HTTP o devuelve el mensaje por defecto.
function extractApiError(error: unknown, fallbackMessage: string): string {
    if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        if (typeof detail === "string" && detail.trim() !== "") {
            return detail;
        }
    }
    return fallbackMessage;
}


// Envía un archivo Excel o PDF al endpoint /upload-file para procesarlo o indexarlo.
export async function uploadFile(file: File): Promise<UploadedFileSummary> {
    const formData = new FormData();
    formData.append("file", file);

    try {
        const response = await apiClient.post<UploadedFileSummary>("/upload-file", formData);
        return response.data;
    } catch (error) {
        console.error("Error al cargar el archivo.", error);
        throw new Error(extractApiError(error, "No se pudo procesar el archivo en el servidor.")) as Error;
    }
}

// Envía la consulta del usuario al endpoint /send-prompt y retorna el historial actualizado.
export async function sendPrompt(query: string): Promise<ChatMessage[]> {
    if (query.trim() === "") return [];

    try {
        const response = await apiClient.post<ChatMessage[]>("/send-prompt", {
            user_query: query,
        });
        return response.data;
    } catch (error) {
        console.error("Error al enviar el prompt.", error);
        throw new Error(extractApiError(error, "No se pudo obtener respuesta del servidor.")) as Error;
    }
}