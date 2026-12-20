const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../calc.js');

const H = 60;
let n = 0;
function psv(fecha, presentacion, fin, tramos, extra) {
  return D.construir(Object.assign({
    id: 'x' + (++n), fecha, presentacion, fin,
    tramos: tramos.map(([salida, llegada]) => ({ salida, llegada })),
    jornada: 'ordinaria', tripulacionMinima: true
  }, extra || {}));
}
const ctrl = (ev, id) => ev.controles.find(c => c.id === id);

test('PSV ordinario simple dentro de límites', () => {
  const s = psv('2026-03-02', '07:00', '15:00', [['08:00', '10:00'], ['11:00', '13:30']]);
  assert.equal(s.psv, 8 * H);
  assert.equal(s.tv, 4.5 * H);
  const ev = D.evaluar(s, []);
  assert.equal(ctrl(ev, 'psv').estado, 'ok');
  assert.equal(ctrl(ev, 'tv').estado, 'ok');
  assert.equal(ctrl(ev, 'noche').detalle, 'El PSV no toca el período nocturno.');
});

test('Reducción de 30 min por aterrizaje sobre 5 solo con tripulación mínima', () => {
  const legs = [['07:00', '08:00'], ['08:30', '09:30'], ['10:00', '11:00'], ['11:30', '12:30'],
    ['13:00', '14:00'], ['14:30', '15:30'], ['16:00', '17:00']];
  const s = psv('2026-03-02', '06:30', '17:30', legs);
  assert.equal(s.aterrizajes, 7);
  const ev = D.evaluar(s, []);
  assert.equal(ctrl(ev, 'tv').limite, 7 * H);
  assert.equal(ctrl(ev, 'tv').estado, 'atencion'); // 7:00 de 7:00
  const r = psv('2026-03-02', '06:30', '17:30', legs, { tripulacionMinima: false });
  assert.equal(ctrl(D.evaluar(r, []), 'tv').limite, 8 * H);
});

test('Extensión a 14 h por contingencia salvo que el PSV se inicie entre 21:00 y 06:00', () => {
  const ok = psv('2026-03-02', '07:00', '20:30', [['08:00', '11:00'], ['16:00', '19:00']], { contingencia: true });
  const c = ctrl(D.evaluar(ok, []), 'psv');
  assert.equal(c.limite, 14 * H);
  assert.equal(c.estado, 'atencion');

  // Se inicia de día y termina dentro del período nocturno: la extensión procede
  const noche = psv('2026-03-02', '08:00', '21:30', [['09:00', '11:00'], ['18:00', '21:00']], { contingencia: true });
  const c2 = ctrl(D.evaluar(noche, []), 'psv');
  assert.equal(c2.limite, 14 * H);
  assert.equal(c2.estado, 'atencion');

  const unVuelo = psv('2026-03-02', '07:00', '20:00', [['08:00', '11:00']], { contingencia: true });
  assert.equal(ctrl(D.evaluar(unVuelo, []), 'psv').limite, 12 * H);
});

test('Referencias de la extensión: inicio nocturno (b)(1)(iii); tocar la noche no la impide (a)(8)', () => {
  const inicio = psv('2026-03-02', '05:00', '18:30', [['06:00', '09:00'], ['14:00', '17:00']], { contingencia: true });
  const c = ctrl(D.evaluar(inicio, []), 'psv');
  assert.equal(c.limite, 12 * H);
  assert.match(c.detalle, /se inició entre las 21:00 y las 06:00 \(b\)\(1\)\(iii\)/);

  const inicio2130 = psv('2026-03-02', '21:30', '09:00', [['22:30', '01:00'], ['06:00', '08:30']], { contingencia: true });
  const c3 = ctrl(D.evaluar(inicio2130, []), 'psv');
  assert.equal(c3.limite, 12 * H);
  assert.match(c3.detalle, /se inició entre las 21:00 y las 06:00 \(b\)\(1\)\(iii\)/);

  const toca = psv('2026-03-02', '08:00', '21:30', [['09:00', '11:00'], ['18:00', '21:00']], { contingencia: true });
  const c2 = ctrl(D.evaluar(toca, []), 'psv');
  assert.equal(c2.ref, '121.605(a)(8)');
  assert.doesNotMatch(c2.detalle, /restricción nocturna/);
});

