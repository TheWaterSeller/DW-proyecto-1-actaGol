import { roles, competiciones, estados } from "../data/datos";

export function nombreRol(rolId) {
  const rolEncontrado = roles.find((rol) => rol.id === rolId);
  return rolEncontrado ? rolEncontrado.nombre : "";
}

export function nombreCompeticion(competicionId) {
  const competicionEncontrada = competiciones.find(
    (competicion) => competicion.id === competicionId
  );
  return competicionEncontrada ? competicionEncontrada.nombre : competicionId;
}

export function nombreEstado(estadoId) {
  const estadoEncontrado = estados.find((estado) => estado.id === estadoId);
  return estadoEncontrado ? estadoEncontrado.nombre : estadoId;
}

export function formatearFecha(fecha) {
  if (!fecha) return "";
  const partes = fecha.split("-");
  if (partes.length !== 3) return fecha;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export function filtrarPartidos(listaPartidos, competicionId, estadoId) {
  return listaPartidos.filter((partido) => {
    const coincideCompeticion =
      competicionId === "todas" || partido.competicionId === competicionId;
    const coincideEstado = estadoId === "todos" || partido.estado === estadoId;
    return coincideCompeticion && coincideEstado;
  });
}

export function equipoDelLado(partido, lado) {
  return lado === "visita" ? partido.visita : partido.local;
}

export function nombreJugadorEnPartido(partido, lado, dorsal) {
  const equipo = equipoDelLado(partido, lado);
  const jugador = equipo.jugadores.find((j) => j.dorsal === Number(dorsal));
  return jugador ? jugador.nombre : "";
}
