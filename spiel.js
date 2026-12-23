'use strict';
/* Kupferkamm – Spiellogik (ohne Anzeige) */
const Spiel = (() => {
  let V = { ...STANDARD }, vPreis = {}, vZeit = {}, vFo = {};   // Werte aus der Verwaltung
  let s = null, melden = () => {}, still = false;
  const druck = { wert: 1, dampf: 10, bedarf: 0, kohleFehlt: false, wasserFehlt: false };
  const einnahmen = []; let einPuffer = 0, einZeit = 0;

  const neu = () => ({
    v: 1, kr: 15, lager: { eisenbarren: 6 }, reserve: {}, pins: [], kessel: 0, lagerLvl: 0, fo: {}, laufend: [], spar: {}, details: 0, handel: {}, rampe: {},
    stadt: { haus: 0, strasse: 0, markt: 0, rathaus: 0 }, auto: [],
    st: Object.fromEntries(Object.keys(STOLLEN).map(k => [k, { leute: 1, bohrer: 0, bunker: 0, ep: 0, lvl: 1, vorrat: 0 }])),
    li: Object.fromEntries(Object.keys(LINIEN).map(k => [k, { lok: 0, wag: 2, gr: 0, lade: 0, zuege: 1, phase: 0, ladung: [{}], ep: 0, lvl: 1, fahrten: 0 }])),
    re: Object.fromEntries(Object.keys(REZEPTE).map(k => [k, { aktiv: true, p: 0, ep: 0, lvl: 1, n: 0, bank: {} }])),
    ge: Object.fromEntries(Object.keys(GEBAEUDE).map(k => [k, 0])), of: Object.fromEntries(Object.keys(OEFEN).map(k => [k, 0])), last: Object.fromEntries(Object.keys(REZEPTE).map(k => [k, 100])),
    stat: { start: Date.now(), kr: 0, erz: 0, fahrten: 0, gebaut: 0, forschungen: 0 }, chronik: [], t: Date.now(), prestige: {}
  });

  /* ---------- Hilfen ---------- */
  const rang = id => s.fo[id] || 0;
  const frei = d => !d.fo || rang(d.fo) > 0;
  const stFrei = k => frei(STOLLEN[k]), liFrei = k => frei(LINIEN[k]), geFrei = k => frei(GEBAEUDE[k]), reFrei = k => frei(REZEPTE[k]);
  const wareFrei = w => WAREN[w].roh ? Object.keys(STOLLEN).some(k => STOLLEN[k].w === w && stFrei(k)) : reFrei(w);
  const stufe10 = l => (1 + .1 * l) * Math.pow(1.25, Math.floor(l / 10));   // Ausbau: +10 % je Stufe, alle 10 Stufen ×1,25
  const epBedarf = l => 30 * Math.pow(l, 1.7) * Math.pow(1.04, l);
  const endlos = () => 1 + .02 * rang('l_endlos');
  const menge = w => s.lager[w] || 0;
  const kap = () => Math.floor(V.lagerBasis * Math.pow(1.3, s.lagerLvl));
  const preis = w => (vPreis[w] ?? WAREN[w].preis ?? 0) * V.preisFaktor * (1 + .06 * rang('f_handel')) * endlos();
  const rezZeit = k => vZeit[k] ?? REZEPTE[k].t;

  // Zink und Quarz wechseln zur Gipfelbahn, sobald sie fährt
  const liVon = k => STOLLEN[k].li === 'erz' && (k === 'zink' || k === 'quarz') && liFrei('gipfel') ? 'gipfel' : STOLLEN[k].li;
  const foerder = k => { const d = STOLLEN[k], a = s.st[k];
    return d.rate * a.leute * stufe10(a.bohrer) * (1 + .01 * (a.lvl - 1)) * (1 + .1 * rang('b_spreng')) * endlos() * V.foerderFaktor; };
  const bunkerKap = k => Math.floor(40 * Math.pow(1.4, s.st[k].bunker) * (1 + .5 * rang('b_bunker')) * (k === 'kohle' || k === 'wasser' ? 1.5 : 1));
  const maxWag = () => 4 + 2 * rang('s_waggon');
  const maxZug = () => 1 + (rang('s_ausweich') ? 1 : 0) + (rang('s_block') ? 1 : 0);
  const zugKap = k => Math.floor(s.li[k].wag * 6 * Math.pow(1.18, s.li[k].gr) * (1 + .01 * (s.li[k].lvl - 1)));
  let LAENGE = { erz: { ab: 150, zurueck: 45 }, kohle: { ab: 70, zurueck: 290 }, wasser: { ab: 95, zurueck: 150 }, handel: { ab: 190, zurueck: 190 }, gipfel: { ab: 75, zurueck: 105 }, stadt: { ab: 100, zurueck: 180 } };
  const tempo = k => LINIEN[k].v * (1 + .05 * s.li[k].lok) * (1 + .003 * (s.li[k].lvl - 1)) * (1 + .08 * rang('s_lager')) * V.bahnFaktor;
  const ladezeit = k => 9 * Math.pow(.94, s.li[k].lade);
  function fahrplan(k) {           // Abschnitte einer Runde als Anteile 0..1
    const v = tempo(k), l = ladezeit(k), a = LAENGE[k].ab / v, r = LAENGE[k].zurueck / v, T = 2 * l + a + r;
    return { T, a: l / T, b: (l + a) / T, c: (2 * l + a) / T };
  }
  // Erzhalde: zusätzlicher Platz für Erz an der Fabrik, aufgeteilt auf die Erze einer Bahn
  const kapVon = w => { const x = Object.keys(STOLLEN).find(x => STOLLEN[x].w === w); if (!x || x === 'kohle' || x === 'wasser') return kap(); const k = liVon(x), n = Object.keys(STOLLEN).filter(y => stFrei(y) && liVon(y) === k).length || 1; return kap() + Math.floor(V.haldeZuege * zugKap(k) / n); };
  const bahnLeistung = k => zugKap(k) * s.li[k].zuege / fahrplan(k).T;
  const ortName = k => OEFEN[k] ? OEFEN[k].n : GEBAEUDE[REZEPTE[k].g].n;
  const fabrikTempo = k => stufe10(OEFEN[k] ? s.of[k] : s.ge[REZEPTE[k].g]) * (1 + .01 * (s.re[k].lvl - 1)) * (1 + .08 * rang('f_riemen')) * (1 + stadtBonus()) * endlos() * V.fabrikFaktor;
  // Stadtbahn: bringt Arbeiter, je besser ausgebaut, desto schneller alle Fabriken
  const stadtBonus = () => { if (!liFrei('stadt')) return 0; const x = s.li.stadt, p = Math.min(1, (x.lok + x.gr + x.lade + (x.wag - 2) * 2 + (x.zuege - 1) * 5) / 45); return (V.stadtMin + (Math.max(V.stadtMin, V.stadtMax) - V.stadtMin) * p) / 100; };
  const dampfBedarf = k => REZEPTE[k].d * Math.pow(fabrikTempo(k), .75) * Math.pow(.94, rang('d_isol'));
  /* Auslastung: Regler je Ware, 100 = volle Kraft. tag = wie oft die Fertigung zuletzt wirklich lief (0..1) */
  const last = k => (s.last[k] ?? 100) / 100, laeuft = k => reFrei(k) && s.re[k].aktiv && last(k) > 0;
  const dampfRe = k => reFrei(k) && s.re[k].aktiv ? dampfBedarf(k) * (s.re[k].tag ?? 1) : 0;   // Bedarf einer Fertigung bei 100 %
  const dampfVoll = g => { let n = 0; for (const k in REZEPTE) if (REZEPTE[k].g === g) n += dampfRe(k); return n; };
  const dampfVon = g => { let n = 0; for (const k in REZEPTE) if (REZEPTE[k].g === g) n += dampfRe(k) * last(k); return n; };
  const dampfSumme = f => { let n = 0; for (const g in GEBAEUDE) if (geFrei(g)) n += f(g); return n; };
  const dampfDa = () => druck.kohleFehlt || druck.wasserFehlt ? druck.dampf : (druck.max || druck.dampf);
  // Stellt alle Regler im gleichen Verhältnis so ein, dass der Dampf reicht. Abgeschaltete Fertigungen bleiben aus.
  function anDampf() {
    const G = Object.keys(REZEPTE).filter(k => reFrei(k) && s.re[k].aktiv && s.last[k] > 0), da = dampfDa(), alt = { ...s.last }; if (!G.length) return;
    const bei = t => { for (const g of G) s.last[g] = Math.max(5, Math.min(100, Math.floor(alt[g] * t / 5 + 1e-6) * 5)); return dampfSumme(dampfVon) <= da + 1e-6; };
    let a = 0, b = 25; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (bei(m)) a = m; else b = m; } bei(a);
    for (const g of G.slice().sort((x, y) => s.last[x] / alt[x] - s.last[y] / alt[y])) if (s.last[g] < 100) { s.last[g] += 5; if (dampfSumme(dampfVon) > da + 1e-6) s.last[g] -= 5; }
  }
  const kesselDampf = () => liFrei('kohle') ? 9 * (s.kessel + 1) * Math.pow(1.2, Math.floor(s.kessel / 10)) * (1 + .12 * rang('d_druck')) : 0;
  const plaetze = () => 1 + (rang('l_platz2') ? 1 : 0) + (rang('l_platz3') ? 1 : 0);
  const fortschritt = () => {
    let p = s.kessel * .5 + s.lagerLvl * .5;
    for (const k in s.st) p += s.st[k].lvl - 1 + (s.st[k].leute - 1 + s.st[k].bohrer + s.st[k].bunker) * .5;
    for (const k in s.li) p += s.li[k].lvl - 1 + (s.li[k].lok + s.li[k].wag - 2 + s.li[k].gr + s.li[k].lade) * .5;
    for (const k in s.re) p += s.re[k].lvl - 1;
    for (const k in s.ge) p += s.ge[k] * .5;
    for (const k in s.stadt) p += s.stadt[k]; for (const a of s.auto) p += a.lvl;
    for (const k in s.fo) p += s.fo[k] * 2;
    return p;
  };

  /* ---------- Ausbauten ---------- */
  const g = (b, f, l) => b * Math.pow(f, l);
  function ausbau(key) {           // liefert {n, stufe, max, kr, w, wirkung}
    const [a, b, c] = key.split('.');
    let r;
    if (a === 'st') { const d = STOLLEN[b], x = s.st[b];
      if (c === 'leute') r = { n: d.leute + ' einstellen', l: x.leute, max: 12, kr: g(d.k, 1.62, x.leute - 1), w: {} };
      if (c === 'bohrer') r = { n: b === 'wasser' ? 'Stärkere Pumpen' : 'Bessere Bohrer', l: x.bohrer, kr: g(d.k * 2.6, 1.17, x.bohrer), w: x.bohrer >= 4 ? { zahnrad: Math.ceil(2 * Math.pow(1.13, x.bohrer - 4)) } : {} };
      if (c === 'bunker') r = { n: b === 'wasser' ? 'Größeres Becken' : 'Größerer Bunker', l: x.bunker, kr: g(d.k * 2, 1.65, x.bunker), w: x.bunker >= 3 ? { eisenbarren: Math.ceil(8 * Math.pow(1.3, x.bunker - 3)) } : {} };
    } else if (a === 'li') { const d = LINIEN[b], x = s.li[b];
      if (c === 'lok') r = { n: 'Stärkere Lok', l: x.lok, max: 40, kr: g(d.k, 1.26, x.lok), w: x.lok >= 3 ? { zahnrad: Math.ceil(3 * Math.pow(1.14, x.lok - 3)), ...(x.lok >= 10 ? { kolben: Math.ceil(2 * Math.pow(1.13, x.lok - 10)) } : {}) } : {} };
      if (c === 'wag') r = { n: 'Waggon anhängen', l: x.wag, max: 12, dmax: maxWag(), kr: g(d.k * 1.6, 1.95, x.wag - 2), w: { eisenbarren: Math.ceil(6 * Math.pow(1.35, x.wag - 2)) } };
      if (c === 'gr') r = { n: 'Größere Waggons', l: x.gr, kr: g(d.k * 2, 1.24, x.gr), w: x.gr >= 3 ? { [x.gr >= 8 ? 'messing' : 'eisenbarren']: Math.ceil((x.gr >= 8 ? 6 : 12) * Math.pow(1.14, x.gr >= 8 ? x.gr - 8 : x.gr - 3)) } : {} };
      if (c === 'lade') r = { n: 'Schneller verladen', l: x.lade, max: 12, kr: g(d.k * 2.5, 1.6, x.lade), w: x.lade >= 2 ? { zahnrad: Math.ceil(4 * Math.pow(1.3, x.lade - 2)) } : {} };
      if (c === 'zug') r = { n: 'Weiterer Zug', l: x.zuege, max: 3, dmax: maxZug(), kr: g(Math.max(d.k * 60, 18000), 14, x.zuege - 1), w: { kolben: 15 * x.zuege * x.zuege, rohr: 40 * x.zuege } };
    } else if (a === 'ge') { const d = GEBAEUDE[b], l = s.ge[b];
      r = { n: 'Werk ausbauen', l, kr: g(d.k, 1.17, l), w: l >= 3 ? { [d.mat]: Math.ceil(5 * Math.pow(1.11, l - 3)) } : {} };
    } else if (a === 'of') { const l = s.of[b];
      r = { n: OEFEN[b].n + ' ausbauen', l, kr: g(OEFEN[b].k, 1.17, l), w: l >= 3 ? { eisenbarren: Math.ceil(1.25 * Math.pow(1.11, l - 3)) } : {} };
    } else if (a === 'kessel') r = { n: 'Kessel ausbauen', l: s.kessel, kr: g(700, 1.2, s.kessel), w: { rohr: Math.ceil(4 * Math.pow(1.12, s.kessel)) } };
    else if (a === 'lager') r = { n: 'Lager vergrößern', l: s.lagerLvl, kr: g(60, 1.75, s.lagerLvl), w: {} };
    else if (a === 'stadt') { const d = STADT[b], l = s.stadt[b]; r = { n: d.n, l, max: d.max, kr: g(d.k, d.f, l), w: Object.fromEntries(d.w.filter(x => l >= x[3]).map(([w, n, f, ab]) => [w, Math.ceil(n * Math.pow(f, l - ab))])) }; }
    else if (a === 'auto') { const l = s.auto.length; r = { n: 'Automat bauen', l, max: V.autoMax, dmax: 1 + rang('a_platz'), kr: g(30000, 4, l), w: { zahnrad: Math.ceil(50 * Math.pow(1.6, l)), kolben: Math.ceil(20 * Math.pow(1.6, l)), messing: Math.ceil(15 * Math.pow(1.6, l)) } }; }
    else if (a === 'fo') { const d = FORSCHUNG[b], l = rang(b);
      r = { n: d.n, l, max: d.r === 0 ? undefined : (d.r || 1), kr: d.kr * Math.pow(2.3, l), w: Object.fromEntries(Object.entries(d.w).map(([k, v]) => [k, Math.ceil(v * Math.pow(1.45, l))])) };
    }
    r.kr = Math.ceil(r.kr * V.kostenFaktor);
    for (const w in r.w) if (!wareFrei(w)) delete r.w[w];
    r.fertig = r.max !== undefined && r.l >= r.max;
    return r;
  }
  function grund(key) {            // warum es gerade nicht geht ('' = geht)
    const a = ausbau(key), t = key.split('.');
    if (a.fertig) return 'Voll ausgebaut';
    if (a.dmax !== undefined && a.l >= a.dmax) return t[0] === 'auto' ? 'Erst „Weiterer Automat“ forschen' : t[2] === 'wag' ? 'Erst „Längere Züge“ forschen' : (a.l < 2 ? 'Erst „Ausweichgleise“ forschen' : 'Erst „Blocksignale“ forschen');
    if (t[0] === 'fo') {
      if (s.laufend.some(x => x.id === t[1])) return 'Läuft gerade';
      const f = (FORSCHUNG[t[1]].v || []).filter(v => !rang(v)); if (f.length) return 'Braucht ' + f.map(v => FORSCHUNG[v].n).join(', ');
      if (s.laufend.length >= plaetze()) return 'Alle Zeichenbretter belegt';
    }
    for (const w in a.w) if (a.w[w] > kap()) return 'Lager zu klein: ' + zahl(a.w[w]) + ' Plätze nötig, ' + zahl(kap()) + ' da';
    const f = []; if (s.kr < a.kr) f.push(zahl(a.kr - s.kr) + ' Kronen');
    for (const w in a.w) if (menge(w) < a.w[w]) f.push(zahl(Math.ceil(a.w[w] - menge(w))) + ' ' + WAREN[w].n);
    return f.length ? 'Es fehlen ' + f.join(', ') : '';
  }
  function kaufen(key) {
    const gr = grund(key); if (gr) return gr;
    const a = ausbau(key), [t, b, c] = key.split('.');
    s.kr -= a.kr; for (const w in a.w) s.lager[w] -= a.w[w];
    if (t === 'st') s.st[b][c]++;
    if (t === 'li') { if (c === 'zug') { s.li[b].zuege++; s.li[b].ladung.push({}); } else s.li[b][c]++; }
    if (t === 'ge') s.ge[b]++;
    if (t === 'of') { s.of[b]++; s.ge.schmelz = Math.max(...Object.values(s.of)); }   // das Gebäude sieht aus wie sein bester Ofen
    if (t === 'stadt') s.stadt[b]++;
    if (t === 'auto') s.auto.push({ aufgabe: '', nur: true, rest: 0, uhr: 0, lvl: 1, ep: 0, n: 0, zuletzt: '' });
    if (t === 'kessel') s.kessel++;
    if (t === 'lager') s.lagerLvl++;
    if (t === 'fo') { const d = foDauer(b); s.laufend.push({ id: b, rest: d, dauer: d }); }
    s.pins = s.pins.filter(p => p !== key);
    detailsPruefen(); return '';
  }
  const foDauer = id => Math.max(5, (vFo[id] ?? FORSCHUNG[id].m) * 60 * Math.pow(1.4, rang(id)) * Math.pow(.95, rang('l_methode')) * V.forschungFaktor);

  /* ---------- Vormerken und Rücklagen ---------- */
  function pin(key) { const i = s.pins.indexOf(key); if (i >= 0) s.pins.splice(i, 1); else s.pins.push(key); }
  function vorgemerkt(w) { let n = 0; for (const p of s.pins) { const a = ausbau(p); if (!a.fertig) n += a.w[w] || 0; } return n; }
  
  // Was die Fabriken liegen lassen müssen: Vorgemerktes und das Ziel der Automaten, die Engpässe beheben
  const halten = w => vorgemerkt(w) + (s.spar[w] || 0);
  const ruecklage = (w, pn = vorgemerkt(w)) => Math.min(kap(), Math.max(Math.floor(kap() * (s.reserve[w] ?? .1)), pn + (autoBed[w] || 0)));

  /* ---------- Handelsbahn: Überschuss wartet auf der Rampe, wertvolle Ware zuerst ---------- */
  const WERT = Object.keys(WAREN).filter(w => WAREN[w].preis).sort((a, b) => WAREN[b].preis - WAREN[a].preis);
  const faehrtMit = w => liFrei('handel') && s.handel[w] !== false;
  const rampeKap = () => zugKap('handel') * s.li.handel.zuege, rampeVoll = () => { let n = 0; for (const w in s.rampe) n += s.rampe[w]; return n; };
  const gutschrift = k => { s.kr += k; s.stat.kr += k; einPuffer += k; };
  function aufRampe(w, n) {
    s.lager[w] -= n; let frei = rampeKap() - rampeVoll();
    for (let i = WERT.length - 1; i >= 0 && frei < n; i--) { const x = WERT[i]; if (x === w) break; const m = Math.min(n - frei, s.rampe[x] || 0); if (m > 0) { s.rampe[x] -= m; frei += m; gutschrift(m * preis(x)); } }
    const m = Math.max(0, Math.min(n, frei)); s.rampe[w] = (s.rampe[w] || 0) + m; if (n > m) gutschrift((n - m) * preis(w));
  }
  /* ---------- Vorschau Endausbau: eigener Stand, der echte bleibt unberührt ---------- */
  let echt = null, merk = null;
  function vorschau(an) {
    if (!an) { if (!echt) return; s = echt; echt = null; melden = merk.m; einnahmen.splice(0, 99, ...merk.e); einPuffer = merk.p; return; }
    if (echt) return; echt = s; merk = { m: melden, e: einnahmen.slice(), p: einPuffer }; melden = () => {};
    s = neu(); for (const k in FORSCHUNG) s.fo[k] = FORSCHUNG[k].r || 1; s.details = DETAILS.length; for (const k in STADT) s.stadt[k] = STADT[k].max; s.auto = Array.from({ length: V.autoMax }, () => ({ aufgabe: '', nur: true, rest: 0, uhr: 0, lvl: 50, ep: 0, n: 0, zuletzt: '' })); s.kessel = s.lagerLvl = 40; s.kr = 1e9;
    for (const k in s.st) Object.assign(s.st[k], { leute: 12, bohrer: 45, bunker: 20, lvl: 60 }); for (const k in s.ge) s.ge[k] = 80; for (const k in s.of) s.of[k] = 80;
    for (const k in s.li) Object.assign(s.li[k], { lok: 28, wag: k === 'gipfel' ? 8 : 12, gr: 8, lade: 6, zuege: 3, ladung: [{}, {}, {}], lvl: 60, phase: .1 });
    for (const w in WAREN) s.lager[w] = kap() * .8; for (let i = 0; i < 400; i++) tick(1);
  }
  function verkaufen(w, n) { n = Math.min(n, menge(w)); if (n <= 0) return 0; const k = n * preis(w); s.lager[w] -= n; gutschrift(k); return k; }

  /* ---------- Automaten ---------- */
  let autoBed = {}, engBed = {}, simUhr = 0, bedUhr = 0, offen = true, autoLog = {};
  const autoTakt = a => V.autoStart * Math.pow(V.autoEnde / V.autoStart, Math.min(1, (a.lvl - 1) / 49)) * 60 / (offen ? Math.max(.05, 1 - V.autoOffen / 100) : 1);
  const autoEp = l => 3 + 1.2 * l;
  function aufgaben() {
    const r = [['', 'Keine Aufgabe'], ['eng', 'Engpässe beheben, im ganzen Betrieb'], ['berg', 'Bergwerk ausbauen']];
    for (const k in LINIEN) if (liFrei(k)) r.push(['li.' + k, LINIEN[k].n + ' ausbauen']);
    for (const k in GEBAEUDE) if (geFrei(k)) { r.push(['ge.' + k, k === 'schmelz' ? 'Schmelzhütte: alle Öfen ausbauen' : GEBAEUDE[k].n + ' ausbauen']); if (k === 'schmelz') for (const o in OEFEN) if (reFrei(o)) r.push(['of.' + o, OEFEN[o].n + ' ausbauen']); }
    if (liFrei('kohle')) r.push(['kessel', 'Kessel ausbauen, wenn Dampf fehlt']);
    r.push(['lager', 'Lager vergrößern']); if (rang('s_stadt')) r.push(['stadt', 'Arbeiterstadt ausbauen']); r.push(['fo', 'Vorgemerkte Forschung starten']); return r;
  }
  function autoKeys(a) {
    if (a === 'berg') return Object.keys(STOLLEN).filter(stFrei).flatMap(k => ['leute', 'bohrer', 'bunker'].map(x => `st.${k}.${x}`));
    if (a.startsWith('li.')) return liFrei(a.slice(3)) ? ['lok', 'wag', 'gr', 'lade', 'zug'].map(x => a + '.' + x) : [];
    if (a === 'ge.schmelz') return Object.keys(OEFEN).filter(reFrei).map(k => 'of.' + k);
    if (a.startsWith('of.')) return reFrei(a.slice(3)) ? [a] : [];
    if (a.startsWith('ge.')) return geFrei(a.slice(3)) ? [a] : [];
    if (a === 'stadt') return rang('s_stadt') ? Object.keys(STADT).map(k => 'stadt.' + k) : [];
    if (a === 'fo') return s.pins.filter(p => p.startsWith('fo.'));
    return a ? [a] : [];
  }
  // Wo es laut Ketten hakt, das Lohnendste zuerst. Wird nicht jedes Mal neu gerechnet, das kostet Zeit. Regler stellt nur der Spieler
  let engM = null;
  function engpaesse() { if (!engM || simUhr - engM.t >= (offen ? 30 : 600) || (engM.neu && simUhr - engM.t >= (offen ? 5 : 120))) engM = { t: simUhr, neu: false, L: ketten().alle.filter(x => !x.id.startsWith('last.')).map(x => { const a = ausbau(x.key); let kr = a.kr; for (const w in a.w) kr += a.w[w] * preis(w); return [x.key, x.plus / kr]; }).sort((a, b) => b[1] - a[1]) }; return engM.L; }
  // Aufgaben, bei denen „Nur wenn nötig“ etwas bewirkt. Kessel und Forschung prüfen schon selbst, Lager, Stadt und Stadtbahn rechnen die Ketten nicht mit
  const kannNur = a => /^(berg$|ge\.|of\.|li\.(?!stadt))/.test(a);
  function engSuche(A) {
    const darf = A.aufgabe === 'eng' ? null : autoKeys(A.aufgabe), E = engpaesse().filter(k => !darf || darf.includes(k[0])), alt = E.find(k => k[0] === A.ziel), K = E.map(k => k[0]); let ziel = null, sperre = '';
    const pn = {}; for (const p of s.pins) { const a = ausbau(p); if (!a.fertig) for (const w in a.w) pn[w] = (pn[w] || 0) + a.w[w]; }
    if (alt && alt[1] >= E[0][1] * .5) { K.splice(K.indexOf(alt[0]), 1); K.unshift(alt[0]); }   // beim Ziel bleiben, solange es sich ähnlich lohnt
    for (let key of K) {
      let gr = grund(key); if (gr.startsWith('Lager zu klein')) { if (darf) { sperre = sperre || gr; continue; } key = 'lager'; gr = grund(key); }
      if (gr && !gr.startsWith('Es fehlen')) { sperre = sperre || gr; continue; }
      const a = ausbau(key), eigen = s.pins.includes(key), f = [], x = { key, kr: a.kr, w: a.w, f };
      // Weniger Wichtiges darf nur kaufen, was dem ersten Ziel nichts wegnimmt
      if (s.kr - a.kr < A.rest + (ziel ? ziel.kr : 0)) f.push('Kronen');
      for (const w in a.w) if (menge(w) - Math.max(0, (pn[w] || 0) - (eigen ? a.w[w] : 0)) - (ziel ? ziel.w[w] || 0 : 0) < a.w[w]) f.push(WAREN[w].n);
      if (!f.length) return { key, ziel: ziel || x }; if (!ziel) ziel = x;
    }
    return ziel ? { ziel, warum: 'Es fehlen ' + ziel.f.join(', ') } : { warum: sperre || (darf && !darf.length ? 'Hier gibt es nichts zu tun' : 'Hier hakt gerade nichts') };
  }
  // Sucht den günstigsten Ausbau. key = kann jetzt gekauft werden, ziel = darauf wird gespart, warum = Text fürs Menü
  function autoSuche(A) {
    if (!A.aufgabe) return { warum: 'Wartet auf eine Aufgabe' };
    if (A.aufgabe === 'eng' || (A.nur && kannNur(A.aufgabe))) return engSuche(A);
    if (A.aufgabe === 'kessel' && druck.wert >= .995 && dampfSumme(dampfVoll) <= dampfDa()) return { warum: 'Der Dampf reicht für alle Fabriken bei 100 %' };
    const pn = {}; for (const p of s.pins) { const a = ausbau(p); if (!a.fertig) for (const w in a.w) pn[w] = (pn[w] || 0) + a.w[w]; }
    let best = null, erst = null, sperre = ''; const keys = autoKeys(A.aufgabe);
    if (!keys.length) return { warum: A.aufgabe === 'fo' ? 'Merke unter Forschung etwas vor' : 'Hier gibt es nichts zu tun' };
    for (const key of keys) {
      const a = ausbau(key); if (a.fertig) continue; const gr = grund(key); if (gr && !gr.startsWith('Es fehlen')) { if (gr !== 'Voll ausgebaut') sperre = sperre || gr; continue; }
      const eigen = s.pins.includes(key), f = []; if (s.kr - a.kr < A.rest) f.push('Kronen');
      for (const w in a.w) if (menge(w) - Math.max(0, (pn[w] || 0) - (eigen ? a.w[w] : 0)) < a.w[w]) f.push(WAREN[w].n);
      const x = { key, kr: a.kr, w: a.w, f }; if (!erst || x.kr < erst.kr) erst = x; if (!f.length && (!best || x.kr < best.kr)) best = x;
      if (A.aufgabe === 'fo') break;
    }
    if (best) return { key: best.key, ziel: best };
    return erst ? { ziel: erst, warum: 'Es fehlen ' + erst.f.join(', ') } : { warum: sperre || 'Alles ausgebaut' };
  }
  function automaten(dt) {
    simUhr += dt; if (!s.auto.length || !rang('w_auto')) { autoBed = {}; engBed = {}; s.spar = {}; return; }
    for (const A of s.auto) {
      if (!A.aufgabe) { A.uhr = 0; A.warum = 'Wartet auf eine Aufgabe'; continue; }
      A.uhr = Math.min(1, A.uhr + dt / autoTakt(A)); if (A.uhr < 1) { continue; } if (simUhr < (A.pr || 0) && A.pr - simUhr < 60) continue;
      const x = autoSuche(A); A.pr = simUhr + 5; A.warum = x.warum || ''; A.ziel = x.ziel ? x.ziel.key : '';
      if (x.key && !kaufen(x.key)) { A.uhr = 0; A.pr = 0; A.n++; A.zuletzt = x.key; A.ziel = ''; for (const w in x.ziel.w) if (s.spar[w]) s.spar[w] = Math.max(0, s.spar[w] - (x.key === x.ziel.key ? x.ziel.w[w] : 0)); if (engM) { engM.L = engM.L.filter(k => k[0] !== x.key); engM.neu = true; } autoLog[x.key] = (autoLog[x.key] || 0) + 1; A.ep += V.epFaktor; while (A.ep >= autoEp(A.lvl)) { A.ep -= autoEp(A.lvl); A.lvl++; } bedUhr = 0; }
    }
    // Material für das nächste Ziel soll die Fabrik nicht vorher verkaufen
    if ((bedUhr -= dt) <= 0) { bedUhr = 30; autoBed = {}; engBed = {}; const gr = {}, da = new Set(); for (const A of s.auto) { const x = autoSuche(A).ziel; A.ziel = x ? x.key : ''; if (x && !s.pins.includes(x.key) && !da.has(x.key) && da.add(x.key)) for (const w in x.w) { autoBed[w] = (autoBed[w] || 0) + x.w[w]; if (A.aufgabe === 'eng' || (A.nur && kannNur(A.aufgabe))) { engBed[w] = (engBed[w] || 0) + x.w[w]; gr[w] = Math.max(gr[w] || 0, x.w[w]); } } }
      for (const w in engBed) engBed[w] = Math.min(engBed[w], Math.max(gr[w], kap() / 2));
      for (const w in s.spar) if (!engBed[w]) delete s.spar[w]; else s.spar[w] = Math.min(s.spar[w], engBed[w]); }
  }

  /* ---------- Engpass: was fährt eine Bahn wirklich, und was bremst sie ---------- */
  function werkGrund(w) {          // warum die Fabrik ein Erz nicht schneller verarbeitet
    const k = Object.keys(REZEPTE).find(k => reFrei(k) && REZEPTE[k].e[w]); if (!k) return ''; const r = s.re[k], g = ortName(k);
    if (!r.aktiv) return `Fertigung von ${WAREN[k].n} ist aus`;
    if (last(k) < 1) return last(k) ? `${g} ist auf ${Math.round(last(k) * 100)} % gedrosselt` : `${g} ist abgeschaltet`;
    if (druck.wert < .995) return 'zu wenig Dampf für die Fabriken';
    if (r.fehlt && r.fehlt !== w) return `${WAREN[k].n} wartet auf ${WAREN[r.fehlt].n}`;
    return g + ' ausbauen';
  }
  function engpass(k) {
    const L = s.li[k], n = L.letzteL || [], ist = n.length ? n.reduce((a, b) => a + b, 0) / n.length * L.zuege / fahrplan(k).T : null, G = L.grund || {}; let text = '', warn = true;
    if (G.art === 'platz') { if (k === 'kohle' || k === 'wasser') { text = 'Der Vorrat am Kesselhaus ist voll, mehr wird gerade nicht gebraucht.'; warn = false; } else text = `Erzplatz voll (${G.w.map(w => WAREN[w].n).join(', ')}): ${[...new Set(G.w.map(werkGrund))].filter(Boolean).join(', ')}.`; }
    else if (G.art === 'wenig') { text = k === 'handel' ? 'Es liegt nicht genug Ware auf der Rampe.' : 'Es liegt nicht genug in den Bunkern, um den Zug zu füllen.'; warn = false; }
    return { ist, text, warn, art: G.art };
  }
  function bunkerGrund(x) {
    const k = liVon(x), G = s.li[k].grund || {}, w = STOLLEN[x].w;
    if (G.art === 'platz' && G.w.includes(w)) return k === 'kohle' || k === 'wasser' ? 'Bunker voll: Das Kesselhaus braucht gerade nicht mehr.' : `Bunker voll: Der Erzplatz an der Fabrik ist voll, ${werkGrund(w)}.`;
    if (G.art === 'voll') return `Bunker voll: Die ${LINIEN[k].n} schafft nicht mehr.`;
    return 'Bunker voll, bis der nächste Zug kommt. Ein größerer Bunker hilft.';
  }

  /* ---------- Messung: was wurde in der letzten Minute wirklich gefertigt ---------- */
  const mess = { b: [], jetzt: {}, zeit: 0, knapp: {} };
  function fertigung(k) {
    let n = mess.jetzt[k] || 0, t = mess.zeit; for (const [z, o] of mess.b) { n += o[k] || 0; t += z; }
    const soll = fabrikTempo(k) / rezZeit(k) * 60, ist = t > 0 ? Math.min(soll, n / t * 60) : 0, r = s.re[k]; let reicht = Infinity;
    for (const w in REZEPTE[k].e) reicht = Math.min(reicht, (Math.max(0, menge(w) - halten(w)) + (r.bank[w] || 0)) / REZEPTE[k].e[w]);
    const kn = mess.knapp[k]; let knapp = ''; if (laeuft(k) && ist < soll * last(k) * .95) knapp = r.fehlt ? WAREN[r.fehlt].n : druck.wert < .995 ? 'Dampf' : kn && simUhr - kn[1] < 60 ? WAREN[kn[0]].n : '';
    return { ist, soll, reicht: Math.floor(reicht + 1e-6), knapp, last: Math.round(last(k) * 100), sperre: r.fehlt && halten(r.fehlt) > 0 };
  }

  /* ---------- Ketten: was fließt im Dauerbetrieb, und wo hakt es (alles je Minute) ----------
     M = gedachte Verbesserungen, z. B. { 'li.erz': 1.25 } */
  // Verteilt S auf die Wünsche, keiner bekommt mehr als er will. rest = was übrig bleibt
  function verteilen(S, W) { const q = W.map((w, i) => [w, i]).sort((a, b) => a[0] - b[0]), o = []; let v = q.length; for (const [w, i] of q) { const n = Math.min(w, S / v--); o[i] = n; S -= n; } return [o, Math.max(0, S)]; }
  const RK = Object.keys(REZEPTE);
  function fluss(M = {}) {
    const m = k => M[k] || 1, F = {}, B = {}, A = {}, eng = {}, roh = {};
    for (const x in STOLLEN) if (stFrei(x)) { const li = liVon(x), T = liFrei(li) ? fahrplan(li).T : 1e9, a = foerder(x) * 60, b = bunkerKap(x) * s.li[li].zuege / T * 60; eng[x] = b < a; F[STOLLEN[x].w] = Math.min(a, b) * m('st.' + x); (roh[li] = roh[li] || []).push(STOLLEN[x].w); }
    for (const k in LINIEN) if (liFrei(k)) B[k] = bahnLeistung(k) * 60 * m('li.' + k);
    const ab = {}; for (const k of ['kohle', 'wasser']) ab[k] = liFrei(k) ? Math.min(F[k] || 0, B[k]) : 0;
    const kd = kesselDampf() * m('kessel'), da = V.handDampf + (liFrei('kohle') ? Math.min(kd + (liFrei('wasser') ? Math.min(kd, ab.wasser / .72) : 0), ab.kohle / .54) : 0);
    const an = RK.filter(k => reFrei(k) && s.re[k].aktiv && (M['last.' + k] || last(k) > 0)), voll = {}, wer = {}; let C = {}, P = {}, G = {}, pf = 1, bed = 0;
    const lk = k => M['last.' + k] ? 1 : last(k), mt = k => m(OEFEN[k] ? 'of.' + k : 'ge.' + REZEPTE[k].g);
    for (const k of an) { voll[k] = fabrikTempo(k) / rezZeit(k) * 60 * lk(k) * mt(k); for (const w in REZEPTE[k].e) (wer[w] = wer[w] || []).push(k); }
    const will = (k, w) => { let x = C[k]; for (const v in G[k]) if (v !== w) x = Math.min(x, G[k][v]); return x * REZEPTE[k].e[w]; };   // so viel von w kann k mit seinen anderen Zutaten brauchen
    for (let o = 0; o < 12; o++) {
      C = {}; P = {}; G = {}; for (const k of an) { P[k] = C[k] = voll[k] * pf; G[k] = {}; }
      for (let i = 0; i < 16; i++) {
        for (const li in roh) if (B[li] && li !== 'kohle' && li !== 'wasser') { const W = roh[li], [n] = verteilen(B[li], W.map(w => Math.min(F[w], (wer[w] || []).reduce((a, k) => a + will(k, w), 0)))); W.forEach((w, j) => { A[w] = n[j]; }); }
        for (const w in wer) { const S = WAREN[w].roh ? A[w] || 0 : P[w] || 0, q = wer[w], wunsch = q.map(k => will(k, w)), [n, rest] = verteilen(S, wunsch); q.forEach((k, j) => { G[k][w] = (n[j] + rest) / REZEPTE[k].e[w]; }); }
        for (const k of an) { P[k] = C[k]; for (const w in G[k]) P[k] = Math.min(P[k], G[k][w]); }
      }
      bed = 0; for (const k of an) bed += dampfBedarf(k) * lk(k) * Math.pow(mt(k), .75) * Math.min(1, C[k] ? P[k] / C[k] : 0);
      const z = Math.max(V.minDruck / 100, bed > 0 ? Math.min(1, da / bed) : 1); if (Math.abs(z - pf) < .002) break; pf = (pf + z) / 2;
    }
    // Wert: was nicht weiterverarbeitet wird, geht in den Verkauf, das Wertvollste zuerst mit der Handelsbahn
    let wert = 0, frei = B.handel || 0; for (const w of WERT) if (P[w]) { const u = Math.max(0, P[w] - (wer[w] || []).reduce((a, k) => a + P[k] * REZEPTE[k].e[w], 0)), h = faehrtMit(w) ? Math.min(u, frei) : 0; frei -= h; wert += (u + h * V.handelPlus / 100) * preis(w); }
    return { F, B, A, C, P, G, eng, pf, da, bed, wert, an, roh };
  }
  // Kurz ausprobieren, was eine Stufe mehr bringt
  function mitStufe(key, f) { const [a, b, c] = key.split('.'), o = a === 'st' ? s.st[b] : a === 'li' ? s.li[b] : null, k = c === 'zug' ? 'zuege' : c; o[k]++; const n = f(); o[k]--; return n; }
  function besterAusbau(id, R) {
    const [a, b] = id.split('.'); if (a !== 'st' && a !== 'li') return id; if (a === 'st' && R.eng[b]) return id + '.bunker';
    const f = a === 'st' ? () => foerder(b) : () => bahnLeistung(b), v = f(); let best = null, bw = 0;
    for (const x of a === 'st' ? ['leute', 'bohrer'] : ['lok', 'wag', 'gr', 'lade', 'zug']) { const k = id + '.' + x, u = ausbau(k); if (u.fertig || (u.dmax !== undefined && u.l >= u.dmax)) continue; let kr = u.kr; for (const w in u.w) kr += u.w[w] * preis(w); const g = (mitStufe(k, f) - v) / kr; if (g > bw) { bw = g; best = k; } }
    return best || id + (a === 'st' ? '.bohrer' : '.lok');
  }
  const stName = id => { const [a, b] = id.split('.'); return a === 'st' ? STOLLEN[b].n : a === 'li' ? LINIEN[b].n : a === 'of' ? OEFEN[b].n : a === 'ge' ? GEBAEUDE[b].n : a === 'last' ? ortName(b) + (OEFEN[b] ? '' : ': ' + WAREN[b].n) : 'Kesselhaus'; };
  const stGrund = (id, R) => { const [a, b] = id.split('.'); return a === 'st' ? (R.eng[b] ? 'Der Bunker ist voll, bevor der nächste Zug kommt' : 'Fördert zu wenig') : a === 'li' ? (b === 'handel' ? 'Nimmt nicht die ganze Ware mit' : 'Die Bahn schafft nicht mehr') : a === 'of' ? 'Der Ofen ist zu langsam' : a === 'ge' ? 'Das Werk ist zu langsam' : a === 'last' ? `Der Regler steht auf ${Math.round(last(b) * 100)} %` : `Zu wenig Dampf, die Fabriken laufen mit ${Math.round(R.pf * 100)} %`; };
  // Woran liegt es, dass eine Ware nicht mehr wird? Folgt immer der knappsten Zutat
  function wurzel(k, R) {
    for (let i = 0; i < 9; i++) {
      if (!R.C[k]) return reFrei(k) ? 'last.' + k : ''; let v = 1, w = ''; for (const x in R.G[k]) { const q = R.G[k][x] / R.C[k]; if (q < v - 1e-6) { v = q; w = x; } }
      if (!w || v > .97) return R.pf < .97 ? 'kessel' : last(k) < 1 ? 'last.' + k : OEFEN[k] ? 'of.' + k : 'ge.' + REZEPTE[k].g;
      if (WAREN[w].roh) { const x = Object.keys(STOLLEN).find(x => STOLLEN[x].w === w), li = liVon(x); return R.A[w] >= (R.F[w] || 0) * .97 ? 'st.' + x : 'li.' + li; }
      k = w;
    } return ''; }
  function ketten() {
    const R = fluss(), ids = []; for (const x in STOLLEN) if (stFrei(x)) ids.push('st.' + x); for (const k in LINIEN) if (liFrei(k) && k !== 'stadt') ids.push('li.' + k);
    for (const k in OEFEN) if (R.C[k]) ids.push('of.' + k); for (const g in GEBAEUDE) if (g !== 'schmelz' && geFrei(g)) ids.push('ge.' + g); if (liFrei('kohle')) ids.push('kessel'); for (const k of RK) if (reFrei(k) && s.re[k].aktiv && last(k) < 1) ids.push('last.' + k);
    let H = ids.map(id => ({ id, plus: fluss({ [id]: 1.25 }).wert - R.wert })).filter(x => x.plus > Math.max(.05, R.wert * .01)).sort((a, b) => b.plus - a.plus);
    H = H.filter(x => !(x.id.startsWith('of.') && H.some(y => y.id === 'last.' + x.id.slice(3))));   // erst den Regler hochstellen, das kostet nichts
    if (!H.length) H = [...new Set(R.an.map(k => wurzel(k, R)))].filter(Boolean).slice(0, 3).map(id => ({ id, plus: 0 }));
    H = H.filter(x => !(x.id.startsWith('ge.') && R.an.every(k => REZEPTE[k].g !== x.id.slice(3) || last(k) < 1)));   // alle Waren gedrosselt: der Regler ist schuld, nicht das Werk
    R.alle = H.map(x => ({ ...x, n: stName(x.id), grund: stGrund(x.id, R), key: besterAusbau(x.id, R) })); R.haken = R.alle.slice(0, 3); return R;
  }

  /* ---------- Erfahrung ---------- */
  function ep(o, n, name) {
    o.ep += n * V.epFaktor; let b;
    while (o.ep >= (b = epBedarf(o.lvl))) { o.ep -= b; o.lvl++; melden('stufe', name + ': Erfahrung ' + o.lvl); }
  }
  function detailsPruefen() {
    const p = fortschritt();
    while (s.details < DETAILS.length && p >= detailSchwelle(s.details)) { const n = DETAILS[s.details++][0]; chronik('Neu im Tal: ' + n); melden('detail', 'Neu im Tal: ' + n); }
  }
  function chronik(t) { s.chronik.unshift([Date.now(), t]); s.chronik.length = Math.min(s.chronik.length, 60); }

  /* ---------- Ein Zeitschritt (dt in Sekunden, höchstens 5) ---------- */
  const merkeLadung = (L, n) => { L.letzteL = [...(L.letzteL || []), Math.round(n)].slice(-4); };
  let detailUhr = 0;
  function tick(dt) {
    const K = kap(), pn = {}; if (s.pins.length || Object.keys(s.spar).length) for (const w in WAREN) pn[w] = halten(w);
    for (const k in STOLLEN) if (stFrei(k)) { const a = s.st[k], n = Math.max(0, Math.min(foerder(k) * dt, bunkerKap(k) - a.vorrat)); a.vorrat += n; a.steht = n < 1e-9; s.stat.erz += n; ep(a, n * 2, STOLLEN[k].n); }
    // Bahnen
    for (const k in LINIEN) if (liFrei(k)) {
      const L = s.li[k], f = fahrplan(k), d = Math.min(.999, dt / f.T), ph0 = L.phase; L.phase = (ph0 + d) % 1;
      for (let i = 0; i < L.zuege; i++) {
        const p = (ph0 + i / L.zuege) % 1, trifft = x => (x > p && x <= p + d) || (x + 1 > p && x + 1 <= p + d);
        const ord = (k === 'handel' ? [['l', f.a], ['e', f.c], ['h', 1]] : [['l', f.a], ['e', f.c]]).filter(x => trifft(x[1])).sort((x, y) => ((x[1] - p + 1) % 1) - ((y[1] - p + 1) % 1));
        for (const [art] of ord) {
          const Z = L.ladung[i];
          if (k === 'stadt') { if (art === 'l') Z.leute = zugKap(k); else { ep(L, (Z.leute || 0) * .25, LINIEN[k].n); delete Z.leute; L.fahrten++; s.stat.fahrten++; } continue; }
          if (k === 'handel') {
            L.geld = L.geld || [];
            if (art === 'l') { let platz = zugKap(k); for (const w in Z) platz -= Z[w];
              for (const w of WERT) { const n = Math.min(platz, Math.floor(s.rampe[w] || 0)); if (n > 0) { s.rampe[w] -= n; platz -= n; Z[w] = (Z[w] || 0) + n; } } L.grund = { art: platz < 1 ? 'voll' : 'wenig' }; }
            else if (art === 'e') { let g = 0, n = 0; for (const w in Z) { g += Z[w] * preis(w) * (1 + V.handelPlus / 100); n += Z[w]; delete Z[w]; } L.geld[i] = (L.geld[i] || 0) + g; merkeLadung(L, n); ep(L, n, LINIEN[k].n); }
            else { const g = L.geld[i] || 0; L.geld[i] = 0; L.fahrten++; s.stat.fahrten++; if (g) { gutschrift(g); L.letzte = g; } }
            continue;
          }
          if (art === 'l') {
            let platz = zugKap(k); for (const w in Z) platz -= Z[w];
            // Zuerst das Erz laden, das in der Fabrik am knappsten ist
            const q = Object.keys(STOLLEN).filter(x => stFrei(x) && liVon(x) === k && s.st[x].vorrat >= 1).sort((x, y) => menge(STOLLEN[x].w) / kapVon(STOLLEN[x].w) - menge(STOLLEN[y].w) / kapVon(STOLLEN[y].w));
            const teil = q.length ? platz / q.length : 0;
            for (let r = 0; r < 2; r++) for (const x of q) { const n = Math.floor(Math.min(r ? platz : teil, platz, s.st[x].vorrat, Math.max(0, kapVon(STOLLEN[x].w) - menge(STOLLEN[x].w) - (Z[STOLLEN[x].w] || 0)))); if (n > 0) { s.st[x].vorrat -= n; platz -= n; Z[STOLLEN[x].w] = (Z[STOLLEN[x].w] || 0) + n; } }
            const zu = q.filter(x => s.st[x].vorrat >= 1 && kapVon(STOLLEN[x].w) - menge(STOLLEN[x].w) - (Z[STOLLEN[x].w] || 0) < 1).map(x => STOLLEN[x].w);
            L.grund = platz < Math.max(1, zugKap(k) * .03) ? { art: 'voll' } : zu.length ? { art: 'platz', w: zu } : { art: 'wenig' };
          } else {
            let ges = 0;
            for (const w in Z) { const n = Math.min(Z[w], Math.max(0, kapVon(w) - menge(w))); s.lager[w] = menge(w) + n; Z[w] -= n; ges += n; if (Z[w] > 0) { const x = Object.keys(STOLLEN).find(x => STOLLEN[x].w === w); s.st[x].vorrat += Z[w]; } delete Z[w]; }
            merkeLadung(L, ges); L.fahrten++; s.stat.fahrten++; ep(L, ges, LINIEN[k].n);
          }
        }
      }
    }
    // Dampf
    let bed = 0; for (const k in REZEPTE) if (s.re[k].an) bed += dampfBedarf(k) * last(k);
    let dampf = V.handDampf; druck.kohleFehlt = druck.wasserFehlt = false;
    if (liFrei('kohle')) {
      const soll = Math.max(0, bed - dampf), kd = kesselDampf(), w = liFrei('wasser');
      let aus = Math.min(soll, kd * (w ? 2 : 1));
      if (w && aus > kd) { const nutz = Math.min(aus - kd, menge('wasser') / (.012 * dt)); if (nutz < aus - kd - 1e-6) druck.wasserFehlt = true; aus = kd + nutz; s.lager.wasser = menge('wasser') - nutz * .012 * dt; }
      const geht = Math.min(aus, menge('kohle') / (.009 * dt)); if (geht < aus - 1e-6) druck.kohleFehlt = true;
      s.lager.kohle = menge('kohle') - geht * .009 * dt; dampf += geht; druck.max = V.handDampf + kd * (w ? 2 : 1);
    } else druck.max = dampf;
    druck.dampf = dampf; druck.bedarf = bed; druck.wert = bed > 0 ? Math.min(1, dampf / bed) : 1;
    const pf = Math.max(V.minDruck / 100, druck.wert);
    // Fabriken
    // Material gerecht auf die Werkbänke verteilen, damit keine Fertigung einer anderen alles wegnimmt
    const wunsch = {};
    for (const k in REZEPTE) if (laeuft(k)) for (const w in REZEPTE[k].e) {
      const e = REZEPTE[k].e[w], soll = e * Math.max(2, Math.ceil(dt * fabrikTempo(k) / rezZeit(k)) + 1), f = soll - (s.re[k].bank[w] || 0);
      if (f > 0) (wunsch[w] = wunsch[w] || []).push([k, f]);
    }
    for (const w in wunsch) {
      let da = menge(w) - Math.min(pn[w] || 0, K * .9); if (da <= 0) continue;
      const q = wunsch[w].sort((a, b) => a[1] - b[1]); let v = q.length;
      for (const [k, f] of q) { const n = Math.min(f, da / v--); da -= n; s.re[k].bank[w] = (s.re[k].bank[w] || 0) + n; s.lager[w] -= n; }
    }
    for (const k in REZEPTE) if (reFrei(k)) {
      const r = s.re[k], d = REZEPTE[k]; let n = Infinity; r.fehlt = null; r.an = false;
      if (!laeuft(k)) { r.tag = 1; for (const w in r.bank) { s.lager[w] = menge(w) + r.bank[w]; } r.bank = {}; continue; }
      for (const w in d.e) { const m = Math.floor((r.bank[w] || 0) / d.e[w] + 1e-6); if (m < n) { n = m; if (m < 1) r.fehlt = w; } }
      r.an = n >= 1; r.tag = (r.tag ?? 1) + ((r.an ? 1 : 0) - (r.tag ?? 1)) * (1 - Math.exp(-dt / 20)); if (!r.an) { mess.knapp[k] = [r.fehlt, simUhr]; continue; } const p0 = r.p;
      r.p += dt * pf * last(k) * fabrikTempo(k) / rezZeit(k);
      const m = Math.min(Math.floor(r.p), n, Math.max(0, Math.floor(K - menge(k))));
      if (m > 0) { for (const w in d.e) r.bank[w] = Math.max(0, r.bank[w] - m * d.e[w]); s.lager[k] = menge(k) + m; if (engBed[k]) s.spar[k] = Math.min(engBed[k], (s.spar[k] || 0) + m * V.autoSpar / 100); r.p = Math.min(r.p - m, 1); r.n += m; s.stat.gebaut += m; ep(r, m * d.t, WAREN[k].n + '-Fertigung'); }
      else r.p = Math.min(r.p, 1);
      mess.jetzt[k] = (mess.jetzt[k] || 0) + Math.max(0, m + r.p - p0);
    }
    mess.zeit += dt; if (mess.zeit >= 5) { mess.b.push([mess.zeit, mess.jetzt]); if (mess.b.length > 11) mess.b.shift(); mess.jetzt = {}; mess.zeit = 0; }
    automaten(dt);
    // Verkauf ab Werk: alles über der Rücklage
    for (const w of WERT) if (menge(w) > 0) { const u = Math.floor(menge(w) - ruecklage(w, Math.max(0, (pn[w] || 0) - (s.spar[w] || 0)))); if (u > 0) { if (faehrtMit(w)) aufRampe(w, u); else verkaufen(w, u); } }
    // Forschung
    for (const x of s.laufend) x.rest -= dt;
    forschungFertig();
    einZeit += dt; if (einZeit >= 5) { einnahmen.push(einPuffer / einZeit); if (einnahmen.length > 24) einnahmen.shift(); einPuffer = einZeit = 0; }
    if ((detailUhr += dt) > 3) { detailUhr = 0; detailsPruefen(); }
  }
  function forschungFertig() {
    for (const x of s.laufend.filter(x => x.rest <= 0)) {
      s.laufend.splice(s.laufend.indexOf(x), 1); s.fo[x.id] = rang(x.id) + 1; s.stat.forschungen++;
      const d = FORSCHUNG[x.id], t = 'Erforscht: ' + d.n + (d.r !== undefined ? ' ' + s.fo[x.id] : ''); chronik(t); melden('forschung', t, x.id);
    }
  }
  const proMinute = () => einnahmen.length ? einnahmen.reduce((a, b) => a + b, 0) / einnahmen.length * 60 : 0;

  /* ---------- Offline ---------- */
  function nachholen(sek) {
    if (sek < 5) return null;
    const vor = { kr: s.stat.kr, fahrten: s.stat.fahrten, gebaut: s.stat.gebaut, n: Object.fromEntries(Object.keys(REZEPTE).map(k => [k, s.re[k].n])) }, ereig = [], alt = melden;
    melden = (a, t) => ereig.push([a, t]); offen = false; autoLog = {};
    const wirk = Math.min(sek, V.offlineStd * 3600), eff = wirk * V.offlineProzent / 100;
    // Forschung läuft in echter Zeit, die Produktion mit dem eingestellten Ertrag
    const teil = V.offlineProzent / 100; let rest = wirk;
    while (rest > 0) { const d = Math.min(5, rest); rest -= d; if (teil > 0) { for (const x of s.laufend) x.rest -= d * (1 - teil); tick(d * teil); } else { for (const x of s.laufend) x.rest -= d; } }
    for (const x of s.laufend) x.rest -= sek - wirk; forschungFertig();
    detailsPruefen(); melden = alt; offen = true;
    return { sek, wirk, eff, kr: s.stat.kr - vor.kr, fahrten: s.stat.fahrten - vor.fahrten, gebaut: Object.keys(REZEPTE).map(k => [k, s.re[k].n - vor.n[k]]).filter(x => x[1] > 0), ereig, auto: Object.entries(autoLog).sort((a, b) => b[1] - a[1]) };
  }

  /* ---------- Laden und Sichern ---------- */
  function laden(o) { const n = neu(); if (o && o.v) {
      for (const k in n) if (o[k] !== undefined) n[k] = (typeof n[k] === 'object' && !Array.isArray(n[k]) && ['st', 'li', 're'].includes(k)) ? Object.fromEntries(Object.keys(n[k]).map(x => [x, { ...n[k][x], ...(o[k][x] || {}) }])) : (['ge', 'stat'].includes(k) ? { ...n[k], ...o[k] } : o[k]);
      // bis 1.2.5: ein Ausbau und ein Regler für die ganze Fabrik
      if (!o.of) for (const k in n.of) n.of[k] = n.ge.schmelz || 0; else n.of = { ...neu().of, ...o.of };
      { const l = o.last || {}; n.last = Object.fromEntries(Object.keys(REZEPTE).map(k => [k, (o.of ? l[k] : l[REZEPTE[k].g]) ?? 100])); }
      for (const A of n.auto || []) if (A.nur === undefined) A.nur = true;
      n.pins = [...new Set(n.pins.map(p => p === 'ge.schmelz' ? 'of.eisenbarren' : p))];
      n.stadt = { ...neu().stadt, ...n.stadt };
      n.pins = n.pins.filter(p => { const [a, b] = p.split('.'); return a !== 'fo' || FORSCHUNG[b]; }); n.details = Math.min(n.details, DETAILS.length); n.laufend = n.laufend.filter(x => FORSCHUNG[x.id]);
      for (const k in n.li) while (n.li[k].ladung.length < n.li[k].zuege) n.li[k].ladung.push({}); }
    s = n; return s; }

  function zahl(n) {
    if (!isFinite(n)) return '–'; const a = Math.abs(n);
    if (a < 1000) return (a < 10 && a % 1 ? n.toFixed(1) : Math.floor(n).toString()).replace('.', ',');
    if (a < 1e5) return Math.floor(n).toLocaleString('de-DE');
    const e = [[1e6, 'Mio.'], [1e9, 'Mrd.'], [1e12, 'Bio.'], [1e15, 'Brd.'], [1e18, 'Trio.']]; let x = e[0]; for (const y of e) if (a >= y[0]) x = y;
    if (a < 1e6) return Math.floor(n / 1000).toLocaleString('de-DE') + ' Tsd.';
    if (a >= 1e21) return n.toExponential(2).replace('.', ',');
    return (n / x[0]).toFixed(n / x[0] < 100 ? 2 : 0).replace('.', ',') + ' ' + x[1];
  }
  function zeit(x) { x = Math.max(0, Math.ceil(x)); const d = Math.floor(x / 86400), h = Math.floor(x % 86400 / 3600), m = Math.floor(x % 3600 / 60), c = x % 60;
    return d ? d + ' T ' + h + ' Std' : h ? h + ' Std ' + m + ' Min' : m ? m + ' Min' + (m < 10 && c ? ' ' + c + ' s' : '') : c + ' s'; }

  return { get s() { return s; }, get echt() { return echt || s; }, get demo() { return !!echt; }, vorschau, liVon, stadtBonus, dampfVoll, dampfVon, dampfRe, ortName, fluss, ketten, wurzel, besterAusbau, stName, stGrund, dampfSumme, dampfDa, anDampf, engpass, bunkerGrund, kapVon, aufgaben, kannNur, autoTakt, autoEp, fertigung, faehrtMit, rampeKap, rampeVoll, get V() { return V; }, druck, neu, laden, tick, nachholen, ausbau, grund, kaufen, pin, vorgemerkt, halten, ruecklage, verkaufen, foerder, bunkerKap, zugKap, tempo, ladezeit, fahrplan, bahnLeistung, fabrikTempo, dampfBedarf, kesselDampf, plaetze, fortschritt, rang, stFrei, liFrei, geFrei, reFrei, wareFrei, menge, kap, preis, rezZeit, foDauer, epBedarf, proMinute, zahl, zeit, maxWag,
    set melden(f) { melden = f; }, set laenge(l) { LAENGE = l; },
    werte(v) { V = { ...STANDARD, ...(v.werte || {}) }; vPreis = v.preis || {}; vZeit = v.zeit || {}; vFo = v.fo || {}; } };
})();
if (typeof module !== 'undefined') module.exports = Spiel;
