// qr.js — Generador de códigos QR sin librerías (modo byte, corrección de errores nivel M, versiones 1 a 10).
// Basado en el estándar ISO/IEC 18004: datos → Reed-Solomon → matriz con patrones fijos → máscara → formato.

const ECC_POR_BLOQUE = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // nivel M
const BLOQUES = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

function modulosDeDatos(ver) {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const n = Math.floor(ver / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (ver >= 7) r -= 36;
  }
  return r;
}
const codewordsDeDatos = ver => Math.floor(modulosDeDatos(ver) / 8) - ECC_POR_BLOQUE[ver] * BLOQUES[ver];

// Aritmética en GF(256) con el polinomio 0x11D
function multiplicar(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}
function divisorRS(grado) {
  const r = new Array(grado).fill(0);
  r[grado - 1] = 1;
  let raizG = 1;
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = multiplicar(r[j], raizG);
      if (j + 1 < r.length) r[j] ^= r[j + 1];
    }
    raizG = multiplicar(raizG, 0x02);
  }
  return r;
}
function restoRS(datos, divisor) {
  const r = divisor.map(() => 0);
  for (const b of datos) {
    const f = b ^ r.shift();
    r.push(0);
    divisor.forEach((c, i) => { r[i] ^= multiplicar(c, f); });
  }
  return r;
}

