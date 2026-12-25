# City Hall — contexto completo del proyecto

Este archivo es la memoria del proyecto para cualquier asistente de código (Claude Code, Codex, etc.).
Explica qué es el juego, cómo está construido y qué decisiones se han tomado. **Si toma una decisión
nueva de diseño o arquitectura, agréguela a la sección "Registro de decisiones".**

---

## 1. El dueño del proyecto

- Esteban (Colombia). Escribe en español colombiano informal; responderle en español, en ese tono.
- No maneja Unity ni motores de juego y no quiere usarlos. Prefiere desarrollo web "a la vieja escuela".
- Trabaja en VS Code (Windows 11, PowerShell). Quiere poder alternar entre Claude Code y Codex,
  por eso este archivo es la fuente única de contexto.
- Le molesta estar mandando pantallazos: cuando haya que revisar la interfaz, tomar capturas uno mismo
  (ver sección 8).
- Planes: subirlo a GitHub, publicarlo en Vercel con dominio gratis (*.vercel.app), comprar dominio si
  gusta y, más adelante, un botón de donaciones.

## 2. Concepto del juego

**"SimCity jugado como Papers, Please."** El jugador es el alcalde (o la alcaldesa) y nunca construye a
mano: solo ve su despacho y los documentos que le llegan. Decide qué se construye y qué no, y cada cosa
tiene pros y contras.

Pilares que pidió el dueño:
1. **Vista en primera persona desde la silla del alcalde**: pared del fondo con la puerta del despacho,
   banderas, ventanas con persianas, reloj, cuadro y escudo; escritorio de madera al frente. Estética
   **realista y elegante, no caricaturesca**.
2. **Documentos** que se ven reales (membretes, escudos, caligrafía, máquina de escribir, impresos,
   escritos a mano), que llegan en **sobres de manila, sobres con lacre o carpetas elegantes** y se
   animan: de la bandeja al escritorio, se abren y sale el documento.
3. Aprobar, rechazar, hacer contraofertas, reubicar obras.
4. **Comercio con otras ciudades** (basura y energía).
5. **Geografía que favorece unas cosas y perjudica otras**.
6. **Créditos bancarios** comparables, basados en la banca real (colombiana).
7. **Todo lo que pueda ser aleatorio, aleatorio**: no debe haber dos partidas iguales.
8. Música y sonidos (sin derechos de autor) que cambian con el estado de la partida.
9. Opciones: música on/off, tamaño de letra; adaptado a celular.
10. **Bilingüe**: todo el juego en español o en inglés, a elección del jugador (v0.3).
11. Versión y crédito "Creado por Esteban Fajardo" visibles en una esquina.

Toque "Papers, Please": los contratistas pueden **mentir** en el estudio de suelos; el jugador debe
cruzar el documento con el plano. Cada contratista tiene una honestidad oculta y reaparece durante la
partida, así que el jugador aprende en quién confiar.

Final: gana si termina el periodo con aprobación ≥ meta (según dificultad); su movimiento gana las
elecciones (en Colombia no hay reelección inmediata de alcaldes, por eso no dice "reelección"). Pierde
antes por quiebra (intervención de la Gobernación) o por revocatoria (aprobación muy baja).

## 3. Stack y cómo correrlo

- HTML + CSS + JavaScript puro con **módulos ES**. Sin frameworks, sin bundler, sin dependencias npm.
  **Mantenerlo así** (decisión explícita del dueño).
