import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construirMensajeRespuesta, validarRespuestaAbierta } from '../src/assets/funciones/ia/respuestaAbierta.js';
import { limpiarTurnoAnterior } from '../src/assets/funciones/ia/contratoConsulta.js';
import { limpiarPreguntas, MAXIMO_PREGUNTAS_IA } from '../src/assets/funciones/ia/metodoAnalisis.js';
import { validarTextosReporte } from '../src/assets/funciones/ia/reportes/redaccion.js';

const panorama = { gastos: { promedioTotal: 15900, promedioPersonal: 11500 }, ingresos: { promedio: 18100 } };

test('la respuesta amplia conserva el texto pero quita hallazgos con cifras inventadas', () => {
  const resultado = validarRespuestaAbierta({
    respuesta: 'Sí te alcanza: ganas $18,100 y gastas $15,900, te quedan aprox. $2,200 al mes.',
    hallazgos: ['Tu gasto personal es $11,500 al mes.', 'Gastas $99,999 en café.'],
    faltantes: ['Registra tus gastos de efectivo en Movimientos.'],
    confianza: 'rara',
  }, { panorama });

  assert.deepEqual(resultado.hallazgos, ['Tu gasto personal es $11,500 al mes.']);
  assert.equal(resultado.cifrasCalculadas, true, '2,200 es una resta de la IA: se avisa');
  assert.equal(resultado.confianza, 'media');
  assert.equal(resultado.faltantes.length, 1);
});

test('las preguntas guardadas se limpian, sin duplicados y con tope', () => {
  const muchas = Array.from({ length: 10 }, (_, i) => `¿Pregunta ${i}?`);
  assert.equal(limpiarPreguntas(muchas).length, MAXIMO_PREGUNTAS_IA);
  assert.deepEqual(limpiarPreguntas(['  ¿Voy bien?\n', '¿voy bien?', '', null]), ['¿Voy bien?']);
});

test('el reporte solo conserva respuestas que se pudieron contestar con sus cifras', () => {
  const textos = validarTextosReporte({
    titulos: {},
    puntos: [],
    recomendaciones: [],
    respuestas: [
      { pregunta: 'otra cosa', sePuede: true, respuesta: 'Sí: tu promedio es $15,900 al mes.' },
      { pregunta: '', sePuede: false, respuesta: '' },
      { pregunta: '', sePuede: true, respuesta: 'Gastas $123,456 en ropa.' },
    ],
  }, {
    reporte: 'gasto_personal',
    metricas: panorama,
    preguntas: ['¿Cuánto gasto al mes?', '¿Me alcanza para un viaje?', '¿Cuánto en ropa?'],
  });

  assert.deepEqual(textos.respuestas, [
    { pregunta: '¿Cuánto gasto al mes?', respuesta: 'Sí: tu promedio es $15,900 al mes.' },
  ]);
});

test('la respuesta amplia conserva hallazgos calculados si los marca como aproximados', () => {
  const resultado = validarRespuestaAbierta({
    respuesta: 'Te sobran unos $2,200 al mes.',
    hallazgos: ['Te quedan aprox. $2,200 al mes ($18,100 menos $15,900).', 'Gastas $2,200 en café.'],
    faltantes: [],
    confianza: 'alta',
  }, { panorama });
  assert.deepEqual(resultado.hallazgos, ['Te quedan aprox. $2,200 al mes ($18,100 menos $15,900).']);
});

test('la respuesta amplia recibe la conversación reciente para entender seguimientos', () => {
  const mensaje = construirMensajeRespuesta({
    pregunta: '¿y eso es mucho?',
    panorama,
    historial: [
      { rol: 'usuario', texto: '¿cuánto gasté en comida?' },
      { rol: 'asistente', texto: '[Zaldo] Respondí su pregunta (gastos_total): $4,300 en comida este mes.' },
    ],
  });
  assert.match(mensaje, /Persona: ¿cuánto gasté en comida\?/);
  assert.match(mensaje, /Asistente: \[Zaldo\] Respondí/);
  assert.ok(mensaje.indexOf('Conversación reciente') < mensaje.indexOf('¿y eso es mucho?'));
});

test('el turno anterior conserva un extracto de lo que se respondió', () => {
  const turno = limpiarTurnoAnterior({
    mensaje: '¿cuánto gasté?',
    respuesta: `Llevas $9,800\neste mes. ${'x'.repeat(800)}`,
    consulta: { tema: 'gastos_total' },
  });
  assert.ok(turno.respuesta.startsWith('Llevas $9,800 este mes.'));
  assert.ok(turno.respuesta.length <= 500);
  assert.equal(limpiarTurnoAnterior({ mensaje: 'x', consulta: { tema: 'gastos_total' } }).respuesta, '');
});
