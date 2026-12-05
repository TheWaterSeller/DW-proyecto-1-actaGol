import { useState } from "react";
import { apiLogin } from "../api";

export default function Login({ onIngresar }) {
  const [email, setEmail] = useState("arbitro@actagol.cl");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setCargando(true);

    try {
      const res = await apiLogin(email, password);
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data.error || "No se pudo iniciar sesion");
        return;
      }

      // El rol lo entrega el servidor; el formulario no lo elige.
      onIngresar(data);
    } catch {
      setError("No se pudo conectar con el servidor");
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="login-container">
      <section>
        <h1>ActaGol</h1>
        <p>Plataforma digital para el registro arbitral</p>

        <form onSubmit={handleSubmit}>
          <fieldset>
            <legend>Ingreso a la plataforma</legend>

            <div>
              <label htmlFor="email">Correo electrónico:</label>
              <input
                type="email"
                id="email"
                name="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="arbitro@actagol.cl"
              />
            </div>

            <div>
              <label htmlFor="password">Contraseña:</label>
              <input
                type="password"
                id="password"
                name="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && <p style={{ color: "crimson" }}>{error}</p>}

            <button type="submit" disabled={cargando}>
              {cargando ? "Ingresando..." : "Entrar"}
            </button>
          </fieldset>
        </form>
      </section>
    </main>
  );
}
