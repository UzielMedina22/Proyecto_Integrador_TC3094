import { useEffect, useRef, useState } from "react";
import ChatBox from "../elements/ChatBox";
import { ArrowUpTrayIcon, ChatBubbleLeftRightIcon, ExclamationCircleIcon, PaperAirplaneIcon } from "@heroicons/react/16/solid";
import { chatRoles, sendPrompt, uploadFile, type ChatMessage, type UploadedFileSummary } from "../../api/prompts";
import { DocumentCheckIcon, ExclamationTriangleIcon, XMarkIcon } from "@heroicons/react/24/outline";


// Extensiones permitidas y límite de caracteres del campo de consulta.
const ALLOWED_FILE_EXTENSIONS = [".xlsx", ".xls", ".pdf"];
const MAX_CHAR_LENGTH = 1000;

// Estructura del mensaje mostrado en el modal de error.
type ModalError = {
    title: string;
    message: string;
    hint?: string;
};

// Página principal con el historial de chat, carga de archivos y barra de consulta.
export default function HomePage() {
    // Manejo de prompt.
    const [prompt, setPrompt] = useState("");
    const [promptCharLength, setPromptCharLength] = useState(0);
    const [isLoading, setIsLoading] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [uploadedExcel, setUploadedExcel] = useState<UploadedFileSummary | null>(null);
    const [uploadedPdfs, setUploadedPdfs] = useState<UploadedFileSummary[]>([]);
    
    // Manejo de carga de archivo.
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Manejo de errores y carga.
    const [modalError, setModalError] = useState<ModalError | null>(null);
    const isBusy = isLoading || isUploading;

    // Cerrar el modal de error al presionar la tecla Escape.
    useEffect(() => {
        if (!modalError) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setModalError(null);
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [modalError]);

    // Retroalimentar al usuario la longitud de caracteres del prompt.
    // Cerrar el modal de error al presionar la tecla Escape.
    useEffect(() => { 
        const trigger = () => setPromptCharLength(prompt.length);
        trigger();
    }, [prompt])

    // Validar extensión permitida y que el archivo no esté vacío antes de enviarlo.
    const validateFile = (file: File): string | null => {
        const lowerName = file.name.toLowerCase();
        const hasValidExtension = ALLOWED_FILE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

        if (!hasValidExtension) {
            return `El archivo "${file.name}" no es válido. Solo se permiten archivos con extensión .xlsx, .xls o .pdf.`;
        }

        if (file.size === 0) {
            return `El archivo "${file.name}" está vacío. Por favor, seleccione un archivo válido.`;
        }

        return null;
    };

    // Enviar el prompt y recibir el hilo de mensajes.
    const handleChat = async () => {
        const capturedPrompt = prompt;
        if (capturedPrompt.trim() === "" || isBusy) return;

        setIsLoading(true);
        setPrompt("");

        try {
            const data = await sendPrompt(capturedPrompt);
            if (data && data.length > 0) setMessages(data);
        } catch (error) {
            setPrompt(capturedPrompt);
            setModalError({
                title: "Error al enviar consulta",
                message: error instanceof Error ? error.message : "Ocurrió un error al consultar al asistente.",
            });
        } finally {
            setIsLoading(false);
        }
    };

    // Enviar el prompt.
    const handleSendPrompt = () => {
        if (prompt.trim() === "" || isBusy) return;
        handleChat();
    };

    // Subir y validar el archivo inmediatamente en el backend.
    const activateFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        const selectedFile = files[0];
        e.target.value = "";

        const validationError = validateFile(selectedFile);
        if (validationError) {
            setModalError({
                title: "Archivo inválido",
                message: validationError,
                hint: "Formatos permitidos: .xlsx, .xls (reporte) y .pdf (fichas técnicas).",
            });
            return;
        }

        setModalError(null);
        setIsUploading(true);

        try {
            const summary = await uploadFile(selectedFile);
            if (summary.file_type === "excel") {
                setUploadedExcel(summary);
            } else {
                setUploadedPdfs((prev) => [
                    ...prev.filter((item) => item.file_name !== summary.file_name),
                    summary,
                ]);
            }
        } catch (error) {
            setModalError({
                title: "Archivo inválido",
                message: error instanceof Error ? error.message : "No se pudo procesar el archivo.",
                hint: "Formatos permitidos: .xlsx, .xls (reporte) y .pdf (fichas técnicas).",
            });
        } finally {
            setIsUploading(false);
        }
    };

    // Activar la ventana de archivos con el botón.
    const handleFileUpload = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        if (!fileInputRef || !fileInputRef.current) return;
        fileInputRef.current.click();
    };

    return (
        <div className="w-full h-screen flex flex-col">
            <div className="w-full h-max p-3 bg-green-700 inline-flex shadow-2xl">
                <h1 className="text-2xl text-white font-semibold">
                    Stock Analytics AI
                </h1>
            </div>
            <div className="w-full flex flex-col flex-1 overflow-y-auto scrollbar-thumb-green-800">
                <div
                    className="w-full mt-auto px-3 py-6 flex flex-col gap-4 align-bottom bg-white"
                >
                    {messages.length == 0 && !isBusy ? (
                        <p className="text-center">
                            No hay mensajes registrados aún.
                        </p>
                    ) : (
                        <>
                            {messages.map((m, idx) => {
                                const boxClass = m.role == chatRoles.user ? "self-end text-right" : "self-start text-left bg-green-800!";
                                return (
                                    <ChatBox
                                        key={idx}
                                        className={boxClass}
                                        role={m.role}
                                        message={m.message}
                                        timestamp={m.timestamp}
                                        timelapse_seconds={m.response_timelapse_seconds}
                                        estimated_tokens={m.estimated_response_tokens}
                                    />
                                );
                            })}
                        </>
                    )}
                </div>
                
                <div className="w-full py-4 flex flex-col gap-4 items-center justify-center">
                    {isBusy && (
                        <div className="w-10 h-10 mx-auto border-4 border-black border-t-white rounded-full animate-spin" />
                    )}
                    <div className="w-full inline-flex gap-2 items-center justify-center">
                        <ExclamationCircleIcon width={16} color="#757575" />
                        <p className="text-sm text-center text-[#757575] font-semibold">
                            Recuerde que este es un chat con un modelo de IA. Verifique la veracidad de las respuestas generadas.
                        </p>
                    </div>
                </div>
            </div>
            {(uploadedExcel || uploadedPdfs.length > 0) && (
                <div className="w-full px-3 py-2 flex flex-col gap-1 bg-green-100 text-green-700">
                    {uploadedExcel && (
                        <div className="inline-flex flex-wrap items-center gap-2">
                            <DocumentCheckIcon width={24} className="shrink-0" />
                            <p>
                                <span className="font-semibold">Reporte activo:</span> {uploadedExcel.file_name}
                                {" · "}Corte: {uploadedExcel.fecha_corte}
                                {" · "}Periodo: {uploadedExcel.periodo_inicio} al {uploadedExcel.periodo_fin}
                                {" · "}{uploadedExcel.total_productos} SKUs ({uploadedExcel.total_alertas_reposicion} con alerta de reposición)
                            </p>
                        </div>
                    )}
                    {uploadedPdfs.length > 0 && (
                        <div className="inline-flex items-center gap-2">
                            <DocumentCheckIcon width={24} className="shrink-0" />
                            <p>
                                <span className="font-semibold">Fichas técnicas PDF:</span>{" "}
                                {uploadedPdfs
                                    .map((pdf) => `${pdf.file_name} (${pdf.total_paginas} pág., ${pdf.fragmentos_indexados} fragmentos)`)
                                    .join(" · ")}
                            </p>
                        </div>
                    )}
                </div>
            )}
            <div className="w-full h-max px-3 py-4 bg-green-700 inline-flex gap-2">
                <button
                    onClick={handleFileUpload}
                    className="min-w-40 p-2 flex items-center text-center text-white bg-green-600 rounded-xl shadow-2xl disabled:opacity-70 cursor-pointer"
                    disabled={isBusy}
                >
                    <div className="mx-auto inline-flex gap-2">
                        <ArrowUpTrayIcon width={24} />
                        <p className="text-center">
                            {isUploading ? "Cargando..." : "Cargar archivo"}
                        </p>
                    </div>
                </button>
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.pdf" onChange={activateFileUpload} hidden/>

                <div className={`w-full p-2 inline-flex items-center gap-2 prompt-input rounded-xl shadow-2xl ${isBusy ? "bg-[#D9D9D9]!" : ""}`}>
                    <ChatBubbleLeftRightIcon width={24} color="#555555" />
                    <input 
                        type="text"
                        value={prompt}
                        maxLength={MAX_CHAR_LENGTH}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => {if (e.key == "Enter") handleSendPrompt()}}
                        className="w-full px-2 py-1"
                        placeholder="Ingrese su consulta para recibir una respuesta de StockBot."
                        disabled={isBusy}
                    />
                    <p className="min-w-20 text-sm text-[#555555] text-center">
                        {promptCharLength} / {MAX_CHAR_LENGTH}
                    </p>
                </div>
                
                <button
                    onClick={handleChat}
                    className="p-2 flex items-center text-center text-white bg-green-600 rounded-xl shadow-2xl disabled:opacity-70 cursor-pointer"
                    disabled={prompt.trim() == "" || isBusy}
                >
                    <div className="mx-auto inline-flex gap-2">
                        <PaperAirplaneIcon width={24} />
                        <p>Enviar</p>
                    </div>
                </button>
            </div>

            {modalError && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onClick={() => setModalError(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="invalid-file-modal-title"
                >
                    <div
                        className="w-full max-w-md bg-white rounded-xl shadow-2xl overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="w-full p-3 bg-red-700 inline-flex items-center justify-between text-white">
                            <div className="inline-flex items-center gap-2">
                                <ExclamationTriangleIcon width={24} />
                                <h2 id="invalid-file-modal-title" className="text-lg font-semibold">
                                    {modalError.title}
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalError(null)}
                                className="p-1 rounded-xl hover:bg-red-900 cursor-pointer"
                                aria-label="Cerrar"
                            >
                                <XMarkIcon width={20} />
                            </button>
                        </div>

                        <div className="p-4 flex flex-col gap-3 bg-white">
                            <p>{modalError.message}</p>
                            {modalError.hint && (
                                <div className="inline-flex gap-2 items-center">
                                    <ExclamationCircleIcon width={16} color="#757575" className="shrink-0" />
                                    <p className="text-sm text-[#757575] font-semibold">
                                        {modalError.hint}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="px-4 py-3 flex justify-end border-t-2 border-[#D9D9D9] bg-white">
                            <button
                                type="button"
                                onClick={() => setModalError(null)}
                                className="px-3 py-2 flex items-center justify-center text-center text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-2xl cursor-pointer"
                            >
                                Entendido
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}