# Invokard Studio

[English](README.md) · **[Descargar el ZIP gratis](https://github.com/Octonove/invokard-studio/archive/refs/heads/main.zip)** · [Primeros pasos](#instalar) · [Ejemplos](#ejemplos-gratuitos) · [Studio Pro](#invokard-studio-pro)

Convierte tus clips en un MP4 con subtítulos o crea una escena animada a partir de una idea. **Invokard Studio es una habilidad gratuita para Codex y Claude Code.** Tú describes la escena, el agente escribe el montaje y tu ordenador genera el vídeo.

[![Tres animaciones gratuitas. Un dinosaurio de plastilina hace volar los tejados, se despliega un puerto de papel y una ciudad de neón se ilumina bajo la lluvia.](examples/free-scenes.gif)](#ejemplos-gratuitos)

[Dinosaurio de plastilina](https://nomteck.com/demos/dino) · [Puerto de papel](https://nomteck.com/demos/paper) · [Ciudad de neón](https://nomteck.com/demos/neon) · [Repositorio en GitHub](https://github.com/Octonove/invokard-studio)

[Comparar la edición gratuita y Pro en 19,5 s · MP4 con audio en español](https://nomteck.com/art/studio-ritmo-es.mp4?v=33)

## Instalar

[Ir al primer prompt](#primer-prompt) · [Usar la terminal](#instalación-manual)

Abre **Codex o Claude Code en tu ordenador** para seguir esta guía. Se aplican las tarifas y los límites de tu agente. Puedes hacer la prueba sin contratar servicios de imagen, vídeo o voz.

1. [Descarga el ZIP de main](https://github.com/Octonove/invokard-studio/archive/refs/heads/main.zip) y descomprímelo entero. En Windows, haz clic derecho y elige **Extraer todo**. Guarda la carpeta con los ejemplos. La versión etiquetada [v1.3.0](https://github.com/Octonove/invokard-studio/releases/tag/v1.3.0) es anterior a Gallos de Tinta.
2. Abre en tu agente la carpeta donde veas juntos [`install.py`](install.py), [`requirements.txt`](requirements.txt) y `skills`. Si solo ves otra carpeta llamada `invokard-studio-main`, entra en ella.
3. Copia este mensaje. Si usas **Claude Code**, cambia el nombre del agente en la primera frase. Revisa lo que te propone instalar antes de dar permiso.

> Prepara Invokard Studio gratis solo para Codex. Lee install.py. Comprueba si tengo Python 3.10 o superior, FFmpeg y ffprobe. Dime qué falta y pídeme permiso antes de hacer cambios. Usa un entorno virtual .venv del proyecto para requirements.txt y Pycairo. Enséñame el comando de install.py para el agente elegido. Usa --agents codex o --agents claude. Comprueba si ya hay copias y pregunta antes de sustituirlas. Cuando te dé permiso, ejecuta el instalador y su diagnóstico doctor. Mantén las claves en privado y evita servicios de pago.

4. Reinicia el agente y vuelve a abrir la misma carpeta. Empieza tu petición con `$invokard-studio` en Codex o con `/invokard-studio` en Claude Code. Si la habilidad no aparece, [comprueba la instalación](#instalación-manual).

### Primer prompt

> Crea la escena gratuita de Gallos de Tinta en estilo Clásica con gallos.py, --classic y --width 960. Usa el Python de .venv de esta carpeta. Conserva el texto original. Guarda demo.mp4 sin sonido en esta carpeta y respeta los archivos que ya existen. Enséñame el fotograma de la factura y dime dónde abrir el vídeo. Usa solo archivos locales.

Hacia el segundo cinco verás una **factura de 300 €**. El vídeo dura 12,32 segundos. Para hacer otra toma, pide al agente que copie el [guion](skills/invokard-studio/assets/examples/gallos/clasica.json), cambie **los dos importes** a 450 €, ajuste la primera réplica y guarde otro MP4.

Si Pycairo necesita bibliotecas del sistema, prueba primero los personajes geométricos. Quita `--classic` y conserva el guion. [Compara las dos versiones y sigue la guía paso a paso](examples/gallos/).

## Ejemplos gratuitos

**Gallos de Tinta** · Una clienta pide explicaciones por una factura de 300 €. El diseñador coge el micro. La escena gratuita incluye las cuatro primeras réplicas, el bar, los dos personajes vectoriales y los cambios de plano.

[Descargar Clásica con sonido · MP4](https://raw.githubusercontent.com/Octonove/invokard-studio/main/examples/gallos/gallos-de-tinta.mp4) · [Editar el diálogo](skills/invokard-studio/assets/examples/gallos/clasica.json) · [Ver cómo se dibuja](skills/invokard-studio/scripts/gallos_classic/)

Música y voces de «Veinte euritos» generadas con Suno. En este repositorio la grabación solo se incluye dentro del vídeo de muestra y [queda fuera de la licencia MIT](MEDIA_LICENSE.md). Para animar la boca con tu propia grabación, añade `--audio voz.wav`.

| Ejemplo | Qué puedes hacer |
| --- | --- |
| [Recrear el puerto](#crear-el-puerto-de-papel) · [Código](examples/styles/paper/) | Despliega el libro, cambia la ruta del barco o ralentiza la cámara. La escena completa viene en el ZIP. |
| [Plastilina](https://nomteck.com/demos/dino) · [Neón](https://nomteck.com/demos/neon) · [Historial de Git en 3D](https://nomteck.com/demos/city) | Mira los vídeos y sus prompts. Los [ejemplos de estilos](examples/styles/) incluyen un personaje de plastilina, un rótulo de neón y acuarela. |
| [Cuatro anuncios animados](examples/animation/) · [Animación sobre vídeo](examples/animated-reel/) | Mira cómo se mueve un zorro con libros, gira una lata, rebota la fruta o se forman letras con partículas. [Prueba tu logo o una foto](examples/styles/pictures/). |
| [Schippers](examples/schippers/) · [Ekilib](examples/ekilib/) · [Maemuki](examples/maemuki/) | Aprende a cortar 34 clips de móvil al ritmo, ajustar subtítulos a la voz o sincronizar la letra de una canción. Usa los [guiones de montaje](skills/invokard-studio/assets/examples/) con tus propios archivos. |

## Invokard Studio Pro

**¿Prefieres un editor visual?** Studio Pro para **Windows 11 x64** se compra aparte por **22 € en un solo pago**. Incluye plantillas para anuncios de producto y el módulo Cine y tinta. La guía gratuita de arriba usa el ZIP de GitHub.

[![Ejemplos de Studio Pro. El frasco de VELIA entre pétalos, dos rivales de rap en Serigrafía y la popa del Titanic de noche.](examples/pro-scenes.gif)](https://nomteck.com/es/tools/invokard-studio#studio-showreel)

[Comparar las ediciones](https://nomteck.com/es/tools/invokard-studio#studio-showreel) · [Requisitos de Windows](https://simplificaconia.com/invokard-studio-2/#si-equipo) · [Comprar Studio Pro](https://simplificaconia.com/invokard-studio-2/#comprar)

- **[VELIA](https://simplificaconia.com/invokard-studio-2/#ejemplos)** se hizo con una foto del producto y la plantilla IRÉA. El perfume IRÉA del vídeo de 19,5 s se modeló a medida en Blender y sirvió de inspiración para la plantilla.
- **[Gallos de Tinta](https://nomteck.com/es/tools/invokard-studio#gallos-de-tinta)** permite comparar la misma interpretación en Clásica gratuita, Serigrafía y Taberna 3D. Aquí ves Serigrafía. Música y voces generadas con Suno.
- **[Titanic](https://nomteck.com/es/tools/invokard-studio#titanic)** muestra cómo cambia la escala del barco al mover la cámara en 3D. Las películas terminadas llevan dirección y montaje a medida. En Cine y tinta puedes ajustar la cámara y los tiempos y exportar tus propios planos.

**Si ya tienes Pro**, extrae el ZIP de compra. En la carpeta donde está `estudio.py`, ejecuta `01-Instalar.cmd` y después `02-Editor.cmd`. Para Cine y tinta abre `07-Cine-y-tinta.cmd` y consulta `07-Guia.html`. Si prefieres usar prompts, abre esa misma carpeta en un agente local de confianza. Las habilidades ya están dentro del proyecto. Usa `$invokard-studio-pro` en Codex o `/invokard-studio-pro` en Claude Code.

<details>
<summary>Más ejemplos de Pro y descargas opcionales</summary>

En [La entrevista](https://nomteck.com/es/tools/invokard-studio#studio-pro), un dragón busca trabajo en una pastelería. Usé tres dibujos para siete planos y retoqué las bocas a mano. Para [VOX-07](https://nomteck.com/es/tools/invokard-studio#vox-07), en inglés, modelé dos robots en Blender y animé sus bocas con once grabaciones. Los modelos y la cabina se crearon para el corto.

Cartoon sigue dos bocas en el mismo plano. Para animar con Wan en tu equipo, consulta los [requisitos de tarjeta gráfica y disco](https://simplificaconia.com/invokard-studio-2/#si-equipo) antes de descargar modelos. Elige la instalación completa de Pro para usar Blender. [Compara bandas sonoras](https://simplificaconia.com/invokard-studio-2/#sonido) o [mira las campañas animadas](https://simplificaconia.com/invokard-studio-2/#animaciones).

</details>

## Instalación manual

Si prefieres la terminal o quieres comprobar los comandos del agente, abre una terminal en la carpeta donde está `install.py`. En Windows puedes escribir `cmd` en la barra de direcciones de esa carpeta y pulsar Intro.

| Sistema | Python 3.10 o superior y FFmpeg con ffprobe | Crear y activar el entorno |
| --- | --- | --- |
| Símbolo del sistema de Windows | `winget install Python.Python.3.13` y `winget install Gyan.FFmpeg` | `python -m venv .venv` y luego `.venv\Scripts\activate.bat` |
| macOS con Homebrew | `brew install python ffmpeg` | `python3 -m venv .venv` y luego `source .venv/bin/activate` |
| Ubuntu con Python 3.10 o superior | `sudo apt install python3 python3-venv ffmpeg` | `python3 -m venv .venv` y luego `source .venv/bin/activate` |

Instala solo lo que te falte. Vuelve a abrir la terminal tras la instalación. En el entorno activo ejecuta `python -m pip install -r requirements.txt`. Para Clásica añade `python -m pip install pycairo`.

**Elige una fila.** El instalador copia la habilidad. Los paquetes de Python se quedan en el entorno que acabas de crear.

| Agente | Comando | Carpetas de usuario donde queda la habilidad |
| --- | --- | --- |
| Codex | `python install.py --agents codex` | `~/.codex/skills/` y `~/.agents/skills/` |
| Claude Code | `python install.py --agents claude` | `~/.claude/skills/` |
| Ambos | `python install.py --agents codex,claude` | Las tres carpetas |

Ejecuta `python install.py doctor`. Corrige las líneas con `!!` y busca `invokard-studio/SKILL.md` en las carpetas correspondientes. Si aparece `skip`, el instalador ha respetado una carpeta existente. Guarda tus cambios antes de reinstalar porque el instalador sustituye sus propias copias. El diagnóstico no prueba Pycairo. Comprueba el resultado desde la misma terminal.

```bash
python skills/invokard-studio/scripts/gallos.py --classic --width 960 -o demo.mp4
```

Para instalar solo en el proyecto, añade `--project .` al comando elegido. Sin opciones, el instalador busca los agentes presentes. También reconoce Antigravity, Gemini CLI, Cursor y Windsurf. Consulta en [el instalador](install.py) cómo enlazar, actualizar y desinstalar.

### Problemas frecuentes

- **El agente no encuentra un paquete** · Pídele que ejecute Python desde `.venv` en este proyecto. En una terminal nueva vuelve a activar el entorno.
- **Falta FFmpeg o ffprobe** · Reinicia el agente tras instalar FFmpeg. Comprueba `ffmpeg -version` y `ffprobe -version` en la misma terminal.
- **Clásica se ve distinta** · La muestra usa Impact. Si tu equipo sustituye la fuente, cambia la rotulación. Si ya existe `demo.mp4`, elige otro nombre de salida.

### Plugin de Claude Code

Como alternativa a copiar la habilidad, puedes usar el [catálogo](.claude-plugin/marketplace.json) desde la terminal de Claude. También necesitas las dependencias de Python y FFmpeg. Conserva el ZIP para los ejemplos.

```bash
claude plugin marketplace add Octonove/invokard-studio
claude plugin install invokard-studio@invokard-studio
```

[Invokard Studio Local](https://github.com/Octonove/invokard-studio-local) es una edición independiente para trabajar sin conexión con tus archivos.

## Crear el puerto de papel

Para las animaciones de portada necesitas Node.js 18 o superior, npm y Chrome o Edge. Desde la carpeta descomprimida, ejecuta los comandos de uno en uno. El primero instala las dependencias de animación.

```bash
npm install --prefix skills/invokard-studio/animation
node skills/invokard-studio/animation/cli.mjs doctor
node skills/invokard-studio/animation/cli.mjs render examples/styles/paper/src/index.jsx Showcase out/puerto.mp4
```

La [escena del puerto](examples/styles/paper/src/index.jsx) dura siete segundos y mide 1080 × 1920 píxeles. Si te faltan ambos navegadores, consulta la [guía del navegador](skills/invokard-studio/references/animation.md).

## Referencia de montaje y animación

[Otros tres reels sobre prompts](examples/simplificaconia/) · [Instrucciones de la habilidad](skills/invokard-studio/SKILL.md)

### Montaje con Python

Prueba el [primer reel](examples/first-reel/) con `python examples/first-reel/reel.py --preview`. Revisa la hoja de contactos antes de ejecutar `python examples/first-reel/reel.py`. Abre `examples/first-reel/work/out/reel_9x16.mp4` y comprueba el archivo con `python skills/invokard-studio/scripts/media.py verify examples/first-reel/work/out/reel_9x16.mp4`.

Para un proyecto nuevo, ejecuta `python skills/invokard-studio/scripts/new_reel.py mi-video --brand lime`. El montaje se guarda en `reel.py`. Usa `--format 16:9` para horizontal o `--format 1:1` para cuadrado. El formato vertical 9:16 es el predeterminado. Para sincronizar una grabación con faster-whisper, instala `python -m pip install -r requirements-align.txt`.

[Guía de producción](skills/invokard-studio/references/production.md) · [Clips propios](skills/invokard-studio/references/footage.md) · [API](skills/invokard-studio/references/api.md) · [Estilos](skills/invokard-studio/references/styles.md) · [Resolver problemas](skills/invokard-studio/references/troubleshooting.md)

[Los proveedores externos](skills/invokard-studio/references/providers.md) son opcionales y pueden cobrar por uso. [Magnific](https://referral.magnific.com/mzRMqYi) y [ElevenLabs](https://try.elevenlabs.io/8mzpivmdou1e) son enlaces de afiliado. Si te suscribes a través de ellos, Invokard Studio recibe una comisión sin coste adicional para ti.

<details>
<summary>Ejemplo de animación con React</summary>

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

[CLI](skills/invokard-studio/animation/cli.mjs) · [React](skills/invokard-studio/references/animation.md)

</details>

## Créditos y licencia

Creado por **Antonio José Bergoños (Octonove)**. La [licencia MIT](LICENSE) cubre el código y la documentación. Conserva el aviso de autoría. Los [medios de ejemplo](MEDIA_LICENSE.md) y los [anuncios animados](examples/animation/LICENSE.md) tienen condiciones propias. [Historial de cambios](CHANGELOG.md).

Si te ahorra una sesión de montaje, [invítame a una Paulaner](https://www.paypal.com/donate/?business=stradoxx%40gmail.com&no_recurring=0&currency_code=EUR&item_name=Support%20Invokard%20Studio). El motor de reels funciona igual de bien sin cerveza.
