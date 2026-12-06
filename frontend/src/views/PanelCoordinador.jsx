import { useState, useEffect } from "react";
import { competiciones, equipos as equiposBase } from "../data/datos";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { apiCrearPartido, apiObtenerEquipos } from "../api";

export default function PanelCoordinador({
  cambiarVista,
  usuario,
  onCerrarSesion,
  onCreado,
}) {
  const [competicion, setCompeticion] = useState(competiciones[0].id);
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [cancha, setCancha] = useState("");
  const [listaEquipos, setListaEquipos] = useState(equiposBase);
  const [localId, setLocalId] = useState(equiposBase[0].id);
  const [visitaId, setVisitaId] = useState(equiposBase[1].id);
  const [central, setCentral] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    async function cargarEquipos() {
      try {
        const res = await apiObtenerEquipos();
        if (res.ok) {
          const equiposDB = await res.json();
          const normalizados = equiposDB.map((eq) => ({
            ...eq,
            id: eq._id,
            capitan: eq.capitan ?? eq.jugadores?.[0]?.dorsal,
          }));
          setListaEquipos([...equiposBase, ...normalizados]);
        }
      } catch {
        // Si falla, mantiene los equipos base
      }
    }
    cargarEquipos();
  }, []);

  const ahora = new Date();
  const hoy = `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, "0")}-${String(ahora.getDate()).padStart(2, "0")}`;

  if (usuario.rol !== "coordinador" && usuario.rol !== "admin") {
    return (
      <main className="main-container">
        <p>No tienes permiso para programar partidos.</p>
        <button type="button" onClick={() => cambiarVista("partidos")}>
          Volver
        </button>
      </main>
    );
  }

  const crearPartido = async (e) => {
    e.preventDefault();
    setError("");

    if (localId === visitaId) {
      setError("Un equipo no puede jugar contra sí mismo.");
      return;
    }

    const fechaHoraPartido = new Date(`${fecha}T${hora}:00`);
    if (fechaHoraPartido < new Date()) {
      setError("No puedes programar un partido para una fecha u hora que ya pasó.");
      return;
    }

    const local = listaEquipos.find((eq) => eq.id === localId);
    const visita = listaEquipos.find((eq) => eq.id === visitaId);

    setCargando(true);
    try {
      const res = await apiCrearPartido({
        competicionId: competicion,
        fecha,
        hora,
        cancha,
        arbitroCentral: central,
        local,
        visita,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "No se pudo crear el partido");
        return;
      }
      await onCreado();
    } catch {
      setError("Error de red al crear el partido");
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <Header
        usuario={usuario}
        cambiarVista={cambiarVista}
        onCerrarSesion={onCerrarSesion}
      />
      <main className="main-container">
        <section style={{ maxWidth: "600px", margin: "0 auto" }}>
          <h2>Programar Nuevo Partido</h2>
          {error && <p style={{ color: "crimson" }}>{error}</p>}
          <form
            onSubmit={crearPartido}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              marginTop: "20px",
            }}
          >
            <div>
              <label htmlFor="competicion">Competición:</label>
              <select
                id="competicion"
                value={competicion}
                onChange={(e) => setCompeticion(e.target.value)}
              >
                {competiciones.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}>
                <label htmlFor="fecha">Fecha:</label>
                <input
                  id="fecha"
                  type="date"
                  min={hoy}
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="hora">Hora:</label>
                <input
                  id="hora"
                  type="time"
                  value={hora}
                  onChange={(e) => setHora(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="cancha">Cancha:</label>
              <input
                id="cancha"
                type="text"
                value={cancha}
                onChange={(e) => setCancha(e.target.value)}
                required
              />
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <div style={{ flex: 1 }}>
                <label htmlFor="local">Local:</label>
                <select
                  id="local"
                  value={localId}
                  onChange={(e) => setLocalId(e.target.value)}
                >
                  {listaEquipos.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor="visita">Visita:</label>
                <select
                  id="visita"
                  value={visitaId}
                  onChange={(e) => setVisitaId(e.target.value)}
                >
                  {listaEquipos.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="central">Árbitro Central:</label>
              <input
                id="central"
                type="text"
                value={central}
                onChange={(e) => setCentral(e.target.value)}
                required
              />
            </div>

            <button type="submit" style={{ marginTop: "10px" }} disabled={cargando}>
              {cargando ? "Guardando..." : "Programar Partido"}
            </button>
          </form>
        </section>
      </main>
      <Footer />
    </>
  );
}