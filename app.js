/* ============================================================
   PLANEACIONES DOCENTES COLOMBIA
   Lógica principal - Claude API + Generación de PDF
   ============================================================

   ⚠️ ADVERTENCIA DE SEGURIDAD:
   Si dejas tu API key aquí y subes este archivo a un repositorio
   PÚBLICO en GitHub, tu clave quedará expuesta y podrá ser usada
   por terceros. Opciones más seguras:
     1. Ingresar la clave en el campo del formulario (se guarda en
        localStorage, no en el código fuente).
     2. Usar un backend/proxy para hacer las llamadas a la API.

   La variable ANTHROPIC_API_KEY_FIXED está vacía por seguridad.
   Si deseas una clave por defecto, ingrésala abajo:
   ============================================================ */

// === CONFIGURACIÓN ===
// Deja vacío para que el docente ingrese su clave en el formulario
const ANTHROPIC_API_KEY_FIXED = '';

// === ESTADO GLOBAL ===
let currentStep = 1;
const TOTAL_STEPS = 5;
let generatedPeriodo = null;
let generatedClases = null;
let formDataCache = {};

// ============================================================
// INICIALIZACIÓN
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  initScheduleBuilder();
  initEventListeners();
  restoreApiKey();
  updateUI();
});

// ============================================================
// EVENT LISTENERS
// ============================================================
function initEventListeners() {
  document.getElementById('btn-next').addEventListener('click', nextStep);
  document.getElementById('btn-prev').addEventListener('click', prevStep);
  document.getElementById('btn-generar').addEventListener('click', generatePlaneacion);
  document.getElementById('btn-nueva').addEventListener('click', resetToForm);
  document.getElementById('btn-close-error').addEventListener('click', closeError);
  document.getElementById('btn-pdf-periodo').addEventListener('click', () => exportPDF('periodo'));
  document.getElementById('btn-pdf-clases').addEventListener('click', () => exportPDF('clases'));

  // Tab switching
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Step navigation (click on step number)
  document.querySelectorAll('.step-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = parseInt(btn.dataset.step);
      if (target < currentStep) goToStep(target);
    });
  });

  // Save API key to localStorage on change
  document.getElementById('api-key').addEventListener('change', saveApiKey);
}

// ============================================================
// SCHEDULE BUILDER
// ============================================================
function initScheduleBuilder() {
  const days = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];
  days.forEach(day => {
    const checkbox = document.getElementById(`dia-${day}`);
    const timeDiv = document.getElementById(`time-${day}`);
    const row = document.getElementById(`row-${day}`);
    if (!checkbox || !timeDiv) return;

    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        timeDiv.classList.remove('hidden');
        row.classList.add('active');
      } else {
        timeDiv.classList.add('hidden');
        row.classList.remove('active');
      }
      updateScheduleSummary();
    });

    // Update summary when times change
    ['inicio', 'fin'].forEach(type => {
      const input = document.getElementById(`${type}-${day}`);
      if (input) input.addEventListener('change', updateScheduleSummary);
    });
  });
}

function updateScheduleSummary() {
  const schedule = getSchedule();
  const summary = document.getElementById('schedule-summary');
  const summaryText = document.getElementById('schedule-summary-text');

  if (schedule.length === 0) {
    summary.classList.add('hidden');
    return;
  }

  summary.classList.remove('hidden');
  const parts = schedule.map(s => `${s.dia} ${s.inicio}–${s.fin}`);
  summaryText.textContent = `Clases: ${parts.join(' | ')}`;
}

function getSchedule() {
  const days = [
    { id: 'lunes',     name: 'Lunes' },
    { id: 'martes',    name: 'Martes' },
    { id: 'miercoles', name: 'Miércoles' },
    { id: 'jueves',    name: 'Jueves' },
    { id: 'viernes',   name: 'Viernes' }
  ];

  return days
    .filter(d => document.getElementById(`dia-${d.id}`)?.checked)
    .map(d => ({
      dia: d.name,
      inicio: document.getElementById(`inicio-${d.id}`)?.value || '07:00',
      fin:    document.getElementById(`fin-${d.id}`)?.value   || '08:00'
    }));
}

// ============================================================
// FORM NAVIGATION
// ============================================================
function nextStep() {
  if (!validateStep(currentStep)) return;
  if (currentStep < TOTAL_STEPS) {
    currentStep++;
    updateUI();
  }
}

function prevStep() {
  if (currentStep > 1) {
    currentStep--;
    updateUI();
  }
}

function goToStep(step) {
  currentStep = step;
  updateUI();
}

