// Máquina de estados del Gato (une anda.js del G120 y movil.js del G122), sin DOM. x en píxeles del cuadro (1920). Una llamada a paso() = una foto.
// vibra → saca → movil ⇄ alza/parpam; al elegir: guarda → sale → anda → llega → apoyado ⇄ parpa; al cambiar: despega → sale...
// G134: el doble de fotos en sale, anda y llega (7, 32 y 19), con los mismos tiempos y píxeles por viaje.
// llega_0..9 giran por partes con un pie plantado; al irse a la derecha se deshace entera y sigue andando, a la izquierda se corta en llega_4.
// llegando desde la derecha: anda → frena → llega_4 (ya de frente), al revés que al irse. Media vuelta andando: espera a una foto de GIRO.
// sin nada elegido: despega → sale → anda hacia la izquierda → frena → saca → movil.
// G135: vibra, saca y alza con fotos intermedias y los mismos tiempos; movil y apoyado respiran siguiendo G.orden ([foto, ms]...), y las sombras de estos gestos se comparten.
// G164: 'mete' guarda el móvil con sus propias fotos (G.mete: [estado, foto, ms]...); con un panel elegido, deprisa. 'guarda' solo deshace un 'saca' cortado a medias.
// G167: 'mete' acaba con la mano dentro (guarda_6..8 llegan a reposo_0). Si se cancela, sigue o vuelve a guarda_5 y de ahí a saca_4: la mano agarra el móvil sin haber salido.
function maquinaGato(G) {
  const REPOSO = 430, FIN = 1518;
  const ENLACE = 0;     // foto del andar en la que se para siempre: de ella salen llega_0 y sale_6, y a ella vuelve despega
  const ESTIRA = 1.5;   // cuánto se puede alargar el paso como mucho para acabar en ENLACE
  const PASA = 71;      // el andar acaba estos px más allá del panel: llega_0 está hecha para ese desfase (PASA de giro133.py)
  const CORTA = 4, IZQ = 84;  // al irse a la izquierda: última foto de despega y px hasta sale_0 reflejada, para que casen los pies (calculado)
  const GIRO = { 6: -14, 28: 6 };   // fotos del andar desde las que se da media vuelta y cuánto se corrige la x
  const E = G.estados, FOTO = { guarda: 'saca', frena: 'sale', despega: 'llega' }; // estos tres usan las fotos de otro, al revés
  const DENTRO = G.mete.findIndex(m => m[0] === 'guarda' && m[1] === 5), AGARRA = 4;
  const AIRE = G.orden, azar = () => 3000 + Math.random() * 2000;
  let modo, i = 0, x = REPOSO, px = REPOSO, gira = false, dir = 1, k = null, meta = { k: null, x: REPOSO }; // meta = único destino pendiente: no hay cola
  let faltan = 0, esc = 1, f = 0, quieto = 0, toca = 0, atento = 0, visto = false, prisa = false;

  const pon = (m, j = 0) => { modo = m; f = 0; i = AIRE[m] ? AIRE[m][0][0] : j; if (m === 'movil' || m === 'apoyado') { prisa = false; quieto = 0; toca = azar(); } if (m === 'movil') visto = true; };
  const respira = () => { f = (f + 1) % AIRE[modo].length; i = AIRE[modo][f][0]; };
  const fuera = () => meta.k !== null;
  const tope = () => meta.k === null ? REPOSO : meta.x + PASA, hacia = () => tope() < x ? -1 : 1;
  const arranca = () => { gira = false; dir = hacia(); pon('sale'); };
  const suelta = () => { dir = hacia(); gira = false; if (dir < 0) { x = px + IZQ; pon('sale'); } else { x = px + PASA; pon('anda', ENLACE); plan(); } };
  // fotos que faltan: solo las cuentas que acaban en ENLACE; de esas, la que menos cambia el largo del paso
  const plan = () => {
    const a = E.anda.avance, n = a.length, d = (tope() - x) * dir; let mejor = Infinity;
    for (let c = (ENLACE - i + n) % n || n, t = 0, j = 0; ; c += n) {
      for (; j < c; j++) t += a[(i + j) % n];
      const e = d / t, v = Math.abs(Math.log(Math.max(e, 1e-6)));
      if (e <= ESTIRA && v < mejor) { mejor = v; faltan = c; esc = e; }
      if (e < 1) break;
    }
  };
  const llegado = () => { x = tope(); k = meta.k; if (k === null || dir < 0) pon('frena', E.sale.n - 1); else { x = px = meta.x; pon('llega'); } };

  const g = {
    get e() { return modo === 'mete' ? G.mete[i][0] : FOTO[modo] ?? modo; }, get i() { return modo === 'mete' ? G.mete[i][1] : i; }, get modo() { return modo; },
    get x() { return x; }, get dir() { return dir; }, get k() { return k; }, get meta() { return meta; }, get esc() { return esc; },
    get visto() { return visto; }, // ya ha mirado el móvil o el visitante no ha esperado: la tarjeta sale
    get ms() { if (modo === 'mete') return G.mete[i][2] * (fuera() ? .4 : 1); const m = G.ms[g.e], corre = prisa && !['movil','apoyado','parpa','parpam','alza','vibra'].includes(modo) ? .65 : 1; if (modo === 'anda') return Math.max(13, .8 * (m - Math.max(0, Math.ceil(faltan / 2) - 8) * .4) * (prisa ? .8 : 1)); return corre * g.base; },
    get base() { const m = G.ms[g.e]; return AIRE[modo] ? AIRE[modo][f][1] : modo === 'guarda' ? 252/E.saca.n : modo === 'despega' ? m[i] * .6 : Array.isArray(m) ? m[i] : m ?? 70; },
    // la foto se refleja y la sombra no (sigue cayendo a la derecha): se usa la del andar cuyos pies casan mejor, medido foto a foto
    get sombra() { const s = G.sombras[g.e]; return s ? s[g.i] < 0 ? 'saca_10' : `${g.e}_${s[g.i]}` : `${g.e}_${modo === 'anda' && dir < 0 ? (34 - i) % E.anda.n : i}`; },
    get apoya() { return modo === 'llega' || modo === 'despega' ? i > 9 : modo === 'apoyado' || modo === 'parpa'; }, // el hombro ya toca el panel
    ir(nk, nx) {
      if (meta.k === nk) return;
      prisa = !['vibra','movil','apoyado','parpa','parpam','alza'].includes(modo);
      meta = { k: nk, x: nk === null ? REPOSO : Math.min(FIN, Math.max(REPOSO, nx)) };
      if (nk !== null) visto = true;
      if (modo === 'sale' && x === REPOSO && k === null && nk === null && dir > 0) modo = 'frena'; // aún no se había movido
      else if (modo === 'sale' || modo === 'anda') {
        const vuelta = tope() !== x && hacia() !== dir;
        if (modo === 'sale') { if (vuelta) arranca(); } else if (!(gira = vuelta)) plan();
      }
    },
    coloca(nk, nx) { // sin animación
      k = nk; dir = 1; gira = false; x = px = nk === null ? REPOSO : Math.min(FIN, Math.max(REPOSO, nx)); meta = { k, x };
      if (nk === null) pon('movil'); else { visto = true; pon('apoyado'); }
    },
    desde(j, metiendo = false) { prisa = fuera(); if (prisa && !metiendo && !j) return arranca(); modo = metiendo ? 'mete' : 'guarda'; f = 0; i = j; }, // G141: la rutina devuelve el mando
    empieza() { g.coloca(null); visto = false; pon('vibra'); },
    atiende() { atento = 1200; if (modo !== 'movil') return false; pon('alza'); return true; }, // el ratón se mueve: levanta la vista
    paso() {
      const ms = g.ms, cambia = meta.k !== k; atento = Math.max(0, atento - ms);
      switch (modo) {
        case 'vibra': if (fuera()) arranca(); else if (++i >= E.vibra.n) pon('saca'); break;
        case 'saca': if (fuera()) modo = 'guarda'; else if (++i >= E.saca.n) pon('movil'); break;
        case 'guarda': if (!fuera()) modo = 'saca'; else if (--i < 0) arranca(); break;
        case 'mete': if (fuera()) { if (++i >= G.mete.length) arranca(); } else if (i === DENTRO) pon('saca', AGARRA); else i += Math.sign(DENTRO - i); break;
        case 'movil': quieto += ms;
          if (fuera()) pon('mete'); else if (!f && quieto >= toca) pon('parpam'); else respira(); break;
        case 'parpam': if (fuera()) pon('mete'); else if (++f < 3) i = f % 2; else pon('movil'); break; // 0,1,0
        case 'alza': if (fuera()) pon('mete'); else if (atento) i = Math.min(i + 1, E.alza.n - 1); else if (--i < 0) pon('movil'); break;
        case 'sale': if (++i >= E.sale.n) { pon('anda'); if (tope() === x) llegado(); else plan(); } break;
        case 'anda': // la última foto (ENLACE) se ve ya en la meta y la siguiente es llega_0
          if (gira && (GIRO[i] !== undefined || x < 380 || x > 1684)) { x += dir * (GIRO[i] ?? 0); arranca(); break; }
          if (!gira && faltan <= 0) { llegado(); break; }
          x += dir * E.anda.avance[i] * esc; i = (i + 1) % E.anda.n; if (--faltan <= 0 && !gira) x = tope(); break;
        case 'frena': if (cambia) arranca(); else if (--i < 0) { dir = 1; if (k === null) pon('saca'); else { x = px = meta.x; pon('llega', CORTA); } } break; // ya está de frente: no se vuelve a poner de lado
        case 'llega': if (cambia) modo = 'despega'; else if (++i >= E.llega.n) pon('apoyado'); break;
        case 'despega': if (!cambia) modo = 'llega'; else if (--i < (hacia() < 0 ? CORTA : 0)) suelta(); break;
        case 'apoyado': quieto += ms;
          if (cambia) pon('despega', E.llega.n - 1); else if (!f && quieto >= toca) pon('parpa'); else respira(); break;
        case 'parpa': if (cambia) pon('despega', E.llega.n - 1); else if (++f < 3) i = f % 2; else pon('apoyado'); break;
      }
    },
  };
  g.coloca(null); visto = false; return g;
}
