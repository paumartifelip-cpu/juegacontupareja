# Aldea Vikinga — planteamiento

Juego de dados y construcción para dos, con la mecánica del juego base de **Machi Koro** (edición clásica de 2014) y una temática vikinga propia. El nombre, los edificios, los textos y los dibujos son nuestros. Solo se toman las reglas.

Este documento tiene tres partes:
1. Las reglas exactas del juego original, con la fuente de cada dato.
2. La versión vikinga, carta por carta.
3. Cómo se programaría en la app y qué queda por decidir.

---

## 1. Reglas exactas del juego original (Machi Koro base)

### Fuentes
| Fuente | Qué aporta | Fiabilidad |
|---|---|---|
| Reglamento oficial IDW Games, 2014 (PDF, 8 páginas) | Componentes, preparación, turno, cobro, orden de activación, pagos entre jugadores, construcción y fin de partida | Oficial |
| Reglas por correo de variablepig.org (Richard Smith, 2014) | Tabla de las 15 cartas con número, coste y efecto, y aclaraciones | No oficial, pero coincide con el reglamento |
| Wiki de Machi Koro y búsquedas (Quesería, Fábrica de muebles, Mercado) | Confirma número, coste y qué cuenta cada fábrica | No oficial, coincide |
| Yucatá (web para jugar online) | Preparación, colores y orden de cobro; confirma los pagos en sentido contrario | No oficial; tiene alguna regla propia de su web (se indica abajo) |

El reglamento oficial no trae la lista de cartas: el texto de cada carta solo va impreso en la propia carta. Por eso la tabla de cartas sale de las otras fuentes, que coinciden entre sí.

### Componentes (reglamento oficial)
- **108 cartas.**
  - 24 de inicio:
    - 8 establecimientos de inicio: un Campo de trigo y una Panadería por jugador.
    - 16 monumentos: 4 por jugador.
  - 84 de reserva:
    - 72 establecimientos: 12 tipos, 6 copias de cada uno.
    - 12 establecimientos principales (morados): 3 tipos, 4 copias de cada uno.
- **78 monedas:** 42 de 1, 24 de 5 y 12 de 10. En la práctica el banco nunca se acaba.
- **2 dados.**
- El juego original es para 2 a 4 jugadores. En la app serán siempre 2.

### Preparación
1. Cada jugador pone delante, boca arriba, un **Campo de trigo** y una **Panadería**.
2. Pone también sus 4 monumentos boca abajo, como "en obras": Estación, Centro comercial, Parque de atracciones y Torre de radio.
3. En el centro se forma el **mercado**: un montón por cada tipo de carta, ordenados por número de dado, del Campo de trigo (1) al Mercado de frutas (11-12).
4. Cada jugador recibe **3 monedas**. El resto forma el banco.
5. Se decide quién empieza. El reglamento no dice cómo: lo haremos al azar.

### El turno: tres fases, en este orden
1. **Tirar dados.**
   - Al principio, cada jugador tira **1 dado**.
   - Con la Estación construida, puede elegir en cada turno tirar 1 o 2 dados.
   - Con 2 dados, siempre se suman.
2. **Cobrar.** Se activan todas las cartas, del jugador que tira y del rival, cuyo número coincide con la tirada.
3. **Construir.**
   - Se puede pagar al banco **una sola cosa**: un establecimiento o un monumento.
   - También se puede no construir nada y guardar el dinero.
   - Los monumentos se pueden construir en cualquier orden.

### Cómo cobra cada color
| Color | Tipo | Cuándo se activa | De dónde sale el dinero |
|---|---|---|---|
| Azul | Industria primaria | En el turno de **cualquiera** | Del banco |
| Verde | Industria secundaria | Solo en **tu** turno | Del banco |
| Rojo | Restaurantes | Solo en el turno del **rival** | Del jugador que ha tirado |
| Morado | Establecimiento principal | Solo en **tu** turno | De los otros jugadores |

### Orden de activación cuando una tirada activa varios colores
1. **Rojos** primero: los pagos al rival van antes que nada.
2. Después **verdes y azules**.
3. Por último **morados**.

Ejemplo del reglamento: el jugador A tira un 3 y no tiene monedas. B tiene una Cafetería, pero A no le paga nada porque no tiene. Después, A cobra del banco por sus Panaderías.

### Pagos entre jugadores
- Si alguien debe dinero y no le llega, **paga lo que tiene** y el resto se perdona. Nunca se queda en negativo, y quien cobra no recibe compensación.
- Si se debe a varios jugadores a la vez, se paga en **sentido contrario a las agujas del reloj**. Con 2 jugadores esto no importa.
- **Copias:** si tienes varias copias del mismo establecimiento, el efecto se multiplica por el número de copias.

