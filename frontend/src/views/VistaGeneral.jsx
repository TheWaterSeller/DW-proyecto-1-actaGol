import { useEffect, useState } from "react";
import Partidos from "./Partidos";
import PartidoDetalle from "./PartidoDetalle";
import ActaPrevia from "./ActaPrevia";
import Plantel from "./Plantel";
import PanelCoordinador from "./PanelCoordinador";
import { apiListarPartidos, apiListarEventos } from "../api";
import PanelAdmin from "./PanelAdmin";

export default function VistaGeneral({ usuario, onCerrarSesion }) {
  const [vistaActual, setVistaActual] = useState("partidos");
  const [partidoId, setPartidoId] = useState(null);

  const [listaPartidos, setListaPartidos] = useState([]);
  const [listaEventos, setListaEventos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  async function cargarDatos() {
    setCargando(true);
    setError("");
    try {
      const [rPartidos, rEventos] = await Promise.all([
        apiListarPartidos(),
        apiListarEventos(),
      ]);

      if (!rPartidos.ok || !rEventos.ok) {
        throw new Error("No se pudieron cargar los datos");
      }

      setListaPartidos(await rPartidos.json());
      setListaEventos(await rEventos.json());
    } catch {
      setError("Error al cargar partidos/eventos. Revisa el backend.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, []);

  const cambiarVista = (vista, id) => {
    setVistaActual(vista);
    if (id !== undefined) {
      setPartidoId(id);
    }
  };

  if (cargando) {
    return (
      <main className="main-container">
        <p>Cargando datos...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="main-container">
        <p style={{ color: "crimson" }}>{error}</p>
        <button type="button" onClick={cargarDatos}>
          Reintentar
        </button>
        <button type="button" onClick={onCerrarSesion}>
          Cerrar sesión
        </button>
      </main>
    );
  }

  return (
    <>
      {vistaActual === "partidos" && (
        <Partidos
          cambiarVista={cambiarVista}
          usuario={usuario}
          onCerrarSesion={onCerrarSesion}
          listaPartidos={listaPartidos}
          onRecargar={cargarDatos}
        />
      )}
      {vistaActual === "detalle" && (
        <PartidoDetalle
          cambiarVista={cambiarVista}
          usuario={usuario}
          onCerrarSesion={onCerrarSesion}
          partidoId={partidoId}
          listaPartidos={listaPartidos}
          setListaPartidos={setListaPartidos}
          listaEventos={listaEventos}
          setListaEventos={setListaEventos}
        />
      )}
      {vistaActual === "acta" && (
        <ActaPrevia
          cambiarVista={cambiarVista}
          usuario={usuario}
          onCerrarSesion={onCerrarSesion}
          partidoId={partidoId}
          listaPartidos={listaPartidos}
          listaEventos={listaEventos}
        />
      )}
      {vistaActual === "plantel" && (
        <Plantel
          cambiarVista={cambiarVista}
          usuario={usuario}
          onCerrarSesion={onCerrarSesion}
          partidoId={partidoId}
          listaPartidos={listaPartidos}
        />
      )}
      {vistaActual === "coordinador" && (
        <PanelCoordinador
          cambiarVista={cambiarVista}
          usuario={usuario}
          onCerrarSesion={onCerrarSesion}
          onCreado={async () => {
            await cargarDatos();
            cambiarVista("partidos");
          }}
        />
      )}
      {vistaActual === "admin" && (
     <PanelAdmin
       cambiarVista={cambiarVista}
       usuario={usuario}
       onCerrarSesion={onCerrarSesion}
     />
   )}
    </>
  );
}
