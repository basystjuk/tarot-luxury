/**
 * Мелодія для екрана «Ще рано знати його секрети — хай дозріває»: ніжна музична скринька
 * (синтез Web Audio, без аудіофайлів і ліцензій). Арпеджіо вгору — «дозріває», лагідний спуск
 * і дві тихі ноти, як годинник, — «ще трішки почекати». Грає лише після кліку (інакше браузер блокує звук).
 */

type AudioCtor = typeof AudioContext;

// [частота Гц, старт с, тривалість с, гучність 0–1]
const NOTES: Array<[number, number, number, number]> = [
  [523.25, 0.0, 0.9, 0.55], // C5 — арпеджіо вгору: «дозріває»
  [659.25, 0.16, 0.9, 0.55], // E5
  [783.99, 0.32, 0.9, 0.6], // G5
  [1046.5, 0.48, 1.3, 0.7], // C6
  [987.77, 1.0, 0.8, 0.45], // B5 — лагідно вниз: «ще трішки…»
  [880.0, 1.22, 0.8, 0.45], // A5
  [783.99, 1.44, 1.6, 0.55], // G5 — «…почекати»
  [1567.98, 2.05, 0.5, 0.18], // G6 — тік
  [1318.51, 2.3, 0.9, 0.16], // E6 — так (тихо, як годинник)
];

export function playUnderageJingle(): void {
  if (typeof window === "undefined") return;
  const Ctor: AudioCtor | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  if (!Ctor) return;
  let ctx: AudioContext;
  try {
    ctx = new Ctor();
  } catch {
    return;
  }
  const t0 = ctx.currentTime + 0.05;

  const master = ctx.createGain();
  master.gain.value = 0.14;
  master.connect(ctx.destination);

  // Мʼяке «повітря» навколо: коротке відлуння.
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.21;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  echo.connect(feedback).connect(echo);
  echo.connect(wet).connect(master);

  // Тепла верхівка без різкості.
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 5200;
  tone.connect(master);
  tone.connect(echo);

  for (const [freq, start, dur, vol] of NOTES) {
    const at = t0 + start;
    const env = ctx.createGain();
    // Дзвіночок: миттєва атака, плавне згасання.
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    env.connect(tone);

    // Основний тон + тихий обертон — тембр музичної скриньки.
    for (const [mult, gain] of [
      [1, 1],
      [2, 0.22],
      [3, 0.06],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq * mult, at);
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g).connect(env);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    }
  }

  window.setTimeout(() => {
    ctx.close().catch(() => {});
  }, 4500);
}
