import { useEffect, useRef, useState } from "react";
import ChatBox from "../elements/ChatBox";
import { ArrowUpTrayIcon, ChatBubbleLeftRightIcon, ExclamationCircleIcon, PaperAirplaneIcon } from "@heroicons/react/16/solid";
import { chatRoles, sendPrompt, type ChatMessage } from "../../api/prompts";
import { DocumentCheckIcon, ExclamationTriangleIcon, XMarkIcon } from "@heroicons/react/24/outline";

const ALLOWED_FILE_EXTENSIONS = [".xlsx", ".xls", ".csv", ".pdf"];


export default function HomePage() {
    // Manejo de prompt.
    const [prompt, setPrompt] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [currentFile, setCurrentFile] = useState<File | null>(null);
    
    // Manejo de carga de archivo.
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Manejo de errores.
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        if (!errorMessage) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setErrorMessage("");
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [errorMessage]);

    const validateFile = (file: File): string | null => {
        const lowerName = file.name.toLowerCase();
        const hasValidExtension = ALLOWED_FILE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

        if (!hasValidExtension) {
            return `El archivo "${file.name}" no es válido. Solo se permiten archivos con extensión .xlsx, .xls, .csv o .pdf.`;
        }

        if (file.size === 0) {
            return `El archivo "${file.name}" está vacío. Por favor, seleccione un archivo válido.`;
        }

        return null;
    };

    // Enviar el prompt y recibir el hilo de mensajes.
    const handleChat = async () => {
        const capturedPrompt = prompt;
        const capturedFile = currentFile;
        
        setIsLoading(true);
        setPrompt("");
        setCurrentFile(null);

        try {
            const data = await sendPrompt(capturedPrompt, capturedFile);
            if (data && data.length > 0) setMessages(data);
        } catch (error) {
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    }

    // Enviar el prompt.
    const handleSendPrompt = () => {
        if (prompt.trim() == "") return;
        handleChat();
    }

    // Abrir la ventana de carga de archivos.
    const activateFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files;
        if (!files || files.length === 0) return;

        const selectedFile = files[0];
        const validationError = validateFile(selectedFile);

        if (validationError) {
            setErrorMessage(validationError);
            e.target.value = "";
            return;
        }

        setErrorMessage("");
        setCurrentFile(selectedFile);
        e.target.value = "";
    }

    // Activar la ventana de archivos con el botón.
    const handleFileUpload = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        if (!fileInputRef || !fileInputRef.current) return;
        fileInputRef.current.click();
    }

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
                    {messages.length == 0 && !isLoading ? (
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
                                    />
                                );
                            })}
                        </>
                    )}
                </div>
                
                <div className="w-full py-4 flex flex-col gap-4 items-center justify-center">
                    {isLoading && (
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
            {currentFile && (
                <div className="w-full px-3 py-2 inline-flex gap-2 bg-green-100 text-green-700">
                    <DocumentCheckIcon width={24} />
                    <p>
                        <span className="font-semibold">Documento adjunto:</span> {currentFile.name}
                    </p>
                </div>
            )}
            <div className="w-full h-max px-3 py-4 bg-green-700 inline-flex gap-2">
                <button
                    onClick={handleFileUpload}
                    className="min-w-40 p-2 flex items-center text-center text-white bg-green-600 rounded-xl shadow-2xl disabled:opacity-70 cursor-pointer"
                    disabled={isLoading}
                >
                    <div className="mx-auto inline-flex gap-2">
                        <ArrowUpTrayIcon width={24} />
                        <p className="text-center">
                            Cargar archivo
                        </p>
                    </div>
                </button>
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv,.pdf" onChange={activateFileUpload} hidden/>

                <div className={`w-full p-2 inline-flex gap-2 prompt-input rounded-xl shadow-2xl ${isLoading ? "bg-[#D9D9D9]!" : ""}`}>
                    <ChatBubbleLeftRightIcon width={24} color="#555555" />
                    <input 
                        type="text"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        onKeyDown={(e) => {if (e.key == "Enter") handleSendPrompt()}}
                        className="w-full px-2 py-1"
                        placeholder="Ingrese su consulta para recibir una respuesta de StockBot."
                        disabled={isLoading}
                    />
                </div>
                
                <button
                    onClick={handleChat}
                    className="p-2 flex items-center text-center text-white bg-green-600 rounded-xl shadow-2xl disabled:opacity-70 cursor-pointer"
                    disabled={prompt.trim() == "" || isLoading}
                >
                    <div className="mx-auto inline-flex gap-2">
                        <PaperAirplaneIcon width={24} />
                        <p>Enviar</p>
                    </div>
                </button>
            </div>

            {errorMessage && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onClick={() => setErrorMessage("")}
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
                                    Archivo inválido
                                </h2>
                            </div>
                            <button
                                type="button"
                                onClick={() => setErrorMessage("")}
                                className="p-1 rounded-xl hover:bg-red-900 cursor-pointer"
                                aria-label="Cerrar"
                            >
                                <XMarkIcon width={20} />
                            </button>
                        </div>

                        <div className="p-4 flex flex-col gap-3 bg-white">
                            <p>{errorMessage}</p>
                            <div className="inline-flex gap-2 items-center">
                                <ExclamationCircleIcon width={16} color="#757575" className="shrink-0" />
                                <p className="text-sm text-[#757575] font-semibold">
                                    Formatos permitidos: .xlsx, .xls, .csv y .pdf.
                                </p>
                            </div>
                        </div>

                        <div className="px-4 py-3 flex justify-end border-t-2 border-[#D9D9D9] bg-white">
                            <button
                                type="button"
                                onClick={() => setErrorMessage("")}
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