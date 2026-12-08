"""
War Room audio toolkit - everything is synthesized from scratch with numpy/scipy
(no samples, no downloaded sounds).  Used by make_sfx.py and make_music.py.
"""
import os
import subprocess
import tempfile

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 44100
TWO_PI = 2 * np.pi
_rng = np.random.default_rng(1234)


def reseed(s):
    global _rng
    _rng = np.random.default_rng(s)


def rnd():
    return _rng


def n_of(d):
    return max(1, int(round(d * SR)))


def T(d):
    return np.arange(n_of(d)) / SR


def noise(d):
    return _rng.uniform(-1.0, 1.0, n_of(d))


def pink(d):
    """Cheap pink-ish noise (white filtered by -3 dB/oct approximation)."""
    w = noise(d)
    b = [0.049922035, -0.095993537, 0.050612699, -0.004408786]
    a = [1, -2.494956002, 2.017265875, -0.522189400]
    p = signal.lfilter(b, a, w)
    return p / (np.max(np.abs(p)) + 1e-9)


# ----------------------------------------------------------------------
# filters
# ----------------------------------------------------------------------
def _sos(kind, f, order):
    nyq = SR / 2.0
    if kind == "band":
        lo = max(10.0, f[0]) / nyq
        hi = min(f[1] / nyq, 0.995)
        return signal.butter(order, [lo, hi], btype="band", output="sos")
    return signal.butter(order, min(max(f, 10.0) / nyq, 0.995), btype=kind, output="sos")


def lp(x, f, order=2):
    return signal.sosfilt(_sos("low", f, order), x)


def hp(x, f, order=2):
    return signal.sosfilt(_sos("high", f, order), x)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(_sos("band", (lo, hi), order), x)


def peak(x, f, q=4.0, gain_db=6.0):
    b, a = signal.iirpeak(min(f / (SR / 2), 0.99), q)
    y = signal.lfilter(b, a, x)
    g = 10 ** (gain_db / 20.0) - 1
    return x + g * y


