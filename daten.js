'use strict';
/* Kupferkamm – Grunddaten */
const VERSION = '1.2.8';

/* ===================== HIER ANPASSEN =====================
   Nur Startwerte. Im Spiel änderst du alles unter
   Mehr > Verwaltung, ohne diese Datei anzufassen.          */
const STANDARD = {
  preisFaktor: 1,        // Verkaufspreise
  kostenFaktor: 1,       // Kosten für Ausbauten und Forschung
  foerderFaktor: 1,      // Tempo der Bergleute und Pumpen
  fabrikFaktor: 1,       // Tempo der Fabriken
  bahnFaktor: 1,         // Fahrtempo der Bahnen
  epFaktor: 1,           // Erfahrung
  forschungFaktor: 1,    // Dauer der Forschung (2 = doppelt so lang)
  minDruck: 35,          // Tempo ohne Dampf in Prozent
  handDampf: 14,         // Dampf ohne Kohle
  haldeZuege: 2,         // Erzhalde an der Fabrik: Platz für so viele volle Züge
  lagerBasis: 60,        // Lagerplatz je Ware am Anfang
  offlineStd: 24,        // so viele Stunden wird offline produziert
  offlineProzent: 100,   // Ertrag offline
  handelPlus: 25,        // Aufschlag der Handelsbahn in Prozent
  autoStart: 10,         // Automaten: Minuten je Einkauf auf Stufe 1
  autoEnde: 1,           // Automaten: Minuten je Einkauf ab Stufe 50
  autoOffen: 50,         // Automaten: um so viel Prozent langsamer, wenn das Spiel offen ist
  autoSpar: 40,          // Automaten: höchstens so viel Prozent der Fertigung legen sie für ihr Ziel beiseite
  autoMax: 6,            // so viele Automaten höchstens
  stadtMin: 5,           // Stadtbahn: Bonus am Anfang in Prozent
  stadtMax: 25,          // Stadtbahn: Bonus voll ausgebaut in Prozent
  maxLeute: 100,         // so viele Leute laufen höchstens im Tal
  tagAb: 7,              // Uhrzeit, ab der es hell ist
  nachtAb: 19            // Uhrzeit, ab der es dunkel ist
};
/* ========================================================= */

const STANDARD_INFO = [
  ['Wirtschaft', [['preisFaktor','Verkaufspreise ×'],['kostenFaktor','Kosten ×'],['handelPlus','Aufschlag Handelsbahn (%)'],['lagerBasis','Lagerplatz am Anfang'],['haldeZuege','Erzhalde (volle Züge)'],['epFaktor','Erfahrung ×']]],
  ['Tempo', [['foerderFaktor','Förderung ×'],['fabrikFaktor','Fabriken ×'],['bahnFaktor','Bahnen ×'],['forschungFaktor','Forschungsdauer ×']]],
  ['Dampf', [['minDruck','Mindesttempo ohne Dampf (%)'],['handDampf','Dampf ohne Kohle']]],
  ['Automaten', [['autoStart','Minuten je Einkauf, Erfahrung 1'],['autoEnde','Minuten je Einkauf, Erfahrung 50'],['autoOffen','Langsamer bei offenem Spiel (%)'],['autoSpar','Fürs Ziel beiseitelegen, höchstens (% der Fertigung)'],['autoMax','Automaten höchstens']]],
  ['Stadt und Tal', [['stadtMin','Stadtbahn-Bonus am Anfang (%)'],['stadtMax','Stadtbahn-Bonus höchstens (%)'],['maxLeute','Leute im Tal höchstens']]],
  ['Offline', [['offlineStd','Höchstens (Stunden)'],['offlineProzent','Ertrag (%)']]],
  ['Tag und Nacht', [['tagAb','Hell ab (Uhr)'],['nachtAb','Dunkel ab (Uhr)']]]
];

