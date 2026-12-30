// G140 · cuándo salta el 6-7. Los tres detectores no tocan el DOM; conecta67 los une a la página. Tiempos en ms y distancias en px de pantalla.
const AJUSTE67 = {
  ventana: 1500, cambios: 3,   // tres cambios de columna o de sentido, del primero al tercero
  descanso: 4000,              // desde que empieza un 6-7 hasta que puede empezar otro
  giro: 40,                    // px hacia atrás para que cuente como cambio de sentido
  dedo: 70, dedoMs: 350,       // deslizar rápido: px en horizontal como poco y ms como mucho
  recto: 2,                    // veces más horizontal que vertical
  borde: 28,                   // los gestos que salen del canto de la pantalla son «atrás» del navegador
};
function detector67(A = AJUSTE67) {
  let ultimo = -Infinity, cambios = [], lado = null, extremo = null, sentido = 0, inicio = null;
  const olvida = () => { cambios = []; lado = extremo = inicio = null; sentido = 0; };
  const salta = t => { cambios = []; if (t - ultimo < A.descanso) return false; ultimo = t; return true; };
  const cambia = t => {
    if (t - ultimo < A.descanso) return false; // lo hecho durante el descanso no se guarda para después
    cambios = [...cambios, t].filter(c => t - c <= A.ventana); return cambios.length >= A.cambios && salta(t);
  };
  return {
    olvida,
    columna(l, t) { if (!l || l === lado) return false; const primera = lado === null; lado = l; return !primera && cambia(t); },
    desplaza(y, t) {
      if (extremo === null) { extremo = y; return false; }
      const d = y - extremo;
      if (!sentido) { if (Math.abs(d) >= A.giro) { sentido = Math.sign(d); extremo = y; } return false; }
      if (d * sentido >= 0) { extremo = y; return false; }
      if (Math.abs(d) < A.giro) return false;
      sentido = -sentido; extremo = y; return cambia(t);
    },
    toca(x, y, t, ancho) { inicio = x < A.borde || x > ancho - A.borde ? null : { x, y, t }; },
    anula() { inicio = null; },
    levanta(x, y, t) {
      if (!inicio) return false; const dx = Math.abs(x - inicio.x), dy = Math.abs(y - inicio.y), dt = t - inicio.t; inicio = null;
      return dt <= A.dedoMs && dx >= A.dedo && dx >= A.recto * dy && salta(t);
    },
  };
}
// puede(): en Proyectos, con movimiento y con las fotos del 6-7 bajadas. movil(): pantalla estrecha. Solo escucha: nada de preventDefault.
function conecta67({ seccion, ventana = window, puede, movil, lanza, ahora = () => performance.now() }) {
  const d = detector67(), prueba = f => { if (!puede()) return d.olvida(); if (f(ahora())) lanza(); }, oye = (o, q, f) => o.addEventListener(q, f, { passive: true });
  oye(seccion, 'pointermove', e => { if (e.pointerType !== 'touch' && !movil()) prueba(t => d.columna(e.target.closest?.('.lado.i') ? 'i' : e.target.closest?.('.lado.d') ? 'd' : null, t)); });
  oye(ventana, 'scroll', () => { // el rebote de iOS en los topes no es un cambio de sentido
    const tope = Math.max(0, ventana.document.documentElement.scrollHeight - ventana.innerHeight);
    if (movil()) prueba(t => d.desplaza(Math.min(tope, Math.max(0, ventana.scrollY)), t));
  });
  oye(seccion, 'touchstart', e => { if (movil()) prueba(t => { if (e.touches.length > 1) d.anula(); else d.toca(e.touches[0].clientX, e.touches[0].clientY, t, ventana.innerWidth); }); });
  oye(seccion, 'touchend', e => { if (movil()) prueba(t => d.levanta(e.changedTouches[0].clientX, e.changedTouches[0].clientY, t)); });
  oye(seccion, 'touchcancel', d.anula);
  return d;
}
