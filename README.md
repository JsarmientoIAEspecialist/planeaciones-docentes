# Planeaciones Docentes Colombia

Herramienta web para que docentes colombianos de primaria (1° a 5°) generen automáticamente sus planeaciones de clase usando Inteligencia Artificial.

## Características

- **Plan de Período completo** con objetivos, competencias, contenidos (conceptuales, procedimentales, actitudinales), secuencia didáctica, evaluación y cronograma semanal
- **Planeación clase a clase** con los tres momentos pedagógicos: Apertura, Desarrollo y Cierre
- **Exportación a PDF** para imprimir o compartir
- Alineado con lineamientos del **MEN** (DBA, Estándares Básicos de Competencias)
- Diseño con colores de la bandera de Colombia

## Requisitos

- Clave API de Anthropic (obtenla en [console.anthropic.com](https://console.anthropic.com))
- Navegador moderno (Chrome, Firefox, Edge, Safari)

## Publicar en GitHub Pages

### Paso 1: Crear el repositorio en GitHub

1. Inicia sesión en [github.com](https://github.com)
2. Clic en **"New repository"** (botón verde)
3. Nombre sugerido: `planeaciones-docentes`
4. Selecciona **"Public"** (requerido para GitHub Pages gratuito)
5. Clic en **"Create repository"**

### Paso 2: Subir los archivos

**Opción A — Desde el navegador (más fácil):**
1. En tu repositorio recién creado, clic en **"uploading an existing file"**
2. Arrastra los 3 archivos: `index.html`, `styles.css`, `app.js`
3. Escribe un mensaje de commit: `"Versión inicial"`
4. Clic en **"Commit changes"**

**Opción B — Desde la terminal:**
```bash
cd "planeaciones docentes"
git init
git add .
git commit -m "Versión inicial de planeaciones docentes"
git remote add origin https://github.com/TU_USUARIO/planeaciones-docentes.git
git push -u origin main
```

### Paso 3: Activar GitHub Pages

1. En tu repositorio, ve a **Settings** (configuración)
2. En el menú lateral, clic en **Pages**
3. En **"Source"**, selecciona `Deploy from a branch`
4. Branch: `main` / Folder: `/ (root)`
5. Clic en **Save**
6. Espera 1-2 minutos

### Paso 4: Acceder a la página

Tu página estará disponible en:
```
https://TU_USUARIO.github.io/planeaciones-docentes/
```

## Uso de la herramienta

1. **Paso 1 - Docente:** Ingresa tu clave API de Anthropic y tus datos personales e institucionales. La clave se guarda en tu navegador y no se comparte.

2. **Paso 2 - Académico:** Selecciona el área, grado (1° a 5°), período y fechas.

3. **Paso 3 - Horario:** Marca los días de la semana en que tienes clase y el horario.

4. **Paso 4 - Contenidos:** Ingresa DBA, estándares y temáticas (puedes dejar campos vacíos y la IA los completará).

5. **Paso 5 - Metodología:** Selecciona tu enfoque pedagógico y recursos disponibles.

6. Clic en **"Generar Planeación con IA"** y espera ~30 segundos.

7. Revisa las dos pestañas: **Plan de Período** y **Planeación Clase a Clase**.

8. Descarga los PDFs con el botón rojo.

## Seguridad de la API Key

> ⚠️ **Importante:** Si subes este proyecto a un repositorio **público** de GitHub y agregas tu clave API directamente en el código `app.js`, **la clave quedará visible para todos**. Esto puede generar cargos no autorizados en tu cuenta de Anthropic.

**Recomendación:** Ingresa siempre la clave en el campo del formulario (Paso 1). La herramienta la guarda en el `localStorage` de tu navegador de forma local y segura.

## Tecnologías utilizadas

- HTML5, CSS3, JavaScript (vanilla)
- [Claude API](https://anthropic.com) (Anthropic) - `claude-sonnet-4-6`
- [jsPDF](https://github.com/parallax/jsPDF) - Generación de PDF
- [html2canvas](https://html2canvas.hertzen.com) - Captura de pantalla a PDF
- [Font Awesome](https://fontawesome.com) - Iconos
- [Google Fonts](https://fonts.google.com) - Tipografía Inter

## Referentes curriculares

- Ministerio de Educación Nacional (MEN)
- Derechos Básicos de Aprendizaje (DBA)
- Estándares Básicos de Competencias
- Modelo pedagógico constructivista, Escuela Nueva, ABP y otros

---

Desarrollado para docentes colombianos de educación primaria · Colombia 🇨🇴