const WAREN = {
  eisenerz:{n:'Eisenerz',f:'#a8644a',roh:1}, kupfererz:{n:'Kupfererz',f:'#3f9c84',roh:1},
  zinkerz:{n:'Zinkerz',f:'#8d9bb0',roh:1}, quarz:{n:'Quarz',f:'#d9d3e6',roh:1}, silbererz:{n:'Silbererz',f:'#c3ced6',roh:1},
  kohle:{n:'Kohle',f:'#4a4648',roh:1}, wasser:{n:'Wasser',f:'#5aa7c4',roh:1},
  eisenbarren:{n:'Eisenbarren',f:'#9aa0a3',preis:4}, kupferbarren:{n:'Kupferbarren',f:'#d0703c',preis:7},
  messing:{n:'Messingbarren',f:'#d8ac4a',preis:24}, zahnrad:{n:'Zahnrad',f:'#b9b2a3',preis:15},
  rohr:{n:'Kupferrohr',f:'#c9693a',preis:23}, glas:{n:'Glas',f:'#a9d3cf',preis:18},
  kolben:{n:'Dampfkolben',f:'#a5a9ad',preis:64}, ventil:{n:'Ventil',f:'#dfb24d',preis:88},
  manometer:{n:'Manometer',f:'#f0e4c4',preis:180}, uhr:{n:'Taschenuhr',f:'#e6bd58',preis:430},
  silber:{n:'Silberbarren',f:'#d3dce2',preis:75}, silberuhr:{n:'Silberuhr',f:'#d3dce2',preis:1050},
  pumpe:{n:'Pumpe',f:'#bf7442',preis:400}, dampfmaschine:{n:'Dampfmaschine',f:'#d08a45',preis:2400}
};

