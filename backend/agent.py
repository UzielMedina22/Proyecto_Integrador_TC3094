import json
import datetime
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.messages import ToolMessage
from config import MODEL_NAME, OLLAMA_URL, system_instructions
from services.tools import tools, tools_by_name


# Instanciar el modelo y conectarlo a sus herramientas.
model = ChatOllama(model=MODEL_NAME, base_url=OLLAMA_URL, temperature=0)
llm_with_tools = model.bind_tools(tools)


# Formatear el historial del chat.
def chat_history_to_string(history):
    if history:
        return "\n\n".join(
            f"{line['role']}: {line['message']}" for line in history
        )
    return ""


# Saludar al usuario si es el primer mensaje.
def get_greeting_instruction(is_first_message: bool) -> str:
    if is_first_message:
        return "Saluda al usuario y responde su pregunta."
    return "No saludes al usuario. Solo responde su pregunta."


# Generar respuesta del bot.
def generate_response(query: str, history: list, is_first_message: bool) -> str:
    today = datetime.datetime.now()
    greeting_instruction = get_greeting_instruction(is_first_message)
    llm_context = {
        "date": today,
        "query": query,
        "chat_history": chat_history_to_string(history),
        "greeting_instruction": greeting_instruction,
    }
    template_prompt = ChatPromptTemplate.from_messages([
        ("system",system_instructions + "\n\nFecha: {date}\n{greeting_instruction}\n\nHistorial:\n{chat_history}"),
        ("human", "{query}")
    ])

    messages = template_prompt.format_messages(**llm_context)

    # Permitir hasta 4 rondas de invocación de herramientas antes de devolver la respuesta final.
    for _ in range(4):
        ai_message = llm_with_tools.invoke(messages)
        messages.append(ai_message)

        if not ai_message.tool_calls:
            break
        
        # Ejecutar cada herramienta solicitada por el modelo y adjuntar su resultado al contexto.
        for tool_call in ai_message.tool_calls:
            tool = tools_by_name.get(tool_call["name"])
            if tool is None:
                tool_result = {"error": f"Herramienta desconocida: {tool_call['name']}"}
            else:
                tool_result = tool.invoke(tool_call["args"])
            messages.append(
                ToolMessage(
                    content=json.dumps(tool_result, ensure_ascii=False),
                    tool_call_id=tool_call["id"],
                )
            )

    return str(ai_message.content)