"""Synth instruments (all procedural).  Every function returns a mono numpy array."""
import numpy as np

from dsp import (SR, T, TWO_PI, additive, bp, dist, env_adsr, env_exp, fade, glide, hp, lp, n_of,
                 noise, partials, phase_of, pink, rnd, sine, vibrato)

NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    """'A4', 'C#5', 'Bb3' -> midi number"""
    n = NOTE[name[0].upper()]
    i = 1
    while i < len(name) and name[i] in "#b":
        n += 1 if name[i] == "#" else -1
        i += 1
    octave = int(name[i:])
    return n + 12 * (octave + 1)


def hz(m):
    if isinstance(m, str):
        m = midi(m)
    return 440.0 * 2 ** ((m - 69) / 12.0)


# ----------------------------------------------------------------------
# drums
# ----------------------------------------------------------------------
def kick(v=1.0, f0=150, f1=46, decay=0.3, click=0.6, drive=1.6):
    d = decay * 2.2
    t = T(d)
    f = f1 + (f0 - f1) * np.exp(-t / 0.035)
    body = np.sin(phase_of(f, d)) * np.exp(-t / decay)
    c = hp(noise(0.012), 1800) * np.exp(-T(0.012) / 0.0025) * click
    out = body.copy()
    out[:len(c)] += c
    return dist(out * v, drive) * 0.95


def snare(v=1.0, tone=190, decay=0.15, bright=1.0, body=0.55):
    d = decay * 3.2
    t = T(d)
    nz = bp(noise(d), 900, 7000 + 3000 * bright, 2) * np.exp(-t / decay)
    tn = (np.sin(TWO_PI * tone * t) + 0.5 * np.sin(TWO_PI * tone * 1.64 * t)) * np.exp(-t / 0.045)
    return fade((nz * 0.9 + tn * body) * v, 0.001, 0.02)


def rim(v=1.0):
    d = 0.08
    t = T(d)
    s = bp(noise(d), 1800, 6500) * np.exp(-t / 0.008) + 0.6 * np.sin(TWO_PI * 1650 * t) * np.exp(-t / 0.014)
    return s * v


def hat(v=1.0, open_=False):
    d = 0.35 if open_ else 0.06
    t = T(d)
    # metallic: noise + a few square partials
    m = np.zeros(len(t))
    for f in (3190, 4370, 5210, 6850, 8020):
        m += np.sign(np.sin(TWO_PI * f * t + rnd().uniform(0, 6)))
    s = hp(noise(d) * 0.7 + m * 0.08, 7200, 4) * np.exp(-t / (0.12 if open_ else 0.018))
    return s * v * 0.8


def clap(v=1.0):
    d = 0.35
    t = T(d)
    env = np.zeros(len(t))
    for k, off in enumerate((0, 0.009, 0.019, 0.03)):
        i = n_of(off)
        env[i:] += np.exp(-(t[:len(t) - i]) / (0.008 if k < 3 else 0.11))
    return bp(noise(d), 900, 5200) * env * v * 0.7


def tom(f=110, v=1.0, decay=0.32):
    d = decay * 2.5
    t = T(d)
    fr = f + f * 0.7 * np.exp(-t / 0.04)
    s = np.sin(phase_of(fr, d)) * np.exp(-t / decay)
    s += 0.25 * bp(noise(d), 300, 3000) * np.exp(-t / 0.02)
    return s * v


def timpani(f=73.4, v=1.0, decay=1.3):
    d = decay * 2.0
    t = T(d)
    fr = f * (1 + 0.04 * np.exp(-t / 0.08))
    ph = phase_of(fr, d)
    s = (np.sin(ph) * np.exp(-t / decay) + 0.5 * np.sin(1.5 * ph) * np.exp(-t / (decay * 0.6)) +
         0.35 * np.sin(1.99 * ph) * np.exp(-t / (decay * 0.45)) + 0.2 * np.sin(2.44 * ph) * np.exp(-t / (decay * 0.3)))
    s += 0.3 * lp(noise(d), 900) * np.exp(-t / 0.03)
    return s * v * 0.7


