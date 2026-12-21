/**
 * All audio is synthesised here with Web Audio: no files to load or license.
 * Browsers only allow sound after a tap or key press, so `unlock` must be
 * called from one. While muted or hidden the context is suspended, and nothing
 * is scheduled, so no old sounds pile up and burst out on unmute.
 */
const MUSIC_VOLUME = 0.5;
const EFFECTS_VOLUME = 0.6;

const STEP = 60 / 104 / 4; // a sixteenth note at 104 BPM
const LOOP_STEPS = 128; // 8 bars
// Two bars each of A minor, F, C, G: a bass note and three chord notes (MIDI).
const CHORDS = [
  [45, 57, 60, 64],
  [41, 57, 60, 65],
  [48, 55, 60, 64],
  [43, 55, 59, 62],
];
const ARP = [0, 1, 2, 3, 2, 1, 2, 3];
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

interface Engine {
  noise: AudioBufferSourceNode;
  tone: OscillatorNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  /** The player's own flight: full volume, and the drums join in. */
  own: boolean;
}

let ctx: AudioContext | null = null;
let music: GainNode;
let effects: GainNode;
let echo: DelayNode;
let noiseBuffer: AudioBuffer;
let engine: Engine | null = null;
let wanted = false;
let step = 0;
let nextStepAt = 0;

const running = () => ctx !== null && ctx.state === "running" && wanted;

function setup() {
  const c = new AudioContext();
  ctx = c;
  const limiter = c.createDynamicsCompressor();
  limiter.connect(c.destination);
  music = c.createGain();
  music.gain.value = MUSIC_VOLUME;
  music.connect(limiter);
  effects = c.createGain();
  effects.gain.value = EFFECTS_VOLUME;
  effects.connect(limiter);

  echo = c.createDelay(1);
  echo.delayTime.value = STEP * 3;
  const feedback = c.createGain();
  feedback.gain.value = 0.35;
  echo.connect(feedback).connect(echo);
  echo.connect(music);

  noiseBuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  setInterval(schedule, 60);
}

/** One note that rises fast and fades out. */
function note(
  out: AudioNode,
  type: OscillatorType,
  freq: number,
  at: number,
  length: number,
  volume: number,
  { attack = 0.005, cutoff = 8000, slideTo = freq } = {}
) {
  const c = ctx!;
  const osc = c.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(slideTo, at + length);
  const filter = c.createBiquadFilter();
  filter.frequency.value = cutoff;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(filter).connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

function noiseHit(
  out: AudioNode,
  type: BiquadFilterType,
  from: number,
  to: number,
  at: number,
  length: number,
  volume: number
) {
  const c = ctx!;
  const source = c.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(out);
  source.start(at);
  source.stop(at + length);
}

/** Queue the next moments of music. The drums join in while flying. */
function schedule() {
  if (!running()) return;
  const now = ctx!.currentTime;
  if (nextStepAt < now) nextStepAt = now + 0.05;
  while (nextStepAt < now + 0.25) {
    const at = nextStepAt;
    const [bass, ...chord] = CHORDS[Math.floor(step / 32) % CHORDS.length];
    const beat = step % 16;

    if (step % 32 === 0) {
      for (const n of chord) {
        note(music, "sawtooth", hz(n), at, STEP * 34, 0.05, {
          attack: 0.6,
          cutoff: 700,
        });
      }
    }
    if (beat === 0 || beat === 6 || beat === 10) {
      note(music, "triangle", hz(bass), at, STEP * 4, 0.28, { cutoff: 500 });
    }
    if (step % 2 === 0) {
      const i = ARP[(step / 2) % ARP.length];
      const n = i === 3 ? chord[0] + 12 : chord[i];
      const volume = engine?.own ? 0.09 : 0.06;
      note(music, "triangle", hz(n + 12), at, 0.25, volume);
      note(echo, "triangle", hz(n + 12), at, 0.2, volume * 0.5);
    }
    if (beat % 8 === 0) {
      note(music, "sine", 120, at, 0.22, engine?.own ? 0.5 : 0.22, { slideTo: 42 });
    }
    if (engine?.own && beat % 4 === 2) {
      noiseHit(music, "highpass", 7000, 9000, at, 0.05, 0.1);
    }
    step = (step + 1) % LOOP_STEPS;
    nextStepAt += STEP;
  }
}

function apply() {
  if (!ctx) return;
  if (wanted) void ctx.resume();
  else void ctx.suspend();
}

export const sound = {
  /** Call from a tap or key press. */
  unlock() {
    if (!wanted) return;
    if (!ctx) setup();
    if (ctx!.state !== "running") apply();
  },

  /** Turn all sound on or off. */
  setEnabled(on: boolean) {
    wanted = on;
    apply();
  },

  /** Call every frame of a flight; the pitch climbs with the multiplier.
   *  Flights the player has no bet in are only heard softly. */
  engine(mult: number, own = true) {
    if (!running()) return;
    const c = ctx!;
    if (!engine) {
      const noise = c.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const tone = c.createOscillator();
      tone.type = "sawtooth";
      tone.frequency.value = 55;
      const toneGain = c.createGain();
      toneGain.gain.value = 0.14;
      const filter = c.createBiquadFilter();
      filter.frequency.value = 300;
      const gain = c.createGain();
      gain.gain.setValueAtTime(0, c.currentTime);
      gain.gain.linearRampToValueAtTime(own ? 0.4 : 0.1, c.currentTime + 0.25);
      noise.connect(filter);
      tone.connect(toneGain).connect(filter);
      filter.connect(gain).connect(effects);
      noise.start();
      tone.start();
      engine = { noise, tone, filter, gain, own };
    }
    const climb = Math.min(Math.log(mult), 5);
    engine.filter.frequency.setTargetAtTime(350 + climb * 450, c.currentTime, 0.1);
    engine.tone.frequency.setTargetAtTime(55 * 2 ** (climb * 0.7), c.currentTime, 0.1);
  },

  stopEngine() {
    if (!engine) return;
    const { noise, tone, gain } = engine;
    const end = ctx!.currentTime + 0.12;
    gain.gain.cancelScheduledValues(0);
    gain.gain.setTargetAtTime(0, ctx!.currentTime, 0.03);
    noise.stop(end);
    tone.stop(end);
    engine = null;
  },

  crash() {
    if (!running()) return;
    const now = ctx!.currentTime;
    noiseHit(effects, "lowpass", 3500, 90, now, 1.1, 0.9);
    note(effects, "sine", 130, now, 0.8, 0.8, { slideTo: 30 });
  },

  win() {
    if (!running()) return;
    const now = ctx!.currentTime;
    [76, 81, 84, 88].forEach((n, i) =>
      note(effects, "triangle", hz(n), now + i * 0.08, 0.45, 0.3)
    );
  },
};
