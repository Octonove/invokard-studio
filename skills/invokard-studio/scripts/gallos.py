"""Gallos de Tinta · Clásica. Render a timed comic dialogue locally at 25 fps."""
import argparse
import json
import math
from pathlib import Path
import re
import subprocess
import tempfile
import wave

import numpy as np

from gallos_art import draw

EXAMPLE = Path(__file__).resolve().parents[1] / "assets/examples/gallos/clasica.json"
FPS = 25


def require(ok, message):
    if not ok:
        raise ValueError(message)


def number(x):
    return type(x) in (float, int) and math.isfinite(x)


def label(x, limit):
    return isinstance(x, str) and x.strip() and x.isprintable() and len(x) <= limit


def vowels(word):
    groups = re.findall("[aeiouáéíóúü]+", word.lower().replace("que", "ke").replace("qui", "ki"))
    return "".join(group[-1] for group in groups) or "i"


def score(data):
    """Check the whole timeline before starting FFmpeg. Times are absolute seconds."""
    require(isinstance(data, dict), "Expected a JSON object")
    for key in ("title", "subtitle"):
        require(label(data.get(key), 30), f"Invalid {key}")
    names, colors = data.get("names"), data.get("colors")
    require(isinstance(names, list) and len(names) == 2 and all(label(n, 24) for n in names),
            "Expected two names")
    require(isinstance(colors, list) and len(colors) == 2 and
            all(isinstance(c, str) and re.fullmatch("#[0-9a-fA-F]{6}", c) for c in colors),
            "Expected two #RRGGBB colors")
    duration, bpm = data.get("duration"), data.get("bpm")
    require(number(duration) and 0.04 <= duration <= 600, "duration must be 0.04–600 seconds")
    require(number(bpm) and 30 <= bpm <= 240, "bpm must be 30–240")
    turns = data.get("turns")
    require(isinstance(turns, list) and turns, "Expected at least one turn")
    laugh = data.get("laugh")
    if laugh is not None:
        require(isinstance(laugh, dict) and type(laugh.get("side")) is int and
                laugh["side"] in (0, 1) and number(laugh.get("end")) and 0 < laugh["end"] <= duration,
                "Invalid opening laugh")
    result = []
    previous = 0
    for i, turn in enumerate(turns, 1):
        err = f"Turn {i}: "
        require(isinstance(turn, dict), err + "expected an object")
        a, b = turn.get("start"), turn.get("end")
        require(number(a) and number(b) and previous <= a < b <= duration and b-a >= .03999,
                err + "overlap, invalid timing or outside duration")
        previous = b
        require(type(turn.get("side")) is int and turn["side"] in (0, 1), err + "side must be 0 or 1")
        require(turn.get("pose") in ("shock", "smirk", "accuse", "calm"), err + "unknown pose")
        require(turn.get("shot") in ("bill", "dot", "ring", "duo", "close"), err + "unknown shot")
        if turn["shot"] == "bill":
            require(all(label(turn.get(k), 14) for k in ("label", "value")), err + "missing bill label/value")
            require(label(turn.get("detail", "Identidad visual"), 30), err + "invalid bill detail")
        require(label(turn.get("text"), 64), err + "expected 1–64 printable characters")
        words = turn["text"].split()
        if "beats" in turn:
            beats = turn["beats"]
            require(isinstance(beats, list) and len(beats) == len(words)-1 and all(map(number, beats)),
                    err + "supply one beat per word after the first")
            marks = [a, *beats, b]
            require(all(x < y for x, y in zip(marks, marks[1:])), err + "beats must increase inside turn")
        else:
            weights = [.37 + .6*len(vowels(w)) + .073*len(w) + .26*(w[-1] in '!?.,') for w in words]
            marks = [a, *(a + (b-a)*np.cumsum(weights)[:-1]/sum(weights)), b]
        result.append(dict(turn, words=list(zip(marks, marks[1:], words))))
    require(not laugh or laugh["end"] <= result[0]["start"], "Laugh overlaps first turn")
    return result


def levels(path, duration):
    """20 ms Hann windows, as in the original cut. No audio files are generated."""
    with wave.open(str(path), "rb") as src:
        rate, channels = src.getframerate(), src.getnchannels()
        require(src.getsampwidth() == 2 and channels in (1, 2) and 8000 <= rate <= 96000,
                "Use a 16-bit mono or stereo PCM WAV at 8–96 kHz")
        count = round(duration*rate)
        raw = src.readframes(count)
        require(len(raw) == count*channels*2, "Audio shorter than the scene")
    mono = np.frombuffer(raw, dtype="<i2").reshape(-1, channels).mean(axis=1)
    width = round(rate/50)
    # Chunk the FFT to keep scratch buffers small on longer dialogues.
    windows = np.pad(mono, (0, -len(mono) % width)).reshape(-1, width)
    voice, bass = [], []
    for i in range(0, len(windows), 512):
        bins = abs(np.fft.rfft(windows[i:i+512]*np.hanning(width), axis=1))
        voice.extend(np.sqrt(np.mean(bins[:, 6:74]**2, axis=1)))
        bass.extend(bins[:, 1:4].mean(axis=1))
    v = (np.array(voice) - np.percentile(voice, 8)) / max(1., np.percentile(voice, 92))
    return np.clip(v, 0, 1), np.clip(np.array(bass)/max(1., np.percentile(bass, 95)), 0, 1)


