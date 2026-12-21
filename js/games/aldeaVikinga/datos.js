// Aldea Vikinga — datos de las cartas (reglas de Machi Koro clásico con temática vikinga).
// Colores pensados para daltonismo: se distinguen también por claridad, no solo por tono.
//   azul     = tierra y mar  -> cobra en el turno de cualquiera, del banco
//   amarillo = oficios       -> cobra solo en tu turno, del banco
//   naranja  = tabernas      -> en el turno del rival, el rival te paga
//   negro    = hazañas       -> solo en tu turno, con un 6; máximo una de cada
//   blanco   = personajes    -> se reclutan; quien reúne los 4 gana

export const COLORES = {
  azul:     { fondo: '#1D5FD1', texto: '#ffffff', nombre: 'Tierra y mar', cuando: 'Turno de cualquiera' },
  amarillo: { fondo: '#FFC21A', texto: '#2a1d14', nombre: 'Oficios',      cuando: 'Solo en tu turno' },
  naranja:  { fondo: '#E75102', texto: '#ffffff', nombre: 'Tabernas',     cuando: 'Turno del rival' },
  negro:    { fondo: '#1E1E1E', texto: '#ffffff', nombre: 'Hazañas',      cuando: 'Solo en tu turno' },
  blanco:   { fondo: '#FFFFFF', texto: '#2a1d14', nombre: 'Personajes',   cuando: 'Personaje' },
};