### Restricciones al construir
- **Morados:** como mucho **uno de cada tipo** por jugador. Sí puedes tener los tres distintos.
- **Resto de establecimientos:** se pueden tener todas las copias que quieras, mientras queden en el mercado (6 de cada uno).
- **Monumentos:** cada uno se construye una sola vez.

### Fin de partida
Gana quien **termina antes sus 4 monumentos**. El reglamento lo da por ganado en ese momento.

> Yucatá, en cambio, deja seguir jugando a los demás. Esa es una regla de su web, no del juego, y no la usaremos.

### Las 15 cartas del juego original

**Símbolos:** espiga (trigo), vaca (ganado), engranaje (madera y mineral), pan (tienda), taza (restaurante), fábrica, fruta (mercado) y torre (morados). Los símbolos importan porque algunas cartas cuentan cuántas tienes de un símbolo.

| Carta | Color | Número | Coste | Efecto | Símbolo | Copias |
|---|---|---|---|---|---|---|
| Campo de trigo | Azul | 1 | 1 | +1 del banco | Espiga | 6 + 1 de inicio por jugador |
| Granja | Azul | 2 | 1 | +1 del banco | Vaca | 6 |
| Panadería | Verde | 2–3 | 1 | +1 del banco | Pan | 6 + 1 de inicio por jugador |
| Cafetería | Rojo | 3 | 2 | El que tira te paga 1 | Taza | 6 |
| Tienda | Verde | 4 | 2 | +3 del banco | Pan | 6 |
| Bosque | Azul | 5 | 3 | +1 del banco | Engranaje | 6 |
| Estadio | Morado | 6 | 6 | Cada rival te paga 2 | Torre | 4 |
| Canal de TV | Morado | 6 | 7 | Un rival a tu elección te paga 5 | Torre | 4 |
| Centro de negocios | Morado | 6 | 8 | Puedes cambiar un establecimiento tuyo por uno de un rival (ni morados ni monumentos) | Torre | 4 |
| Quesería | Verde | 7 | 5 | +3 por cada Granja (vaca) que tengas | Fábrica | 6 |
| Fábrica de muebles | Verde | 8 | 3 | +3 por cada Bosque y Mina (engranaje) que tengas | Fábrica | 6 |
| Mina | Azul | 9 | 6 | +5 del banco | Engranaje | 6 |
| Restaurante | Rojo | 9–10 | 3 | El que tira te paga 2 | Taza | 6 |
| Manzanar | Azul | 10 | 3 | +3 del banco | Espiga | 6 |
| Mercado de frutas | Verde | 11–12 | 2 | +2 por cada Campo de trigo y Manzanar (espiga) que tengas | Fruta | 6 |

**Notas:**
- Las fábricas y el mercado solo cuentan las cartas **propias**, nunca las del rival.
- El 6 solo activa morados, porque no hay cartas de otro color con ese número. Si tienes varios morados, se aplican todos.

### Los 4 monumentos
| Monumento | Coste | Efecto |
|---|---|---|
| Estación | 4 | Puedes tirar 1 o 2 dados (eliges en cada turno) |
| Centro comercial | 10 | Cada establecimiento tuyo con símbolo de **pan o taza** gana +1 moneda (Panadería, Tienda, Cafetería, Restaurante). Va **por cada copia**: dos Panaderías dan 4 en vez de 2 |
| Parque de atracciones | 16 | Si sacas dobles, juegas **otro turno** después de este (con 2 dados, claro) |
| Torre de radio | 22 | Una vez por turno puedes **volver a tirar** los dados. Cuenta solo la segunda tirada |

### Aclaraciones de las fuentes
- **Centro de negocios:**
  - Es opcional: "puedes cambiar".
  - Eliges qué carta das y qué carta coges.
  - No se pueden cambiar morados ni monumentos.
- **Canal de TV:** eliges a quién quitarle las 5 monedas. A dos jugadores siempre es al rival.
- **Estadio:** a dos jugadores, el rival te paga 2.
- **Torre de radio:** se decide antes de cobrar. La segunda tirada sustituye a la primera.
- **Cuándo funcionan los monumentos:** el reglamento oficial dice que se activan nada más construirlos. Como se construye al final del turno, en la práctica funcionan desde tu siguiente turno.

---

## 2. La versión vikinga

### Nombre
**Aldea Vikinga**. Como alternativas: "Fiordo" o "Saqueadores del Fiordo".

### Por qué encaja
- **Rojos:** los vikingos rivales que entran en tu aldea y se llevan monedas cuando el otro saca su número. Explican de forma natural los rojos que roban.
- **Azules:** lo que produce la tierra y el mar del fiordo.
- **Verdes:** los oficios y tiendas de tu aldea, que solo trabajan en tu turno.
- **Morados:** los grandes acontecimientos vikingos: festín, saqueo y asamblea.

