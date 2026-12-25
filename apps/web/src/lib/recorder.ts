/**
 * Microphone recording (architecture §7 "Recorder", specs.md S21): MediaRecorder, one audio file
 * per `cut()` so a reading can be played back sentence by sentence. While it runs it follows the
 * loudness: the level for the meter, the speaking time without the silence around it, long pauses,
 * and "nothing heard since the start" (S7.2). Needs a secure context, like speech recognition.
 */
import { LONG_PAUSE_MS, SILENCE_STOP_MS } from '@nihongo/shared';

export interface RecordingResult {
  parts: Blob[];
  /** First to last sound; the whole recording when the loudness is unknown. */
  speechMs: number;
  /** null when the loudness is unknown. */
  longPauses: number | null;
}

export interface Recording {
  /** Ends the current part and starts the next one. */
  cut(): void;
  stop(): Promise<RecordingResult>;
  cancel(): void;
}

export interface RecorderProvider {
  isAvailable(): boolean;
  /** Rejects when Long refuses the microphone or there is none. */
  start(options: { onLevel?: (level: number) => void; onSilence?: () => void }): Promise<Recording>;
}

const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
const POLL_MS = 50;
/** Quieter than this is never speech; above it, speech is clearly louder than the room. */
const MIN_SPEECH_LEVEL = 0.012;
const OVER_NOISE = 2.5;

/** Turns loudness samples into speaking time and pauses (separate for tests). */
export class SpeechClock {
  private noise = 0.02;
  private first: number | null = null;
  private last: number | null = null;
  private readonly startedAt: number;
  longPauses = 0;

  constructor(startedAt: number) {
    this.startedAt = startedAt;
  }

  add(level: number, at: number): void {
    // follows the quietest sound at once, louder ones slowly
    this.noise = level < this.noise ? level : this.noise * 1.002;
    if (level < Math.max(MIN_SPEECH_LEVEL, this.noise * OVER_NOISE)) return;
    if (this.last !== null && at - this.last >= LONG_PAUSE_MS) this.longPauses++;
    this.first ??= at;
    this.last = at;
  }

  /** Nothing heard since the recording started. */
  silent(at: number): boolean {
    return this.first === null && at - this.startedAt >= SILENCE_STOP_MS;
  }

  get speechMs(): number | null {
    return this.first === null || this.last === null ? null : this.last - this.first;
  }
}

async function start({
  onLevel,
  onSilence,
}: {
  onLevel?: (level: number) => void;
  onSilence?: () => void;
}): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
  const parts: Promise<Blob>[] = [];
  const begin = () => {
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    parts.push(
      new Promise((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
      }),
    );
    recorder.start();
    return recorder;
  };
  let recorder = begin();
  const startedAt = performance.now();

  // the loudness: optional, recording works without it
  const clock = new SpeechClock(startedAt);
  let audio: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    audio = new AudioContext();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    audio.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let warned = false;
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const level = Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
      const now = performance.now();
      clock.add(level, now);
      onLevel?.(level);
      if (!warned && clock.silent(now)) {
        warned = true;
        onSilence?.();
      }
    }, POLL_MS);
  } catch {
    audio = null;
  }

  const close = () => {
    clearInterval(timer);
    for (const track of stream.getTracks()) track.stop();
    void audio?.close();
  };
  return {
    cut() {
      if (recorder.state === 'inactive') return;
      recorder.stop();
      recorder = begin();
    },
    async stop() {
      const total = performance.now() - startedAt;
      if (recorder.state !== 'inactive') recorder.stop();
      const blobs = await Promise.all(parts);
      const heard = audio !== null;
      close();
      return {
        parts: blobs,
        speechMs: Math.max(1, Math.round((heard && clock.speechMs) || total)),
        longPauses: heard ? clock.longPauses : null,
      };
    },
    cancel() {
      if (recorder.state !== 'inactive') recorder.stop();
      close();
    },
  };
}

export const recorder: RecorderProvider = {
  isAvailable: () =>
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    typeof MediaRecorder !== 'undefined' &&
    navigator.mediaDevices?.getUserMedia !== undefined,
  start,
};
