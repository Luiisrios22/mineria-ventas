// app.js — «Changuito inteligente»: dibuja resultados/tablero.json, que exporta el notebook.
import { aristasDe, dibujarRed } from './red.js';
import { prepararExpo } from './expo.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const nf = new Intl.NumberFormat('es-AR');
const num = n => nf.format(Math.round(n));
const pesos = n => '$' + nf.format(Math.round(n));
const dec = (x, d = 1) => x.toFixed(d).replace('.', ',');
const pct = v => (v < 10 ? dec(v, 1) : String(Math.round(v))) + '%';
const enumerar = xs => (xs.length <= 1 ? xs[0] || '' : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);
const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const minus = s => s.charAt(0).toLowerCase() + s.slice(1);
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
// «Pañales x 30» → «Pañales», «Gaseosa cola 2,25 L» → «Gaseosa cola»
const corto = p => p.replace(/\s+x\s*\d+$/i, '').replace(/\s+\d+([.,]\d+)?\s*(kg|g|ml|l)$/i, '');
const DIAS = { lun: 'lunes', mar: 'martes', mié: 'miércoles', jue: 'jueves', vie: 'viernes', sáb: 'sábado', dom: 'domingo' };
const MESES = { ene: 'enero', feb: 'febrero', mar: 'marzo', abr: 'abril', may: 'mayo', jun: 'junio', jul: 'julio', ago: 'agosto', sep: 'septiembre', oct: 'octubre', nov: 'noviembre', dic: 'diciembre' };
const NUMEROS = ['Ningún', 'Un', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'];
const EJEMPLOS = [['Mate', ['Yerba mate 1 kg']], ['Fideos', ['Fideos secos 500 g']], ['Asado', ['Chorizos 1 kg']], ['Pizza', ['Prepizza']], ['Bebé', ['Pañales x 30']]];
// Color del envase por categoría: solo decora (el nombre va escrito en cada paquete)
const ENVASE = { 'Almacén': 'amarillo', 'Panadería': 'carton', 'Lácteos': 'blanco', 'Fiambrería': 'rojo', 'Carnicería': 'rojo', 'Verdulería': 'carton', 'Bebidas': 'rojo', 'Kiosco': 'amarillo', 'Limpieza': 'blanco', 'Bebé e higiene': 'blanco' };
const ALTOS = new Set(['Lácteos', 'Bebidas', 'Limpieza', 'Bebé e higiene']);
const GIROS = ['-2deg', '1.5deg', '-1deg', '2deg'];

function crear(tag, clase, texto) {
  const el = document.createElement(tag);
  if (clase) el.className = clase;
  if (texto != null) el.textContent = texto;
  return el;
}

let T = null;
let canasta = [];
let previos = new Set();
let ejemplo = true;
let red = null;
const categoriaDe = new Map();

// ---------- Tooltip: el mismo para mouse, teclado y toque ----------
const tip = $('#tip');
function mostrarTip(el, valor, etiqueta) {
  tip.replaceChildren(crear('b', null, valor), crear('span', null, etiqueta));
  tip.hidden = false;
  const r = el.getBoundingClientRect(), t = tip.getBoundingClientRect();
  tip.style.left = Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)) + 'px';
  tip.style.top = (r.top - t.height - 10 < 8 ? r.bottom + 10 : r.top - t.height - 10) + 'px';
}
const ocultarTip = () => { tip.hidden = true; };
function conTip(el, valor, etiqueta) {
  el.tabIndex = 0;
  el.setAttribute('aria-label', `${etiqueta}: ${valor}`);
  const ver = () => mostrarTip(el, valor, etiqueta);
  el.addEventListener('pointerenter', ver);
  el.addEventListener('pointerleave', ocultarTip);
  el.addEventListener('focus', ver);
  el.addEventListener('blur', ocultarTip);
}
addEventListener('scroll', ocultarTip, { passive: true });

// ---------- Origen de los datos ----------
const simulados = () => T.datos !== 'reales';
function pintarOrigen() {
  const nombre = T.comercio.replace(' (ficticio)', '');
  $('#marca').textContent = nombre;
  $('#n-tickets').textContent = num(T.kpis.tickets);
  $('#origen').textContent = simulados()
    ? `Datos simulados de ${T.periodo}: el almacén y sus clientes son ficticios.`
    : `Datos reales de ${nombre}, año ${T.periodo}.`;
  if (!simulados()) $('#pie-datos').textContent = `Datos de ${nombre}, analizados con fines educativos.`;
}