function updateUI() {
  // Show/hide panels
  for (let i = 1; i <= TOTAL_STEPS; i++) {
    const panel = document.getElementById(`step-${i}`);
    if (panel) panel.classList.toggle('hidden', i !== currentStep);
  }

  // Update step buttons
  document.querySelectorAll('.step-btn').forEach(btn => {
    const num = parseInt(btn.dataset.step);
    btn.classList.toggle('active', num === currentStep);
    btn.classList.toggle('done',   num < currentStep);
  });

  // Update connectors
  document.querySelectorAll('.step-connector').forEach((conn, idx) => {
    conn.classList.toggle('done', idx + 1 < currentStep);
  });

  // Progress bar
  const pct = (currentStep / TOTAL_STEPS) * 100;
  document.getElementById('progress-fill').style.width = `${pct}%`;
  document.getElementById('progress-label').textContent = `Paso ${currentStep} de ${TOTAL_STEPS}`;

  // Prev/Next buttons
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');

  btnPrev.style.display = currentStep === 1 ? 'none' : 'inline-flex';
  btnNext.style.display = currentStep === TOTAL_STEPS ? 'none' : 'inline-flex';
}

// ============================================================
// VALIDATION
// ============================================================
function validateStep(step) {
  clearErrors();
  let valid = true;

  if (step === 1) {
    const apiKey = getApiKey();
    if (!apiKey || !apiKey.startsWith('sk-ant')) {
      showFieldError('api-key', 'Ingresa una clave API de Anthropic válida (empieza con sk-ant...)');
      valid = false;
    }
    if (!getValue('nombre-docente')) {
      showFieldError('nombre-docente', 'El nombre del docente es requerido');
      valid = false;
    }
    if (!getValue('institucion')) {
      showFieldError('institucion', 'El nombre de la institución es requerido');
      valid = false;
    }
    if (!getValue('municipio')) {
      showFieldError('municipio', 'El municipio es requerido');
      valid = false;
    }
    if (!getValue('departamento')) {
      showFieldError('departamento', 'El departamento es requerido');
      valid = false;
    }
  }

  if (step === 2) {
    if (!getValue('area')) {
      showFieldError('area', 'Selecciona el área / asignatura');
      valid = false;
    }
    if (!getValue('grado')) {
      showFieldError('grado', 'Selecciona el grado');
      valid = false;
    }
    if (!getValue('periodo')) {
      showFieldError('periodo', 'Selecciona el período académico');
      valid = false;
    }
    if (!getValue('fecha-inicio')) {
      showFieldError('fecha-inicio', 'La fecha de inicio es requerida');
      valid = false;
    }
  }

  if (step === 3) {
    const schedule = getSchedule();
    if (schedule.length === 0) {
      showToast('Selecciona al menos un día de clase', 'error');
      valid = false;
    }
  }

  if (step === 4) {
    if (!getValue('tematicas')) {
      showFieldError('tematicas', 'Describe las temáticas a desarrollar');
      valid = false;
    }
  }

  return valid;
}

function showFieldError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('error');
  const small = el.nextElementSibling;
  if (small && small.tagName === 'SMALL') {
    small.style.color = '#CE1126';
    small.textContent = msg;
  } else {
    const err = document.createElement('small');
    err.style.color = '#CE1126';
    err.textContent = msg;
    err.classList.add('error-msg');
    el.parentNode.insertBefore(err, el.nextSibling);
  }
}

function clearErrors() {
  document.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
  document.querySelectorAll('.error-msg').forEach(el => el.remove());
  // Restore small tags
  document.querySelectorAll('small').forEach(el => {
    el.style.color = '';
  });
}

// ============================================================
// API KEY
// ============================================================
function getApiKey() {
  return ANTHROPIC_API_KEY_FIXED ||
    document.getElementById('api-key').value.trim() ||
    localStorage.getItem('anthropic_api_key') || '';
}

function saveApiKey() {
  const key = document.getElementById('api-key').value.trim();
  if (key) localStorage.setItem('anthropic_api_key', key);
}

function restoreApiKey() {
  const saved = localStorage.getItem('anthropic_api_key');
  if (saved) document.getElementById('api-key').value = saved;
}

