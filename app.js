/* =========================================================
   APTIA - CEREBRO COMPARTIDO (app.js)
   ========================================================= */

const CLAVE_PERSONAS = "aptia_personas_v6";
const CLAVE_ACCESOS = "aptia_accesos_v6";
const DIAS_VIGENCIA_CHARLA = 30;
const DIAS_ALERTA_VENCIMIENTO = 30;

function obtenerHoySinHora() {
  const ahora = new Date();
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
}

function textoAFecha(fechaTexto) {
  if (!fechaTexto || typeof fechaTexto !== "string") return null;
  const partes = fechaTexto.trim().split("-");
  if (partes.length !== 3) return null;
  return new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
}

function sumarDiasTexto(fechaTexto, diasASumar) {
  const fecha = textoAFecha(fechaTexto);
  if (!fecha) return "";
  fecha.setDate(fecha.getDate() + diasASumar);
  const a = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  const d = String(fecha.getDate()).padStart(2, "0");
  return a + "-" + m + "-" + d;
}

function fechaDesdeHoy(dias) {
  const hoy = obtenerHoySinHora();
  hoy.setDate(hoy.getDate() + dias);
  const a = hoy.getFullYear();
  const m = String(hoy.getMonth() + 1).padStart(2, "0");
  const d = String(hoy.getDate()).padStart(2, "0");
  return a + "-" + m + "-" + d;
}

function calcularDiasRestantes(fechaTexto) {
  const fecha = textoAFecha(fechaTexto);
  if (!fecha) return null;
  const hoy = obtenerHoySinHora();
  return Math.round((fecha.getTime() - hoy.getTime()) / (1000 * 60 * 60 * 24));
}

function formatoDDMMAAAA(fechaTexto) {
  const fecha = textoAFecha(fechaTexto);
  if (!fecha) return "-";
  const d = String(fecha.getDate()).padStart(2, "0");
  const m = String(fecha.getMonth() + 1).padStart(2, "0");
  return d + "/" + m + "/" + fecha.getFullYear();
}

// 5 personas de ejemplo para que puedas escanear y probar en el Panel
function crearPersonasIniciales() {
  return [
    {
      id: "1",
      nombre: "Carlos Méndez",
      empresa: "Constructora Norte",
      charlaFecha: fechaDesdeHoy(-5) // Vigente -> APTO ("Todo en regla")
    },
    {
      id: "2",
      nombre: "Lucía Pérez",
      empresa: "Leonida",
      charlaFecha: "" // Sin charla -> NO APTO ("No recibió la charla de seguridad")
    },
    {
      id: "3",
      nombre: "Andrés Rojas",
      empresa: "Leonida",
      charlaFecha: fechaDesdeHoy(-20) // Le quedan 10 días -> APTO ("Todo en regla", cuenta en Vencimientos)
    },
    {
      id: "4",
      nombre: "Sofía Morales",
      empresa: "Mi Empresa",
      charlaFecha: fechaDesdeHoy(-38) // Vencida -> NO APTO ("Charla de seguridad vencida el ...")
    },
    {
      id: "5",
      nombre: "Diego Herrera",
      empresa: "Mi Empresa",
      charlaFecha: fechaDesdeHoy(-2) // Vigente -> APTO ("Todo en regla")
    }
  ];
}

function crearAccesosIniciales() {
  return [
    {
      id: "ACC-1",
      personaId: "1",
      fecha: fechaDesdeHoy(0),
      resultado: "Permitido",
      motivo: "Todo en regla"
    }
  ];
}

function inicializarDatos() {
  if (!localStorage.getItem(CLAVE_PERSONAS)) {
    localStorage.setItem(CLAVE_PERSONAS, JSON.stringify(crearPersonasIniciales()));
  }
  if (!localStorage.getItem(CLAVE_ACCESOS)) {
    localStorage.setItem(CLAVE_ACCESOS, JSON.stringify(crearAccesosIniciales()));
  }
}

function obtenerPersonas() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_PERSONAS)) || [];
  } catch (e) {
    return [];
  }
}

function buscarPersonaPorId(id) {
  const buscado = String(id || "").trim();
  return obtenerPersonas().find(function (p) {
    return String(p.id) === buscado;
  }) || null;
}

function obtenerAccesos() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_ACCESOS)) || [];
  } catch (e) {
    return [];
  }
}

function guardarAccesos(lista) {
  localStorage.setItem(CLAVE_ACCESOS, JSON.stringify(lista));
}