// ---------- Changuito ----------
function recomendar(lista) {
  const tiene = new Set(lista);
  const mejores = new Map();
  for (const r of T.reglas) {
    if (tiene.has(r.entonces) || !r.si.every(p => tiene.has(p))) continue;
    const prev = mejores.get(r.entonces);
    if (!prev || r.confianza > prev.confianza || (r.confianza === prev.confianza && r.lift > prev.lift)) mejores.set(r.entonces, r);
  }
  return [...mejores.values()].sort((a, b) => b.confianza - a.confianza || b.lift - a.lift).slice(0, 4);
}

function paquete(nombre, clase, texto) {
  const b = crear('button', `paq ${clase} ${ENVASE[categoriaDe.get(nombre)] || 'blanco'}`, texto);
  b.type = 'button';
  b.dataset.p = nombre;
  return b;
}

function cargar(lista) {
  canasta = [...lista];
  ejemplo = false;
  actualizar();
}
function alternar(producto) {
  cargar(canasta.includes(producto) ? canasta.filter(p => p !== producto) : [...canasta, producto]);
}

function pintarCarro() {
  const nuevos = canasta.filter(p => !previos.has(p));
  const items = canasta.map(p => {
    const b = paquete(p, 'en-carro', corto(p));
    b.setAttribute('role', 'listitem');
    b.setAttribute('aria-label', `Sacar ${p} del changuito`);
    if (nuevos.includes(p)) b.classList.add('cae');
    b.addEventListener('click', () => alternar(p));
    return b;
  });
  $('#carga').replaceChildren(...(items.length ? items : [crear('span', 'vacio', 'Vacío')]));
  $('#cuenta').textContent = canasta.length === 1 ? '1 producto' : `${canasta.length} productos`;
  $('#vaciar').hidden = !canasta.length;
  $('#nota-ejemplo').hidden = !ejemplo;
  if (nuevos.length && previos.size) {
    const c = $('#carro');
    c.classList.remove('sacude'); void c.offsetWidth; c.classList.add('sacude');
  }
  previos = new Set(canasta);
}

let ultimas = [];
function pintarEtiquetas() {
  const lista = $('#etiquetas');
  if (!canasta.length) {
    lista.replaceChildren(crear('li', 'vacio', 'Tocá un producto de la góndola o elegí un ejemplo.'));
    $('#nota-recos').textContent = '';
    ultimas = [];
    return;
  }
  let recos = recomendar(canasta).map(r => ({
    nombre: r.entonces, grande: `${Math.round(r.confianza * 10)} de cada 10`,
    quien: `de los que llevan ${enumerar(r.si.map(p => minus(corto(p))))}`,
    por: `${dec(r.lift)} veces más que en un ticket cualquiera`,
  }));
  if (!recos.length) {
    recos = T.productos.filter(p => !canasta.includes(p.nombre)).slice(0, 3).map(p => ({
      nombre: p.nombre, grande: `${num(p.tickets)} tickets`,
      quien: 'en el año: es de los más vendidos', por: 'No hay una regla fuerte para esta combinación',
    }));
  }
  const antes = new Set(ultimas);
  lista.replaceChildren(...recos.map((r, i) => {
    const li = crear('li', 'etiq' + (antes.has(r.nombre) ? '' : ' nuevo'));
    li.style.setProperty('--r', GIROS[i % GIROS.length]);
    li.style.animationDelay = `${i * 90}ms`;
    const boton = crear('button', null, 'Agregar');
    boton.setAttribute('aria-label', `Agregar ${r.nombre} al changuito`);
    boton.type = 'button';
    boton.addEventListener('click', () => alternar(r.nombre));
    li.append(crear('h3', null, r.nombre), crear('p', 'de10', r.grande), crear('p', 'quien', r.quien), crear('p', 'por', r.por), boton);
    return li;
  }));
  ultimas = recos.map(r => r.nombre);
  $('#nota-recos').textContent = `Reglas «si llevan A, también llevan B» que encontró Apriori en ${num(T.evaluacion.tickets_canasta)} tickets. Se muestran las de mayor confianza.`;
}

function actualizar() {
  pintarCarro();
  pintarEtiquetas();
  $$('.en-gondola').forEach(b => b.setAttribute('aria-pressed', String(canasta.includes(b.dataset.p))));
  const clave = canasta.join('|');
  $$('.preset').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lista === clave)));
}