test('Límites por tripulación de (b)(1)(i): 3 pilotos 18/12 h, 4 pilotos 20/16 h', () => {
  const tres = psv('2026-03-02', '06:00', '23:30', [['07:00', '13:00'], ['14:00', '20:30']], { pilotos: 3 });
  const ev3 = D.evaluar(tres, []);
  assert.equal(ctrl(ev3, 'psv').limite, 18 * H);
  assert.equal(ctrl(ev3, 'psv').estado, 'atencion'); // 17:30 de 18:00
  assert.equal(ctrl(ev3, 'tv').limite, 12 * H);
  assert.equal(ctrl(ev3, 'tv').estado, 'excede'); // 12:30 de vuelo

  const tresLargo = psv('2026-03-02', '06:00', '01:00', [['07:00', '12:00']], { pilotos: 3 });
  assert.equal(ctrl(D.evaluar(tresLargo, []), 'psv').estado, 'excede'); // 19 h

  const cuatro = psv('2026-03-02', '06:00', '01:00', [['07:00', '15:00'], ['16:00', '23:30']], { pilotos: 4 });
  const ev4 = D.evaluar(cuatro, []);
  assert.equal(ctrl(ev4, 'psv').limite, 20 * H);
  assert.equal(ctrl(ev4, 'tv').limite, 16 * H);
  assert.equal(ctrl(ev4, 'tv').estado, 'atencion'); // 15:30 de 16:00 (sobre el 90 %)
});

test('Con 3 o 4 pilotos no hay extensión ni reducción por aterrizajes', () => {
  const legs = [['07:00', '08:00'], ['08:30', '09:30'], ['10:00', '11:00'], ['11:30', '12:30'],
    ['13:00', '14:00'], ['14:30', '15:30'], ['16:00', '17:00']];
  const s = psv('2026-03-02', '06:30', '17:30', legs, { pilotos: 3, contingencia: true });
  const ev = D.evaluar(s, []);
  assert.equal(ctrl(ev, 'psv').limite, 18 * H);
  assert.match(ctrl(ev, 'psv').detalle, /no contempla extensión para 3 pilotos/);
  assert.equal(ctrl(ev, 'tv').limite, 12 * H);
});

test('Registros antiguos: jornada especial equivale a 4 pilotos', () => {
  assert.equal(psv('2026-03-02', '06:00', '10:00', [['07:00', '09:00']], { jornada: 'especial' }).pilotos, 4);
  assert.equal(psv('2026-03-02', '06:00', '10:00', [['07:00', '09:00']], { jornada: 'ordinaria' }).pilotos, 2);
});

test('Servicio previo se suma al PSV', () => {
  const s = psv('2026-03-02', '10:00', '20:00', [['11:00', '13:00']], { servicioPrevio: 3 * H });
  const c = ctrl(D.evaluar(s, []), 'psv');
  assert.equal(c.valor, 13 * H);
  assert.equal(c.estado, 'excede');
});

test('Horas correlativas cruzan medianoche y se calcula el período nocturno', () => {
  const s = psv('2026-03-02', '22:00', '01:30', [['23:00', '01:00']]);
  assert.equal(s.psv, 3.5 * H);
  assert.equal(s.nocheMax, 3.5 * H);
  assert.equal(s.dias.length, 2);
  const mapa = D.tvPorDia([s]);
  const d0 = D.dia(D.parseFecha('2026-03-02'));
  assert.equal(mapa[d0], 60);
  assert.equal(mapa[d0 + 1], 60);
});

test('Jornada especial: 20 h de PSV', () => {
  const s = psv('2026-03-02', '06:00', '01:00', [['07:30', '23:30']], { jornada: 'especial', tripulacionMinima: false, alMando: 8 * H });
  assert.equal(s.psv, 19 * H);
  const ev = D.evaluar(s, []);
  assert.equal(ctrl(ev, 'psv').limite, 20 * H);
  assert.equal(ctrl(ev, 'psv').estado, 'atencion');
  assert.equal(ctrl(ev, 'mando').estado, 'atencion');
});

test('34 h en 5 días consecutivos', () => {
  const hist = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05'].map(f =>
    psv(f, '06:00', '16:00', [['07:00', '11:00'], ['11:30', '15:30']]));
  const quinto = psv('2026-03-06', '06:00', '13:00', [['07:00', '09:00'], ['10:00', '12:30']]);
  const c = ctrl(D.evaluar(quinto, hist), 'tv5');
  assert.equal(c.valor, 32 * H + 4.5 * H);
  assert.equal(c.estado, 'excede');
});

test('Solo un segundo PSV nocturno consecutivo tras uno >50 %', () => {
  const p1 = psv('2026-05-01', '22:00', '05:00', [['23:00', '04:30']]);           // 7 h nocturnas (78 %)
  const p2bad = psv('2026-05-02', '22:00', '04:00', [['23:00', '03:30']]);        // 6 h (67 %)
  assert.equal(ctrl(D.evaluar(p2bad, [p1]), 'noche').estado, 'excede');
  const p2 = psv('2026-05-02', '23:00', '03:00', [['23:30', '02:30']]);           // 4 h (44 %)
  assert.equal(ctrl(D.evaluar(p2, [p1]), 'noche').estado, 'atencion');
  const p3 = psv('2026-05-03', '23:00', '02:00', [['23:30', '01:30']]);
  assert.equal(ctrl(D.evaluar(p3, [p1, p2]), 'noche').estado, 'excede');
  const p4 = psv('2026-05-05', '23:00', '02:00', [['23:30', '01:30']]);           // tras un día libre
  assert.equal(ctrl(D.evaluar(p4, [p1, p2]), 'noche').estado, 'ok');
});

