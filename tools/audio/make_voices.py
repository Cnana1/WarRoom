#!/usr/bin/env python3
"""
War Room - spoken voice lines.

Renders every line in VOICE_LINES (war_room_data3.js) plus every cutscene
panel with Kokoro-82M (open-weight TTS, Apache-2.0) and then gives each
speaker their own sound with ffmpeg (radio filter for Command, gas-mask
for the Warden, pitched-down stone rumble for the Golem, a huge dragon
voice for the final boss, ...).

  assets/audio/voice/<id>.mp3        one file per line
  assets/audio/voice_manifest.js     ids + durations (for subtitle timing)

Needs:  pip install kokoro-onnx soundfile   and the model files
        kokoro-v1.0.int8.onnx + voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx releases)
Usage:  python3 tools/audio/make_voices.py [--model-dir DIR] [--only id,id]
"""
import argparse
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "assets", "audio", "voice")

BASE = "highpass=f=70,acompressor=threshold=-20dB:ratio=3:attack=5:release=90,loudnorm=I=-16:TP=-1.5:LRA=7"
FX = {
    "none": "",
    "whisper": "highpass=f=120,aecho=0.8:0.4:30:0.22,",
    "mask": "lowpass=f=3800,highpass=f=150,aecho=0.6:0.3:12:0.2,",
    "radio": "highpass=f=380,lowpass=f=3300,acrusher=bits=10:mix=0.25,asoftclip=type=tanh,",
    "deep": "rubberband=pitch=0.89:formant=shifted,",
    "gasmask": "rubberband=pitch=0.86:formant=shifted,lowpass=f=2400,highpass=f=220,aecho=0.7:0.4:18:0.35,asoftclip=type=atan,",
    "beast": "rubberband=pitch=0.74:formant=shifted,asoftclip=type=atan,aecho=0.8:0.5:40:0.3,",
    "ice": "rubberband=pitch=0.94,chorus=0.6:0.9:50:0.4:0.25:2,aecho=0.8:0.6:80|160:0.35|0.2,",
    "robot": "rubberband=pitch=0.9:formant=shifted,afftfilt=real='hypot(re\\,im)':imag='0':win_size=512:overlap=0.75,acrusher=bits=9:mix=0.3,",
    "stone": "rubberband=pitch=0.66:formant=shifted,lowpass=f=2600,aecho=0.8:0.6:60:0.4,",
    "abyss": "rubberband=pitch=0.7:formant=shifted,lowpass=f=1900,chorus=0.5:0.9:60:0.4:0.3:2,aecho=0.8:0.7:120|240:0.4|0.25,",
    "dragon": "rubberband=pitch=0.64:formant=shifted,asoftclip=type=atan,aecho=0.8:0.7:90|200:0.45|0.3,",
    "mimic": "rubberband=pitch=1.25:formant=shifted,flanger=delay=2:depth=4,",
    "narrator": "aecho=0.8:0.5:60:0.18,",
    "drowned": "rubberband=pitch=0.82:formant=shifted,lowpass=f=2400,chorus=0.5:0.9:40:0.4:0.25:3,",
    "chant": "rubberband=pitch=0.9,aecho=0.8:0.6:70|140:0.4|0.3,",
}
# speaker -> (kokoro voice, speed, fx)
SPEAKERS = {
    "soldier": ("am_michael", 1.0, "none"), "ranger": ("af_nova", 1.05, "none"), "phantom": ("am_onyx", 0.92, "whisper"),
    "crimson": ("am_liam", 1.02, "deep"), "arctic": ("bm_george", 0.95, "mask"), "engineer": ("am_puck", 1.08, "none"),
    "corsair": ("bm_lewis", 0.98, "none"), "dragoon": ("af_kore", 0.98, "none"),
    "command": ("af_heart", 1.0, "radio"), "narrator": ("bm_fable", 0.92, "narrator"),
    "rook": ("bm_daniel", 0.95, "deep"), "warden": ("am_fenrir", 0.9, "gasmask"), "drake": ("am_onyx", 0.88, "beast"),
    "regent": ("bf_alice", 0.9, "ice"), "dread": ("am_echo", 0.95, "robot"), "golem": ("am_adam", 0.82, "stone"),
    "leviathan": ("am_fenrir", 0.86, "abyss"), "dragon": ("am_onyx", 0.86, "dragon"), "mimic": ("am_puck", 1.1, "mimic"),
    "bark_grunt": ("am_eric", 1.05, "deep"), "bark_cultist": ("am_echo", 0.95, "chant"), "bark_harpooner": ("bm_george", 1.0, "none"),
    "bark_hunter": ("am_liam", 1.0, "none"), "bark_sailor": ("bm_lewis", 0.85, "drowned"),
    # Step 30: the people between levels
    "mags": ("bf_lily", 0.92, "none"), "wren": ("af_sky", 1.0, "none"), "tobin": ("am_eric", 1.06, "none"), "kestrel": ("af_river", 0.95, "none"),
    # Step 61/63: the room people
    "pell": ("am_santa", 1.04, "none"), "vey": ("af_nicole", 1.0, "none"), "sefa": ("bf_isabella", 0.86, "none"),
    "champion": ("am_fenrir", 0.84, "deep"),
}