// Registra el escaneo en localStorage y actualiza el Panel
function registrarIngreso(personaId) {
  const persona = buscarPersonaPorId(personaId);
  if (!persona) return null;

  const estadoCalculado = calcularEstado(persona);
  const listaAccesos = obtenerAccesos();

  const nuevoIngreso = {
    id: "ACC-" + Date.now(),
    personaId: String(persona.id),
    fecha: fechaDesdeHoy(0),
    resultado: estadoCalculado.apto ? "Permitido" : "Denegado",
    motivo: estadoCalculado.motivo
  };

  listaAccesos.unshift(nuevoIngreso);
  guardarAccesos(listaAccesos);

  return {
    ingreso: nuevoIngreso,
    persona: persona,
    estado: estadoCalculado
  };
}

// Regla de estado:
// - Si es APTO -> motivo: "Todo en regla"
// - Si es NO APTO -> motivo: "No recibió la charla de seguridad" (o fecha vencida)
function calcularEstado(persona) {
  if (!persona || !persona.charlaFecha) {
    return {
      apto: false,
      textoEstado: "NO APTO",
      motivo: "No recibió la charla de seguridad",
      porVencer: false
    };
  }

  const fechaVenceCharla = sumarDiasTexto(persona.charlaFecha, DIAS_VIGENCIA_CHARLA);
  const diasCharla = calcularDiasRestantes(fechaVenceCharla);

  if (diasCharla < 0) {
    return {
      apto: false,
      textoEstado: "NO APTO",
      motivo: "Charla de seguridad vencida el " + formatoDDMMAAAA(fechaVenceCharla),
      porVencer: false
    };
  }

  return {
    apto: true,
    textoEstado: "APTO",
    motivo: "Todo en regla",
    porVencer: diasCharla <= DIAS_ALERTA_VENCIMIENTO
  };
}

// Menú lateral compartido
function renderMenu(paginaActiva) {
  const barra = document.getElementById("barra-lateral");
  if (!barra) return;

  const enlaces = [
    { archivo: "Aptia.html", texto: "Panel", disponible: true },
    { archivo: "#", texto: "Contratistas", disponible: false },
    { archivo: "#", texto: "Accesos", disponible: false },
    { archivo: "#", texto: "Vencimientos", disponible: false },
    { archivo: "#", texto: "Reportes", disponible: false }
  ];

  const htmlEnlaces = enlaces
    .map(function (item) {
      if (!item.disponible) {
        return '<a href="#" class="opcion-menu" onclick="avisarNoDisponible(event)">' + item.texto + "</a>";
      }
      const clase = item.archivo === paginaActiva ? "opcion-menu activo" : "opcion-menu";
      return '<a href="' + item.archivo + '" class="' + clase + '">' + item.texto + "</a>";
    })
    .join("");

  const claseGuardia = "opcion-menu opcion-guardia" + (paginaActiva === "guardia.html" ? " activo" : "");

  barra.innerHTML =
    '<div class="marca"><img src="logo-aptia-oscuro.png" alt="Logo de Aptia" class="logo-aptia"></div>' +
    '<nav class="menu">' +
    htmlEnlaces +
    '<a href="guardia.html" class="' + claseGuardia + '">Modo guardia</a>' +
    "</nav>";
}

function avisarNoDisponible(evento) {
  if (evento) evento.preventDefault();
  alert("Disponible en la siguiente versión");
}

// Genera el QR que apunta directo a guardia.html?id=X
function dibujarQR(contenedor, personaId, tamano) {
  if (!contenedor) return;
  const medida = tamano || 170;
  contenedor.innerHTML = "";

  const rutaBase = window.location.href.substring(0, window.location.href.lastIndexOf("/") + 1);
  const urlDestino = rutaBase + "guardia.html?id=" + encodeURIComponent(personaId);

  if (typeof window.QRCode === "function") {
    new window.QRCode(contenedor, {
      text: urlDestino,
      width: medida,
      height: medida,
      colorDark: "#0F2A4A",
      colorLight: "#FFFFFF"
    });
    return;
  }

  const canvas = document.createElement("canvas");
  canvas.width = medida;
  canvas.height = medida;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, medida, medida);
  ctx.strokeStyle = "#0F2A4A";
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, medida - 20, medida - 20);
  ctx.fillStyle = "#0F2A4A";
  ctx.font = "bold 16px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("QR ID: " + personaId, medida / 2, medida / 2);
  contenedor.appendChild(canvas);
}

inicializarDatos();
