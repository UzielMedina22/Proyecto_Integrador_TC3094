// Convertir documento a Base 64.
export function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result !== "string") {
                reject(new Error("Tipo de resultado de FileReader inesperado."));
                return;
            }
            const commaIndex = reader.result.indexOf(",");
            resolve(commaIndex >= 0 ? reader.result.slice(commaIndex + 1) : reader.result);
        };
        reader.onerror = () => reject(reader.error ?? new Error("Failed to read file."));
        reader.readAsDataURL(file);
    });
}