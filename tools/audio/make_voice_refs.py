#!/usr/bin/env python3
"""Reference clips for Chatterbox voice cloning: ~8 s of each speaker's clean
Kokoro voice (no effects).  Chatterbox copies the voice and adds emotion.
  python3 tools/audio/make_voice_refs.py [outdir]"""
import os, sys
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
sys.path.insert(0, os.path.dirname(__file__))
import make_voices as MV

LINES = ["We hold this line together, no matter what comes through those doors.",
         "Stay sharp out there. Every room is a new fight, and I intend to win all of them."]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    out = args[0] if args else "/tmp/wr/voice_refs"
    os.makedirs(out, exist_ok=True)
    k = Kokoro("/tmp/tts/kokoro-v1.0.int8.onnx", "/tmp/tts/voices-v1.0.bin")
    for spk, (voice, speed, fx) in MV.SPEAKERS.items():
        if os.path.exists(os.path.join(out, spk + ".wav")) and "--force" not in sys.argv:
            continue
        parts = []
        for line in LINES:
            a, sr = k.create(line, voice=voice, speed=speed, lang="en-gb" if voice.startswith("b") else "en-us")
            parts += [a, np.zeros(int(sr * 0.35), dtype=a.dtype)]
        sf.write(os.path.join(out, spk + ".wav"), np.concatenate(parts), sr)
    print("refs:", len(MV.SPEAKERS))


if __name__ == "__main__":
    main()
