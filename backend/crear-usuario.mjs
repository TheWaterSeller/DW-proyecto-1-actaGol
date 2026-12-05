// Script administrativo: crea usuarios de prueba (clase 16).
// Ejecutar: npm run crear-usuario
import "dotenv/config";
import mongoose from "mongoose";
import * as argon2 from "argon2";
import { Usuario } from "./usuario.mjs";

const clave = process.env.SEED_PASSWORD;
if (!clave || clave.length < 12 || clave.length > 128) {
  throw new Error("Clave requerida: 12 a 128 caracteres (SEED_PASSWORD en .env)");
}

if (!process.env.MONGODB_URI) {
  throw new Error("Falta MONGODB_URI en .env");
}

const cuentas = [
  { email: "admin@actagol.cl", rol: "admin" },
  { email: "arbitro@actagol.cl", rol: "arbitro" },
  { email: "coordinador@actagol.cl", rol: "coordinador" },
];

await mongoose.connect(process.env.MONGODB_URI);
await Usuario.init();

const hash = await argon2.hash(clave);

for (const cuenta of cuentas) {
  const existente = await Usuario.findOne({ email: cuenta.email });
  if (existente) {
    existente.passwordHash = hash;
    existente.rol = cuenta.rol;
    await existente.save();
    console.log(`Actualizado: ${cuenta.email} (${cuenta.rol})`);
  } else {
    await Usuario.create({
      email: cuenta.email,
      passwordHash: hash,
      rol: cuenta.rol,
    });
    console.log(`Creado: ${cuenta.email} (${cuenta.rol})`);
  }
}

console.log("Clave = SEED_PASSWORD del .env");
await mongoose.disconnect();