test('Mes calendario: 100 h', () => {
  const hist = [];
  for (let d = 1; d <= 26; d += 1) {
    if ([6, 7, 8, 9, 16, 17, 18, 19].includes(d)) continue;
    hist.push(psv('2026-06-' + String(d).padStart(2, '0'), '06:00', '14:00', [['07:00', '12:30']]));
  }
  const s = psv('2026-06-28', '06:00', '14:00', [['07:00', '12:30']]);
  const c = ctrl(D.evaluar(s, hist), 'mes');
  assert.equal(c.valor, 19 * 5.5 * H);
  assert.equal(c.estado, 'excede');
});

test('Errores de formato', () => {
  const s = D.construir({ fecha: '2026-03-02', presentacion: '25:00', tramos: [{ salida: '08:00', llegada: '' }] });
  assert.ok(s.errores.length >= 2);
  assert.equal(s.errores[0], 'Revisa el inicio (formato HH:MM, 24 horas).');
  assert.equal(D.construir({ fecha: '', presentacion: '08:00', tramos: [] }).errores[0], 'Falta la fecha.');
});

test('secuencia ubica cada tramo en su día, aun con campos vacíos', () => {
  const sq = D.secuencia({
    fecha: '2026-11-11', presentacion: '21:30', fin: '06:35',
    tramos: [{ salida: '22:30', llegada: '01:55' }, { salida: '02:45', llegada: '' }, { salida: '', llegada: '06:05' }]
  });
  const d0 = D.dia(D.parseFecha('2026-11-11'));
  assert.equal(sq.base, d0);
  assert.equal(D.dia(sq.tramos[0].salida), d0);
  assert.equal(D.dia(sq.tramos[0].llegada), d0 + 1);
  assert.equal(D.dia(sq.tramos[1].salida), d0 + 1);
  assert.equal(sq.tramos[1].llegada, null);
  assert.equal(D.dia(sq.tramos[2].llegada), d0 + 1);
  assert.equal(D.dia(sq.fin), d0 + 1);
});

test('Una hora que retrocede poco es un error, no el día siguiente', () => {
  // Caso real: último tramo llega 18:20 y el término se ingresa 17:30
  const e = { fecha: '2026-11-13', presentacion: '06:00', fin: '17:30',
    tramos: [{ salida: '07:05', llegada: '09:05' }, { salida: '16:10', llegada: '18:20' }] };
  const s = D.construir(e);
  assert.ok(s.errores);
  assert.match(s.errores[0], /término del PSV \(17:30\) es anterior a la llegada del tramo 2 \(18:20\)/);
  const sq = D.secuencia(e);
  assert.equal(sq.atras.fin, true);
  assert.equal(D.dia(sq.fin), D.dia(D.parseFecha('2026-11-13')));
  // Salida antes que el inicio
  const i = D.construir({ fecha: '2026-11-13', presentacion: '08:00', tramos: [{ salida: '07:00', llegada: '09:00' }] });
  assert.equal(i.errores[0], 'La salida del tramo 1 (07:00) es anterior al inicio (08:00).');
  // Llegada antes que la salida
  const r = D.construir({ fecha: '2026-11-13', presentacion: '06:00', tramos: [{ salida: '10:00', llegada: '09:30' }] });
  assert.match(r.errores[0], /llegada del tramo 1 \(09:30\) es anterior a la salida del tramo 1/);
  // Retroceso grande sí es medianoche
  const n = D.construir({ fecha: '2026-11-13', presentacion: '22:00', tramos: [{ salida: '23:10', llegada: '01:05' }] });
  assert.equal(n.errores, undefined);
  assert.equal(n.tv, 115);
});

test('Tabla PSV–PD: cualquier minuto sobre la hora pasa a la fila siguiente', () => {
  const pd = (h, m) => D.descanso(h * H + m);
  assert.equal(pd(5, 0).pd, 10 * H);      // 7 horas o menos
  assert.equal(pd(7, 0).pd, 10 * H);
  assert.equal(pd(7, 1).pd, 12 * H);      // pasa a 8 h
  assert.equal(pd(10, 27).psvHoras, 11);  // 10:27 → fila de 11 h
  assert.equal(pd(10, 27).pd, 15 * H);
  assert.equal(pd(12, 0).pd, 15 * H);
  assert.equal(pd(19, 0).pd, 22 * H);
  assert.equal(pd(19, 1), null);          // fuera de la tabla
});