// ============================================================
// HELPERS
// ============================================================
function getValue(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function getCheckedValues(name) {
  return Array.from(document.querySelectorAll(`input[type="checkbox"][value]`))
    .filter(cb => cb.checked && !['Lunes','Martes','Miércoles','Jueves','Viernes'].includes(cb.value))
    .map(cb => cb.value);
}

function collectFormData() {
  const schedule = getSchedule();
  return {
    apiKey:           getApiKey(),
    nombreDocente:    getValue('nombre-docente'),
    anioEscolar:      getValue('anio-escolar'),
    institucion:      getValue('institucion'),
    municipio:        getValue('municipio'),
    departamento:     getValue('departamento'),
    area:             getValue('area'),
    grado:            getValue('grado'),
    periodo:          getValue('periodo'),
    intensidadHoraria:getValue('intensidad-horaria') || '4',
    fechaInicio:      getValue('fecha-inicio'),
    semanasPeriodo:   getValue('semanas-periodo') || '10',
    grupo:            getValue('grupo'),
    dba:              getValue('dba'),
    estandares:       getValue('estandares'),
    indicadores:      getValue('indicadores'),
    tematicas:        getValue('tematicas'),
    metodologia:      getValue('metodologia'),
    numEstudiantes:   getValue('num-estudiantes') || '30',
    consideraciones:  getValue('consideraciones'),
    recursos:         getCheckedValues('recursos'),
    horario:          schedule
  };
}

function formatHorario(schedule) {
  return schedule.map(s => `${s.dia}: ${s.inicio} a ${s.fin}`).join('\n');
}

// ============================================================
// MAIN GENERATION FLOW
// ============================================================
async function generatePlaneacion() {
  if (!validateStep(5)) return;

  const data = collectFormData();
  formDataCache = data;

  showLoading();
  setLoadingStep(1, 'active');

  try {
    // Step 1: Analyze + plan context built
    await sleep(600);
    setLoadingStep(1, 'done');
    setLoadingStep(2, 'active');

    // Step 2: Generate Plan de Período
    const periodoPlan = await generatePeriodoPlan(data);
    generatedPeriodo = periodoPlan;
    setLoadingStep(2, 'done');
    setLoadingStep(3, 'active');

    // Step 3: Generate Planeación de Clases
    const clasesPlan = await generateClasesPlan(data, periodoPlan);
    generatedClases = clasesPlan;
    setLoadingStep(3, 'done');

    await sleep(400);
    hideLoading();

    // Render results
    renderPeriodoContent(periodoPlan, data);
    renderClasesContent(clasesPlan, data);
    showResults(data);

  } catch (err) {
    hideLoading();
    showError(err.message || 'Ocurrió un error al generar la planeación. Verifica tu API key y tu conexión a internet.');
    console.error(err);
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ============================================================
// CLAUDE API CALL
// ============================================================
async function callClaude(prompt, maxTokens = 8000) {
  const apiKey = getApiKey();

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: maxTokens,
      messages: [{ role: 'user', content: prompt }]
    })
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error('API key inválida. Verifica tu clave de Anthropic en el primer paso.');
    if (response.status === 429) throw new Error('Límite de uso excedido. Intenta en unos minutos.');
    throw new Error(errData?.error?.message || `Error ${response.status} al consultar la IA.`);
  }

  const result = await response.json();
  return result.content[0].text;
}