function pintarHeroe() {
  const nombres = new Set(T.productos.map(p => p.nombre));
  const ejemplos = EJEMPLOS.filter(([, ps]) => ps.every(p => nombres.has(p)));
  $('#presets').replaceChildren(...ejemplos.map(([nombre, ps]) => {
    const b = crear('button', 'preset', nombre);
    b.type = 'button';
    b.dataset.lista = ps.join('|');
    b.addEventListener('click', () => cargar(ps));
    return b;
  }));
  $('#vaciar').addEventListener('click', () => cargar([]));
  // Arranca con un ejemplo cargado, marcado como tal
  const inicial = ejemplos[0]?.[1] || [T.productos[0].nombre];
  canasta = [...inicial];
  $('#nota-ejemplo').textContent = `Ejemplo cargado: ${enumerar(inicial.map(p => minus(corto(p))))}. Tocá Vaciar para empezar de cero.`;
  actualizar();
  return ejemplos.map(([, ps]) => ps);
}

// ---------- Góndola ----------
function pintarGondola() {
  const porCat = new Map();
  T.productos.forEach(p => { if (!porCat.has(p.categoria)) porCat.set(p.categoria, []); porCat.get(p.categoria).push(p); });
  $('#estantes').replaceChildren(...[...porCat].map(([cat, ps]) => {
    const est = crear('section', 'estante');
    est.setAttribute('aria-label', cat);
    const fila = crear('div', 'fila' + (ALTOS.has(cat) ? ' alta' : ''));
    fila.append(...ps.map(p => {
      const b = paquete(p.nombre, 'en-gondola', p.nombre);
      b.dataset.n = sinTildes(p.nombre);
      b.setAttribute('aria-pressed', String(canasta.includes(p.nombre)));
      b.addEventListener('click', () => alternar(p.nombre));
      return b;
    }));
    est.append(crear('h3', null, cat), fila);
    return est;
  }));
  $('#buscar').addEventListener('input', () => {
    const q = sinTildes($('#buscar').value.trim());
    let total = 0;
    $$('.estante').forEach(est => {
      let visibles = 0;
      est.querySelectorAll('.paq').forEach(b => { b.hidden = !!q && !b.dataset.n.includes(q); if (!b.hidden) visibles++; });
      est.hidden = !visibles;
      total += visibles;
    });
    $('#sin-resultados').hidden = total > 0;
  });
}