- Correr: Live Server en VS Code (recomendado en `.vscode/extensions.json`), `npm start`
  (`npx serve` en http://localhost:5173) o `python -m http.server 5173`. Con doble clic a
  `index.html` NO funciona (módulos ES).
- Probar: `npm test` → `tests/simulacion.test.js` (ver sección 7). Debe imprimir `OK`. Correrlo después
  de cualquier cambio en lógica o datos.
- `package.json` tiene `"type": "module"` para que Node acepte los `import`.
- Fuentes autoalojadas (Google Fonts, licencias OFL/Apache) en `assets/fonts/` con `css/fonts.css`;
  detalle en `assets/fonts/LICENSES.md`. No usar CDNs.

## 4. Estructura de archivos

```
index.html             Escena: #room (pared), #ledger, #desk (plano, carpeta de cuero, bandejas,
                       placa, cierre de mes), #fly-layer, #modal, #toasts, filtros SVG #ink y #typewriter
css/fonts.css          @font-face de las fuentes locales
css/style.css          Todo el estilo, en rem (escala con --text-scale); media queries ≤1200 y ≤900 px
js/main.js             Punto de entrada: boot()
js/i18n.js             Idioma (es/en): T(), tr(), bi(), pick(), setLang(); ver sección 6 "Idiomas"
js/version.js          VERSION y AUTHOR (se muestran en la esquina y en inicio/opciones/final)
js/analytics.js        track(): eventos a Google Analytics (no hace nada sin gtag); endCause()
js/ui.js               Interfaz: eventos, render, animaciones (WAAPI), modales, música según estrés
js/views.js            Plantillas: documentos, contenedores, periódico, inicio, opciones, final, placa
js/bankview.js         Ventana "Oficina de Crédito Público" (comparador de créditos)
js/room.js             SVG de la pared del despacho (puerta, banderas, ventanas, reloj, teléfono)
js/crest.js            Heráldica procedural: escudos, colores de bandera, logos de empresas, sellos
js/game.js             Reglas: newGame, startMonth, takeNext, canApprove, relocate, decide, endMonth,
                       takeLoan, prepayLoan
js/economy.js          computeBalance, simulateMonth, applyEffects, checkEnd, TUNING
js/documents.js        Documentos del mes, su presentación (dress) y respuestas a contraofertas
js/banking.js          Bancos de la partida (condiciones sorteadas), semáforo, tope por banco, cotizaciones
js/offers.js           Ofertas de crédito que llegan solas (letra pequeña con trampas) y plan de salvamento
js/pressure.js         pressure(state) 0–1: qué tan mal va la partida (música y mercado de crédito)
js/corruption.js       Sobres (sobornos), medidor de integridad, expediente, investigaciones y sus finales
js/finance.js          Matemática financiera: tasa mensual, cuota francesa/alemana, tabla
js/map.js              Generación procedural del plano (12×12) + dibujo en canvas + siteContext
js/rng.js              RNG con semilla (mulberry32)
js/format.js           Números es-CO o en-US según el idioma, escape HTML
js/save.js             Partida en localStorage (clave city-hall.save.v2, version 2)
js/settings.js         Preferencias en localStorage (clave city-hall.settings.v1)
js/audio.js            AudioContext compartido: bus de música (con reverb) y de efectos
js/music.js            Música generativa (Web Audio) con 3 estados de ánimo
js/tutorial.js         Recorrido guiado (foco + nota de la secretaria), avance en state.tutorial
js/sfx.js              Efectos sintetizados (sello, papel, sobre, carpeta, teléfono, monedas...)
js/data/buildings.js   Catálogo de obras y evaluateSite()
js/data/cities.js      Arquetipos de vecinos (NEIGHBOR_TYPES) y tipos de convenio (TRADE_KINDS)
js/data/policies.js    Decretos internos y peticiones de la comunidad (BARRIOS, VEREDAS)
js/data/terrain.js     Tipos de terreno
js/data/difficulty.js  DIFFICULTIES y DURATIONS
js/data/banks.js       BANK_TYPES (productos de crédito) y TERM_OPTIONS
js/data/names.js       Nombres aleatorios: personas, empresas, municipios, bancos, lemas; gameDate()
js/data/changelog.js   Notas de cada versión para la Gaceta Municipal (más nueva primero)
js/data/countries.js   v0.6.0: los 9 países (instituciones, moneda, cultura de nombres, biomas) y el país
                       de la partida en curso: setCountry/useCountry, I(), Icap(), deI(), aI(), biomeOf()
js/flags.js            v0.6.0: bandera del municipio (PALETTE, diseños h/v/crest, flagSVG, cintas) y
                       banderitas de los países
js/cinema.js           v0.6.0: cinemáticas en SVG 1200×900 (sceneFor, endingScene) y la franja de
                       periodistas de la rueda de prensa (pressCrowdSVG). Sin DOM: devuelve strings
assets/fonts/          woff2 + licencias
tests/simulacion.test.js     Partidas al azar + todo lo que se dibuja en es/en
tests/partidas-viejas.test.js  Partidas reales de la v0.2 y la v0.3 (tests/fixtures) cargadas y jugadas
tests/musica.test.js         Cambios de ánimo de la música
tests/tutorial.test.js       El tutorial: igual para todos y con los documentos que enseñan
tests/bancos.test.js         Mercado de crédito v0.4 (condiciones, trampas, salvamento, Gaceta) + bot
tests/corrupcion.test.js     Corrupción v0.5 (sobres, medidor, entidades, finales, partidas viejas) + bot
tests/paises.test.js         v0.6.0: partidas en los 9 países pintando todo en es/en; sin {fichas} ni
                             nombres colombianos colados; todas las cinemáticas; balance entre países
tests/bot.js                 Bot sensato compartido por los tests de bancos y corrupción (playBot)
dev/musica.html        Banco de pruebas para escuchar la música (no enlazado desde el juego)
```

Regla de capas: `game.js`, `economy.js`, `documents.js`, `banking.js`, `offers.js`, `pressure.js`, `corruption.js`, `finance.js`, `rng.js`,
`format.js`, `i18n.js`, `js/data/*` y la generación de `map.js` **no tocan el DOM** (corren en Node). Las
plantillas (`views.js`, `bankview.js`, `room.js`, `crest.js`) devuelven strings; el DOM solo se toca en
`ui.js`, `drawMap`, `audio.js`, `music.js`, `sfx.js`.

## 5. Estado de la partida

Objeto plano, serializable a JSON (se guarda entero en localStorage). Nada de clases ni funciones dentro.
El RNG se usa siempre con `withRng(state, fn)` para que la partida sea reproducible desde `seed`.

```
version(2), seed, rngState
cityName, honorific('alcalde'|'alcaldesa'), difficulty, rules{...copia de DIFFICULTIES[difficulty]}
month, maxMonths(12|24|36|48), startYear(2026–2034, para las fechas de los documentos)
phase: 'desk' | 'report'
money, pop, approval, pollution, taxRate, expenses, oldLandfill, baseEnergy
map { w, h, tiles[] }           12×12. tile: { x, y, terrain, mineral, center, building, underConstruction,
                                inflow? } (inflow = río que entra por el borde). Partidas viejas de
                                8×8 se siguen dibujando bien (todo usa map.w/map.h).
crest, flag[], deptFlag[]       escudo y banderas del municipio (sorteados según la geografía)
decor { wall, wood, leather }   colores del despacho (sorteados)
music { seed }                  tonalidad y patrones de la música
staff { secretary }             la secretaria que firma la carta de bienvenida
neighbors { puerto|sierra|valle: { id, archetype, name, mayor, crest } }
contractors[6]                  { name, rep, logo, honesty } — honesty oculta (0,15–1)
banks[6]                        { id, type, name, spread, cap, capIncome, disburse?, grace?, fee?, prepay?,
                                  minApproval?, mood? } (desde v0.4 se sortean las condiciones; si faltan,
                                  bankTerms() usa las de siempre. mood = { kind promo|tight|closed, delta,
                                  months }: campaña, condiciones endurecidas o créditos suspendidos)
ibr                             tasa de referencia (% E.A.), camina al azar cada mes (6–14)
loans[]                         { id, bankId, bankName, type, principal, balance, rateEA, i, term, grace,
                                  system, monthsPaid, interestPaid, fee, prepay, scandal, scandalized,
                                  status 'active'|'pending', takenMonth, waits?, stepUp?, accel?, balloon? }
                                  type también puede ser 'oferta' (llegó al escritorio), 'rescate' o
                                  'favor' (el banquero del sobre; fee = lo que se le devolvió por debajo)
restrictions { freeze, noCredit }  meses que faltan de las condiciones del plan de salvamento (v0.4)
rescues, rescueCooldown           planes de salvamento firmados (máx. 2) y meses antes de volver a ofrecerlo
corruption                        medidor 0–100 (v0.5); baja 1 por mes limpio después del primero
dossier[]                         { month, kind, weight, amount, found, closed }: cada sobre aceptado
investigation { entity, monthsLeft, opened } | null   contraloria | procuraduria | fiscalia
cleanMonths, refusedBribes        meses sin aceptar sobres y sobres rechazados
sanction                          'removal' | 'prison' cuando una investigación termina mal (fin de partida)
buildings[], pending[], contracts[], modifiers[], relations{}
inbox[], desk, outbox, mail[], folio, recentPolicies[], history[], lastReport, status
tutorial { step } | null
```

**Textos guardados en dos idiomas**: todo texto que el juego genera y queda en el estado (cartas,
notas, remitentes, cargos de quien firma, noticias del periódico, rubros de la tesorería, títulos y
textos del final, notas de obra, etiquetas de modificadores) se guarda como `{ es, en }` y se lee con
`tr()`. Así, cambiar de idioma a mitad de partida traduce también lo ya generado. Los strings sueltos
de partidas viejas siguen funcionando (`tr()` los devuelve tal cual).

Los datos (obras, decretos, tipos de banco) **no** se guardan en el estado: se referencian por id.

### Partidas guardadas: no romperlas al publicar
- La partida vive en el `localStorage` del navegador de cada jugador, atado al dominio. Publicar en
  Vercel no la borra. Las partidas se pierden si se cambia `SAVE_VERSION` (el juego descarta las de
  otra versión), si el cambio en el estado rompe el código que las lee o si el juego se muda de
  dominio (cada dominio tiene su propio `localStorage`).
- Regla: los cambios deben aceptar partidas viejas (campos que falten → valor por defecto; textos que
  sean string en vez de `{ es, en }` → `tr()` ya lo maneja; ids de obras/decretos/bancos no se borran
  ni se renombran). Subir `SAVE_VERSION` solo si no hay otra salida, y avisarle al dueño antes, porque
  borra las partidas de todos.
- `tests/partidas-viejas.test.js` carga partidas reales de la v0.2 (`tests/fixtures/partidas-v0.2.json`:
  mapa 8×8, textos solo en español, en el escritorio y con el periódico abierto), las dibuja en los dos
  idiomas y las juega hasta el final. Corre con `npm test`. Al publicar una versión que cambie el
  estado, agregar también partidas de la versión anterior a los fixtures.

## 6. Mecánicas

### Dificultad y duración (data/difficulty.js)
- Duración: 12, 24 (recomendada), 36 o 48 meses (periodo completo).
- Dificultades: **Tranquilo, Normal, Difícil, Pesadilla**. Cambian: dinero inicial, aprobación inicial,
  vertedero viejo y su desgaste, probabilidad de mentira de contratistas, probabilidad de creciente,
  flexibilidad de los vecinos, ajuste de tasas bancarias (puntos), multiplicador de costos de obras,
  impuesto por habitante, crecimiento, meta de aprobación al final, umbral de quiebra y de revocatoria.
  En las difíciles la ciudad crece más rápido (más presión de basura/energía): hay que planear.

### Plano (map.js) — v0.3
- **12×12**, columnas A–L, filas 1–12 (sector "C4"). Cada partida cambia de verdad:
  - Mar en un lado (60%) o en una esquina (40%), con costa ondulada (ruido), bahía o península, y a
    veces una isla. Bolsillos de agua sin salida se vuelven humedal.
  - Relieve = ruido fractal (value noise) + distancia al mar (BFS) + a veces una cordillera. El 7–15%
    más alto es montaña y el siguiente 10–18% colinas (por cuantiles, así siempre hay de todo).
  - 1 o 2 ríos que nacen en el interior o entran por un borde (`tile.inflow`) y bajan hacia el mar
    por el campo de distancia; pueden confluir. Restricciones: nunca un bloque de 2×2 de agua, máximo
    3 vecinos de río, todo río conectado al mar; si un intento falla se reintenta (hasta 24).
  - Orillas: humedal o vega fértil; manglar costero; bosques por humedad; vegas extra; 3–5 yacimientos
    en montaña/colina; casco urbano de 2–4 sectores planos junto al río o la costa.
- Dibujo: cada sector se dibuja en unidades locales (B = 46) y se escala al tamaño real del canvas.
- El test exige mar, río, casco, yacimientos, 144 sectores y las restricciones de los ríos.

### Obras (data/buildings.js)
16 obras con `monthly`, `onBuild`, `allowed` (terrenos) y `rules` (mult/add/fail/tone/note según el
sitio). Humedal = riesgo de creciente (salvo `floodProof`). Al aprobar se paga todo; si el sitio es
inviable, al cierre del mes la obra fracasa, se recupera el 40% y hay escándalo. Costos × `rules.costMult`.

### Documentos (documents.js)
Por mes: 2 licencias + 1 convenio + 1 decreto/petición (o licencia), +1 desde el mes 6, más el correo
(respuestas a contraofertas). Mes 1: carta de bienvenida de la secretaria (tutorial).
- `proposal`: la firma uno de los 6 contratistas recurrentes. Mienten con probabilidad
  `rules.liarChance × (1,5 − honesty)`.
- `trade`: de un vecino según su arquetipo (puerto/sierra/valle).
- `policy`: internos (memorando de una secretaría, carpeta) o externos (sindicato, concejo...), y
  **peticiones** de juntas de acción comunal de barrios/veredas: escritas a mano, con firmas.
- `letter`: solo se archiva; puede traer contrato o efectos.
- `loanoffer` (v0.4): oferta de crédito de una entidad (`OFFER_LENDERS`) que llega sola; ver "Créditos".
- `rescue` (v0.4): plan de salvamento del Ministerio de Hacienda; ver "Créditos".
- `bribe` (v0.5): sobre sin remitente ni radicado (`container: 'plain'`, sello "Personal y
  confidencial", firma "Un amigo"); ver "Corrupción".

Cada documento lleva su **presentación** (sorteada en `dress()`): `container` (manila | envelope |
folder | small), `style` (typed | print | hand), `letterhead` (contractor | classic | calligraphic |
modern | none), `paper {tone, age, folds}`, `folderColor`, `wax`, `day`, `signer {name, role}`, `ours`.
Las licencias llegan en sobre de manila con hilo; los convenios en sobre con lacre y escudo del
vecino; los memorandos internos en carpeta con el escudo propio en relieve; las peticiones en
sobrecito escrito a mano con estampilla. Sellos violeta de "radicado" en lo que llega de afuera.

### Acciones del jugador
- APROBADO / RECHAZADO (cartas: ARCHIVADO). REUBICAR (licencias, +10% la primera vez).
- CONTRAOFERTA (licencias y convenios), respuesta al mes siguiente con precios límite ocultos
  (contratista: `floor`; vecino: reserva según relación, máx. 3 rondas, se ofende si abusa).

### Créditos (data/banks.js, banking.js, finance.js) — basado en cómo se endeudan los municipios
- Tasas en **E.A. = IBR + margen** del banco (+ `rules.rateAdj`). La IBR del juego se mueve cada mes.
- **Interés bancario corriente** = IBR + 8; **usura** = 1,5 × IBC. Ninguna oferta la supera.
- **Semáforo (Ley 358 de 1997, simplificada)**: solvencia = intereses / ahorro operacional (verde ≤40%,
  rojo >60%); sostenibilidad = deuda / ingresos corrientes (verde ≤80%, rojo >100%).
- 6 tipos de banco (nombre sorteado por partida):
  - Banca de desarrollo (tipo Findeter): tasa compensada (la más barata), 6 meses de gracia, sistema
    alemán, plazo largo, solo en verde y con ≥35% de aprobación, desembolsa al cierre del mes.
  - Banco comercial: presta mucho, desembolso inmediato, comisión, penalidad por prepago, recargo en amarillo.
  - Banco regional: tasa mejora con la aprobación, 3 meses de gracia, solo en verde.
  - Cooperativa: sin comisión ni penalidad, montos chicos y plazos cortos.
  - Crédito de tesorería: liquidez a ≤6 meses, caro.
  - Financiera no bancaria: presta hasta en rojo, tasa al borde de la usura, riesgo de escándalo (−aprobación).
- Cotización: monto aprobado (tope del banco y capacidad según semáforo), plazo más cercano que maneje,
  cuota (francés o alemán, con gracia), comisión, neto, intereses totales, tabla de amortización.
- Las cuotas (`debtService`) se restan en el balance mensual. Se puede prepagar (saldo + penalidad).
- Teléfono en la pared (o botón 🏦 / la tarjeta "Deuda") abre la Oficina de Crédito Público.

**Mercado de crédito v0.4 ("Temporada de bancos")** — pedido del dueño: que no haya siempre un banco
obvio y que un préstamo malo hunda la partida y uno bueno la salve. Idea suya tipo Mario Kart (al que
va ganando, préstamos malos; al que va perdiendo, buenos); se aterrizó a algo creíble:
- **Condiciones sorteadas por partida** (`vary` en data/banks.js): desembolso, gracia, comisión,
  prepago y aprobación mínima. Se sortean con un Rng aparte (`seed ^ 0x5eedba4c`) para no mover el
  plano ni los documentos. Los rangos de margen se cruzan (el regional puede ser más caro que el
  comercial). Las pitches ya no prometen condiciones (cambian), solo la identidad del banco.
- **Tope por banco**: `cap`/`capIncome` es lo máximo que el banco le presta al municipio EN TOTAL
  (`exposure`); si ya le debe, +1 punto por concentración.
- **El mercado se mueve** (`marketMoves` en economy.js): 30% al mes, un banco (no la financiera) lanza
  campaña (−1 a −2,5 pts, 3 meses), endurece (+1,5 a +3 pts, 3 meses) o suspende créditos (2 meses).
  Al que va ganando le tocan más "endurece"; al que va perdiendo, más campañas.
- **Ofertas que llegan solas** (`loanoffer`, offers.js): portada atractiva (monto, tasa, plazo, cuota)
  y la verdad en las "Condiciones generales" (letra pequeña, orden de cláusulas propio de cada oferta).
  Trampas: `variable` (tasa promocional que pasa a IBR + 11–16 pts), `balloon` (cuota globo: solo
  intereses y el capital completo en la última; el periódico avisa un mes antes), `accel` (cláusula
  aceleratoria: si la caja cierra en rojo, cobran todo el saldo), `fee` (comisión de 7–12%), `late`
  (desembolso "en verificación" dos cierres), `prepay` (penalidad 15–20%). Algunas ofertas son honestas
  (tasa normal, sin trampa): hay que leerlas, no rechazarlas todas. Según `pressure()`: si la partida va
  bien llegan más (45%/mes) y casi todas con trampa (85%); si va mal llegan menos y la mitad son
  honestas. Nunca en el mes 1 ni en el último.
- **Plan de salvamento** (`rescue`): Ministerio de Hacienda · Dirección de Apoyo Fiscal, crédito del
  "Fondo Nacional de Salvamento Municipal" a IBR − 2 (mín. 3%), 48 meses, 6 de gracia, desembolso
  inmediato. Aparece solo con la caja de verdad en problemas (en rojo, o < $20.000 perdiendo cada mes,
  o semáforo rojo) y presión alta (`RESCUE[dificultad].at`). Trae 1–3 condiciones según la dificultad:
  congelar obras (no se aprueban licencias), austeridad (−$1.500/mes de gasto pero −6 de aprobación por 6
  meses), subir impuestos 15% o prohibir créditos 12 meses; y −4 de aprobación al firmar. Máximo 2 por
  partida; si se rechaza, no vuelve en 4 meses. Las restricciones se ven en la tarjeta de convenios.
- Medido (tests/bancos.test.js, bot sensato, Normal, 24 meses, 300 partidas): no firmar ofertas
  ≈35% gana/8% quiebra; leer y firmar solo las honestas ≈32%/9%; **firmar todo sin leer ≈23%/39%**;
  rechazar el salvamento ≈31%/33% (salva de la quiebra pero cuesta aprobación). ~4 ofertas por partida.
  Comparado con la v0.3, el bot que se endeuda pasó de quebrar 99% a 8%.

### Corrupción (corruption.js) — v0.5
Idea del dueño: medidor tipo honor de Red Dead Redemption 2; la corrupción tiene pros y contras y
cualquier tipo se puede castigar. Desde el mes 2 llega a veces (20%/mes) un sobre (`bribe`):
- Tipos (`BRIBES`, corrupción que suma · peso como prueba): `kickback` efectivo de un contratista
  (12·2), `council` votos del Concejo (10·2), `press` tapar una mala noticia (8·1, solo si hubo mala
  noticia), `banker` crédito "por debajo de la mesa" (12·2, si el semáforo no está en verde o hay veto
  de crédito; crea un préstamo `favor`), `audit` callar una investigación abierta (15·4; 25% es una
  trampa de la Fiscalía: aceptarla abre investigación con la prueba ya hallada, rechazarla la cierra).
- Aprobar = aceptar (necesita caja para lo que haya que pagar), rechazar = devolverlo. Cada sobre
  aceptado entra al **expediente** (`dossier`) aunque nadie lo sepa todavía.
- Contras del medidor: crédito más caro (`ratePremium` = corrupción/20 puntos; Findeter no le presta
  desde 50), obras que rinden menos (`qualityFactor` 1 − c/250 sobre lo mensual), contratistas que
  mienten más (`liarFactor`), rumores que bajan la aprobación desde 40. Quien rechaza sobres y está
  limpio (<10, expediente vacío) es "intachable": −0,5 puntos de tasa y contratistas menos mentirosos.
- Justicia: cada mes puede abrirse una investigación (probabilidad según medidor y pruebas sin
  hallar); la entidad depende del peso total (≥8 o un `audit` → Fiscalía, ≥4 → Procuraduría, si no
  Contraloría). Dura 3 meses, cada mes halla cada prueba al 35%. Al cerrar: pruebas < 2 → archivada;
  Contraloría multa; Procuraduría destituye (peso ≥6) o castiga aprobación; Fiscalía manda a la
  cárcel (peso ≥7) o castiga aprobación. Al terminar el periodo, lo que quedó sin hallar puede salir
  después (`lateJustice`, final "Tres años después…"). Causas nuevas: `removal`, `prison`,
  `prison_later`.
- **Escala por partida** (`corruptionScale` = `DIFFICULTIES[d].corruption` × `DURATIONS[m].corruption`,
  pedido del dueño para equilibrar duraciones y dificultades): en partidas cortas y fáciles cada sobre
  pesa más; en las largas y difíciles, un poco menos (Tranquilo 1,3 · Normal 1 · Difícil 0,9 · Pesadilla
  0,85; 1 año 1,4 · 2 años 1 · 3 años 0,9 · 4 años 0,85). Multiplica los puntos del sobre
  (`bribePoints`, la nota de la secretaria dice cuántos), la probabilidad de que se abra una
  investigación, la rapidez con que se hallan pruebas (0,35 × escala, entre 0,3 y 0,55) y la justicia
  tardía.
- **Cárcel a mitad de partida también en las cortas** (pedido del dueño): con el medidor ≥60 investiga
  la Fiscalía aunque haya pocas pruebas; con ≥75 ("Corrupto") la investigación se abre más fácil y
  bastan pruebas de peso 4 para la cárcel (si no, 7). La Fiscalía **no espera el plazo**: apenas tiene
  pruebas suficientes llega con la orden de captura. En partidas de 1 año llegan más sobres (30%/mes) y
  la investigación dura 2 meses.
- Medido (bot, 300 partidas; limpio gana / acepta todos gana · cárcel a mitad · cárcel después):
  Tranquilo·1 año 85% / 23% · 48% · 19% (capturas entre el mes 5 y el 12, casi todas del 9 en adelante:
  hay que acumular sobres); Normal·1 año 62% / 16% · 34% · 30%; Normal·2 años 49% / 10% · 52% · 20%;
  Difícil·3 años 25% / 4% · 66%; Pesadilla·4 años 11% / 0% · 55%.
- Destitución (Procuraduría) vs. cárcel (Fiscalía): las dos terminan la partida en ese mismo cierre de
  mes (pantalla final, no hay meses de espera); la destitución es disciplinaria (lo sacan del cargo y lo
  inhabilitan), la cárcel es penal (orden de captura). La "suspensión temporal" de la Procuraduría con
  pocas pruebas es solo una noticia y −8 de aprobación: la partida sigue normal.
- En la libreta: tarjeta "Integridad" (Intachable / Respetable / Cuestionada / Sospechosa /
  Corrupta) con medidor y "Investiga la Fiscalía" si hay investigación; el final la resume.
- Medido (tests/corrupcion.test.js, bot sensato, Normal, 24 meses, 300 partidas): rechazar todos
  ≈49% gana/0% justicia; aceptar solo el efectivo de contratistas ≈39%/21%; aceptar todos ≈7%/79%
  (cárcel a mitad 55%, cárcel después 19%). ~5 sobres por partida. El bot al azar ahora gana menos (acepta
  sobres): Tranquilo ~9%, Normal ~3%.

### Economía mensual (economy.js → simulateMonth)
Orden: obras → balance → créditos (desembolsos pendientes, cuotas, escándalos) → crecientes →
dinero → contaminación → aprobación → población → vertedero → convenios/modificadores → relaciones →
IBR → noticias → fin de partida. Impuestos = pop × `rules.taxPerCitizen` × taxRate. Números en `TUNING`.

### Interfaz (ui.js)
- Inicio: nombre del municipio (🎲 al azar), trato (Señor Alcalde / Señora Alcaldesa), duración,
  dificultad, "Continuar" si hay partida guardada; detrás se ve un despacho de muestra.
- Escena: pared (room.js, se recorta con `slice` en pantallas angostas), libreta de indicadores
  (incluye "Deuda" con el color del semáforo y botones 🗺(celular) 🏦 ⚙), plano con tarjeta de
  convenios/medidas/créditos, carpeta de cuero con el documento, bandeja de entrada de madera con los
  sobres apilados, sellos, bandeja de salida, placa de bronce "Alcaldía de [municipio]" con el escudo
  (abajo a la izquierda) y "Firmar cierre del mes" (abajo a la derecha).
- Animación al tomar: el sobre vuela de la bandeja al escritorio, se abre (solapa/tapa), sale el
  documento desplegándose. Al sellar: marca de tinta y el papel vuela a la bandeja de salida.
  Todas las animaciones usan `play()` con tope de tiempo (nunca bloquean si el navegador las pausa)
  y se saltan con "Reducir animaciones" o `prefers-reduced-motion`.
- Música: `pressure(state)` (pressure.js) 0–1 (aprobación bajo la meta, caja, apagones, basura, contaminación,
  semáforo, recta final) → `music.setStress`. La caja en rojo pesa más entre más cerca esté de la
  quiebra (`rules.bankruptcy`). Cuatro ánimos: tranquilo, inquieto, tenso (≥0,62) y crisis (≥0,85).
  **Entre peor, más rápido** (pedido del dueño, "como Mario cuando se acaba el tiempo"): el tempo sube
  dentro de cada ánimo (`TEMPO` = [bpm mín, bpm máx]: 64–70, 78–92, 104–128, 150–176) y al entrar en
  crisis salta, suena una alarma, los acordes cambian cada compás, todo sube medio tono, el bajo va en
  cada tiempo, latido en cada tiempo y una sirena aguda. Tenso: latido 2 veces por compás. Desde 0,45
  suenan pulso y tic-tac. El ánimo se revisa en cada cambio de acorde, con histéresis (ojo: que nunca
  se quede pegado; lo prueba tests/musica.test.js). Al perder, `setStress(0.7, true)` (tenso, no
  carrera). No hay archivos de música:
  para escucharla, `dev/musica.html` (página de desarrollo, sin enlace desde el juego). Bug v0.3
  (lo notó una jugadora): "la música nunca cambió"; los ánimos casi no se distinguían y el cambio
  tardaba un ciclo entero. El audio arranca con el primer toque (política de los navegadores).
- Ventanas (inicio, opciones, banco, periódico, final): `openModal` reemplaza `#modal` por un elemento nuevo cada vez, para que no se acumulen manejadores de eventos entre ventanas (bug v0.3: abrir Opciones desde el inicio y luego "Volver al despacho" en partida vaciaba el despacho).
- Celular (≤900 px): una columna, barra inferior con bandeja, botones y sellos; los sellos y el
  cierre de mes se muestran solo cuando sirven; el plano se abre como hoja encima (🗺).
- Recorrido guiado (tutorial.js): 18 pasos (v0.4: + "Decida", "Una carta del banco" y "Lea la letra
  pequeña", que ilumina la cláusula de la tasa promocional; `reveal` la desplaza a la vista; v0.5: +
  "Un sobre sin remitente" y "Dinero fácil", que ilumina la tarjeta de Integridad); ilumina cada parte (libreta, plano, bandeja, escritorio,
  sellos, salida, estudio de suelos, negociar, teléfono, opciones, cierre) con una nota firmada por la
  secretaria. Los pasos de acción esperan a que el jugador tome un sobre o selle; los que no aplican
  se saltan (p. ej. "Negociar" si el documento no es licencia/convenio). Se ofrece al crear partida
  (activado mientras `settings.tutorialDone` sea falso) y se repite desde Opciones. El avance se
  guarda en `state.tutorial = { step }` (null = terminado).
- **El recorrido no afecta la partida** (pedido del dueño: los jugadores creían que era para "darle
  sí a todo" y luego se arruinaban). Se juega en un municipio de práctica, **igual para todo el
  mundo**: `G.tutorialGame()` = `newGame` con semilla fija (`TUTORIAL` en game.js: "Villa del
  Ensayo", Normal; solo toma el trato y la duración del jugador) y la bandeja ordenada: carta →
  licencia con estudio de suelos mentiroso (parque eólico que dice vega fértil y es bosque) →
  oferta de crédito con trampa (tasa promocional que se dispara) → sobre de un contratista →
  convenio → licencia honesta →
  petición. `tests/tutorial.test.js` vigila que siga así; si la
  generación cambia y falla, buscar otra semilla que cumpla. En `ui.js`, mientras hay recorrido,
  `state` es la de práctica y la partida real espera en `real`; `persist()` guarda siempre la real
  (solo le copia el paso del recorrido). Cerrar el mes está bloqueado. Al terminar o saltar,
  `endPractice()` vuelve a la real (repinta despacho y música) y muestra "Fin del tutorial · Villa del
  Ensayo era un municipio de práctica… este es su despacho en X". Cinta roja arriba: "TUTORIAL · Nada
  de lo que haga durante el tutorial cuenta". Si recarga en pleno recorrido, la práctica se rehace.
  Al jugador se le dice **"tutorial"**, no "simulacro".
- Todo el texto del juego en español, tratando al jugador de "usted" (en el chat con el dueño, en
  cambio, se le trata de vos/tú). En inglés: "Mr. Mayor" / "Madam Mayor". Registro: formal pero no
  acartonado; nada de coloquialismos en la voz de la Alcaldía, los bancos o la secretaria ("dinero",
  no "plata"; "resulta caro", no "sale caro"). Las peticiones escritas a mano por los vecinos sí
  pueden sonar populares (son ellos hablando).
- La pantalla de inicio explica el guardado: la partida se guarda sola en `localStorage` de ESE navegador y dispositivo (no pasa a otro navegador/equipo, ni sobrevive al modo incógnito o a borrar datos), y empezar una nueva reemplaza la guardada. El dueño no sabía que había autoguardado: mantener ese aviso claro.
- **Gaceta Municipal (notas de versión, v0.4)**: ventana con estilo de periódico dentro del juego
  (`gazetteHTML`, datos en `js/data/changelog.js`). Al abrir el juego, si hay versión nueva y el
  jugador ya jugaba antes (tiene partida guardada, hizo el tutorial o ya vio una Gaceta), se muestran
  las entradas más nuevas que `settings.seenVersion` (null = venía de la v0.3). Si tiene partida
  guardada: "Continuar en X" o "Empezar una gestión nueva" (pide confirmación antes de borrar). Quien
  llega por primera vez no la ve. También en Opciones → "Novedades". **Al publicar una versión:
  agregar su entrada arriba en changelog.js** (el test exige que la primera sea la de `VERSION`).
  Pedido del dueño: que una actualización nunca le borre la partida a nadie; no se puede seguir
  jugando la versión vieja (Vercel sirve solo la última), pero la partida vieja sí sigue.
  La entrada de la 0.4.0 se llama "Dinero fácil" y trae bancos y corrupción juntos.
- Esquina inferior izquierda (escritorio, no en celular): `v0.4.1 · Creado por Esteban Fajardo`; la
  misma línea aparece al pie de la pantalla de inicio, de Opciones y del final.

### Idiomas (i18n.js) — v0.3
- Selector **Español / English** en la pantalla de inicio (arriba a la izquierda) y en Opciones.
  Se guarda en `settings.lang`; la primera vez se toma del navegador (`es*` → español, otro → inglés).
- Sin diccionarios de claves: la traducción vive junto al texto.
  - `T('es', 'en')` → texto de interfaz en el idioma actual (plantillas, toasts, mensajes de game.js).
  - `tr(v)` → si `v` es `{ es, en }` devuelve el del idioma actual; si es string, lo devuelve igual.
  - `bi((l) => ...)` → crea `{ es, en }` para textos que se guardan en la partida; `pick(l, es, en)`
    y `money(n, l)` dentro de esa función usan el idioma `l`.
  - Datos (`js/data/*`): nombres, descripciones, pistas, notas de reglas, decretos, bancos, terrenos,
    dificultades y duraciones son `{ es, en }`. `TRADE_KINDS.text/short` y `relationLabel` reciben el
    idioma como último parámetro (por defecto el actual). `gameDate()` da "6 de enero de 2033" o
    "January 6, 2033".
- Textos fijos de index.html: atributos `data-i18n="es|en"` y `data-i18n-label="es|en"`.
- Al cambiar el idioma en caliente (`changeLanguage` en ui.js) se redibuja todo: pared, escritorio,
  modal abierto y la nota del recorrido (`refreshTutorial`). En el inicio no se pierde lo ya llenado.
- **No se traducen** los nombres propios: personas, municipios, empresas, bancos, barrios y veredas,
  ni los lemas en latín de los escudos. Tampoco "IBR" (es el nombre del indicador colombiano).
- Al agregar contenido: todo texto nuevo debe tener su versión en inglés. El test lo vigila.
- v0.6.0 **País**: `tr()` pasa los textos `{es, en}` por un filtro que registra `countries.js`:
  `{council}`, `{prosecutor}`, `{Gob}`... se cambian por la institución del país (con mayúscula si la
  ficha empieza en mayúscula), `{peso}`/`{pesos}` por la moneda y un `$8.000` literal por la moneda del
  país. En plantillas se usa `I('council')`, `Icap('prosecutor')`, `deI('council')` ("del Concejo").
  **Nunca escribir "Gobernación", "Procuraduría", "NIT", "Bogotá", "IBR" ni "pesos" a mano**:
  `tests/paises.test.js` falla si se cuelan en otro país.

## 7. Balance medido

- `npm test`: 25 partidas × 4 dificultades × 4 duraciones con decisiones y créditos al azar; verifica
  amortización (francés/alemán con y sin gracia), que ninguna tasa supere la usura, semáforo válido,
  presentación de documentos, mapa válido y serialización JSON. Además, en 1 de cada 8 partidas dibuja
  cada documento, sobre, banco, periódico y final **en los dos idiomas** (~12.000 pantallas) y falla si
  aparece `undefined`, `[object Object]`, `NaN` o una palabra típica del español en la versión inglesa.
- Bot sensato (24 meses, sin/con créditos): Tranquilo 79%/79%, Normal 37%/42%, Difícil 16%/19%,
  Pesadilla 1%/3% (medido en la v0.3). Al azar (v0.4/0.5, acepta sobres y firma ofertas): Tranquilo
  ~9%, Normal ~3%, Difícil y Pesadilla 0%.
- Una persona que negocie, reubique y lea a los contratistas debería ganar bastante más.

## 8. Cómo revisar la interfaz sin pedir pantallazos

1. Servir la carpeta: `python -m http.server 5199 --bind 127.0.0.1`.
2. Página temporal `_preview.html` en la raíz: un módulo que importa `js/game.js`, pone en
   localStorage `city-hall.settings.v1 = {lang:'en'|'es', reduceMotion:true, music:false, sfx:false,
   tutorialDone:true}`, crea una partida con `newGame({seed})`, le pone un documento en `desk` (o
   cierra el mes para ver el periódico) y la guarda en `city-hall.save.v2`; luego carga `index.html` en
   un iframe a pantalla completa y simula clics (`[data-continue]`, `[data-open="bank"]`,
   `[data-lang="en"]`...). Parámetros por query string para no editar la página en cada captura.
3. Captura: `chrome --headless=new --disable-gpu --hide-scrollbars --window-size=1500,920
   --virtual-time-budget=25000 --screenshot=salida.png URL`.
   **Celular**: Chrome headless no baja de ~500 px de ancho; meter la página en un `<iframe>` de
   390×844 dentro de otra página y capturar esa.
4. Para cazar errores de JS: `--dump-dom` y escribir el resultado/errores en `document.title`.
5. Borrar las páginas temporales y detener el servidor al terminar.

## 9. Registro de decisiones (en orden)

1. Sin motor (ni Unity ni GameMaker): HTML/CSS/JS puro.
2. Si algún día se necesita motor: **Godot**.
3. Nombre: empezó como "Decreto"; el dueño lo cambió a **City Hall** (carpeta `city-hall`).
4. Contenido data-driven en `js/data/`.
5. Lógica sin DOM + test de simulación en Node.
6. Mapa 8×8 con geografía por regiones (cordillera O, mar E, río O→E). Reemplazado en la 21.
7. Los contratistas mienten en el estudio de suelos.
8. Respuestas a contraofertas al mes siguiente, con precios límite ocultos.
9. Vertedero viejo que se llena + demanda de energía creciente = presión desde el mes 1.
10. Río en escalera con dirección única. Reemplazado en la 21.
11. AGENTS.md es la fuente única de contexto; CLAUDE.md lo importa.
12. (v0.2) Selector de duración y de dificultad; las reglas de la dificultad se copian en `state.rules`.
13. (v0.2) Créditos inspirados en la banca colombiana real (IBR, E.A., usura, Ley 358, Findeter,
    tesorería, cooperativas); se eliminó el decreto "crédito" que existía antes.
14. (v0.2) Vista en primera persona, estética realista: todo dibujado con SVG/CSS (sin imágenes
    externas), heráldica procedural, membretes/estilos variados, sobres y carpetas animados.
15. (v0.2) Música generativa con Web Audio (sin archivos, sin derechos de autor) que sigue el estrés.
16. (v0.2) Aleatorio todo lo posible: nombres (municipio opcional, vecinos, alcaldes, contratistas,
    bancos), escudos, banderas, colores del despacho, fecha de inicio, música, papel de cada documento.
17. (v0.2) Contratistas y vecinos recurrentes con identidad propia (logo, escudo, alcalde/alcaldesa).
18. (v0.2) Tamaño de letra con `--text-scale` (todo en rem); preferencias separadas de la partida.
19. (v0.2) Guardado v2 incompatible con v1 (las partidas v1 se ignoran).
20. (v0.3) Recorrido guiado dentro del juego en vez de solo la carta de bienvenida; la carta se
    mantiene como referencia escrita.
21. (v0.3) Plano 12×12 con generación por ruido + distancia al mar (el dueño notó que los mapas 8×8
    salían muy parecidos): mar en cualquier lado o esquina, 1–2 ríos con reintentos, cuantiles para
    garantizar montañas/colinas/bosques. Las partidas guardadas en 8×8 siguen funcionando.
22. (v0.3) Juego completo en español e inglés. Traducción junto al texto (`T`, `tr`, `bi`) en vez de
    archivos de claves, para que agregar contenido sea copiar una entrada y escribir las dos versiones.
    Los textos generados se guardan en ambos idiomas para poder cambiar de idioma en cualquier momento.
23. (v0.3) Versión visible (`js/version.js`, también en package.json) y crédito "Creado por Esteban
    Fajardo" en una esquina.
24. Analítica: Vercel Web Analytics + Google Analytics 4 con eventos del juego, anónimos, con una nota
    sencilla en inicio y Opciones en vez de banner de cookies.
25. El recorrido guiado es un tutorial en un municipio de práctica fijo (Villa del Ensayo), igual
    para todos y aparte de la partida: nada de lo que se haga en él cuenta.
26. Texto más formal: "dinero" en vez de "plata" y sin coloquialismos (salvo en las peticiones de los
    vecinos).
27. (v0.4) Mercado de crédito vivo: condiciones de los bancos sorteadas por partida, tope por banco,
    movimientos del mercado, ofertas con trampas en la letra pequeña y plan de salvamento con
    condiciones. El "Mario Kart" del dueño se hizo creíble: al que va ganando lo persiguen ofertas
    tramposas; al que va perdiendo lo rescata el Ministerio, pero con las manos amarradas.
28. (v0.4) Gaceta Municipal con las novedades de cada versión, y pregunta de continuar o empezar de
    cero al llegar una versión nueva.
29. La v0.4 (bancos) y la v0.5 (corrupción: medidor tipo honor de RDR2, sobres, expediente,
    Contraloría/Procuraduría/Fiscalía) se publican en un solo push, cuando las dos estén probadas.
30. (v0.5) La corrupción paga a corto plazo y se cobra después: cada sobre queda en el expediente y
    puede salir incluso después de terminar el periodo. Rechazar sobres también tiene premio
    ("intachable"). Nada de castigo automático: siempre pasa por una investigación con pruebas.
31. (v0.6.0) El juego no tiene que ser Colombia. No hay un estándar internacional de nombres de
    instituciones, así que son dos capas: instituciones por país y una cultura de nombres compartida
    por región (México, Chile y Perú comparten; Argentina va aparte por un solo apellido y nombres
    italianos; EE. UU. y Brasil propios). Europa es UNA opción genérica con la bandera de la UE (el
    dueño no quería España, Alemania, Italia... por separado; España sí va sola por el idioma).
    Colombia se sortea EXACTO como antes (partidas viejas y tests no se mueven).
32. (v0.6.0) Bandera del municipio diseñada por el jugador (colores y diseño); sus colores salen en
    la bandera del despacho, la cinta de inauguración, la banda de posesión y la medalla final.
33. (v0.6.0) Cinemáticas en primera persona para los momentos grandes. Ganar = condecoración al
    mérito cívico (en Colombia el alcalde no se reelige de inmediato, así que nada de "otra banda").

## 10. Estado actual y próximos pasos

- Versión 0.2: todo lo anterior implementado, `npm test` OK, revisado con capturas (escritorio 1500×920
  y celular 390×844) y una partida automatizada en Chrome sin errores de JS.
- Versión 0.3 (2026-12-20): recorrido guiado, mapa 12×12 más variado, juego bilingüe es/en con
  selector, versión y crédito en la esquina. `npm test` OK y revisado con capturas en los dos idiomas
  (inicio, escritorio, carta con recorrido, banco, periódico, opciones, cambio de idioma en caliente,
  celular y plano en celular). Al subir de versión: cambiar `js/version.js` y `package.json`.
- Versión 0.4.0 "Dinero fácil" (2026-12-22, publicada): mercado de crédito, Gaceta y corrupción.
- Versión 0.4.1 "Fe de erratas" (2026-12-22): dos reportes de jugadores.
  - Música entrecortada al volver de otra pestaña: el navegador frena los temporizadores en segundo
    plano y las notas atrasadas sonaban de golpe. `music.js` ahora pausa el temporizador con la pestaña
    escondida, retoma con `next = currentTime` al volver y, si el reloj se atrasa, salta las notas
    perdidas en vez de tocarlas juntas. Probado en Chrome real por el protocolo DevTools (headless con
    `--virtual-time-budget` se cuelga con audio sonando).
  - "Tengo que pagar la cuota a mano": no era cierto (las cuotas siempre se descuentan al cerrar el
    mes), pero en los meses de gracia el saldo no baja y la tabla solo mostraba "Prepagar". Ahora tiene
    columna "Cuota del mes", nota de que se descuenta sola y "en gracia: solo intereses hasta la cuota
    N"; en celular la tabla se vuelve tarjetas.
- Versión 0.5.0 "Tierra, riesgo y papeles" (2026-12-22, lista para publicar): todo el plan de abajo
  (v0.5 a v0.9 eran etapas de trabajo; se publican juntas como 0.5.0, con una sola edición de la
  Gaceta). `npm test` (10 archivos) OK y revisado en Chrome sin cabeza, escritorio y celular, es/en.
  Publicada (commit 4b5906e).

### Plan acordado (2026-12-22): v0.5 → v0.9, todo en UN solo push al final
El dueño aprobó todo; se desarrolla en orden y se publica junto cuando todo esté probado.
1. **v0.5 "Menos papel"** (los que juegan dicen que hay mucho texto): ficha con íconos arriba de cada
   documento (💰 😊 🏭 ⚡…) para decidir sin leer, cartas de 2–3 frases, nota de la secretaria en una
   línea, periódico con titular + una línea, tutorial con notas de 1–2 frases.
2. **v0.6 "Tierra"**: tipos de municipio sorteados (costero caribe, costero pacífico, valle andino
   sin mar, montaña/páramo con posible volcán ~15%, llanura, árido); el mar ya no sale siempre.
   Terrenos nuevos (playa, manglar, selva, páramo, desierto, volcán). Recursos que se agotan "a lo Age
   of Empires": bosque → aserradero (dinero, contamina, tala casillas; reforestar), cantera (abarata
   obras cercanas), mina que se agota, puerto pesquero, pozo petrolero, salinas, parque solar; vender
   sobrantes a los vecinos con los convenios. **Los vecinos cambian según la geografía** (decidido).
3. **v0.7 "Gestión del riesgo"**: desastres según la geografía (tsunami y huracán en costa, terremoto
   en montaña/Pacífico, erupción si hay volcán, vendaval/tornado en llanura, deslizamiento, sequía e
   incendio). **Frecuencia: más o menos 1 de cada 5 partidas** (decidido). Avisos previos (volcán con
   alertas, huracán con días de aviso), momento interactivo de mandar cuadrillas en el plano con reloj,
   prevención (bomberos, alerta temprana, diques, norma sismorresistente, seguro), reconstrucción con
   condiciones y sobres de contratistas. Un desastre no acaba la partida solo.
4. **v0.8 "Plan de Desarrollo"**: 3 promesas de campaña elegidas al empezar que cuentan al final,
   inauguraciones (cortar la cinta) y rueda de prensa con reloj en escándalos y desastres.
5. **v0.9 "Papeles"**: documentos falsos con inconsistencias visibles (sello, firma, fecha) y sesión
   del Concejo para lo grande.
**Hecho v0.5 "Menos papel"** (sin publicar):
- `ficha()` y `chip()` en views.js: tarjeta de archivo arriba de licencias, convenios, decretos,
  peticiones, sobres, salvamento y cartas con efectos.
  - Muestra lo que cuesta y lo que da en íconos: 💰 😊 🏭 ⚡ 🗑 👥 🤝 ⏳.
  - Verde ayuda, rojo cuesta.
  - En los convenios el color depende de la consecuencia: vender energía que no sobra sale en rojo.
  - Nunca revela lo oculto: la licencia dice "si el terreno es bueno".
  - `effectChips()` traduce cualquier efecto de applyEffects.
- Se quitaron:
  - El saludo, los párrafos de introducción y la lista de efectos de la licencia.
  - Los bloques "Si se aprueba / Si se rechaza": `approveText`/`rejectText` quedan como tooltip de la fila.
  - El memo de los convenios.
  - El concepto de Hacienda del salvamento.
- Las notas de los sobres son más cortas y la nota de la secretaria cabe en una línea (`.memo-line`).
- El periódico muestra 4 noticias y pliega el resto (casi nunca hay más de 4).
- La carta de bienvenida es más corta.
- El tutorial tiene 19 pasos, con el nuevo "La ficha" al llegar la licencia, y bajó de 602 a 353 palabras.
- El test de simulación exige ficha en todo documento de decisión.

**Hecho v0.6 "Tierra"** (sin publicar):
- Tipos de municipio en `js/data/biomes.js`: caribe, pacifico, andino, montana, llanura, arido.
  - `newGame` sortea uno con su propio Rng (`seed ^ 0xb10e`) y queda en `state.map.biome`.
  - `classic: true` (el tutorial) y las partidas viejas no tienen biome: plano de siempre, vecinos
    puerto/sierra/valle, sin obras ni terrenos nuevos. Todo lo nuevo pregunta por `state.map.biome`.
  - `generateMap(rng, null)` da exactamente el mismo plano de antes (comprobado en 300 semillas).
  - `newGame({ biome })` fuerza uno (tests, bot).
- Plano con biome: mar opcional (sin mar, los ríos salen por un borde: `tile.outflow`), valle con eje,
  meandros (seno alrededor de la línea nacimiento → salida), playa (con palmera), manglar, selva,
  páramo, desierto (cactus), volcán (no edificable, `map.volcano`), crudo (`tile.oil`, gota negra).
- Terrenos nuevos con `like` en terrain.js: para las obras de siempre la playa cuenta como llanura, la
  selva como bosque, etc. Reglas: `terrain` usa el "como cuenta", `real` el de verdad.
  Construir en páramo, manglar o selva cuesta aprobación (`PROTECTED` en buildings.js; el parque no).
- 6 obras con `geo: true` y `needs(map)`: aserradero, cantera (obras a ≤3 sectores −15%, chip en la
  licencia), muelle pesquero, pozo petrolero, salinas, parque solar. El puerto ahora tiene `needs` (mar).
- `js/resources.js`: el aserradero tala un bosque vecino al mes (30% + 15% por convenio; queda
  `logged`) y sin bosque no produce; mina y pozo tienen `reserve` en meses (los convenios la gastan
  más rápido) y agotados rinden 10% / 5%. Convenios de venta (vender_madera, _mineral, _crudo, _sal):
  cualquier vecino los ofrece si la obra funciona; solo pagan mientras funcione.
- Decreto `reforestacion` (Secretaría de Ambiente): con tierra talada, 2 sectores vuelven a ser bosque.
- Vecinos según la geografía (`BIOMES[b].neighbors(map)`); nuevos: llanero, minero, costero.
- Carta de bienvenida con una línea del tipo de municipio; título del plano con el tipo.
- Balance (bot sensato, normal, 24 meses, 200 partidas): caribe 44%, pacífico 47%, andino 41%,
  montaña 41%, llanos 38%, árido 46%. Para emparejar: el minero nos compra energía y el pozo quedó en
  contaminación 6 / aprobación −1.
- `tests/tierra.test.js`.

**Hecho v0.7 "Gestión del riesgo"** (sin publicar):
- `js/risk.js` (sin DOM): `planRisk` decide al crear la partida, con Rng propio (`seed ^ 0xd15a57e`),
  si habrá desastre (20%), cuál (según el tipo de municipio; con volcán, casi siempre erupción) y en
  qué mes (4 a meses−2). `state.risk.kinds` = lo posible aquí (para ofrecer prevención sin delatar).
  Con volcán y sin erupción, 35% de partidas tienen una falsa alarma amarilla.
- 9 desastres (`DISASTERS`): huracán, tsunami, terremoto, erupción, inundación, deslizamiento,
  incendio, vendaval, sequía. Cada uno: `warn` (meses de aviso), `guard` (prevención que reduce
  daños), `crew`, `area(map, rng)` (5 a 8 sectores de tierra).
- Alertas (doc `alert`): aprobar = plan de contingencia (cuesta; +1 cuadrilla y la mitad de los daños).
- El mes del desastre `startMonth` crea `state.emergency`; la interfaz abre el despacho (`showEmergency`
  en ui.js): tocar sectores (número rojo = personas) para mandar cuadrillas (2, +1 bomberos, +1 plan),
  con reloj que se apaga en Opciones (`settings.emergencyTimer`). `G.dispatchEmergency(state, picks)`
  aplica daños: obras dañadas (`b.damaged`, sin producir), damnificados, cultivos, bosque quemado.
  Si nadie despacha (tests, bots), `takeNext` la resuelve sin cuadrillas.
- Aprobación: inmediata y un modificador que dura hasta las elecciones (+2 si atendió ≥55% de la
  gente, hasta −3 si no). Nunca deja la aprobación en zona de revocatoria ni la caja en quiebra.
- Después llegan: ayuda de la Nación (doc `aid`; si hay sobres sin descubrir, la Contraloría abre
  investigación), plan de reconstrucción (doc `rebuild`, vuelve cada mes mientras haya obras dañadas;
  el seguro paga 60%) y un sobre `kickback` con `reconstruction: true`.
- Prevención: decretos `prep_bomberos`, `prep_alerta`, `prep_diques`, `prep_sismo`, `prep_seguro`
  (Oficina de Gestión del Riesgo), solo donde ese riesgo existe; efecto `prep` en applyEffects.
- Noticias que deja algo pasado durante el mes: `state.newsQueue` (lo consume simulateMonth).
- Balance (bot sensato, mismas partidas): sin desastre 44%, bien atendido 37%, sin cuadrillas ~25%.
- `tests/riesgo.test.js`; el bot despacha con `bestPicks` (policy.panic: no manda a nadie).

**Íconos propios** (pedido del dueño, sin publicar): `js/icons.js`, dibujados en código (trazo de tinta,
colores planos) en una cuadrícula de 24×24. Cada ícono es una lista `[d, relleno, grosor, trazo]`.
- `glyph(nombre o emoji)` da el SVG para el HTML; los emojis conocidos se traducen solos (`chip()` ya lo
  usa), y si no hay ícono sale el texto tal cual.
- `drawIcon(ctx, nombre, x, y, lado)` dibuja con Path2D en el plano (obras: `b_<tipo>`, en obra: `barrier`).
- Nombres: fichas (money, approval, trash...), obras `b_*`, tipos de municipio `m_*`, desastres `d_*`.
- Los `icon` emoji de data/ siguen como respaldo; el HTML usa `buildingIcon`, `biomeIcon`, `disasterIcon`.
- Para revisarlos se usó una galería `_icons.html` (ya borrada; se rehace en un minuto). Ícono nuevo = agregarlo aquí,
  no usar emojis sueltos en la interfaz.

**Hecho v0.8 "Plan de Desarrollo"** (sin publicar). Todo en `js/plan.js` (sin DOM), solo en partidas con
`state.plan` (las que tienen tipo de municipio); el tutorial y las partidas viejas no lo tienen.
- Promesas (`PROMISES`, 11): obras, aire, deuda, crecer, impuestos (bajarlos 10% sin subirlos nunca),
  luz, vecinos (convenios firmados), limpias (ningún sobre), verde (si hay páramo/manglar/selva/bosque),
  riesgo (2 medidas de prevención), barrios (peticiones aprobadas). Cada una: `goal(state)` (escala con
  la duración), `text(goal, l)`, `check(state, plan)` → `{ ok, now(l) }`, `when(state)` opcional.
  - `planOffer` sortea 6 con Rng propio (`seed ^ 0x9a1a5ed`); en el mes 1 llega el doc `plan` (después de
    la carta): se tocan 3 tarjetas (`doc.sel`) y se firma (solo sello de aprobar; `canApprove` exige 3).
  - `planMonth` anota apagones y la tarifa más alta; `planMidterm` saca la noticia de mitad de periodo.
  - En las elecciones (`checkEnd`), `planResult`: +2 por cumplida, −3 por incumplida (una sola vez).
  - Tablero: tarjeta "Promesas 2/3" que abre el panel (`planPanelHTML`); el final muestra cuáles.
  - Balance (bot, normal, 24 meses): sin plan 39–44%, promesas al azar igual, fáciles 46–49%,
    difíciles 31–38%. Escoger bien importa; escoger al azar no regala nada.
- Inauguraciones: la obra buena más cara que termina en el mes deja `state.ribbon`; el mes siguiente
  llega la invitación (doc `ribbon`, arriba de la bandeja). Asistir cuesta $2.000 y abre el minijuego
  (`showRibbon` en ui.js): las tijeras van y vienen, tocar sobre la marca dorada. `cut` 0..1:
  ≥0.8 perfecto (+2 y foto), ≥0.35 normal (+1), menos "las tijeras no cortaban" (+1, noticia chistosa).
  Sin reloj (Opciones) las tijeras se quedan quietas en el centro.
- Rueda de prensa: `queuePress(state, topic)` desde obra abandonada, crédito con financiera,
  investigación abierta, alerta ambiental (economy.js) y desastre (`dispatchEmergency`); gana el tema
  más grave y no se repite antes de 3 meses. El mes siguiente `startPress` arma 3 preguntas (periodista
  y medio al azar, respuestas barajadas): +1 convence, 0 pasa, −1 hunde; sin contestar a tiempo −1
  (`PRESS_SECONDS` 12, se apaga con el mismo interruptor de Opciones, ahora "Reloj en emergencias y
  prensa"). Respuestas `lie`: si hay sobres sin descubrir, mentir sube la corrupción 4 puntos.
  Nunca deja la aprobación en zona de revocatoria. Sin nadie que la dé (bots), `takeNext` la cancela: −1.
- Íconos nuevos: `scissors`, `mic`, `plan`. `tests/plan.test.js`. Se revisó con un harness `_v8.html` (ya borrado; ver sección 8)
  que arma la partida, la guarda y abre `index.html` en un iframe en el paso pedido.

**Hecho v0.9 "Papeles"** (sin publicar). Todo en `js/papers.js` (sin DOM), solo en partidas con
`state.papers` (`setupPapers`, Rng propio `seed ^ 0xc0c0a`: secretario de Hacienda departamental y
Concejo de 9).
- Cuentas de cobro (doc `invoice`, desde el mes 3, 30% de los meses): de un contratista, un vecino
  (`issuerCity`, no `city`, para que la vista no la tome por un convenio) o la Gobernación. 40% son
  falsas, con 2 pistas en fácil, 1–2 en normal y 1 en difícil: firma (otro nombre de pila, mismos
  apellidos), sello (nombre mal escrito; en fácil y normal, otra tinta), fecha imposible (31 de abril,
  30 de febrero…) y NIT (solo contratistas). `issuerOf` = lo de verdad; `shownOf` = lo que dice el papel.
  - Directorio (`directoryHTML`): botón en el tablero y en el escritorio cuando hay una cuenta.
  - Pagar una falsa: se pierde, −2, noticia y rueda de prensa `fraud`. Rechazarla: +1 y captura.
    Rechazar una de verdad: el mes siguiente llega el fallo del juzgado (carta con efectos: 125% y −1).
  - Balance (bot): sin papeles 47%, revisando 44%, pagando todo 38%, rechazando todo 35%.
- Concejo: obras desde `BIG` ($110.000 × costMult) y decretos que suben impuestos (`needsCouncil`).
  `decide('approve')` vota solo si nadie abrió la sesión (bots). En la interfaz (`showCouncil`), el
  hemiciclo muestra la postura de cada concejal (sí ≥ 0.62, no ≤ 0.38, indeciso en medio; depende de
  la aprobación, del partido y del proyecto). Con gobierno e independientes no decididos se puede hacer
  un trato ("mermelada": vota sí, +3 de corrupción); con la oposición no. Mayoría: 5. Negado = rechazado.
- Íconos nuevos: `directory`, `council`. `sealSVG` acepta el texto del centro.
- `tests/papeles.test.js`. Revisado con un harness `_v9.html` (ya borrado).

Cuidar en todas: partidas guardadas (lo nuevo solo en partidas nuevas), Villa del Ensayo igual para
todos, minijuegos usables con el dedo y reloj que se pueda apagar en Opciones, bot y es/en, Gaceta.

### Versión 0.6.0 "Banderas, países y ceremonias" (2026-12-24, lista para publicar)
- **País** (`js/data/countries.js`): co, mx, ar, cl, pe, es, us, br, eu (genérico). Se escoge en el
  inicio (`settings.country`) y se guarda en `state.country` (partidas viejas: sin country = Colombia).
  El tutorial siempre es Colombia. Cada país trae `inst` (capital, tasa de referencia, gobierno
  regional, entidades de control, concejo, NIT/RFC/CUIT..., predial, factura, "mermelada", membrete,
  regla de endeudamiento), moneda (`€` después del número en español; S/ y R$ antes) y biomas con
  nombre propio, sin páramo fuera de los Andes, Amazonía sin mar en Perú y Brasil y riesgos propios.
  El país vive en el módulo (como el idioma): lo fijan `newGame`, `withRng`, `startMonth`, `decide`,
  `endMonth` y en la interfaz `startWith`/`renderAll`/`showSetup`.
- **Nombres** (`js/data/names.js`): `CULTURES` co (las listas de siempre, idénticas), latam, rio, es,
  us, br, eu: nombres, apellidos, empresas, municipios, vecinos, bancos, prestamistas, lemas y medios.
- **Bandera** (`js/flags.js`): en el inicio solo se ve un resumen (bandera + escudo) y el botón
  "Personalizar bandera y escudo", que abre el editor en una ventana aparte (`.flag-dialog`, montada
  en `<body>` porque `.modal` tiene backdrop-filter; se cierra con Listo, clic afuera o Esc). El dueño
  pidió esto porque el inicio se veía muy cargado. Junto a "País" va una nota de para qué sirve.
  El editor: 2–3 colores de una paleta de 12 (el "+" agrega el
  tercero de una vez), 13 diseños (`LAYOUTS`: franjas, verticales, franja ancha, palo ancho, diagonal,
  triángulo, cruz nórdica, cruz, aspa, cantón, cuartelada, disco, borde; cada uno sirve con 2 o 3
  colores y dice dónde va el escudo) y el escudo del municipio entre 8 (`crestChoices`, con dado), con
  o sin él en la bandera (va con cualquier diseño). Se guarda `state.flag` (colores), `state.flagLayout`
  y `state.flagCrest`; el escudo escogido entra a `newGame` como `options.crest` (forma, partición,
  figuras, corona: `crestDesign`) sin gastar números del sorteo, y se tiñe con la bandera. `normFlag`
  lee el viejo `layout: 'crest'` como franjas + escudo. En el despacho la bandera colgada muestra el
  diseño real girado (un `<pattern>` con `flagBody`).
- **Nombre del alcalde** (opcional, `state.mayorName`): campo en el inicio, **vacío por defecto** (el
  dueño no quiere uno sorteado) con el texto de ayuda "Nombre del alcalde/de la alcaldesa (opcional)".
  El dado pone uno de la cultura del país y del género del trato; solo si el nombre es el del dado se
  vuelve a sortear al cambiar el trato o el país. Lo que escriba el jugador no se toca. Sale en el saludo de las cartas y sobres (`honor()` en views.js: "Señor Alcalde
  X" / "Mayor X"), en el "Para:" de los memorandos, en la carta de bienvenida, en la posesión, en la
  medalla y en el final. Vacío o partidas viejas = "Señor Alcalde" a secas. **No se manda a la
  analítica.** El trato arranca siempre en "Señor Alcalde" (el primero de la fila).
- **Teléfono** (`updatePhone`/`answerPhone` en ui.js): el teléfono del despacho, el botón de bancos y la
  tarjeta de Deuda abren la misma ventana de bancos. Desde la v0.6.0 el teléfono timbra (3 timbres, luego
  solo vibra; el botón de bancos lleva un punto rojo) cuando hay en la bandeja una oferta de crédito o un
  plan de salvamento sin contestar (`doc.called`). Contestar (teléfono o botón) muestra un aviso con quién
  llama y nada más: la oferta sigue siendo un documento con letra pequeña. No suena en el recorrido.
- **Gaceta**: al llegar una versión nueva se ven solo sus notas y un botón "Ver ediciones anteriores";
  con varias ediciones hay un índice por versión arriba. Desde Opciones → Novedades se ven todas.
- **Cinemáticas** (`js/cinema.js` + `playScene` en ui.js): posesión (al empezar, no en el tutorial),
  investigación (cuando se abre una: `state.scenes`), y los finales prison, prison_later, removal,
  bankruptcy, recall, election_loss, election_win (una vez: `state.status.scene`). Truco del marco: un
  `<svg>` interno con `overflow=hidden` para que nada se salga a las franjas negras. Con movimiento
  reducido se ve el último cuadro (`.still`). Botón Saltar → Continuar; la música baja mientras tanto.
  Sonidos nuevos en sfx.js: applause, cheer, chant, shutter, thud, clang, step, keys, knock, clatter,
  creak, tick, firework.
- **Prensa**: franja de periodistas con micrófonos y flashes encima de cada pregunta.
- **Fe de erratas**: energía "demanda / producción" como la basura; la basura dice "Sobran X t" y el
  tooltip explica el vertedero viejo y los meses que le quedan.
- Balance (bot, mismo bioma): los países quedan parejos; la diferencia entre países es casi toda el
  bioma que sale. `tests/paises.test.js` (11.º archivo) lo vigila (máx. 25 puntos de diferencia).
- Revisado en Chrome sin cabeza (escritorio y celular, es/en) con harnesses temporales ya borrados.
- Publicado: repo `github.com/estebanfajardom/city-hall` (rama `main`) conectado a Vercel (preset
  "Other", sin build; cada push a `main` despliega solo).
- Analítica (las dos se cargan en `index.html` solo fuera de localhost/file:, así no contamos pruebas):
  - Vercel Web Analytics: visitas, sin cookies. Activada en Vercel → proyecto → Analytics.
  - Google Analytics 4, ID `G-6BHPSPFECY` (flujo "City Hall web" en la cuenta personal del dueño).
    Eventos en `js/analytics.js` (`track()` no hace nada si `gtag` no existe, o sea en local y en los
    tests): `game_start` {difficulty, months, lang, tutorial}, `game_resume`, `tutorial_end`
    {result: done|skip, step}, `month_end` {difficulty, month, approval}, `loan_taken` {bank_type,
    term}, `game_end` {result, cause, difficulty, months, month}, `language_change`. `cause` sale de
    `state.status.cause` (bankruptcy | recall | election_win | election_loss | removal | prison |
    prison_later); `bribe` {kind, accepted} (v0.5); `endCause()` lo deduce
    en partidas viejas que no lo traen. **Nunca mandar el nombre del municipio ni nada personal.**
  - Aviso: el dueño eligió una nota sencilla (sin banner de consentimiento): `privacyHTML()` en la
    pantalla de inicio y en Opciones. Si cambia lo que se mide, actualizar esa nota.
- Pendiente: feedback del dueño y de quienes lo prueben (también en celular); dominio propio si gusta;
  botón de donaciones.
- Ideas: asesores con opiniones contradictorias, clima por
  temporada, más vecinos y convenios (agua, alimentos, turismo), ilustraciones propias de las obras en
  lugar de emojis, reloj por día (presión de tiempo), pantalla de estadísticas al final.