def sweep_filter(x, f_start, f_end, kind="low", order=2, segs=48, width=None):
    """Time-varying filter by overlap-adding short filtered segments."""
    n = len(x)
    out = np.zeros(n)
    hop = max(1, n // segs)
    win = np.hanning(hop * 2 + 2)[1:-1]
    for i in range(0, n, hop):
        a = max(0, i - hop)
        b = min(n, i + hop)
        frac = i / max(1, n - 1)
        f = f_start * (f_end / f_start) ** frac
        seg = x[a:b]
        if kind == "band":
            w = width or 0.6
            y = bp(seg, f * (1 - w / 2), f * (1 + w / 2), order)
        elif kind == "high":
            y = hp(seg, f, order)
        else:
            y = lp(seg, f, order)
        ww = win[(a - (i - hop)):(a - (i - hop)) + len(y)]
        out[a:b] += y * ww[:len(y)]
    return out


# ----------------------------------------------------------------------
# envelopes / oscillators
# ----------------------------------------------------------------------
def env_exp(d, tau, attack=0.002):
    t = T(d)
    e = np.exp(-t / max(tau, 1e-4))
    a = n_of(attack)
    if attack > 0 and a < len(e):
        e[:a] *= np.linspace(0, 1, a)
    return e


def env_adsr(d, a=0.01, dcy=0.1, s=0.7, r=0.2):
    n = n_of(d)
    e = np.zeros(n)
    na, nd, nr = n_of(a), n_of(dcy), n_of(r)
    ns = max(0, n - na - nd - nr)
    seq = [np.linspace(0, 1, na, endpoint=False), np.linspace(1, s, nd, endpoint=False),
           np.full(ns, s), np.linspace(s, 0, nr)]
    v = np.concatenate(seq)[:n]
    e[:len(v)] = v
    return e


def fade(x, fi=0.002, fo=0.01):
    x = x.copy()
    a, b = n_of(fi), n_of(fo)
    if a < len(x):
        x[:a] *= np.linspace(0, 1, a)
    if b < len(x):
        x[-b:] *= np.linspace(1, 0, b)
    return x


def phase_of(freq, d):
    n = n_of(d)
    if np.isscalar(freq):
        return TWO_PI * freq * np.arange(n) / SR
    f = np.asarray(freq)[:n]
    return TWO_PI * np.cumsum(f) / SR


def glide(f0, f1, d, tau=None):
    t = T(d)
    if tau is None:
        return f0 * (f1 / f0) ** (t / d)
    return f1 + (f0 - f1) * np.exp(-t / tau)


def sine(freq, d):
    return np.sin(phase_of(freq, d))


def vibrato(f, d, rate=5.0, depth_semi=0.15, delay=0.15):
    t = T(d)
    ramp = np.clip((t - delay) / 0.25, 0, 1)
    return f * 2 ** (depth_semi * ramp * np.sin(TWO_PI * rate * t) / 12.0)


def additive(freq, d, wave="saw", fc=None, order=2.0, kmax=64, formants=None, detune=0.0, phases=None):
    """Band-limited additive oscillator.  freq scalar or array (Hz),
    fc scalar or array: Butterworth-like low-pass applied per harmonic
    (a time-varying filter for free).  formants: list of (Hz, bw, amp)."""
    n = n_of(d)
    if np.isscalar(freq):
        f_arr = np.full(n, float(freq))
    else:
        f_arr = np.asarray(freq, dtype=float)[:n]
        if len(f_arr) < n:
            f_arr = np.pad(f_arr, (0, n - len(f_arr)), mode="edge")
    if detune:
        f_arr = f_arr * 2 ** (detune / 1200.0)
    ph = TWO_PI * np.cumsum(f_arr) / SR
    f0 = float(np.mean(f_arr))
    out = np.zeros(n)
    fc_arr = None if fc is None else (np.full(n, float(fc)) if np.isscalar(fc) else np.asarray(fc)[:n])
    for k in range(1, kmax + 1):
        if k * f0 > 17000:
            break
        if wave == "saw":
            a = 1.0 / k
        elif wave == "square":
            if k % 2 == 0:
                continue
            a = 1.0 / k
        elif wave == "tri":
            if k % 2 == 0:
                continue
            a = (1.0 / (k * k)) * (1 if (k // 2) % 2 == 0 else -1)
        elif wave == "pulse25":
            a = abs(np.sin(np.pi * k * 0.25)) / k
        else:
            a = 1.0 if k == 1 else 0.0
        if a == 0:
            continue
        g = a
        if fc_arr is not None:
            g = a / np.sqrt(1.0 + (k * f_arr / fc_arr) ** (2 * order))
        if formants:
            fg = 0.08
            hk = k * f0
            for (F, bw, amp) in formants:
                fg = fg + amp * np.exp(-((hk - F) / bw) ** 2)
            g = g * fg
        p0 = phases[k] if phases is not None else _rng.uniform(0, TWO_PI)
        out += g * np.sin(k * ph + p0)
    return out


def partials(f, d, ratios, amps, decays, attack=0.002):
    t = T(d)
    out = np.zeros(len(t))
    for r, a, tau in zip(ratios, amps, decays):
        if f * r > 18000:
            continue
        out += a * np.sin(TWO_PI * f * r * t + _rng.uniform(0, TWO_PI)) * np.exp(-t / tau)
    a = n_of(attack)
    out[:a] *= np.linspace(0, 1, a)
    return out


def fm(fc, ratio, index, d, index_tau=0.3, amp_tau=0.6):
    t = T(d)
    idx = index * np.exp(-t / index_tau)
    mod = idx * np.sin(TWO_PI * fc * ratio * t)
    return np.sin(TWO_PI * fc * t + mod) * np.exp(-t / amp_tau)


def dist(x, drive=3.0):
    return np.tanh(x * drive) / np.tanh(drive)


def bitcrush(x, bits=6):
    q = 2 ** bits
    return np.round(x * q) / q


# ----------------------------------------------------------------------
# space
# ----------------------------------------------------------------------
_IR = {}


def reverb_ir(decay=1.8, length=None, damp=6500, seed=11, stereo=True, predelay=0.012):
    key = (decay, length, damp, seed, stereo, predelay)
    if key in _IR:
        return _IR[key]
    length = length or min(4.0, decay * 1.4 + 0.3)
    g = np.random.default_rng(seed)
    n = n_of(length)
    t = np.arange(n) / SR
    chans = []
    for c in range(2 if stereo else 1):
        w = g.uniform(-1, 1, n) * np.exp(-6.9 * t / decay)
        w = lp(w, damp, 1)
        # early reflections
        for k in range(10):
            pos = int(g.uniform(0.004, 0.06) * SR)
            if pos < n:
                w[pos] += g.uniform(-0.5, 0.5) * (1 - k / 12)
        pd = n_of(predelay)
        w = np.concatenate([np.zeros(pd), w])[:n]
        w /= np.sqrt(np.sum(w ** 2)) + 1e-9
        chans.append(w)
    ir = np.array(chans)
    _IR[key] = ir
    return ir


def reverb(x, decay=1.4, mix=0.25, damp=6500, keep_len=True):
    """x mono -> mono (first IR channel); for SFX."""
    ir = reverb_ir(decay, damp=damp, stereo=False)[0]
    wet = signal.fftconvolve(x, ir)
    if keep_len:
        out = np.concatenate([x, np.zeros(len(wet) - len(x))])
    else:
        out = np.concatenate([x, np.zeros(len(wet) - len(x))])
    return (1 - mix) * out + mix * wet * 0.6


def echo(x, time=0.25, fb=0.35, mix=0.3, taps=5):
    n = len(x)
    d = n_of(time)
    out = np.concatenate([x, np.zeros(d * taps)])
    acc = np.zeros_like(out)
    g = 1.0
    for k in range(1, taps + 1):
        g *= fb
        acc[k * d:k * d + n] += x * g
    return out + acc * mix / max(fb, 1e-3)


def trim(x, thresh=0.0008):
    idx = np.where(np.abs(x) > thresh)[0]
    if len(idx) == 0:
        return x[:100]
    return x[:idx[-1] + 1]


def normalize(x, peak_level=0.89):
    m = np.max(np.abs(x)) + 1e-9
    return x * (peak_level / m)


def mix(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n)
    for p in parts:
        out[:len(p)] += p
    return out


def at(x, delay):
    return np.concatenate([np.zeros(n_of(delay)), x])


# ----------------------------------------------------------------------
# output
# ----------------------------------------------------------------------
def write_mp3(path, x, bitrate="96k", sr=SR):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = np.asarray(x, dtype=np.float64)
    if data.ndim == 2:
        data = data.T
    data = np.clip(data, -1.0, 1.0)
    pcm = (data * 32767).astype(np.int16)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        tmp = tf.name
    wavfile.write(tmp, sr, pcm)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-codec:a", "libmp3lame",
                    "-b:a", bitrate, path], check=True)
    os.remove(tmp)
