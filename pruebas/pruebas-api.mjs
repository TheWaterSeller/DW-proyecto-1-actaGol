import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execSync } from "node:child_process";

try {
  process.loadEnvFile(); // lee .env del directorio actual si existe
} catch {
  /* sin .env: se usan las variables del entorno */
}

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const ORIGEN = process.env.APP_ORIGIN || "http://localhost:5173";
const CLAVE = process.env.PRUEBA_PASSWORD || process.env.SEED_PASSWORD;
const ARCHIVO_ESTADO = path.join(AQUI, "estado-pruebas.json");
const EMAIL = {
  admin: "admin@actagol.cl",
  arbitro: "arbitro@actagol.cl",
  coordinador: "coordinador@actagol.cl",
};
const INEXISTENTE = "000000000000000000000000";

const fase = process.argv[2];
if (!["antes", "despues"].includes(fase)) {
  console.error("Uso: node pruebas/pruebas-api.mjs antes|despues");
  process.exit(2);
}
if (!CLAVE) {
  console.error("Falta PRUEBA_PASSWORD (o SEED_PASSWORD en .env)");
  process.exit(2);
}

// ---------- utilidades ----------
const resultados = [];

function registrar(id, caso, esperado, obtenido, ok, nota = "") {
  resultados.push({ id, caso, esperado, obtenido, ok, nota });
  console.log(
    `${ok ? "OK   " : "FALLA"} ${id.padEnd(4)} ${caso} | esperado ${esperado}, obtenido ${obtenido}${nota ? ` | ${nota}` : ""}`
  );
}

function verificar(id, caso, r, esperado, condicion = () => true, evidencia = "") {
  const ok = r.status === esperado && Boolean(condicion(r));
  const detalle = ok
    ? evidencia
    : `${evidencia} ${r.json?.error ?? r.texto.slice(0, 80)}`.trim();
  registrar(id, caso, `HTTP ${esperado}`, `HTTP ${r.status}`, ok, detalle);
}

// Cliente HTTP con su propia cookie de sesion (fetch de Node no guarda cookies).
function nuevoCliente() {
  let cookie = "";
  return {
    cookie: () => cookie,
    fijarCookie: (c) => {
      cookie = c;
    },
    async pedir(metodo, ruta, cuerpo, { origen = ORIGEN } = {}) {
      const headers = {};
      if (cuerpo !== undefined) headers["Content-Type"] = "application/json";
      if (cookie) headers.Cookie = cookie;
      if (origen && metodo !== "GET") headers.Origin = origen;
      const r = await fetch(BASE + ruta, {
        method: metodo,
        headers,
        body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
        redirect: "manual",
      });
      for (const c of r.headers.getSetCookie?.() ?? []) {
        const par = c.split(";")[0];
        if (par.startsWith("sid=")) {
          cookie = par === "sid=" || /Expires=Thu, 01 Jan 1970/i.test(c) ? "" : par;
        }
      }
      const texto = await r.text();
      let json = null;
      try {
        json = JSON.parse(texto);
      } catch {
        /* cuerpo vacio o no JSON */
      }
      return { status: r.status, texto, json };
    },
  };
}

async function ingresar(email) {
  const c = nuevoCliente();
  const r = await c.pedir("POST", "/api/login", { email, password: CLAVE });
  if (r.status === 429) {
    console.error(
      "Limite de intentos de login (429). Espera 15 minutos o reinicia Express y repite."
    );
    process.exit(2);
  }
  return { c, r };
}

function cuerpoPartido(extra = {}) {
  const s = Date.now().toString(36);
  const jug = (p) => [
    { dorsal: 1, nombre: `${p} Uno`, titular: true },
    { dorsal: 2, nombre: `${p} Dos`, titular: true },
    { dorsal: 3, nombre: `${p} Tres`, titular: false },
  ];
  return {
    competicionId: "apertura-2026",
    fecha: "2026-12-20",
    hora: "15:30",
    cancha: "Cancha de pruebas",
    arbitroCentral: "Arbitro Prueba",
    local: { id: `pba-${s}-a`, nombre: "Prueba A", capitan: 1, jugadores: jug("A") },
    visita: { id: `pba-${s}-b`, nombre: "Prueba B", capitan: 1, jugadores: jug("B") },
    ...extra,
  };
}

