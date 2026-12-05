// Script administrativo: crea UN usuario de prueba (clase 16).
// Ejecutar una sola vez: npm run crear-usuario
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

await mongoose.connect(process.env.MONGODB_URI);
await Usuario.init();

const email = "admin@actagol.cl";
const existente = await Usuario.findOne({ email });
if (existente) {
  console.log(`Ya existe el usuario ${email}. No se creo otro.`);
  await mongoose.disconnect();
  process.exit(0);
}

await Usuario.create({
  email,
  passwordHash: await argon2.hash(clave),
  rol: "admin",
});

console.log(`Usuario creado: ${email} (rol admin)`);
console.log("La clave es la de SEED_PASSWORD en tu .env");
await mongoose.disconnect();
