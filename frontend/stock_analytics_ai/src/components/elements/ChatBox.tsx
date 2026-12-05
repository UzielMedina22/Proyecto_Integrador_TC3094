
interface ChatBoxProps {
    role: string;
    message?: string;
    className?: string;
}


export default function ChatBox(props: ChatBoxProps) {
    return (
        <div className={`${props.className} max-w-[50%] h-max p-3 flex flex-col gap-y-2 bg-green-600 rounded-xl text-white shadow-2xl`}>
            <p className="text-md font-semibold">
                {props.role || "Sujeto"}
            </p>
            <p className="text-md break-all">{props.message || "Mensaje de ejemplo."}</p>
        </div>
    )
}