// ---------- fase 1: antes de reiniciar ----------
async function faseAntes() {
  const sinSesion = nuevoCliente();
  verificar("A1", "GET /api/partidos sin sesión", await sinSesion.pedir("GET", "/api/partidos"), 401);

  const malo = await nuevoCliente().pedir("POST", "/api/login", {
    email: EMAIL.arbitro,
    password: CLAVE + "x",
  });
  verificar("A2", "Login con clave incorrecta", malo, 401);

  const { c: arb, r: ra } = await ingresar(EMAIL.arbitro);
  verificar(
    "A3",
    "Login válido (árbitro) sin exponer el hash",
    ra,
    200,
    (r) => r.json?.rol === "arbitro" && !/passwordHash|\$argon2/.test(r.texto)
  );
  verificar(
    "A4",
    "GET /api/me devuelve la identidad",
    await arb.pedir("GET", "/api/me"),
    200,
    (r) => r.json?.email === EMAIL.arbitro
  );
  const { c: coord } = await ingresar(EMAIL.coordinador);
  const { c: adm } = await ingresar(EMAIL.admin);

  const cuentaPartidos = async () => {
    const j = (await arb.pedir("GET", "/api/partidos")).json;
    return Array.isArray(j) ? j.length : -1;
  };

  // Permisos (3.3)
  let n0 = await cuentaPartidos();
  let r = await arb.pedir("POST", "/api/partidos", cuerpoPartido());
  verificar("A5", "Árbitro no puede crear partidos (rol)", r, 403, () => true, `partidos ${n0}`);

  n0 = await cuentaPartidos();
  r = await coord.pedir("POST", "/api/partidos", cuerpoPartido(), { origen: null });
  const n1 = await cuentaPartidos();
  verificar("A6", "Escritura sin cabecera Origin", r, 403, () => n0 === n1, `partidos ${n0}→${n1}`);

  // CRUD (1.1 y 1.2)
  const rp = await coord.pedir("POST", "/api/partidos", cuerpoPartido());
  verificar("B1", "Coordinador crea partido", rp, 201, (x) => /^[a-f0-9]{24}$/.test(x.json?._id));
  const pid = rp.json?._id;

  r = await coord.pedir("POST", "/api/eventos", { partidoId: pid, minuto: 5, tipo: "gol", lado: "local", dorsal: 1 });
  verificar("A7", "Coordinador no puede registrar eventos (rol)", r, 403);

  r = await arb.pedir("DELETE", `/api/partidos/${pid}`);
  const g0 = await arb.pedir("GET", `/api/partidos/${pid}`);
  verificar("A8", "Árbitro no puede eliminar partidos (rol)", r, 403, () => g0.status === 200, "el partido sigue existiendo");

  r = await arb.pedir("GET", `/api/partidos/${pid}`);
  verificar("B2", "GET del partido por _id", r, 200, (x) => x.json?._id === pid && x.json?.estado === "programado");

  r = await arb.pedir("PATCH", `/api/partidos/${pid}`, { estado: "en-curso" });
  verificar("B3", "Iniciar partido (PATCH estado)", r, 200, (x) => x.json?.estado === "en-curso");

  const contar = async () => {
    const j = (await arb.pedir("GET", `/api/eventos?partidoId=${pid}`)).json;
    return Array.isArray(j) ? j.length : -1;
  };
  const base = { minuto: 10, tipo: "gol", lado: "local", dorsal: 1 };

  const e1 = await arb.pedir("POST", "/api/eventos", { partidoId: pid, ...base });
  verificar("B4", "Crear evento (gol local #1)", e1, 201, (x) => /^[a-f0-9]{24}$/.test(x.json?._id));
  const e1id = e1.json?._id;

  r = await arb.pedir("GET", `/api/eventos?partidoId=${pid}`);
  verificar("B5", "Listar eventos del partido", r, 200, (x) => Array.isArray(x.json) && x.json.some((e) => e._id === e1id));

  r = await arb.pedir("PATCH", `/api/eventos/${e1id}`, { minuto: 12, observacion: "Gol de cabeza" });
  verificar("B6", "Actualizar evento (minuto y observación)", r, 200, (x) => x.json?.minuto === 12 && x.json?.observacion === "Gol de cabeza");

  const e2 = await arb.pedir("POST", "/api/eventos", { partidoId: pid, minuto: 30, tipo: "amarilla", lado: "visita", dorsal: 2, observacion: "Falta táctica" });
  verificar("B7", "Crear segundo evento (amarilla visita #2)", e2, 201);
  const e2id = e2.json?._id;

  const tmp = await arb.pedir("POST", "/api/eventos", { partidoId: pid, minuto: 40, tipo: "gol", lado: "visita", dorsal: 1 });
  const tmpId = tmp.json?._id;
  r = await arb.pedir("DELETE", `/api/eventos/${tmpId}`);
  verificar("B8", "Eliminar evento: 204 sin cuerpo", r, 204, (x) => x.texto === "");
  r = await arb.pedir("GET", `/api/eventos/${tmpId}`);
  verificar("B9", "El evento eliminado ya no existe", r, 404);

  // Validación en el servidor (1.3): cada rechazo debe dejar la base igual
  const rechazo = async (id, caso, cuerpo) => {
    const antes = await contar();
    const x = await arb.pedir("POST", "/api/eventos", { partidoId: pid, ...base, ...cuerpo });
    const despues = await contar();
    verificar(id, caso, x, 400, () => antes === despues, `eventos ${antes}→${despues}`);
  };
  await rechazo("C1", "Minuto vacío", { minuto: "" });
  await rechazo("C2", "Minuto fuera de rango (130)", { minuto: 130 });
  await rechazo("C3", "Minuto no entero (12.5)", { minuto: 12.5 });
  await rechazo("C4", "Dorsal que no está en el plantel (99)", { dorsal: 99 });
  await rechazo("C5", "Tipo inexistente", { tipo: "penal" });
  await rechazo("C6", "Lado inexistente", { lado: "otro" });

  // Regla de consistencia: expulsado no registra más eventos
  const roja = await arb.pedir("POST", "/api/eventos", { partidoId: pid, minuto: 50, tipo: "roja", lado: "visita", dorsal: 3 });
  verificar("C7", "Registrar roja a visita #3", roja, 201);
  await rechazo("C8", "Jugador expulsado no recibe más eventos", { minuto: 55, lado: "visita", dorsal: 3 });

  r = await arb.pedir("GET", "/api/partidos/abc");
  verificar("C9", "ID con formato inválido", r, 400);
  r = await arb.pedir("GET", `/api/partidos/${INEXISTENTE}`);
  verificar("C10", "ID válido que no existe", r, 404);

  n0 = await cuentaPartidos();
  const repetido = cuerpoPartido();
  repetido.local.jugadores[1].dorsal = 1;
  r = await coord.pedir("POST", "/api/partidos", repetido);
  verificar("C11", "Partido con dorsales repetidos", r, 400, () => true, `partidos ${n0}`);
  const nDespues = await cuentaPartidos();
  registrar("C11b", "…y no se guardó nada", `${n0} partidos`, `${nDespues} partidos`, n0 === nDespues);

  r = await coord.pedir("POST", "/api/partidos", cuerpoPartido({ fecha: "31/12/2026" }));
  verificar("C12", "Partido con fecha de formato inválido", r, 400);

  // Reglas de estado con un partido auxiliar
  const rq = await coord.pedir("POST", "/api/partidos", cuerpoPartido({ cancha: "Cancha pruebas cierre" }));
  const qid = rq.json?._id;
  await arb.pedir("PATCH", `/api/partidos/${qid}`, { estado: "en-curso" });
  await arb.pedir("PATCH", `/api/partidos/${qid}`, { estado: "finalizado" });
  const rr = await arb.pedir("PATCH", `/api/partidos/${qid}`, { estado: "programado" });
  const gq = await arb.pedir("GET", `/api/partidos/${qid}`);
  verificar("C13", "No se reabre un partido finalizado", rr, 400, () => gq.json?.estado === "finalizado", "el estado sigue finalizado");
  r = await arb.pedir("POST", "/api/eventos", { partidoId: qid, ...base });
  verificar("C14", "No se registran eventos en partido finalizado", r, 400);
  r = await adm.pedir("DELETE", `/api/partidos/${qid}`);
  verificar("C15", "Limpieza: admin elimina el partido auxiliar", r, 204, (x) => x.texto === "");

  // Guardar el registro que debe sobrevivir al reinicio
  const lista = (await arb.pedir("GET", `/api/eventos?partidoId=${pid}`)).json;
  const guardados = Array.isArray(lista) ? lista : [];
  const gp = (await arb.pedir("GET", `/api/partidos/${pid}`)).json ?? {};
  const estado = {
    partidoId: pid,
    cancha: gp.cancha,
    estado: gp.estado,
    eventos: guardados.map((e) => ({
      _id: e._id,
      minuto: e.minuto,
      tipo: e.tipo,
      lado: e.lado,
      dorsal: e.dorsal,
      observacion: e.observacion,
    })),
  };
  fs.writeFileSync(ARCHIVO_ESTADO, JSON.stringify(estado, null, 2));
  console.log("\nRegistro para la prueba de persistencia (anótalo en la evidencia):");
  console.log(JSON.stringify(estado, null, 2));
  void e2id;
  console.log("\nAhora reinicia SOLO Express y ejecuta: node pruebas/pruebas-api.mjs despues");
}

