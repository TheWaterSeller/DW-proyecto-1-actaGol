import { useState, useEffect } from "react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { apiObtenerEquipos, apiCrearEquipo, apiAgregarJugador } from "../api";

export default function PanelAdmin({ usuario, cambiarVista, onCerrarSesion }) {
  const [equipos, setEquipos] = useState([]);
  const [nombreEquipo, setNombreEquipo] = useState("");
  const [ciudad, setCiudad] = useState("");

  const [equipoId, setEquipoId] = useState("");
  const [nombreJugador, setNombreJugador] = useState("");
  const [dorsal, setDorsal] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  const cargarEquipos = async () => {
    const res = await apiObtenerEquipos();
    if (res.ok) {
      const data = await res.json();
      setEquipos(data);
      if (data.length > 0 && !equipoId) setEquipoId(data[0]._id);
    }
  };

  useEffect(() => {
    cargarEquipos();
  }, []);

  if (usuario.rol !== "admin") {
    return (
      <main className="main-container">
        <p>No tienes permiso para gestionar equipos.</p>
        <button type="button" onClick={() => cambiarVista("partidos")}>Volver</button>
      </main>
    );
  }

  const crearEquipo = async (e) => {
    e.preventDefault();
    setError("");
    setMensaje("");
    const res = await apiCrearEquipo({ nombre: nombreEquipo, ciudad });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error || "Error al crear equipo");
    setNombreEquipo("");
    setCiudad("");
    setMensaje("Equipo creado");
    cargarEquipos();
  };

  const agregarJugador = async (e) => {
    e.preventDefault();
    setError("");
    setMensaje("");
    const res = await apiAgregarJugador(equipoId, {
      nombre: nombreJugador,
      dorsal: Number(dorsal),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error || "Error al agregar jugador");
    setNombreJugador("");
    setDorsal("");
    setMensaje("Jugador agregado");
    cargarEquipos();
  };

  return (
    <>
      <Header usuario={usuario} cambiarVista={cambiarVista} onCerrarSesion={onCerrarSesion} />
      <main className="main-container" style={{ maxWidth: "600px", margin: "0 auto" }}>
        <h2>Gestión de Equipos (Admin)</h2>
        {error && <p style={{ color: "crimson" }}>{error}</p>}
        {mensaje && <p style={{ color: "green" }}>{mensaje}</p>}

        <form onSubmit={crearEquipo} style={{ display: "flex", flexDirection: "column", gap: "10px", marginBottom: "30px" }}>
          <h3>Nuevo Equipo</h3>
          <input placeholder="Nombre del equipo" value={nombreEquipo} onChange={(e) => setNombreEquipo(e.target.value)} required />
          <input placeholder="Ciudad (opcional)" value={ciudad} onChange={(e) => setCiudad(e.target.value)} />
          <button type="submit">Crear Equipo</button>
        </form>

        <form onSubmit={agregarJugador} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <h3>Agregar Jugador</h3>
          <select value={equipoId} onChange={(e) => setEquipoId(e.target.value)} required>
            {equipos.map((eq) => (
              <option key={eq._id} value={eq._id}>{eq.nombre}</option>
            ))}
          </select>
          <input placeholder="Nombre del jugador" value={nombreJugador} onChange={(e) => setNombreJugador(e.target.value)} required />
          <input type="number" min="1" placeholder="Dorsal" value={dorsal} onChange={(e) => setDorsal(e.target.value)} required />
          <button type="submit" disabled={!equipoId}>Agregar Jugador</button>
        </form>
      </main>
      <Footer />
    </>
  );
}