export function generarQR(texto) {
  const bytes = Array.from(new TextEncoder().encode(texto));
  let ver = 1;
  const bitsNecesarios = v => 4 + (v <= 9 ? 8 : 16) + bytes.length * 8;
  while (ver <= 10 && bitsNecesarios(ver) > codewordsDeDatos(ver) * 8) ver++;
  if (ver > 10) throw new Error('Texto demasiado largo para el QR');

  // 1) Bits de datos: modo byte (0100), largo, bytes, terminador y relleno
  const bits = [];
  const agregar = (valor, n) => { for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1); };
  agregar(4, 4);
  agregar(bytes.length, ver <= 9 ? 8 : 16);
  bytes.forEach(b => agregar(b, 8));
  const capacidad = codewordsDeDatos(ver) * 8;
  agregar(0, Math.min(4, capacidad - bits.length));
  agregar(0, (8 - bits.length % 8) % 8);
  for (let relleno = 0xec; bits.length < capacidad; relleno ^= 0xec ^ 0x11) agregar(relleno, 8);
  const datos = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // 2) Bloques con Reed-Solomon, intercalados
  const nBloques = BLOQUES[ver], eccLen = ECC_POR_BLOQUE[ver];
  const totales = Math.floor(modulosDeDatos(ver) / 8);
  const cortos = nBloques - totales % nBloques, largoCorto = Math.floor(totales / nBloques);
  const div = divisorRS(eccLen);
  const bloques = [];
  for (let i = 0, k = 0; i < nBloques; i++) {
    const dat = datos.slice(k, k + largoCorto - eccLen + (i < cortos ? 0 : 1));
    k += dat.length;
    const ecc = restoRS(dat, div);
    if (i < cortos) dat.push(0);
    bloques.push(dat.concat(ecc));
  }
  const final = [];
  for (let i = 0; i < bloques[0].length; i++) {
    bloques.forEach((b, j) => { if (i !== largoCorto - eccLen || j >= cortos) final.push(b[i]); });
  }

  // 3) Matriz con patrones fijos
  const size = ver * 4 + 17;
  const mod = Array.from({ length: size }, () => new Array(size).fill(false));
  const fijo = Array.from({ length: size }, () => new Array(size).fill(false));
  const poner = (x, y, oscuro) => { mod[y][x] = oscuro; fijo[y][x] = true; };
  for (let i = 0; i < size; i++) { poner(6, i, i % 2 === 0); poner(i, 6, i % 2 === 0); }
  const buscador = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < size && y >= 0 && y < size) poner(x, y, d !== 2 && d !== 4);
    }
  };
  buscador(3, 3); buscador(size - 4, 3); buscador(3, size - 4);
  const pos = [];
  if (ver > 1) {
    const n = Math.floor(ver / 7) + 2;
    const paso = Math.floor((ver * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
    pos.push(6);
    for (let p = size - 7; pos.length < n; p -= paso) pos.splice(1, 0, p);
  }
  pos.forEach((a, i) => pos.forEach((b, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poner(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  const formato = mascara => {
    const d = (0 << 3) | mascara;                      // nivel M = 00
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412;
    const bit = i => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) poner(8, i, bit(i));
    poner(8, 7, bit(6)); poner(8, 8, bit(7)); poner(7, 8, bit(8));
    for (let i = 9; i < 15; i++) poner(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) poner(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) poner(8, size - 15 + i, bit(i));
    poner(8, size - 8, true);
  };
  formato(0);
  if (ver >= 7) {
    let r = ver;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) {
      const o = ((b >>> i) & 1) === 1, a = size - 11 + i % 3, c = Math.floor(i / 3);
      poner(a, c, o); poner(c, a, o);
    }
  }

  // 4) Datos en zigzag
  let i = 0;
  for (let der = size - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = der - j, sube = ((der + 1) & 2) === 0, y = sube ? size - 1 - v : v;
      if (!fijo[y][x] && i < final.length * 8) { mod[y][x] = ((final[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }

  // 5) Probar las 8 máscaras y quedarse con la de menor penalidad
  const invertir = (m, x, y) => [
    (x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0,
    (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x * y) % 2 + (x * y) % 3 === 0,
    ((x * y) % 2 + (x * y) % 3) % 2 === 0, ((x + y) % 2 + (x * y) % 3) % 2 === 0][m];
  const aplicar = m => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fijo[y][x] && invertir(m, x, y)) mod[y][x] = !mod[y][x]; };
  let mejor = 0, menor = Infinity;
  for (let m = 0; m < 8; m++) {
    aplicar(m); formato(m);
    const p = penalidad(mod, size);
    if (p < menor) { menor = p; mejor = m; }
    aplicar(m);                                      // deshace (XOR)
  }
  aplicar(mejor); formato(mejor);
  return { size, modulos: mod, version: ver };
}

function penalidad(m, n) {
  let p = 0, oscuros = 0;
  const patronA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], patronB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
  for (let eje = 0; eje < 2; eje++) {
    for (let a = 0; a < n; a++) {
      const linea = Array.from({ length: n }, (_, b) => (eje === 0 ? m[a][b] : m[b][a]) ? 1 : 0);
      let corrida = 1;
      for (let b = 1; b <= n; b++) {
        if (b < n && linea[b] === linea[b - 1]) corrida++;
        else { if (corrida >= 5) p += 3 + corrida - 5; corrida = 1; }
      }
      for (let b = 0; b + 11 <= n; b++) {
        if (patronA.every((v, k) => linea[b + k] === v) || patronB.every((v, k) => linea[b + k] === v)) p += 40;
      }
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (m[y][x]) oscuros++;
    if (x < n - 1 && y < n - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
  }
  p += Math.floor(Math.abs(oscuros * 20 - n * n * 10) / (n * n)) * 10;
  return p;
}

// Dibuja el QR como SVG (un solo path). Solo lleva coordenadas, nunca el texto.
export function qrSVG(texto, borde = 3) {
  const { size, modulos } = generarQR(texto);
  const total = size + borde * 2;
  let d = '';
  modulos.forEach((fila, y) => fila.forEach((o, x) => { if (o) d += `M${x + borde} ${y + borde}h1v1h-1z`; }));
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${total} ${total}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Código QR');
  const fondo = document.createElementNS(NS, 'rect');
  fondo.setAttribute('width', total); fondo.setAttribute('height', total); fondo.setAttribute('fill', '#fff');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d); path.setAttribute('fill', '#000');
  svg.append(fondo, path);
  return svg;
}
