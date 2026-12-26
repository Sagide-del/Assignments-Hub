/** Plays taps at the given beats, with a softer count underneath. Returns a stop function. */
export function playTaps(taps: number[], beats: number, onCount?: (count: number | null) => void, bpm = 84) {
  const Audio = window.AudioContext;
  const second = 60 / bpm;
  const timers: number[] = [];
  let context: AudioContext | null = null;
  if (Audio) {
    context = new Audio();
    const sound = (beat: number, pitch: number, volume: number) => {
      const start = context!.currentTime + 0.08 + beat * second;
      const tone = context!.createOscillator(), gain = context!.createGain();
      tone.frequency.setValueAtTime(pitch, start);
      tone.frequency.exponentialRampToValueAtTime(pitch / 2, start + 0.12);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      tone.connect(gain).connect(context!.destination);
      tone.start(start);
      tone.stop(start + 0.18);
    };
    for (let beat = 0; beat < beats; beat++) sound(beat, beat % 4 ? 900 : 1300, 0.05);
    taps.forEach((beat) => sound(beat, 240, 0.5));
  }
  const stop = () => {
    timers.splice(0).forEach((timer) => window.clearTimeout(timer));
    onCount?.(null);
    void context?.close().catch(() => undefined);
    context = null;
  };
  if (onCount) for (let beat = 0; beat < beats; beat++) timers.push(window.setTimeout(() => onCount(beat + 1), 80 + beat * second * 1000));
  timers.push(window.setTimeout(stop, 300 + beats * second * 1000));
  return stop;
}
/** The beat on which each written note starts; the missing note keeps its silent place. */
export function noteStarts(notes: (number | null)[]) {
  const missing = 4 - notes.reduce<number>((sum, note) => sum + (note ?? 0), 0);
  let beat = 0;
  const starts: number[] = [];
  for (const note of notes) {
    if (note) starts.push(beat);
    beat += note ?? missing;
  }
  return starts;
}
