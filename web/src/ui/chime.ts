// The few things the chime needs from the browser's audio, so it can be tested without sound.
interface Oscillator {
  type: string;
  frequency: { value: number };
  connect: (target: unknown) => void;
  start: (when: number) => void;
  stop: (when: number) => void;
}

interface Gain {
  gain: {
    setValueAtTime: (value: number, when: number) => void;
    exponentialRampToValueAtTime: (value: number, when: number) => void;
  };
  connect: (target: unknown) => void;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly state: string;
  readonly destination: unknown;
  resume: () => void;
  createOscillator: () => Oscillator;
  createGain: () => Gain;
}

// Two notes, the second higher, so it reads as "done" without being harsh.
const NOTES_HZ = [660, 880];
const NOTE_SECONDS = 0.16;
const LOUDNESS = 0.12;
const FADE_TO = 0.0001;

export function createChime(makeContext: () => AudioContextLike | null): () => void {
  let context: AudioContextLike | null = null;
  return () => {
    context ??= makeContext();
    if (context === null) return;
    // A browser keeps audio asleep until the person has used the page, and then this wakes it.
    if (context.state === "suspended") context.resume();
    for (const [index, hertz] of NOTES_HZ.entries()) {
      const start = context.currentTime + index * NOTE_SECONDS;
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = hertz;
      volume.gain.setValueAtTime(LOUDNESS, start);
      volume.gain.exponentialRampToValueAtTime(FADE_TO, start + NOTE_SECONDS);
      oscillator.connect(volume);
      volume.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + NOTE_SECONDS);
    }
  };
}

// Where the browser has no audio, there is simply no sound.
export const playChime = createChime(() =>
  typeof AudioContext === "undefined" ? null : (new AudioContext() as unknown as AudioContextLike),
);