// ---------- Cuándo se vende ----------
function pintarCuando() {
  const { dias, horas, tickets } = T.calor;
  const todos = tickets.flat();
  const max = Math.max(...todos);
  const total = todos.reduce((a, b) => a + b, 0);
  const manana = tickets.reduce((s, fila) => s + fila.reduce((a, v, j) => a + (horas[j] < 14 ? v : 0), 0), 0);
  const pm = Math.round(100 * manana / total);
  let pico = [0, 0];
  tickets.forEach((fila, i) => fila.forEach((v, j) => { if (v > tickets[pico[0]][pico[1]]) pico = [i, j]; }));
  const cerradas = horas.map((h, j) => j).filter(j => tickets.every(f => f[j] === 0));
  const desde = cerradas.length ? horas[cerradas[0]] : null, hasta = cerradas.length ? horas[cerradas[cerradas.length - 1]] + 1 : null;
  const diaPico = DIAS[dias[pico[0]]] || dias[pico[0]], horaPico = horas[pico[1]];

  $('#t-cuando').textContent = pm >= 50
    ? `La mañana manda: el ${pm}% de los tickets son antes de las 14`
    : `La tarde manda: el ${100 - pm}% de los tickets son desde las 14`;
  $('#hallazgo-calor').textContent = `El momento con más clientes es el ${diaPico} a las ${horaPico}.` +
    (cerradas.length ? ` De ${desde} a ${hasta} es la siesta y el almacén está cerrado.` : '');

  const meses = T.meses;
  const vmax = Math.max(...meses.map(m => m.ventas)), vmin = Math.min(...meses.map(m => m.ventas));
  const imax = meses.findIndex(m => m.ventas === vmax), imin = meses.findIndex(m => m.ventas === vmin);
  const cifras = [[`${mayus(diaPico)}, ${horaPico} h`, 'el momento con más tickets']];
  if (cerradas.length) cifras.push([`${desde} a ${hasta} h`, 'siesta: cerrado']);
  cifras.push([mayus(MESES[meses[imax].mes]), `el mejor mes: $${dec(vmax / 1e6)} millones`],
    [mayus(MESES[meses[imin].mes]), `el más flojo: $${dec(vmin / 1e6)} millones`]);
  $('#cifras-cuando').replaceChildren(...cifras.map(([v, l]) => { const d = crear('div', 'cifra'); d.append(crear('b', null, v), crear('span', null, l)); return d; }));

  // Mapa de calor: cuadros que suman todo el año, con la siesta rotulada
  const calor = $('#calor');
  calor.style.setProperty('--n', horas.length);
  const en = (el, fila, col) => { el.style.gridArea = `${fila} / ${col}`; return el; };
  const celdas = [];
  horas.forEach((h, j) => celdas.push(en(crear('span', 'eh', `${h}h`), 1, j + 2)));
  dias.forEach((d, i) => {
    celdas.push(en(crear('span', 'ed', d), i + 2, 1));
    horas.forEach((h, j) => {
      const v = tickets[i][j];
      const c = en(crear('span', 'celda' + (v === 0 ? ' cero' : '') + (i === pico[0] && j === pico[1] ? ' pico' : '')), i + 2, j + 2);
      if (v > 0) c.style.background = `color-mix(in oklab, var(--hi) ${Math.round(100 * v / max)}%, var(--lo))`;
      conTip(c, v > 0 ? `${num(v)} tickets` : 'cerrado', `${DIAS[d] || d} a las ${h}`);
      celdas.push(c);
    });
  });
  if (cerradas.length) {
    const s = crear('span', 'siesta', 'siesta: cerrado');
    s.style.gridColumn = `${cerradas[0] + 2} / ${cerradas[cerradas.length - 1] + 3}`;
    s.style.gridRow = `2 / ${dias.length + 2}`;
    s.setAttribute('aria-hidden', 'true');
    celdas.push(s);
  }
  calor.replaceChildren(...celdas);
  const cab = crear('tr');
  cab.append(crear('th', null, 'Día'), ...horas.map(h => crear('th', null, `${h}h`)));
  const thead = crear('thead'); thead.append(cab);
  const tbody = crear('tbody');
  dias.forEach((d, i) => { const tr = crear('tr'); tr.append(crear('td', null, DIAS[d] || d), ...tickets[i].map(v => crear('td', null, num(v)))); tbody.append(tr); });
  $('#tabla-calor').replaceChildren(thead, tbody);

  // Ventas por mes: el mejor mes resaltado, el mejor y el peor rotulados
  $('#meses').replaceChildren(...meses.map((m, i) => {
    const col = crear('div', 'mes' + (i === imax ? ' top' : ''));
    if (i === imax || i === imin) col.append(crear('span', 'v', dec(m.ventas / 1e6)));
    const barra = crear('i');
    barra.style.height = `calc(${(100 * m.ventas / vmax).toFixed(1)}% - 24px)`;
    col.append(barra);
    conTip(col, pesos(m.ventas), MESES[m.mes] || m.mes);
    return col;
  }));
  $('#meses-et').replaceChildren(...meses.map(m => crear('span', null, m.mes)));
  const cab2 = crear('tr'); cab2.append(crear('th', null, 'Mes'), crear('th', null, 'Ventas'));
  const thead2 = crear('thead'); thead2.append(cab2);
  const tbody2 = crear('tbody');
  meses.forEach(m => { const tr = crear('tr'); tr.append(crear('td', null, MESES[m.mes] || m.mes), crear('td', null, pesos(m.ventas))); tbody2.append(tr); });
  $('#tabla-meses').replaceChildren(thead2, tbody2);
}

