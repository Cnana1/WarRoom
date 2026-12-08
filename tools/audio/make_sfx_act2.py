#!/usr/bin/env python3
"""
War Room - Act II sound effects (rockets, grenades, harpoons, golems,
sea, storm, dragons, treasure, lockpicking ...).  Same toolkit and output
folder as make_sfx.py; nothing recorded, nothing downloaded.

  python3 tools/audio/make_sfx_act2.py   -> assets/audio/sfx/<name>.mp3
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from dsp import (SR, T, TWO_PI, additive, at, bp, dist, echo, env_adsr, env_exp, fade, glide, hp, lp,  # noqa: E402
                 mix, n_of, noise, normalize, partials, phase_of, pink, reseed, reverb, rnd, sine,
                 sweep_filter, trim, write_mp3)
import instruments as I  # noqa: E402
import make_sfx as S  # noqa: E402

OUT = S.OUT
SOUNDS = {}


def sfx(name):
    def deco(fn):
        SOUNDS[name] = fn
        return fn
    return deco


burst, thump, whoosh, ring, boom, formant_burst, gun = S.burst, S.thump, S.whoosh, S.ring, S.boom, S.formant_burst, S.gun


# ---------------------------------------------------------------- arsenal
@sfx("rocket_launch")
def _():
    d = 0.9
    s = whoosh(d, 200, 3000, 0.15, 1.0, 0.9)
    s = mix(s, thump(200, 60, 0.4, 0.1) * 0.8, lp(noise(d), 700) * env_adsr(d, 0.01, 0.1, 0.5, 0.6) * 0.6)
    return reverb(dist(s, 1.5), 1.0, 0.2)


@sfx("grenade_throw")
def _():
    s = whoosh(0.3, 500, 3500, 0.4, 0.8, 0.7)
    return mix(s, at(I.anvil(2400, 0.25), 0.0))


@sfx("grenade_bounce")
def _():
    return mix(I.anvil(1500, 0.5), thump(300, 120, 0.12, 0.03) * 0.6)


@sfx("stun_bang")
def _():
    d = 1.4
    s = burst(0.2, 1500, 12000, 0.03)
    t = T(d)
    s = mix(s, np.sin(TWO_PI * 3800 * t) * env_exp(d, 0.6) * 0.25)
    return reverb(mix(s, boom(0.6, 0.4) * 0.6), 1.6, 0.3)


@sfx("cryo_burst")
def _():
    d = 1.0
    out = burst(0.5, 3000, 12000, 0.12) * 0.5
    for _ in range(18):
        out = mix(out, at(ring(rnd().uniform(3000, 7000), 0.4, tau=0.08) * rnd().uniform(0.1, 0.3), rnd().uniform(0, 0.35)))
    return reverb(mix(out, whoosh(d, 2000, 8000, 0.1, 0.6)), 1.4, 0.35)


@sfx("fire_whoosh")
def _():
    d = 1.0
    s = whoosh(d, 150, 1500, 0.2, 1.0, 1.0)
    return mix(s, I.crackle(d, 60, 0.5))


@sfx("gas_hiss")
def _():
    d = 1.2
    return hp(noise(d), 2500) * env_adsr(d, 0.05, 0.2, 0.6, 0.5) * 0.6


@sfx("cannon_fire")
def _():
    return mix(boom(1.2, 0.8), thump(140, 40, 0.5, 0.15))


@sfx("dive_land")
def _():
    return mix(boom(0.9, 0.6), whoosh(0.6, 200, 2000, 0.6, 0.8))


@sfx("combo_hit")
def _():
    a = mix(*[I.bell(I.hz(n), 0.6, 0.4, decay=0.6) for n in ("C6", "G6")])
    return reverb(mix(a, burst(0.2, 1500, 9000, 0.03) * 0.7), 1.0, 0.3)


@sfx("status_freeze")
def _():
    return mix(ring(5200, 0.4, tau=0.1) * 0.4, burst(0.2, 4000, 12000, 0.03) * 0.5)


@sfx("status_poison")
def _():
    d = 0.3
    f = glide(500, 300, d)
    return np.sin(phase_of(f, d)) * env_exp(d, 0.08) * 0.4 + burst(d, 800, 3000, 0.05) * 0.3


@sfx("elite_spawn")
def _():
    d = 1.0
    s = mix(*[I.choir([I.hz(n)], d, 0.6, "ah", a=0.05, r=0.4) for n in ("C4", "G4", "C5")])
    return reverb(mix(s, I.gong(80, 0.5, decay=1.0)), 1.4, 0.3)


# ---------------------------------------------------------------- enemies
@sfx("pounce_hiss")
def _():
    d = 0.35
    return formant_burst(320, 180, d, "ee", 0.6) * 0.6 + hp(noise(d), 3000) * env_exp(d, 0.1) * 0.5


@sfx("zombie_groan")
def _():
    d = 1.0
    f = glide(110, 80, d)
    return dist(formant_burst(110, 80, d, "oo", 0.8), 2.0) * 0.7


@sfx("dart_shot")
def _():
    return mix(burst(0.12, 2000, 9000, 0.02) * 0.8, whoosh(0.2, 1500, 6000, 0.3, 0.5))


@sfx("harpoon_fire")
def _():
    d = 0.6
    s = mix(burst(0.1, 600, 4000, 0.03), I.anvil(900, 0.5))
    t = T(d)
    chain = sum(burst(0.03, 3000, 8000, 0.006) * 0.2 for _ in range(1))
    return mix(s, whoosh(d, 400, 3000, 0.3, 0.7))


@sfx("harpoon_pull")
def _():
    d = 0.8
    out = np.zeros(n_of(d))
    for k in range(10):
        out = mix(out, at(I.anvil(1800 + rnd().uniform(-200, 200), 0.25), k * 0.07))
    return out


@sfx("splash")
def _():
    d = 0.9
    return mix(burst(d, 300, 5000, 0.18) * 0.8, lp(noise(d), 500) * env_exp(d, 0.25) * 0.6)


@sfx("wave_crash")
def _():
    d = 2.0
    s = sweep_filter(pink(d), 200, 2400, "band", 2, segs=40, width=1.2) * env_adsr(d, 0.4, 0.2, 0.7, 0.9)
    return reverb(mix(s, burst(1.2, 300, 6000, 0.4) * 0.4), 1.8, 0.3)


@sfx("lightning")
def _():
    d = 2.2
    crack = burst(0.08, 1500, 12000, 0.02) * 1.0
    roll = lp(noise(d), 300) * env_adsr(d, 0.15, 0.4, 0.5, 1.2) * 0.9
    return reverb(dist(mix(crack, roll), 1.6), 2.4, 0.3)


@sfx("wind_gust")
def _():
    return whoosh(1.6, 200, 1400, 0.5, 0.9, 1.2)


@sfx("golem_stomp")
def _():
    return mix(thump(80, 30, 0.6, 0.2) * 1.2, lp(noise(0.6), 500) * env_exp(0.6, 0.15) * 0.7)


@sfx("golem_rumble")
def _():
    d = 1.6
    return mix(lp(noise(d), 160) * env_adsr(d, 0.2, 0.3, 0.7, 0.6) * 1.4, I.crackle(d, 30, 0.3))


@sfx("plate_break")
def _():
    out = burst(0.5, 400, 5000, 0.08)
    for _ in range(10):
        out = mix(out, at(burst(0.06, 800, 6000, 0.015) * rnd().uniform(0.2, 0.5), rnd().uniform(0, 0.3)))
    return reverb(out, 1.0, 0.2)


@sfx("roar_golem")
def _():
    d = 1.6
    s = dist(formant_burst(70, 55, d, "oo", 1.0), 2.5)
    return reverb(mix(s, lp(noise(d), 200) * env_adsr(d, 0.2, 0.3, 0.6, 0.6) * 0.8), 1.8, 0.3)


@sfx("roar_leviathan")
def _():
    d = 2.2
    s = dist(formant_burst(90, 60, d, "ah", 1.0), 2.0)
    s = mix(s, burst(d, 200, 2000, 0.6) * 0.4)
    return reverb(s, 2.6, 0.4)


@sfx("submerge")
def _():
    d = 1.2
    out = burst(d, 200, 3000, 0.3) * 0.6
    for _ in range(12):
        f = rnd().uniform(300, 900)
        out = mix(out, at(sine(f, 0.08) * env_exp(0.08, 0.03) * 0.3, rnd().uniform(0.1, 1.0)))
    return out


@sfx("roar_dragon")
def _():
    d = 2.4
    s = dist(formant_burst(130, 70, d, "ah", 1.0), 3.0)
    s = mix(s, whoosh(d, 150, 2000, 0.3, 0.6))
    return reverb(s, 2.6, 0.35)


@sfx("wing_beat")
def _():
    d = 0.5
    return mix(lp(noise(d), 400) * env_exp(d, 0.12) * 1.2, thump(90, 50, 0.3, 0.08) * 0.4)


@sfx("meteor")
def _():
    return mix(whoosh(1.0, 200, 3000, 0.85, 0.9), at(boom(1.0, 0.6), 0.85))


@sfx("mimic_chomp")
def _():
    return mix(thump(220, 90, 0.2, 0.05), burst(0.15, 600, 4000, 0.03), at(I.anvil(700, 0.4), 0.02))


@sfx("mimic_reveal")
def _():
    d = 1.0
    creak = sweep_filter(additive(glide(90, 60, d), d, "saw"), 300, 1600, "band", 2, segs=24, width=0.4) * env_adsr(d, 0.05, 0.2, 0.7, 0.3)
    return mix(creak * 0.6, at(S.SOUNDS["door_open"]() * 0.5 if "door_open" in S.SOUNDS else np.zeros(1), 0.0))


# ---------------------------------------------------------------- rooms + minigames
@sfx("chest_open")
def _():
    a = S.SOUNDS["door_open"]() * 0.4 if "door_open" in S.SOUNDS else np.zeros(1)
    sparkle = mix(*[at(I.celesta(I.hz(n), 0.5, 0.5, decay=0.7), k * 0.06) for k, n in enumerate(("C6", "E6", "G6", "C7"))])
    return reverb(mix(a, at(sparkle, 0.15)), 1.4, 0.35)


@sfx("lock_tick")
def _():
    return mix(I.anvil(3000, 0.4), burst(0.02, 3000, 9000, 0.003) * 0.4)


@sfx("lock_set")
def _():
    return mix(I.anvil(1800, 0.7), at(I.anvil(2600, 0.5), 0.04))


@sfx("lock_fail")
def _():
    d = 0.3
    return lp(additive(140, d, "square"), 1500) * env_adsr(d, 0.003, 0.05, 0.6, 0.08) * 0.6


@sfx("coin")
def _():
    return mix(I.bell(I.hz("B6"), 0.4, 0.5, decay=0.5), at(I.bell(I.hz("E7"), 0.4, 0.5, decay=0.6), 0.07))


@sfx("curse")
def _():
    d = 1.6
    s = I.choir([I.hz("C3"), I.hz("F#3")], d, 0.8, "oo", a=0.3, r=0.6)
    return reverb(mix(s, whoosh(d, 100, 900, 0.5, 0.6)), 2.0, 0.4)


@sfx("unlock_fighter")
def _():
    s = mix(*[at(I.brass(I.hz(n), 0.5, 0.7, bright=2400), k * 0.12) for k, n in enumerate(("C4", "E4", "G4", "C5"))])
    return reverb(mix(s, at(I.crash(0.5), 0.36)), 1.6, 0.3)


@sfx("target_pop")
def _():
    return mix(thump(400, 200, 0.12, 0.03) * 0.5, burst(0.1, 1000, 5000, 0.02) * 0.5)


@sfx("target_hit")
def _():
    return mix(I.marimba(I.hz("G5"), 0.2, 0.9), burst(0.05, 2000, 8000, 0.01) * 0.4)


@sfx("bomb_hit")
def _():
    return boom(0.7, 0.45)


@sfx("daily_start")
def _():
    s = mix(*[at(I.bell(I.hz(n), 0.8, 0.5, decay=1.0), k * 0.1) for k, n in enumerate(("G5", "B5", "D6", "G6"))])
    return reverb(s, 1.6, 0.35)


# ---------------------------------------------------------------- Act II fighters + hazards
@sfx("gun_corsair")
def _():
    # blunderbuss: a wide, dirty boom with a pellet rattle
    x = gun(crack=(700, 4500, 0.05), body=(600, 0.16), th=(80, 30, 0.26), trans=1.3, drive=3.4, tail=0.3, tail_decay=1.1,
            gains=(0.8, 1.2, 1.4))
    for k in range(5):
        x = mix(x, at(burst(0.05, 2500, 8000, 0.01) * 0.12, 0.03 + k * 0.012))
    return x


@sfx("gun_dragoon")
def _():
    # flame lance: a short roaring jet
    d = 0.45
    s = whoosh(d, 300, 2600, 0.15, 1.0, 0.9)
    s = mix(s, I.crackle(d, 90, 0.6), lp(noise(d), 900) * env_adsr(d, 0.01, 0.08, 0.6, 0.2) * 0.5)
    return reverb(dist(s, 1.4), 0.7, 0.15)


@sfx("blade_corsair")
def _():
    s = whoosh(0.2, 500, 2800, 0.4, 1.05)
    return mix(s, at(ring(1900, 0.35, tau=0.1) * 0.2, 0.05))


@sfx("blade_dragoon")
def _():
    # long glaive: slower, deeper sweep
    s = whoosh(0.34, 250, 2000, 0.45, 1.1)
    return mix(s, at(ring(1300, 0.45, tau=0.14) * 0.18, 0.1))


@sfx("sig_corsair")
def _():
    out = np.zeros(1)
    for k in range(5):
        out = mix(out, at(mix(boom(0.8, 0.6), thump(140, 40, 0.4, 0.12)) * (0.95 - k * 0.1), k * 0.11))
    return reverb(out, 1.2, 0.2)


@sfx("sig_dragoon")
def _():
    up = whoosh(0.5, 400, 4500, 0.7, 1.0)
    land = at(mix(boom(0.9, 0.6), I.crackle(0.7, 70, 0.5)), 0.42)
    return reverb(mix(up, land), 1.2, 0.25)


@sfx("hz_thorns")
def _():
    # creaking vines + dry rustle
    d = 0.7
    out = bp(noise(d), 1500, 4000) * env_adsr(d, 0.15, 0.1, 0.5, 0.3) * 0.25
    for _ in range(9):
        f = rnd().uniform(250, 600)
        out = mix(out, at(additive(glide(f, f * 0.8, 0.12), 0.12, "saw", fc=1500) * env_exp(0.12, 0.05) * 0.2, rnd().uniform(0, 0.55)))
    return out


def main():
    os.makedirs(OUT, exist_ok=True)
    only = set(sys.argv[1:])
    total = 0
    for i, (name, fn) in enumerate(sorted(SOUNDS.items())):
        if only and name not in only:
            continue
        reseed(5000 + i)
        x = np.asarray(fn(), dtype=float)
        x = trim(x)
        x = fade(x, 0.0005, min(0.02, len(x) / SR * 0.2))
        x = normalize(x, 0.9)
        path = os.path.join(OUT, name + ".mp3")
        write_mp3(path, x, "96k")
        total += os.path.getsize(path)
    print("act2 sfx:", len(SOUNDS), "sounds,", total // 1024, "KB")


if __name__ == "__main__":
    main()
