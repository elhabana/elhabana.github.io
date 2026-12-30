// G140 · gestos de las secciones, sin DOM: quieto → entra → bucle; suelta deshace la entrada; seis es el 6-7 y siempre acaba. Quieto = toca la mirada.
function maquinaGesto(O) {
  const FIN = O.ENTRADA - 1;
  let modo = 'quieto', e = null, lista = [], j = 0, resto = 0, aguanta = 0, luego = false; // luego: al acabar la entrada va el 6-7
  const pon = (m, l = []) => { modo = m; lista = l; j = 0; aguanta = 0; };
  const tramo = (a, b, v) => { const p = O[e].entra.filter(([i]) => i >= Math.min(a, b) && i <= Math.max(a, b)).map(([i, ms]) => [i, ms / v]); return a > b ? p.reverse() : p; };
  const va = () => modo === 'quieto' ? 1 : Math.min(FIN, lista[j][0]); // por dónde va la entrada
  const acaba = () => { if (modo === 'suelta') pon('quieto'); else if (modo === 'entra' && luego) { luego = false; pon('seis', O.seis.entra); } else if (modo === 'bucle') j = 0; else pon('bucle', O[e].bucle); };
  return {
    get modo() { return modo; }, get quieto() { return modo === 'quieto'; },
    get aguanta() { return aguanta; }, // ms en la pose desde que llegó
    get foto() { return modo === 'quieto' ? null : `${modo === 'seis' ? 'seis' : e}_${lista[j][0]}`; },
    empieza(n) { e = n; luego = false; resto = 0; pon('entra', O[e].entra); },
    coloca(n) { e = n; luego = false; resto = 0; pon('bucle', O[e].bucle); },
    para() { luego = false; pon('quieto'); },
    suelta() { if (modo !== 'bucle' && modo !== 'entra' || luego) return; resto = 0; pon('suelta', tramo(va(), 0, 2)); },
    seis() {
      if (modo === 'seis' || luego) return; resto = 0;
      if (modo === 'bucle') return pon('seis', O.seis.entra);
      e = 'proy'; luego = true; pon('entra', tramo(va(), FIN, 2));
    },
    avanza(ms) {
      if (modo === 'quieto') return; if (modo === 'bucle') aguanta += ms;
      for (resto += ms; modo !== 'quieto' && resto >= lista[j][1];) { resto -= lista[j][1]; if (++j === lista.length) acaba(); }
    },
  };
}
