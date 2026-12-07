import ReactMarkdown from 'react-markdown';
import { formatDate } from '../../utils/date_time_helpers';


// Propiedades esperadas por el componente de burbuja de mensaje.
interface ChatBoxProps {
    role: string;
    timestamp: string;
    timelapse_seconds?: number;
    estimated_tokens?: number;
    message: string;
    className?: string;
}


// Renderiza un mensaje del usuario o del asistente con formato Markdown y métricas opcionales.
export default function ChatBox(props: ChatBoxProps) {
    return (
        <div className={`${props.className} max-w-[50%] h-max p-3 flex flex-col gap-y-2 bg-green-600 rounded-xl text-white shadow-2xl`}>
            <p className="text-md">
                <span className='font-bold'>{props.role || "Sujeto"}</span>
                {" · "}
                <span className='text-sm'>{formatDate(props.timestamp)}</span>
            </p>
            <ReactMarkdown>
                {props.message || "Mensaje de ejemplo."}
            </ReactMarkdown>
            {props.estimated_tokens && (
                <p className='text-sm'>
                    {props.timelapse_seconds ? `Generado en ${props.timelapse_seconds.toFixed(2)} segundo${props.timelapse_seconds !== 1 ? "s" : ""} / ` : ""}
                    {props.estimated_tokens} token{props.estimated_tokens > 1 ? "s" : ""} aprox.
                </p>
            )}
        </div>
    )
}