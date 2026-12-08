#!/usr/bin/env python3
"""
War Room - Act II soundtrack (Levels 6-8 + their bosses), synthesized with
the same engine as make_music.py so the loops fit the first five levels.

  level6 / boss6  Verdant Ruins   marimba ostinato, hand drums, wooden flute
  level7 / boss7  Drowned Fleet   sea-shanty 6/8 feel, squeezebox, low choir
  level8 / boss8  Dragon Spire    gothic choir, timpani, brass, organ

  python3 tools/audio/make_music_act2.py [names...]
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import make_music as M          # noqa: E402
import instruments as I         # noqa: E402
from dsp import reseed, n_of     # noqa: E402

Song, seq, chord_root, chord_notes = M.Song, M.seq, M.chord_root, M.chord_notes
pad_chords, bass_line, arp, drum_pattern, sum_pad, save = M.pad_chords, M.bass_line, M.arp, M.drum_pattern, M.sum_pad, M.save


def flute(f, d, v=1.0):
    return I.lead(f, d, v, "sine", fc=3000, vib=0.25, a=0.05, r=0.2)


def squeeze(freqs, d, v=1.0):
    return I.organ(freqs, d, v)


def track_l6():
    reseed(66)
    s = Song("level6", 104, 16)
    ch = ["Dm", "Dm", "Bb", "C", "Dm", "Dm", "Gm", "A", "Dm", "F", "C", "Bb", "Gm", "Bb", "A", "A"]
    for i, c in enumerate(ch):                       # marimba ostinato
        notes = chord_notes(c, 4)
        for j, idx in enumerate([0, 2, 1, 2, 0, 2, 1, 2]):
            s.add("mar", i * 4 + j * 0.5, I.marimba(I.hz(notes[idx % len(notes)]), 0.4, 0.8 if j % 4 == 0 else 0.55), 1, 0.25 * (1 if j % 2 else -1))
    for b in range(16):                               # hand drums + shaker
        for bt, f, g in ((0, 150, 1), (1.5, 120, 0.7), (2, 150, 0.8), (3, 95, 0.9), (3.5, 120, 0.5)):
            s.add("tom", b * 4 + bt, I.tom(f, g, decay=0.22), 1, -0.2)
        for k in range(8):
            s.add("shk", b * 4 + k * 0.5, I.shaker(0.5 if k % 2 else 0.3), 1, 0.3)
    s.add("drone", 0, I.drone(I.hz("D2"), s.len_s + 1, 0.7, fc=500, lfo=0.1))
    bass_line(s, "bass", ch, [0, None, 0, 7, None, 0, 7, None], 2, gain=0.7, bright=900)
    pad_chords(s, "pad", ch, lambda fr, d: I.strings(fr, d, 0.8, fc=1800, a=0.5, r=0.8), 3, gain=0.45)
    mel = seq("D5:1.5 E5:.5 F5 A5 | G5:1.5 F5:.5 E5:2 | D5 F5 E5:1.5 C5:.5 | D5:3 r |"
              "F5:1.5 G5:.5 A5 C6 | Bb5 A5 G5:2 | A5:1.5 G5:.5 F5 E5 | D5:3 r")
    s.melody("lead", 32, mel, flute, gain=0.85, pan=0.05)
    out = s.render({"mar": 0.2, "tom": 0.12, "pad": 0.35, "lead": 0.35, "shk": 0.1},
                   {"mar": 0.9, "tom": 0.8, "shk": 0.35, "drone": 0.5, "bass": 0.7, "pad": 0.6, "lead": 0.85}, decay=1.8)
    save(s, out)


def track_l7():
    reseed(77)
    s = Song("level7", 120, 16, beats=3)              # waltz/shanty lilt
    ch = ["Am", "Am", "G", "Am", "Am", "C", "G", "E", "F", "C", "G", "Am", "F", "G", "E", "E"]
    for i, c in enumerate(ch):
        r = chord_root(c, 2)
        s.add("bass", i * 3, I.bass(I.hz(r), s.sec(0.9), 0.9, bright=800), 1)
        fr = [I.hz(m) for m in chord_notes(c, 4)]
        for bt in (1, 2):
            s.add("box", i * 3 + bt, squeeze(fr, s.sec(0.6), 0.7), 1, 0.15)
        s.add("kick", i * 3, I.kick(0.8, f0=110, f1=45, decay=0.3), 1)
        s.add("tom", i * 3 + 1.5, I.tom(110, 0.5, decay=0.2), 1, -0.2)
    pad_chords(s, "choir", ch, lambda fr, d: I.choir(fr, d, 0.8, "oo", a=0.4, r=0.6), 3, gain=0.4, beats_per=3)
    mel = seq("E5 A5 A5 | A5:2 B5 | C6 B5 A5 | E5:3 | E5 A5 A5 | A5:2 B5 | C6 D6 B5 | G5:3 |"
              "A5 F5 A5 | G5:2 E5 | D5 E5 G5 | A5:3 | F5 A5 C6 | B5:2 G5 | G#5 B5 E6 | E6:3")
    s.melody("lead", 0, mel, lambda f, d: I.lead(f, d, 0.9, "saw", fc=2200, vib=0.1, a=0.02), gain=0.55, pan=-0.1)
    for b in range(0, 48, 6):
        s.add("bell", b, I.bell(I.hz("A5"), 1.5, 0.25, decay=1.6), 1, 0.4)
    out = s.render({"box": 0.25, "choir": 0.4, "lead": 0.3, "bell": 0.5},
                   {"bass": 0.8, "box": 0.6, "kick": 0.7, "tom": 0.6, "choir": 0.6, "lead": 0.8, "bell": 0.4}, decay=2.2)
    save(s, out)


def track_l8():
    reseed(88)
    s = Song("level8", 92, 16)
    ch = ["Cm", "Cm", "Ab", "Bb", "Cm", "Cm", "Fm", "G", "Ab", "Eb", "Fm", "G", "Cm", "Ab", "G", "G"]
    pad_chords(s, "choir", ch, lambda fr, d: I.choir(fr, d, 1.0, "ah", a=0.5, r=0.8), 3, gain=0.6)
    pad_chords(s, "organ", ch[8:], lambda fr, d: I.organ(fr, d, 0.6), 3, start_bar=8, gain=0.35)
    for i, c in enumerate(ch):
        s.add("timp", i * 4, I.timpani(I.hz(chord_root(c, 2)), 0.9))
        if i % 2 == 1:
            s.add("timp", i * 4 + 3, I.timpani(I.hz(chord_root(c, 2)), 0.5))
        for j in range(8):
            s.add("ost", i * 4 + j * 0.5, I.staccato_strings(I.hz(chord_root(c, 3) + (0 if j % 2 == 0 else 7)), s.sec(0.3), 0.7), 1, -0.2)
    s.add("drone", 0, I.drone(I.hz("C2"), s.len_s + 1, 0.8, fc=400, lfo=0.07))
    mel = seq("G4:2 C5 D5 | Eb5:3 D5 | C5 Bb4 C5 G4 | G4:4 | Ab4:2 C5 Eb5 | F5:3 Eb5 | D5 C5 D5 B4 | G4:4")
    s.melody("brass", 32, mel, lambda f, d: I.brass(f, d, 0.9, bright=2200), gain=0.75)
    s.add("cym", 32, I.crash(0.6))
    s.add("gong", 0, I.gong(55, 0.6))
    out = s.render({"choir": 0.4, "organ": 0.4, "timp": 0.3, "ost": 0.15, "brass": 0.3, "cym": 0.2, "gong": 0.5},
                   {"choir": 0.7, "organ": 0.5, "timp": 0.9, "ost": 0.6, "drone": 0.5, "brass": 0.8, "cym": 0.4, "gong": 0.6}, decay=2.6)
    save(s, out)


BOSS2 = {
    "boss6": dict(bpm=134, ch=["Dm", "Bb", "C", "A"], pal="jungle"),
    "boss7": dict(bpm=128, ch=["Am", "F", "G", "E"], pal="sea"),
    "boss8": dict(bpm=144, ch=["Cm", "Ab", "Bb", "G"], pal="dragon"),
}


def track_boss2(name, cfg):
    reseed(sum(map(ord, name)) + 7)
    s = Song(name, cfg["bpm"], 12)
    ch = cfg["ch"] * 3
    pal = cfg["pal"]
    K = I.kick(1.0, f0=150, f1=44, decay=0.26)
    S = I.snare(1.0, tone=200, decay=0.14)
    drum_pattern(s, 4, [("kick", 0, K, 1, 0), ("kick", 2, K, 0.9, 0), ("snare", 1, S, 1, 0), ("snare", 3, S, 1, 0)])
    drum_pattern(s, 8, [("kick", b * 0.5, K, 0.85 if b % 2 else 1.0, 0) for b in range(8)] + [("snare", 1, S, 1, 0), ("snare", 3, S, 1, 0)], start_bar=4)
    s.add("cym", 16, I.crash(0.9))
    s.add("cym", 32, I.crash(1.0))
    riff = [(12, .5), (12, .5), (15, .5), (12, .5), (17, .5), (15, .5), (12, 1)]
    for i, c in enumerate(ch):
        r2, r3 = chord_root(c, 2), chord_root(c, 3)
        if pal == "jungle":
            notes = chord_notes(c, 4)
            for j in range(16):
                s.add("ost", i * 4 + j * 0.25, I.marimba(I.hz(notes[[0, 2, 1, 2][j % 4]] + (12 if j % 8 >= 4 else 0)), 0.2, 0.7), 1, 0.2)
            for bt, f in ((0.75, 160), (1.75, 130), (2.75, 110), (3.5, 90)):
                s.add("perc", i * 4 + bt, I.tom(f, 0.8, decay=0.2), 1, -0.3)
            s.add("timp", i * 4, I.timpani(I.hz(r2), 0.8))
        elif pal == "sea":
            fr = [I.hz(m) for m in chord_notes(c, 4)]
            for j in range(8):
                s.add("ost", i * 4 + j * 0.5, squeeze(fr, s.sec(0.4), 0.6 if j % 2 else 0.8), 1, 0.1)
            s.add("stab", i * 4, I.choir([I.hz(m) for m in chord_notes(c, 3)], s.sec(4), 1.0, "oo", a=0.2, r=0.5), 0.8)
            s.add("perc", i * 4 + 2, I.anvil(600, 0.5), 1, 0.4)
        elif pal == "dragon":
            s.add("stab", i * 4, I.choir([I.hz(m) for m in chord_notes(c, 3)], s.sec(4), 1.0, "ah", a=0.1, r=0.6), 0.9)
            s.add("timp", i * 4, I.timpani(I.hz(r2), 1.0))
            s.add("timp", i * 4 + 2.5, I.timpani(I.hz(r2), 0.6))
            for j in range(8):
                s.add("ost", i * 4 + j * 0.5, I.power_chord(I.hz(r2), s.sec(0.45), 0.8 if j % 4 == 0 else 0.5, mute=(j % 4 != 0)), 1, 0)
        if i >= 4:
            b = i * 4
            for iv, d in riff:
                if pal == "jungle":
                    sig = flute(I.hz(r3 + iv + 12), s.sec(d) * 0.9, 0.9)
                elif pal == "sea":
                    sig = I.lead(I.hz(r3 + iv), s.sec(d) * 0.92, 0.9, "saw", fc=2600, vib=0.15)
                else:
                    sig = I.brass(I.hz(r3 + iv), s.sec(d) * 0.92, 1.0, bright=3000, a=0.02)
                s.add("lead", b, sig, 0.7 if i < 8 else 0.85, 0.1)
                b += d
    bass_line(s, "bass", ch, [0, 0, 0, 12, 0, 0, 12, 0], 1, gain=0.9, bright=1400, drive=2.0)
    out = s.render({"stab": 0.3, "lead": 0.3, "snare": 0.22, "timp": 0.3, "cym": 0.2, "ost": 0.12, "perc": 0.3},
                   {"kick": 0.95, "snare": 0.65, "ost": 0.7, "stab": 0.6, "lead": 0.8, "timp": 0.8, "bass": 0.8, "cym": 0.4, "perc": 0.6},
                   decay=1.7, rms=0.17)
    save(s, out)


def main():
    os.makedirs(M.OUT, exist_ok=True)
    only = sys.argv[1:]
    jobs = [("level6", track_l6), ("level7", track_l7), ("level8", track_l8)]
    for name, cfg in BOSS2.items():
        jobs.append((name, (lambda n=name, c=cfg: track_boss2(n, c))))
    meta_path = os.path.join(M.OUT, "music_meta.json")
    if os.path.exists(meta_path):
        M.META.update(json.load(open(meta_path)))
    for name, fn in jobs:
        if only and name not in only:
            continue
        fn()
    with open(meta_path, "w") as f:
        json.dump(M.META, f, indent=1)


if __name__ == "__main__":
    main()
