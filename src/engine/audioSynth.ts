export type CarouselMood = 'ceria' | 'tenang' | 'semangat' | 'serius';

export async function synthesizeCarouselAudio(
  durationSeconds: number,
  mood: CarouselMood,
  slideCount: number
): Promise<AudioBuffer | null> {
  if (typeof OfflineAudioContext === 'undefined') return null;
  const sampleRate = 44100;
  const context = new OfflineAudioContext(2, Math.ceil(durationSeconds * sampleRate), sampleRate);
  const master = context.createGain();
  master.gain.value = mood === 'serius' ? 0.09 : 0.11;
  master.connect(context.destination);

  const scale: Record<CarouselMood, number[]> = {
    ceria: [261.63, 329.63, 392, 523.25],
    tenang: [220, 261.63, 329.63, 392],
    semangat: [196, 246.94, 293.66, 392],
    serius: [174.61, 220, 261.63, 349.23],
  };
  const notes = scale[mood];
  const beat = mood === 'semangat' ? 0.38 : mood === 'ceria' ? 0.5 : 0.65;

  for (let time = 0; time < durationSeconds; time += beat) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = mood === 'serius' ? 'sine' : 'triangle';
    oscillator.frequency.value = notes[Math.floor(time / beat) % notes.length];
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.25, time + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + beat * 0.82);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(time);
    oscillator.stop(time + beat);
  }

  for (let index = 0; index < slideCount; index++) {
    const time = index * (durationSeconds / slideCount);
    const whoosh = context.createOscillator();
    const whooshGain = context.createGain();
    whoosh.type = 'sine';
    whoosh.frequency.setValueAtTime(180, time);
    whoosh.frequency.exponentialRampToValueAtTime(520, time + 0.18);
    whooshGain.gain.setValueAtTime(0.0001, time);
    whooshGain.gain.exponentialRampToValueAtTime(0.12, time + 0.05);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);
    whoosh.connect(whooshGain);
    whooshGain.connect(master);
    whoosh.start(time);
    whoosh.stop(time + 0.23);

    const pop = context.createOscillator();
    const popGain = context.createGain();
    pop.type = 'sine';
    pop.frequency.value = notes[(index + 1) % notes.length] * 2;
    popGain.gain.setValueAtTime(0.0001, time + 0.55);
    popGain.gain.exponentialRampToValueAtTime(0.16, time + 0.58);
    popGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.78);
    pop.connect(popGain);
    popGain.connect(master);
    pop.start(time + 0.55);
    pop.stop(time + 0.79);
  }
  return context.startRendering();
}
