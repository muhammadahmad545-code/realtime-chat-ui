/** When each note comes, and how high it is. */
export type Tune = readonly (readonly [pitch: number, start: number])[];

export interface Sound {
  tune: Tune;
  /** How it is made: a soft sine without a word about it. */
  wave?: OscillatorType;
  /** For how many seconds each note can be heard. */
  long?: number;
  /** Where each note slides to, as a part of its height. */
  slide?: number;
  /** Sharp waves sound louder than soft ones. */
  loud?: number;
}

export const SOUNDS = {
  usual: 'Two notes',
  bell: 'Bell',
  drop: 'Water drop',
  pop: 'Pop',
  wood: 'Wood',
  harp: 'Harp',
  knock: 'Knock',
  bird: 'Whistle',
  robot: 'Robot',
  soft: 'Very soft',
};
export type SoundName = keyof typeof SOUNDS;

export const MADE: Record<SoundName, Sound> = {
  usual: {
    tune: [
      [587, 0],
      [880, 0.11],
    ],
  },
  bell: {
    tune: [
      [1047, 0],
      [2093, 0],
      [2637, 0],
    ],
    long: 1.1,
    loud: 0.45,
  },
  drop: {
    tune: [
      [1300, 0],
      [1700, 0.13],
    ],
    slide: 0.45,
    long: 0.14,
    loud: 1.2,
  },
  pop: { tune: [[260, 0]], slide: 3.2, long: 0.09, loud: 1.8 },
  wood: {
    tune: [
      [523, 0],
      [659, 0.1],
      [784, 0.2],
    ],
    wave: 'triangle',
    long: 0.18,
    loud: 1.2,
  },
  harp: {
    tune: [
      [523, 0],
      [659, 0.06],
      [784, 0.12],
      [1047, 0.18],
      [1319, 0.24],
    ],
    long: 0.8,
    loud: 0.7,
  },
  knock: {
    tune: [
      [170, 0],
      [170, 0.15],
    ],
    wave: 'triangle',
    slide: 0.5,
    long: 0.1,
    loud: 2.6,
  },
  bird: {
    tune: [
      [1500, 0],
      [1900, 0.16],
    ],
    slide: 1.35,
    long: 0.15,
    loud: 0.7,
  },
  robot: {
    tune: [
      [440, 0],
      [660, 0.08],
      [550, 0.16],
    ],
    wave: 'square',
    long: 0.1,
    loud: 0.3,
  },
  soft: { tune: [[392, 0]], long: 0.9, loud: 0.8 },
};

/** When you send something: short, and quieter than what comes in. */
export const SENT: Sound = {
  tune: [[520, 0]],
  slide: 1.6,
  long: 0.09,
  loud: 0.6,
};

export const RINGTONES = {
  usual: 'As usual',
  classic: 'Old telephone',
  wood: 'Wood',
  harp: 'Harp',
  calm: 'Calm',
  robot: 'Robot',
  silent: 'No sound',
};
export type Ringtone = keyof typeof RINGTONES;

const TELEPHONE: Tune = Array.from({ length: 20 }, (_, n) => [
  n % 2 ? 1050 : 880,
  n * 0.05 + (n >= 10 ? 0.25 : 0),
]);

/** All of them are over before the next ring. */
export const RINGS: Record<Exclude<Ringtone, 'silent'>, Sound> = {
  usual: {
    tune: [
      [659, 0],
      [784, 0.18],
      [988, 0.36],
      [784, 0.72],
      [988, 0.9],
    ],
  },
  classic: { tune: TELEPHONE, wave: 'triangle', long: 0.08, loud: 0.8 },
  wood: {
    tune: [
      [523, 0],
      [659, 0.15],
      [784, 0.3],
      [659, 0.45],
      [523, 0.75],
      [784, 0.9],
    ],
    wave: 'triangle',
    long: 0.2,
  },
  harp: {
    tune: [
      [523, 0],
      [659, 0.1],
      [784, 0.2],
      [1047, 0.3],
      [784, 0.7],
      [1047, 0.8],
      [1319, 0.9],
    ],
    long: 0.8,
    loud: 0.7,
  },
  calm: {
    tune: [
      [392, 0],
      [523, 0.6],
    ],
    long: 1.2,
  },
  robot: {
    tune: [
      [440, 0],
      [660, 0.12],
      [440, 0.24],
      [660, 0.36],
      [440, 0.9],
      [660, 1.02],
    ],
    wave: 'square',
    long: 0.12,
    loud: 0.3,
  },
};

/** You wait for an answer. */
export const WAITING: Sound = {
  tune: [
    [440, 0],
    [440, 0.5],
  ],
  loud: 0.3,
};
