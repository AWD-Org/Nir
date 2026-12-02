Nir es la tarjeta NFC que vive en la mesa o en el mostrador de un negocio: el cliente acerca el celular y ve la carta, deja su reseña, entra al Wi-Fi o sigue sus redes. El nombre viene de *near* ("cerca"), de *Near-Field Communication*. Todo el sistema cuenta esa idea: **dos cosas que se acercan**, una tarjeta y un punto.

Sirve para restaurantes, bares, cafeterías, panaderías y cualquier local con mesa o mostrador. Por eso el sistema no habla de comida: habla del gesto de acercar.

## Personalidad

- **Cercano**: habla de tú, como el dueño del local. Nada de "soluciones" ni "plataforma".
- **Ágil**: frases cortas, una idea por bloque, el verbo primero ("Cambia el precio", "Acerca el celular").
- **Claro**: cada pantalla dice qué pasa y qué sigue; los números se ven completos.

## Voz y texto

- Español de México, de tú. Mayúscula solo al inicio y en nombres propios; nunca títulos en mayúsculas.
- Botones con la acción y su resultado: "Guardar precio", "Pedir mi kit", "Entrar con Google". Nunca "Enviar" ni "Saber más".
- Estados en palabras, no solo en color: "Agotado", "Activa", "Por vencer".
- Sin emojis, sin signos de exclamación en el panel. Uno como máximo en la landing.
- Sin subtítulos decorativos en mayúsculas sobre los títulos ni numeración 01, 02, 03.
- Pie de todas las páginas públicas: "Hecho con Nir, un producto de AMOXTLI®". El de la landing y el panel: "Nir es un producto de AMOXTLI®".

## Logo

- **Logotipo**: `nir` en minúsculas, Archivo expandida extra negra, con el punto de la i en `jitomate`. El punto es el toque: siempre jitomate, nunca del color del texto. Archivos: `nir-wordmark.svg` sobre fondos claros (tinta `#141210`), `nir-wordmark-papel.svg` sobre fondos oscuros o cobalto (blanco).
- **Isotipo, la ficha**: una tarjeta `cobalto` con una mordida en la esquina y el punto `jitomate` dentro de la mordida, casi tocándola. Se usa solo donde no cabe el logotipo: favicon, ícono de app, avatar de redes, sello en la tarjeta impresa. `nir-mark.svg` (cobalto) y `nir-mark-papel.svg` (blanca); `nir-icono-app.svg` es la ficha blanca sobre un cuadrado cobalto para íconos de iOS y Android.
- Nunca se ponen juntos isotipo y logotipo: tendrían dos puntos. Se usa uno u otro.
- Espacio libre alrededor: la altura de la "n". Tamaño mínimo del logotipo: 20px de alto en pantalla, 8mm impreso.
- No se gira, no se le cambia el color al punto, no se le pone sombra ni contorno, no se escribe en mayúsculas.

## Color

La marca se arma con **bloques de color por pares**: un fondo profundo con un color vivo encima para el texto y las figuras. Todos salen del logo.

| Bloque | Fondo | Encima | Dónde |
|---|---|---|---|
| Tinta | `bloque-tinta` | blanco para texto, `jitomate` para figuras | Titular de la landing, pie |
| Cobalto | `cobalto` | `maiz` | Paso "Acercan el celular", bloque del panel |
| Petróleo | `petroleo` | `agua` | Paso "Ven todo en un toque" |
| Jitomate | `jitomate` | `on-jitomate` (tinta) | Paso "Tú lo cambias", invitación a pedir el kit |
| Maíz | `maiz` | `on-maiz` (tinta) | "Tu página, con tus colores" |

- Los bloques solo viven en la landing, la pantalla de acceso, los estados vacíos y el material impreso. Nunca dos bloques del mismo color seguidos.
- El panel de trabajo es sobrio: `papel-2` de fondo, tarjetas en `papel-3`, texto `tinta` y `cobalto` para la acción, la selección y el foco. Un solo `btn-primario` por pantalla.
- `jitomate` es el punto del toque: el punto del logo, la estrella del recomendado y un solo acento por pantalla en el panel. Nunca texto sobre `papel`.
- `maiz` en el panel es resaltador: marca unos segundos un precio recién guardado.
- Estados: `ok`, `aviso` y `error` siempre con palabra o ícono y su `-tinte` de fondo.
- Las páginas públicas de cada negocio no usan esta paleta: el negocio elige su plantilla y sus colores.
- El tema oscuro del panel es la misma idea de noche: `papel` casi negro y `cobalto` aclarado para que se lea como texto.

## Tipografía

- Una familia, **Archivo** (Google Fonts, variable en ancho y peso), en dos anchos: **expandida al 125%** para `display-xl`, `display-l` y `display-m`, que dan la voz de la marca; **normal** para todo lo demás.
- **IBM Plex Mono** solo para cifras: `precio`, `cifra-l`, `folio`. Los precios siempre en mono para que alineen.
- Títulos de pantalla en `display-m`; títulos de tarjeta en `titulo`; texto en `cuerpo`; nada por debajo de `nota` (13px).

## Forma y espacio

- Radios: `radius-m` en botones, campos y tarjetas; `radius-l` en hojas, diálogos y la ficha; `radius-s` en chips e insignias. Nada de píldoras salvo interruptores y el punto.
- Retícula de 4px: `space-4` de margen en celular, `space-6` dentro de tarjetas, `space-12` entre secciones del panel, `space-24` en la landing.
- Bordes antes que sombras: tarjetas con `linea` y `sombra-1`; solo lo que flota (hojas, diálogos, la ficha) lleva `sombra-2`.
- Bloques de marca con radio de 28px y 16px de separación entre ellos; botones de marca (landing) en píldora, botones del panel con `radius-m`.

## Figuras

Las figuras geométricas son parte de la marca, siempre dibujadas con los radios del sistema y en el color vivo del bloque: la ficha con su mordida, el punto, los anillos del campo, círculos, bloques redondeados y barras redondeadas. Una figura por bloque, del lado contrario al texto y sin cruzarlo.

## Elemento firma: el campo

Anillos concéntricos muy tenues (`cobalto` al 16%) que salen del punto del toque, como la señal de la tarjeta. Se usan en tres lugares: el titular de la landing, la pantalla de acceso y el bloque "Tu enlace" del panel. Siempre detrás del contenido, nunca cruzando texto, y quietos con "reducir movimiento".

## Movimiento

- Funcional en el panel: confirmar un guardado (el precio se resalta en `maiz` y se apaga), abrir y cerrar hojas, cambiar de estado.
- En la landing, un solo gesto narrativo: el celular se acerca a la ficha y la carta aparece. Nada más se anima solo.
- Duraciones de 150 a 300ms, curva `cubic-bezier(.2,.8,.2,1)`. Con "reducir movimiento", todo llega a su estado final sin animar.

## Íconos

Lucide, trazo de 1.75px, 18 o 20px, en `tinta-2` y `tinta` al estar activos. Sin íconos dentro de círculos de color ni emojis.

## Accesibilidad

- Texto con contraste de 4.5:1 o más en ambos temas (verificado en `tokens.json`).
- Anillo de foco de 2px en `foco` con 2px de separación en todo lo que se puede tocar.
- Áreas táctiles de 44px como mínimo.