// icono: grupo al que pertenece la carta (lo usan Telar, Astillero, Mercado y el Mercader).
//   espiga (cebada, huerto) · oveja (redil) · hacha (bosque, mina) · hogaza (horno, puesto)
//   cuerno (taberna, banquetes) · taller (telar, astillero) · balanza (mercado) · escudo (hazañas)
// efecto (para la lógica):
//   { tipo: 'banco', plata }                    -> +plata del banco
//   { tipo: 'porIcono', plata, iconos: [...] }  -> +plata por cada carta propia con esos iconos
//   { tipo: 'rivalPaga', plata }                -> el que tira te paga (naranja)
//   { tipo: 'todosPagan', plata }               -> cada rival te paga (Festín)
//   { tipo: 'unoPaga', plata }                  -> un rival te paga (Saqueo; a 2 jugadores, el rival)
//   { tipo: 'cambio' }                          -> puedes cambiar un edificio (no negro) con el rival
export const CARTAS = [
  { id: 'cebada',    nombre: 'Campo de cebada',      color: 'azul',     dados: [1],      coste: 1, icono: 'espiga',  copias: 6, efecto: { tipo: 'banco', plata: 1 },     texto: '+1 de plata' },
  { id: 'redil',     nombre: 'Redil de ovejas',      color: 'azul',     dados: [2],      coste: 1, icono: 'oveja',   copias: 6, efecto: { tipo: 'banco', plata: 1 },     texto: '+1 de plata' },
  { id: 'horno',     nombre: 'Horno de pan',         color: 'amarillo', dados: [2, 3],   coste: 1, icono: 'hogaza',  copias: 6, efecto: { tipo: 'banco', plata: 1 },     texto: '+1 de plata' },
  { id: 'taberna',   nombre: 'Taberna de hidromiel', color: 'naranja',  dados: [3],      coste: 2, icono: 'cuerno',  copias: 6, efecto: { tipo: 'rivalPaga', plata: 1 }, texto: 'El rival te paga 1' },
  { id: 'puesto',    nombre: 'Puesto del mercader',  color: 'amarillo', dados: [4],      coste: 2, icono: 'hogaza',  copias: 6, efecto: { tipo: 'banco', plata: 3 },     texto: '+3 de plata' },
  { id: 'bosque',    nombre: 'Bosque de pinos',      color: 'azul',     dados: [5],      coste: 3, icono: 'hacha',   copias: 6, efecto: { tipo: 'banco', plata: 1 },     texto: '+1 de plata' },
  { id: 'festin',    nombre: 'Festín del Jarl',      color: 'negro',    dados: [6],      coste: 6, icono: 'escudo',  copias: 4, efecto: { tipo: 'todosPagan', plata: 2 }, texto: 'El rival te paga 2' },
  { id: 'saqueo',    nombre: 'Expedición de saqueo', color: 'negro',    dados: [6],      coste: 7, icono: 'escudo',  copias: 4, efecto: { tipo: 'unoPaga', plata: 5 },   texto: 'El rival te paga 5' },
  { id: 'thing',     nombre: 'El Thing',             color: 'negro',    dados: [6],      coste: 8, icono: 'escudo',  copias: 4, efecto: { tipo: 'cambio' },              texto: 'Cambia un edificio con el rival' },
  { id: 'telar',     nombre: 'Telar de lana',        color: 'amarillo', dados: [7],      coste: 5, icono: 'taller',  copias: 6, efecto: { tipo: 'porIcono', plata: 3, iconos: ['oveja'] },  texto: '+3 por cada Redil' },
  { id: 'astillero', nombre: 'Astillero',            color: 'amarillo', dados: [8],      coste: 3, icono: 'taller',  copias: 6, efecto: { tipo: 'porIcono', plata: 3, iconos: ['hacha'] },  texto: '+3 por cada Bosque y Mina' },
  { id: 'mina',      nombre: 'Mina de hierro',       color: 'azul',     dados: [9],      coste: 6, icono: 'hacha',   copias: 6, efecto: { tipo: 'banco', plata: 5 },     texto: '+5 de plata' },
  { id: 'banquetes', nombre: 'Casa de banquetes',    color: 'naranja',  dados: [9, 10],  coste: 3, icono: 'cuerno',  copias: 6, efecto: { tipo: 'rivalPaga', plata: 2 }, texto: 'El rival te paga 2' },
  { id: 'huerto',    nombre: 'Huerto de manzanos',   color: 'azul',     dados: [10],     coste: 3, icono: 'espiga',  copias: 6, efecto: { tipo: 'banco', plata: 3 },     texto: '+3 de plata' },
  { id: 'mercado',   nombre: 'Mercado del puerto',   color: 'amarillo', dados: [11, 12], coste: 2, icono: 'balanza', copias: 6, efecto: { tipo: 'porIcono', plata: 2, iconos: ['espiga'] }, texto: '+2 por cada Cebada y Huerto' },
].map(c => ({ ...c, img: `assets/aldea/${c.id}.jpg`, carta: `assets/aldea/carta-${c.id}.jpg` }));

export const CARTA = Object.fromEntries(CARTAS.map(c => [c.id, c]));

// Cada jugador empieza con estas cartas (no salen del mercado).
export const INICIALES = { cebada: 1, horno: 1 };
export const PLATA_INICIAL = 3;

// Personajes (sustituyen a los monumentos). Se reclutan en cualquier orden.
// El Mercader da +1 a cada carta con icono hogaza o cuerno (por copia).
export const PERSONAJES = [
  { id: 'navegante', nombre: 'La Navegante', coste: 4,  texto: 'Puedes tirar 1 o 2 dados' },
  { id: 'mercader',  nombre: 'El Mercader',  coste: 10, texto: 'Tus hornos, puestos y tabernas dan +1' },
  { id: 'berserker', nombre: 'El Berserker', coste: 16, texto: 'Si sacas dobles, juegas otra vez' },
  { id: 'vidente',   nombre: 'La Vidente',   coste: 22, texto: 'Una vez por turno, repite la tirada' },
].map(p => ({ ...p, color: 'blanco', img: `assets/aldea/${p.id}.jpg`, carta: `assets/aldea/carta-${p.id}.jpg` }));

export const PERSONAJE = Object.fromEntries(PERSONAJES.map(p => [p.id, p]));
