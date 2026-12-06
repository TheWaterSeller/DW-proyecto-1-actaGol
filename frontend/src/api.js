// Acceso a la API (clase 12 + proxy de la clase 16).
// Con el proxy de Vite, las rutas /api van al backend.

async function pedir(ruta, opciones = {}) {
  const { headers, ...resto } = opciones;
  const respuesta = await fetch(ruta, {
    credentials: "same-origin",
    ...resto,
    headers: { "Content-Type": "application/json", ...(headers || {}) },
  });
  if (respuesta.status === 401 && ruta !== "/api/login" && ruta !== "/api/me") {
    window.dispatchEvent(new Event("sesion-expirada"));
  }
  return respuesta;
}

export async function apiLogin(email, password) {
  return pedir("/api/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function apiMe() {
  return pedir("/api/me");
}

export async function apiLogout() {
  return pedir("/api/logout", { method: "POST" });
}

export async function apiListarPartidos() {
  return pedir("/api/partidos");
}

export async function apiCrearPartido(datos) {
  return pedir("/api/partidos", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export async function apiActualizarEstadoPartido(id, estado) {
  return pedir(`/api/partidos/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ estado }),
  });
}

export async function apiEliminarPartido(id) {
  return pedir(`/api/partidos/${id}`, { method: "DELETE" });
}

export async function apiListarEventos(partidoId) {
  const q = partidoId ? `?partidoId=${partidoId}` : "";
  return pedir(`/api/eventos${q}`);
}

export async function apiCrearEvento(datos) {
  return pedir("/api/eventos", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export async function apiActualizarEvento(id, datos) {
  return pedir(`/api/eventos/${id}`, {
    method: "PATCH",
    body: JSON.stringify(datos),
  });
}

export async function apiEliminarEvento(id) {
  return pedir(`/api/eventos/${id}`, { method: "DELETE" });
}

export async function apiObtenerEquipos() {
  return pedir("/api/equipos");
}

export async function apiCrearEquipo(datos) {
  return pedir("/api/equipos", {
    method: "POST",
    body: JSON.stringify(datos),
  });
}

export async function apiAgregarJugador(equipoId, jugador) {
  return pedir(`/api/equipos/${equipoId}/jugadores`, {
    method: "POST",
    body: JSON.stringify(jugador),
  });
}