// ============================================================
// PROMPT: PLAN DE PERÍODO
// ============================================================
async function generatePeriodoPlan(data) {
  const prompt = `Eres un experto en pedagogía colombiana y en los lineamientos del Ministerio de Educación Nacional (MEN) de Colombia. Tu tarea es generar un plan de período académico completo, detallado y contextualizado para la educación primaria colombiana.

DATOS DEL DOCENTE:
- Docente: ${data.nombreDocente}
- Institución: ${data.institucion}
- Ciudad/Municipio: ${data.municipio}, ${data.departamento}
- Año escolar: ${data.anioEscolar}
- Grado: ${data.grado} de primaria
- Grupo: ${data.grupo || 'No especificado'}

INFORMACIÓN ACADÉMICA:
- Área / Asignatura: ${data.area}
- Período: ${data.periodo}
- Intensidad horaria: ${data.intensidadHoraria} horas semanales
- Duración del período: ${data.semanasPeriodo} semanas
- Número de estudiantes: ${data.numEstudiantes}

HORARIO DE CLASES:
${formatHorario(data.horario)}

CONTENIDOS Y ESTÁNDARES:
- DBA aplicables: ${data.dba || 'Usar los DBA del MEN para ' + data.area + ' grado ' + data.grado}
- Estándares Básicos de Competencias: ${data.estandares || 'Usar los estándares MEN para ' + data.area}
- Indicadores de logro propuestos: ${data.indicadores || 'Definir según el área y grado'}
- Temáticas y contenidos: ${data.tematicas}

METODOLOGÍA Y RECURSOS:
- Metodología: ${data.metodologia}
- Recursos disponibles: ${data.recursos.join(', ') || 'Tablero y marcadores, cuadernos'}
- Consideraciones especiales: ${data.consideraciones || 'Ninguna especificada'}

Genera un plan de período COMPLETO y CONTEXTUALIZADO para el sistema educativo colombiano. El plan debe ser práctico, aplicable y alineado con los referentes de calidad del MEN.

Responde EXCLUSIVAMENTE con un JSON válido con esta estructura exacta (sin texto antes ni después del JSON):

{
  "objetivo_general": "Objetivo general del período redactado como proceso de aprendizaje del estudiante",
  "objetivos_especificos": [
    "Objetivo específico 1",
    "Objetivo específico 2",
    "Objetivo específico 3"
  ],
  "competencias": [
    "Competencia 1 según estándares MEN",
    "Competencia 2",
    "Competencia 3"
  ],
  "dba_referenciados": [
    "DBA 1 aplicable",
    "DBA 2 aplicable"
  ],
  "contenidos": {
    "conceptuales": [
      "Contenido conceptual 1",
      "Contenido conceptual 2"
    ],
    "procedimentales": [
      "Contenido procedimental 1",
      "Contenido procedimental 2"
    ],
    "actitudinales": [
      "Contenido actitudinal 1",
      "Contenido actitudinal 2"
    ]
  },
  "secuencia_didactica": {
    "apertura": [
      "Estrategia de apertura 1",
      "Estrategia de apertura 2"
    ],
    "desarrollo": [
      "Estrategia de desarrollo 1",
      "Estrategia de desarrollo 2",
      "Estrategia de desarrollo 3"
    ],
    "cierre": [
      "Estrategia de cierre 1",
      "Estrategia de cierre 2"
    ]
  },
  "recursos_didacticos": [
    "Recurso 1",
    "Recurso 2"
  ],
  "evaluacion": {
    "criterios": [
      "Criterio de evaluación 1",
      "Criterio de evaluación 2",
      "Criterio de evaluación 3"
    ],
    "instrumentos": [
      "Instrumento de evaluación 1",
      "Instrumento de evaluación 2"
    ],
    "porcentajes": {
      "ser": "30% - Descripción de lo que se evalúa en el Ser",
      "saber": "35% - Descripción de lo que se evalúa en el Saber",
      "hacer": "35% - Descripción de lo que se evalúa en el Hacer"
    }
  },
  "cronograma": [
    {
      "semana": 1,
      "fechas": "Semana 1",
      "temas": "Temas de la semana",
      "actividades": "Actividades principales",
      "evaluacion_formativa": "Evaluación formativa"
    }
  ],
  "bibliografia": [
    "Ministerio de Educación Nacional (2006). Estándares Básicos de Competencias.",
    "Otra referencia relevante"
  ]
}

IMPORTANTE: Genera exactamente ${data.semanasPeriodo} entradas en el cronograma (una por semana). Sé específico, práctico y contextualizado para el nivel ${data.grado} de primaria colombiana.`;

  const response = await callClaude(prompt, 8000);
  return parseJSON(response, 'plan de período');
}

