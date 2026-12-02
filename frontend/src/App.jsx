import { useState } from "react";
import Login from "./views/Login";
import VistaGeneral from "./views/VistaGeneral";
import "./App.css";

function App() {
  const [usuario, setUsuario] = useState(() => {
    const guardado = localStorage.getItem("usuario");
    return guardado ? JSON.parse(guardado) : null;
  });

  function iniciarSesion(datosUsuario) {
    setUsuario(datosUsuario);
  }

  function cerrarSesion() {
    localStorage.removeItem("token");
    localStorage.removeItem("usuario");
    setUsuario(null);
  }

  if (usuario === null) {
    return <Login onIngresar={iniciarSesion} />;
  }

  return (
    <VistaGeneral
      usuario={usuario}
      onCerrarSesion={cerrarSesion}
    />
  );
}

export default App;