import Header from "../components/Header";
import Footer from "../components/Footer";
import {
  nombreCompeticion,
  nombreEstado,
  formatearFecha,
} from "../utils/partidos";
import { useState } from "react";
import {
  apiActualizarEstadoPartido,
  apiCrearEvento,
  apiEliminarEvento,
} from "../api";

export default function PartidoDetalle({
  cambiarVista,
  usuario,
  onCerrarSesion,
  partidoId,
  listaPartidos,
  setListaPartidos,
  listaEventos,
  setListaEventos,
}) {
  const partido = listaPartidos.find((p) => p._id === partidoId);
  const puedeRegistrar =
    usuario.rol === "arbitro" || usuario.rol === "admin";

  const [minuto, setMinuto] = useState("");
  const [lado, setLado] = useState("local");
  const [dorsal, setDorsal] = useState("");
  const [tipoEvento, setTipoEvento] = useState("gol");
  const [observacion, setObservacion] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  if (!partido) {
    return (
      <main className="main-container">
        <p>Partido no encontrado.</p>
        <button type="button" onClick={() => cambiarVista("partidos")}>
          Volver
        </button>
      </main>
    );
  }

  const eventosDelPartido = listaEventos.filter(
    (e) => String(e.partidoId) === String(partido._id)
  );

  const golesLocal = eventosDelPartido.filter(
    (e) => e.lado === "local" && e.tipo === "gol"
  ).length;
  const golesVisita = eventosDelPartido.filter(
    (e) => e.lado === "visita" && e.tipo === "gol"
  ).length;

  const jugadoresEquipoActual =
    lado === "local" ? partido.local.jugadores : partido.visita.jugadores;

  async function manejarCambioEstado(nuevoEstado) {
    setError("");
    setCargando(true);
    try {
      const res = await apiActualizarEstadoPartido(partido._id, nuevoEstado);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo cambiar el estado");
        return;
      }
      setListaPartidos((prev) =>
        prev.map((p) => (p._id === partido._id ? data : p))
      );
    } catch {
      setError("Error de red al cambiar estado");
    } finally {
      setCargando(false);
    }
  }

  async function registrarEvento(e) {
    e.preventDefault();
    setError("");
    setCargando(true);
    try {
      const res = await apiCrearEvento({
        partidoId: partido._id,
        minuto: Number(minuto),
        tipo: tipoEvento,
        lado,
        dorsal: Number(dorsal),
        observacion,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo registrar el evento");
        return;
      }
      setListaEventos((prev) => [...prev, data]);
      setMinuto("");
      setDorsal("");
      setObservacion("");
    } catch {
      setError("Error de red al registrar evento");
    } finally {
      setCargando(false);
    }
  }

  async function borrarEvento(id) {
    if (!window.confirm("¿Eliminar este evento?")) return;
    setError("");
    try {
      const res = await apiEliminarEvento(id);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "No se pudo eliminar");
        return;
      }
      setListaEventos((prev) => prev.filter((ev) => ev._id !== id));
    } catch {
      setError("Error de red al eliminar evento");
    }
  }

  return (
    <>
      <Header
        usuario={usuario}
        cambiarVista={cambiarVista}
        onCerrarSesion={onCerrarSesion}
      />

      <main className="main-container">
        <h2>Detalle del Partido</h2>
        {error && <p style={{ color: "crimson" }}>{error}</p>}

        <div className="scoreboard">
          <h3>
            {partido.local.nombre} vs {partido.visita.nombre}
          </h3>
          {partido.estado !== "programado" && (
            <div className="score">
              {golesLocal} - {golesVisita}
            </div>
          )}
          <span
            className={
              partido.estado === "programado" ? "badge badge-prog" : "badge"
            }
          >
            {nombreEstado(partido.estado)}
          </span>
        </div>

        <div className="grid-2-cols">
          <section aria-labelledby="titulo-competicion">
            <h3 id="titulo-competicion">
              {nombreCompeticion(partido.competicionId)}
            </h3>

            <dl className="info-list">
              <div>
                <dt>Fecha y hora</dt>
                <dd>
                  <time dateTime={`${partido.fecha}T${partido.hora}`}>
                    {formatearFecha(partido.fecha)} a las {partido.hora} hrs
                  </time>
                </dd>
              </div>
              <div>
                <dt>Cancha / Estadio</dt>
                <dd>{partido.cancha}</dd>
              </div>
              <div>
                <dt>Árbitro central</dt>
                <dd>{partido.arbitros.central}</dd>
              </div>
            </dl>

            <div className="actions-group">
              <p>
                <strong>Acciones disponibles:</strong>
              </p>
              <a
                href="#"
                className="btn-secondary"
                onClick={(e) => {
                  e.preventDefault();
                  cambiarVista("plantel");
                }}
              >
                Ver plantel de los Equipos
              </a>

              {puedeRegistrar && partido.estado === "programado" && (
                <button
                  type="button"
                  style={{
                    width: "100%",
                    marginBottom: "10px",
                    backgroundColor: "#3b82f6",
                    borderColor: "#3b82f6",
                  }}
                  disabled={cargando}
                  onClick={() => manejarCambioEstado("en-curso")}
                >
                  Iniciar Partido
                </button>
              )}

              {puedeRegistrar && partido.estado === "en-curso" && (
                <button
                  type="button"
                  style={{
                    width: "100%",
                    marginBottom: "10px",
                    backgroundColor: "#ef4444",
                    borderColor: "#ef4444",
                  }}
                  disabled={cargando}
                  onClick={() => manejarCambioEstado("finalizado")}
                >
                  Cerrar Encuentro
                </button>
              )}

              <button
                type="button"
                style={{ width: "100%" }}
                onClick={() => cambiarVista("acta")}
              >
                Ingresar al Acta Digital
              </button>
            </div>
          </section>

          <section aria-labelledby="titulo_arbitros">
            <h3 id="titulo_arbitros">Cuerpo Arbitral Designado</h3>
            <ul className="referee-list">
              <li>
                <span className="role">Árbitro Central:</span>
                <span>{partido.arbitros.central}</span>
              </li>
              <li>
                <span className="role">Árbitro Asistente 1:</span>
                <span>{partido.arbitros.asistente1}</span>
              </li>
              <li>
                <span className="role">Árbitro Asistente 2:</span>
                <span>{partido.arbitros.asistente2}</span>
              </li>
              <li>
                <span className="role">Cuarto Árbitro:</span>
                <span>{partido.arbitros.cuarto}</span>
              </li>
            </ul>

            {puedeRegistrar && partido.estado === "en-curso" && (
              <div
                style={{
                  marginTop: "24px",
                  paddingTop: "16px",
                  borderTop: "1px solid rgba(255, 255, 255, 0.1)",
                }}
              >
                <h3
                  style={{
                    fontSize: "16px",
                    marginBottom: "12px",
                    color: "#a78bfa",
                  }}
                >
                  Registrar Evento
                </h3>
                <form
                  onSubmit={registrarEvento}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <div style={{ display: "flex", gap: "10px" }}>
                    <label htmlFor="lado" className="visually-hidden">
                      Equipo
                    </label>
                    <select
                      id="lado"
                      value={lado}
                      onChange={(e) => {
                        setLado(e.target.value);
                        setDorsal("");
                      }}
                      style={{ flex: 1 }}
                    >
                      <option value="local">{partido.local.nombre}</option>
                      <option value="visita">{partido.visita.nombre}</option>
                    </select>

                    <label htmlFor="minuto" className="visually-hidden">
                      Minuto
                    </label>
                    <input
                      id="minuto"
                      type="number"
                      placeholder="Min"
                      min="0"
                      max="120"
                      value={minuto}
                      onChange={(e) => setMinuto(e.target.value)}
                      style={{ width: "70px" }}
                      required
                    />
                  </div>

                  <div style={{ display: "flex", gap: "10px" }}>
                    <label htmlFor="dorsal" className="visually-hidden">
                      Jugador
                    </label>
                    <select
                      id="dorsal"
                      value={dorsal}
                      onChange={(e) => setDorsal(e.target.value)}
                      style={{ flex: 1 }}
                      required
                    >
                      <option value="" disabled>
                        Seleccionar Jugador
                      </option>
                      {jugadoresEquipoActual.map((j) => (
                        <option key={j.dorsal} value={j.dorsal}>
                          #{j.dorsal} - {j.nombre}
                        </option>
                      ))}
                    </select>

                    <label htmlFor="tipo" className="visually-hidden">
                      Tipo
                    </label>
                    <select
                      id="tipo"
                      value={tipoEvento}
                      onChange={(e) => setTipoEvento(e.target.value)}
                      style={{ flex: 1 }}
                    >
                      <option value="gol">Gol</option>
                      <option value="amarilla">T. Amarilla</option>
                      <option value="roja">T. Roja</option>
                    </select>
                  </div>

                  <label htmlFor="obs" className="visually-hidden">
                    Observaciones
                  </label>
                  <input
                    id="obs"
                    type="text"
                    placeholder="Observaciones (opcional)"
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                  />

                  <button
                    type="submit"
                    disabled={cargando}
                    style={{
                      backgroundColor: "#10b981",
                      borderColor: "#10b981",
                    }}
                  >
                    Agregar Evento
                  </button>
                </form>

                <h4 style={{ marginTop: "16px" }}>Cronología</h4>
                {eventosDelPartido.length === 0 ? (
                  <p>Sin eventos aún.</p>
                ) : (
                  <ul>
                    {eventosDelPartido.map((ev) => (
                      <li key={ev._id}>
                        {ev.minuto}&apos; {ev.tipo} ({ev.lado} #{ev.dorsal})
                        {" · "}
                        <a
                          href="#"
                          onClick={(e) => {
                            e.preventDefault();
                            borrarEvento(ev._id);
                          }}
                        >
                          Eliminar
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}
