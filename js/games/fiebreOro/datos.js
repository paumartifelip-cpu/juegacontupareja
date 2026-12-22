// Fiebre del Oro — datos de la baraja (106 cartas, mismas cantidades y valores que el juego clásico de cartas
// de propiedades). Cada plantilla tiene su dibujo en assets/fiebre/<img>.jpg; las copias usan el mismo dibujo.

export const COLECCIONES = {
  rios:        { id: 'rios',        nombre: 'Ríos',        color: '#7A4A2A', tinta: '#fff', size: 2, rentas: [1, 2],       mejorable: true },
  campamentos: { id: 'campamentos', nombre: 'Campamentos', color: '#4FB3E8', tinta: '#fff', size: 3, rentas: [1, 2, 3],    mejorable: true },
  tiendas:     { id: 'tiendas',     nombre: 'Tiendas',     color: '#E0609E', tinta: '#fff', size: 3, rentas: [1, 2, 4],    mejorable: true },
  herrerias:   { id: 'herrerias',   nombre: 'Herrerías',   color: '#E8741E', tinta: '#fff', size: 3, rentas: [1, 3, 5],    mejorable: true },
  saloons:     { id: 'saloons',     nombre: 'Saloons',     color: '#C62F2B', tinta: '#fff', size: 3, rentas: [2, 3, 6],    mejorable: true },
  bancos:      { id: 'bancos',      nombre: 'Bancos',      color: '#F2C12E', tinta: '#1b2a5e', size: 3, rentas: [2, 4, 6], mejorable: true },
  ranchos:     { id: 'ranchos',     nombre: 'Ranchos',     color: '#2E9A4A', tinta: '#fff', size: 3, rentas: [2, 4, 7],    mejorable: true },
  minas:       { id: 'minas',       nombre: 'Minas',       color: '#1B2A5E', tinta: '#fff', size: 2, rentas: [3, 8],       mejorable: true },
  estaciones:  { id: 'estaciones',  nombre: 'Estaciones',  color: '#222222', tinta: '#fff', size: 4, rentas: [1, 2, 3, 4], mejorable: false },
  servicios:   { id: 'servicios',   nombre: 'Servicios',   color: '#8C99A6', tinta: '#fff', size: 2, rentas: [1, 2],       mejorable: false },
};
export const ORDEN_COLECCIONES = Object.keys(COLECCIONES);
export const TODAS = 'todas';

// tipo: lugar | comodin | dinero | cobro | accion
const L = (img, nombre, col, valor) => ({ img, nombre, tipo: 'lugar', cols: [col], valor, copias: 1 });
const W = (img, cols, valor, copias = 1) => ({ img, nombre: cols === TODAS ? 'Mapa maestro' : 'Mapa del tesoro', tipo: 'comodin', cols: cols === TODAS ? ORDEN_COLECCIONES : cols, todas: cols === TODAS, valor, copias });
const D = (img, nombre, valor, copias) => ({ img, nombre, tipo: 'dinero', valor, copias });
const C = (img, cols, valor, copias) => ({ img, nombre: 'Cobrar el paso', tipo: 'cobro', cols: cols === TODAS ? ORDEN_COLECCIONES : cols, todas: cols === TODAS, valor, copias });
const A = (img, accion, nombre, valor, copias, texto) => ({ img, nombre, tipo: 'accion', accion, valor, copias, texto });