def crash(v=1.0, decay=1.4):
    d = decay * 2.2
    t = T(d)
    m = np.zeros(len(t))
    for f in (2400, 3300, 4100, 5600, 7200, 9100):
        m += np.sin(TWO_PI * f * t + rnd().uniform(0, 6))
    s = hp(noise(d) + 0.08 * m, 3500, 2) * np.exp(-t / decay)
    a = n_of(0.004)
    s[:a] *= np.linspace(0, 1, a)
    return s * v * 0.5


def shaker(v=1.0):
    d = 0.09
    t = T(d)
    e = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    return hp(noise(d), 5000, 3) * e * v * 0.5


def gong(f=55, v=1.0, decay=3.5):
    d = decay * 1.6
    rat = [1, 1.43, 2.11, 2.9, 3.6, 4.4, 5.3]
    s = partials(f, d, rat, [1, .7, .6, .5, .4, .3, .2], [decay, decay * .8, decay * .6, decay * .5, decay * .4, decay * .3, decay * .25], attack=0.01)
    s += 0.2 * lp(noise(d), 1200) * np.exp(-T(d) / 0.05)
    return s * v * 0.6


def anvil(f=900, v=1.0):
    d = 0.9
    s = partials(f, d, [1, 2.42, 3.95, 5.6], [1, .6, .4, .25], [0.5, 0.3, 0.2, 0.12], attack=0.001)
    c = 0.4 * hp(noise(0.02), 3000) * np.exp(-T(0.02) / 0.004)
    s[:len(c)] += c
    return s * v * 0.5


# ----------------------------------------------------------------------
# tonal
# ----------------------------------------------------------------------
def _voice_env(d, a, r, s=1.0, dcy=0.1):
    return env_adsr(d + r, a, dcy, s, r)


def bass(f, d, v=1.0, bright=1200, sub=0.6, decay_f=0.12, drive=1.2):
    dd = d + 0.06
    t = T(dd)
    fc = f * 1.4 + bright * np.exp(-t / decay_f)
    s = additive(f, dd, "saw", fc=fc, order=2)
    s += sub * np.sin(phase_of(f, dd))
    s *= env_adsr(dd, 0.004, 0.08, 0.8, 0.05)
    return dist(s * v * 0.55, drive)


def sub808(f, d, v=1.0):
    dd = d + 0.1
    t = T(dd)
    fr = f * (1 + 0.6 * np.exp(-t / 0.03))
    s = np.sin(phase_of(fr, dd)) * env_adsr(dd, 0.003, 0.2, 0.75, 0.08)
    return dist(s * v, 1.8) * 0.8


def pad(freqs, d, v=1.0, fc=1700, a=0.45, r=0.9, voices=3, spread=9.0, wave="saw"):
    dd = d + r
    out = np.zeros(n_of(dd))
    for f in freqs:
        for k in range(voices):
            det = (k - (voices - 1) / 2) * spread
            out += additive(f, dd, wave, fc=fc, detune=det) / voices
    out *= env_adsr(dd, a, 0.3, 0.85, r)
    return out * v * 0.35


def strings(freqs, d, v=1.0, fc=2600, a=0.3, r=0.6):
    dd = d + r
    out = np.zeros(n_of(dd))
    for f in freqs:
        for k in range(3):
            fv = vibrato(f * 2 ** ((k - 1) * 6 / 1200), dd, rate=5.2 + k * 0.3, depth_semi=0.12, delay=0.2)
            out += additive(fv, dd, "saw", fc=fc) / 3
    out *= env_adsr(dd, a, 0.2, 0.9, r)
    return out * v * 0.3


def staccato_strings(f, d, v=1.0):
    dd = min(d, 0.22) + 0.08
    out = np.zeros(n_of(dd))
    for k in range(3):
        out += additive(f * 2 ** ((k - 1) * 7 / 1200), dd, "saw", fc=3200) / 3
    out *= env_adsr(dd, 0.008, 0.08, 0.5, 0.07)
    return out * v * 0.45