/* Stollen, Kohlegrube und Pumpwerk. rate = Einheiten je Person und Sekunde */
const STOLLEN = {
  eisen:{n:'Eisenstollen',w:'eisenerz',li:'erz',rate:.30,k:14,leute:'Bergmann'},
  kupfer:{n:'Kupferstollen',w:'kupfererz',li:'erz',rate:.26,k:110,fo:'b_kupfer',leute:'Bergmann'},
  zink:{n:'Zinkstollen',w:'zinkerz',li:'erz',rate:.22,k:1300,fo:'b_zink',leute:'Bergmann'},
  quarz:{n:'Quarzkammer',w:'quarz',li:'erz',rate:.22,k:7000,fo:'b_quarz',leute:'Bergmann'},
  silber:{n:'Silberader',w:'silbererz',li:'gipfel',rate:.18,k:60000,fo:'b_silber',leute:'Bergmann'},
  kohle:{n:'Kohlegrube',w:'kohle',li:'kohle',rate:.30,k:500,fo:'s_kohle',leute:'Bergmann'},
  wasser:{n:'Pumpwerk am See',w:'wasser',li:'wasser',rate:.40,k:5000,fo:'s_wasser',leute:'Pumpenwart'}
};
const LINIEN = {
  erz:{n:'Erzbahn',k:40,v:4,von:'Stollen',nach:'Fabrik',f:'#b4552f'},
  kohle:{n:'Kohlebahn',k:600,v:4.6,fo:'s_kohle',von:'Kohlegrube',nach:'Kesselhaus',f:'#4d5a55'},
  wasser:{n:'Wasserbahn',k:6000,v:4.6,fo:'s_wasser',von:'Bergsee',nach:'Kesselhaus',f:'#2f6f80'},
  handel:{n:'Handelsbahn',k:1800,v:5,fo:'s_handel',von:'Lager',nach:'Ferne Märkte',f:'#3c4f78'},
  gipfel:{n:'Gipfelbahn',k:14000,v:3.6,fo:'s_gipfel',von:'Obere Stollen',nach:'Fabrik',f:'#3f7a5e'},
  stadt:{n:'Stadtbahn',k:4000,v:4.4,fo:'s_stadtbahn',von:'Arbeiterstadt',nach:'Fabriktor',f:'#8a3f4a'}
};
const GEBAEUDE = {
  schmelz:{n:'Schmelzhütte',k:25,mat:'eisenbarren',kurz:'Barren'},
  zahnrad:{n:'Zahnradwerk',k:220,fo:'f_zahnrad',mat:'zahnrad',kurz:'Zahnräder'},
  rohr:{n:'Rohrzieherei',k:500,fo:'f_rohr',mat:'rohr',kurz:'Rohre'},
  halle:{n:'Maschinenhalle',k:2600,fo:'f_halle',mat:'zahnrad',kurz:'Maschinen'},
  fein:{n:'Feinmechanik',k:6000,fo:'f_fein',mat:'messing',kurz:'Ventile, Uhren'},
  glas:{n:'Glashütte',k:9000,fo:'f_glas',mat:'glas',kurz:'Glas'}
};
/* t = Sekunden je Stück, d = Dampfbedarf */
// Öfen der Schmelzhütte: jeder mit eigenem Ausbau und Regler. k = Kosten am Anfang
const OEFEN = {
  eisenbarren:{n:'Eisenofen',k:6.25}, kupferbarren:{n:'Kupferofen',k:6.25}, messing:{n:'Messingofen',k:6.25}, silber:{n:'Silberofen',k:6.25}
};
const REZEPTE = {
  eisenbarren:{g:'schmelz',e:{eisenerz:2},t:6,d:2},
  kupferbarren:{g:'schmelz',e:{kupfererz:2},t:7,d:2,fo:'b_kupfer'},
  messing:{g:'schmelz',e:{kupferbarren:1,zinkerz:2},t:12,d:4,fo:'b_zink'},
  silber:{g:'schmelz',e:{silbererz:2},t:16,d:5,fo:'b_silber'},
  zahnrad:{g:'zahnrad',e:{eisenbarren:2},t:10,d:3,fo:'f_zahnrad'},
  rohr:{g:'rohr',e:{kupferbarren:2},t:12,d:3,fo:'f_rohr'},
  glas:{g:'glas',e:{quarz:3},t:14,d:5,fo:'f_glas'},
  kolben:{g:'halle',e:{eisenbarren:4,rohr:1},t:25,d:5,fo:'f_halle'},
  ventil:{g:'fein',e:{messing:2,rohr:1},t:24,d:4,fo:'f_fein'},
  manometer:{g:'fein',e:{glas:2,messing:2,zahnrad:3},t:40,d:5,fo:'f_mano'},
  uhr:{g:'fein',e:{messing:4,glas:2,zahnrad:8},t:75,d:6,fo:'f_uhr'},
  silberuhr:{g:'fein',e:{uhr:1,silber:3},t:60,d:6,fo:'f_silberuhr'},
  pumpe:{g:'halle',e:{rohr:3,ventil:2,zahnrad:4},t:60,d:9,fo:'f_pumpe'},
  dampfmaschine:{g:'halle',e:{kolben:6,manometer:3,ventil:4,zahnrad:10},t:180,d:14,fo:'f_dampfm'}
};