export const PLANTILLAS = {
  'rio-americano': L(1, 'Río Americano', 'rios', 1),
  'arroyo-oso': L(2, 'Arroyo del Oso', 'rios', 1),
  'camp-esperanza': L(3, 'Campamento Esperanza', 'campamentos', 1),
  'camp-pinos': L(4, 'Campamento Tres Pinos', 'campamentos', 1),
  'camp-valle': L(5, 'Campamento del Valle', 'campamentos', 1),
  'almacen': L(6, 'Almacén General', 'tiendas', 2),
  'herramientas': L(7, 'Tienda de Herramientas', 'tiendas', 2),
  'ropa': L(8, 'Tienda de Ropa', 'tiendas', 2),
  'herreria': L(9, 'Herrería del Pueblo', 'herrerias', 2),
  'picos': L(10, 'Taller de Picos', 'herrerias', 2),
  'establo': L(11, 'Establo y Herraduras', 'herrerias', 2),
  'saloon-trago': L(12, 'Saloon El Último Trago', 'saloons', 3),
  'casa-juego': L(13, 'Casa de Juego', 'saloons', 3),
  'salon-baile': L(14, 'Salón de Baile', 'saloons', 3),
  'banco-sf': L(15, 'Banco de San Francisco', 'bancos', 3),
  'oficina-oro': L(16, 'Oficina del Oro', 'bancos', 3),
  'caja-fuerte': L(17, 'Caja Fuerte', 'bancos', 3),
  'rancho-grande': L(18, 'Rancho Grande', 'ranchos', 4),
  'rancho-rio': L(19, 'Rancho del Río', 'ranchos', 4),
  'granja-caballos': L(20, 'Granja de Caballos', 'ranchos', 4),
  'mina-oro': L(21, 'Mina de Oro', 'minas', 4),
  'veta-madre': L(22, 'Veta Madre', 'minas', 4),
  'est-central': L(23, 'Estación Central', 'estaciones', 2),
  'est-norte': L(24, 'Estación del Norte', 'estaciones', 2),
  'est-puerto': L(25, 'Estación del Puerto', 'estaciones', 2),
  'est-sierra': L(26, 'Estación de la Sierra', 'estaciones', 2),
  'diligencia': L(27, 'Diligencia', 'servicios', 2),
  'telegrafo': L(28, 'Telégrafo', 'servicios', 2),

  'mapa-minas-ranchos': W(29, ['minas', 'ranchos'], 4),
  'mapa-ranchos-estaciones': W(30, ['ranchos', 'estaciones'], 4),
  'mapa-servicios-estaciones': W(31, ['servicios', 'estaciones'], 2),
  'mapa-campamentos-estaciones': W(32, ['campamentos', 'estaciones'], 4),
  'mapa-campamentos-rios': W(33, ['campamentos', 'rios'], 1),
  'mapa-tiendas-herrerias': W(34, ['tiendas', 'herrerias'], 2, 2),
  'mapa-saloons-bancos': W(35, ['saloons', 'bancos'], 3, 2),
  'mapa-maestro': W(36, TODAS, 0, 2),

  'oro-1': D(37, 'Pepita', 1, 6),
  'oro-2': D(38, 'Dos pepitas', 2, 5),
  'oro-3': D(39, 'Bolsa de oro', 3, 3),
  'oro-4': D(40, 'Montón de oro', 4, 3),
  'oro-5': D(41, 'Lingote', 5, 2),
  'oro-10': D(42, 'Tesoro', 10, 1),

  'cobro-minas-ranchos': C(43, ['minas', 'ranchos'], 1, 2),
  'cobro-saloons-bancos': C(44, ['saloons', 'bancos'], 1, 2),
  'cobro-tiendas-herrerias': C(45, ['tiendas', 'herrerias'], 1, 2),
  'cobro-campamentos-rios': C(46, ['campamentos', 'rios'], 1, 2),
  'cobro-estaciones-servicios': C(47, ['estaciones', 'servicios'], 1, 2),
  'cobro-todas': C(48, TODAS, 3, 3),

  'asalto': A(49, 'asalto', 'Asalto al tren', 5, 2, 'Quítale al rival una colección completa'),
  'nihablar': A(50, 'nihablar', '¡Ni hablar, forastero!', 4, 3, 'Anula una carta que te juegue el rival'),
  'saltar': A(51, 'saltar', 'Saltar la parcela', 3, 3, 'Róbale un lugar que no esté en una colección completa'),
  'trato': A(52, 'trato', 'Trato en el saloon', 3, 3, 'Cambia un lugar tuyo por uno suyo'),
  'deuda': A(53, 'deuda', 'Deuda de juego', 3, 3, 'Tu rival te paga 5'),
  'fiesta': A(54, 'fiesta', 'Fiesta en el saloon', 2, 3, 'Tu rival te paga 2'),
  'filon': A(55, 'filon', 'Nuevo filón', 1, 10, 'Roba 2 cartas'),
  'fiebre': A(56, 'fiebre', 'Fiebre del oro', 1, 2, 'Con Cobrar el paso: el rival paga el doble'),
  'pozo': A(57, 'pozo', 'Pozo más hondo', 3, 3, 'En una colección completa: cobras 3 más'),
  'maquina': A(58, 'maquina', 'Máquina de vapor', 4, 2, 'Sobre un Pozo más hondo: cobras 4 más'),
};
for (const [id, p] of Object.entries(PLANTILLAS)) {
  p.id = id;
  p.carta = `assets/fiebre/${String(p.img).padStart(2, '0')}.jpg`;
}

// Las 106 cartas físicas: k0, k1… Cada una apunta a su plantilla. Siempre en el mismo orden.
export const CARTAS = [];
for (const p of Object.values(PLANTILLAS)) for (let i = 0; i < p.copias; i++) CARTAS.push({ k: `k${CARTAS.length}`, t: p.id });
export const CARTA = Object.fromEntries(CARTAS.map(c => [c.k, PLANTILLAS[c.t]]));

export const MANO_INICIAL = 5;
export const MAX_JUGADAS = 3;
export const MAX_MANO = 7;
export const COLECCIONES_PARA_GANAR = 3;
export const MEJORA = { pozo: 3, maquina: 4 };
