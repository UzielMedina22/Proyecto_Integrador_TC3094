# Stock Scanner AI (Evidencia 1 | TC3094)

## Equipo

- Jonathan Uziel Medina Rodríguez (A01255048)
- Ángela Torres Navarrete (A01642882)

## Descripción

Stock Analytics AI es un sistema de IA agencial que se encarga de analizar fichas técnicas y archivos de inventario para generar reportes a partir de éstos.

## Requisitos

- Python >= 3.14.2
- Node.js (versión más reciente)
- Ollama (versión más reciente)
- Qwen 2.5 (7B) (descargar con `ollama pull qwen2.5:7b`).
- Embedding Gemma (descargar con `ollama pull embeddinggemma`).

## Ejecución

### Frontend

Para poder ejecutar el _frontend_, es necesario realizar lo siguiente:

**IMPORTANTE:** Es recomendable utilizar una terminal tipo _Git Bash_ (estilo Mac/Linux) o _PowerShell_ (Windows).

- Después de clonar el repositorio, ubíquese en la carpeta del _backend_ al ejecutar `cd Proyecto_Integrador_TC3094/frontend/stock_analytics_ai`.

- Si está en _PowerShell_ ingrese `npm.cmd run dev` para levantar el servidor de frontend en modo de desarrollo. Por otro lado, si utiliza _Gitbash_, ingrese `npm run dev`.

- En la terminal, debe aparecer el enlace al servidor de _frontend_ (ej.: `http://localhost:5173/`).

### Backend

Para poder ejecutar el _backend_, es necesario realizar lo siguiente:

**IMPORTANTE:** Es recomendable utilizar una terminal tipo _Git Bash_ (estilo Mac/Linux).

- Después de clonar el repositorio, ubíquese en la carpeta del _backend_ al ejecutar `cd Proyecto_Integrador_TC3094/backend`.

- Active el entorno virtual con `source .venv/Scripts/activate` para aislar las dependencias.

- Instale las dependencias con `.venv/Scripts/python -m pip install -r requirements.txt`.

- Para ejecutar el servidor, ingrese `granian --interface asgi main:app`.

- En la terminal, debe aparecer el enlace al servidor de _backend_ (ej.: `http://127.0.0.1:8000`).

### Pruebas

Para poder ejecutar el _backend_, es necesario realizar lo siguiente:

**IMPORTANTE:** Es recomendable utilizar una terminal tipo _Git Bash_ (estilo Mac/Linux).

- Ubíquese en la carpeta del _backend_ al ejecutar `cd Proyecto_Integrador_TC3094/backend`.

- Para ejecutar el script de pruebas, ingrese `.venv/Scripts/python "test/tests.py"`.
