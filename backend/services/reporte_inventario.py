from pathlib import Path
import pandas as pd


BACKEND = Path(__file__).resolve().parent.parent
DIAS_VENTAS = 30
DATA_DIR = BACKEND / "data"


def guardar_excel(nombre_archivo: str, contenido_archivo: bytes):
    """Guarda el archivo de Excel en el directorio "backend/data" disco."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    nombre = Path(nombre_archivo).name
    ruta_final = DATA_DIR / nombre
    ruta_final.write_bytes(contenido_archivo)
    return ruta_final


def obtener_ultimo_excel():
    """Retorna el archivo de Excel más reciente."""
    if not DATA_DIR.is_dir():
        return None
    archivos = [_path for _path in DATA_DIR.iterdir() if _path.is_file() and _path.suffix.lower() in {".xlsx", ".xls"}]
    return max(archivos, key=lambda _path: _path.stat().st_mtime, default=None)


def cargar_hojas_excel(origen):
    """Formatea los datos en las hojas de un archivo de Excel."""
    hojas = pd.read_excel(origen, sheet_name=["Inventario", "Ventas", "Proveedores"], dtype={"sku": str})
    hojas["Inventario"]["fecha_corte"] = pd.to_datetime(hojas["Inventario"]["fecha_corte"]).dt.normalize()
    hojas["Ventas"]["fecha_venta"] = pd.to_datetime(hojas["Ventas"]["fecha_venta"]).dt.normalize()
    return hojas


def generar_datos_reposicion(nombre_archivo=None, archivo=None):
    """Lee el Excel y devuelve fechas e indicadores por SKU."""
    
    origen = archivo if archivo is not None else (DATA_DIR / Path(nombre_archivo).name)
    hojas = cargar_hojas_excel(origen)
    
    if archivo is None:
        raise FileNotFoundError(f"No encontré el Excel en esta ruta:\n{nombre_archivo}")

    """
    hojas = pd.read_excel(
        archivo,
        sheet_name=["Inventario", "Ventas", "Proveedores"],
        dtype={"sku": str},
    )
    """

    inventario = hojas["Inventario"]
    ventas = hojas["Ventas"]
    proveedores = hojas["Proveedores"]

    inventario["fecha_corte"] = pd.to_datetime(inventario["fecha_corte"]).dt.normalize()
    ventas["fecha_venta"] = pd.to_datetime(ventas["fecha_venta"]).dt.normalize()

    cortes = inventario["fecha_corte"].dropna().unique()
    if len(cortes) != 1 or inventario["fecha_corte"].isna().any():
        raise ValueError("La hoja Inventario debe tener una sola fecha de corte.")

    fecha_corte = pd.Timestamp(cortes[0])
    ventas_hasta_corte = ventas.loc[ventas["fecha_venta"] <= fecha_corte]

    if ventas_hasta_corte.empty:
        raise ValueError("No encontré ventas hasta la fecha de corte del inventario.")

    # Conserva la ventana del reporte anterior: 30 días hasta la última venta.
    fin = ventas_hasta_corte["fecha_venta"].max()
    inicio = fin - pd.Timedelta(days=DIAS_VENTAS - 1)
    ventas_periodo = ventas_hasta_corte.loc[
        ventas_hasta_corte["fecha_venta"].between(inicio, fin)
    ]
    ventas_por_sku = (
        ventas_periodo.groupby("sku", as_index=False)["unidades_vendidas"].sum()
    )

    reporte = inventario.merge(ventas_por_sku, on="sku", how="left")
    reporte = reporte.merge(proveedores, on="sku", how="left", validate="many_to_one")
    reporte["unidades_vendidas"] = reporte["unidades_vendidas"].fillna(0).astype(int)

    venta_diaria = reporte["unidades_vendidas"] / DIAS_VENTAS
    venta_diaria = venta_diaria.where(venta_diaria > 0)
    cobertura = reporte["stock_disponible"] / venta_diaria
    entrega = reporte["tiempo_entrega_dias"]

    reporte["cobertura_dias"] = cobertura.round(1)
    reporte["alerta"] = "Stock cubre el plazo estimado"
    reporte.loc[cobertura < entrega, "alerta"] = "Revisar reposición"
    reporte.loc[venta_diaria.isna(), "alerta"] = "Sin ventas en el periodo"
    reporte.loc[entrega.isna(), "alerta"] = "Falta tiempo de entrega"
    reporte.loc[reporte["stock_disponible"].isna(), "alerta"] = "Falta dato de stock"

    columnas = [
        "sku",
        "modelo",
        "stock_disponible",
        "unidades_vendidas",
        "proveedor",
        "cobertura_dias",
        "tiempo_entrega_dias",
        "alerta",
    ]
    tabla = reporte[columnas].astype(object).where(reporte[columnas].notna(), None)

    return {
        "fuente": nombre_archivo,
        "fecha_corte": fecha_corte.strftime("%Y-%m-%d"),
        "periodo_inicio": inicio.strftime("%Y-%m-%d"),
        "periodo_fin": fin.strftime("%Y-%m-%d"),
        "productos": tabla.to_dict(orient="records"),
    }


if __name__ == "__main__":
    try:
        datos = generar_datos_reposicion()
    except (OSError, ValueError, KeyError) as error:
        raise SystemExit(f"No se pudo calcular el reporte: {error}") from error

    print("\nReporte de reposición | Altavela")
    print(f"Corte del inventario: {datos['fecha_corte']}")
    print(f"Periodo de ventas: {datos['periodo_inicio']} al {datos['periodo_fin']}\n")
    print(pd.DataFrame(datos["productos"]).to_string(index=False, na_rep="—"))