# Gallos de Tinta · Clásica

[Watch with sound / Ver con sonido](gallos-de-tinta.mp4) · [JSON](../../skills/invokard-studio/assets/examples/gallos/clasica.json) · [Python](../../skills/invokard-studio/scripts/gallos.py) · [Original vector cast / Reparto original](../../skills/invokard-studio/scripts/gallos_classic/actores.py)

| Clásica · Pycairo | Template / Plantilla · Pillow |
|---|---|
| [![Clásica](gallos-de-tinta.jpg)](gallos-de-tinta.mp4) | ![Geometric template / Plantilla geométrica](template.jpg) |

## Render locally / Renderiza en local

Python 3.10+ · Pillow · NumPy · FFmpeg with libx264 / con libx264

Run from the repository root. Ejecuta desde la raíz del repositorio.

```bash
python -m pip install -r requirements.txt
python -m pip install pycairo
python skills/invokard-studio/scripts/gallos.py --classic --width 1920 -o demo.mp4
```

**EN** · The last command draws the original Clásica figures and bar from code. The scene runs for 12.32 s at 25 fps, silent by default. Pycairo may need system Cairo libraries. The demo uses Impact from the host system. Font substitution can change the lettering. For the geometric template, skip Pycairo and omit `--classic`.

Copy the JSON to `scene.json`. Change both bill values to `450 €` and the first line to `¿Cuatrocientos cincuenta?`. Keep the amount in sync with what you record. The original drawing modules cover the opening exchange, including the invoice, dot and ring. Edit [the stage](../../skills/invokard-studio/scripts/gallos_classic/escena.py) or [the props](../../skills/invokard-studio/scripts/gallos_classic/utileria.py) to take the scene further.

**ES** · El último comando dibuja las figuras y el bar originales de Clásica a partir del código. La escena dura 12,32 s a 25 fps y se genera en silencio por defecto. Pycairo puede necesitar las bibliotecas de Cairo en el sistema. La muestra usa Impact, instalada en el equipo. Si el sistema sustituye la fuente, puede cambiar la rotulación. Para la plantilla geométrica, omite la instalación de Pycairo y quita `--classic`.

Copia el JSON a `scene.json`. Cambia los dos importes a `450 €` y la primera frase a `¿Cuatrocientos cincuenta?`. Haz que coincida con tu grabación. El dibujo original cubre el diálogo de apertura con la factura, el punto y el círculo. También puedes editar [el decorado](../../skills/invokard-studio/scripts/gallos_classic/escena.py) y [los objetos](../../skills/invokard-studio/scripts/gallos_classic/utileria.py).

```bash
python skills/invokard-studio/scripts/gallos.py scene.json --classic --width 960 -o edit.mp4
python skills/invokard-studio/scripts/gallos.py scene.json --classic --audio voice.wav --credit "Studio A" -o voice.mp4
python skills/invokard-studio/scripts/gallos.py scene.json -o template.mp4
```

| JSON | English | Español |
|---|---|---|
| `title`, `subtitle`, `names`, `colors` | Two titles, two names and two light hex accents. | Dos títulos, dos nombres y dos colores claros en hexadecimal. |
| `duration`, `bpm` | Seconds (0.04–600) and pulse (30–240). | Segundos (0,04–600) y pulsaciones por minuto (30–240). |
| `laugh` | Optional opening laugh. Delete this field for an immediate start. | Risa inicial opcional. Elimina este campo para empezar a hablar desde el principio. |
| `turns` | Ordered, non-overlapping lines. Use `side` 0 for left or 1 for right, `start` and `end` in seconds, `text` up to 64 characters. | Réplicas en orden y sin solaparse. Usa `side` 0 para la izquierda y 1 para la derecha, `start` y `end` en segundos y `text` de hasta 64 caracteres. |
| `pose` | `calm`, `smirk`, `shock`, `accuse` | Calma, sonrisa, sorpresa o acusación. |
| `shot` | `duo`, `close`, `dot`, `ring` or `bill` with `label` and `value`. | Pareja, primer plano, punto, círculo o factura con rótulo e importe. |
| `beats` | Optional absolute start times for every word after the first. Remove or update when changing words. | Inicio absoluto de cada palabra salvo la primera. Si cambias la frase, actualiza o elimina este campo opcional. |

**EN** · Supply a 16-bit PCM WAV (mono or stereo, 8–96 kHz) starting at zero and covering the whole scene. Longer recordings are trimmed. Use `--width` 640, 960, 1280 or 1920. Choose a new filename each time. The renderer estimates mouth shapes from Spanish vowels and energy in 20 ms windows. It uses syllable weights for missing word timings. It does not transcribe the audio.

**ES** · Usa un WAV PCM de 16 bits (mono o estéreo, 8–96 kHz) desde el segundo cero que cubra toda la escena. El audio sobrante se recorta. Admite anchos de 640, 960, 1280 o 1920 píxeles. Elige un nombre de salida nuevo cada vez. La boca se estima a partir de las vocales en español y la energía en ventanas de 20 ms. Los tiempos de palabra que falten se aproximan según las sílabas. La herramienta no transcribe el audio.

**“Veinte euritos”** · Music and vocals generated with Suno. Música y voces generadas con Suno. The recording is embedded only in the demo. La grabación solo se incluye en el vídeo de muestra. [Media rights / Derechos de los medios](../../MEDIA_LICENSE.md).