// ---------- Quiénes compran ----------
function sujeto(nombre) {
  if (/^grupo/i.test(nombre)) return [`El ${minus(nombre)}`, 'es'];
  return [`${/^familias/i.test(nombre) ? 'Las' : 'Los'} ${minus(nombre)}`, 'son'];
}
function pintarQuienes() {
  const segs = [...T.segmentos].sort((a, b) => b.pct_ventas - a.pct_ventas);
  const top = segs.reduce((a, b) => (b.pct_ventas - b.pct_clientes > a.pct_ventas - a.pct_clientes ? b : a));
  const [quien, verbo] = sujeto(top.nombre);
  $('#t-quienes').textContent = `${quien} ${verbo} el ${pct(top.pct_clientes)} de los clientes y dejan el ${pct(top.pct_ventas)} de las ventas`;
  const rev = T.segmentos.find(s => s.nombre === 'Revendedores');
  $('#bajada-quienes').textContent = `${NUMEROS[segs.length] || segs.length} tipos de cliente entre los ${num(T.kpis.clientes)} que usan la tarjeta del almacén, encontrados con RFM, detección de atípicos y K-means.` +
    (rev && rev !== top ? ` Los ${rev.clientes} revendedores son el ${pct(rev.pct_clientes)} de los clientes y dejan el ${pct(rev.pct_ventas)} de las ventas.` : '');

  const escala = Math.max(...segs.flatMap(s => [s.pct_clientes, s.pct_ventas]));
  $('#barras').replaceChildren(...segs.map((s, i) => {
    const fila = crear('div', 'fseg');
    const pares = crear('div', 'pares');
    for (const [valor, color, serie] of [[s.pct_clientes, 'c-ocre', 'de los clientes'], [s.pct_ventas, 'c-rojo', 'de las ventas']]) {
      const par = crear('div', 'par');
      const barra = crear('i', color);
      // la escala deja lugar al rótulo al final de cada barra, igual en todas las filas
      barra.style.width = `max(3px, calc((100% - 10em) * ${(valor / escala).toFixed(4)}))`;
      par.append(barra, crear('b', null, i === 0 ? `${pct(valor)} ${serie}` : pct(valor)));
      pares.append(par);
    }
    fila.append(crear('span', 'nom', s.nombre), pares);
    return fila;
  }));

  $('#tarjetas').replaceChildren(...segs.map(s => {
    const art = crear('article', 'tarjeta' + (s.nombre === 'Revendedores' ? ' mayorista' : ''));
    const cara = crear('div', 'cara');
    const chip = crear('span', 'chip'); chip.setAttribute('aria-hidden', 'true');
    const de = crear('span', 'de', 'Los Cardones'); de.setAttribute('aria-hidden', 'true');
    const p1 = crear('p'); p1.append('Compra cada ', crear('b', null, `${dec(s.dias_entre_compras)} días`));
    const p2 = crear('p'); p2.append('Gasta ', crear('b', null, pesos(s.ticket_promedio)), ' por ticket');
    const datos = crear('div'); datos.append(crear('h3', null, s.nombre), p1, p2);
    cara.append(chip, de, datos);
    const dl = crear('dl');
    for (const [t, v] of [['Cuándo viene', s.horario === 'tarde' ? 'De tarde' : 'De mañana'], ['Lleva más que el resto', s.categorias]]) {
      const d = crear('div'); d.append(crear('dt', null, t), crear('dd', null, v)); dl.append(d);
    }
    art.append(cara, dl);
    if (s.accion) { const idea = crear('p', 'idea'); idea.append(crear('b', null, 'Idea: '), s.accion); art.append(idea); }
    return art;
  }));
}

// ---------- Combos ----------
function combosDistintos(n) {
  // Un producto aparece en un solo combo, así la lista muestra combos distintos y no variantes del mismo
  const usados = new Set();
  return T.reglas.filter(r => r.si.length === 1).filter(r => {
    if (usados.has(r.si[0]) || usados.has(r.entonces)) return false;
    usados.add(r.si[0]); usados.add(r.entonces);
    return true;
  }).slice(0, n);
}
function pintarCombos() {
  const pares = combosDistintos(8);
  if (pares.length) {
    const t = pares[0];
    $('#t-combos').textContent = `${mayus(corto(t.si[0]))} y ${minus(corto(t.entonces))} se llevan juntos ${Math.round(t.lift)} veces más que por casualidad`;
  }
  red = dibujarRed($('#red'), aristasDe(T.reglas), { corto, dec, mostrarTip, ocultarTip });
  $('#lista-combos').replaceChildren(...pares.map(r => {
    const li = crear('li');
    li.append(crear('span', 'nom', `${r.si[0]} + ${r.entonces}`),
      crear('span', 'x', '×' + dec(r.lift)),
      crear('span', 'det', `Si llevan ${minus(corto(r.si[0]))}, ${Math.round(r.confianza * 10)} de cada 10 llevan ${minus(corto(r.entonces))}. Pasó en ${num(r.tickets)} tickets.`));
    return li;
  }));
}

