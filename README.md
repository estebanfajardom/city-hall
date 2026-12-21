# City Hall — Despacho del Alcalde

Simulador de ciudad visto desde la silla del alcalde. No se construye a mano: a su escritorio llegan
sobres de manila, cartas lacradas, carpetas y peticiones escritas a mano, y usted los **aprueba**, los
**rechaza**, manda una **contraoferta** o **reubica** la obra en el plano. Cada decisión tiene pros y
contras, y la geografía del municipio (río, mar, montaña, humedales, yacimientos) puede volver una obra
un éxito o un desastre. Si falta plata, levante el teléfono: los bancos compiten por prestarle.

Disponible en **español e inglés** (selector en la pantalla de inicio y en Opciones; se puede cambiar
en plena partida). *Available in Spanish and English.*

Hecho con HTML, CSS y JavaScript puro. No usa motor, ni frameworks, ni paso de compilación, ni
archivos de imagen o audio: el despacho, los escudos y la música se generan en el navegador.

## Cómo correrlo

Los módulos de JavaScript (`import`) no funcionan si abre `index.html` con doble clic, así que hace
falta un servidor local:

- **VS Code**: extensión *Live Server*, clic derecho sobre `index.html` → *Open with Live Server*.
- **Terminal**: `npm start` y abra http://localhost:5173 (o `python -m http.server 5173`).

La partida y las opciones se guardan solas en el navegador.

## Cómo se juega

1. Elija idioma, municipio (o 🎲), trato, **duración** (1 a 4 años) y **dificultad** (Tranquilo a
   Pesadilla). La primera vez, deje activado el **recorrido guiado**: le muestran el despacho paso a paso.
2. Tome un sobre de la **bandeja de entrada**: se abre sobre el escritorio.
3. Cruce el documento con el **plano** de 12×12, distinto en cada partida (los contratistas a veces
   mienten en el estudio de suelos).
4. Selle **APROBADO** o **RECHAZADO**; en licencias y convenios puede mandar **contraoferta** (responden
   el mes siguiente) y las obras se pueden **reubicar**.
5. ¿Sin plata? El **teléfono** (o 🏦) abre la Oficina de Crédito Público: compare tasa, cuota, plazo,
   comisión y costo total entre seis bancos, y cuide el semáforo de endeudamiento.
6. Con la bandeja vacía, **firme el cierre del mes** y lea el periódico.
7. Al final del periodo gana si la aprobación llega a la meta de su dificultad. Si la caja se hunde o
   la aprobación se desploma, lo sacan antes.

⚙ Opciones: idioma, música y efectos (con volumen), tamaño de letra, reducir animaciones y repetir el
recorrido guiado.
Funciona en celular (el plano se abre con 🗺).

## Pruebas

`npm test` juega 400 partidas automáticas (todas las dificultades y duraciones, con créditos) y
verifica que nada se rompa: cuentas, tablas de amortización, tope de usura, mapas y guardado. También
dibuja miles de documentos y pantallas en los dos idiomas y revisa que no quede nada sin traducir.

## Agregar contenido

- **Obra nueva**: `js/data/buildings.js`. **Decreto o petición**: `js/data/policies.js`.
- **Tipo de vecino o convenio**: `js/data/cities.js`. **Banco**: `js/data/banks.js`.
- Todo texto va en los dos idiomas: `{ es: '...', en: '...' }` en los datos y `T('...', '...')` en las
  plantillas (ver `js/i18n.js`).
- **Nombres**: `js/data/names.js`. **Dificultades**: `js/data/difficulty.js`. **Balance**: `TUNING` en `js/economy.js`.

Contexto completo del proyecto (para personas y asistentes de código): [AGENTS.md](AGENTS.md).

## Créditos

Creado por **Esteban Fajardo**. Versión en `js/version.js`.

Fuentes de Google Fonts autoalojadas (Special Elite, Caveat, Pinyon Script, Mrs Saint Delafield,
UnifrakturMaguntia, Cormorant Garamond), con sus licencias en `assets/fonts/`.