def brass(f, d, v=1.0, bright=2600, a=0.05, r=0.18):
    dd = d + r
    t = T(dd)
    swell = 1 - np.exp(-t / max(a, 0.01))
    fc = 350 + bright * swell * (0.65 + 0.35 * np.exp(-t / 0.5))
    fv = vibrato(f, dd, rate=5.5, depth_semi=0.1, delay=0.25)
    s = additive(fv, dd, "saw", fc=fc, order=2) + 0.6 * additive(fv, dd, "saw", fc=fc, detune=8)
    s *= env_adsr(dd, a, 0.1, 0.85, r)
    return dist(s * v * 0.4, 1.3)


def choir(freqs, d, v=1.0, vowel="ah", a=0.6, r=1.2):
    F = {"ah": [(730, 120, 1.0), (1090, 140, 0.55), (2440, 220, 0.3)],
         "oo": [(330, 90, 1.0), (870, 130, 0.35), (2240, 200, 0.12)],
         "ee": [(300, 90, 0.8), (2200, 220, 0.5), (3000, 260, 0.3)]}[vowel]
    dd = d + r
    out = np.zeros(n_of(dd))
    for f in freqs:
        for k in range(3):
            fv = vibrato(f * 2 ** ((k - 1) * 10 / 1200), dd, rate=4.6 + 0.4 * k, depth_semi=0.18, delay=0.3)
            out += additive(fv, dd, "saw", formants=F) / 3
    out *= env_adsr(dd, a, 0.3, 0.9, r)
    return out * v * 0.5


def lead(f, d, v=1.0, wave="square", fc=3800, vib=0.18, a=0.01, r=0.12, glide_from=None):
    dd = d + r
    if glide_from:
        base = glide(glide_from, f, dd, tau=0.04)
        fv = base * (vibrato(1.0, dd, 5.6, vib, 0.18))
    else:
        fv = vibrato(f, dd, 5.6, vib, 0.18)
    s = additive(fv, dd, wave, fc=fc)
    s *= env_adsr(dd, a, 0.08, 0.8, r)
    return s * v * 0.35


def theremin(f, d, v=1.0):
    dd = d + 0.3
    fv = vibrato(f, dd, 6.2, 0.35, 0.05)
    s = np.sin(phase_of(fv, dd)) + 0.15 * np.sin(2 * phase_of(fv, dd))
    return s * env_adsr(dd, 0.12, 0.1, 0.9, 0.3) * v * 0.4


def pluck(f, d, v=1.0, bright=1.0, decay=0.7):
    dd = max(d, 0.1) + decay
    k = np.arange(1, 22)
    ratios = k * (1 + 0.0004 * k * k)          # slight stiffness
    amps = (1.0 / k ** 1.1) * np.exp(-k * (0.25 / bright))
    decays = decay / (1 + 0.28 * k / bright)
    s = partials(f, dd, ratios, amps, decays, attack=0.001)
    c = 0.15 * hp(noise(0.01), 2000) * np.exp(-T(0.01) / 0.002) * bright
    s[:len(c)] += c
    return fade(s * v * 0.6, 0.0005, 0.03)


def bell(f, d, v=1.0, decay=2.2):
    dd = decay * 1.6
    ratios = [0.56, 0.92, 1.0, 1.19, 1.71, 2.0, 2.74, 3.0, 3.76, 4.07]
    amps = [0.6, 0.5, 1.0, 0.7, 0.45, 0.4, 0.3, 0.25, 0.2, 0.15]
    decays = [decay, decay * .8, decay * .9, decay * .6, decay * .5, decay * .4, decay * .3, decay * .25, decay * .2, decay * .15]
    return partials(f, dd, ratios, amps, decays, attack=0.001) * v * 0.35


def celesta(f, d, v=1.0, decay=1.0):
    dd = decay * 1.5
    return partials(f, dd, [1, 2, 4.02, 6.9], [1, 0.3, 0.25, 0.08], [decay, decay * .5, decay * .3, decay * .15], attack=0.001) * v * 0.5


