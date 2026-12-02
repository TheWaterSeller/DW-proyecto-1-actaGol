import { useState } from "react";

export default function Login({ onIngresar }) {
  const [email, setEmail] = useState("admin@actagol.cl");
  const [password, setPassword] = useState("123456");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setCargando(true);

    try {
      const res = await fetch("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error al iniciar sesión");
        return;
      }

      // Guardamos el token y el usuario para mantener la sesión
      localStorage.setItem("token", data.token);
      localStorage.setItem("usuario", JSON.stringify(data.usuario));

      onIngresar(data.usuario);
    } catch (err) {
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

            {error && <p style={{ color: "red" }}>{error}</p>}

            <div>
              <label htmlFor="email">Correo electrónico:</label>
              <input
                type="email"
                id="email"
                name="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@actagol.cl"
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

            <button type="submit" disabled={cargando}>
              {cargando ? "Ingresando..." : "Entrar"}
            </button>
          </fieldset>
        </form>
      </section>
    </main>
  );
}