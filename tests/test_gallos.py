"""Exercise the free dialogue renderer with the shipped scene and synthetic audio."""
import json
import subprocess
import sys
import wave

import numpy as np
import pytest

from conftest import needs_ffmpeg
import gallos


@pytest.fixture
def scene():
    return json.loads(gallos.EXAMPLE.read_text(encoding="utf-8"))


def test_classic_cues_and_lips(scene):
    turns = gallos.score(scene)
    assert [q["side"] for q in turns] == [1, 0, 1, 0]
    assert turns[1]["words"][1] == (6.21, 6.665, "factura.")
    assert gallos.mouth(turns[1], 6.1, 1)[0] > gallos.mouth(turns[1], 6.1, 0)[0]
    assert gallos.mouth(turns[1], 6.665, 1)[0] == 0
    assert gallos.mouth(turns[2], 7.43, 1)[0] < .05
    assert gallos.frame(scene, turns, 5.2).size == (1920, 1080)
    assert gallos.frame(scene, turns, 7.6).tobytes() != gallos.frame(scene, turns, 9.0).tobytes()


@pytest.mark.parametrize("change", [
    {"side": -1}, {"start": 5.4}, {"end": 13}, {"shot": "invalid"}, {"pose": "invalid"},
    {"label": ""}, {"text": "  "}, {"beats": [6.8]}, {"beats": [6, 6.1]},
])
def test_bad_turn_is_rejected_before_render(scene, change):
    scene["turns"][1].update(change)
    with pytest.raises(ValueError, match="Turn 2"):
        gallos.score(scene)


def test_audio_windows(tmp_path):
    path = tmp_path/"signal.wav"
    samples = np.zeros(4800)
    samples[2400:] = np.sin(np.arange(2400)*2*np.pi*550/24000)*10000
    with wave.open(str(path), "wb") as stream:
        stream.setparams((1, 2, 24000, 0, "NONE", ""))
        stream.writeframes(samples.astype("<i2").tobytes())
    voice, bass = gallos.levels(path, .2)
    assert len(voice) == len(bass) == 10
    assert voice[1] == 0 and voice[7] > .9
    with pytest.raises(ValueError, match="shorter"):
        gallos.levels(path, .3)


@needs_ffmpeg
@pytest.mark.parametrize("sound", [False, True])
def test_render_edited_score(scene, tmp_path, sound):
    scene.pop("laugh")
    scene.update(duration=.4, names=["Ana", "Luis"], colors=["#fcac20", "#abff77"], turns=[
        dict(side=0, start=0, end=.2, text="Una pregunta", pose="calm", shot="duo"),
        dict(side=1, start=.2, end=.4, text="¿Qué tal?", pose="shock", shot="close"),
    ])
    source, output = tmp_path/"guion.json", tmp_path/"test.mp4"
    source.write_text(json.dumps(scene), encoding="utf-8")
    cmd = [sys.executable, gallos.__file__, str(source), "-o", str(output), "--width", "640"]
    if sound:
        path = tmp_path/"test.wav"
        with wave.open(str(path), "wb") as stream:
            stream.setparams((2, 2, 44100, 0, "NONE", ""))
            stream.writeframes(bytes(44100*4))
        cmd.extend(["--audio", str(path), "--credit", "Test"])
    subprocess.run(cmd, check=True, cwd=tmp_path)
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-of", "json", "-show_streams", str(output)]))
    video = info["streams"][0]
    assert (video["codec_name"], video["width"], video["height"], video["nb_frames"]) == ("h264", 640, 360, "10")
    assert len(info["streams"]) == (2 if sound else 1)
    if sound:
        assert info["streams"][1]["codec_name"] == "aac"
    before = output.read_bytes()
    with pytest.raises(FileExistsError):
        gallos.render(scene, output)
    assert output.read_bytes() == before


def test_classic_camera_holds_during_pause(scene):
    turns = gallos.score(scene)
    def selected(data, cues, turn, *args):
        return turn
    for frame_index, index in [(144, 0), (172, 1), (208, 2)]:
        assert gallos.frame(scene, turns, frame_index/25, classic=selected) is turns[index]
    assert gallos.frame(scene, turns, 10, classic=selected) is None


def test_original_vector_stage(scene):
    pytest.importorskip("cairo")
    from gallos_classic import draw
    turns = gallos.score(scene)
    for t in (.5, 3.52, 5.2, 6.32, 7.6, 9.04, 11.4):
        image = gallos.frame(scene, turns, t, classic=draw)
        assert image.size == (1920, 1080) and image.mode == "RGB"
        assert image.getextrema()[0][1] > 220
    before = gallos.frame(scene, turns, 5.2, classic=draw)
    turns[0]["value"] = "450 €"
    after = gallos.frame(scene, turns, 5.2, classic=draw)
    assert before.tobytes() != after.tobytes()


@needs_ffmpeg
def test_original_vector_render_without_audio(scene, tmp_path):
    pytest.importorskip("cairo")
    scene.pop("laugh")
    scene.update(duration=.4, turns=[
        dict(side=0, start=0, end=.2, text="Hola", pose="calm", shot="close"),
        dict(side=1, start=.2, end=.4, text="¿Qué tal?", pose="shock", shot="duo"),
    ])
    target = tmp_path/"original.mp4"
    gallos.render(scene, target, width=640, classic=True)
    streams = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                                       "stream=codec_name", "-of", "csv=p=0", str(target)])
    assert streams.strip() == b"h264"
