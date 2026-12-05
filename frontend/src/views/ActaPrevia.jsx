import Header from "../components/Header";
import Footer from "../components/Footer";
import {
  formatearFecha,
  nombreJugadorEnPartido,
  equipoDelLado,
} from "../utils/partidos";

export default function ActaPrevia({
  cambiarVista,
  usuario,
  onCerrarSesion,
  partidoId,
  listaPartidos,
  listaEventos,
}) {
  const partido = listaPartidos.find((p) => p._id === partidoId);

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
    (evento) => String(evento.partidoId) === String(partido._id)
  );

  const amonestaciones = eventosDelPartido.filter((e) => e.tipo === "amarilla");
  const expulsiones = eventosDelPartido.filter((e) => e.tipo === "roja");
  const otrasIncidencias = eventosDelPartido.filter(
    (e) => e.tipo !== "gol" && e.tipo !== "amarilla" && e.tipo !== "roja"
  );

  function contarEventosJugador(lado, dorsal, tipo) {
    return eventosDelPartido.filter(
      (evento) =>
        evento.lado === lado &&
        Number(evento.dorsal) === Number(dorsal) &&
        evento.tipo === tipo
    ).length;
  }

  function contarGolesLado(lado) {
    return eventosDelPartido.filter((e) => e.lado === lado && e.tipo === "gol")
      .length;
  }

  function textoTarjeta(lado, dorsal) {
    if (contarEventosJugador(lado, dorsal, "roja") > 0) return "Roja";
    if (contarEventosJugador(lado, dorsal, "amarilla") > 0) return "Amarilla";
    return "Sin tarjeta";
  }

  function mostrarIncidencias(lista) {
    if (lista.length === 0) {
      return <div className="incidencia-item">No ocurridas</div>;
    }
    return lista.map((evento) => {
      const equipo = equipoDelLado(partido, evento.lado);
      return (
        <div key={evento._id} className="incidencia-item">
          <strong>{equipo.nombre}:</strong>{" "}
          {nombreJugadorEnPartido(partido, evento.lado, evento.dorsal)} (min{" "}
          {evento.minuto}&apos;)
          {evento.observacion ? `: ${evento.observacion}` : ""}
        </div>
      );
    });
  }

  const lados = [
    { key: "local", equipo: partido.local },
    { key: "visita", equipo: partido.visita },
  ];

  return (
    <>
      <Header
        usuario={usuario}
        cambiarVista={cambiarVista}
        onCerrarSesion={onCerrarSesion}
      />

      <main className="main-container">
        <a
          href="#"
          className="btn-secondary enlace-volver"
          onClick={(e) => {
            e.preventDefault();
            cambiarVista("detalle");
          }}
        >
          Volver al Detalle
        </a>
        <h2>Acta del Partido</h2>

        <section>
          <h3>
            Partido del {formatearFecha(partido.fecha)} a las {partido.hora} hrs
          </h3>
          <dl className="info-list">
            <div>
              <dt>Encuentro</dt>
              <dd>
                {partido.local.nombre} vs {partido.visita.nombre}
              </dd>
            </div>
            <div>
              <dt>Cancha</dt>
              <dd>{partido.cancha}</dd>
            </div>
            <div>
              <dt>Estado</dt>
              <dd>{partido.estado}</dd>
            </div>
          </dl>

          <h3>Cuerpo Arbitral</h3>
          <ul className="referee-list">
            <li>
              <span className="role">Árbitro Central:</span>{" "}
              <span>{partido.arbitros.central}</span>
            </li>
            <li>
              <span className="role">Árbitro Asistente 1:</span>{" "}
              <span>{partido.arbitros.asistente1}</span>
            </li>
            <li>
              <span className="role">Árbitro Asistente 2:</span>{" "}
              <span>{partido.arbitros.asistente2}</span>
            </li>
            <li>
              <span className="role">Cuarto Árbitro:</span>{" "}
              <span>{partido.arbitros.cuarto}</span>
            </li>
          </ul>
        </section>

        <section>
          <h3>Estadísticas de Jugadores</h3>
          <div className="Tablas_info">
            {lados.map(({ key, equipo }) => {
              const capitan = equipo.jugadores.find(
                (j) => j.dorsal === equipo.capitan
              );
              const tarjetasEquipo = eventosDelPartido.filter(
                (evento) =>
                  evento.lado === key &&
                  (evento.tipo === "amarilla" || evento.tipo === "roja")
              );

              return (
                <table key={key} className="tabla-equipo">
                  <thead>
                    <tr>
                      <th colSpan="3">{equipo.nombre}</th>
                    </tr>
                    <tr>
                      <th>Jugador</th>
                      <th>Gol</th>
                      <th>Tarjeta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {equipo.jugadores.map((jugador) => (
                      <tr key={jugador.dorsal}>
                        <td>{jugador.nombre}</td>
                        <td>
                          {contarEventosJugador(key, jugador.dorsal, "gol")}
                        </td>
                        <td>{textoTarjeta(key, jugador.dorsal)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>
                        <strong>TOTAL</strong>
                      </td>
                      <td>{contarGolesLado(key)}</td>
                      <td>{tarjetasEquipo.length}</td>
                    </tr>
                    <tr>
                      <td colSpan="3">
                        Capitán: {capitan ? capitan.nombre : "-"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              );
            })}
          </div>

          <div style={{ marginBottom: "20px" }}>
            <a
              href="#"
              className="btn-secondary"
              onClick={(e) => {
                e.preventDefault();
                cambiarVista("plantel");
              }}
            >
              Ver Planteles Completos
            </a>
          </div>

          <table className="tabla-resultado">
            <caption>RESULTADO</caption>
            <thead>
              <tr>
                <th>EQUIPO</th>
                <th>{partido.local.nombre}</th>
                <th>{partido.visita.nombre}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Goles</th>
                <td>{contarGolesLado("local")}</td>
                <td>{contarGolesLado("visita")}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section>
          <h3>Incidencias de jugadores</h3>
          <ul className="incidencias-list">
            <li>
              Amonestaciones
              {mostrarIncidencias(amonestaciones)}
            </li>
            <li>
              Expulsiones
              {mostrarIncidencias(expulsiones)}
            </li>
            <li>
              Otras incidencias
              {mostrarIncidencias(otrasIncidencias)}
            </li>
          </ul>
        </section>
      </main>

      <Footer />
    </>
  );
}