// ============================================================
// PROMPT: PLANEACIÓN CLASE A CLASE
// ============================================================
async function generateClasesPlan(data, periodoPlan) {
  const resumenPeriodo = {
    objetivo_general: periodoPlan.objetivo_general,
    competencias: periodoPlan.competencias,
    contenidos: periodoPlan.contenidos,
    cronograma: periodoPlan.cronograma
  };

  const prompt = `Eres un experto en pedagogía colombiana para primaria. Con base en el plan de período y el horario, genera la planeación detallada de CADA sesión de clase del período.

CONTEXTO:
- Docente: ${data.nombreDocente}
- Área: ${data.area}
- Grado: ${data.grado}
- Institución: ${data.institucion}
- Metodología: ${data.metodologia}
- Número de estudiantes: ${data.numEstudiantes}
- Consideraciones: ${data.consideraciones || 'Ninguna especificada'}
- Recursos: ${data.recursos.join(', ')}

HORARIO SEMANAL:
${formatHorario(data.horario)}

FECHA DE INICIO DEL PERÍODO: ${data.fechaInicio}
SEMANAS DEL PERÍODO: ${data.semanasPeriodo}

RESUMEN DEL PLAN DE PERÍODO:
${JSON.stringify(resumenPeriodo, null, 2)}

Instrucciones para la fecha de cada clase:
- La fecha de inicio es ${data.fechaInicio}
- El horario semanal es: ${data.horario.map(h => h.dia).join(', ')}
- Calcula las fechas de cada clase a partir del ${data.fechaInicio} durante ${data.semanasPeriodo} semanas
- El formato de fecha debe ser DD/MM/YYYY

Genera la planeación de TODAS las clases del período. Cada clase debe tener tres momentos pedagógicos claros:
1. APERTURA (exploración, motivación, saberes previos) - ~15% del tiempo
2. DESARROLLO (construcción del conocimiento) - ~65% del tiempo
3. CIERRE (síntesis, evaluación formativa, metacognición) - ~20% del tiempo

Responde EXCLUSIVAMENTE con un JSON válido (sin texto antes ni después):

{
  "total_clases": número_total_de_clases,
  "clases": [
    {
      "numero": 1,
      "fecha": "DD/MM/YYYY",
      "dia_semana": "Lunes",
      "hora_inicio": "07:00",
      "hora_fin": "08:00",
      "semana": 1,
      "tema": "Título específico y descriptivo del tema de la clase",
      "objetivo": "Al finalizar la clase, el estudiante será capaz de...",
      "apertura": {
        "duracion": "X minutos",
        "actividad": "Nombre de la actividad de apertura",
        "descripcion": "Descripción detallada de cómo se realiza la actividad de apertura"
      },
      "desarrollo": {
        "duracion": "X minutos",
        "actividad": "Nombre de la actividad de desarrollo",
        "descripcion": "Descripción detallada del desarrollo de la clase con metodología ${data.metodologia}"
      },
      "cierre": {
        "duracion": "X minutos",
        "actividad": "Nombre de la actividad de cierre",
        "descripcion": "Descripción detallada de la actividad de cierre y evaluación formativa"
      },
      "recursos": ["Recurso 1", "Recurso 2"],
      "evaluacion_formativa": "Descripción de cómo se evalúa el aprendizaje en esta clase",
      "observaciones": "Consideraciones especiales para esta clase (puede estar vacío)"
    }
  ]
}

IMPORTANTE: Genera TODAS las clases del período completo. Si hay ${data.horario.length} clases por semana y ${data.semanasPeriodo} semanas, genera ${parseInt(data.semanasPeriodo) * data.horario.length} clases. Las actividades deben ser variadas, creativas y apropiadas para ${data.grado} de primaria usando metodología ${data.metodologia}.`;

  const response = await callClaude(prompt, 8000);
  return parseJSON(response, 'planeación de clases');
}

// ============================================================
// JSON PARSER (robust)
// ============================================================
function parseJSON(text, context) {
  // Try direct parse
  try {
    return JSON.parse(text);
  } catch (e) {}

  // Extract JSON block
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      return JSON.parse(jsonMatch[0]);
    } catch (e) {}
  }

  // Try to fix common issues
  try {
    const cleaned = text
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .replace(/,\s*}/g, '}')
      .replace(/,\s*]/g, ']')
      .trim();
    return JSON.parse(cleaned);
  } catch (e) {}

  throw new Error(`La IA no devolvió un formato válido para el ${context}. Intenta generar nuevamente.`);
}

