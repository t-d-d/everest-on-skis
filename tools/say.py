"""Makes the radio's voice.   python tools/say.py            all of it
                           python tools/say.py k2         what is said on one mountain (general: what may be said on any)
What is said anywhere is in tools/phrases.json: assets/radio.mp3 and .json. What is said at a place is its `radio` in the descent's file: mountains/<name>/radio.mp3 and .json.
Each clip is kept in data/voice/ as a .wav, under its name and its words, so only what is new is spoken again. The voice is data/voice/northern_english_male.onnx, a free Piper voice."""
import json, pathlib, subprocess, sys, tempfile, wave, zlib
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[1]
KEEP = ROOT / 'data/voice'
HASTE = ('crev', 'rock', 'tips', 'ice', 'crust')  # said faster
file = lambda k, words: KEEP / f'{k}-{zlib.crc32(words.encode()):08x}.wav'


def aloud(name, words):
    """names the voice would get wrong are spelled as they sound, only for it: `spoken` in the mountain's build.json"""
    f = ROOT / 'mountains' / name / 'build.json'
    for a, b in (json.loads(f.read_text()).get('spoken', {}) if f.exists() else {}).items():
        words = words.replace(a, b)
    return words


def speak(todo):
    from piper import PiperVoice, SynthesisConfig
    v = PiperVoice.load(KEEP / 'northern_english_male.onnx')
    for k, words in todo.items():
        print('  saying', k)
        with wave.open(str(file(k, words)), 'wb') as w:
            v.synthesize_wav(words, w, syn_config=SynthesisConfig(length_scale=.84 if k in HASTE else .95))


def join(clips, out):
    """one sound file, and a list of where each clip starts, how long it is and what it says"""
    parts, index, t = [], {}, 0
    for k, (words, said) in clips.items():
        w = wave.open(str(file(k, said)))
        rate = w.getframerate()
        a = np.frombuffer(w.readframes(w.getnframes()), '<i2').astype('f4')
        loud = np.abs(a) > 350
        a = a[max(0, np.argmax(loud) - 800):len(a) - np.argmax(loud[::-1]) + 1500]
        a = a * 26000 / np.abs(a).max()
        gap = int(.3 * rate)
        index[k] = [round(t, 3), round(len(a) / rate, 3), words]
        parts += [a, np.zeros(gap, 'f4')]
        t += (len(a) + gap) / rate
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        with wave.open(f.name, 'wb') as w:
            w.setnchannels(1), w.setsampwidth(2), w.setframerate(rate)
            w.writeframes(np.concatenate(parts).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-b:a', '40k', str(out) + '.mp3'], check=True)
    pathlib.Path(str(out) + '.json').write_text(json.dumps(index, indent=0, ensure_ascii=False))
    print(f'{out.relative_to(ROOT)}: {len(clips)} clips, {t:.0f} s')


if __name__ == '__main__':
    KEEP.mkdir(parents=True, exist_ok=True)
    sets = {'general': json.loads((ROOT / 'tools/phrases.json').read_text())}
    sets |= json.loads(subprocess.check_output(['node', ROOT / 'tools/words.mjs']))
    for name in sys.argv[1:] or sets:
        clips = {k: (w, aloud(name, w)) for k, w in sets[name].items()}
        todo = {k: a for k, (w, a) in clips.items() if not file(k, a).exists()}
        if todo:
            speak(todo)
        if clips:
            join(clips, ROOT / ('assets/radio' if name == 'general' else f'mountains/{name}/radio'))
