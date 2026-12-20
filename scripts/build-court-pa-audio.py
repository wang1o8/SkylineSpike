#!/usr/bin/env python3
"""
Builds bilingual (English & Japanese) stadium PA and court-side voice clips for Skyline Spike.
Uses Microsoft Edge neural TTS (`edge_tts`) + PyAV (`av`) + `scipy.signal` gymnasium PA EQ &
early reflections so every callout sounds energetic, crisp, and authentic in an indoor arena.

Outputs:
  - public/assets/court-pa/en/*.wav  (English sports announcer + court calls)
  - public/assets/court-pa/ja/*.wav  (Japanese anime volleyball announcer + court calls)
  - public/assets/court-pa/*.wav     (mirrors EN defaults for backwards compatibility)
"""

import asyncio
import io
import os
import shutil
import wave
from pathlib import Path

import av
import edge_tts
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parent.parent
OUT_ROOT = ROOT / "public" / "assets" / "court-pa"
TARGET_SR = 22050

# Voice profiles
EN_PA_VOICE = "en-US-AndrewNeural"
EN_TEAM_VOICE = "en-US-AnaNeural"
EN_FANS_VOICE = "en-US-GuyNeural"

JA_PA_VOICE = "ja-JP-NanamiNeural"
JA_TEAM_VOICE = "ja-JP-NanamiNeural"
JA_FANS_VOICE = "ja-JP-KeitaNeural"


def build_clip_specs():
    en: list[tuple[str, str, str, str, str, bool]] = []
    ja: list[tuple[str, str, str, str, str, bool]] = []

    # (key, text, voice, rate, pitch, is_pa_megaphone)
    en_base = [
        ("opening", "Welcome to Skyline Spike!", EN_PA_VOICE, "+8%", "+2Hz", True),
        ("tie", "All!", EN_PA_VOICE, "+10%", "+2Hz", True),
        ("point", "Set point!", EN_PA_VOICE, "+10%", "+4Hz", True),
        ("match_point", "Match point!", EN_PA_VOICE, "+12%", "+5Hz", True),
        ("left", "Left team wins!", EN_PA_VOICE, "+8%", "+3Hz", True),
        ("right", "Right team wins!", EN_PA_VOICE, "+8%", "+3Hz", True),
        ("ace", "Service ace!", EN_PA_VOICE, "+14%", "+5Hz", True),
        ("out", "Out!", EN_PA_VOICE, "+15%", "+3Hz", True),
        ("nice_kill", "Nice kill!", EN_FANS_VOICE, "+14%", "+4Hz", False),
        ("shut_down", "Shut down!", EN_PA_VOICE, "+14%", "+4Hz", True),
        ("nice_dig", "Nice dig!", EN_TEAM_VOICE, "+14%", "+5Hz", False),
        ("one_touch", "One touch!", EN_TEAM_VOICE, "+16%", "+6Hz", False),
        ("chance_ball", "Chance ball!", EN_TEAM_VOICE, "+14%", "+6Hz", False),
        ("here", "Here!", EN_TEAM_VOICE, "+14%", "+6Hz", False),
        ("mine", "Mine!", EN_TEAM_VOICE, "+16%", "+6Hz", False),
        ("go", "Let's go!", EN_FANS_VOICE, "+14%", "+4Hz", False),
        ("defense", "Defense!", EN_FANS_VOICE, "+12%", "+3Hz", False),
        ("yes", "Yes!", EN_FANS_VOICE, "+16%", "+5Hz", False),
    ]
    en.extend(en_base)

    # Numbers 0..29 (EN)
    for n in range(30):
        en.append((str(n), str(n), EN_PA_VOICE, "+12%", "+2Hz", True))

    ja_base = [
        ("opening", "スカイラインスパイク！試合開始！", JA_PA_VOICE, "+10%", "+3Hz", True),
        ("tie", "同点！", JA_PA_VOICE, "+10%", "+2Hz", True),
        ("point", "セットポイント！", JA_PA_VOICE, "+12%", "+4Hz", True),
        ("match_point", "マッチポイント！", JA_PA_VOICE, "+12%", "+5Hz", True),
        ("left", "レフトチーム、勝利！", JA_PA_VOICE, "+8%", "+3Hz", True),
        ("right", "ライトチーム、勝利！", JA_PA_VOICE, "+8%", "+3Hz", True),
        ("ace", "サービスエース！", JA_PA_VOICE, "+14%", "+5Hz", True),
        ("out", "アウト！", JA_PA_VOICE, "+16%", "+3Hz", True),
        ("nice_kill", "ナイスキル！", JA_FANS_VOICE, "+14%", "+4Hz", False),
        ("shut_down", "シャットアウト！", JA_PA_VOICE, "+14%", "+4Hz", True),
        ("nice_dig", "ナイスレシーブ！", JA_TEAM_VOICE, "+14%", "+6Hz", False),
        ("one_touch", "ワンタッチ！", JA_TEAM_VOICE, "+16%", "+6Hz", False),
        ("chance_ball", "チャンスボール！", JA_TEAM_VOICE, "+14%", "+6Hz", False),
        ("here", "ここ！", JA_TEAM_VOICE, "+14%", "+6Hz", False),
        ("mine", "まかせて！", JA_TEAM_VOICE, "+14%", "+6Hz", False),
        ("go", "行くぞー！", JA_FANS_VOICE, "+14%", "+4Hz", False),
        ("defense", "守るぞ！", JA_FANS_VOICE, "+12%", "+3Hz", False),
        ("yes", "よっしゃー！", JA_FANS_VOICE, "+16%", "+5Hz", False),
    ]
    ja.extend(ja_base)

    # Numbers 0..29 (JA crisp sports call)
    for n in range(30):
        ja.append((str(n), str(n), JA_PA_VOICE, "+14%", "+2Hz", True))

    return en, ja


