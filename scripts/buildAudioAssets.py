#!/usr/bin/env python3
"""Generate longer, seamless multi-harmonic compressed .ogg Vorbis audio assets into public/audio/."""
import math
import os
import struct
import subprocess
import tempfile
import wave

OUT_DIR = os.path.join(os.getcwd(), "public", "audio")
os.makedirs(OUT_DIR, exist_ok=True)
SR = 44100


def write_wav(path: str, samples: list[float]) -> None:
    with wave.open(path, "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        frames = bytearray()
        for s in samples:
            clamped = max(-0.98, min(0.98, s))
            frames += struct.pack("<h", int(clamped * 32767))
        wf.writeframes(bytes(frames))


def encode_ogg(wav_path: str, ogg_path: str, q: str = "2") -> int:
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            wav_path,
            "-c:a",
            "libvorbis",
            "-q:a",
            q,
            ogg_path,
        ],
        check=True,
    )
    return os.path.getsize(ogg_path)


def smooth_crossfade_loop(samples: list[float], fade_samples: int = 1024) -> list[float]:
    n = len(samples)
    if fade_samples * 2 >= n:
        return samples
    out = list(samples)
    for k in range(fade_samples):
        a = k / fade_samples
        out[k] = samples[k] * a + samples[n - fade_samples + k] * (1.0 - a)
    return out


def make_engine_loop(dur: float = 8.0) -> list[float]:
    n = int(SR * dur)
    out = []
    seed = 424242
    lp_noise = 0.0
    for i in range(n):
        t = i / SR
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        white = (seed / 2147483648.0) - 1.0
        lp_noise = lp_noise * 0.88 + white * 0.12

        # Rich 4-cylinder/inline-6 warm engine fundamental (exact integer cycles over 8s)
        f1 = 44.0
        harmonics = (
            0.44 * math.sin(2 * math.pi * f1 * t)
            + 0.28 * math.sin(2 * math.pi * (f1 * 2.0) * t + 0.35)
            + 0.17 * math.sin(2 * math.pi * (f1 * 3.0) * t + 0.8)
            + 0.09 * math.sin(2 * math.pi * (f1 * 4.0) * t)
            + 0.05 * math.sin(2 * math.pi * (f1 * 1.5) * t + 0.2)
        )
        # Subtle slow road/exhaust modulation so 8s never feels mechanical
        firing = 0.84 + 0.12 * math.sin(2 * math.pi * 11.0 * t) + 0.04 * math.sin(2 * math.pi * 0.5 * t)
        out.append((harmonics * firing + lp_noise * 0.08) * 0.52)
    return smooth_crossfade_loop(out, 2048)


def make_turboprop_loop(dur: float = 8.0) -> list[float]:
    n = int(SR * dur)
    out = []
    seed = 777111
    lp = 0.0
    for i in range(n):
        t = i / SR
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        white = (seed / 2147483648.0) - 1.0
        lp = lp * 0.90 + white * 0.10

        # Twin-engine Dornier 228 prop beat (66 Hz + slightly detuned 67.5 Hz = 1.5 Hz natural twin beat)
        s = (
            0.38 * math.sin(2 * math.pi * 66.0 * t)
            + 0.28 * math.sin(2 * math.pi * 67.5 * t + 0.5)
            + 0.22 * math.sin(2 * math.pi * 132.0 * t)
            + 0.12 * math.sin(2 * math.pi * 198.0 * t)
        )
        turbine_whine = 0.03 * math.sin(2 * math.pi * 540.0 * t)
        out.append((s + turbine_whine + lp * 0.11) * 0.48)
    return smooth_crossfade_loop(out, 2048)