// ---------- Cómo se hizo ----------
function pintarMetodo() {
  const ev = T.evaluacion, cal = T.calidad;
  const crudas = cal[0].filas_antes, limpias = cal[cal.length - 1].filas_despues;
  const pasos = [
    ['Negocio', 'Qué quiere saber el almacén: tipos de cliente, combos y horarios.'],
    ['Datos', `${num(crudas)} filas de caja con errores típicos.`],
    ['Preparación', `Limpieza documentada en ${cal.length} pasos.`],
    ['Modelado', `RFM, atípicos, K-means con ${ev.k} grupos y Apriori programado a mano.`],
    ['Evaluación', simulados() ? 'Silueta, estabilidad y comparación con lo que se simuló.' : 'Silueta, estabilidad y un árbol que explica los grupos.'],
    ['Despliegue', 'Este tablero y su recomendador.'],
  ];
  $('#pasos').replaceChildren(...pasos.map(([t, d]) => { const li = crear('li'); li.append(crear('b', null, t), d); return li; }));

  const ticket = $('#ticket');
  const cab = crear('div', 'cab');
  cab.append(crear('b', null, T.comercio.replace(' (ficticio)', '')), crear('span', null, 'Limpieza de datos'));
  const linea = (texto, valor, clase = '') => { const d = crear('div', 'linea ' + clase); d.append(crear('span', null, texto), crear('i'), crear('b', null, valor)); return d; };
  ticket.replaceChildren(cab, linea('Filas de caja', num(crudas)),
    ...cal.map(c => linea(c.paso, c.filas_antes !== c.filas_despues ? `−${num(c.filas_antes - c.filas_despues)}` : c.detalle)),
    linea('Filas listas para analizar', num(limpias), 'total'));

  const evals = [[String(ev.k), 'grupos, elegidos por la silueta'], [dec(ev.silueta, 2), 'silueta: más alto, grupos más separados'],
    ev.ari_real != null && [dec(ev.ari_real, 2), 'coincidencia con los tipos de cliente simulados (ARI, 1 es idéntico)'],
    [Math.round(ev.exactitud_arbol * 100) + '%', 'de acierto del árbol que explica los grupos'],
    ev.combos_sembrados != null ? [`${ev.combos_encontrados} de ${ev.combos_sembrados}`, 'combos simulados que encontró Apriori']
      : [num(ev.reglas), 'reglas de asociación encontradas']].filter(Boolean);
  $('#evals').replaceChildren(...evals.map(([v, l]) => { const d = crear('div', 'ev'); d.append(crear('b', null, v), crear('span', null, l)); return d; }));
}

// ---------- Inicio ----------
async function iniciar() {
  try {
    const r = await fetch('resultados/tablero.json');
    if (!r.ok) throw new Error(r.status);
    T = await r.json();
  } catch {
    $('#etiquetas').replaceChildren(crear('li', 'vacio', 'No se pudo leer resultados/tablero.json. Si abriste el archivo con doble clic, usá un servidor local (python -m http.server) o GitHub Pages.'));
    return;
  }
  T.productos.forEach(p => categoriaDe.set(p.nombre, p.categoria));
  pintarOrigen();
  pintarGondola();
  const ejemplos = pintarHeroe();
  pintarCuando();
  pintarQuienes();
  pintarCombos();
  pintarMetodo();

  // Modo expo: la demo usa las mismas acciones que una persona
  const ir = sel => document.querySelector(sel)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const agregarPrimera = () => { const r = recomendar(canasta)[0]; if (r) alternar(r.entonces); };
  const pasos = [];
  ejemplos.slice(0, 3).forEach((lista, i) => {
    pasos.push(() => { if (i === 0) ir('#changuito'); cargar(lista); }, agregarPrimera);
  });
  pasos.push(() => ir('#cuando'), () => ir('#quienes'),
    () => { ir('#combos'); red?.marcar(aristasDe(T.reglas)[0]?.a); }, () => red?.limpiar(), () => ir('#metodo'));
  prepararExpo(pasos);
}

// Si la fuente de carteles no carga (sin internet), los títulos usan una letra gruesa del sistema
document.fonts?.ready.then(() => {
  const anton = [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Anton' && f.status === 'loaded');
  if (!anton) document.documentElement.classList.add('sin-anton');
});
iniciar();
