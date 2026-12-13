// red.js — Red de productos que se compran juntos: un rótulo por producto y una línea por cada par
// con lift alto. La ubicación sale de una simulación de fuerzas sencilla (Fruchterman-Reingold), sin
// librerías: los productos se repelen, las líneas los atraen y los rótulos no se pisan.

const NS = 'http://www.w3.org/2000/svg';
const minus = s => s.charAt(0).toLowerCase() + s.slice(1);
const enumerar = xs => (xs.length <= 1 ? xs[0] || '' : xs.slice(0, -1).join(', ') + ' y ' + xs[xs.length - 1]);

// Números al azar con semilla fija: la red sale igual en cada carga
function azar(semilla) {
  return () => {
    semilla = (semilla + 0x6D2B79F5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pares de productos (sin importar el orden) con lift alto; se queda con el mayor lift de cada par
export function aristasDe(reglas, minLift = 4.8) {
  const pares = new Map();
  for (const r of reglas) {
    if (r.si.length !== 1 || r.lift < minLift) continue;
    const [a, b] = [r.si[0], r.entonces].sort();
    const prev = pares.get(a + '|' + b);
    if (!prev || r.lift > prev.lift) pares.set(a + '|' + b, { a, b, lift: r.lift });
  }
  return [...pares.values()].sort((x, y) => y.lift - x.lift).slice(0, 60);
}

function ubicar(nodos, aristas, W, H) {
  const n = nodos.length, rnd = azar(7);
  const P = nodos.map(() => ({ x: W * (.1 + .8 * rnd()), y: H * (.1 + .8 * rnd()) }));
  const idx = new Map(nodos.map((d, i) => [d.id, i]));
  const E = aristas.map(e => [idx.get(e.a), idx.get(e.b)]);
  const k = Math.sqrt(W * H / n) * .75;
  const PASOS = 600;
  let temp = Math.max(W, H) / 8;
  for (let it = 0; it < PASOS; it++) {
    const dx = new Float64Array(n), dy = new Float64Array(n);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const ex = P[i].x - P[j].x, ey = P[i].y - P[j].y, d = Math.max(1, Math.hypot(ex, ey)), f = k * k / d;
      dx[i] += ex / d * f; dy[i] += ey / d * f; dx[j] -= ex / d * f; dy[j] -= ey / d * f;
    }
    for (const [i, j] of E) {
      const ex = P[j].x - P[i].x, ey = P[j].y - P[i].y, d = Math.max(1, Math.hypot(ex, ey)), f = d * d / k;
      dx[i] += ex / d * f; dy[i] += ey / d * f; dx[j] -= ex / d * f; dy[j] -= ey / d * f;
    }
    for (let i = 0; i < n; i++) {
      // gravedad hacia el centro, más suave en el eje largo para llenar el rectángulo
      dx[i] += (W / 2 - P[i].x) * k / W * .9;
      dy[i] += (H / 2 - P[i].y) * k / H * .9;
      const largo = Math.max(1e-6, Math.hypot(dx[i], dy[i])), mover = Math.min(largo, temp);
      P[i].x += dx[i] / largo * mover;
      P[i].y += dy[i] / largo * mover;
    }
    temp = Math.max(1.5, temp * .985);
    // los rótulos no se pisan: se separan por el eje en el que menos se superponen
    for (let pasada = 0; pasada < 2; pasada++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const ex = P[j].x - P[i].x, ey = P[j].y - P[i].y;
      const ox = (nodos[i].w + nodos[j].w) / 2 + 12 - Math.abs(ex), oy = (nodos[i].h + nodos[j].h) / 2 + 12 - Math.abs(ey);
      if (ox > 0 && oy > 0) {
        if (ox < oy) { const s = (ex < 0 ? -1 : 1) * ox / 2; P[i].x -= s; P[j].x += s; }
        else { const s = (ey < 0 ? -1 : 1) * oy / 2; P[i].y -= s; P[j].y += s; }
      }
    }
    for (let i = 0; i < n; i++) {
      P[i].x = Math.max(nodos[i].w / 2 + 2, Math.min(W - nodos[i].w / 2 - 2, P[i].x));
      P[i].y = Math.max(nodos[i].h / 2 + 2, Math.min(H - nodos[i].h / 2 - 2, P[i].y));
    }
  }
  // Último repaso: si quedó algún rótulo encimado, se separa en vertical (el ancho no puede crecer)
  for (let pasada = 0; pasada < 40; pasada++) {
    let movio = false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const ex = P[j].x - P[i].x, ey = P[j].y - P[i].y;
      const ox = (nodos[i].w + nodos[j].w) / 2 + 8 - Math.abs(ex), oy = (nodos[i].h + nodos[j].h) / 2 + 8 - Math.abs(ey);
      if (ox > 0 && oy > 0) { const s = (ey < 0 ? -1 : 1) * oy / 2; P[i].y -= s; P[j].y += s; movio = true; }
    }
    if (!movio) break;
  }
  return P;
}

// Grupos de productos conectados entre sí (por ejemplo, todo lo de limpieza)
function componentes(ids, aristas) {
  const vec = new Map(ids.map(id => [id, []]));
  aristas.forEach(e => { vec.get(e.a).push(e.b); vec.get(e.b).push(e.a); });
  const visto = new Set(), grupos = [];
  for (const id of ids) {
    if (visto.has(id)) continue;
    const pila = [id], grupo = [];
    visto.add(id);
    while (pila.length) {
      const x = pila.pop();
      grupo.push(x);
      for (const y of vec.get(x)) if (!visto.has(y)) { visto.add(y); pila.push(y); }
    }
    grupos.push(grupo);
  }
  return grupos.sort((a, b) => b.length - a.length);
}

// Cada grupo se ubica por separado y después se acomodan en filas, como cajas en un estante
function ubicarTodo(nodos, aristas, W) {
  const porId = new Map(nodos.map(d => [d.id, d]));
  const cajas = componentes(nodos.map(d => d.id), aristas).map(ids => {
    const ns = ids.map(id => porId.get(id));
    const dentro = new Set(ids);
    const es = aristas.filter(e => dentro.has(e.a));
    const area = ns.reduce((a, d) => a + (d.w + 30) * (d.h + 40), 0);
    const wc = Math.min(W, Math.max(Math.max(...ns.map(d => d.w)) + 20, Math.sqrt(area * (W < 600 ? 1.1 : 1.5))));
    const hc = Math.max(70, area / wc);
    const P = ns.length > 1 ? ubicar(ns, es, wc, hc) : [{ x: ns[0].w / 2, y: ns[0].h / 2 }];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    ns.forEach((d, i) => {
      x0 = Math.min(x0, P[i].x - d.w / 2); x1 = Math.max(x1, P[i].x + d.w / 2);
      y0 = Math.min(y0, P[i].y - d.h / 2); y1 = Math.max(y1, P[i].y + d.h / 2);
    });
    return { ns, P: P.map(p => ({ x: p.x - x0, y: p.y - y0 })), w: x1 - x0, h: y1 - y0 };
  });
  const GX = W < 600 ? 24 : 44, GY = W < 600 ? 26 : 40;
  const filas = [];
  let fila = { cajas: [], w: 0, h: 0 };
  for (const c of cajas) {
    if (fila.cajas.length && fila.w + GX + c.w > W) { filas.push(fila); fila = { cajas: [], w: 0, h: 0 }; }
    fila.w += (fila.cajas.length ? GX : 0) + c.w;
    fila.h = Math.max(fila.h, c.h);
    fila.cajas.push(c);
  }
  if (fila.cajas.length) filas.push(fila);
  const pos = new Map();
  let y = 6;
  for (const f of filas) {
    // reparte el espacio sobrante entre las cajas de la fila
    const extra = f.cajas.length > 1 ? (W - f.w) / (f.cajas.length - 1) : 0;
    let x = f.cajas.length > 1 ? 0 : (W - f.w) / 2;
    for (const c of f.cajas) {
      const dy = (f.h - c.h) / 2;
      c.ns.forEach((d, i) => pos.set(d.id, { x: x + c.P[i].x, y: y + dy + c.P[i].y }));
      x += c.w + GX + Math.min(extra, 160);
    }
    y += f.h + GY;
  }
  return { pos, H: Math.round(y - GY + 6) };
}

export function dibujarRed(svg, aristas, { corto, dec, mostrarTip, ocultarTip }) {
  if (!aristas.length) { svg.style.display = 'none'; return null; }
  const ids = [...new Set(aristas.flatMap(e => [e.a, e.b]))];
  const vecinos = new Map(ids.map(id => [id, []]));
  for (const e of aristas) { vecinos.get(e.a).push([e.b, e.lift]); vecinos.get(e.b).push([e.a, e.lift]); }
  vecinos.forEach(v => v.sort((x, y) => y[1] - x[1]));
  const lmin = Math.min(...aristas.map(e => e.lift)), lmax = Math.max(...aristas.map(e => e.lift));
  const frase = id => 'Se lleva con ' + enumerar(vecinos.get(id).slice(0, 4).map(([o, l]) => `${minus(corto(o))} (×${dec(l)})`));
  let ancho = 0, fijo = null, lineas = [], grupos = new Map();

  function resaltar(id) {
    svg.classList.toggle('activo', !!id);
    const cerca = new Set(id ? [id, ...vecinos.get(id).map(v => v[0])] : []);
    lineas.forEach(([l, e]) => l.classList.toggle('on', !!id && (e.a === id || e.b === id)));
    grupos.forEach((g, gid) => { g.classList.toggle('on', cerca.has(gid)); g.classList.toggle('yo', gid === id); });
  }

  function dibujar() {
    const W = Math.round(svg.clientWidth || svg.getBoundingClientRect().width);
    if (!W || Math.abs(W - ancho) < 4) return;
    ancho = W;
    const nodos = ids.map(id => ({ id, w: Math.round(corto(id).length * 7.7 + 24), h: 30 }));
    const { pos, H } = ubicarTodo(nodos, aristas, W);
    const P = nodos.map(d => pos.get(d.id));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.height = H + 'px';
    const capaL = document.createElementNS(NS, 'g'), capaN = document.createElementNS(NS, 'g');
    lineas = aristas.map(e => {
      const l = document.createElementNS(NS, 'line'), a = pos.get(e.a), b = pos.get(e.b);
      l.setAttribute('x1', a.x.toFixed(1)); l.setAttribute('y1', a.y.toFixed(1));
      l.setAttribute('x2', b.x.toFixed(1)); l.setAttribute('y2', b.y.toFixed(1));
      l.setAttribute('stroke-width', (1.5 + 6.5 * Math.sqrt((e.lift - lmin) / (lmax - lmin || 1))).toFixed(1));
      capaL.append(l);
      return [l, e];
    });
    grupos = new Map();
    nodos.forEach((d, i) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'nodo');
      g.setAttribute('transform', `translate(${P[i].x.toFixed(1)} ${P[i].y.toFixed(1)})`);
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', `${d.id}. ${frase(d.id)}`);
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', -d.w / 2); r.setAttribute('y', -d.h / 2);
      r.setAttribute('width', d.w); r.setAttribute('height', d.h); r.setAttribute('rx', 6);
      const t = document.createElementNS(NS, 'text');
      t.textContent = corto(d.id);
      g.append(r, t);
      const ver = () => { resaltar(d.id); mostrarTip(g, d.id, frase(d.id)); };
      g.addEventListener('pointerenter', () => { if (!fijo) ver(); });
      g.addEventListener('pointerleave', () => { if (!fijo) { resaltar(null); ocultarTip(); } });
      g.addEventListener('focus', ver);
      g.addEventListener('blur', () => { if (fijo !== d.id) { resaltar(fijo); ocultarTip(); } });
      g.addEventListener('click', ev => {
        ev.stopPropagation();
        fijo = fijo === d.id ? null : d.id;
        resaltar(fijo);
        if (fijo) mostrarTip(g, d.id, frase(d.id)); else ocultarTip();
      });
      g.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); g.dispatchEvent(new MouseEvent('click')); } });
      grupos.set(d.id, g);
      capaN.append(g);
    });
    svg.replaceChildren(capaL, capaN);
    resaltar(fijo);
  }

  svg.addEventListener('click', () => { fijo = null; resaltar(null); ocultarTip(); });
  const vigia = new ResizeObserver(dibujar);
  vigia.observe(svg);
  dibujar();
  return {
    marcar(id) { const g = grupos.get(id); if (!g) return; fijo = id; resaltar(id); mostrarTip(g, id, frase(id)); },
    limpiar() { fijo = null; resaltar(null); ocultarTip(); },
  };
}