def decode_mp3_to_mono_float(mp3_bytes: bytes) -> np.ndarray:
    container = av.open(io.BytesIO(mp3_bytes), format="mp3")
    resampler = av.audio.resampler.AudioResampler(
        format="fltp", layout="mono", rate=TARGET_SR
    )
    chunks = []
    for frame in container.decode(audio=0):
        for rframe in resampler.resample(frame):
            chunks.append(rframe.to_ndarray()[0].astype(np.float32))
    for rframe in resampler.resample(None):
        chunks.append(rframe.to_ndarray()[0].astype(np.float32))
    container.close()
    if not chunks:
        return np.zeros(int(TARGET_SR * 0.1), dtype=np.float32)
    return np.concatenate(chunks)


def process_gym_voice(samples: np.ndarray, is_pa: bool) -> np.ndarray:
    if samples.size == 0:
        return samples

    # 1. Trim leading and trailing silence tightly
    abs_s = np.abs(samples)
    peak = float(np.max(abs_s)) if samples.size else 0.0
    if peak < 1e-4:
        return samples
    thresh = peak * 0.025
    nz = np.where(abs_s > thresh)[0]
    if nz.size > 0:
        pad_pre = int(TARGET_SR * 0.015)
        pad_post = int(TARGET_SR * 0.045)
        start = max(0, int(nz[0]) - pad_pre)
        end = min(samples.size, int(nz[-1]) + pad_post)
        samples = samples[start:end]

    # 2. Apply tasteful stadium PA bandpass + gym early reflections
    if is_pa:
        sos_hp = butter(2, 240.0, btype="highpass", fs=TARGET_SR, output="sos")
        sos_lp = butter(2, 5400.0, btype="lowpass", fs=TARGET_SR, output="sos")
        y = sosfilt(sos_lp, sosfilt(sos_hp, samples)).astype(np.float32)
        # Subtle warm PA compression + 2 short indoor gym wall reflections
        y = np.tanh(y * 1.25).astype(np.float32)
        tail = int(TARGET_SR * 0.14)
        out = np.zeros(y.size + tail, dtype=np.float32)
        out[: y.size] += y
        for delay_ms, gain in ((22, 0.22), (49, 0.13), (88, 0.07)):
            d = int(TARGET_SR * delay_ms / 1000.0)
            if d + y.size <= out.size:
                out[d : d + y.size] += y * gain
        y = out
    else:
        sos_hp = butter(2, 160.0, btype="highpass", fs=TARGET_SR, output="sos")
        y = sosfilt(sos_hp, samples).astype(np.float32)
        tail = int(TARGET_SR * 0.08)
        out = np.zeros(y.size + tail, dtype=np.float32)
        out[: y.size] += y
        d = int(TARGET_SR * 0.028)
        if d + y.size <= out.size:
            out[d : d + y.size] += y * 0.14
        y = out

    # 3. Peak normalize to -1.5 dBFS + crisp 5ms fade-in/out
    max_v = float(np.max(np.abs(y)))
    if max_v > 1e-5:
        y = y * (0.84 / max_v)
    fade = min(int(TARGET_SR * 0.006), y.size // 4)
    if fade > 1:
        y[:fade] *= np.linspace(0.0, 1.0, fade, dtype=np.float32)
        y[-fade:] *= np.linspace(1.0, 0.0, fade, dtype=np.float32)
    return np.clip(y, -0.98, 0.98)


def save_wav(path: Path, samples: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm16 = (samples * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(TARGET_SR)
        wf.writeframes(pcm16.tobytes())


async def synth_one(
    sem: asyncio.Semaphore,
    out_dir: Path,
    key: str,
    text: str,
    voice: str,
    rate: str,
    pitch: str,
    is_pa: bool,
) -> tuple[str, bool]:
    async with sem:
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
                buf = bytearray()
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        buf.extend(chunk["data"])
                if len(buf) < 128:
                    raise RuntimeError("Empty audio stream")
                raw = decode_mp3_to_mono_float(bytes(buf))
                proc = process_gym_voice(raw, is_pa=is_pa)
                save_wav(out_dir / f"{key}.wav", proc)
                return key, True
            except Exception as exc:
                if attempt == 2:
                    print(f"[WARN] Failed {out_dir.name}/{key}: {exc}")
                    return key, False
                await asyncio.sleep(0.4 * (attempt + 1))
        return key, False


async def main() -> None:
    en_specs, ja_specs = build_clip_specs()
    en_dir = OUT_ROOT / "en"
    ja_dir = OUT_ROOT / "ja"
    en_dir.mkdir(parents=True, exist_ok=True)
    ja_dir.mkdir(parents=True, exist_ok=True)

    sem = asyncio.Semaphore(6)
    tasks = [
        synth_one(sem, en_dir, k, txt, v, r, p, pa) for (k, txt, v, r, p, pa) in en_specs
    ] + [
        synth_one(sem, ja_dir, k, txt, v, r, p, pa) for (k, txt, v, r, p, pa) in ja_specs
    ]
    results = await asyncio.gather(*tasks)
    ok_count = sum(1 for _, ok in results if ok)
    print(f"Generated {ok_count}/{len(results)} bilingual court-pa clips.")

    # Mirror EN clips to root public/assets/court-pa/*.wav for backwards compatibility
    for wav in en_dir.glob("*.wav"):
        shutil.copy2(wav, OUT_ROOT / wav.name)
    print("Mirrored EN clips to public/assets/court-pa/*.wav (opening.wav -> Skyline Spike!).")


if __name__ == "__main__":
    asyncio.run(main())