def musicbox(f, d, v=1.0):
    return celesta(f * 2, d, v, decay=1.4)


def marimba(f, d, v=1.0):
    dd = 0.9
    s = partials(f, dd, [1, 3.93, 9.2], [1, 0.35, 0.1], [0.45, 0.12, 0.05], attack=0.001)
    return s * v * 0.6


def arp_synth(f, d, v=1.0, bright=4500, decay=0.09, wave="saw"):
    dd = max(d, 0.08) + 0.12
    t = T(dd)
    fc = f * 2 + bright * np.exp(-t / decay)
    s = additive(f, dd, wave, fc=fc) + 0.5 * additive(f, dd, wave, fc=fc, detune=12)
    s *= env_adsr(dd, 0.002, 0.12, 0.35, 0.08)
    return s * v * 0.32


def power_chord(f, d, v=1.0, mute=False, drive=7.0):
    dd = d + (0.03 if mute else 0.15)
    s = np.zeros(n_of(dd))
    for r, a in ((1, 1.0), (1.4983, 0.8), (2, 0.6)):
        for det in (-7, 7):
            s += a * additive(f * r, dd, "saw", fc=5000, detune=det)
    s = dist(s * 0.4, drive)
    s = lp(hp(s, 90), 3800 if not mute else 1800, 2)
    e = env_adsr(dd, 0.003, 0.05, 0.4 if mute else 0.85, 0.03 if mute else 0.15)
    return s * e * v * 0.35


def drone(f, d, v=1.0, fc=700, lfo=0.15):
    t = T(d)
    s = additive(f, d, "saw", fc=fc) + 0.7 * additive(f * 1.5, d, "saw", fc=fc * 0.8, detune=4) + 0.6 * np.sin(phase_of(f / 2, d))
    s *= 0.75 + 0.25 * np.sin(TWO_PI * lfo * t)
    return s * v * 0.25


def organ(freqs, d, v=1.0):
    dd = d + 0.15
    out = np.zeros(n_of(dd))
    for f in freqs:
        for r, a in ((0.5, 0.4), (1, 1.0), (2, 0.5), (3, 0.25), (4, 0.2)):
            out += a * np.sin(phase_of(vibrato(f * r, dd, 6.0, 0.06, 0.0), dd))
    return out * env_adsr(dd, 0.02, 0.05, 0.9, 0.15) * v * 0.12


# ----------------------------------------------------------------------
# texture
# ----------------------------------------------------------------------
def drip(v=1.0, f0=None):
    f0 = f0 or rnd().uniform(700, 1300)
    d = 0.14
    t = T(d)
    f = f0 * (1 + 1.6 * (1 - np.exp(-t / 0.02)))
    s = np.sin(phase_of(f, d)) * np.exp(-t / 0.035)
    return s * v * 0.5


def crackle(d, density=40, v=1.0):
    n = n_of(d)
    out = np.zeros(n)
    k = int(density * d)
    for _ in range(k):
        i = rnd().integers(0, n - 200)
        L = rnd().integers(20, 140)
        out[i:i + L] += rnd().uniform(-1, 1, L) * np.exp(-np.arange(L) / (L / 4)) * rnd().uniform(0.3, 1)
    return hp(out, 1500) * v


def swell(d, f_lo=200, f_hi=4000, v=1.0, reverse=False):
    """noise riser"""
    from dsp import sweep_filter
    x = pink(d)
    y = sweep_filter(x, f_lo, f_hi, "band", 2, segs=40, width=0.9)
    e = np.linspace(0, 1, len(y)) ** 2
    y = y * e
    if reverse:
        y = y[::-1]
    return y * v


def heartbeat(v=1.0):
    a = kick(0.9, f0=90, f1=40, decay=0.12, click=0.1, drive=1.0)
    b = kick(0.6, f0=80, f1=38, decay=0.1, click=0.05, drive=1.0)
    out = np.zeros(n_of(0.6))
    out[:len(a)] += a
    i = n_of(0.22)
    out[i:i + len(b)] += b[:len(out) - i]
    return lp(out, 400) * v
