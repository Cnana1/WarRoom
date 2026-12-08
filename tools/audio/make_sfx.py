#!/usr/bin/env python3
"""
War Room - procedural sound effects (no samples, no downloads).

  python3 tools/audio/make_sfx.py        -> assets/audio/sfx/<name>.mp3

Every sound is built from noise, oscillators and filters below.  Names are the
ids the game uses (see war_room_s11_audio.js); to swap one for a recorded
sound, drop a file with the same name into assets/audio/sfx/.
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from dsp import (SR, T, TWO_PI, additive, at, bp, dist, echo, env_adsr, env_exp, fade, glide, hp, lp,  # noqa: E402
                 mix, n_of, noise, normalize, partials, peak, phase_of, pink, reseed, reverb, rnd, sine,
                 sweep_filter, trim, vibrato, write_mp3)
import instruments as I  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "assets", "audio", "sfx")
SOUNDS = {}


def sfx(name):
    def deco(fn):
        SOUNDS[name] = fn
        return fn
    return deco


# ----------------------------------------------------------------------
# building blocks
# ----------------------------------------------------------------------
def burst(d, lo, hi, tau, order=2):
    return bp(noise(d), lo, hi, order) * env_exp(d, tau, 0.0005)


def thump(f0, f1, d, tau, ptau=0.03):
    f = glide(f0, f1, d, tau=ptau)
    return np.sin(phase_of(f, d)) * env_exp(d, tau, 0.001)


def whoosh(d, lo=300, hi=2600, peak_at=0.5, v=1.0, width=0.8):
    x = pink(d)
    y = sweep_filter(x, lo, hi, "band", 2, segs=36, width=width)
    t = np.linspace(0, 1, len(y))
    e = np.where(t < peak_at, (t / peak_at) ** 1.6, ((1 - t) / (1 - peak_at)) ** 1.3)
    return y * e * v


def ring(f, d, ratios=(1, 2.42, 3.95, 5.6), amps=(1, .6, .4, .25), tau=0.25):
    return partials(f, d, list(ratios), list(amps), [tau, tau * .6, tau * .4, tau * .25], attack=0.0005)


def formant_burst(f0, f1, d, vowel="ah", v=1.0):
    F = {"ah": [(730, 120, 1.0), (1090, 140, 0.55), (2440, 220, 0.3)],
         "eh": [(530, 100, 1.0), (1840, 160, 0.5), (2480, 200, 0.3)],
         "oo": [(330, 90, 1.0), (870, 130, 0.35), (2240, 200, 0.12)],
         "ee": [(300, 90, 0.8), (2200, 220, 0.6), (3000, 260, 0.4)]}[vowel]
    f = glide(f0, f1, d)
    return additive(f, d, "saw", formants=F) * env_adsr(d, 0.01, 0.05, 0.8, d * 0.4) * v


def gun(crack=(1200, 7000, 0.03), body=(1100, 0.06), th=(160, 55, 0.08), trans=1.0, mech=None,
        tail=0.18, tail_decay=0.6, drive=1.8, gains=(1, 0.9, 0.9)):
    d = 0.5
    x = burst(d, crack[0], crack[1], crack[2]) * gains[0]
    x += lp(noise(d), body[0]) * env_exp(d, body[1], 0.0005) * gains[1]
    x += thump(th[0] * 2.2, th[1], d, th[2]) * gains[2]
    x[:n_of(0.004)] += hp(noise(0.004), 2500) * trans
    if mech:
        x = mix(x, at(ring(mech, 0.2, tau=0.06) * 0.25, 0.035))
    x = dist(x, drive)
    return reverb(x, tail_decay, tail)


# ======================================================================
# UI
# ======================================================================
@sfx("ui_hover")
def _():
    d = 0.06
    return sine(2100, d) * env_exp(d, 0.008) * 0.6 + burst(d, 3000, 9000, 0.003) * 0.3


@sfx("ui_click")
def _():
    a = I.marimba(I.hz("E6"), 0.1, 0.9)
    b = at(I.marimba(I.hz("B6"), 0.1, 0.8), 0.05)
    return mix(a, b, burst(0.02, 2000, 8000, 0.003) * 0.4)


@sfx("ui_back")
def _():
    return mix(I.marimba(I.hz("B5"), 0.1, 0.8), at(I.marimba(I.hz("E5"), 0.1, 0.8), 0.05))


@sfx("ui_toggle")
def _():
    return mix(burst(0.03, 1500, 7000, 0.004), at(burst(0.03, 1000, 5000, 0.004) * 0.7, 0.03))


@sfx("ui_slider")
def _():
    d = 0.03
    return sine(2600, d) * env_exp(d, 0.004) * 0.5


@sfx("ui_error")
def _():
    d = 0.25
    return lp(additive(110, d, "square"), 1800) * env_adsr(d, 0.005, 0.05, 0.8, 0.05) * 0.6


@sfx("card_hover")
def _():
    return mix(whoosh(0.16, 1800, 6000, 0.35, 0.8, 0.7), burst(0.03, 3000, 9000, 0.006) * 0.2)


@sfx("card_pick")
def _():
    hit = thump(120, 50, 0.4, 0.12) * 0.9 + burst(0.4, 400, 3000, 0.04)
    sh = sum(I.celesta(I.hz(n), 0.5, 0.5, decay=0.6) for n in ("E6", "G#6"))
    return reverb(mix(hit, at(sh, 0.02)), 1.2, 0.25)


@sfx("card_burst")
def _():
    d = 0.8
    out = burst(d, 2500, 12000, 0.08) * 0.6
    for _ in range(26):
        f = rnd().uniform(2500, 7500)
        out = mix(out, at(ring(f, 0.3, tau=rnd().uniform(0.04, 0.12)) * rnd().uniform(0.1, 0.35), rnd().uniform(0, 0.25)))
    return reverb(out, 1.0, 0.25)


@sfx("type_blip")
def _():
    d = 0.03
    return lp(additive(rnd().uniform(900, 1000), d, "square"), 3000) * env_exp(d, 0.008) * 0.35


@sfx("toast")
def _():
    a = I.celesta(I.hz("G5"), 0.3, 0.8, decay=0.8)
    b = at(I.celesta(I.hz("D6"), 0.3, 0.8, decay=1.0), 0.09)
    c = at(I.celesta(I.hz("G6"), 0.3, 0.7, decay=1.2), 0.18)
    return reverb(mix(a, b, c), 1.4, 0.3)


@sfx("trophy")
def _():
    out = np.zeros(1)
    for k, n in enumerate(("C6", "E6", "G6", "C7")):
        out = mix(out, at(I.celesta(I.hz(n), 0.4, 0.8, decay=1.0), k * 0.07))
    out = mix(out, at(I.bell(I.hz("C6"), 1.0, 0.6, decay=1.6), 0.28))
    out = mix(out, at(whoosh(0.6, 3000, 9000, 0.2, 0.25), 0.0))
    return reverb(out, 1.6, 0.3)


@sfx("rank_up")
def _():
    out = np.zeros(1)
    for k, n in enumerate(("D4", "F#4", "A4", "D5")):
        out = mix(out, at(I.brass(I.hz(n), 0.14 if k < 3 else 0.9, 0.9, bright=3200, a=0.01), k * 0.11))
    out = mix(out, at(sum(I.celesta(I.hz(n), 0.6, 0.6, decay=1.2) for n in ("D6", "F#6", "A6")), 0.33))
    out = mix(out, at(I.timpani(I.hz("D2"), 0.8), 0.33))
    return reverb(out, 1.8, 0.3)


@sfx("perk_pick")
def _():
    d = 0.7
    f = glide(300, 1200, d)
    s = additive(f, d, "saw", fc=3000) * env_adsr(d, 0.01, 0.1, 0.6, 0.3) * 0.5
    s = mix(s, at(I.celesta(I.hz("A6"), 0.4, 0.7), 0.35), at(I.celesta(I.hz("E7"), 0.4, 0.6), 0.45))
    return reverb(s, 1.2, 0.3)


@sfx("title_hit")
def _():
    s = mix(I.kick(1.0, f0=100, f1=32, decay=0.7, drive=2.2), I.gong(50, 0.6, 2.0), I.timpani(I.hz("D2"), 0.8),
            whoosh(0.7, 200, 3000, 0.85, 0.5)[::-1])
    return reverb(s, 2.2, 0.3)


@sfx("whoosh")
def _():
    return whoosh(0.5, 200, 2400, 0.55, 1.0)


# ======================================================================
# PLAYER WEAPONS (one gun + one blade voice per fighter)
# ======================================================================
@sfx("gun_soldier")
def _():
    return gun(crack=(1300, 7500, 0.025), body=(1200, 0.05), th=(150, 55, 0.07), mech=2400, tail=0.16)


@sfx("gun_ranger")
def _():
    x = gun(crack=(2000, 10000, 0.04), body=(1600, 0.07), th=(120, 48, 0.09), mech=3000, tail=0.3, tail_decay=1.6, drive=2.2)
    return echo(x, 0.18, 0.3, 0.25, 3)


@sfx("gun_phantom")
def _():
    d = 0.3
    f = glide(2200, 320, d, tau=0.05)
    s = additive(f, d, "square", fc=5000) * env_exp(d, 0.07) * 0.6
    s += np.sin(phase_of(f * 0.5, d)) * env_exp(d, 0.05) * 0.5
    s += burst(d, 3000, 9000, 0.01) * 0.3
    return reverb(dist(s, 1.5), 0.8, 0.2)


@sfx("gun_crimson")
def _():
    x = gun(crack=(800, 5000, 0.04), body=(700, 0.14), th=(90, 32, 0.24, ), trans=1.2, drive=3.2, tail=0.25, tail_decay=1.2,
            gains=(0.9, 1.2, 1.3))
    return x


@sfx("gun_arctic")
def _():
    d = 0.6
    s = burst(d, 1500, 9000, 0.03) * 0.8
    s += np.sin(phase_of(glide(2600, 700, d, tau=0.06), d)) * env_exp(d, 0.08) * 0.5
    for f in (3150, 4210, 5580):
        s += ring(f, d, tau=0.18) * 0.12
    s += thump(130, 50, d, 0.06) * 0.6
    return reverb(s, 1.3, 0.25)


@sfx("gun_engineer")
def _():
    d = 0.45
    s = burst(d, 300, 2200, 0.035) * 1.0
    s = mix(s, at(ring(1250, 0.4, tau=0.09) * 0.5, 0.012))[:n_of(d)]
    s += hp(noise(d), 4000) * env_exp(d, 0.09, 0.01) * 0.3
    s += thump(110, 60, d, 0.05) * 0.6
    return reverb(dist(s, 1.6), 0.7, 0.15)


@sfx("laser_player")
def _():
    d = 0.22
    f = glide(1700, 500, d, tau=0.06)
    s = additive(f, d, "saw", fc=4000) * env_exp(d, 0.06) * 0.5 + np.sin(phase_of(f * 1.5, d)) * env_exp(d, 0.05) * 0.3
    return reverb(s, 0.6, 0.15)


def blade(lo, hi, d, metal=None, metal_g=0.25, extra=None, v=1.0):
    s = whoosh(d, lo, hi, 0.4, v)
    if metal:
        s = mix(s, at(ring(metal, 0.4, tau=0.12) * metal_g, d * 0.25))
    if extra is not None:
        s = mix(s, extra)
    return s


@sfx("blade_soldier")
def _():
    return blade(600, 3200, 0.17, metal=2600, metal_g=0.18)


@sfx("blade_ranger")
def _():
    return blade(900, 4200, 0.12, metal=3400, metal_g=0.12)


@sfx("blade_phantom")
def _():
    sh = sum(ring(f, 0.5, tau=0.18) * 0.08 for f in (3900, 5200, 6400))
    return blade(1200, 6000, 0.2, extra=at(sh, 0.04), v=0.9)


@sfx("blade_crimson")
def _():
    return mix(blade(180, 1100, 0.3, v=1.2), at(thump(90, 45, 0.3, 0.08) * 0.5, 0.12))


@sfx("blade_arctic")
def _():
    ch = sum(I.celesta(I.hz(n), 0.4, 0.4, decay=0.5) for n in ("E7", "B6"))
    return blade(500, 3000, 0.2, extra=at(ch, 0.05))


@sfx("blade_engineer")
def _():
    return blade(400, 2400, 0.2, metal=780, metal_g=0.35)


@sfx("blade_hit")
def _():
    d = 0.25
    return dist(thump(140, 60, d, 0.05) * 0.9 + burst(d, 600, 4000, 0.02) * 0.8 + burst(d, 3000, 9000, 0.01) * 0.3, 1.6)


@sfx("bullet_hit")
def _():
    d = 0.15
    return thump(220, 90, d, 0.03) * 0.7 + burst(d, 800, 5000, 0.015) * 0.7


@sfx("reload")
def _():
    out = burst(0.05, 1500, 7000, 0.006) * 0.6
    out = mix(out, at(ring(1800, 0.12, tau=0.03) * 0.3, 0.0))
    out = mix(out, at(burst(0.06, 600, 4000, 0.01) * 0.8 + ring(950, 0.06, tau=0.02) * 0.3, 0.32))
    out = mix(out, at(burst(0.05, 1200, 6000, 0.006) * 0.8, 0.55))
    return out


@sfx("reload_done")
def _():
    return mix(burst(0.05, 1000, 6000, 0.008), at(ring(2200, 0.1, tau=0.03) * 0.3, 0.01))


@sfx("dry_fire")
def _():
    return mix(burst(0.04, 2000, 8000, 0.003) * 0.7, ring(3200, 0.05, tau=0.01) * 0.2)


@sfx("weapon_switch")
def _():
    return mix(whoosh(0.14, 600, 3000, 0.5, 0.6), at(burst(0.04, 1200, 6000, 0.005) * 0.6, 0.12))


# ======================================================================
# SIGNATURES + ULTIMATES
# ======================================================================
@sfx("sig_soldier")
def _():
    horn = I.brass(I.hz("A3"), 0.5, 1.0, bright=2400, a=0.04)
    horn2 = at(I.brass(I.hz("D4"), 0.8, 1.0, bright=2600, a=0.04), 0.42)
    drum = mix(I.tom(90, 1.0), at(I.tom(90, 0.8), 0.2), at(I.tom(70, 1.0), 0.4))
    return reverb(mix(horn, horn2, drum * 0.7), 1.5, 0.3)


@sfx("sig_ranger")
def _():
    g = SOUNDS["gun_ranger"]()
    out = np.zeros(1)
    for k in range(5):
        out = mix(out, at(g * (0.9 - k * 0.08), k * 0.075))
    return out


@sfx("sig_phantom")
def _():
    d = 0.35
    z = additive(glide(300, 2400, d), d, "saw", fc=6000) * env_adsr(d, 0.01, 0.05, 0.7, 0.15) * 0.3
    return reverb(mix(whoosh(0.35, 800, 6000, 0.3, 1.0), z, at(SOUNDS["blade_phantom"](), 0.18)), 1.0, 0.3)


@sfx("sig_crimson")
def _():
    d = 1.2
    s = I.kick(1.0, f0=90, f1=30, decay=0.6, drive=3.0) * 1.2
    s = mix(s, lp(noise(d), 600) * env_exp(d, 0.35) * 0.8)
    for _ in range(14):
        s = mix(s, at(burst(0.08, 500, 3000, 0.02) * rnd().uniform(0.1, 0.4), rnd().uniform(0.08, 0.6)))
    return reverb(dist(s, 1.5), 1.4, 0.25)


@sfx("sig_arctic")
def _():
    d = 1.1
    s = I.swell(0.5, 800, 6000, 0.6)
    s = mix(s, at(sum(I.bell(I.hz(n), 1.0, 0.5, decay=1.0) for n in ("E5", "B5", "E6")), 0.45))
    s = mix(s, at(additive(220, d, "saw", fc=900) * env_adsr(d, 0.05, 0.1, 0.6, 0.5) * 0.25, 0.45))
    return reverb(s, 1.8, 0.35)


@sfx("sig_engineer")
def _():
    blip = mix(I.marimba(I.hz("A5"), 0.1, 0.6), at(I.marimba(I.hz("E6"), 0.1, 0.6), 0.08))
    drop = at(thump(110, 45, 0.5, 0.15) + burst(0.5, 300, 2500, 0.06) * 0.7, 0.35)
    clank = at(ring(900, 0.4, tau=0.12) * 0.4, 0.4)
    return reverb(mix(blip, drop, clank), 1.0, 0.2)


@sfx("ult_ready")
def _():
    out = np.zeros(1)
    for k, n in enumerate(("A5", "E6", "A6")):
        out = mix(out, at(I.celesta(I.hz(n), 0.4, 0.6, decay=0.8), k * 0.07))
    return reverb(out, 1.2, 0.3)


@sfx("ult_freeze")
def _():
    s = whoosh(0.9, 200, 5000, 0.35, 1.2)
    s = mix(s, I.kick(0.9, f0=80, f1=30, decay=0.6))
    sh = np.zeros(1)
    for _ in range(40):
        sh = mix(sh, at(ring(rnd().uniform(2000, 8000), 0.4, tau=rnd().uniform(0.05, 0.2)) * rnd().uniform(0.1, 0.3), rnd().uniform(0.2, 0.7)))
    s = mix(s, sh, at(I.bell(I.hz("B5"), 1.5, 0.6, decay=2.0), 0.3))
    return reverb(s, 2.2, 0.35)


@sfx("ult_inferno")
def _():
    d = 1.8
    roar = lp(pink(d), 1800) * env_adsr(d, 0.05, 0.3, 0.7, 0.9)
    roar = mix(roar * 1.1, I.crackle(d, 60, 0.6), I.kick(1.0, f0=90, f1=28, decay=0.5, drive=2.5))
    roar = mix(roar, whoosh(1.2, 150, 2500, 0.3, 0.9))
    return reverb(dist(roar, 1.6), 1.6, 0.25)


# ======================================================================
# PLAYER BODY
# ======================================================================
@sfx("hurt")
def _():
    d = 0.3
    hit = thump(120, 50, d, 0.06) + burst(d, 300, 3000, 0.03) * 0.6
    grunt = formant_burst(190, 140, 0.16, "ah", 0.5)
    return dist(mix(hit, at(grunt, 0.01)), 1.4)


@sfx("hurt_armor")
def _():
    return mix(ring(1350, 0.4, tau=0.12) * 0.5, thump(150, 70, 0.3, 0.05) * 0.8, burst(0.2, 2000, 8000, 0.01) * 0.4)


@sfx("death_player")
def _():
    d = 1.6
    s = thump(110, 35, d, 0.4) * 1.0
    s = mix(s, at(formant_burst(220, 90, 0.9, "ah", 0.5), 0.05))
    s = mix(s, at(I.strings([I.hz("D3"), I.hz("A3")], 1.0, 0.6, a=0.02, r=0.6), 0.2))
    return reverb(s, 2.0, 0.35)


@sfx("heal")
def _():
    d = 0.6
    s = sum(np.sin(phase_of(glide(f, f * 2, d), d)) for f in (440, 660, 880)) * env_adsr(d, 0.05, 0.1, 0.6, 0.3) * 0.2
    return reverb(mix(s, at(I.celesta(I.hz("E6"), 0.4, 0.6), 0.25)), 1.3, 0.35)


@sfx("pickup_ammo")
def _():
    return mix(burst(0.04, 1500, 7000, 0.006), at(burst(0.05, 900, 5000, 0.008) * 0.8, 0.08), at(ring(2100, 0.1, tau=0.03) * 0.3, 0.12))


@sfx("pickup_armor")
def _():
    return reverb(mix(ring(700, 0.5, tau=0.15) * 0.5, burst(0.1, 500, 3000, 0.02), at(I.celesta(I.hz("A5"), 0.4, 0.5), 0.1)), 1.0, 0.25)


@sfx("orb")
def _():
    return mix(I.celesta(I.hz("E6"), 0.2, 0.7, decay=0.25), sine(2637, 0.08) * env_exp(0.08, 0.02) * 0.2)


@sfx("dash")
def _():
    return whoosh(0.25, 500, 4000, 0.3, 1.0)


@sfx("heartbeat")
def _():
    return I.heartbeat(1.0)


@sfx("ship_thrust")
def _():
    d = 1.0
    x = lp(pink(d + 0.3), 700)
    x = x[:n_of(d)] * 0.6 + np.sin(phase_of(55, d)) * 0.25
    # crossfade ends for a smooth loop
    k = n_of(0.15)
    x[:k] = x[:k] * np.linspace(0, 1, k) + x[-k:] * np.linspace(1, 0, k)
    return x[:-k]


def step(kind, seed):
    reseed(seed)
    if kind == "stone":
        d = 0.09
        return lp(noise(d), 2600) * env_exp(d, 0.012) * 0.8 + thump(110, 70, d, 0.02) * 0.5
    if kind == "wet":
        d = 0.18
        s = bp(noise(d), 300, 2400) * env_exp(d, 0.04) * 0.7
        for _ in range(3):
            s = mix(s, at(I.drip(0.25, rnd().uniform(300, 650)), rnd().uniform(0.01, 0.07)))
        return s
    if kind == "gravel":
        d = 0.12
        s = np.zeros(n_of(d))
        for _ in range(24):
            i = rnd().integers(0, n_of(d) - 80)
            L = rnd().integers(15, 70)
            s[i:i + L] += rnd().uniform(-1, 1, L) * np.exp(-np.arange(L) / (L / 3)) * rnd().uniform(0.3, 1)
        return bp(s, 900, 6500) * env_exp(d, 0.05) * 1.2 + thump(100, 60, d, 0.02) * 0.3
    if kind == "snow":
        d = 0.16
        g = np.abs(lp(noise(d), 80)) * 6
        return lp(noise(d), 3800) * g * np.sin(np.pi * np.linspace(0, 1, n_of(d))) * 0.6
    if kind == "metal":
        d = 0.12
        return ring(rnd().uniform(380, 460), d, tau=0.04) * 0.4 + lp(noise(d), 2000) * env_exp(d, 0.01) * 0.5
    return np.zeros(10)


for _k in ("stone", "wet", "gravel", "snow", "metal"):
    for _v in (1, 2, 3):
        SOUNDS["step_%s%d" % (_k, _v)] = (lambda k=_k, v=_v: step(k, 100 + v * 7 + len(k)))


# ======================================================================
# ENEMIES
# ======================================================================
@sfx("enemy_hit")
def _():
    d = 0.18
    return thump(170, 70, d, 0.035) * 0.8 + burst(d, 400, 3500, 0.02) * 0.6


@sfx("enemy_hit_shield")
def _():
    return mix(ring(1650, 0.4, tau=0.1) * 0.45, ring(2470, 0.3, tau=0.07) * 0.25, burst(0.1, 2000, 9000, 0.008) * 0.4)


@sfx("enemy_die")
def _():
    d = 0.5
    s = thump(160, 40, d, 0.12) + burst(d, 200, 2000, 0.05) * 0.5
    return reverb(mix(s, at(formant_burst(260, 120, 0.25, "eh", 0.25), 0.02)), 1.0, 0.2)


@sfx("enemy_die_big")
def _():
    d = 1.4
    s = thump(120, 30, d, 0.4) * 1.1 + lp(noise(d), 900) * env_exp(d, 0.3) * 0.6
    s = mix(s, at(formant_burst(160, 60, 1.0, "ah", 0.45), 0.02))
    return reverb(dist(s, 1.6), 2.0, 0.3)


@sfx("grunt_swing")
def _():
    return mix(whoosh(0.2, 300, 1800, 0.45, 0.8), at(formant_burst(150, 120, 0.12, "eh", 0.25), 0.02))


@sfx("spit")
def _():
    d = 0.25
    return mix(burst(d, 400, 2200, 0.04) * 0.7, thump(320, 150, d, 0.05) * 0.5, at(I.drip(0.3, 500), 0.03))


@sfx("shot_rock")
def _():
    return mix(whoosh(0.3, 150, 900, 0.3, 0.8), thump(90, 50, 0.3, 0.08) * 0.6)


@sfx("shot_fire")
def _():
    return mix(whoosh(0.4, 300, 1800, 0.25, 1.0), I.crackle(0.4, 50, 0.4))


@sfx("shot_arrow")
def _():
    tw = I.pluck(180, 0.2, 0.8, bright=1.4, decay=0.25)
    return mix(tw, at(whoosh(0.18, 2000, 7000, 0.3, 0.5), 0.02))


@sfx("shot_ice")
def _():
    d = 0.35
    s = np.sin(phase_of(glide(3200, 1100, d, tau=0.05), d)) * env_exp(d, 0.08) * 0.4
    return mix(s, ring(4200, d, tau=0.1) * 0.15, ring(5600, d, tau=0.08) * 0.1, burst(d, 3000, 9000, 0.02) * 0.3)


@sfx("shot_poison")
def _():
    d = 0.3
    s = np.sin(phase_of(glide(180, 520, d), d)) * env_exp(d, 0.09) * 0.6
    return mix(s, at(I.drip(0.4, 700), 0.05), at(I.drip(0.3, 900), 0.12))


@sfx("shot_laser")
def _():
    d = 0.2
    f = glide(1400, 380, d, tau=0.05)
    return additive(f, d, "square", fc=3500) * env_exp(d, 0.06) * 0.45


@sfx("missile")
def _():
    d = 0.9
    s = whoosh(0.4, 300, 2500, 0.2, 0.8)
    s = mix(s, hp(noise(d), 1500) * env_adsr(d, 0.05, 0.1, 0.5, 0.5) * 0.35, lp(noise(d), 400) * env_adsr(d, 0.02, 0.1, 0.6, 0.4) * 0.5)
    return s


def boom(d=1.6, size=1.0):
    s = lp(noise(d), 900 * size) * env_exp(d, 0.35 * size) * 1.0
    s = mix(s, I.kick(1.0, f0=90, f1=28, decay=0.5 * size, drive=2.5) * 1.1)
    s = mix(s, at(I.crackle(d * 0.8, 50, 0.4), 0.05))
    for _ in range(int(10 * size)):
        s = mix(s, at(burst(0.06, 600, 4000, 0.015) * rnd().uniform(0.1, 0.3), rnd().uniform(0.1, d * 0.6)))
    return reverb(dist(s, 1.8), 2.0 * size, 0.25)


@sfx("explosion")
def _():
    return boom(1.6, 1.0)


@sfx("explosion_small")
def _():
    return boom(0.8, 0.55)


@sfx("bloater_fuse")
def _():
    d = 0.8
    t = T(d)
    f = glide(180, 640, d)
    s = np.sin(phase_of(f, d)) * (0.6 + 0.4 * np.sin(TWO_PI * 14 * t)) * env_adsr(d, 0.02, 0.1, 0.9, 0.05) * 0.5
    return mix(s, lp(noise(d), 600) * 0.15)


@sfx("heal_beam")
def _():
    d = 0.9
    t = T(d)
    s = sum(np.sin(TWO_PI * f * t) for f in (880, 1320, 1760)) * (0.6 + 0.4 * np.sin(TWO_PI * 9 * t)) * env_adsr(d, 0.08, 0.1, 0.8, 0.3) * 0.12
    return reverb(s, 1.4, 0.35)


@sfx("screech")
def _():
    d = 0.45
    t = T(d)
    s = formant_burst(700, 1100, d, "ee", 0.7) * (0.7 + 0.3 * np.sin(TWO_PI * 33 * t))
    return dist(s, 2.0) * 0.7


@sfx("brute_charge")
def _():
    out = formant_burst(120, 90, 0.5, "ah", 0.6)
    for k in range(3):
        out = mix(out, at(thump(90, 45, 0.2, 0.06) * 0.7, 0.1 + k * 0.17))
    return dist(out, 1.8)


@sfx("telegraph")
def _():
    d = 0.4
    t = T(d)
    f = glide(500, 950, d)
    return np.sin(phase_of(f, d)) * (0.6 + 0.4 * np.sign(np.sin(TWO_PI * 16 * t))) * env_adsr(d, 0.01, 0.05, 0.8, 0.05) * 0.35


@sfx("summon")
def _():
    s = I.swell(0.9, 200, 4000, 0.8)
    s = mix(s, at(sum(I.bell(I.hz(n), 0.8, 0.4, decay=0.8) for n in ("D5", "G#5")), 0.8))
    return reverb(s, 1.6, 0.35)


def roar(f0, f1, d, vowel, growl=25, drive=3.0, noise_g=0.4, lp_f=3000):
    t = T(d)
    s = formant_burst(f0, f1, d, vowel, 1.0)
    s = s * (0.7 + 0.3 * np.sin(TWO_PI * growl * t))
    s = mix(s, lp(pink(d), lp_f) * env_adsr(d, 0.08, 0.2, 0.7, d * 0.4) * noise_g)
    return dist(s, drive)


@sfx("roar_rook")
def _():
    horn = I.brass(110, 1.3, 1.0, bright=1800, a=0.12)
    horn = mix(horn, at(I.brass(165, 0.9, 0.8, bright=2000, a=0.08), 0.5))
    shout = at(roar(180, 130, 0.7, "ah", 18, 2.0, 0.2), 0.25)
    return reverb(mix(horn, shout * 0.7), 2.0, 0.3)


@sfx("roar_warden")
def _():
    r = roar(75, 55, 1.6, "oo", 17, 3.0, 0.5, 1500)
    bub = np.zeros(1)
    for _ in range(14):
        bub = mix(bub, at(I.drip(0.3, rnd().uniform(200, 450)), rnd().uniform(0, 1.3)))
    return reverb(mix(r, bub), 2.2, 0.3)


@sfx("roar_drake")
def _():
    r = roar(130, 70, 1.8, "ah", 27, 4.0, 0.9, 4500)
    return reverb(mix(r, I.crackle(1.6, 40, 0.4)), 2.4, 0.3)


@sfx("roar_regent")
def _():
    sh = roar(420, 640, 1.4, "ee", 7, 1.6, 0.2, 6000) * 0.7
    ch = I.choir([I.hz("B3"), I.hz("F#4")], 1.2, 0.8, "ah", a=0.2, r=0.6)
    gl = sum(ring(f, 1.2, tau=0.4) * 0.05 for f in (3300, 4700, 6100))
    return reverb(mix(sh, ch, gl), 2.6, 0.35)


@sfx("horn_dread")
def _():
    d = 2.2
    s = additive(55, d, "saw", fc=700) + additive(82.4, d, "saw", fc=650) * 0.8
    s *= env_adsr(d, 0.15, 0.2, 0.85, 0.6) * 0.5
    beeps = np.zeros(1)
    for k in range(4):
        beeps = mix(beeps, at(sine(880 if k % 2 == 0 else 660, 0.18) * env_adsr(0.18, 0.005, 0.02, 0.9, 0.03) * 0.25, 0.3 + k * 0.25))
    return reverb(mix(dist(s, 1.4), beeps), 2.0, 0.3)


@sfx("boss_slam")
def _():
    d = 1.2
    s = I.kick(1.0, f0=80, f1=26, decay=0.6, drive=3.0)
    s = mix(s, lp(noise(d), 500) * env_exp(d, 0.4) * 0.7)
    return reverb(s, 1.6, 0.25)


@sfx("breath_fire")
def _():
    d = 1.4
    s = lp(pink(d), 2200) * env_adsr(d, 0.08, 0.1, 0.9, 0.3)
    s = mix(s, I.crackle(d, 70, 0.5), whoosh(d, 200, 1500, 0.1, 0.6))
    return dist(s, 1.4)


@sfx("frost_beam")
def _():
    d = 1.4
    t = T(d)
    s = hp(pink(d), 2500) * env_adsr(d, 0.06, 0.1, 0.8, 0.3) * 0.6
    s = mix(s, sum(np.sin(TWO_PI * f * t) for f in (1760, 2640)) * (0.5 + 0.5 * np.sin(TWO_PI * 11 * t)) * env_adsr(d, 0.06, 0.1, 0.8, 0.3) * 0.08)
    return s


@sfx("drone_die")
def _():
    z = additive(glide(1800, 200, 0.3), 0.3, "square", fc=5000) * env_exp(0.3, 0.08) * 0.3
    return mix(boom(0.7, 0.45), z)


@sfx("satellite_hit")
def _():
    d = 0.4
    z = burst(d, 2000, 9000, 0.03) * 0.5 + additive(glide(1200, 300, d), d, "saw", fc=4000) * env_exp(d, 0.06) * 0.25
    bl = at(sine(988, 0.12) * env_adsr(0.12, 0.003, 0.01, 0.9, 0.02) * 0.3, 0.15)
    return mix(z, bl)


@sfx("alarm")
def _():
    out = np.zeros(1)
    for k in range(4):
        out = mix(out, at(lp(additive(880 if k % 2 == 0 else 660, 0.15, "square"), 3000) * env_adsr(0.15, 0.005, 0.02, 0.9, 0.02) * 0.3, k * 0.16))
    return out


@sfx("enemy_shoot")
def _():
    return gun(crack=(1500, 6000, 0.02), body=(1000, 0.04), th=(200, 80, 0.05), tail=0.1, drive=1.4)


# ======================================================================
# HAZARDS
# ======================================================================
@sfx("hz_poison")
def _():
    out = lp(noise(0.6), 500) * env_adsr(0.6, 0.05, 0.1, 0.5, 0.3) * 0.2
    for _ in range(10):
        out = mix(out, at(I.drip(rnd().uniform(0.2, 0.5), rnd().uniform(250, 600)), rnd().uniform(0, 0.45)))
    return out


@sfx("hz_fire")
def _():
    return mix(whoosh(0.6, 200, 2200, 0.2, 1.0), I.crackle(0.6, 60, 0.5))


@sfx("hz_ice")
def _():
    out = np.zeros(1)
    for _ in range(18):
        out = mix(out, at(ring(rnd().uniform(1800, 6000), 0.2, tau=0.04) * rnd().uniform(0.05, 0.2), rnd().uniform(0, 0.4)))
    return mix(out, I.swell(0.4, 1500, 7000, 0.3))


@sfx("burn")
def _():
    d = 0.3
    return hp(noise(d), 3000) * env_adsr(d, 0.01, 0.05, 0.5, 0.15) * 0.35 + I.crackle(d, 50, 0.4)


@sfx("poisoned")
def _():
    return mix(formant_burst(160, 110, 0.25, "oo", 0.4), at(I.drip(0.4, 300), 0.08))


@sfx("frozen")
def _():
    out = burst(0.3, 2000, 9000, 0.04) * 0.5
    for f in (2900, 4100, 5300):
        out = mix(out, ring(f, 0.3, tau=0.08) * 0.12)
    return out


# ======================================================================
# WORLD
# ======================================================================
def creak(d, f_lo=80, f_hi=150, v=1.0):
    t = T(d)
    f = f_lo + (f_hi - f_lo) * (0.5 + 0.5 * np.sin(TWO_PI * 0.8 * t + 1.0)) + lp(noise(d), 8) * 40
    s = additive(f, d, "saw", fc=2500)
    pulses = (np.sin(TWO_PI * np.cumsum(f * 0.25) / SR) > 0.7).astype(float)
    s = bp(s * (0.3 + pulses), 500, 2600) * env_adsr(d, 0.05, 0.1, 0.8, 0.2)
    return s * v * 0.5


@sfx("door_open")
def _():
    s = mix(burst(0.06, 800, 5000, 0.01) * 0.6, at(creak(0.75), 0.05), at(thump(100, 55, 0.4, 0.1) * 0.6, 0.75))
    return reverb(s, 1.3, 0.25)


@sfx("door_close")
def _():
    return reverb(mix(thump(110, 50, 0.5, 0.12) * 0.9, burst(0.3, 300, 2000, 0.05) * 0.5, at(burst(0.05, 1500, 6000, 0.008) * 0.5, 0.06)), 1.2, 0.25)


@sfx("door_locked")
def _():
    out = np.zeros(1)
    for k in range(4):
        out = mix(out, at(mix(burst(0.04, 900, 5000, 0.006) * 0.8, ring(1300 + k * 40, 0.06, tau=0.02) * 0.2), k * 0.07))
    return mix(out, at(thump(120, 70, 0.3, 0.06) * 0.6, 0.3))


@sfx("door_unlock")
def _():
    out = mix(burst(0.04, 1500, 7000, 0.006), at(burst(0.05, 900, 5000, 0.008), 0.15), at(thump(140, 70, 0.3, 0.06) * 0.7, 0.3))
    for k, n in enumerate(("E6", "G#6", "B6")):
        out = mix(out, at(I.celesta(I.hz(n), 0.4, 0.5), 0.42 + k * 0.06))
    return reverb(out, 1.3, 0.3)


@sfx("door_shuffle")
def _():
    d = 0.45
    return lp(noise(d), 700) * env_adsr(d, 0.05, 0.1, 0.7, 0.2) * 0.6 + np.sin(phase_of(60, d)) * env_adsr(d, 0.05, 0.1, 0.6, 0.2) * 0.2


@sfx("door_reveal")
def _():
    return reverb(mix(whoosh(0.4, 400, 4000, 0.8, 0.8), at(I.timpani(I.hz("D2"), 0.8), 0.38), at(I.crash(0.4), 0.38)), 1.6, 0.25)


@sfx("portal")
def _():
    d = 1.4
    t = T(d)
    hum = (np.sin(TWO_PI * 110 * t) + 0.5 * np.sin(TWO_PI * 165.4 * t)) * (0.7 + 0.3 * np.sin(TWO_PI * 5 * t)) * env_adsr(d, 0.1, 0.1, 0.8, 0.5) * 0.3
    return reverb(mix(hum, I.swell(1.0, 300, 5000, 0.5), at(I.bell(I.hz("A5"), 1.0, 0.4), 0.9)), 1.8, 0.35)


@sfx("altar")
def _():
    out = np.zeros(1)
    for k, n in enumerate(("D5", "A5", "D6", "F#6")):
        out = mix(out, at(I.celesta(I.hz(n), 0.5, 0.6, decay=1.2), k * 0.08))
    out = mix(out, I.choir([I.hz("D4"), I.hz("A4"), I.hz("F#5")], 0.9, 0.7, "ah", a=0.05, r=0.8))
    return reverb(out, 2.2, 0.35)


@sfx("key_pickup")
def _():
    out = np.zeros(1)
    for k in range(3):
        out = mix(out, at(ring(2600 + k * 380, 0.3, tau=0.09) * 0.3, k * 0.06))
    out = mix(out, at(I.celesta(I.hz("B6"), 0.4, 0.6), 0.18))
    return reverb(out, 1.2, 0.3)


@sfx("radar_ping")
def _():
    d = 0.5
    s = np.sin(TWO_PI * 1250 * T(d)) * env_exp(d, 0.09) * 0.4
    return echo(s, 0.12, 0.3, 0.3, 2)


@sfx("wave_start")
def _():
    out = mix(I.tom(80, 1.0), at(I.tom(80, 0.8), 0.18), at(I.tom(60, 1.0), 0.36))
    out = mix(out, at(I.brass(I.hz("E3"), 0.6, 0.8, bright=2200, a=0.04), 0.36))
    return reverb(out, 1.5, 0.3)


@sfx("wave_clear")
def _():
    out = np.zeros(1)
    for k, n in enumerate(("E5", "G#5", "B5", "E6")):
        out = mix(out, at(I.celesta(I.hz(n), 0.4, 0.6, decay=1.0), k * 0.07))
    return reverb(out, 1.4, 0.3)


@sfx("ghost_whoosh")
def _():
    s = whoosh(1.0, 300, 3000, 0.75, 1.0)
    s = mix(s, at(I.choir([I.hz("A4")], 0.6, 0.5, "oo", a=0.05, r=0.5), 0.5))
    return reverb(s, 2.6, 0.45)


@sfx("ghost_door")
def _():
    d = 1.2
    s = mix(creak(0.9, 60, 110, 0.7), at(I.bell(I.hz("A4"), 1.0, 0.5, decay=1.5), 0.7))
    return reverb(s, 2.8, 0.45)


@sfx("supply_drop")
def _():
    return SOUNDS["sig_engineer"]()


@sfx("crate_break")
def _():
    out = burst(0.3, 300, 3000, 0.05)
    for _ in range(8):
        out = mix(out, at(burst(0.05, 500, 4000, 0.01) * rnd().uniform(0.2, 0.5), rnd().uniform(0, 0.2)))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1:])
    total = 0
    for i, (name, fn) in enumerate(sorted(SOUNDS.items())):
        if only and name not in only:
            continue
        reseed(1000 + i)
        x = np.asarray(fn(), dtype=float)
        x = trim(x)
        x = fade(x, 0.0005, min(0.02, len(x) / SR * 0.2))
        x = normalize(x, 0.9)
        path = os.path.join(OUT, name + ".mp3")
        write_mp3(path, x, "96k")
        total += os.path.getsize(path)
    print("sfx:", len(SOUNDS), "sounds,", total // 1024, "KB")


if __name__ == "__main__":
    main()