def mouth(turn, t, energy):
    """Estimated vowel and opening, with short closures on initial p/b/m."""
    for start, end, word in turn["words"]:
        if start <= t < end:
            sounds = vowels(word)
            phase = (t-start)*len(sounds)/(end-start)
            vowel = sounds[min(int(phase), len(sounds)-1)]
            opening = (.26 + .73*abs(math.sin(math.pi*(phase+.05))))*(.50 + .67*energy)
            if word.strip("«¡¿").lower().startswith(("p", "b", "m")) and t-start < .021:
                opening = .035
            if vowel in "iíeé":
                opening *= .76
            if energy < .038:
                opening *= .43
            return min(1., opening), vowel
    return 0., "a"


def frame(data, turns, t, audio=None, classic=None):
    lead = .056 if classic else 0
    turn = next((q for q in reversed(turns) if q["start"]-lead <= t), None)
    # Hold the last camera through short pauses. Only the final line cuts back to VS.
    if turn is turns[-1] and t >= turn["end"]+(.193 if classic else .20):
        turn = None
    if audio is None:
        voice, bass = .68, 0
    else:
        index = min(int(t*50), len(audio[0])-1)
        voice, bass = audio[0][index], audio[1][index]
    lips = mouth(turn, t + (.012 if classic else 0), voice) if turn else (0., "a")
    if classic:
        return classic(data, turns, turn, t, lips, float(bass))
    if data.get("laugh") and t < data["laugh"]["end"]:
        lips = ((.32 + .65*abs(math.sin(t*16.1)))*(.55+.55*voice), "a")
    return draw(data, turn, t, lips, bass)


def render(data, output, wav=None, width=1280, credit=None, classic=False):
    turns = score(data)
    renderer = None
    if classic:
        try:
            from gallos_classic import draw as renderer
        except ImportError as exc:
            raise RuntimeError(f"Clásica requires Pycairo (python -m pip install pycairo): {exc}") from exc
    require(credit is None or label(credit, 95), "Invalid credit")
    data = dict(data, credit=credit)
    output = Path(output)
    require(output.suffix.lower() == ".mp4", "Output must end in .mp4")
    if output.exists():
        raise FileExistsError(f"Output already exists: {output}")
    frames = math.ceil(data["duration"]*FPS - 1e-8)
    audio = levels(wav, data["duration"]) if wav else None
    inputs = ["-i", str(Path(wav).resolve()), "-map", "0:v", "-map", "1:a", "-c:a", "aac",
              "-b:a", "192k", "-af", f"atrim=end={data['duration']},apad"] if wav else ["-an"]
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        movie = Path(tmp)/"render.mp4"
        cmd = ["ffmpeg", "-nostdin", "-v", "error", "-n", "-f", "rawvideo", "-pix_fmt", "rgb24",
               "-s", "1920x1080", "-r", str(FPS), "-i", "pipe:0", *inputs,
               "-map_metadata", "-1", "-vf", f"scale={width}:-2:flags=lanczos:out_color_matrix=bt709",
               "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-pix_fmt", "yuv420p",
               "-c:v", "libx264", "-threads", "4", "-preset", "veryfast", "-crf", "18",
               "-movflags", "+faststart", "-t", str(frames/FPS), str(movie)]
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
            for i in range(frames):
                encoder.stdin.write(frame(data, turns, i/FPS, audio, renderer).tobytes())
        if encoder.returncode:
            raise RuntimeError(f"FFmpeg exited with {encoder.returncode}")
        # Exclusive creation also protects a destination created during rendering.
        with output.open("xb") as target, movie.open("rb") as source:
            while chunk := source.read(1024*1024):
                target.write(chunk)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scene", nargs="?", type=Path, default=EXAMPLE, help="editable JSON score")
    parser.add_argument("--audio", type=Path, help="your own PCM WAV, starting at time zero")
    parser.add_argument("--credit", help="on-screen credit at the end (up to 95 characters)")
    parser.add_argument("--classic", action="store_true", help="original Clásica vector cast and set (Pycairo)")
    parser.add_argument("--width", type=int, choices=(640, 960, 1280, 1920), default=1280)
    parser.add_argument("-o", "--output", type=Path, default=Path("gallos.mp4"))
    args = parser.parse_args()
    try:
        data = json.loads(args.scene.read_text(encoding="utf-8-sig"))
        render(data, args.output, args.audio, args.width, args.credit, args.classic)
    except (OSError, ValueError, RuntimeError, wave.Error, EOFError) as exc:
        parser.error(str(exc))
    print(args.output)


if __name__ == "__main__":
    main()
