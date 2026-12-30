// G141 · rutina del inicio, sin DOM. Mientras `activa` es true se pinta r.e/r.i en vez del Gato de maquina.js, que espera parado en 'movil' (o en 'vibra').
// Las fotos forman un árbol y solo se pasa de una a su vecina: por eso se puede cortar en cualquiera. Un paso() = una foto, y dura r.ms.
// Al acabar, `sale` = foto de 'saca' en la que sigue maquina.js: gato.desde(r.sale) (ver PREPARADO.md).
// G164: empieza guardando el móvil con sus fotos (mete) y solo se agacha en pantalla estrecha; en ordenador mira los paneles de pie.
function rutinaGato(T, mete, azar = Math.random) {
  const PADRE = { guarda: 'reposo', baja: 'reposo', toque: 'reposo', pie_mira0: 'reposo', pie_mira1: 'reposo', pie_mira2: 'reposo',
    cu_aire: 'baja', cu_toque: 'baja', cu_lado: 'baja', cu_mira0: 'baja', cu_mira1: 'baja', cu_mira2: 'baja' };
  const N = { ...T.n, reposo: 1, guarda: mete.length };
  const PAUSA = { lee: [5000, 9000], teMira: [1200, 2400], cuclillas: [500, 1300], panel: [1100, 2100], dePie: [2500, 5500], toque: [900, 1300], elegido: [1400, 1800] }; // ms
  const PRISA = .5;   // al cortar, cada foto dura la mitad
  const DE_PIE = [['pie_mira1', 1], ['pie_mira2', 0], ['pie_mira2', 1]]; // ordenador: los tres paneles están a su derecha, de cerca a lejos
  const entre = ([a, b]) => a + azar() * (b - a);
  const cuelga = (c, p) => { for (; c; c = PADRE[c]) if (c === p) return true; return false; };
  let metiendo = false, e = 'reposo', i = 0, activa = false, sale = null, prisa = false, cortada = false, cola = [], pausa = 0, lee = entre(PAUSA.lee), orden = [];

  const baraja = () => { let o; do { o = [0, 1, 2]; for (let a = 2; a > 0; a--) { const b = Math.floor(azar() * (a + 1)); [o[a], o[b]] = [o[b], o[a]]; } } while (o.join() === orden.join()); return orden = o; };
  const meta = (d, p, i = N[d] - 1) => ({ d, i, p: entre(PAUSA[p]) }); // i: foto en la que se para
  const entra = () => { e = 'guarda'; i = 0; activa = true; sale = null; prisa = cortada = false; pausa = 0; };
  const fin = () => { activa = false; sale = e === 'guarda' ? i : 0; metiendo = e === 'guarda'; cola = []; lee = entre(PAUSA.lee); };
  const camina = d => { // una foto hacia el final de d
    if (e === 'guarda') { if (++i >= mete.length) { e = 'reposo'; i = 0; } return; }
    if (e === d) { i += Math.sign(cola[0].i - i); return; }
    if (cuelga(d, e) && i === N[e] - 1) { let h = d; while (PADRE[h] !== e) h = PADRE[h]; e = h; i = 0; }
    else if (cuelga(d, e)) i++;
    else if (--i < 0) { e = PADRE[e]; i = N[e] - 1; }
  };
  const llegado = () => cola.length && e === cola[0].d && i === cola[0].i;

  return {
    get e() { return e === 'guarda' ? mete[i][0] : e; }, get i() { return e === 'guarda' ? mete[i][1] : i; }, get metiendo() { return metiendo; }, get activa() { return activa; }, get sale() { return sale; }, get orden() { return orden; }, get cortada() { return cortada; },
    get ms() { return e === 'guarda' ? mete[i][2] * (prisa ? .4 : 1) : e === 'cu_aire' && !prisa ? T.msAire : (T.m?.[e]?.[i] ?? T.ms) * (prisa ? PRISA : 1); },
    // con el Gato leyendo ('movil') y nadie tocando nada: suma ms. true = empieza la rutina
    espera(ms, deLado = false) { // deLado: los paneles están a su derecha (ordenador)
      if (activa || (lee -= ms) > 0) return false;
      entra(); const o = baraja();
      cola = deLado ? [meta('reposo', 'teMira'), ...o.map(k => meta(DE_PIE[k][0], 'panel', DE_PIE[k][1])), meta('reposo', 'dePie')]
        : [meta('reposo', 'teMira'), meta('cu_aire', 'cuclillas'), ...o.map(k => meta('cu_mira' + k, 'panel')), meta('cu_aire', 'cuclillas'), meta('reposo', 'dePie')];
      return true;
    },
    distrae() { if (!activa) lee = entre(PAUSA.lee); }, // alguien ha tocado algo: la espera empieza de cero
    corta() { // ordenador: se ha elegido panel. Tras esto, gato.ir(...) como siempre; cuando activa sea false, gato.desde(sale)
      if (!activa) return; prisa = cortada = true; cola = [{ d: 'reposo', i: 0, p: 0 }]; if (e === 'guarda' || e === 'reposo') fin();
    },
    panel(k) { // móvil: dedo en un panel. No hay que esperar a nada para entrar
      if (![0, 1, 2].includes(k) || cortada) return; if (!activa) entra(); prisa = true; pausa = 0;
      cola = [meta((cuelga(e, 'baja') ? 'cu_mira' : 'pie_mira') + k, 'elegido'), meta('reposo', 'teMira')];
    },
    toca() { // toque al Gato. false = está con el móvil: que lo atienda maquina.js (gato.atiende())
      if (!activa || cortada || e === 'guarda') return false; const d = cuelga(e, 'baja') ? 'cu_toque' : 'toque';
      if (cola[0]?.d !== d) { pausa = 0; cola.unshift(meta(d, 'toque')); } return true;
    },
    para() { activa = false; sale = null; e = 'reposo'; i = 0; cola = []; lee = entre(PAUSA.lee); }, // cambio de escena o movimiento quitado: sin animación
    paso() {
      if (!activa) return; const ms = this.ms;
      if (!llegado()) { const d = cola[0].d; camina(d); pausa = d === 'cu_aire' && e === d ? pausa + ms : 0; if (!(cortada && llegado())) return; }
      if ((pausa += ms) >= cola[0].p) { cola.shift(); pausa = 0; prisa = cortada; if (!cola.length) return fin(); }
      else if (e === 'cu_aire' && i > 0) i--; // respira: baja una foto y camina() la vuelve a subir
    },
  };
}
if (typeof module !== 'undefined') module.exports = { rutinaGato };