/* Arbeiterstadt: k = Grundpreis, f = Steigerung, max = Ausbauten, w = Material [Ware, Menge, Steigerung, ab Ausbau] */
const STADT = {
  haus:{n:'Wohnhaus bauen',t:'Häuser',k:2500,f:1.42,max:24,w:[['eisenbarren',20,1.2,0],['glas',10,1.18,10]]},
  strasse:{n:'Straßen ausbauen',t:'Straßen',k:2000,f:1.95,max:12,w:[['kupferbarren',15,1.35,0],['rohr',20,1.3,5]]},
  markt:{n:'Marktplatz ausbauen',t:'Marktplatz',k:4000,f:2.1,max:10,w:[['kupferbarren',25,1.4,0],['messing',20,1.35,4]]},
  rathaus:{n:'Rathaus ausbauen',t:'Rathaus',k:15000,f:2.7,max:8,w:[['zahnrad',40,1.5,0],['messing',50,1.45,3],['uhr',10,1.5,6]]}
};
/* m = Minuten, r = höchster Rang (0 = endlos), v = Voraussetzung */
const FORSCHUNG = {
  b_kupfer:{k:'Berg',n:'Kupferader',t:'Zweiter Stollen mit Kupfererz, dazu Kupferbarren',m:4,kr:120,w:{eisenbarren:10}},
  b_zink:{k:'Berg',n:'Zinkader',t:'Dritter Stollen. Mit Kupfer wird daraus Messing',m:120,kr:42000,w:{zahnrad:40,rohr:30},v:['f_rohr','s_kohle']},
  b_quarz:{k:'Berg',n:'Quarzkammer',t:'Höchster Stollen im Berg, liefert Quarz für Glas',m:360,kr:900000,w:{messing:60,kolben:30},v:['b_zink','f_halle']},
  b_silber:{k:'Berg',n:'Silberader',t:'Fünfter Stollen dicht unter dem Gipfel, dazu Silberbarren',m:600,kr:2800000,w:{glas:80,ventil:60},v:['s_gipfel','f_glas','f_fein']},
  b_spreng:{k:'Berg',n:'Bohrköpfe',t:'+10 % Förderung in allen Stollen',m:30,kr:900,w:{zahnrad:15},r:8,v:['f_zahnrad']},
  b_bunker:{k:'Berg',n:'Größere Erzbunker',t:'+50 % Platz in allen Bunkern',m:40,kr:1800,w:{eisenbarren:40},r:4,v:['f_zahnrad']},

  s_kohle:{k:'Strecken',n:'Kohlebahn',t:'Zweite Bahn in Gegenrichtung. Kohle macht mehr Dampf',m:50,kr:4500,w:{zahnrad:30,rohr:15},v:['f_zahnrad','f_rohr']},
  s_wasser:{k:'Strecken',n:'Wasserbahn',t:'Dritte Bahn über Viadukte. Seewasser verdoppelt den Kesseldampf',m:420,kr:1300000,w:{rohr:80,messing:50,kolben:30},v:['s_kohle','b_zink','f_halle']},
  s_handel:{k:'Strecken',n:'Handelsbahn',t:'Bringt fertige Ware durch den Tunnel zu fernen Märkten. Dort gibt es mehr Geld',m:75,kr:9000,w:{eisenbarren:60,zahnrad:50},v:['s_kohle']},
  s_gipfel:{k:'Strecken',n:'Gipfelbahn',t:'Zahnradbahn zu den oberen Stollen. Nimmt der Erzbahn Zink und Quarz ab',m:420,kr:1200000,w:{messing:120,kolben:60},v:['b_quarz']},
  s_waggon:{k:'Strecken',n:'Längere Züge',t:'+2 Waggons höchstens je Zug',m:25,kr:600,w:{eisenbarren:30},r:4,v:['b_kupfer']},
  s_ausweich:{k:'Strecken',n:'Ausweichgleise',t:'Erlaubt einen zweiten Zug je Bahn',m:150,kr:100000,w:{zahnrad:60},v:['s_kohle']},
  s_block:{k:'Strecken',n:'Blocksignale',t:'Erlaubt einen dritten Zug je Bahn',m:840,kr:16000000,w:{ventil:60,glas:80},v:['s_ausweich','f_glas','f_fein']},
  s_lager:{k:'Strecken',n:'Geölte Achslager',t:'+8 % Fahrtempo',m:60,kr:5900,w:{zahnrad:25},r:5,v:['f_zahnrad']},

  f_zahnrad:{k:'Fabrik',n:'Zahnradwerk',t:'Neue Fabrik: Zahnräder aus Eisenbarren',m:10,kr:500,w:{eisenbarren:25},v:['b_kupfer']},
  f_rohr:{k:'Fabrik',n:'Rohrzieherei',t:'Neue Fabrik: Rohre aus Kupferbarren',m:20,kr:1800,w:{kupferbarren:30,zahnrad:10},v:['f_zahnrad']},
  f_halle:{k:'Fabrik',n:'Maschinenhalle',t:'Neue Fabrik: Dampfkolben',m:200,kr:140000,w:{zahnrad:60,rohr:40},v:['s_kohle']},
  f_fein:{k:'Fabrik',n:'Feinmechanik',t:'Neue Fabrik: Ventile aus Messing',m:300,kr:460000,w:{messing:50,kolben:20},v:['b_zink','f_halle']},
  f_glas:{k:'Fabrik',n:'Glashütte',t:'Neue Fabrik: Glas aus Quarz',m:240,kr:1200000,w:{messing:60,rohr:60},v:['b_quarz']},
  f_mano:{k:'Fabrik',n:'Manometer',t:'Die Feinmechanik baut Manometer',m:600,kr:4600000,w:{ventil:50,glas:50},v:['f_glas','f_fein']},
  f_pumpe:{k:'Fabrik',n:'Dampfpumpen',t:'Die Maschinenhalle baut Pumpen',m:720,kr:8800000,w:{kolben:80,ventil:60},v:['f_fein','s_wasser']},
  f_uhr:{k:'Fabrik',n:'Taschenuhren',t:'Die Feinmechanik baut Taschenuhren',m:960,kr:32000000,w:{manometer:40,messing:150},v:['f_mano']},
  f_silberuhr:{k:'Fabrik',n:'Silberuhren',t:'Taschenuhren mit Silbergehäuse',m:1080,kr:45000000,w:{uhr:60,silber:200},v:['f_uhr','b_silber']},
  f_dampfm:{k:'Fabrik',n:'Dampfmaschinen',t:'Das Meisterstück der Maschinenhalle',m:1440,kr:180000000,w:{pumpe:40,manometer:60,kolben:150},v:['f_mano','f_pumpe']},
  f_riemen:{k:'Fabrik',n:'Treibriemen',t:'+8 % Tempo in allen Fabriken',m:45,kr:3100,w:{zahnrad:20},r:8,v:['f_zahnrad']},
  f_handel:{k:'Fabrik',n:'Handelsverträge',t:'+6 % Verkaufspreise',m:60,kr:4800,w:{eisenbarren:40,kupferbarren:25},r:10,v:['f_zahnrad']},

  d_isol:{k:'Dampf',n:'Isolierte Leitungen',t:'−6 % Dampfbedarf',m:90,kr:23000,w:{rohr:30},r:6,v:['s_kohle']},
  d_druck:{k:'Dampf',n:'Hochdruckkessel',t:'+12 % Kesseldampf',m:120,kr:47000,w:{rohr:40,zahnrad:40},r:8,v:['s_kohle']},

  s_stadt:{k:'Stadt',n:'Arbeiterstadt',t:'Vorne im Tal entsteht Platz für Häuser, Markt und Rathaus',m:60,kr:9000,w:{eisenbarren:80,kupferbarren:40},v:['s_kohle']},
  s_stadtbahn:{k:'Stadt',n:'Stadtbahn',t:'Bringt Arbeiter zum Fabriktor und macht alle Fabriken schneller',m:120,kr:40000,w:{zahnrad:60,rohr:50},v:['s_stadt']},
  w_auto:{k:'Automaten',n:'Automatenwerkstatt',t:'Baut mechanische Helfer, die Ausbauten für dich kaufen',m:180,kr:80000,w:{kolben:30,zahnrad:120},v:['f_halle']},
  a_platz:{k:'Automaten',n:'Weiterer Automat',t:'Platz für einen Automaten mehr',m:240,kr:250000,w:{kolben:60,messing:60},r:5,v:['w_auto','b_zink']},

  l_methode:{k:'Sternwarte',n:'Rechenmaschine',t:'−5 % Forschungsdauer',m:90,kr:13000,w:{zahnrad:40},r:6,v:['f_zahnrad']},
  l_platz2:{k:'Sternwarte',n:'Zweites Zeichenbrett',t:'Zwei Forschungen gleichzeitig',m:300,kr:190000,w:{zahnrad:80,rohr:40},v:['s_kohle']},
  l_platz3:{k:'Sternwarte',n:'Drittes Zeichenbrett',t:'Drei Forschungen gleichzeitig',m:1200,kr:24000000,w:{manometer:30,glas:100},v:['l_platz2','f_mano']},
  l_endlos:{k:'Sternwarte',n:'Feinschliff',t:'+2 % auf Förderung, Fabriken und Preise, ohne Obergrenze',m:480,kr:67000000,w:{uhr:30,ventil:120},r:0,v:['f_uhr']}
};
const FO_KAT = ['Strecken','Berg','Fabrik','Dampf','Stadt','Automaten','Sternwarte'];