### Moneda
**Monedas de plata** o "piezas de plata". Con los vikingos encaja más que el oro.

### Los 15 edificios vikingos (mismas reglas, nombres nuevos)
| Original | Vikingo | Color | Número | Coste | Efecto | Símbolo vikingo |
|---|---|---|---|---|---|---|
| Campo de trigo | **Campo de cebada** | Azul | 1 | 1 | +1 | Espiga |
| Granja | **Redil de ovejas** | Azul | 2 | 1 | +1 | Oveja |
| Panadería | **Horno de pan** | Verde | 2–3 | 1 | +1 | Hogaza |
| Cafetería | **Taberna de hidromiel** | Rojo | 3 | 2 | El rival te paga 1 | Cuerno |
| Tienda | **Puesto del mercader** | Verde | 4 | 2 | +3 | Hogaza |
| Bosque | **Bosque de pinos** | Azul | 5 | 3 | +1 | Hacha |
| Estadio | **Festín del Jarl** | Morado | 6 | 6 | El rival te paga 2 | Escudo |
| Canal de TV | **Expedición de saqueo** | Morado | 6 | 7 | El rival te paga 5 | Escudo |
| Centro de negocios | **El Thing (asamblea)** | Morado | 6 | 8 | Puedes cambiar un edificio tuyo por uno del rival (ni morados ni monumentos) | Escudo |
| Quesería | **Telar de lana** | Verde | 7 | 5 | +3 por cada Redil de ovejas | Taller |
| Fábrica de muebles | **Astillero** | Verde | 8 | 3 | +3 por cada Bosque de pinos y Mina de hierro | Taller |
| Mina | **Mina de hierro** | Azul | 9 | 6 | +5 | Hacha |
| Restaurante | **Casa de banquetes** | Rojo | 9–10 | 3 | El rival te paga 2 | Cuerno |
| Manzanar | **Huerto de manzanos** | Azul | 10 | 3 | +3 | Espiga |
| Mercado de frutas | **Mercado del puerto** | Verde | 11–12 | 2 | +2 por cada Campo de cebada y Huerto de manzanos | Balanza |

Las cadenas tienen sentido dentro de la temática:
- El Telar convierte la lana de las ovejas en dinero.
- El Astillero necesita madera y hierro para construir barcos.
- El Mercado del puerto vende la cosecha.

### Los 4 personajes vikingos (sustituyen a los monumentos)
En vez de construir monumentos, **reclutas personajes** para tu aldea. Gana quien reúne antes a los cuatro. Al empezar están en gris ("sin reclutar"); al pagarlos se colorean.

| Original | Personaje | Coste | Efecto |
|---|---|---|---|
| Estación | **La Navegante** | 4 | Puedes tirar 1 o 2 dados |
| Centro comercial | **El Mercader** | 10 | Tus Hornos, Puestos, Tabernas y Casas de banquetes dan +1 cada uno |
| Parque de atracciones | **El Berserker** | 16 | Si sacas dobles, juegas otro turno |
| Torre de radio | **La Vidente** | 22 | Una vez por turno puedes repetir la tirada |

Se dibujan sin cara: la Navegante de espaldas al timón, el Mercader con balanza y saco de plata, el Berserker con escudo y piel de oso, la Vidente encapuchada con bastón y runas.

### Aspecto
- **Estilo:** nada de plastilina ni caras con ojos (preferencia de Pau). Ilustración plana de colores vivos, como un mapa de la aldea visto un poco desde arriba.
- **Paleta:** azul del fiordo, blanco nieve, madera, rojo de las velas y dorado de la plata.
- **Portada:** misma composición que las demás portadas de la app. Fondo de color liso con círculos finos, el título "aldea vikinga" en letras crema redondeadas, un drakar a un lado y una casa larga o un cuerno al otro, sin caras. Se hace en Higgsfield con GPT Image 2.6.
- **Cartas:** cada edificio con su dibujo y un marco del color de su tipo (azul, verde, rojo o morado). Arriba el número del dado, abajo el coste y el símbolo. 15 dibujos de edificio y 4 de personaje, sin reclutar y reclutados.

---

## 3. Cómo se programaría en la app

### Archivos (como los demás juegos)
- `js/games/aldeaVikinga.js`: estado, reglas (`applyAction`) y pantalla (`renderGame`).
- `css/games/aldeaVikinga.css`.
- `assets/cover-aldeaVikinga.jpg`, `icon-…`, `guide-…`, y las cartas en `assets/arte/vikinga/`.
- Entrada en `js/catalog.js` (GAMES y HOW_TO), en el menú de `index.html` y en la cuenta de juegos ("11 juegos").
- La máquina en `js/bot.js`.
- Pruebas en `tests/`.

