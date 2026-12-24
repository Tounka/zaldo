import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { compartirEscucha, detenerEscuchas, hayEscucha } from "./escuchas.js";

const espera = (ms) => new Promise((resolver) => { setTimeout(resolver, ms); });

const contador = () => {
  const cuenta = { abiertas: 0, cerradas: 0, caer: null };
  cuenta.iniciar = (alCaer) => {
    cuenta.abiertas += 1;
    cuenta.caer = alCaer;
    return () => { cuenta.cerradas += 1; };
  };
  return cuenta;
};

afterEach(detenerEscuchas);

test("dos pantallas comparten una sola suscripción", async () => {
  const c = contador();
  const soltarA = compartirEscucha("doc", c.iniciar, 5);
  const soltarB = compartirEscucha("doc", c.iniciar, 5);
  soltarA();
  await espera(15);
  assert.deepEqual([c.abiertas, c.cerradas], [1, 0]);
  soltarB();
  await espera(15);
  assert.deepEqual([c.abiertas, c.cerradas], [1, 1]);
  assert.equal(hayEscucha("doc"), false);
});

test("volver antes de que venza la espera conserva la suscripción", async () => {
  const c = contador();
  compartirEscucha("doc", c.iniciar, 20)();
  const soltar = compartirEscucha("doc", c.iniciar, 20);
  await espera(35);
  assert.deepEqual([c.abiertas, c.cerradas], [1, 0]);
  soltar();
});

test("soltar dos veces no descuenta el uso de otra pantalla", async () => {
  const c = contador();
  const soltarA = compartirEscucha("doc", c.iniciar, 5);
  compartirEscucha("doc", c.iniciar, 5);
  soltarA();
  soltarA();
  await espera(15);
  assert.equal(c.cerradas, 0);
});

test("si Firestore corta la escucha, la siguiente petición abre otra", () => {
  const c = contador();
  compartirEscucha("doc", c.iniciar);
  c.caer();
  assert.equal(hayEscucha("doc"), false);
  compartirEscucha("doc", c.iniciar);
  assert.equal(c.abiertas, 2);
});

test("cerrar sesión detiene todo, y soltar después no falla", async () => {
  const c = contador();
  const soltar = compartirEscucha("a", c.iniciar, 5);
  compartirEscucha("b", c.iniciar, 5);
  detenerEscuchas();
  soltar();
  await espera(15);
  assert.deepEqual([c.abiertas, c.cerradas], [2, 2]);
});
