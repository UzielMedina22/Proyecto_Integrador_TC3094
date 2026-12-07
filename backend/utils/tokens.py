def estimate_text_tokens(text):
    """Estima de forma aproximada la cantidad de tokens de un texto (~4 caracteres por token)."""
    return max(1, len(text) // 4)