import { describe, expect, it, vi } from 'vitest';
import { parseSseBlock, streamChat, transcribeAudio } from '../api/client';
import { cleanTextForSpeech, speakText } from '../api/puterClient';
import { IMAGE_MODELS, TTS_VOICES } from '../themes';

describe('SSE client helpers', () => {
  it('parses SSE event and JSON payload blocks', () => {
    const parsed = parseSseBlock('event: delta\ndata: {"content":"Hello"}');
    expect(parsed).toEqual({
      event: 'delta',
      data: { content: 'Hello' },
    });
  });

  it('streams chunks split across read boundaries', async () => {
    const encoder = new TextEncoder();
    const parts = [
      'event: meta\ndata: {"thread_id":"t1"}\n\nevent: delta\n',
      'data: {"content":"Hi "}\n\nevent: delta\ndata: {"content":"there"}\n\n',
      'event: done\ndata: {"thread_id":"t1","message_id":"m1","content":"Hi there"}\n\n',
    ];

    let idx = 0;
    const stream = new ReadableStream({
      pull(controller) {
        if (idx < parts.length) {
          controller.enqueue(encoder.encode(parts[idx++]));
        } else {
          controller.close();
        }
      },
    });

    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      body: stream,
    });

    const deltas = [];
    let metaId = null;
    let doneContent = null;

    try {
      await streamChat({
        threadId: null,
        message: 'Hi',
        provider: 'groq',
        model: 'qwen/qwen3.8-27b',
        onMeta: (m) => {
          metaId = m.thread_id;
        },
        onDelta: (d) => deltas.push(d.content),
        onDone: (d) => {
          doneContent = d.content;
        },
      });
    } finally {
      globalThis.fetch = originalFetch;
    }

    expect(metaId).toBe('t1');
    expect(deltas).toEqual(['Hi ', 'there']);
    expect(doneContent).toBe('Hi there');
  });

  it('uploads audio blob to /api/transcribe and passes explicit language when selected', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ text: 'Auto detected voice prompt' }),
    });

    try {
      const res = await transcribeAudio(new Blob(['abc'], { type: 'audio/webm' }), 'clip.webm');
      expect(res).toEqual({ text: 'Auto detected voice prompt' });
      const firstForm = globalThis.fetch.mock.calls[0][1].body;
      expect(firstForm.get('language')).toBeNull();

      await transcribeAudio(new Blob(['abc'], { type: 'audio/webm' }), 'clip.webm', 'bn');
      const secondForm = globalThis.fetch.mock.calls[1][1].body;
      expect(secondForm.get('language')).toBe('bn');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('strips markdown formatting cleanly for text-to-speech', () => {
    const cleaned = cleanTextForSpeech('## Title\nUse **bold** and `code` with [a link](https://example.com).');
    expect(cleaned).toBe('Title Use bold and code with a link.');
  });

  it('orders voices and image models by priority without numeric prefixes and plays Sarvam TTS via /api/tts', async () => {
    expect(TTS_VOICES[0].provider).toBe('sarvam');
    expect(TTS_VOICES[TTS_VOICES.length - 1].id).toBe('browser');
    for (const v of TTS_VOICES) {
      expect(v.label).not.toMatch(/^\d+[.)]\s*/);
    }

    expect(IMAGE_MODELS[0].id).toBe('gpt-image-2.6-flare');
    expect(IMAGE_MODELS[IMAGE_MODELS.length - 1].id).toBe('@cf/black-forest-labs/flux-1-schnell');
    for (const m of IMAGE_MODELS) {
      expect(m.label).not.toMatch(/^\d+[.)]\s*/);
    }

    const originalFetch = globalThis.fetch;
    const originalAudio = globalThis.Audio;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;

    const pauseMock = vi.fn();
    const playMock = vi.fn().mockResolvedValue(undefined);
    globalThis.Audio = class FakeAudio {
      constructor() {
        this.pause = pauseMock;
        this.play = playMock;
        this.currentTime = 0;
      }
    };
    URL.createObjectURL = vi.fn(() => 'blob:sarvam-test');
    URL.revokeObjectURL = vi.fn();
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: async () => new Blob(['mp3'], { type: 'audio/mpeg' }),
    });

    try {
      const ctrl = await speakText({
        text: 'নমস্কার KAIRO',
        voiceId: 'sarvam:roopa_bn_conversational',
        rate: 1.0,
      });
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/tts',
        expect.objectContaining({ method: 'POST' })
      );
      expect(playMock).toHaveBeenCalled();
      ctrl.stop();
      expect(pauseMock).toHaveBeenCalled();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:sarvam-test');
    } finally {
      globalThis.fetch = originalFetch;
      globalThis.Audio = originalAudio;
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }
  });
});