// ============================================================
// RENDER: PLAN DE PERÍODO
// ============================================================
function renderPeriodoContent(plan, data) {
  const container = document.getElementById('periodo-content');

  const cronogramaRows = (plan.cronograma || []).map(item => `
    <tr>
      <td><strong>Semana ${item.semana}</strong><br/><small style="color:var(--text-muted)">${item.fechas || ''}</small></td>
      <td>${item.temas || ''}</td>
      <td>${item.actividades || ''}</td>
      <td>${item.evaluacion_formativa || ''}</td>
    </tr>
  `).join('');

  const makeList = (arr) => (arr || []).map(i => `<li>${i}</li>`).join('');

  container.innerHTML = `
    <div class="doc-header">
      <div class="doc-institution">${data.institucion}</div>
      <div class="doc-title">Plan de Período &mdash; ${data.area}</div>
      <div class="doc-meta">
        <span class="doc-meta-item"><i class="fas fa-graduation-cap"></i> ${data.grado}</span>
        <span class="doc-meta-item"><i class="fas fa-clock"></i> ${data.periodo}</span>
        <span class="doc-meta-item"><i class="fas fa-user"></i> ${data.nombreDocente}</span>
        <span class="doc-meta-item"><i class="fas fa-calendar"></i> ${data.anioEscolar}</span>
        <span class="doc-meta-item"><i class="fas fa-map-marker-alt"></i> ${data.municipio}, ${data.departamento}</span>
      </div>
    </div>

    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-bullseye"></i> Objetivo General</div>
      <div class="doc-text">${plan.objetivo_general || ''}</div>
    </div>

    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-list-check"></i> Objetivos Específicos</div>
      <ul class="doc-list">${makeList(plan.objetivos_especificos)}</ul>
    </div>

    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-star"></i> Competencias y DBA</div>
      <div class="doc-grid" style="grid-template-columns:1fr 1fr;gap:12px">
        <div class="doc-card">
          <div class="doc-card-title">Competencias MEN</div>
          <ul class="doc-list">${makeList(plan.competencias)}</ul>
        </div>
        <div class="doc-card">
          <div class="doc-card-title">DBA Referenciados</div>
          <ul class="doc-list">${makeList(plan.dba_referenciados)}</ul>
        </div>
      </div>
    </div>

    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-book"></i> Contenidos</div>
      <div class="doc-grid">
        <div class="doc-card">
          <div class="doc-card-title">Conceptuales</div>
          <ul class="doc-list">${makeList(plan.contenidos?.conceptuales)}</ul>
        </div>
        <div class="doc-card">
          <div class="doc-card-title">Procedimentales</div>
          <ul class="doc-list">${makeList(plan.contenidos?.procedimentales)}</ul>
        </div>
        <div class="doc-card">
          <div class="doc-card-title">Actitudinales</div>
          <ul class="doc-list">${makeList(plan.contenidos?.actitudinales)}</ul>
        </div>
      </div>
    </div>

    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-route"></i> Secuencia Didáctica</div>
      <div class="doc-grid">
        <div class="doc-card">
          <div class="doc-card-title" style="color:#1d4ed8">Apertura</div>
          <ul class="doc-list">${makeList(plan.secuencia_didactica?.apertura)}</ul>
        </div>
        <div class="doc-card">
          <div class="doc-card-title" style="color:#15803d">Desarrollo</div>
          <ul class="doc-list">${makeList(plan.secuencia_didactica?.desarrollo)}</ul>
        </div>
        <div class="doc-card">
          <div class="doc-card-title" style="color:#7e22ce">Cierre</div>
          <ul class="doc-list">${makeList(plan.secuencia_didactica?.cierre)}</ul>
        </div>
      </div>
    </div>

    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-ruler"></i> Evaluación</div>
      <div class="eval-grid">
        <div class="eval-card">
          <div class="eval-card-title">Criterios de Evaluación</div>
          <ul class="doc-list">${makeList(plan.evaluacion?.criterios)}</ul>
        </div>
        <div class="eval-card">
          <div class="eval-card-title">Instrumentos</div>
          <ul class="doc-list">${makeList(plan.evaluacion?.instrumentos)}</ul>
        </div>
      </div>
      <div class="porcentajes" style="margin-top:12px">
        <span class="porcentaje-badge porcentaje-ser"><i class="fas fa-heart"></i> ${plan.evaluacion?.porcentajes?.ser || 'Ser: 30%'}</span>
        <span class="porcentaje-badge porcentaje-saber"><i class="fas fa-brain"></i> ${plan.evaluacion?.porcentajes?.saber || 'Saber: 35%'}</span>
        <span class="porcentaje-badge porcentaje-hacer"><i class="fas fa-hands"></i> ${plan.evaluacion?.porcentajes?.hacer || 'Hacer: 35%'}</span>
      </div>
    </div>

    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-calendar-week"></i> Cronograma del Período</div>
      <div style="overflow-x:auto">
        <table class="cronograma-table">
          <thead>
            <tr>
              <th>Semana</th>
              <th>Temas</th>
              <th>Actividades</th>
              <th>Evaluación Formativa</th>
            </tr>
          </thead>
          <tbody>${cronogramaRows}</tbody>
        </table>
      </div>
    </div>

    ${plan.recursos_didacticos?.length ? `
    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-cubes"></i> Recursos Didácticos</div>
      <ul class="doc-list">${makeList(plan.recursos_didacticos)}</ul>
    </div>` : ''}

    ${plan.bibliografia?.length ? `
    <div class="doc-section">
      <div class="doc-section-title"><i class="fas fa-book-open"></i> Bibliografía</div>
      <ul class="doc-list">${makeList(plan.bibliografia)}</ul>
    </div>` : ''}
  `;
}

