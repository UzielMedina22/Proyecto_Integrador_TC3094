import axios from "axios"

export const BACKEND_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export const apiClient = (() => {
    return axios.create({
        baseURL: BACKEND_URL,
        headers: {
            Accept: "application/json, text/plain, */*",
        },
    });
})();