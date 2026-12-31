# Invokard Studio

[Español](README.es.md) · **[Download the free ZIP](https://github.com/Octonove/invokard-studio/archive/refs/heads/main.zip)** · [First steps](#install) · [Examples](#free-examples) · [Studio Pro](#invokard-studio-pro)

Turn a folder of clips into a captioned MP4 or build an animated scene from a prompt. **Invokard Studio is a free skill for Codex and Claude Code.** Your agent writes the edit and your computer renders it.

[![Three free animations. A clay dinosaur sends rooftops flying, a paper harbour unfolds and a neon skyline lights up in the rain.](examples/free-scenes.gif)](#free-examples)

[Clay dinosaur](https://nomteck.com/demos/dino) · [Paper harbour](https://nomteck.com/demos/paper) · [Neon skyline](https://nomteck.com/demos/neon) · [Source on GitHub](https://github.com/Octonove/invokard-studio)

[Compare Free and Pro in 19.5 s · MP4 with Spanish vocals and English captions](https://nomteck.com/art/studio-ritmo-en.mp4?v=33)

## Install

[Skip to the first prompt](#first-prompt) · [Use the terminal](#manual-setup)

Use **Codex or Claude Code on your computer** to follow this guide. Your agent's own usage limits and fees still apply. The examples below run without a paid media service.

1. [Download the ZIP from main](https://github.com/Octonove/invokard-studio/archive/refs/heads/main.zip) and extract **all** files. On Windows, right-click the ZIP and choose **Extract All**. Keep the folder for its examples. The tagged release [v1.3.0](https://github.com/Octonove/invokard-studio/releases/tag/v1.3.0) predates Gallos de Tinta.
2. Open the extracted folder in your local agent. You should see [`install.py`](install.py), [`requirements.txt`](requirements.txt) and `skills` side by side. If you see only `invokard-studio-main`, open it.
3. Paste this request, changing **Codex** to **Claude Code** in the first sentence if needed. Review the proposed changes before approving them.

> Set up free Invokard Studio for Codex only. Read install.py first. Check for Python 3.10 or newer, FFmpeg and ffprobe. Tell me what's missing and ask before making changes. Use a project virtual environment called .venv for requirements.txt and Pycairo. Show me the install.py command for the agent I chose. Use --agents codex or --agents claude. Check for existing copies and ask before replacing anything. Run the installer and its doctor check after approval. Keep any credentials private. Skip paid services.

4. Restart your agent and reopen the same folder. In Codex, start your request with `$invokard-studio`. In Claude Code, use `/invokard-studio`. If it doesn't appear, [check the installation](#manual-setup).

### First prompt

> Render the free Gallos de Tinta scene in Clásica using gallos.py with --classic and --width 960. Use Python from .venv in this folder. Keep the original Spanish text. Save a silent demo.mp4 in this folder without overwriting anything. Show me the invoice frame and tell me where to open the video. Use only local files.

Look for a **€300 invoice** about five seconds into the 12.32-second video. For a second take, ask your agent to copy the [script](skills/invokard-studio/assets/examples/gallos/clasica.json), change **both** amounts to €450, update the first subtitle to match and save a new MP4.

If Pycairo needs system libraries, try the simpler geometric characters first. Omit `--classic` and keep the same script. [Compare both versions and follow the render guide](examples/gallos/).

## Free examples

**Gallos de Tinta** · A designer and a client take the mic over a €300 bill. The free scene includes the first four lines, the bar, both vector characters and the camera cuts.

[Download Clásica with sound · Spanish original, MP4](https://raw.githubusercontent.com/Octonove/invokard-studio/main/examples/gallos/gallos-de-tinta.mp4) · [Edit the dialogue](skills/invokard-studio/assets/examples/gallos/clasica.json) · [See the drawing code](skills/invokard-studio/scripts/gallos_classic/)

Music and vocals for “Veinte euritos” generated with Suno. In this repository the recording is included only in the demo video and is [excluded from the MIT licence](MEDIA_LICENSE.md). For lip movement driven by your own recording, add `--audio voice.wav`.

| Try this | What you can change |
| --- | --- |
| [Render the harbour](#render-the-paper-harbour) · [Source](examples/styles/paper/) | Open the pop-up book, change the boat's path or slow down the camera. The complete scene is in the ZIP. |
| [Clay](https://nomteck.com/demos/dino) · [Neon](https://nomteck.com/demos/neon) · [Git history in 3D](https://nomteck.com/demos/city) | Watch the finished pieces and read the prompts. The [style examples](examples/styles/) include a clay character, a neon sign and watercolour. |
| [Four animated ads](examples/animation/) · [Animation over footage](examples/animated-reel/) | Study a fox carrying books, a rotating can, bouncing fruit and lettering made of particles. [Try your own logo or photo](examples/styles/pictures/). |
| [Schippers](examples/schippers/) · [Ekilib](examples/ekilib/) · [Maemuki](examples/maemuki/) | See how 34 phone clips fit a beat, how captions follow narration and how lyrics line up with a recording. The [edit scripts](skills/invokard-studio/assets/examples/) are included. Bring your own media. |

## Invokard Studio Pro

**Want a visual editor?** Studio Pro for **Windows 11 x64** is sold separately for a **one-time payment of €22**. It includes product ad templates and the Cine y tinta module. The free tutorial above uses the GitHub ZIP.

[![Studio Pro examples. A VELIA bottle among petals, two rappers in screen print and the stern of Titanic at night.](examples/pro-scenes.gif)](https://nomteck.com/tools/invokard-studio#studio-showreel)

[Compare the editions](https://nomteck.com/tools/invokard-studio#studio-showreel) · [Windows requirements](https://simplificaconia.com/invokard-studio-2/#si-equipo) · [Get Studio Pro](https://simplificaconia.com/invokard-studio-2/#comprar) · Store and buyer's guide in Spanish

- **[VELIA](https://simplificaconia.com/invokard-studio-2/#ejemplos)** uses one product photo and the IRÉA template. The IRÉA perfume bottle in the 19.5-second video was custom-modelled in Blender as a design reference.
- **[Gallos de Tinta](https://nomteck.com/tools/invokard-studio#gallos-de-tinta)** lets you compare the same Spanish performance in free Clásica, screen print and a 3D tavern. The preview here shows screen print. Music and vocals generated with Suno.
- **[Titanic](https://nomteck.com/tools/invokard-studio#titanic)** shows how a camera move changes the scale of a 3D scene. The finished films include custom direction and editing. In Cine y tinta you can adjust the camera and timing and export your own shots.

**Already bought Pro?** Extract the buyer's ZIP. In the folder containing `estudio.py`, run `01-Instalar.cmd` and then `02-Editor.cmd`. For Cine y tinta use `07-Cine-y-tinta.cmd` and `07-Guia.html`. To work by prompt, open that same folder in a trusted local agent and use `$invokard-studio-pro` in Codex or `/invokard-studio-pro` in Claude Code. The project skills are included.

<details>
<summary>More Pro examples and optional downloads</summary>

[The Interview](https://nomteck.com/tools/invokard-studio#studio-pro) follows a dragon applying for a job at a bakery. I used three drawings across seven shots and refined the mouths by hand. Spanish audio with English subtitles. For [VOX-07](https://nomteck.com/tools/invokard-studio#vox-07), I modelled two robots in Blender and used eleven voice recordings to animate them. The models and cockpit were made for the short.

Cartoon can track two mouths in one shot. For local Wan animation, check the [GPU and disk requirements](https://simplificaconia.com/invokard-studio-2/#si-equipo) before downloading models. Choose the full Pro installation for Blender. [Compare soundtracks](https://simplificaconia.com/invokard-studio-2/#sonido) or [watch the animated campaigns](https://simplificaconia.com/invokard-studio-2/#animaciones).

</details>

## Manual setup

Use this route if you prefer the terminal or want to check the commands your agent proposes. Open a terminal in the folder containing `install.py`. On Windows you can type `cmd` in the folder's address bar and press Enter.

| System | Python 3.10+ and FFmpeg with ffprobe | Create and activate an environment |
| --- | --- | --- |
| Windows Command Prompt | `winget install Python.Python.3.13` and `winget install Gyan.FFmpeg` | `python -m venv .venv` then `.venv\Scripts\activate.bat` |
| macOS with Homebrew | `brew install python ffmpeg` | `python3 -m venv .venv` then `source .venv/bin/activate` |
| Ubuntu with Python 3.10+ | `sudo apt install python3 python3-venv ffmpeg` | `python3 -m venv .venv` then `source .venv/bin/activate` |

Install only missing tools. Reopen the terminal after installation. In the active environment run `python -m pip install -r requirements.txt`. Add `python -m pip install pycairo` for Clásica.

**Choose one row.** The installer copies the skill. Python packages stay in the environment you just created.

| Agent | Command | User folders containing the skill |
| --- | --- | --- |
| Codex | `python install.py --agents codex` | `~/.codex/skills/` and `~/.agents/skills/` |
| Claude Code | `python install.py --agents claude` | `~/.claude/skills/` |
| Both | `python install.py --agents codex,claude` | All three folders |

Run `python install.py doctor`. Fix lines marked `!!` and check for `invokard-studio/SKILL.md` in the relevant folders. A `skip` means an existing folder was left alone. Back up edits before reinstalling as the installer replaces its own copies. The check does not test Pycairo. Try the actual render from the same terminal.

```bash
python skills/invokard-studio/scripts/gallos.py --classic --width 960 -o demo.mp4
```

For a project-only install, add `--project .` to your chosen command. With no flags the installer targets detected agents. It also supports Antigravity, Gemini CLI, Cursor and Windsurf. [See the installer](install.py) for links, updates and removal.

### Troubleshooting

- **Agent cannot find a package** · Ask it to run Python from this project's `.venv`. A new terminal needs the activation step again.
- **FFmpeg or ffprobe missing** · Restart the agent after installing FFmpeg. Check `ffmpeg -version` and `ffprobe -version` in the same terminal.
- **Clásica looks different** · The demo uses Impact. A substitute font changes the lettering. Choose a new output name if `demo.mp4` already exists.

### Claude Code plugin

As an alternative to copying the skill, use the [marketplace](.claude-plugin/marketplace.json) with the Claude CLI. Python dependencies and FFmpeg are still required. Keep the ZIP for the examples.

```bash
claude plugin marketplace add Octonove/invokard-studio
claude plugin install invokard-studio@invokard-studio
```

[Invokard Studio Local](https://github.com/Octonove/invokard-studio-local) is a separate offline edition for working with your own files.

## Render the paper harbour

For the drawings in the top preview, use Node.js 18+, npm and Chrome or Edge. From the extracted folder, run these commands one at a time. The first installs the animation dependencies.

```bash
npm install --prefix skills/invokard-studio/animation
node skills/invokard-studio/animation/cli.mjs doctor
node skills/invokard-studio/animation/cli.mjs render examples/styles/paper/src/index.jsx Showcase out/harbour.mp4
```

The [paper scene](examples/styles/paper/src/index.jsx) runs for seven seconds at 1080 × 1920. If you have neither browser, see [browser setup](skills/invokard-studio/references/animation.md).

## Editing and animation reference

[Three more prompt reels](examples/simplificaconia/) · [Skill instructions](skills/invokard-studio/SKILL.md)

### Editing with Python

Try the [first reel](examples/first-reel/) with `python examples/first-reel/reel.py --preview`. Review the contact sheet before running `python examples/first-reel/reel.py`. Open `examples/first-reel/work/out/reel_9x16.mp4` and check it with `python skills/invokard-studio/scripts/media.py verify examples/first-reel/work/out/reel_9x16.mp4`.

Start a project with `python skills/invokard-studio/scripts/new_reel.py my-video --brand lime`. The edit lives in `reel.py`. Use `--format 16:9` for landscape or `--format 1:1` for square. The default is vertical 9:16. To align a recording with faster-whisper, run `python -m pip install -r requirements-align.txt`.

[Production guide](skills/invokard-studio/references/production.md) · [Your footage](skills/invokard-studio/references/footage.md) · [API](skills/invokard-studio/references/api.md) · [Styles](skills/invokard-studio/references/styles.md) · [Troubleshooting](skills/invokard-studio/references/troubleshooting.md)

[External providers](skills/invokard-studio/references/providers.md) are optional and may charge for usage. [Magnific](https://referral.magnific.com/mzRMqYi) and [ElevenLabs](https://try.elevenlabs.io/8mzpivmdou1e) are affiliate links. If you subscribe through them, Invokard Studio earns a commission at no extra cost to you.

<details>
<summary>React animation example</summary>

```jsx
import {AbsoluteFill, Composition, registerRoot, spring, useCurrentFrame, useVideoConfig} from 'invokard-studio';
import {loadFont} from 'invokard-studio/google-fonts/Outfit';
const {fontFamily} = loadFont('normal', {weights: ['800']});

const Title = ({text}) => {
  const frame = useCurrentFrame(), {fps} = useVideoConfig();
  return <AbsoluteFill style={{background: '#1E3A5F', alignItems: 'center', justifyContent: 'center'}}>
    <div style={{fontFamily, fontSize: 140, color: '#fff', transform: `scale(${spring({frame, fps})})`}}>{text}</div>
  </AbsoluteFill>;
};
registerRoot(() => <Composition id="Title" component={Title} width={1080} height={1920} fps={30} durationInFrames={90} defaultProps={{text: 'Hello'}} />);
```

[CLI](skills/invokard-studio/animation/cli.mjs) · [React](skills/invokard-studio/references/animation.md)

</details>

## Credits and licence

Created by **Antonio José Bergoños (Octonove)**. [MIT](LICENSE) covers the code and documentation. Keep the copyright notice. [Media rights](MEDIA_LICENSE.md) and [animated ad terms](examples/animation/LICENSE.md) apply separately. [Changelog](CHANGELOG.md).

If this saves you an editing session, [buy me a Paulaner](https://www.paypal.com/donate/?business=stradoxx%40gmail.com&no_recurring=0&currency_code=EUR&item_name=Support%20Invokard%20Studio). The reel engine runs perfectly well without the beer.
