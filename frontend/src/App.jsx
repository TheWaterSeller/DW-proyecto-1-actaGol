import { useEffect, useState } from "react";
import Login from "./views/Login";
import VistaGeneral from "./views/VistaGeneral";
import { apiMe, apiLogout } from "./api";
import "./App.css";

function App() {
  const [usuario, setUsuario] = useState(null);
  const [cargandoSesion, setCargandoSesion] = useState(true);
  const [errorSesion, setErrorSesion] = useState("");

  // Al montar: recuperar sesión con /api/me (clase 16).
  useEffect(() => {
    async function recuperar() {
      setErrorSesion("");
      try {
        const me = await apiMe();
        if (me.status === 401) {
          setUsuario(null);
        } else if (me.ok) {
          setUsuario(await me.json());
        } else {
          setErrorSesion("Error consultando sesion");
        }
      } catch {
        setErrorSesion("No se pudo conectar con el servidor");
      } finally {
        setCargandoSesion(false);
      }
    }
    recuperar();
  }, []);

  async function cerrarSesion() {
    try {
      await apiLogout();
    } catch {
      // Aunque falle la red, limpiamos la vista local.
    }
    setUsuario(null);
  }

  if (cargandoSesion) {
    return (
      <main className="login-container">
        <p>Comprobando sesion...</p>
      </main>
    );
  }

  if (errorSesion && !usuario) {
    return (
      <main className="login-container">
        <p style={{ color: "crimson" }}>{errorSesion}</p>
        <p>¿Está corriendo el backend en el puerto 3000?</p>
        <Login onIngresar={setUsuario} />
      </main>
    );
  }

  if (usuario === null) {
    return <Login onIngresar={setUsuario} />;
  }

  return <VistaGeneral usuario={usuario} onCerrarSesion={cerrarSesion} />;
}

export default App;
