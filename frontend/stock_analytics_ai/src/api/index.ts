import axios from "axios"

// Importar enlace al servidor de backend.
// URL base del backend (configurable mediante variable de entorno VITE_API_URL).
export const BACKEND_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

// Conectar el frontend con el backend mediante API.
// Instancia preconfigurada de Axios para comunicarse con la API del backend.
export const apiClient = (() => {
    return axios.create({
        baseURL: BACKEND_URL,
        headers: {
            Accept: "application/json, text/plain, */*",
        },
    });
})();