// ---------- fase 2: después de reiniciar ----------
async function faseDespues() {
  if (!fs.existsSync(ARCHIVO_ESTADO)) {
    console.error("No hay estado previo. Ejecuta primero la fase 'antes'.");
    process.exit(2);
  }
  const est = JSON.parse(fs.readFileSync(ARCHIVO_ESTADO, "utf8"));
  const { c: arb } = await ingresar(EMAIL.arbitro);
  const { c: adm } = await ingresar(EMAIL.admin);

  let r = await arb.pedir("GET", `/api/partidos/${est.partidoId}`);
  verificar(
    "P1",
    "Tras reiniciar Express: mismo partido (_id, cancha, estado)",
    r,
    200,
    (x) => x.json?._id === est.partidoId && x.json?.cancha === est.cancha && x.json?.estado === est.estado,
    `_id ${est.partidoId}`
  );

  r = await arb.pedir("GET", `/api/eventos?partidoId=${est.partidoId}`);
  const actuales = Array.isArray(r.json) ? r.json : [];
  const iguales = est.eventos.every((e) => {
    const a = actuales.find((x) => x._id === e._id);
    return a && a.minuto === e.minuto && a.tipo === e.tipo && a.lado === e.lado && a.dorsal === e.dorsal && a.observacion === e.observacion;
  });
  verificar("P2", "Tras reiniciar: los eventos conservan _id y valores", r, 200, () => iguales && actuales.length === est.eventos.length, `${actuales.length} eventos`);

  r = await adm.pedir("DELETE", `/api/partidos/${est.partidoId}`);
  verificar("P3", "Admin elimina el partido: 204 sin cuerpo", r, 204, (x) => x.texto === "");
  r = await adm.pedir("GET", `/api/partidos/${est.partidoId}`);
  verificar("P4", "El partido eliminado devuelve 404", r, 404);
  r = await adm.pedir("GET", `/api/eventos?partidoId=${est.partidoId}`);
  verificar("P5", "Sus eventos se eliminaron en cascada", r, 200, (x) => Array.isArray(x.json) && x.json.length === 0);

  const vieja = arb.cookie();
  r = await arb.pedir("POST", "/api/logout");
  verificar("P6", "Logout: 204 sin cuerpo", r, 204, (x) => x.texto === "");
  const reuso = nuevoCliente();
  reuso.fijarCookie(vieja);
  r = await reuso.pedir("GET", "/api/partidos");
  verificar("P7", "La cookie anterior ya no da acceso", r, 401);

  fs.unlinkSync(ARCHIVO_ESTADO);
}

