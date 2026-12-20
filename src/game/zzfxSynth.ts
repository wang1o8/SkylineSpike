// Pure, headless-safe ZzFX v1.4.0 waveform synthesizer (MIT License, Frank Force).
// Avoids instantiating a stray module-level AudioContext (unlike the default zzfx entry point)
// so all sounds route through our single shared SoundEngine AudioContext and run safely in Node tests.

export const ZZFX_SAMPLE_RATE = 44100;

export type ZzfxParams = readonly (number | undefined)[];

export function buildZzfxSamples(
  volume = 1,
  randomness = 0.05,
  frequency = 220,
  attack = 0,
  sustain = 0,
  release = 0.1,
  shape = 0,
  shapeCurve = 1,
  slide = 0,
  deltaSlide = 0,
  pitchJump = 0,
  pitchJumpTime = 0,
  repeatTime = 0,
  noise = 0,
  modulation = 0,
  bitCrush = 0,
  delay = 0,
  sustainVolume = 1,
  decay = 0,
  tremolo = 0,
  filter = 0
): Float32Array {
  const sampleRate = ZZFX_SAMPLE_RATE;
  const PI2 = Math.PI * 2;
  const abs = Math.abs;
  const sign = (v: number) => (v < 0 ? -1 : 1);

  let slideStep = (slide * 500 * PI2) / sampleRate / sampleRate;
  const startSlide = slideStep;
  let freqStep =
    (frequency * (1 + randomness * 2 * Math.random() - randomness) * PI2) / sampleRate;
  let startFrequency = freqStep;

  let modOffset = 0;
  let repeat = 0;
  let crush = 0;
  let jump = 1;
  let t = 0;
  let s = 0;

  // Biquad LP/HP filter coefficients
  const quality = 2;
  const w = (PI2 * abs(filter) * 2) / sampleRate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / 2 / quality;
  const a0 = 1 + alpha;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  const b0 = (1 + sign(filter) * cos) / 2 / a0;
  const b1 = -(sign(filter) + cos) / a0;
  const b2 = b0;
  let x2 = 0;
  let x1 = 0;
  let y2 = 0;
  let y1 = 0;

  const minAttack = 9;
  const attackSamples = attack * sampleRate || minAttack;
  const decaySamples = decay * sampleRate;
  const sustainSamples = sustain * sampleRate;
  const releaseSamples = release * sampleRate;
  const delaySamples = delay * sampleRate;
  const deltaSlideStep = (deltaSlide * 500 * PI2) / sampleRate ** 3;
  const modulationStep = (modulation * PI2) / sampleRate;
  const pitchJumpStep = (pitchJump * PI2) / sampleRate;
  const pitchJumpSamples = pitchJumpTime * sampleRate;
  const repeatSamples = (repeatTime * sampleRate) | 0;

  const length = (attackSamples + decaySamples + sustainSamples + releaseSamples + delaySamples) | 0;
  const buffer = new Float32Array(length > 0 ? length : 0);

  for (let i = 0; i < length; buffer[i++] = s * volume) {
    if (!(++crush % ((bitCrush * 100) | 0))) {
      s = shape
        ? shape > 1
          ? shape > 2
            ? shape > 3
              ? shape > 4
                ? (t / PI2) % 1 < shapeCurve / 2
                  ? 1
                  : -1
                : Math.sin(t ** 3)
              : Math.max(Math.min(Math.tan(t), 1), -1)
            : 1 - ((((2 * t) / PI2) % 2) + 2) % 2
          : 1 - 4 * abs(Math.round(t / PI2) - t / PI2)
        : Math.sin(t);

      s =
        (repeatSamples ? 1 - tremolo + tremolo * Math.sin((PI2 * i) / repeatSamples) : 1) *
        (shape > 4 ? s : sign(s) * abs(s) ** shapeCurve) *
        (i < attackSamples
          ? i / attackSamples
          : i < attackSamples + decaySamples
            ? 1 - ((i - attackSamples) / decaySamples) * (1 - sustainVolume)
            : i < attackSamples + decaySamples + sustainSamples
              ? sustainVolume
              : i < length - delaySamples
                ? ((length - i - delaySamples) / releaseSamples) * sustainVolume
                : 0);

      s = delaySamples
        ? s / 2 +
          (delaySamples > i
            ? 0
            : (i < length - delaySamples ? 1 : (length - i) / delaySamples) *
              (buffer[(i - delaySamples) | 0] / 2 / (volume || 1)))
        : s;

      if (filter) {
        const prevX1 = x1;
        x1 = s;
        s = y1 = b2 * x2 + b1 * prevX1 + b0 * s - a2 * y2 - a1 * y1;
        x2 = prevX1;
        y2 = y1;
      }
    }

    const f = (freqStep += slideStep += deltaSlideStep) * Math.cos(modulationStep * modOffset++);
    t += f + f * noise * (((i * i * PI2) % 2) - 1);

    if (jump && ++jump > pitchJumpSamples) {
      freqStep += pitchJumpStep;
      startFrequency += pitchJumpStep;
      jump = 0;
    }

    if (repeatSamples && !(++repeat % repeatSamples)) {
      freqStep = startFrequency;
      slideStep = startSlide;
      jump = jump || 1;
    }
  }

  return buffer;
}
