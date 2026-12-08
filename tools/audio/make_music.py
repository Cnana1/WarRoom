#!/usr/bin/env python3
"""
War Room - procedural soundtrack.  Every note is synthesized here (no samples).

  python3 tools/audio/make_music.py            -> assets/audio/music/*.mp3
                                                  + loop points in music_meta.json

Loops are rendered seamlessly (the reverb/release tail is wrapped back onto
the start) and written with a short pre-roll/post-roll copy so that the game
can loop between loopStart/loopEnd with zero gap regardless of mp3 padding.
"""
import json
import os
import sys

import numpy as np
from scipy import signal

sys.path.insert(0, os.path.dirname(__file__))
from dsp import SR, hp, n_of, reseed, reverb_ir, rnd, write_mp3   # noqa: E402
import instruments as I                                           # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "assets", "audio", "music")

QUAL = {"": [0, 4, 7], "m": [0, 3, 7], "dim": [0, 3, 6], "sus4": [0, 5, 7], "sus2": [0, 2, 7],
        "7": [0, 4, 7, 10], "m7": [0, 3, 7, 10], "maj7": [0, 4, 7, 11], "5": [0, 7]}


def parse_chord(sym):
    root = sym[0]
    i = 1
    if len(sym) > 1 and sym[1] in "#b":
        root += sym[1]
        i = 2
    return root, sym[i:]


def chord_root(sym, octave):
    r, _ = parse_chord(sym)
    return I.midi(r + str(octave))


def chord_notes(sym, octave=3):
    r, q = parse_chord(sym)
    base = I.midi(r + str(octave))
    return [base + iv for iv in QUAL[q]]


def voice_lead(syms, octave=3, top=None):
    """choose inversions so consecutive chords move smoothly"""
    out, prev = [], None
    for s in syms:
        cands = []
        base = chord_notes(s, octave)
        for inv in range(len(base)):
            v = base[inv:] + [n + 12 for n in base[:inv]]
            for shift in (-12, 0):
                cands.append([n + shift for n in v])
        if prev is None:
            pick = min(cands, key=lambda v: abs(np.mean(v) - (I.midi("A3") if top is None else top)))
        else:
            pick = min(cands, key=lambda v: abs(np.mean(v) - np.mean(prev)) + 0.3 * abs(v[0] - prev[0]))
        out.append(pick)
        prev = pick
    return out


def seq(text):
    out = []
    for tok in text.replace("|", " ").split():
        if ":" in tok:
            n, d = tok.split(":")
            d = float(d)
        else:
            n, d = tok, 1.0
        out.append((None if n == "r" else I.midi(n), d))
    return out


class Song:
    def __init__(self, name, bpm, bars, beats=4, tail=4.0):
        self.name, self.bpm, self.bars, self.beats = name, bpm, bars, beats
        self.spb = 60.0 / bpm
        self.len_s = bars * beats * self.spb
        self.N = n_of(self.len_s)
        self.T = self.N + n_of(tail)
        self.buses = {}

    def sec(self, beats):
        return beats * self.spb

    def add(self, bus, beat, sig, gain=1.0, pan=0.0):
        if bus not in self.buses:
            self.buses[bus] = np.zeros((2, self.T))
        i = int(round(beat * self.spb * SR))
        if i >= self.T or i < 0:
            return
        L = min(len(sig), self.T - i)
        th = (pan + 1) * np.pi / 4
        b = self.buses[bus]
        b[0, i:i + L] += sig[:L] * gain * np.cos(th) * 1.4142
        b[1, i:i + L] += sig[:L] * gain * np.sin(th) * 1.4142

    def melody(self, bus, start_beat, notes, fn, gain=1.0, pan=0.0, legato=0.92, octave=0, **kw):
        b = start_beat
        for m, d in notes:
            if m is not None:
                self.add(bus, b, fn(I.hz(m + 12 * octave), self.sec(d) * legato, **kw), gain, pan)
            b += d
        return b

    def duck_env(self, depth=0.6, tau=0.12, every=1.0):
        t = np.arange(self.T) / SR
        ph = (t / self.spb) % every
        return 1 - depth * np.exp(-ph * self.spb / tau)

    def render(self, sends, gains=None, decay=1.8, damp=6500, duck=None, rms=0.15, eq_low=28):
        gains = gains or {}
        master = np.zeros((2, self.T))
        rin = np.zeros((2, self.T))
        for name, buf in self.buses.items():
            g = gains.get(name, 1.0)
            x = buf * g
            if duck and name in duck:
                x = x * duck[name]
            master += x
            rin += x * sends.get(name, 0.0)
        ir = reverb_ir(decay, damp=damp, stereo=True)
        for c in range(2):
            master[c] += signal.fftconvolve(rin[c], ir[c])[:self.T] * 0.9
        out = master[:, :self.N].copy()
        tail = master[:, self.N:]
        out[:, :tail.shape[1]] += tail
        for c in range(2):
            out[c] = hp(out[c], eq_low, 2)
        # loudness + soft limiter
        cur = np.sqrt(np.mean(out ** 2)) + 1e-9
        out *= rms / cur
        a = np.abs(out)
        knee = 0.82
        over = a > knee
        out[over] = np.sign(out[over]) * (knee + (1 - knee) * np.tanh((a[over] - knee) / (1 - knee)))
        out *= 0.97 / max(0.97, np.max(np.abs(out)))
        return out


META = {}