def make_rotor_loop(dur: float = 6.4) -> list[float]:
    n = int(SR * dur)
    out = []
    seed = 135791
    lp = 0.0
    blade_hz = 12.5  # exact 80 cycles over 6.4s
    for i in range(n):
        t = i / SR
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        white = (seed / 2147483648.0) - 1.0
        lp = lp * 0.85 + white * 0.15

        blade_env = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(2 * math.pi * blade_hz * t)) ** 2.2
        tone = (
            0.52 * math.sin(2 * math.pi * 50.0 * t)
            + 0.28 * math.sin(2 * math.pi * 100.0 * t + 0.4)
            + 0.12 * math.sin(2 * math.pi * 150.0 * t)
        )
        turbine = 0.04 * math.sin(2 * math.pi * 425.0 * t)
        out.append((tone * blade_env + lp * blade_env * 0.16 + turbine) * 0.58)
    return smooth_crossfade_loop(out, 2048)


def make_ambience_loop(dur: float = 12.0) -> list[float]:
    n = int(SR * dur)
    out = []
    prev1 = 0.0
    prev2 = 0.0
    seed = 1234567
    for i in range(n):
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        white = (seed / 2147483648.0) - 1.0
        prev1 = prev1 * 0.96 + white * 0.04
        prev2 = prev2 * 0.992 + prev1 * 0.008
        t = i / SR
        breeze = 0.62 + 0.26 * math.sin(2 * math.pi * (1.0 / dur) * t) + 0.12 * math.sin(2 * math.pi * (3.0 / dur) * t + 1.1)
        # Subtle warm afternoon air shimmer + soft distant city hum
        air_bed = prev1 * 0.48 + prev2 * 0.52
        distant_hum = 0.025 * math.sin(2 * math.pi * 60.0 * t)
        out.append((air_bed * breeze + distant_hum) * 0.55)
    return smooth_crossfade_loop(out, 4096)


def make_siren_loop(dur: float = 4.0) -> list[float]:
    n = int(SR * dur)
    out = []
    phase = 0.0
    for i in range(n):
        t = i / SR
        # 4 slow-to-medium police wail/yelp sweeps over 4.0s
        sweep = math.sin(2 * math.pi * (4.0 / dur) * t)
        freq = 670.0 + 205.0 * sweep
        phase += 2 * math.pi * freq / SR
        # Warm horn saturation without harshness
        s = 0.40 * math.sin(phase) + 0.11 * math.sin(phase * 2.0 + 0.25) + 0.04 * math.sin(phase * 3.0)
        out.append(s)
    return smooth_crossfade_loop(out, 1024)


def make_impact_crash(dur: float = 0.85) -> list[float]:
    n = int(SR * dur)
    out = []
    seed = 9876543
    lp = 0.0
    for i in range(n):
        t = i / SR
        seed = (seed * 1664525 + 1013904223) & 0xFFFFFFFF
        white = (seed / 2147483648.0) - 1.0
        lp = lp * 0.72 + white * 0.28
        env_thud = math.exp(-t * 10.5)
        env_crunch = math.exp(-t * 6.2)
        thud = math.sin(2 * math.pi * (105.0 - 65.0 * min(1.0, t * 4.5)) * t)
        crunch = white * 0.35 + lp * 0.65
        out.append((0.55 * thud * env_thud + 0.45 * crunch * env_crunch) * 0.82)
    return out


def main() -> None:
    specs = [
        ("engine_car_loop.ogg", make_engine_loop()),
        ("turboprop_loop.ogg", make_turboprop_loop()),
        ("rotor_loop.ogg", make_rotor_loop()),
        ("ambience_malawi_loop.ogg", make_ambience_loop()),
        ("siren_wail_loop.ogg", make_siren_loop()),
        ("impact_crash.ogg", make_impact_crash()),
    ]
    total = 0
    with tempfile.TemporaryDirectory() as tmp:
        for fname, samples in specs:
            wav_p = os.path.join(tmp, fname.replace(".ogg", ".wav"))
            ogg_p = os.path.join(OUT_DIR, fname)
            write_wav(wav_p, samples)
            sz = encode_ogg(wav_p, ogg_p, q="2")
            total += sz
            print(f"{fname}: {sz} bytes ({sz / 1024:.1f} KB)")
    print(f"Total audio bundle: {total} bytes ({total / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
