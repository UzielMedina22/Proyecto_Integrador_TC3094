from langchain_core.tools import tool
from services.fichas_pdf import consultar_fichas_pdf
from services.reporte_inventario import obtener_ultimo_excel, generar_datos_reposicion
from states import estado_datos_sesion


def _obtener_reporte_activo():
    """Devuelve el reporte activo en sesión o un diccionario de error."""
    reporte = estado_datos_sesion.get("reporte")
    if reporte:
        return reporte, None
    
    archivo_excel = obtener_ultimo_excel()

    if archivo_excel is not None:
        try:
            reporte = generar_datos_reposicion(nombre_archivo=archivo_excel.name, archivo=archivo_excel)
            estado_datos_sesion["reporte"] = reporte
            return reporte, None
        except Exception as error:
            return None, {"error": f"No se pudo cargar el último Excel."}
    
    return None, {"error": "No se ha detectado ningún Excel en esta sesión. Es necesario cargar uno."}


def _metadatos_reporte(reporte: dict) -> dict:
    """Extrae las fechas y el nombre del documento requeridos en las respuestas."""
    return {
        "fuente": reporte.get("fuente"),
        "fecha_corte": reporte.get("fecha_corte"),
        "periodo_inicio": reporte.get("periodo_inicio"),
        "periodo_fin": reporte.get("periodo_fin"),
    }


def _diferencia_plazo_cobertura(producto: dict):
    """Calcula tiempo_entrega_dias - cobertura_dias para priorizar reposición."""
    entrega = producto.get("tiempo_entrega_dias")
    cobertura = producto.get("cobertura_dias")
    if entrega is None or cobertura is None:
        return None
    return round(float(entrega) - float(cobertura), 1)


@tool
def obtener_alertas_reposicion():
    """
    Consulta los registros del reporte activo que incluyan la alerta
    "Revisar reposición" (cobertura menor al tiempo de entrega del proveedor),
    ordenados de mayor a menor urgencia según (tiempo_entrega_dias - cobertura_dias),
    además de listar los productos con datos faltantes.
    """
    reporte, error = _obtener_reporte_activo()
    if error:
        return error

    productos = reporte.get("productos", [])
    alertas = []
    datos_faltantes = []

    for producto in productos:
        alerta = producto.get("alerta")
        if alerta == "Revisar reposición":
            diferencia = _diferencia_plazo_cobertura(producto)
            item = dict(producto)
            item["diferencia_entrega_cobertura_dias"] = diferencia
            alertas.append(item)
        elif alerta in {"Falta tiempo de entrega", "Falta dato de stock", "Sin ventas en el periodo"}:
            datos_faltantes.append(producto)

    alertas.sort(
        key=lambda p: (
            p["diferencia_entrega_cobertura_dias"] is None,
            -(p["diferencia_entrega_cobertura_dias"] or 0),
        )
    )

    return {
        **_metadatos_reporte(reporte),
        "total_productos_evaluados": len(productos),
        "total_alertas_reposicion": len(alertas),
        "alertas_reposicion": alertas,
        "productos_con_observaciones_o_datos_faltantes": datos_faltantes,
    }


@tool
def consultar_sku(sku: str):
    """
    Consulta la información calculada de un SKU específico en el reporte activo,
    incluyendo stock disponible, ventas, proveedor, cobertura, tiempo de entrega y alerta.
    """
    reporte, error = _obtener_reporte_activo()
    if error:
        return error

    sku_normalizado = sku.strip().upper()
    if not sku_normalizado:
        return {"error": "Debes indicar un SKU válido para consultar."}

    productos = reporte.get("productos", [])
    coincidencias = [
        p for p in productos
        if str(p.get("sku") or "").strip().upper() == sku_normalizado
    ]

    if not coincidencias:
        coincidencias_parciales = [
            p for p in productos
            if sku_normalizado in str(p.get("sku") or "").strip().upper()
            or sku_normalizado in str(p.get("modelo") or "").strip().upper()
        ]
        if not coincidencias_parciales:
            return {
                **_metadatos_reporte(reporte),
                "sku_buscado": sku,
                "encontrado": False,
                "mensaje": f"No se encontró el SKU '{sku}' en el reporte cargado.",
            }
        coincidencias = coincidencias_parciales

    resultado = []
    for p in coincidencias:
        item = dict(p)
        item["diferencia_entrega_cobertura_dias"] = _diferencia_plazo_cobertura(p)
        resultado.append(item)

    return {
        **_metadatos_reporte(reporte),
        "sku_buscado": sku,
        "encontrado": True,
        "productos": resultado,
    }


@tool
def resumen_proveedor(proveedor: str):
    """
    Obtiene el resumen de productos de un proveedor específico en el reporte activo,
    indicando cuántos tienen alerta "Revisar reposición" y el detalle por SKU.
    """
    reporte, error = _obtener_reporte_activo()
    if error:
        return error

    proveedor_normalizado = proveedor.strip().lower()
    if not proveedor_normalizado:
        return {"error": "Debes indicar el nombre de un proveedor para consultar."}

    productos = reporte.get("productos", [])
    productos_proveedor = [
        p for p in productos
        if proveedor_normalizado in str(p.get("proveedor") or "").strip().lower()
    ]

    if not productos_proveedor:
        proveedores_disponibles = sorted(
            {str(p.get("proveedor")).strip() for p in productos if p.get("proveedor")}
        )
        return {
            **_metadatos_reporte(reporte),
            "proveedor_buscado": proveedor,
            "encontrado": False,
            "proveedores_disponibles": proveedores_disponibles,
            "mensaje": f"No se encontraron productos para el proveedor '{proveedor}'.",
        }

    alertas = [p for p in productos_proveedor if p.get("alerta") == "Revisar reposición"]
    return {
        **_metadatos_reporte(reporte),
        "proveedor_buscado": proveedor,
        "encontrado": True,
        "total_productos": len(productos_proveedor),
        "total_alertas_reposicion": len(alertas),
        "productos": productos_proveedor,
    }


@tool
def consultar_ficha_tecnica(pregunta: str):
    """
    Busca información en las fichas técnicas en PDF cargadas en la sesión
    (especificaciones, fabricante, distribuidor, dimensiones, materiales, uso, etc.)
    y devuelve los extractos relevantes con el nombre del archivo y el número de página.
    """
    pregunta_limpia = pregunta.strip()
    
    if not pregunta_limpia:
        return {"error": "Debes indicar una pregunta para buscar en las fichas técnicas."}

    try:
        return consultar_fichas_pdf(pregunta_limpia)
    except RuntimeError as error:
        return {"error": str(error)}


tools = [obtener_alertas_reposicion, consultar_sku, resumen_proveedor, consultar_ficha_tecnica]

tools_by_name = {t.name: t for t in tools}