def save(song, out, pre=0.6, post=0.6, bitrate="112k"):
    P, Q = n_of(pre), n_of(post)
    full = np.concatenate([out[:, -P:], out, out[:, :Q]], axis=1)
    path = os.path.join(OUT, song.name + ".mp3")
    write_mp3(path, full, bitrate)
    META[song.name] = {"loopStart": round(P / SR, 5), "loopEnd": round((P + song.N) / SR, 5),
                       "bpm": song.bpm, "bars": song.bars}
    print("  %-14s %5.1fs  %4d KB" % (song.name, song.len_s, os.path.getsize(path) // 1024))


def save_sting(name, x, bitrate="112k"):
    x = np.asarray(x)
    x = x * (0.95 / (np.max(np.abs(x)) + 1e-9))
    path = os.path.join(OUT, name + ".mp3")
    write_mp3(path, x, bitrate)
    META[name] = {"sting": True}
    print("  %-14s sting    %4d KB" % (name, os.path.getsize(path) // 1024))


# ======================================================================
# helpers shared by tracks
# ======================================================================
def pad_chords(s, bus, chords, fn, octave=3, bars=None, start_bar=0, gain=1.0, pan=0.0, beats_per=4, **kw):
    voiced = voice_lead(chords, octave)
    for i, v in enumerate(voiced):
        b = (start_bar + i) * s.beats
        s.add(bus, b, fn([I.hz(m) for m in v], s.sec(beats_per), **kw), gain, pan)


def bass_line(s, bus, chords, pattern, octave=2, fn=None, gain=1.0, start_bar=0, step=0.5, **kw):
    fn = fn or I.bass
    for i, c in enumerate(chords):
        r = chord_root(c, octave)
        for j, iv in enumerate(pattern):
            if iv is None:
                continue
            s.add(bus, (start_bar + i) * s.beats + j * step, fn(I.hz(r + iv), s.sec(step) * 0.9, **kw), gain)


def arp(s, bus, chords, pattern, octave=4, fn=None, step=0.25, gain=1.0, start_bar=0, pan_alt=0.0, **kw):
    fn = fn or I.arp_synth
    for i, c in enumerate(chords):
        notes = chord_notes(c, octave)
        notes = notes + [notes[0] + 12, notes[1] + 12 if len(notes) > 1 else notes[0] + 12]
        for j, idx in enumerate(pattern):
            if idx is None:
                continue
            m = notes[idx % len(notes)] + 12 * (idx // len(notes))
            pan = pan_alt * (1 if j % 2 == 0 else -1)
            s.add(bus, (start_bar + i) * s.beats + j * step, fn(I.hz(m), s.sec(step) * 0.95, **kw), gain, pan)


def drum_pattern(s, bars, hits, start_bar=0):
    """hits: list of (bus, beat_in_bar, sample_array, gain, pan)"""
    for b in range(bars):
        for bus, beat, smp, g, pan in hits:
            s.add(bus, (start_bar + b) * s.beats + beat, smp, g, pan)


# ======================================================================
# TRACKS
# ======================================================================
def track_menu():
    reseed(1)
    s = Song("menu", 96, 16)
    ch = ["Dm", "Bb", "F", "C", "Dm", "Bb", "Gm", "A", "Dm", "Bb", "F", "C", "Gm", "Bb", "A", "A"]
    pad_chords(s, "str", ch, I.strings, 3, gain=0.9)
    pad_chords(s, "str", ch[12:], I.strings, 4, start_bar=12, gain=0.5)
    for i, c in enumerate(ch):
        s.add("timp", i * 4, I.timpani(I.hz(chord_root(c, 2)), 1.0 if i % 4 == 0 else 0.6))
    for k in range(8):
        s.add("timp", 15 * 4 + 2 + k * 0.25, I.timpani(I.hz("A1"), 0.25 + k * 0.08, decay=0.4))
    for i in range(4):
        s.add("brass", i * 4, I.brass(I.hz(chord_root(ch[i], 2)), s.sec(3.6), 0.7, bright=1200, a=0.4))
    # drums from bar 5
    K, S = I.kick(0.9), I.snare(0.8, tone=210, decay=0.12)
    gh = I.snare(0.25, tone=220, decay=0.07)
    drum_pattern(s, 12, [("kick", 0, K, 1, 0), ("kick", 2, K, 0.8, 0), ("snare", 1, S, 1, 0.05), ("snare", 3, S, 1, 0.05),
                         ("snare", 1.75, gh, 1, 0.1), ("snare", 3.5, gh, 1, 0.1), ("snare", 3.75, gh, 1.3, 0.1)], start_bar=4)
    for bar in (7, 11, 15):
        for k in range(8):
            s.add("snare", bar * 4 + 2 + k * 0.25, I.snare(0.3 + k * 0.08, tone=230, decay=0.06), 1, 0.05)
    s.add("cym", 4 * 4, I.crash(0.8))
    s.add("cym", 12 * 4, I.crash(0.9))
    bass_line(s, "bass", ch[4:], [0, 0, 12, 0, 0, 0, 12, 7], 2, start_bar=4, gain=0.8, bright=700)
    mel = seq("A4:1.5 A4:.5 D5:2 | C5 Bb4 A4 F4 | G4:1.5 A4:.5 Bb4 D5 | C#5:3 E5 |"
              "A4:1.5 A4:.5 D5:1.5 E5:.5 | F5:2 E5 D5 | C5:1.5 D5:.5 C5 A4 | G4:2 E4 G4 |"
              "Bb4:2 D5:2 | F5:2 D5:1.5 F5:.5 | E5:2 C#5 A4 | A4:4")
    s.melody("lead", 16, mel, I.brass, gain=0.85, pan=0.1, legato=0.95)
    s.melody("lead2", 48, seq("Bb5:2 D6:2 | F6:2 D6:1.5 F6:.5 | E6:2 C#6 A5 | A5:4"), lambda f, d: I.strings([f], d), gain=0.35, pan=-0.2)
    out = s.render({"str": 0.35, "brass": 0.3, "lead": 0.28, "lead2": 0.4, "snare": 0.18, "timp": 0.3, "cym": 0.2},
                   {"str": 0.9, "timp": 1.0, "kick": 0.9, "snare": 0.55, "bass": 0.8, "lead": 1.0, "brass": 0.8, "cym": 0.5},
                   decay=2.2)
    save(s, out)


def track_l1():
    reseed(2)
    s = Song("level1", 112, 16)
    ch = ["Em", "Em", "C", "D", "Em", "Em", "Am", "B", "Em", "C", "G", "D", "Am", "C", "B", "B"]
    for i, c in enumerate(ch):
        r = chord_root(c, 2)
        for j, iv in enumerate([0, 0, 12, 0, 7, 0, 12, 7]):
            s.add("ost", i * 4 + j * 0.5, I.staccato_strings(I.hz(r + iv), s.sec(0.4), 0.9 if j % 4 == 0 else 0.6), 1, -0.15)
    acc = [1, .3, .45, .3, .8, .3, .5, .35, 1, .3, .45, .3, .8, .4, .6, .75]
    for b in range(16):
        for k in range(16):
            s.add("snare", b * 4 + k * 0.25, I.snare(acc[k] * 0.55, tone=240, decay=0.05, body=0.3), 1, 0.12)
    K = I.kick(1.0, f0=130, f1=44)
    drum_pattern(s, 14, [("kick", 0, K, 1, 0), ("kick", 1.5, K, 0.7, 0), ("kick", 2, K, 0.9, 0)], start_bar=2)
    for bar in (7, 15):
        for k, f in enumerate([150, 130, 110, 90]):
            s.add("tom", bar * 4 + 3 + k * 0.25, I.tom(f, 0.9))
    pad_chords(s, "brass", ch[4:], lambda fr, d: sum_pad(fr, d, I.brass, bright=900, a=0.3), 3, start_bar=4, gain=0.35)
    s.add("drone", 0, I.drone(I.hz("E1"), s.len_s + 1, 0.8, fc=400))
    mel = seq("E4:1.5 B3:.5 E4 G4 | G4:1.5 E4:.5 C4 E4 | D4 G4 B4:2 | A4:1.5 F#4:.5 D4:2 |"
              "C5:1.5 B4:.5 A4 E4 | G4:1.5 A4:.5 B4 C5 | D#5:2 B4 F#4 | B4:3 r")
    s.melody("lead", 32, mel, I.brass, gain=0.9, pan=0.1, bright=2200)
    for i in range(12, 16):
        s.add("timp", i * 4, I.timpani(I.hz(chord_root(ch[i], 2)), 0.8))
    s.add("cym", 32, I.crash(0.7))
    out = s.render({"ost": 0.15, "snare": 0.12, "brass": 0.3, "lead": 0.3, "timp": 0.3, "tom": 0.2, "cym": 0.2},
                   {"ost": 1.0, "snare": 0.5, "kick": 0.9, "brass": 0.7, "lead": 0.9, "drone": 0.6, "timp": 0.9, "tom": 0.8, "cym": 0.5},
                   decay=1.6)
    save(s, out)


def sum_pad(freqs, d, fn, **kw):
    out = None
    for f in freqs:
        x = fn(f, d, **kw)
        out = x if out is None else out[:len(x)] + x[:len(out)]
    return out / max(1, len(freqs)) * 1.5


def track_l2():
    reseed(3)
    s = Song("level2", 88, 16)
    ch = ["Cm", "Cm", "Db", "Cm", "Cm", "Ab", "Db", "G", "Cm", "Cm", "Db", "Cm", "Fm", "Ab", "Db", "G"]
    s.add("drone", 0, I.drone(I.hz("C1"), s.len_s + 1, 1.0, fc=420, lfo=0.09))
    s.add("drone", 0, I.drone(I.hz("G1"), s.len_s + 1, 0.4, fc=300, lfo=0.13), 1, 0.3)
    arp(s, "pluck", ch, [0, 1, 2, 1, 3, 1, 2, 1], 4, fn=lambda f, d: I.pluck(f, d, 0.8, bright=0.7, decay=0.6), step=0.5, pan_alt=0.35)
    # echo for the plucks (dotted eighth)
    if "pluck" in s.buses:
        b = s.buses["pluck"]
        dly = n_of(s.sec(0.75))
        e = np.zeros_like(b)
        e[:, dly:] += b[:, :-dly] * 0.38
        e[:, 2 * dly:] += b[:, :-2 * dly] * 0.16
        s.buses["pluck_echo"] = e
    R = I.rim(0.5)
    sh = I.shaker(0.35)
    drum_pattern(s, 16, [("perc", 0.5, R, 0.8, 0.4), ("perc", 1.75, R, 0.6, -0.4), ("perc", 2.5, R, 0.8, 0.4), ("perc", 3.25, R, 0.5, -0.3)])
    drum_pattern(s, 12, [("perc", k * 0.5, sh, 0.6 if k % 2 else 0.3, 0.2) for k in range(8)], start_bar=4)
    for i, c in enumerate(ch):
        r = chord_root(c, 1)
        s.add("sub", i * 4, I.sub808(I.hz(r), s.sec(1.4), 0.9))
        s.add("sub", i * 4 + 2.5, I.sub808(I.hz(r), s.sec(1.0), 0.6))
    K = I.kick(0.8, f0=100, f1=40, decay=0.25)
    drum_pattern(s, 12, [("kick", 0, K, 1, 0), ("kick", 2.5, K, 0.6, 0)], start_bar=4)
    for b in range(16):
        for _ in range(int(rnd().integers(2, 6))):
            s.add("drip", b * 4 + rnd().uniform(0, 4), I.drip(rnd().uniform(0.3, 0.8)), 1, rnd().uniform(-0.8, 0.8))
    pad_chords(s, "choir", ch[8:], lambda fr, d: I.choir(fr, d, 1.0, "oo"), 4, start_bar=8, gain=0.8)
    mel = seq("G4:2 Ab4:2 | G4 F4 Eb4:2 | F4:2 Db4 Eb4 | C4:4 | Ab4:2 C5:2 | Eb5:2 C5 Ab4 | Db5:2 C5 Bb4 | B4:3 r")
    s.melody("lead", 32, mel, I.theremin, gain=0.9, pan=-0.1, legato=1.0)
    out = s.render({"pluck": 0.4, "pluck_echo": 0.5, "perc": 0.3, "choir": 0.5, "lead": 0.45, "drip": 0.6, "sub": 0.0},
                   {"drone": 0.9, "pluck": 0.9, "pluck_echo": 0.8, "perc": 0.6, "sub": 0.9, "kick": 0.7, "drip": 0.55, "choir": 0.7, "lead": 0.8},
                   decay=2.6, damp=4500)
    save(s, out)


def track_l3():
    reseed(4)
    s = Song("level3", 124, 16)
    ch = ["Am", "Am", "F", "E", "Am", "Am", "Dm", "E", "Am", "F", "Dm", "E", "F", "G", "E", "E"]
    L, H = I.tom(85, 1.0, 0.3), I.tom(140, 0.8, 0.22)
    pat = [(0, L, 1), (0.75, L, .6), (1.5, H, .8), (2, L, 1), (2.5, H, .6), (2.75, L, .6), (3.5, H, .9), (3.75, H, .5)]
    drum_pattern(s, 16, [("tom", b, smp, g, (-0.3 if smp is L else 0.3)) for b, smp, g in pat])
    K, C = I.kick(1.0, f0=140, f1=45), I.clap(0.9)
    drum_pattern(s, 12, [("kick", 0, K, 1, 0), ("kick", 2, K, 1, 0)], start_bar=4)
    drum_pattern(s, 8, [("snare", 1, C, 1, 0), ("snare", 3, C, 1, 0), ("snare", 1, I.snare(0.6), 0.6, 0), ("snare", 3, I.snare(0.6), 0.6, 0)], start_bar=8)
    bass_line(s, "bass", ch, [0, 0, 12, 0, 0, 12, 0, 7], 1, gain=1.0, bright=1600, drive=2.5)
    arp(s, "arp", ch[4:], [0, 1, 2, 3, 2, 1, 0, 1, 0, 1, 2, 3, 4, 3, 2, 1], 4, step=0.25, start_bar=4, gain=0.7, pan_alt=0.3, bright=3500)
    s.add("crack", 0, I.crackle(s.len_s, density=30, v=0.5))
    s.add("crack", 0, I.crackle(s.len_s, density=12, v=0.8), 1, 0.4)
    mel = seq("E5 F5:.5 E5:.5 D5 C5 | C5:1.5 A4:.5 F4 A4 | D5 E5:.5 F5:.5 A5 F5 | G#5:2 E5 B4 |"
              "A5:1.5 G5:.5 F5 E5 | D5:1.5 E5:.5 F5 G5 | G#5:2 B5 G#5 | E5:3 r")
    s.melody("lead", 32, mel, lambda f, d: I.brass(f, d, 1.0, bright=3200, a=0.02), gain=0.85, pan=0.05)
    s.melody("lead", 32, mel, lambda f, d: I.lead(f, d, 0.5, "saw", fc=2500, vib=0.25), gain=0.5, pan=-0.1, octave=-1)
    s.add("cym", 16, I.crash(0.6))
    s.add("cym", 32, I.crash(0.8))
    out = s.render({"tom": 0.25, "arp": 0.3, "lead": 0.3, "snare": 0.2, "cym": 0.2, "crack": 0.2},
                   {"tom": 1.0, "kick": 0.9, "snare": 0.7, "bass": 0.75, "arp": 0.55, "crack": 0.5, "lead": 0.9, "cym": 0.4},
                   decay=1.9, damp=5000)
    save(s, out)


def track_l4():
    reseed(5)
    s = Song("level4", 80, 16)
    ch = ["Bm", "G", "D", "A", "Bm", "G", "Em", "F#", "Bm", "G", "D", "A", "Em", "G", "F#", "F#"]
    pad_chords(s, "choir", ch, lambda fr, d: I.choir(fr, d, 1.0, "ah", a=0.8, r=1.6), 3, gain=0.75)
    mel1 = seq("F#5:2 D5 B4 | D5:2 B4:2 | A4:2 F#4 A4 | E5:3 r | F#5 G5 F#5 D5 | B5:2 G5:2 | E5:1.5 F#5:.5 G5 B5 | A#5:3 r")
    mel2 = seq("B5:2 A5 F#5 | G5:2 D5:2 | F#5:1.5 E5:.5 D5 A4 | C#5:2 E5:2 | G5:2 F#5 E5 | D5:2 B4 D5 | C#5:2 A#4:2 | F#4:4")
    s.melody("bell", 0, mel1, lambda f, d: I.bell(f, d, 1.0, decay=2.4), gain=0.8, pan=0.2, legato=1.0)
    s.melody("bell", 32, mel2, lambda f, d: I.bell(f, d, 1.0, decay=2.4), gain=0.8, pan=0.2, legato=1.0)
    s.melody("str", 32, mel2, lambda f, d: I.strings([f], d, 1.0, a=0.15), gain=0.45, pan=-0.2, octave=-1, legato=1.0)
    arp(s, "cel", ch[8:], [0, 1, 2, 3, 4, 3, 2, 1], 5, fn=lambda f, d: I.celesta(f, d, 0.5), step=0.5, start_bar=8, gain=0.5, pan_alt=0.5)
    for i, c in enumerate(ch):
        s.add("timp", i * 4, I.timpani(I.hz(chord_root(c, 2)), 0.45 if i < 8 else 0.7, decay=1.8))
    K = I.kick(0.7, f0=90, f1=42, decay=0.35)
    drum_pattern(s, 8, [("kick", 0, K, 1, 0), ("kick", 2.5, K, 0.5, 0)] + [("perc", k * 0.5, I.shaker(0.25), 1, 0.3 * (1 if k % 2 else -1)) for k in range(8)], start_bar=8)
    for b in (0, 4, 8, 12):
        s.add("wind", b * 4, I.swell(s.sec(16), 300, 2200, 0.4))
    bass_line(s, "bass", ch, [0], 1, fn=lambda f, d: I.pad([f], d, 0.9, fc=400, a=0.3, r=0.6, wave="tri"), gain=1.2, step=4)
    out = s.render({"choir": 0.55, "bell": 0.55, "str": 0.45, "cel": 0.6, "timp": 0.35, "wind": 0.5, "perc": 0.3},
                   {"choir": 0.85, "bell": 0.9, "str": 0.6, "cel": 0.45, "timp": 0.8, "kick": 0.6, "perc": 0.4, "wind": 0.35, "bass": 0.7},
                   decay=3.2, damp=7000)
    save(s, out)


def track_l5():
    reseed(6)
    s = Song("level5", 116, 16)
    ch = ["F#m", "D", "A", "E", "F#m", "D", "A", "E", "Bm", "D", "A", "E", "Bm", "D", "E", "E"]
    K = I.kick(1.0, f0=160, f1=48, decay=0.28)
    S = I.snare(0.9, tone=200, decay=0.2)
    C = I.clap(0.8)
    drum_pattern(s, 14, [("kick", b, K, 1, 0) for b in range(4)], start_bar=2)
    drum_pattern(s, 12, [("snare", 1, S, 1, 0), ("snare", 3, S, 1, 0), ("snare", 1, C, 0.7, 0), ("snare", 3, C, 0.7, 0)] +
                 [("hat", k * 0.25, I.hat(0.5 if k % 2 else 0.3, open_=(k % 4 == 2)), 1, 0.25) for k in range(16)], start_bar=4)
    bass_line(s, "bass", ch, [0, 12, 0, 12, 0, 12, 0, 12], 1, gain=0.9, bright=2000, decay_f=0.07)
    arp(s, "arp", ch, [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 4, 3, 2, 1], 4, step=0.25, gain=0.8, pan_alt=0.4, bright=5000, decay=0.07)
    pad_chords(s, "pad", ch, lambda fr, d: I.pad(fr, d, 1.0, fc=2400, a=0.2, r=0.5), 3, gain=0.8)
    mel = seq("F#5:1.5 E5:.5 D5 C#5 | D5:1.5 C#5:.5 A4:2 | C#5 E5 A5:1.5 G#5:.5 | G#5:2 E5 B4 |"
              "D5 F#5 B5:1.5 A5:.5 | A5 F#5 D5 F#5 | G#5:1.5 F#5:.5 E5 B4 | E5:2 r:2")
    s.melody("lead", 32, mel, lambda f, d: I.lead(f, d, 1.0, "square", fc=3200, vib=0.12), gain=0.75, pan=0.1)
    b = s.buses["lead"]
    dly = n_of(s.sec(0.75))
    e = np.zeros_like(b)
    e[0, dly:] += b[1, :-dly] * 0.4
    e[1, 2 * dly:] += b[0, :-2 * dly] * 0.25
    s.buses["lead_echo"] = e
    s.add("cym", 16, I.crash(0.6))
    s.add("cym", 32, I.crash(0.8))
    duck = s.duck_env(0.55, 0.14)
    out = s.render({"snare": 0.35, "arp": 0.25, "pad": 0.3, "lead": 0.3, "lead_echo": 0.4, "cym": 0.2},
                   {"kick": 0.9, "snare": 0.6, "hat": 0.35, "bass": 0.8, "arp": 0.45, "pad": 0.6, "lead": 0.85, "lead_echo": 0.7, "cym": 0.4},
                   decay=2.4, duck={"pad": duck, "arp": duck, "bass": s.duck_env(0.35, 0.1)})
    save(s, out)


# ----------------------------------------------------------------------
# boss tracks: one engine, five palettes
# ----------------------------------------------------------------------
BOSS = {
    "boss1": dict(bpm=132, ch=["Em", "C", "D", "B"], pal="brass"),
    "boss2": dict(bpm=120, ch=["Cm", "Ab", "Db", "G"], pal="toxic"),
    "boss3": dict(bpm=140, ch=["Am", "F", "G", "E"], pal="metal"),
    "boss4": dict(bpm=126, ch=["Bm", "G", "Em", "F#"], pal="ice"),
    "boss5": dict(bpm=138, ch=["F#m", "D", "E", "C#"], pal="synth"),
}


def track_boss(name, cfg):
    reseed(sum(map(ord, name)))
    s = Song(name, cfg["bpm"], 12)
    ch = cfg["ch"] * 3
    pal = cfg["pal"]
    K = I.kick(1.0, f0=150, f1=44, decay=0.26)
    S = I.snare(1.0, tone=200, decay=0.14)
    # drums: escalate
    drum_pattern(s, 4, [("kick", 0, K, 1, 0), ("kick", 2, K, 0.9, 0), ("kick", 2.5, K, 0.7, 0), ("snare", 1, S, 1, 0), ("snare", 3, S, 1, 0)])
    drum_pattern(s, 8, [("kick", b * 0.5, K, 0.85 if b % 2 else 1.0, 0) for b in range(8)] + [("snare", 1, S, 1, 0), ("snare", 3, S, 1, 0), ("snare", 3.75, I.snare(0.4), 1, 0.1)], start_bar=4)
    drum_pattern(s, 12, [("hat", k * 0.5, I.hat(0.45, open_=(k % 2 == 1)), 1, 0.3) for k in range(8)])
    for bar in (3, 7, 11):
        for k in range(8):
            s.add("snare", bar * 4 + 2 + k * 0.25, I.snare(0.35 + k * 0.08, tone=230, decay=0.06), 1, 0.05)
    s.add("cym", 16, I.crash(0.9))
    s.add("cym", 32, I.crash(1.0))
    riff = [(12, .5), (12, .5), (19, .5), (12, .5), (17, .5), (19, .5), (12, 1)]
    for i, c in enumerate(ch):
        r2, r3 = chord_root(c, 2), chord_root(c, 3)
        if pal == "brass":
            for j in range(16):
                s.add("ost", i * 4 + j * 0.25, I.staccato_strings(I.hz(r3 + (0 if j % 4 else 12)), s.sec(0.2), 0.9 if j % 4 == 0 else 0.55), 1, -0.2)
            if i >= 4:
                for bt in (0, 1.5, 3):
                    s.add("stab", i * 4 + bt, sum_pad([I.hz(m) for m in chord_notes(c, 3)], s.sec(0.4), I.brass, bright=2600, a=0.01), 0.8, 0.15)
            s.add("timp", i * 4, I.timpani(I.hz(r2), 0.9))
        elif pal == "toxic":
            for j in range(8):
                s.add("ost", i * 4 + j * 0.5, I.sub808(I.hz(chord_root(c, 1) + (12 if j % 2 else 0)), s.sec(0.4), 0.8))
                s.add("pl", i * 4 + j * 0.5, I.pluck(I.hz(chord_notes(c, 4)[j % 3]), s.sec(0.4), 0.7, bright=0.6), 1, 0.3 * (1 if j % 2 else -1))
            if i >= 4:
                s.add("stab", i * 4, I.choir([I.hz(m) for m in chord_notes(c, 3)], s.sec(3.5), 1.0, "oo", a=0.3, r=0.6), 0.9)
                s.add("perc", i * 4 + 1.5, I.anvil(780, 0.6), 1, 0.4)
                s.add("perc", i * 4 + 3.5, I.anvil(520, 0.5), 1, -0.4)
        elif pal == "metal":
            for j in range(8):
                s.add("ost", i * 4 + j * 0.5, I.power_chord(I.hz(r2), s.sec(0.45), 0.9 if j % 4 == 0 else 0.6, mute=(j % 4 != 0)), 1, 0)
            for j, (bt, f) in enumerate(((0.75, 150), (1.75, 120), (2.75, 95))):
                s.add("perc", i * 4 + bt, I.tom(f, 0.8), 1, -0.3 + 0.3 * j)
            if i >= 4:
                s.add("stab", i * 4, sum_pad([I.hz(m) for m in chord_notes(c, 4)], s.sec(1.6), I.brass, bright=3000, a=0.02), 0.7)
        elif pal == "ice":
            for j in range(8):
                s.add("ost", i * 4 + j * 0.5, I.staccato_strings(I.hz(chord_notes(c, 3)[[0, 1, 2, 1][j % 4]]), s.sec(0.35), 0.8), 1, -0.25)
                s.add("pl", i * 4 + j * 0.5, I.celesta(I.hz(chord_notes(c, 5)[j % 3]), 0.3, 0.45), 1, 0.4)
            s.add("stab", i * 4, I.choir([I.hz(m) for m in chord_notes(c, 3)], s.sec(4), 1.0, "ah", a=0.25, r=0.8), 0.8)
            s.add("timp", i * 4, I.timpani(I.hz(r2), 0.9))
        elif pal == "synth":
            for j in range(16):
                s.add("ost", i * 4 + j * 0.25, I.arp_synth(I.hz(chord_root(c, 2) + (12 if j % 2 else 0)), s.sec(0.22), 0.9, bright=2500, wave="saw"), 1, 0)
            s.add("stab", i * 4, I.pad([I.hz(m) for m in chord_notes(c, 3)], s.sec(4), 1.0, fc=3000, a=0.05, r=0.3), 0.8)
            if i >= 8:
                for k in range(4):
                    s.add("perc", i * 4 + k, I.lead(880 if k % 2 == 0 else 660, s.sec(0.45), 0.4, "sine"), 1, 0.5)
            drum_pattern(s, 1, [("snare", 1, I.clap(0.8), 1, 0), ("snare", 3, I.clap(0.8), 1, 0)], start_bar=i)
        # riff from bar 5
        if i >= 4:
            b = i * 4
            for iv, d in riff:
                if pal == "synth":
                    sig = I.lead(I.hz(r3 + iv), s.sec(d) * 0.9, 0.9, "square", fc=3500, vib=0.08)
                elif pal == "toxic":
                    sig = I.theremin(I.hz(r3 + iv), s.sec(d) * 0.95, 0.9)
                elif pal == "ice":
                    sig = I.strings([I.hz(r3 + iv + 12)], s.sec(d) * 0.95, 1.0, a=0.03, r=0.15)
                elif pal == "metal":
                    sig = I.lead(I.hz(r3 + iv), s.sec(d) * 0.92, 1.0, "saw", fc=3200, vib=0.3)
                else:
                    sig = I.brass(I.hz(r3 + iv), s.sec(d) * 0.92, 1.0, bright=3000, a=0.02)
                s.add("lead", b, sig, 0.7 if i < 8 else 0.85, 0.1)
                b += d
    bass_line(s, "bass", ch, [0, 0, 0, 12, 0, 0, 12, 0], 1, gain=0.9, bright=1400, drive=2.0)
    out = s.render({"stab": 0.3, "lead": 0.3, "snare": 0.22, "timp": 0.3, "cym": 0.2, "ost": 0.12, "pl": 0.4, "perc": 0.3},
                   {"kick": 0.95, "snare": 0.65, "hat": 0.35, "ost": 0.7, "stab": 0.6, "lead": 0.8, "timp": 0.8, "bass": 0.8, "cym": 0.4, "pl": 0.5, "perc": 0.6},
                   decay=1.7, rms=0.17)
    save(s, out)


def track_survival():
    reseed(9)
    s = Song("survival", 136, 16)
    ch = ["Gm", "Eb", "F", "D", "Gm", "Eb", "F", "D", "Cm", "Eb", "F", "D", "Cm", "Eb", "D", "D"]
    K, S = I.kick(1.0, f0=140, f1=45), I.snare(1.0, tone=190, decay=0.16)
    drum_pattern(s, 16, [("kick", 0, K, 1, 0), ("kick", 1.5, K, 0.8, 0), ("kick", 2.5, K, 0.9, 0), ("snare", 1, S, 1, 0), ("snare", 3, S, 1, 0)] +
                 [("hat", k * 0.5, I.hat(0.5 if k % 2 == 0 else 0.3), 1, 0.3) for k in range(8)])
    for bar in (7, 15):
        for k, f in enumerate([160, 140, 120, 100, 90, 80]):
            s.add("tom", bar * 4 + 2.5 + k * 0.25, I.tom(f, 0.9))
    s.add("cym", 0, I.crash(0.8))
    s.add("cym", 32, I.crash(0.9))
    for i, c in enumerate(ch):
        r2 = chord_root(c, 2)
        for j in range(8):
            accent = j in (0, 3, 6)
            s.add("gtr", i * 4 + j * 0.5, I.power_chord(I.hz(r2), s.sec(0.45 if accent else 0.3), 0.95 if accent else 0.6, mute=not accent), 1, -0.25 if j % 2 else 0.25)
    bass_line(s, "bass", ch, [0, 0, 0, 0, 0, 0, 0, 0], 1, gain=1.0, bright=1500, drive=2.2)
    mel = seq("D5:1.5 Bb4:.5 G4 Bb4 | Eb5:2 D5 C5 | C5:1.5 D5:.5 F5 C5 | F#5:3 r |"
              "Eb5:1.5 D5:.5 C5 G4 | Bb4:1.5 C5:.5 D5 Eb5 | F#5:2 A5 F#5 | D5:3 r")
    s.melody("lead", 32, mel, lambda f, d: I.lead(f, d, 1.0, "saw", fc=2800, vib=0.35), gain=0.8, pan=0.05)
    out = s.render({"snare": 0.2, "lead": 0.3, "tom": 0.2, "cym": 0.2, "gtr": 0.08},
                   {"kick": 0.95, "snare": 0.7, "hat": 0.35, "gtr": 0.8, "bass": 0.8, "lead": 0.8, "tom": 0.8, "cym": 0.4},
                   decay=1.5, rms=0.17)
    save(s, out)


def track_ghost():
    reseed(10)
    s = Song("ghost", 64, 12)
    ch = ["Am", "F", "C", "E", "Am", "F", "Dm", "E", "Am", "F", "C", "E"]
    pad_chords(s, "choir", ch, lambda fr, d: I.choir(fr, d, 1.0, "oo", a=1.2, r=2.0), 3, gain=0.8)
    mel = seq("E5 A5 C6 B5 | A5:2 E5:2 | G5 E5 C5 E5 | G#5:4 | E5 A5 C6 B5 | C6:2 A5:2 | F5 E5 D5 F5 | E5:4 |"
              "A5:2 G#5:2 | F5:2 E5:2 | C5 D5 E5 G5 | G#5:2 B4:2")
    s.melody("box", 0, mel, I.musicbox, gain=0.7, pan=0.25, legato=1.0)
    for b in range(12):
        s.add("beat", b * 4, I.heartbeat(0.7))
        s.add("beat", b * 4 + 2, I.heartbeat(0.4))
    for b in (0, 4, 8):
        s.add("swell", b * 4 + 12, I.swell(s.sec(4), 300, 3000, 0.5, reverse=True), 1, -0.3)
    for i, c in enumerate(ch):
        s.add("low", i * 4, I.bell(I.hz(chord_root(c, 2)), 2.0, 0.5, decay=4.0), 1, -0.2)
    out = s.render({"choir": 0.7, "box": 0.75, "swell": 0.6, "low": 0.6, "beat": 0.2},
                   {"choir": 0.75, "box": 0.75, "beat": 0.6, "swell": 0.4, "low": 0.5},
                   decay=4.0, damp=5000, rms=0.12)
    save(s, out)


def track_training():
    reseed(11)
    s = Song("training", 100, 8)
    ch = ["C", "Am", "F", "G", "C", "Am", "F", "G"]
    arp(s, "mar", ch, [0, 1, 2, 3, 2, 1, 2, 1], 4, fn=lambda f, d: I.marimba(f, d, 0.8), step=0.5, pan_alt=0.3)
    bass_line(s, "bass", ch, [0, None, 7, None, 0, None, 12, 7], 2, fn=lambda f, d: I.pluck(f, d, 1.0, bright=0.5, decay=0.4), gain=1.1)
    drum_pattern(s, 8, [("kick", 0, I.kick(0.7, f0=120, f1=50, decay=0.2), 1, 0), ("kick", 2, I.kick(0.6, f0=120, f1=50, decay=0.2), 1, 0),
                        ("perc", 1, I.rim(0.6), 1, 0.2), ("perc", 3, I.rim(0.6), 1, 0.2)] +
                 [("perc", k * 0.5, I.shaker(0.3), 1, -0.3) for k in range(8)])
    mel = seq("E5 G5 C6:2 | A5 G5 E5:2 | F5 A5 C6 A5 | G5:3 r | E5 G5 C6 D6 | E6:2 C6 A5 | F5 G5 A5 F5 | G5:4")
    s.melody("cel", 0, mel, lambda f, d: I.celesta(f, d, 0.8, decay=0.9), gain=0.6, pan=-0.2)
    out = s.render({"mar": 0.3, "cel": 0.4, "perc": 0.2}, {"mar": 0.7, "bass": 0.7, "kick": 0.7, "perc": 0.5, "cel": 0.6},
                   decay=1.5, rms=0.12)
    save(s, out)


def stings():
    reseed(12)
    # victory fanfare (D major)
    out = np.zeros(n_of(4.5))

    def put(t, x, g=1.0):
        i = n_of(t)
        L = min(len(x), len(out) - i)
        out[i:i + L] += x[:L] * g
    for k, n in enumerate(["D4", "F#4", "A4"]):
        put(k * 0.12, I.brass(I.hz(n), 0.11, 1.0, bright=3000, a=0.01))
    put(0.36, sum_pad([I.hz(n) for n in ("D4", "F#4", "A4", "D5")], 2.4, I.brass, bright=3200, a=0.03), 1.2)
    put(0.36, I.timpani(I.hz("D2"), 1.0))
    put(0.36, I.crash(0.8))
    put(0.36, I.strings([I.hz(n) for n in ("D3", "A3", "F#4")], 2.6), 1.0)
    rv = reverb_ir(2.2, stereo=False)[0]
    out = out + signal.fftconvolve(out, rv)[:len(out)] * 0.35
    save_sting("sting_victory", out)
    # defeat (low, descending)
    out = np.zeros(n_of(5.0))
    for k, n in enumerate(["A3", "G3", "F3", "E3"]):
        put(k * 0.5, I.strings([I.hz(n), I.hz(n) / 2], 0.5 if k < 3 else 2.5, 1.0, a=0.05, r=0.4))
    put(0.0, I.gong(55, 1.0, 4.0), 0.9)
    put(1.5, I.timpani(I.hz("E2"), 0.8, decay=2.0))
    out = out + signal.fftconvolve(out, rv)[:len(out)] * 0.4
    save_sting("sting_defeat", out)
    # boss intro hit
    out = np.zeros(n_of(3.5))
    put(0, sum_pad([I.hz(n) for n in ("D3", "A3", "D4", "F4")], 1.4, I.brass, bright=2600, a=0.01), 1.3)
    put(0, I.timpani(I.hz("D2"), 1.0))
    put(0, I.gong(48, 0.8, 3.0))
    put(0, I.kick(1.0, f0=110, f1=35, decay=0.6), 0.9)
    out = out + signal.fftconvolve(out, rv)[:len(out)] * 0.35
    save_sting("sting_boss", out)
    # ghost realm entry
    out = np.zeros(n_of(4.0))
    put(0, I.swell(2.2, 200, 3000, 0.8, reverse=False))
    put(2.0, I.choir([I.hz(n) for n in ("A3", "C4", "E4")], 1.6, 1.0, "oo", a=0.05, r=1.2), 1.1)
    put(2.0, I.bell(I.hz("A4"), 2.0, 0.8, decay=2.5))
    out = out + signal.fftconvolve(out, rv)[:len(out)] * 0.5
    save_sting("sting_ghost", out)
    # level clear / door unlock flourish
    out = np.zeros(n_of(2.6))
    for k, n in enumerate(["A4", "C#5", "E5", "A5"]):
        put(k * 0.09, I.celesta(I.hz(n), 0.5, 0.9, decay=1.2))
    put(0.36, I.bell(I.hz("A5"), 1.5, 0.6, decay=1.8))
    out = out + signal.fftconvolve(out, rv)[:len(out)] * 0.4
    save_sting("sting_clear", out)


def main():
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    jobs = [("menu", track_menu), ("level1", track_l1), ("level2", track_l2), ("level3", track_l3),
            ("level4", track_l4), ("level5", track_l5), ("survival", track_survival), ("ghost", track_ghost),
            ("training", track_training)]
    for name, cfg in BOSS.items():
        jobs.append((name, (lambda n=name, c=cfg: track_boss(n, c))))
    jobs.append(("stings", stings))
    meta_path = os.path.join(OUT, "music_meta.json")
    if os.path.exists(meta_path):
        META.update(json.load(open(meta_path)))
    for name, fn in jobs:
        if only and name not in only:
            continue
        fn()
    with open(meta_path, "w") as f:
        json.dump(META, f, indent=1)


if __name__ == "__main__":
    main()
