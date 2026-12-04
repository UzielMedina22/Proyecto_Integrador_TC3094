import { apiClient } from ".";
import { fileToBase64 } from "../utils/file_helpers";

export type ChatMessage = {
    role: string;
    timestamp: string;
    message: string;
    error?: string | null;
}

export const chatRoles = {
    user: "Usuario",
    stockBot: "StockBot",
}

export async function sendPrompt(query: string, file: File): Promise<ChatMessage[]> {
    if (query.trim() == "") return;
    
    let fileName = null;
    let fileContent = null;

    if (file) {
        fileName = file.name;
        fileContent = await fileToBase64(file);
    } 

    try {
        const data = await apiClient.post("/send-prompt", {
            user_query: query,
            input_file_name: fileName,
            input_file_content: fileContent,
        });
        return data.data;
    } catch (error) {
        console.error("Error al enviar el prompt.", error);
    }
}