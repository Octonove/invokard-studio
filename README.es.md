# Invokard Studio

*Read this in English: [README.md](README.md).*

**¿Trescientos euros por un punto?** Una clienta pide explicaciones. El diseñador coge el micro. Tú puedes cambiar la factura, las voces y cada réplica en la edición gratuita.

[![Gallos de Tinta. El diseñador y la clienta se enfrentan en la barra de La Yema. Ver el vídeo con sonido.](examples/gallos/gallos-de-tinta.jpg)](examples/gallos/gallos-de-tinta.mp4)

[**Ver Clásica con sonido · 12,32 s**](examples/gallos/gallos-de-tinta.mp4) · [Editar la escena](skills/invokard-studio/assets/examples/gallos/clasica.json) · [Guía y plantilla ligera](examples/gallos/) · [Ver Studio Pro](#invokard-studio-pro)

## Gallos de Tinta con la edición gratuita

El ejemplo incluye las dos figuras vectoriales originales de **Clásica**, el bar, la factura y los cambios de plano de las cuatro primeras réplicas. Prueba a cambiar los 300 € por 450 € en el guion. El programa dibuja cada fotograma en tu equipo.

Desde la raíz del repositorio, con Python 3.10 o posterior y FFmpeg instalado

```bash
python -m pip install -r requirements.txt pycairo
python skills/invokard-studio/scripts/gallos.py --classic --width 1920 -o demo.mp4
```

El render sale sin sonido. Añade `--audio voz.wav` para animar la boca con tu grabación. La muestra incluye «Veinte euritos». **Música y voces generadas con Suno**. El vídeo y la grabación quedan [fuera de la licencia MIT del código](MEDIA_LICENSE.md). La pista no se distribuye por separado.

## Más ejemplos gratuitos

[![Un dinosaurio de plastilina, un puerto de papel y una ciudad de neón bajo la lluvia.](examples/showcase.gif)](https://nomteck.com/es#demos)

**Vídeos completos y prompts** · [Dinosaurio de plastilina](https://nomteck.com/es/demos/dino) · [Puerto de papel](https://nomteck.com/es/demos/paper) · [Ciudad de neón](https://nomteck.com/es/demos/neon) · [Git en 3D](https://nomteck.com/es/demos/city)

[Renderiza el puerto desde el código](examples/styles/paper/) con la escena incluida y sin descargar imágenes externas.

Creado por **Antonio José Bergoños (Octonove)**. El código y la documentación se publican con licencia MIT; conserva el aviso de autoría al reutilizarlos. Los medios de los ejemplos tienen derechos separados: [MEDIA_LICENSE.md](MEDIA_LICENSE.md).

Si te ahorra una sesión de montaje, [invítame a una Paulaner](https://www.paypal.com/donate/?business=stradoxx%40gmail.com&no_recurring=0&currency_code=EUR&item_name=Support%20Invokard%20Studio). El motor de reels funciona igual de bien sin cerveza.

**Vídeos hechos con código por tu agente de programación: reels que parecen editados y animaciones que parecen
diseñadas.** Una skill para Claude Code, Codex, Antigravity, Gemini CLI y Cursor con dos motores. El motor de
**montaje** (Python) compone cada fotograma de un reel: subtítulos palabra a palabra con la palabra clave resaltada,
titulares y píldoras animadas, gráficas, cortinillas de antes y después, cortes a tiempo con la música, tarjetas de
cierre y una mezcla de audio bien hecha. El motor de **animación** (React dibujado en un navegador sin ventana y
codificado con ffmpeg) dibuja lo que se diseña en vez de grabarse: tipografía en movimiento, anuncios animados, un
producto en 3D, física, partículas. Un mismo script puede usar los dos. Trae imágenes y clips de Magnific (o de
cualquier otro proveedor), el metraje del propio cliente, una canción y su portada, o nada.

**Instalar en Claude Code** (dos comandos, [detalles](#instalar)):

```bash
claude plugin marketplace add Octonove/invokard-studio
claude plugin install invokard-studio@invokard-studio
```

| Metraje del cliente, cortado al ritmo | Ilustraciones + voz + gráfica | Una canción y su portada |
|:---:|:---:|:---:|
| ![Schippers](examples/schippers/preview.gif) | ![Ekilib](examples/ekilib/preview.gif) | ![Maemuki](examples/maemuki/preview.gif) |
| [Schippers New Zealand](examples/schippers/) · 31 s · 34 clips de móvil, sin locución, el guion del cliente en pantalla, una cortinilla sobre el logo, todo sobre una rejilla de 115 BPM. Cero créditos en vídeo. | [Ekilib](examples/ekilib/) · 45 s · nueve frases de locución, trece ilustraciones al estilo del cliente, una tarjeta de glucosa animada, una lista numerada, un morph. | [Maemuki](examples/maemuki/) · 20 s · el estribillo transcrito en local y ajustado a la letra; una panorámica sobre la portada. Cero créditos. |

Un cuarto conjunto, tres reels de prompts para [Simplifica con IA](examples/simplificaconia/), enseña el cierre
«Comenta PALABRA» y las píldoras de sección (hechos con la versión anterior del motor; no incluyen script). De los
otros tres, el `reel.py` que los produjo va dentro de la skill (`skills/invokard-studio/assets/examples/`), para que
el agente lo lea antes de escribir el suyo: ese fichero *es* el montaje.

**Dibujado con código** — el motor de animación ([cuatro anuncios animados](examples/animation/) y
[un reel que usa los dos motores](examples/animated-reel/)):

| Un personaje | Un producto en 3D | Física | Partículas | Montaje + animación |
|:---:|:---:|:---:|:---:|:---:|
| ![Zorro](examples/animation/mascota.gif) | ![Lata](examples/animation/producto3d.gif) | ![Fruta](examples/animation/fisica.gif) | ![Partículas](examples/animation/particulas.gif) | ![Reel animado](examples/animated-reel/preview.gif) |
| Un zorro entra con una pila de libros, casi la tira y enseña la oferta. SVG. | Una lata con gotas de condensación gira en un plató. three.js, texturas dibujadas con código. | La fruta cae, rebota en las letras y llena una caja. planck.js. | Miles de puntos de luz escriben dos mensajes y el nombre de la tienda. Canvas 2D. | Subtítulos sobre la voz, un titular y unos contadores dibujados sobre el montaje y un cierre dibujado. |

**Cuatro estilos visuales** — con un import, una escena 3D sale con un acabado completo
([references/styles.md](skills/invokard-studio/references/styles.md), demos en [examples/styles/](examples/styles/)):

| Papel | Plastilina | Neón | Acuarela |
|:---:|:---:|:---:|:---:|
| ![Papel](examples/styles/paper/preview.gif) | ![Plastilina](examples/styles/clay/preview.gif) | ![Neón](examples/styles/neon/preview.gif) | ![Acuarela](examples/styles/watercolor/preview.gif) |
| Cartulina que se despliega de un libro pop-up: grano, cantos más oscuros, sombras suaves de color y desenfoque de maqueta. | Plastilina en stop motion: huellas y marcas de herramienta, aplastar y estirar, movimiento a pasos. | Tubos de cristal que dibuja una chispa, letras que se encienden una a una y reflejos en el suelo mojado. | Aguadas que florecen en papel de grano, pigmento acumulado en los bordes y un paisaje que se pinta solo. |

Cada estilo acepta también tu logotipo y las fotos de tus productos (PNG, JPG, WebP o SVG): impresos en cartulina,
modelados en plastilina, doblados en tubo de neón o pintados ([demo](examples/styles/pictures/)).

## Invokard Studio Pro

[![Un frasco entre pétalos, una cámara bajo luz roja y una caja de helados de mango. Ver el reel de 28 segundos de Invokard Studio Pro.](examples/studio-2.jpg)](https://simplificaconia.com/invokard-studio-2/)

**Invokard Studio** es el motor gratuito de este repositorio, con licencia MIT. **Invokard Studio Pro** es un editor visual para Windows 11 x64. Se vende por separado y cuesta **22 € en un pago único**. Incluye 43 estilos, cuatro campañas editables y tres plantillas de anuncio de producto.

### Gallos de Tinta y Titanic

| [Serigrafía 2D](https://nomteck.com/art/gallos-tinta-pro.mp4?v=31) | [Taberna 3D](https://nomteck.com/art/gallos-tinta-taberna.mp4?v=31) | [Titanic · Cine 3D](https://nomteck.com/art/titanic-cine-3d.mp4?v=31) |
|---|---|---|
| [![Serigrafía](https://nomteck.com/art/gallos-tinta-pro.webp?v=31)](https://nomteck.com/art/gallos-tinta-pro.mp4?v=31) | [![Taberna](https://nomteck.com/art/gallos-tinta-taberna.webp?v=31)](https://nomteck.com/art/gallos-tinta-taberna.mp4?v=31) | [![Titanic](https://nomteck.com/art/titanic-cine-3d.webp?v=31)](https://nomteck.com/art/titanic-cine-3d.mp4?v=31) |

[Compara los tres estilos](https://simplificaconia.com/invokard-studio-2/#gallos-de-tinta) con las mismas voces. La [Clásica 2D](https://nomteck.com/art/gallos-tinta-2d.mp4?v=31) se puede editar gratis arriba. Serigrafía y Taberna 3D son las otras dos versiones de la escena. «Veinte euritos» lleva música y voces generadas con Suno.

[Rodaje con Studio Pro](https://simplificaconia.com/invokard-studio-2/#rodaje) · El vídeo de Titanic muestra el trabajo de cámara en una escena 3D.

### Del dibujo a la animación 3D

<a href="https://nomteck.com/es/tools/invokard-studio#studio-pro"><img src="https://nomteck.com/media/studio-entrevista-sync40.jpg" alt="Ver La entrevista con el dragón y la pastelera" width="185"></a> <a href="https://nomteck.com/es/tools/invokard-studio#vox-07"><img src="https://nomteck.com/media/studio-vox07.jpg" alt="Ver VOX-07 con Pip y Moss" width="185"></a>

[**La entrevista · 22 s**](https://nomteck.com/es/tools/invokard-studio#studio-pro) · Un dragón busca trabajo en una pastelería. Para los siete planos usé tres dibujos, retoqué el movimiento de los labios a mano y añadí montaje, música y subtítulos.

[**VOX-07 · 17 s**](https://nomteck.com/es/tools/invokard-studio#vox-07) · Pip pulsa el único botón que no debía tocar. Modelé los dos robots en Blender y animé sus bocas con once grabaciones. El corto está en inglés. Studio Pro 4.2 genera curvas independientes para la boca de cada personaje. Tú las conectas a tu modelo 3D. Los robots y la cabina son diseños propios.

En la versión actual, **Cartoon** detecta y sigue dos bocas en el mismo plano. Puedes grabar una pregunta y una respuesta en español o inglés y probar otra entonación sin repetir el rodaje.

[Ver requisitos y comprar Studio Pro](https://simplificaconia.com/invokard-studio-2/#comprar)

El instalador de Pro descarga [Wan 2.2 TI2V 5B de Wan-AI](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B-Diffusers) por separado (Apache 2.0, 34,2 GB). Los módulos de voz y detección de boca añaden unos 1,73 GB. Para animar en local necesitas una NVIDIA compatible con BF16 y CUDA 12.8. Reserva 58 GB adicionales. Probado con una RTX 3090 de 24 GB.

- [Compara las fotos con los tres anuncios terminados](https://simplificaconia.com/invokard-studio-2/#ejemplos). Cada foto simulada de móvil se convierte en cuatro planos. Cambia la imagen y los rótulos en el editor. Para trabajar en 3D, elige la instalación completa de Pro. El instalador prepara Blender automáticamente. Los auriculares y el perfume del reel se modelaron a medida.
- [Escucha dos bandas sonoras para la misma escena](https://simplificaconia.com/invokard-studio-2/#sonido). Las cinco pistas instrumentales y las tres de efectos funcionan sin GPU. Para generar otras en local, el asistente opcional prepara ACE-Step y MOSS en equipos con NVIDIA compatible. Los modelos se descargan aparte.
- [Mira las animaciones Surco y Faro Sur](https://simplificaconia.com/invokard-studio-2/#animaciones). Puedes importar tu locución en WAV o MP3. Las voces del reel se generaron con Magnific, un servicio externo opcional que puede consumir créditos.

[Compara las dos ediciones y consulta los requisitos](https://simplificaconia.com/invokard-studio-2/#ediciones). La guía explica cómo trabajar con Codex, Claude Code y Antigravity. Con las dos ediciones puedes crear vídeos para clientes.

## Cómo funciona

```
   guion ──▶ voz (un fichero por frase) ──▶ subtítulos palabra a palabra ──▶ cada corte = el tiempo de una palabra
   imágenes (IA, con referencia de estilo) ──▶ previsualizar el montaje en fijo ──▶ clips solo para los planos con movimiento
   clips del cliente ──▶ hojas de contactos ──▶ extraer tramos ──▶ rejilla de beats ──▶ cortinilla ──▶ tarjeta en el golpe final
   canción / locución grabada ──▶ align.py (faster-whisper) ──▶ subtítulos desde palabras con tiempo
                                        │
                              reel.py  ─┴─▶  reelkit: fotogramas con Pillow ──▶ ffmpeg h264 + mezcla ──▶ out/reel.mp4 + portada
                                 ▲
   animación (src/index.jsx) ──▶ React fotograma a fotograma en Chrome/Edge ──▶ MP4, o fotogramas transparentes sobre el montaje
```

El agente escribe `reel.py` (entre 60 y 150 líneas que describen planos, capas, voz y efectos), lo previsualiza como
hoja de contactos, lo corrige y lo renderiza. La skill (`skills/invokard-studio/SKILL.md`) es el método: qué generar y
en qué orden, cómo medir los tiempos, qué comprobar, qué cuesta cada cosa y qué no hacer. Sale de trabajo entregado a
clientes, no de una demo. Los reels son 9:16 por defecto; el mismo motor renderiza 16:9 y 1:1
([formatos](#formatos-916-169-11)).

## Instalar

### Claude Code: como plugin

```bash
claude plugin marketplace add Octonove/invokard-studio
claude plugin install invokard-studio@invokard-studio
```

Después pide un reel o una animación, o escribe `/invokard-studio`. `claude plugin update invokard-studio@invokard-studio`
trae la última versión y `claude plugin uninstall invokard-studio@invokard-studio` lo quita. Para probarlo en una sola
sesión sin instalar nada: clona el repositorio y ejecuta `claude --plugin-dir ./invokard-studio`. El agente sigue
necesitando Python y ffmpeg en el equipo (abajo); la primera vez que dibuja una animación ejecuta `npm install` en la
carpeta `animation/` de la skill (Node.js 18+).

### Modo sin conexión: Invokard Studio Local

[Invokard Studio Local](https://github.com/Octonove/invokard-studio-local) es el modo sin conexión de Invokard Studio.
Los mismos dos motores y los cuatro estilos trabajan con tus archivos y quince tipografías incluidas, y nada sale de tu
ordenador. Se genera desde este repositorio (`python local-plugin/build.py <carpeta>`) y se instala igual:
`claude plugin marketplace add Octonove/invokard-studio-local` y después
`claude plugin install invokard-studio-local@invokard-studio-local`.

### Cualquier agente: con el instalador

Necesitas **Python 3.10 o posterior** y **ffmpeg** (trae ffprobe) en el PATH; **Node.js 18+** para la animación dibujada.

| | ffmpeg | Python |
|---|---|---|
| Windows | `winget install Gyan.FFmpeg` y abre una terminal nueva | python.org o `winget install Python.Python.3.13` |
| macOS | `brew install ffmpeg` | `brew install python` |
| Linux | `sudo apt install ffmpeg` (o el paquete de tu distribución) | suele venir instalado |

```bash
git clone https://github.com/Octonove/invokard-studio.git
cd invokard-studio
python -m venv .venv                     # un entorno propio: Ubuntu 23.04+, Debian 12 y Homebrew no dejan instalar con pip global
source .venv/bin/activate                # Windows: .venv\Scripts\activate
python -m pip install -r requirements.txt
python install.py doctor                 # ffmpeg, paquetes, fuentes, claves (solo el nombre), agentes: cada línea debe salir ok o --
python install.py                        # instala la skill en Claude Code / Codex / Antigravity / Gemini CLI / Cursor / Windsurf
```

| Agente | Dónde queda la skill | Cómo se invoca |
|---|---|---|
| Claude Code | `~/.claude/skills/invokard-studio` | pide un reel; o `/invokard-studio` |
| Codex CLI / app | `~/.codex/skills/invokard-studio` y `~/.agents/skills/` | `$invokard-studio hazme un reel de 30 s con estos clips` |
| Antigravity | `~/.gemini/config/skills/invokard-studio` | `/invokard-studio` |
| Gemini CLI | `~/.gemini/skills/invokard-studio` | `/invokard-studio` o pídelo |
| Cursor | `~/.cursor/skills/invokard-studio` | pídelo; Cursor lee también las carpetas de Claude y Codex |
| Windsurf | `~/.codeium/windsurf/skills/invokard-studio` | pídelo |

`python install.py --project .` la instala en el proyecto actual (`.agents/skills`, `.claude/skills`…) para que un
equipo la comparta por git. `--link` usa un enlace simbólico o junction: lo que edites en este repo se aplica al
momento. `--agents codex,cursor` limita los destinos. `python install.py uninstall` quita lo instalado.

Opcional: `python -m pip install -r requirements-align.txt` (faster-whisper) para subtítulos a partir de una locución
grabada o una canción. Para la animación dibujada: `cd skills/invokard-studio/animation && npm install` (unos 120 MB;
usa el Chrome o el Edge que ya tienes, así que no descarga ningún navegador) y después `node cli.mjs doctor`.

## Dibujar animaciones con código

El motor de animación dibuja componentes de React fotograma a fotograma: cada fotograma se calcula a partir de su
número, así que muelles, curvas, física y partículas salen exactamente igual en cada render, en cualquier orden y en
varias pestañas del navegador a la vez. Un proyecto de animación es una carpeta con `src/index.jsx`:

```jsx
import {AbsoluteFill, Composition, registerRoot, spring, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {loadFont} from 'invokard-studio/google-fonts/Outfit';
const {fontFamily} = loadFont('normal', {weights: ['800']});

const Titulo = ({texto}) => {
  const frame = useCurrentFrame(), {fps} = useVideoConfig();
  return <AbsoluteFill style={{background: '#1E3A5F', alignItems: 'center', justifyContent: 'center'}}>
    <div style={{fontFamily, fontSize: 140, color: '#fff', transform: `scale(${spring({frame, fps})})`}}>{texto}</div>
  </AbsoluteFill>;
};
registerRoot(() => <Composition id="Titulo" component={Titulo} width={1080} height={1920} fps={30} durationInFrames={90} defaultProps={{texto: 'Hola'}} />);
```

```bash
node skills/invokard-studio/animation/cli.mjs still  src/index.jsx Titulo out/titulo.png --frame 45
node skills/invokard-studio/animation/cli.mjs render src/index.jsx Titulo out/titulo.mp4 --props '{"texto":"Hola"}'
node skills/invokard-studio/animation/cli.mjs render src/index.jsx Titulo out/titulo --transparent    # PNG con transparencia
```

Secuencias, series, bucles, fotogramas congelados, imágenes y clips de vídeo de `public/`, cualquier tipografía de
Google (se descarga una vez y después funciona sin internet), 3D con three.js y cuatro acabados para él (papel,
plastilina, neón y acuarela: un import, ver [references/styles.md](skills/invokard-studio/references/styles.md)), MP4
(H.264, BT.709), ProRes 4444 o PNG con transparencia. En un reel, las animaciones transparentes son capas sobre el montaje y las opacas son planos
(`scripts/animation.py`). Toda la API, las reglas y los problemas frecuentes:
[references/animation.md](skills/invokard-studio/references/animation.md).

## Tu primer reel en 5 minutos

Sin cuenta, sin clave y sin descargas: [`examples/first-reel`](examples/first-reel/) dibuja sus propias imágenes,
sintetiza su voz y su música y renderiza un reel completo de 15 segundos.

```bash
python examples/first-reel/reel.py --preview         # 1. hoja de contactos en unos segundos: mírala
python examples/first-reel/reel.py                   # 2. el reel: examples/first-reel/work/out/reel_9x16.mp4 (~30 s)
python skills/invokard-studio/scripts/media.py verify examples/first-reel/work/out/reel_9x16.mp4    # 3. compruébalo
python examples/first-reel/reel.py --format 16:9     # 4. el mismo montaje para YouTube o LinkedIn
```

`verify` imprime las especificaciones (1080x1920, H.264 + AAC), la sonoridad (unos −14 LUFS, pico por debajo de
−1 dBFS) y guarda una hoja de contactos sacada del fichero final. Abre `reel.py` junto al vídeo: es todo el montaje,
unas 120 líneas.

Después haz el tuyo: `python skills/invokard-studio/scripts/new_reel.py ~/reels/mi-primero --brand lime` crea una
carpeta de trabajo (`img/ vo/ music/ ref/ out/ review/ …`) con un `reel.py` sacado de la plantilla. Pon tus imágenes en
`img/`, un fichero de voz por frase en `vo/`, una pista en `music/`, cambia textos y tiempos en `reel.py` y ejecuta
`python reel.py --preview` y luego `python reel.py`. O deja que lo haga el agente:

> Hazme un reel de 30 segundos para Instagram sobre este artículo. Usa la skill invokard-studio. Colores de marca
> del logo en ref/logo.png.

> Aquí tienes 20 clips del trabajo en `clips/`. Monta un reel de antes y después con este texto en pantalla, sin
> locución, cortado a la música.

> Esto es una canción y su portada. Hazme un teaser de 20 segundos del estribillo con la letra.

> El mismo reel en 16:9 para LinkedIn, con las capturas dentro de una ventana de navegador.

El agente crea la carpeta de trabajo, genera o incorpora el material, previsualiza el montaje como hoja de contactos
(`review/preview.jpg`), renderiza (`out/reel.mp4`, `out/cover.jpg`) y verifica el fichero. No publica nada.

## Formatos: 9:16, 16:9, 1:1

| Formato | Lienzo | Para | Cómo se elige |
|---|---|---|---|
| 9:16 (por defecto) | 1080x1920 | Reels, TikTok, Shorts | nada que hacer |
| 16:9 | 1920x1080 | YouTube, LinkedIn, Fiverr, presentaciones | `rk.set_format('16:9')`, `REELKIT_FORMAT=16:9` o `new_reel.py --format 16:9` |
| 1:1 | 1080x1080 | feeds | `rk.set_format('1:1')` o `REELKIT_FORMAT=1:1` |

```python
import reelkit as rk
rk.set_format('16:9')                      # lo primero, antes de la línea siguiente: W y H se copian al importar
from reelkit import W, H, Reel, Captions, Still
```

Subtítulos, titulares, ítems de lista, cortinillas, tarjetas y cierres toman sus posiciones por defecto del formato
(`rk.LAYOUT`; el 9:16 conserva los números de siempre, así que los reels que ya existen salen igual). `media.py frames`
y `extract` cortan los clips al formato (`--format 16:9` o la misma variable de entorno); un clip de la otra
orientación se encaja sobre su propio desenfoque. `pieces.browser_frame()` y `pieces.phone_frame()` meten capturas en
una ventana de navegador o en un móvil para demos de producto. `REELKIT_LANDSCAPE=1`, el primer interruptor apaisado,
sigue funcionando y equivale a 16:9.

## Conectar un proveedor de medios

El motor renderiza medios locales sin ninguna cuenta. Para *generar* imágenes, clips, voz y música:

- **MCP de Magnific** (recomendado): añade `https://mcp.magnific.com` a los servidores MCP de tu agente e inicia
  sesión en el navegador. `.mcp.json.example` es el fragmento para Claude Code; para Codex,
  `codex mcp add magnific --url https://mcp.magnific.com`. Da Nano Banana Pro, Kling 3.0, Veo 3.1, voces de ElevenLabs,
  música Lyria 3 y un simulador de coste.
- **API REST de Magnific**: `MAGNIFIC_API_KEY` en `.env` (ver `.env.example`) → `scripts/providers/magnific.py`.
- **ElevenLabs**: `ELEVENLABS_API_KEY` → `scripts/providers/elevenlabs.py`, con tiempos por palabra.
- **Tus propios ficheros**: fotos, clips, una voz grabada, una pista con licencia, en la carpeta de trabajo.

Cuentas: [Magnific](https://referral.magnific.com/mzRMqYi) (imágenes, vídeo, voces, música, modelos 3D y ampliación en
una sola cuenta) y [ElevenLabs](https://try.elevenlabs.io/8mzpivmdou1e) (voces). Son enlaces de afiliado: si te
suscribes a través de ellos, Invokard Studio recibe una comisión sin coste extra para ti, y eso ayuda a que la
herramienta siga siendo gratis. Cuando pides algo que necesita medios generados y no hay ninguno conectado, el agente
los menciona una vez, con esta misma nota; todo lo demás funciona sin ninguna cuenta.

Las claves viven en el entorno o en `.env`, nunca en el chat ni en los scripts. Modelos, decisiones y precios en
créditos: [references/providers.md](skills/invokard-studio/references/providers.md).

## Qué hay dentro

```
skills/invokard-studio/
  SKILL.md                     el método (estándar Agent Skills; lo lee cualquier agente que lea SKILL.md)
  references/                  production.md · footage.md · providers.md · api.md · troubleshooting.md
  scripts/reelkit.py           el motor: formatos, fuentes, capas, subtítulos, mezcla de audio, rejilla de beats
  scripts/pieces.py            componentes: marca, titular, píldoras, bloques de texto, tarjeta con curva, ítems, cortinilla, capturas, cierres
  scripts/media.py             herramientas: frames, extract, hojas de contactos, tramos de voz, beats, splice, verify, web, gif…
  scripts/align.py             tiempos por palabra de cualquier audio (faster-whisper), ajustados al texto real
  scripts/providers/           magnific.py · elevenlabs.py · costs.py · env.py
  scripts/new_reel.py          crea la carpeta de trabajo y un reel.py desde template_reel.py
  assets/fonts/ · assets/sfx/  Inter, Playfair Display (OFL); ocho efectos de sonido
  assets/examples/             schippers · ekilib · maemuki: el reel.py de cada reel entregado
  scripts/animation.py         el puente: dibuja una animación y la usa como capa o como plano de un reel
  animation/                   el motor de animación: cli.mjs, src/ (runtime, empaquetador, renderizador), test/
  references/animation.md      su API, comandos y reglas
examples/                      first-reel (funciona en cualquier sitio, sin medios de fuera) · animated-reel (los dos
                               motores) · animation (cuatro anuncios animados) · schippers · ekilib · maemuki · simplificaconia
.claude-plugin/                plugin.json + marketplace.json: instalar como plugin de Claude Code
install.py                     install / doctor / uninstall
tests/                         pytest: motor, formatos, arreglos, ejemplo, instalador (sin créditos ni claves)
.github/workflows/tests.yml    CI: Ubuntu (Python 3.10 con las versiones mínimas, 3.13), Windows (3.14), macOS (3.13);
                               las pruebas del motor de animación y el render de animated-reel en todos
```

Los tests se ejecutan con `python -m pip install -r requirements-dev.txt` y `python -m pytest tests -q` (alrededor de
un minuto; sin ffmpeg se saltan los que lo necesitan), y `npm test` en `skills/invokard-studio/animation`.

## Problemas frecuentes

| Síntoma | Solución |
|---|---|
| `ffmpeg was not found on PATH` / `ffprobe was not found` | Instala ffmpeg (tabla de arriba) y abre una terminal **nueva** (o reinicia el agente) para que vea el PATH nuevo. `python install.py doctor` (o `scripts/media.py doctor` desde una copia instalada de la skill) enseña lo que encuentra. |
| `error: externally-managed-environment` al usar pip | El Python del sistema está protegido: crea el entorno virtual de [Instalar](#instalar). |
| `... file not found (looked for ...; work folder ...)` | La ruta es relativa a la carpeta de trabajo: llama a `rk.set_base(carpeta)` (la plantilla lo hace) o pasa una ruta absoluta. |
| Los subtítulos se amontonan o el resaltado cae en otra palabra | Un fichero de voz por frase; las frases (separadas por `.,:;?!`) deben coincidir con las pausas. Escribe "." en vez de "…". `python media.py voice <carpeta>` imprime los tramos con voz. |
| Texto o subtítulos fuera de cuadro al pasar a 16:9 | Llama a `rk.set_format()` antes de `from reelkit import W, H` y antes de crear las capas; quita posiciones fijas de 9:16 como `y=1440`. |
| `... frame but the reel is 1920x1080` | Una fuente devolvió un fotograma de otro tamaño: crea las fuentes después de `rk.set_format()`. Los clips extraídos para el otro formato se recortan con un aviso; vuelve a extraerlos con `media.py frames <carpeta> <nombre> --format 16:9`. |
| El render tarda | Los fotogramas se componen uno a uno (unos 50 ms cada uno en nuestras pruebas, más la codificación): un reel de 45 s tarda uno o dos minutos. `reel.render(..., preset='veryfast')` para borradores; siempre `--preview` antes. |
| Los emoji salen como cuadros | `python skills/invokard-studio/scripts/media.py fonts` descarga Noto Color Emoji. |

Más: [references/troubleshooting.md](skills/invokard-studio/references/troubleshooting.md) (fuentes, consola de
Windows, TLS, errores de proveedores).

## Preguntas frecuentes

**¿Necesito una suscripción de IA o créditos?** No. Los motores renderizan gratis tus imágenes, clips, voz y música,
y todo lo dibujado con código; `examples/first-reel` y `examples/animated-reel` no usan nada de eso. Los proveedores
(Magnific, ElevenLabs) solo sirven para generar medios nuevos; los enlaces de arriba son de afiliado.

**¿Necesito Node.js?** Solo para la animación dibujada (Node.js 18+ y un `npm install`). Los reels con el motor de
montaje solo necesitan Python y ffmpeg.

**¿El motor de animación descarga un navegador?** No, si tienes Chrome o Edge (Edge siempre está en Windows). Si no,
`node cli.mjs browser` descarga un Chromium sin ventana una sola vez.

**¿Con qué agentes funciona?** Con cualquiera que lea skills en el formato Agent Skills: Claude Code, Codex,
Antigravity, Gemini CLI, Cursor, Windsurf. Sin agente también puedes escribir `reel.py` a mano: es Python normal.

**¿Hace vídeos horizontales?** Sí: 16:9 y 1:1, ver [Formatos](#formatos-916-169-11).

**¿Cambian mis reels 9:16 de antes?** Ni la composición ni los tiempos: el 9:16 conserva todas sus posiciones por
defecto. Los zooms y paneos se remuestrean ahora unas 4 veces más rápido y pueden diferir de la 1.0.0 en menos de un
nivel de color de media; `rk.LEGACY_RESAMPLE = True` devuelve los píxeles exactos de la 1.0.0.

**¿Funciona en Windows, macOS y Linux?** Sí. Se usa a diario en Windows 11, y el CI pasa las pruebas y un render en
Windows, macOS y Ubuntu.

**¿Publica en Instagram o TikTok?** No, a propósito: entrega `out/reel.mp4` y una portada; el cliente aprueba y publica.

**¿Puedo reutilizar los reels de ejemplo y sus medios?** El código es MIT. Los medios de los ejemplos de clientes no:
ver [MEDIA_LICENSE.md](MEDIA_LICENSE.md).

## Decisiones de diseño

- **Todo lo que hay en pantalla lo pone el motor.** Las imágenes se generan sin texto; tipografía, cajas, subtítulos
  y animación se componen al renderizar: salen nítidos, con el tiempo exacto, y cambiar de marca es una línea.
- **El tiempo sale del audio, no del ojo.** Un fichero de voz por frase le da al motor las pausas; subtítulos y cortes
  se derivan de ahí. Con una locución grabada o una canción, `align.py` da las palabras.
- **Previsualizar antes de gastar.** El montaje se construye y se revisa sobre imágenes fijas; los clips se generan
  al final, solo para los planos que necesitan movimiento, después de estimar el coste.
- **El metraje real es material de primera.** Los clips de la otra orientación se encajan sobre su propio desenfoque,
  los tramos se eligen en hojas de contactos y los cortes van sobre una rejilla de beats medida en la pista.
- **La mezcla viene hecha.** Ducking bajo la voz, −14 LUFS, limitador de pico real; efectos en los cortes.

## Estado

Versión pública 1.3.0 (tu logotipo y las fotos de tus productos en los cuatro estilos visuales, y los cambios del
[registro de cambios](CHANGELOG.md)). Se usa a
diario en Windows 11 con Python 3.14 y ffmpeg 8; el CI corre en Windows (Python 3.14), macOS (3.13) y Ubuntu (Python
3.10 con las versiones mínimas, y 3.13). El código no tiene rutas de plataforma (las fuentes van empaquetadas y las del sistema son
el respaldo). El plugin 0.x en TypeScript para Codex se conserva bajo la etiqueta `v0.2.0-codex`.

Licencia: MIT para código y documentación ([LICENSE](LICENSE)); los medios de ejemplo, y los cuatro anuncios animados
de `examples/animation`, tienen [términos separados](MEDIA_LICENSE.md). Las fuentes conservan su licencia OFL.