// ============================================================
// RENDER: PLANEACIÓN DE CLASES
// ============================================================
function renderClasesContent(clasesPlan, data) {
  const container = document.getElementById('clases-content');
  const clases = clasesPlan.clases || [];

  if (!clases.length) {
    container.innerHTML = '<p style="color:var(--text-muted);text-align:center;padding:40px">No se generaron clases.</p>';
    return;
  }

  const clasesHtml = clases.map(clase => `
    <div class="clase-card">
      <div class="clase-header">
        <span class="clase-num">Clase ${clase.numero} &bull; Semana ${clase.semana}</span>
        <span class="clase-titulo">${clase.tema || ''}</span>
        <span class="clase-fecha">
          <i class="fas fa-calendar-day"></i>
          ${clase.dia_semana || ''} ${clase.fecha || ''} &bull; ${clase.hora_inicio || ''}–${clase.hora_fin || ''}
        </span>
      </div>
      <div class="clase-body">
        <div class="doc-section">
          <div class="doc-section-title"><i class="fas fa-bullseye"></i> Objetivo de la clase</div>
          <div class="doc-text">${clase.objetivo || ''}</div>
        </div>

        <div class="momento momento-apertura">
          <div class="momento-header">
            <span class="momento-title"><i class="fas fa-door-open"></i> Apertura</span>
            <span class="momento-duracion">${clase.apertura?.duracion || ''}</span>
          </div>
          <div class="momento-actividad">${clase.apertura?.actividad || ''}</div>
          <div class="momento-desc">${clase.apertura?.descripcion || ''}</div>
        </div>

        <div class="momento momento-desarrollo">
          <div class="momento-header">
            <span class="momento-title"><i class="fas fa-chalkboard-teacher"></i> Desarrollo</span>
            <span class="momento-duracion">${clase.desarrollo?.duracion || ''}</span>
          </div>
          <div class="momento-actividad">${clase.desarrollo?.actividad || ''}</div>
          <div class="momento-desc">${clase.desarrollo?.descripcion || ''}</div>
        </div>

        <div class="momento momento-cierre">
          <div class="momento-header">
            <span class="momento-title"><i class="fas fa-flag-checkered"></i> Cierre</span>
            <span class="momento-duracion">${clase.cierre?.duracion || ''}</span>
          </div>
          <div class="momento-actividad">${clase.cierre?.actividad || ''}</div>
          <div class="momento-desc">${clase.cierre?.descripcion || ''}</div>
        </div>
      </div>
      <div class="clase-footer">
        <div class="clase-footer-item">
          <span class="clase-footer-label"><i class="fas fa-cubes"></i> Recursos</span>
          <span class="clase-footer-value">${(clase.recursos || []).join(', ') || 'Ver plan de período'}</span>
        </div>
        <div class="clase-footer-item">
          <span class="clase-footer-label"><i class="fas fa-check-double"></i> Evaluación formativa</span>
          <span class="clase-footer-value">${clase.evaluacion_formativa || ''}</span>
        </div>
        ${clase.observaciones ? `
        <div class="clase-footer-item" style="grid-column:1/-1">
          <span class="clase-footer-label"><i class="fas fa-sticky-note"></i> Observaciones</span>
          <span class="clase-footer-value">${clase.observaciones}</span>
        </div>` : ''}
      </div>
    </div>
  `).join('');

  container.innerHTML = `
    <div class="doc-header">
      <div class="doc-institution">${data.institucion}</div>
      <div class="doc-title">Planeación de Clases &mdash; ${data.area}</div>
      <div class="doc-meta">
        <span class="doc-meta-item"><i class="fas fa-graduation-cap"></i> ${data.grado}</span>
        <span class="doc-meta-item"><i class="fas fa-clock"></i> ${data.periodo}</span>
        <span class="doc-meta-item"><i class="fas fa-user"></i> ${data.nombreDocente}</span>
        <span class="doc-meta-item"><i class="fas fa-list-ol"></i> ${clases.length} clases</span>
      </div>
    </div>
    ${clasesHtml}
  `;
}

