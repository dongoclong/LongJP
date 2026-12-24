/** Speech recognition of the browser: `continuous` goes on when the browser ends it (S21). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stt } from './stt';

class FakeRecognition {
  static all: FakeRecognition[] = [];
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error?: string }) => void) | null = null;
  continuous = false;
  lang = '';
  constructor() {
    FakeRecognition.all.push(this);
  }
  start() {}
  stop() {
    this.onend?.();
  }
  say(...texts: string[]) {
    this.onresult?.({ results: texts.map((t) => ({ isFinal: true, 0: { transcript: t } })) });
  }
}
const last = () => FakeRecognition.all.at(-1) as FakeRecognition;

beforeEach(() => {
  FakeRecognition.all = [];
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('SpeechRecognition', FakeRecognition);
});
afterEach(() => vi.unstubAllGlobals());

describe('stt', () => {
  it('ends with the browser when not continuous (Nói với AI)', () => {
    const onEnd = vi.fn();
    stt.start({ lang: 'ja-JP', onText: vi.fn(), onEnd });
    last().onend?.();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(FakeRecognition.all).toHaveLength(1);
  });

  it('continuous: keeps the text over restarts until it is stopped', () => {
    const onText = vi.fn();
    const onEnd = vi.fn();
    stt.start({ lang: 'ja-JP', continuous: true, onText, onEnd });
    last().say('甲', '乙');
    last().onend?.();
    expect(onEnd).not.toHaveBeenCalled();
    last().say('丙');
    expect(onText).toHaveBeenLastCalledWith('甲乙丙', true);
    stt.stop();
    expect(onEnd).toHaveBeenCalledOnce();
    expect(FakeRecognition.all).toHaveLength(2);
  });

  it('Vietnamese parts are joined with a space', () => {
    const onText = vi.fn();
    stt.start({ lang: 'vi-VN', continuous: true, onText, onEnd: vi.fn() });
    last().say('một');
    last().onend?.();
    last().say(' hai');
    expect(onText).toHaveBeenLastCalledWith('một hai', true);
    stt.stop();
  });

  it('gives up when the microphone is refused, or after empty runs', () => {
    const refused = vi.fn();
    stt.start({ lang: 'ja-JP', continuous: true, onText: vi.fn(), onEnd: refused });
    last().onerror?.({ error: 'not-allowed' });
    expect(refused).toHaveBeenCalledOnce();
    const quiet = vi.fn();
    stt.start({ lang: 'ja-JP', continuous: true, onText: vi.fn(), onEnd: quiet });
    for (let i = 0; i < 5; i++) last().onend?.();
    expect(quiet).toHaveBeenCalledOnce();
  });
});
