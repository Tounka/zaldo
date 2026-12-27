import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIAS_CATEGORIZAR,
  construirInstruccionesCategorizar,
  ESQUEMA_CATEGORIZAR,
  interpretarCategorizacion,
} from '../src/assets/funciones/ia/contratoCategorizar.js';
import { leerSolicitudCategorizar } from '../workers/captura-ia/src/solicitudCategorizar.js';

const peticion = (cuerpo) => new Request('https://worker.test/categorizar', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(cuerpo),
});

test('incluye compromisoPago y las nuevas categorías en el contrato y el esquema', () => {
  const valores = new Set(CATEGORIAS_CATEGORIZAR.map((c) => c.value));
  for (const esperada of ['compromisoPago', 'suscripciones', 'compras', 'mascotas', 'comisiones']) {
    assert.ok(valores.has(esperada), `Falta la categoría ${esperada}`);
    assert.ok(ESQUEMA_CATEGORIZAR.properties.categoria.enum.includes(esperada));
  }
  assert.ok(!valores.has('transferencia'));
  assert.ok(!valores.has('pagoTarjeta'));
  assert.match(construirInstruccionesCategorizar(), /compromisoPago/);
});

test('valida y limpia la respuesta de la IA', () => {
  assert.deepEqual(
    interpretarCategorizacion({ categoria: 'compromisoPago', confianza: 'alta', motivo: '  Pago  acordado ' }, { tipo: 'gasto' }),
    { categoria: 'compromisoPago', confianza: 'alta', motivo: 'Pago acordado' },
  );
  // Una categoría inventada se descarta.
  assert.equal(interpretarCategorizacion({ categoria: 'inventada', confianza: 'alta', motivo: '' }, { tipo: 'gasto' }).categoria, '');
  // "ingreso" no aplica a un gasto.
  assert.equal(interpretarCategorizacion({ categoria: 'ingreso', confianza: 'alta', motivo: '' }, { tipo: 'gasto' }).categoria, '');
  // "ingreso" sí aplica a un ingreso.
  assert.equal(interpretarCategorizacion({ categoria: 'ingreso', confianza: 'alta', motivo: '' }, { tipo: 'ingreso' }).categoria, 'ingreso');
  // Respuesta no-objeto.
  assert.deepEqual(interpretarCategorizacion(null), { categoria: '', confianza: 'baja', motivo: '' });
});

test('valida la solicitud HTTP de /categorizar', async () => {
  const ok = await leerSolicitudCategorizar(peticion({ nota: '  Compromiso\npago abuela ', tipoDeMovimiento: 'gasto' }));
  assert.deepEqual(ok, { datos: { nota: 'Compromiso pago abuela', tipoDeMovimiento: 'gasto' } });

  const tipoRaro = await leerSolicitudCategorizar(peticion({ nota: 'Nómina', tipoDeMovimiento: 'otro' }));
  assert.equal(tipoRaro.datos.tipoDeMovimiento, 'gasto');

  const vacia = await leerSolicitudCategorizar(peticion({ nota: 'a', tipoDeMovimiento: 'gasto' }));
  assert.ok(vacia.error);

  const gigante = await leerSolicitudCategorizar(peticion({ nota: 'x'.repeat(3000), tipoDeMovimiento: 'gasto' }));
  assert.ok(gigante.error);
});