// ============================================================
// SHOW RESULTS
// ============================================================
function showResults(data) {
  document.getElementById('form-section').classList.add('hidden');
  document.getElementById('results-section').classList.remove('hidden');
  document.getElementById('results-subtitle').textContent =
    `${data.area} · ${data.grado} · ${data.periodo} · ${data.institucion}`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetToForm() {
  document.getElementById('results-section').classList.add('hidden');
  document.getElementById('form-section').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================
// TAB SWITCHING
// ============================================================
function switchTab(tab) {
  document.querySelectorAll('.tab-btn').forEach(btn =>
    btn.classList.toggle('active', btn.dataset.tab === tab)
  );
  document.getElementById('tab-periodo').classList.toggle('hidden', tab !== 'periodo');
  document.getElementById('tab-clases').classList.toggle('hidden',  tab !== 'clases');
}

// ============================================================
// PDF EXPORT
// ============================================================
async function exportPDF(type) {
  const btn = type === 'periodo'
    ? document.getElementById('btn-pdf-periodo')
    : document.getElementById('btn-pdf-clases');

  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-circle-notch fa-spin"></i> Generando PDF...';
  btn.disabled = true;

  try {
    const { jsPDF } = window.jspdf;

    // Make sure we're on the right tab for rendering
    if (type === 'periodo') switchTab('periodo');
    else switchTab('clases');

    await sleep(200);

    const contentEl = type === 'periodo'
      ? document.getElementById('periodo-content')
      : document.getElementById('clases-content');

    const data = formDataCache;
    const docTitle = type === 'periodo'
      ? `Plan de Período - ${data.area} ${data.grado}`
      : `Planeación de Clases - ${data.area} ${data.grado}`;

    const canvas = await html2canvas(contentEl, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff'
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth  = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const contentWidth = pageWidth - (margin * 2);

    // Calculate image dimensions
    const imgWidth  = canvas.width;
    const imgHeight = canvas.height;
    const ratio     = contentWidth / (imgWidth / (96 / 25.4));
    const pdfImgW   = contentWidth;
    const pdfImgH   = (imgHeight / imgWidth) * pdfImgW;

    const totalPages = Math.ceil(pdfImgH / (pageHeight - margin * 2));

    for (let page = 0; page < totalPages; page++) {
      if (page > 0) pdf.addPage();

      // Header bar (flag colors)
      pdf.setFillColor(252, 209, 22); pdf.rect(0, 0, pageWidth * 0.5,  2, 'F');
      pdf.setFillColor(0,  56, 147);  pdf.rect(pageWidth * 0.5, 0, pageWidth * 0.25, 2, 'F');
      pdf.setFillColor(206, 17, 38);  pdf.rect(pageWidth * 0.75, 0, pageWidth * 0.25, 2, 'F');

      const sourceY = page * (pageHeight - margin * 2);
      pdf.addImage(
        imgData,
        'PNG',
        margin,
        margin,
        pdfImgW,
        pdfImgH,
        '',
        'FAST',
        0,
      );

      // Clip to page
      pdf.setGState(pdf.GState({ opacity: 1 }));

      // Footer
      pdf.setFontSize(8);
      pdf.setTextColor(150, 150, 150);
      pdf.text(
        `${docTitle} · ${data.institucion} · Página ${page + 1} de ${totalPages}`,
        pageWidth / 2,
        pageHeight - 4,
        { align: 'center' }
      );
    }

    const fileName = `${type === 'periodo' ? 'Plan-Periodo' : 'Planeacion-Clases'}_${data.area}_${data.grado}_${data.periodo}.pdf`
      .replace(/\s+/g, '-')
      .replace(/[°ñáéíóú]/g, c => ({
        '°':'', 'ñ':'n', 'á':'a', 'é':'e', 'í':'i', 'ó':'o', 'ú':'u'
      }[c] || c));

    pdf.save(fileName);

  } catch (err) {
    console.error('PDF error:', err);
    showError('No se pudo generar el PDF. Intenta imprimir la página (Ctrl+P) como alternativa.');
  } finally {
    btn.innerHTML = originalText;
    btn.disabled = false;
  }
}

// ============================================================
// LOADING UI
// ============================================================
function showLoading() {
  document.getElementById('loading-overlay').classList.remove('hidden');
}

function hideLoading() {
  document.getElementById('loading-overlay').classList.add('hidden');
  resetLoadingSteps();
}

function setLoadingStep(num, state) {
  const el = document.getElementById(`ls-${num}`);
  if (!el) return;
  el.classList.remove('waiting', 'done');

  const icons = { active: 'fa-circle-notch fa-spin', done: 'fa-check-circle', waiting: 'fa-circle' };
  const i = el.querySelector('i');
  if (i) {
    i.className = `fas ${icons[state] || 'fa-circle'}`;
  }
  if (state === 'waiting') el.classList.add('waiting');
  if (state === 'done') el.classList.add('done');
}

function resetLoadingSteps() {
  [1, 2, 3].forEach(n => setLoadingStep(n, 'waiting'));
}

// ============================================================
// ERROR UI
// ============================================================
function showError(msg) {
  document.getElementById('error-message').textContent = msg;
  document.getElementById('error-modal').classList.remove('hidden');
}

function closeError() {
  document.getElementById('error-modal').classList.add('hidden');
}

// ============================================================
// TOAST (simple notification)
// ============================================================
function showToast(msg, type = 'info') {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = msg;
  toast.style.cssText = `
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
    background: ${type === 'error' ? '#CE1126' : '#003893'};
    color: white; padding: 12px 24px; border-radius: 8px;
    font-size: 0.88rem; font-weight: 600; z-index: 9999;
    box-shadow: 0 4px 16px rgba(0,0,0,0.25);
    animation: fadeIn 0.3s ease;
  `;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}