def extract():
    js = r"""
const fs=require('fs'),vm=require('vm');const root=process.argv[1];
const sb={console,Math,JSON};vm.createContext(sb);
for(const f of ['war_room_data.js','war_room_data2.js','war_room_data3.js','war_room_data4.js'])if(fs.existsSync(root+'/'+f))vm.runInContext(fs.readFileSync(root+'/'+f,'utf8'),sb);
const out=vm.runInContext('({lines:VOICE_LINES,scenes:CUTSCENES,speakers:VOICE_SPEAKERS,chars:CHARACTERS.map(c=>[c.id,c.name])})',sb);
process.stdout.write(JSON.stringify(out));
"""
    if os.environ.get("VOICE_ALL"):          # every step file (scenes built in step files too, e.g. 61-65)
        js = r"""
const root=process.argv[1];const T=require(root+'/test/lib.js')(require(root+'/test/files3.js'));
const out=T.sandbox.eval?null:null;const vm=require('vm');
const o=vm.runInContext('JSON.stringify({lines:VOICE_LINES,scenes:CUTSCENES,speakers:VOICE_SPEAKERS,chars:CHARACTERS.map(c=>[c.id,c.name])})',T.sandbox);
process.stdout.write('@@JSON@@'+o);process.exit(0);
"""
        res = subprocess.run(["node", "-e", js, ROOT], capture_output=True, text=True, check=True)
        return json.loads(res.stdout[res.stdout.index("@@JSON@@") + 8:])
    res = subprocess.run(["node", "-e", js, ROOT], capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def jobs_from(data):
    names = {n: cid for cid, n in data["chars"]}
    jobs = {}
    for vid, (spk, text) in data["lines"].items():
        jobs[vid] = (spk, text)
    for sid, sc in data["scenes"].items():
        for i, p in enumerate(sc["panels"]):
            who = p.get("who", "")
            spk = names.get(who) or data["speakers"].get(who)
            if not spk:
                continue
            jobs["cs_%s_%d" % (sid, i)] = (spk, p["text"])
    return jobs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model-dir", default="/tmp/tts")
    ap.add_argument("--only", default="")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    import soundfile as sf
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(a.model_dir, "kokoro-v1.0.int8.onnx"), os.path.join(a.model_dir, "voices-v1.0.bin"))
    os.makedirs(OUT, exist_ok=True)
    jobs = jobs_from(extract())
    only = set(x for x in a.only.split(",") if x)
    manifest_path = os.path.join(ROOT, "assets", "audio", "voice_manifest.js")
    durations = {}
    if os.path.exists(manifest_path):
        try:
            txt = open(manifest_path).read()
            durations = json.loads(txt[txt.index("{"):txt.rindex("}") + 1])
        except Exception:
            durations = {}
    tmp = tempfile.mkdtemp()
    n = 0
    for vid, (spk, text) in sorted(jobs.items()):
        if only and vid not in only:
            continue
        dst = os.path.join(OUT, vid + ".mp3")
        if os.path.exists(dst) and not a.force and not only and vid in durations:
            continue
        voice, speed, fx = SPEAKERS.get(spk, ("am_michael", 1.0, "none"))
        say = text.replace("...", ",").replace("?!", "!")
        if spk == "golem":
            say = say.capitalize()
        samples, sr = k.create(say, voice=voice, speed=speed, lang="en-gb" if voice.startswith("b") else "en-us")
        wav = os.path.join(tmp, vid + ".wav")
        sf.write(wav, samples, sr)
        chain = FX[fx] + BASE + ",apad=pad_dur=0.12"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", chain, "-ac", "1", "-ar", "24000", "-b:a", "64k", dst], check=True)
        durations[vid] = round(len(samples) / float(sr), 2)
        n += 1
        if n % 10 == 0:
            print("rendered", n, flush=True)
    with open(manifest_path, "w") as f:
        f.write("// generated by tools/audio/make_voices.py - voice line id -> seconds\nvar VOICE_DUR = " + json.dumps(durations, indent=0, sort_keys=True) + ";\n")
    print("voices:", n, "rendered,", len(durations), "total")


if __name__ == "__main__":
    sys.exit(main())