// ---------- ejecución y evidencia ----------
function version() {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: AQUI, stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "desconocida (no es un repositorio git)";
  }
}

try {
  if (fase === "antes") await faseAntes();
  else await faseDespues();
} catch (e) {
  console.error(`\nNo se pudo completar (¿está corriendo la API en ${BASE}?):`, e.cause?.code ?? e.message);
  process.exit(2);
}

const fallas = resultados.filter((x) => !x.ok);
const sello = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "").replace(/^(\d{8})/, "$1-");
const esc = (t) => String(t).replace(/\|/g, "\\|");
const md = [
  `# Resultados de pruebas — fase ${fase}`,
  "",
  `- Fecha: ${new Date().toISOString()}`,
  `- API probada: ${BASE}`,
  `- Versión (commit): ${version()}`,
  `- Resultado: ${resultados.length - fallas.length} de ${resultados.length} casos correctos`,
  "",
  "| ID | Caso | Esperado | Obtenido | Resultado | Evidencia / nota |",
  "|---|---|---|---|---|---|",
  ...resultados.map((x) => `| ${x.id} | ${esc(x.caso)} | ${x.esperado} | ${x.obtenido} | ${x.ok ? "OK" : "FALLA"} | ${esc(x.nota)} |`),
  "",
].join("\n");
const salida = path.join(AQUI, `resultados-${fase}-${sello}.md`);
fs.writeFileSync(salida, md);
console.log(`\n${resultados.length - fallas.length}/${resultados.length} correctos. Evidencia: ${salida}`);
process.exit(fallas.length ? 1 : 0);