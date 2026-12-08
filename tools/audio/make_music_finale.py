#!/usr/bin/env python3
"""
War Room - campaign victory music (Step 65), same engine as make_music.py.

  victory        the victory anthem: brass melody over choir, strings,
                 timpani and a marching snare (D major, 108 bpm, loops) -
                 plays in the "All 8 levels cleared" hall and during the
                 celebration with everyone you met
  sting_finale   a big fanfare as the celebration starts (brass rise,
                 choir "ah", bells, cymbal swell)

  python3 tools/audio/make_music_finale.py
"""
import json
import os
import sys

import numpy as np
from scipy import signal

sys.path.insert(0, os.path.dirname(__file__))
import make_music as M          # noqa: E402
import instruments as I         # noqa: E402
from dsp import reseed, n_of     # noqa: E402

Song, seq, chord_notes = M.Song, M.seq, M.chord_notes
pad_chords, bass_line, sum_pad, save, save_sting = M.pad_chords, M.bass_line, M.sum_pad, M.save, M.save_sting


def brass_lead(f, d, v=1.0):
    return I.brass(f, d, v, bright=3200, a=0.04, r=0.25)


def track_victory():
    reseed(808)
    s = Song("victory", 108, 16)
    ch = ["D", "A", "Bm", "G", "D", "A", "G", "A",
          "Bm", "G", "D", "A", "G", "A", "D", "D"]
    pad_chords(s, "choir", ch, lambda fr, d: I.choir(fr, d, 0.8, "ah", a=0.5, r=1.0), 3, gain=0.5)
    pad_chords(s, "str", ch, lambda fr, d: I.strings(fr, d, 0.9, fc=3000, a=0.25, r=0.6), 4, gain=0.45, pan=0.15)
    bass_line(s, "bass", ch, [0, None, 7, None, 0, 7, 12, 7], 2, gain=0.8, bright=1100)
    for b in range(16):                                   # march: timpani on 1 and 3, snare rolls into each phrase
        s.add("timp", b * 4, I.timpani(I.hz(chord_notes(ch[b], 2)[0]), 0.9 if b % 4 == 0 else 0.6), 1, -0.1)
        s.add("timp", b * 4 + 2, I.timpani(I.hz(chord_notes(ch[b], 2)[0]), 0.5), 1, -0.1)
        for k in range(4):
            s.add("snr", b * 4 + k, I.snare(0.55 if k % 2 else 0.35, tone=220, decay=0.1), 1, 0.2)
        if b % 4 == 3:
            for k in range(8):
                s.add("snr", b * 4 + 2 + k * 0.25, I.snare(0.25 + 0.05 * k, tone=230, decay=0.07), 1, 0.2)
        if b % 4 == 0:
            s.add("cym", b * 4, I.crash(0.6 if b else 0.8, decay=2.0), 1, 0.0)
    mel = seq("D5:1.5 F#5:.5 A5:2 | E5:1.5 F#5:.5 E5 C#5 | D5:1.5 F#5:.5 B5:2 | A5 G5 F#5 E5 |"
              "F#5:1.5 A5:.5 D6:2 | C#6:1.5 B5:.5 A5:2 | B5 A5 G5 B5 | A5:3 r |"
              "B5:1.5 A5:.5 F#5 D5 | G5:1.5 F#5:.5 E5 D5 | F#5 A5 D6 F#6 | E6:2 C#6:2 |"
              "B5 D6 G6 F#6 | E6 D6 C#6 E6 | D6:4 | r:4")
    s.melody("lead", 0, mel, brass_lead, gain=0.9, pan=-0.05)
    counter = seq("r:4 | r:4 | r:4 | r:4 | D4:2 F#4:2 | E4:2 C#4:2 | D4 B3 G3 B3 | C#4:4 |"
                  "D4:2 B3:2 | B3:2 G3:2 | A3:2 D4:2 | E4:2 A3:2 | G3:2 B3:2 | C#4:2 E4:2 | F#4:4 | r:4")
    s.melody("horn", 0, counter, lambda f, d: I.brass(f, d, 0.7, bright=1600, a=0.08, r=0.3), gain=0.55, pan=0.3)
    for b in (0, 4, 8, 12):                               # bells at each phrase
        s.add("bell", b * 4, I.bell(I.hz(chord_notes(ch[b], 5)[0]), 2.5, 0.6, decay=2.6), 1, 0.35)
    out = s.render({"choir": 0.45, "str": 0.4, "lead": 0.3, "horn": 0.3, "bell": 0.5, "snr": 0.1, "timp": 0.2},
                   {"choir": 0.6, "str": 0.6, "bass": 0.65, "timp": 0.8, "snr": 0.45, "cym": 0.4, "lead": 0.9, "horn": 0.6, "bell": 0.5},
                   decay=2.2, rms=0.15)
    save(s, out)


def sting_finale():
    reseed(809)
    out = np.zeros(n_of(7.0))

    def put(t, x, g=1.0):
        i = n_of(t)
        L = min(len(x), len(out) - i)
        out[i:i + L] += x[:L] * g
    put(0.0, I.swell(1.4, 300, 6000, 0.7))
    for k, n in enumerate(["D4", "F#4", "A4", "D5", "F#5"]):          # brass rise
        put(0.2 + k * 0.16, I.brass(I.hz(n), 0.16, 1.0, bright=3400, a=0.01))
    put(1.0, sum_pad([I.hz(n) for n in ("D4", "F#4", "A4", "D5", "A5")], 3.6, I.brass, bright=3600, a=0.03), 1.25)
    put(1.0, I.choir([I.hz(n) for n in ("D4", "A4", "F#5")], 4.0, 1.0, "ah", a=0.15, r=1.6), 1.0)
    put(1.0, I.strings([I.hz(n) for n in ("D3", "A3", "D4", "F#4")], 4.2), 0.9)
    put(1.0, I.timpani(I.hz("D2"), 1.0, decay=2.0))
    put(1.0, I.crash(1.0, decay=3.0))
    put(1.0, I.gong(55, 0.6, 4.0), 0.5)
    for k, n in enumerate(["A5", "D6", "F#6", "A6"]):                   # bells sparkle
        put(1.2 + k * 0.22, I.bell(I.hz(n), 2.6, 0.7, decay=2.6), 0.7)
    put(3.0, I.timpani(I.hz("A1"), 0.7)); put(3.25, I.timpani(I.hz("A1"), 0.7)); put(3.5, I.timpani(I.hz("D2"), 1.0, decay=2.4))
    rv = M.reverb_ir(2.6, stereo=False)[0]
    out = out + signal.fftconvolve(out, rv)[:len(out)] * 0.35
    save_sting("sting_finale", out)


def main():
    os.makedirs(M.OUT, exist_ok=True)
    meta_path = os.path.join(M.OUT, "music_meta.json")
    if os.path.exists(meta_path):
        M.META.update(json.load(open(meta_path)))
    track_victory()
    sting_finale()
    with open(meta_path, "w") as f:
        json.dump(M.META, f, indent=1)


if __name__ == "__main__":
    main()