/* Kleine Dinge, die im Tal dazukommen. p = Bauart, x/z = Ort, ry = Drehung */
const DETAILS = [
  ['Laterne an der Schmelzhütte','laterne',-3.5,44],['Kistenstapel','kisten',9.5,43.6],['Ein neuer Arbeiter','mann'],
  ['Kiefer am Hang','baum',-20,24],['Laterne am Stollen','laterne',-10,22],['Fässer','faesser',-4.5,36.5],
  ['Telegrafenmast','mast',-22,33],['Ein neuer Arbeiter','mann'],['Wegweiser','schild',-1,46.2],
  ['Kiefern hinter der Fabrik','baum',32,31],['Laterne am Gleis','laterne',12,32.6],['Handkarren','karren',3,46.5],
  ['Pumpbrunnen','brunnen',-13,48.5],['Ein neuer Arbeiter','mann'],['Telegrafenmast','mast',-22,45],
  ['Kohlenhaufen','haufen',-40.5,33],['Laterne am Platz','laterne',1,53.5],['Kieferngruppe','baum',-43,8],
  ['Großes Zahnrad als Denkmal','denkmal',16.5,44.2],['Ein neuer Arbeiter','mann'],['Rohrbrücke','rohrbruecke',10,43.8],
  ['Laterne am Kesselhaus','laterne',-24.5,36],['Kisten am Kontor','kisten',31.5,47],['Wasserturm','wasserturm',33.5,38],
  ['Kieferngruppe','baum',42,30],['Ein neuer Arbeiter','mann'],['Uhrturm','uhrturm',-15.5,54.3],
  ['Laterne am Bergsee','laterne',37,8],['Ruderboot','boot',50,-2],['Telegrafenmast','mast',7,69],
  ['Ein neuer Arbeiter','mann'],['Ladekran','kran',20,33.2],['Laterne an der Straße','laterne',18,60.5],
  ['Kiefern am See','baum',57,14],['Arbeiterhaus','haus',-40,68],['Mechanische Vögel','voegel'],
  ['Ein neuer Arbeiter','mann'],['Laterne am Haus','laterne',-34,71],['Zweites Arbeiterhaus','haus',-28,72],
  ['Rohrbrücke','rohrbruecke',-6,53.8],['Kieferngruppe','baum',50,48],['Ein neuer Arbeiter','mann'],
  ['Drittes Arbeiterhaus','haus',-14,73],['Dampfdroschke','droschke'],['Laterne am Markt','laterne',-6,71],
  ['Marktstand','stand',2,72],['Ein neuer Arbeiter','mann'],['Musikpavillon','pavillon',14,73],
  ['Viertes Arbeiterhaus','haus',28,72],['Zweite Dampfdroschke','droschke'],['Fesselballon','ballon',46,75],
  ['Ein neuer Arbeiter','mann'],['Fünftes Arbeiterhaus','haus',40,70],['Kupferstatue','statue',-50,56]
];
const detailSchwelle = i => Math.round(2 * Math.pow(i + 1, 1.72));