### Estado de la partida
```
{
  uid, game: 'aldeaVikinga',
  turn: 0 | 1,                      // quien juega
  phase: 'roll' | 'reroll' | 'trade' | 'tvTarget' | 'build' | 'finished',
  coins: [3, 3],
  cities: [{ cebada: 1, horno: 1, ... }, { ... }],   // copias de cada edificio
  crew: [{ navegante: false, mercader: false, berserker: false, vidente: false }, ...],
  market: { cebada: 6, redil: 6, ... festin: 4, saqueo: 4, thing: 4 },
  dice: [d1, d2?], diceCount: 1 | 2, rerollUsed: false,
  extraTurn: false,               // dobles con el Berserker
  log: [ { quien, carta, cantidad, de } ],   // para animar los cobros
  winner: null,
}
```
No hay información secreta: todo está a la vista, así que no hace falta ocultar nada en el modo online.

### Acciones
- `roll { count }`: 1 o 2 dados; 2 solo con el Muelle.
- `reroll` o `keep`: solo con la Vidente, una vez por turno, antes de cobrar.
- `trade { give, take }` o `skipTrade`: el Thing, si se ha activado.
- `build { card }`, `buildLandmark { lm }` o `pass`.
- Al pasar o construir, termina el turno. Si hubo dobles y tienes al Berserker, repites turno.

### Resolución de la tirada, en este orden
1. **Rojos del rival:** el que tira paga lo que pueda.
2. **Azules de los dos jugadores y verdes del que tira.** Con el Gran mercado, +1 por copia a hogaza y cuerno.
3. **Morados del que tira:** Festín, después Saqueo, después el Thing, que pide elegir.
4. ¿Ha ganado alguien? Solo se puede ganar al reclutar el cuarto personaje.

### Pantalla (que se entienda, no como la primera versión de Ladrones de Manta)
- **Arriba, grande:** de quién es el turno y qué toca ahora ("Tira los dados", "¿Repetir tirada?", "Elige qué construir").
- **Abajo:** tu aldea, con los edificios agrupados por número de dado y el contador de copias, y tus 4 personajes (sin reclutar o reclutados).
- **Arriba:** la aldea del rival, igual pero más pequeña.
- **Centro:** el mercado, 15 montones ordenados del 1 al 12 con cuántos quedan. Los que puedes pagar brillan; los que no, apagados y con el motivo ("Te faltan 2 de plata", "Ya tienes uno").
- **Junto al mercado:** los dados grandes con su animación.
- **Cobros visibles:** al tirar, cada carta que se activa se ilumina y las monedas "vuelan" hacia su dueño, en el orden real (rojos, luego azules y verdes, luego morados). Debajo queda escrito, por ejemplo: "Taberna de hidromiel del rival: −1 para ti".
- **En el móvil en vertical:** rival arriba, dados y mercado en el centro con desplazamiento lateral, tu aldea abajo.

### La máquina (bot)
Estrategia sencilla pero razonable:
- **Al principio:** compra las cartas baratas que más rinden con 1 dado (Hornos, Puestos, Redil, Cebada) y el Muelle cuando tenga 4 de plata.
- **Con el Muelle:** pasa a 2 dados si tiene cartas del 7 al 12, y elige su estrategia en función de lo que ya tenga (Astillero si tiene bosque o mina, Telar si tiene rediles).
- **Prioridad a los personajes** cuando pueda pagarlos y no tenga una compra mejor.
- **Vidente:** repite tirada si la primera no le da nada y la media de una nueva es mejor.
- **Thing:** cambia su carta peor por la mejor del rival.

### Pruebas
- Orden de cobro: rojo antes que azul, verde y morado. Pagar sin dinero no deja en negativo.
- Las copias multiplican, y el Gran mercado da +1 por copia solo a hogaza y cuerno.
- Las cadenas (Telar, Astillero, Mercado del puerto) cuentan solo las cartas propias.
- Máximo un morado de cada; el mercado no baja de 0.
- Dobles con el Berserker dan turno extra; la Vidente, una vez por turno.
- El Thing no cambia morados ni personajes.
- 200 partidas de máquina contra máquina: todas terminan, y no se pierden monedas ni cartas.

---

## 4. Decisiones pendientes (para Pau)

1. **Nombre:** decidido, **Aldea Vikinga**.
2. **La Vidente:** al repetir la tirada, ¿se puede cambiar entre 1 y 2 dados? El reglamento no lo dice. Propuesta: sí, se elige de nuevo, como hacen muchas versiones digitales.
3. **El Berserker:** si en el turno extra vuelves a sacar dobles, ¿otro turno más? La carta no pone límite. Propuesta: sí, sin límite, como dice la carta.
4. **Quién empieza:** al azar. ¿Le damos algo al segundo jugador? El juego original no lo hace. Propuesta: no, como el original.
5. **Copias en el mercado:** 6 de cada una y 4 de los morados, como el original, aunque seamos solo dos.
