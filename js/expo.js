// expo.js — Modo expo: pantalla completa, letra más grande, un QR para abrir el tablero en el celu
// y una demo que arranca sola cuando nadie toca la pantalla. Cualquier toque o tecla la frena.
import { qrSVG } from './qr.js';

export async function prepararExpo(pasos) {
  let config = { urlPublica: '', segundosDemo: 40 };
  try {
    const r = await fetch('config.json');
    if (r.ok) config = { ...config, ...(await r.json()) };
  } catch { /* sin config.json se usan los valores por defecto */ }

  const html = document.documentElement;
  const panel = document.getElementById('panel-expo');
  const boton = document.getElementById('expo');
  // El QR lleva la dirección que pongas en config.json; en GitHub Pages usa la de la página sola
  const url = String(config.urlPublica || '').trim() || (location.hostname.endsWith('github.io') ? location.origin + location.pathname : '');
  const caja = document.getElementById('qr');
  const texto = document.getElementById('qr-url');
  if (url) {
    try { caja.replaceChildren(qrSVG(url)); texto.textContent = url.replace(/^https?:\/\//, ''); }
    catch { caja.replaceChildren(); texto.textContent = 'La dirección es demasiado larga para el QR.'; }
  } else {
    caja.replaceChildren();
    texto.textContent = 'Para mostrar el QR, escribí la dirección de tu página en config.json.';
  }

  let activo = false, espera = null, demo = null, paso = 0;
  const segundos = Math.max(5, Number(config.segundosDemo) || 40);

  function correr() {
    try { pasos[paso % pasos.length]?.(); } catch { /* un paso que falla no frena la demo */ }
    paso++;
  }
  function frenarDemo() { clearInterval(demo); demo = null; html.classList.remove('demo'); }
  function arrancarDemo() { html.classList.add('demo'); paso = 0; correr(); demo = setInterval(correr, 5500); }
  function esperar() { clearTimeout(espera); if (activo) espera = setTimeout(arrancarDemo, segundos * 1000); }
  function interaccion() { if (!activo) return; if (demo) frenarDemo(); esperar(); }
  for (const tipo of ['pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(tipo, interaccion, { capture: true, passive: true });

  function entrar() {
    activo = true;
    html.classList.add('expo');
    panel.hidden = false;
    boton.textContent = 'Salir del modo expo';
    html.requestFullscreen?.().catch(() => {});
    esperar();
  }
  function salir() {
    activo = false;
    frenarDemo();
    clearTimeout(espera);
    html.classList.remove('expo');
    panel.hidden = true;
    boton.textContent = 'Modo expo';
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
  boton.addEventListener('click', () => (activo ? salir() : entrar()));
  document.getElementById('salir-expo').addEventListener('click', salir);
  addEventListener('keydown', e => { if (e.key === 'Escape' && activo) salir(); });
  // La demo también se puede probar con ?demo en la dirección
  if (new URLSearchParams(location.search).has('demo')) { entrar(); clearTimeout(espera); arrancarDemo(); }
}
