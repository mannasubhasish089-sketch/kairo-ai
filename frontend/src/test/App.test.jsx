import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import emailjs from '@emailjs/browser';
import * as puterClient from '../api/puterClient';
import { EmptyState } from '../components/EmptyState';
import App from '../App';

vi.mock('@emailjs/browser', () => ({
  default: {
    send: vi.fn(),
  },
}));

vi.mock('../api/puterClient', async () => {
  const actual = await vi.importActual('../api/puterClient');
  return {
    ...actual,
    getPuterAuthStatus: vi.fn().mockResolvedValue({ signedIn: false, username: null }),
    signInPuter: vi.fn().mockResolvedValue({ signedIn: true, username: 'test_user' }),
    signOutPuter: vi.fn().mockResolvedValue({ signedIn: false, username: null }),
    generateImageWithPuter: vi.fn().mockResolvedValue({
      src: 'https://example.com/generated.png',
      prompt: 'A futuristic mountain skyline',
      model: 'gpt-image-2.6-flare',
      modelLabel: 'GPT Image 2.6 Flare (OpenAI)',
      ratio: '1:1',
      createdAt: '2026-11-28T12:00:00.000Z',
    }),
    speakText: vi.fn().mockResolvedValue({
      stop: vi.fn(),
      donePromise: Promise.resolve(),
    }),
  };
});

describe('App UI', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    const store = new Map();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
        clear: () => store.clear(),
      },
    });
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    emailjs.send.mockReset();
    emailjs.send.mockResolvedValue({ status: 200, text: 'OK' });
    vi.stubEnv('VITE_EMAILJS_SERVICE_ID', 'service_test_id');
    vi.stubEnv('VITE_EMAILJS_TEMPLATE_ID', 'template_test_id');
    vi.stubEnv('VITE_EMAILJS_PUBLIC_KEY', 'public_key_test');

    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes('/api/health')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            status: 'ok',
            database: 'connected',
            configured_providers: ['groq', 'gemini'],
          }),
        });
      }
      if (String(url).includes('/api/models')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [
            {
              provider: 'groq',
              model: 'qwen/qwen3.8-27b',
              label: 'Qwen 3.8 27B (Groq)',
              description: 'Fast',
              is_default: true,
            },
          ],
        });
      }
      if (String(url).includes('/api/threads')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [],
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({}),
      });
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it('renders KAIRO brand, theme-adaptive logo across dark/light themes, and keeps footer clean', async () => {
    render(<App />);

    const header = await screen.findByRole('banner');
    expect(header.className).toContain('z-30');
    expect(within(header).getByText('KAIRO')).toBeInTheDocument();
    expect(screen.queryByText(/my project/i)).not.toBeInTheDocument();

    const emptyLogo = screen.getByAltText('KAIRO logo');
    expect(emptyLogo).toHaveAttribute('data-logo-mode', 'dark');
    const darkSrc = emptyLogo.getAttribute('src');

    const logos = screen.getAllByTestId('kairo-logo');
    expect(logos.length).toBeGreaterThanOrEqual(2);
    for (const img of logos) {
      expect(img).toHaveAttribute('data-logo-mode', 'dark');
    }

    expect(await screen.findByText('Welcome to Kairo AI.')).toBeInTheDocument();
    expect(screen.queryByText(/streaming live with/i)).not.toBeInTheDocument();
    expect(screen.queryByText('FastAPI Streaming')).not.toBeInTheDocument();
    expect(screen.queryByText(/mongodb atlas/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/^fastapi$/i)).not.toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Qwen 3.8 27B (Groq)' })).toBeInTheDocument();

    const pickerBtn = screen.getByRole('button', { name: /color theme: apple bento/i });
    fireEvent.click(pickerBtn);

    const themeListbox = screen.getByRole('listbox', { name: /choose color theme/i });
    expect(themeListbox.querySelectorAll('[role="option"]')).toHaveLength(8);
    expect(screen.queryByRole('option', { name: /obsidian emerald/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /cyberpunk neon/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /midnight amber/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /oceanic teal/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: /neo-brutalism/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('neo-brutalism');
      expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#f43f5e');
      expect(screen.getByAltText('KAIRO logo')).toHaveAttribute('data-logo-mode', 'light');
      expect(screen.getByAltText('KAIRO logo').getAttribute('src')).not.toBe(darkSrc);
    });

    fireEvent.click(screen.getByRole('button', { name: /color theme: neo-brutalism/i }));
    fireEvent.click(screen.getByRole('option', { name: /neumorphism/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('neumorphism');
      expect(document.documentElement.style.getPropertyValue('--bg-canvas')).toBe('#e0e5ec');
      expect(screen.getByAltText('KAIRO logo')).toHaveAttribute('data-logo-mode', 'light');
    });

    fireEvent.click(screen.getByRole('button', { name: /color theme: neumorphism/i }));
    fireEvent.click(screen.getByRole('option', { name: /aurora slate/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('indigo-studio');
      expect(screen.getByAltText('KAIRO logo')).toHaveAttribute('data-logo-mode', 'dark');
    });
  });

  it('opens Contact Us modal, validates inputs, and sends via EmailJS without hitting backend DB', async () => {
    render(<App />);

    const header = await screen.findByRole('banner');
    const contactBtn = within(header).getByRole('button', { name: /^contact us$/i });
    fireEvent.click(contactBtn);

    const dialog = await screen.findByRole('dialog');
    const modal = within(dialog);

    // Empty submission triggers inline validation
    fireEvent.click(modal.getByRole('button', { name: /send message/i }));
    expect(await modal.findByRole('alert')).toHaveTextContent(
      'Please fill out all fields before sending.'
    );

    fireEvent.change(modal.getByLabelText(/your name/i), { target: { value: 'Subha' } });
    fireEvent.change(modal.getByLabelText(/email address/i), {
      target: { value: 'subha@example.com' },
    });
    fireEvent.click(modal.getByRole('button', { name: 'Bug / Issue' }));
    fireEvent.change(modal.getByLabelText(/^message$/i), {
      target: { value: 'Testing contact form delivery.' },
    });

    fireEvent.click(modal.getByRole('button', { name: /send message/i }));

    expect(await modal.findByText('Message sent!')).toBeInTheDocument();
    expect(emailjs.send).toHaveBeenCalledTimes(1);
    const [svcId, tplId, params, opts] = emailjs.send.mock.calls[0];
    expect(svcId).toBe('service_test_id');
    expect(tplId).toBe('template_test_id');
    expect(opts).toEqual({ publicKey: 'public_key_test' });
    expect(params).toMatchObject({
      name: 'Subha',
      email: 'subha@example.com',
      title: 'Bug / Issue',
      message: 'Testing contact form delivery.',
    });
  });

  it('records speech via Mic button and inserts auto-detected transcription into chat input', async () => {
    const stopTrack = vi.fn();
    const originalMediaDevices = navigator.mediaDevices;
    const originalMediaRecorder = globalThis.MediaRecorder;

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: stopTrack }],
        }),
      },
    });

    class FakeMediaRecorder {
      static isTypeSupported(t) {
        return t === 'audio/webm';
      }
      constructor() {
        this.state = 'inactive';
        this.mimeType = 'audio/webm';
      }
      start() {
        this.state = 'recording';
      }
      stop() {
        this.state = 'inactive';
        this.ondataavailable?.({ data: new Blob(['audio-bytes'], { type: 'audio/webm' }) });
        this.onstop?.();
      }
    }
    globalThis.MediaRecorder = FakeMediaRecorder;

    globalThis.fetch = vi.fn((url) => {
      if (String(url).includes('/api/transcribe')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ text: 'Build a Python API' }),
        });
      }
      if (String(url).includes('/api/health')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            status: 'ok',
            database: 'connected',
            configured_providers: ['groq'],
          }),
        });
      }
      if (String(url).includes('/api/models')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [],
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => [],
      });
    });

    try {
      render(<App />);
      const micBtn = await screen.findByRole('button', { name: /start voice input/i });
      expect(micBtn).toHaveAttribute('title', 'Voice input (Auto-detect (Default))');
      fireEvent.click(micBtn);

      const stopBtn = await screen.findByRole('button', { name: /stop voice recording/i });
      fireEvent.click(stopBtn);

      await waitFor(() => {
        expect(screen.getByRole('textbox', { name: /chat message/i })).toHaveValue(
          'Build a Python API'
        );
      });
      const autoCall = globalThis.fetch.mock.calls.find(([u]) => String(u).includes('/api/transcribe'));
      expect(autoCall[1].body.get('language')).toBeNull();

      // Switch Speech-to-Text language to Bengali in Settings and record again
      const header = await screen.findByRole('banner');
      fireEvent.click(within(header).getByRole('button', { name: /^settings$/i }));
      const settingsDialog = await screen.findByRole('dialog', { name: /^settings$/i });
      fireEvent.click(within(settingsDialog).getByRole('tab', { name: /models & voice/i }));

      const sttSelect = within(settingsDialog).getByLabelText(/voice input language/i);
      expect(sttSelect).toHaveValue('auto');
      fireEvent.change(sttSelect, { target: { value: 'bn' } });
      fireEvent.click(within(settingsDialog).getByRole('button', { name: /close settings/i }));

      const micBnBtn = await screen.findByRole('button', { name: /start voice input/i });
      expect(micBnBtn).toHaveAttribute('title', 'Voice input (Bengali (বাংলা))');
      fireEvent.click(micBnBtn);
      fireEvent.click(await screen.findByRole('button', { name: /stop voice recording/i }));

      await waitFor(() => {
        const transcribeCalls = globalThis.fetch.mock.calls.filter(([u]) =>
          String(u).includes('/api/transcribe')
        );
        expect(transcribeCalls).toHaveLength(2);
        expect(transcribeCalls[1][1].body.get('language')).toBe('bn');
      });
      expect(stopTrack).toHaveBeenCalled();
    } finally {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: originalMediaDevices,
      });
      globalThis.MediaRecorder = originalMediaRecorder;
    }
  });

  it('switches to Image Studio and configures fonts, models, TTS, and themes in Settings', async () => {
    render(<App />);

    // Open Settings and customize font + TTS + models (without any visible Puter branding)
    const header = await screen.findByRole('banner');
    fireEvent.click(within(header).getByRole('button', { name: /^settings$/i }));
    const settingsDialog = await screen.findByRole('dialog', { name: /^settings$/i });
    const modal = within(settingsDialog);

    expect(modal.queryByRole('tab', { name: /puter/i })).not.toBeInTheDocument();
    expect(settingsDialog.textContent).not.toMatch(/puter/i);

    fireEvent.change(modal.getByLabelText(/font family/i), {
      target: { value: 'hind-siliguri' },
    });
    await waitFor(() => {
      expect(document.documentElement.style.getPropertyValue('--font-ui')).toContain(
        'Hind Siliguri'
      );
    });

    fireEvent.click(modal.getByRole('tab', { name: /models & voice/i }));
    expect(settingsDialog.textContent).not.toMatch(/puter/i);

    const ttsSelect = modal.getByLabelText(/text-to-speech voice/i);
    expect(ttsSelect).toHaveValue('sarvam:roopa_bn_conversational');
    fireEvent.change(ttsSelect, {
      target: { value: 'openai:alloy' },
    });
    fireEvent.click(modal.getByRole('button', { name: /test voice/i }));
    await waitFor(() => {
      expect(puterClient.speakText).toHaveBeenCalledWith(
        expect.objectContaining({ voiceId: 'openai:alloy' })
      );
    });

    fireEvent.click(modal.getByRole('button', { name: /close settings/i }));

    // Switch to Image Studio section and generate an image (without Sign in with Puter or footer link)
    const nav = screen.getByRole('navigation', { name: /workspace sections/i });
    fireEvent.click(within(nav).getByRole('button', { name: /^image$/i }));

    expect(await screen.findByRole('heading', { name: /image studio/i })).toBeInTheDocument();
    expect(screen.queryByText(/puter/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /sign in with puter/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /powered by puter/i })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/image prompt/i), {
      target: { value: 'A futuristic mountain skyline' },
    });
    fireEvent.click(screen.getByRole('button', { name: /generate image/i }));

    expect(await screen.findByAltText('A futuristic mountain skyline')).toBeInTheDocument();
    expect(puterClient.generateImageWithPuter).toHaveBeenCalledWith({
      prompt: 'A futuristic mountain skyline',
      model: 'gpt-image-2.6-flare',
      ratioId: '1:1',
    });
  });

  it('animates EmptyState prompts by erasing from the right and typing the next prompt', () => {
    vi.useFakeTimers();
    try {
      render(<EmptyState themeId="bento-noir" />);
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading).toHaveTextContent('Welcome to Kairo AI.');

      // Finish initial pause -> starts deleting
      act(() => {
        vi.advanceTimersByTime(1800);
      });

      // Delete 4 characters from the right: "Welcome to Kairo AI." (20 chars) -> "Welcome to Kairo"
      for (let i = 0; i < 4; i += 1) {
        act(() => {
          vi.advanceTimersByTime(32);
        });
      }
      expect(heading.textContent).toBe('Welcome to Kairo');

      // Delete remaining 16 characters until completely erased
      for (let i = 0; i < 16; i += 1) {
        act(() => {
          vi.advanceTimersByTime(32);
        });
      }
      expect(heading.textContent).toBe('');

      // Pause briefly on empty cursor then start typing "What are you building today?"
      act(() => {
        vi.advanceTimersByTime(260);
      });

      for (let i = 0; i < 8; i += 1) {
        act(() => {
          vi.advanceTimersByTime(48);
        });
      }
      expect(heading.textContent).toBe('What are');

      for (let i = 8; i < 'What are you building today?'.length; i += 1) {
        act(() => {
          vi.advanceTimersByTime(48);
        });
      }
      expect(heading).toHaveTextContent('What are you building today?');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not auto-start Website Tour on load and runs guided steps only when clicked', async () => {
    render(<App />);

    const header = await screen.findByRole('banner');
    expect(screen.queryByRole('dialog', { name: /welcome to kairo/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/website tour ·/i)).not.toBeInTheDocument();

    const tourBtn = within(header).getByRole('button', { name: /^website tour$/i });
    fireEvent.click(tourBtn);

    const tourDialog = await screen.findByRole('dialog', { name: /welcome to kairo/i });
    expect(within(tourDialog).getByText('Website Tour · 1 / 7')).toBeInTheDocument();

    fireEvent.click(within(tourDialog).getByRole('button', { name: /^next$/i }));
    expect(within(tourDialog).getByText('Website Tour · 2 / 7')).toBeInTheDocument();
    expect(within(tourDialog).getByText('Chat & Image Studio')).toBeInTheDocument();

    fireEvent.click(within(tourDialog).getByRole('button', { name: /^back$/i }));
    expect(within(tourDialog).getByText('Website Tour · 1 / 7')).toBeInTheDocument();

    // Advance to final step and finish cleanly
    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(within(tourDialog).getByRole('button', { name: /^next$/i }));
    }
    expect(within(tourDialog).getByText('Website Tour · 7 / 7')).toBeInTheDocument();
    fireEvent.click(within(tourDialog).getByRole('button', { name: /^finish$/i }));
    expect(screen.queryByText(/website tour ·/i)).not.toBeInTheDocument();

    // Re-opening from sidebar starts cleanly from step 1
    const aside = screen.getByRole('complementary', { name: /conversation history/i });
    fireEvent.click(within(aside).getByRole('button', { name: /^website tour$/i }));
    const reopened = await screen.findByRole('dialog', { name: /welcome to kairo/i });
    expect(within(reopened).getByText('Website Tour · 1 / 7')).toBeInTheDocument();
    fireEvent.click(within(reopened).getByRole('button', { name: /^skip$/i }));
    expect(screen.queryByText(/website tour ·/i)).not.toBeInTheDocument();
  });

  it('saves long image prompt to sidebar history with Image indicator and restores full prompt & image when clicked', async () => {
    const longPrompt =
      'A cinematic wide shot of a futuristic floating glass library above emerald Bengal rivers during golden sunset with intricate warm lantern lighting';
    const savedImageRecord = {
      thread_id: 'img-thread-1',
      kind: 'image',
      title: 'A cinematic wide shot of a futuristic floating…',
      preview_image: 'data:image/jpeg;base64,thumb123',
      created_at: '2026-11-28T15:00:00Z',
      updated_at: '2026-11-28T15:00:00Z',
      message_count: 1,
      messages: [],
      images: [
        {
          id: 'img-1',
          prompt: longPrompt,
          src: 'https://example.com/long-prompt-result.png',
          thumbnail: 'data:image/jpeg;base64,thumb123',
          model: 'gpt-image-2.6-flare',
          model_label: 'GPT Image 2.6 Flare (Flagship · OpenAI)',
          ratio: '1:1',
          created_at: '2026-11-28T15:00:00Z',
        },
      ],
    };

    puterClient.generateImageWithPuter.mockResolvedValueOnce({
      src: 'https://example.com/long-prompt-result.png',
      thumbnail: 'data:image/jpeg;base64,thumb123',
      prompt: longPrompt,
      model: 'gpt-image-2.6-flare',
      modelLabel: 'GPT Image 2.6 Flare (Flagship · OpenAI)',
      ratio: '1:1',
      createdAt: '2026-11-28T15:00:00Z',
    });

    let storedThreads = [];
    globalThis.fetch = vi.fn((url, opts = {}) => {
      const target = String(url);
      const method = String(opts?.method || 'GET').toUpperCase();
      if (target.includes('/api/images/history/') && method === 'DELETE') {
        storedThreads = [];
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            thread_id: 'img-thread-1',
            image_id: 'img-1',
            deleted_thread: true,
            thread: null,
          }),
        });
      }
      if (target.includes('/api/images/history')) {
        storedThreads = [
          {
            thread_id: savedImageRecord.thread_id,
            kind: savedImageRecord.kind,
            title: savedImageRecord.title,
            preview_image: savedImageRecord.preview_image,
            created_at: savedImageRecord.created_at,
            updated_at: savedImageRecord.updated_at,
            message_count: 1,
          },
        ];
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => savedImageRecord,
        });
      }
      if (target.includes('/api/threads/img-thread-1')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => savedImageRecord,
        });
      }
      if (target.includes('/api/threads')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => storedThreads,
        });
      }
      if (target.includes('/api/health')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ status: 'ok', database: 'connected', configured_providers: ['groq'] }),
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => [] });
    });

    render(<App />);

    const nav = await screen.findByRole('navigation', { name: /workspace sections/i });
    fireEvent.click(within(nav).getByRole('button', { name: /^image$/i }));

    fireEvent.change(screen.getByLabelText(/image prompt/i), {
      target: { value: longPrompt },
    });
    fireEvent.click(screen.getByRole('button', { name: /generate image/i }));

    // Full prompt + image rendered in gallery and truncated title + Image badge rendered in sidebar
    expect(await screen.findByAltText(longPrompt)).toBeInTheDocument();
    const sidebar = screen.getByRole('complementary', { name: /conversation history/i });
    const historyTitle = await within(sidebar).findByText(
      'A cinematic wide shot of a futuristic floating…'
    );
    expect(historyTitle).toBeInTheDocument();
    expect(within(historyTitle.closest('button')).getByText('Image')).toBeInTheDocument();

    // Start a clean New image session, then switch to Chat, then reopen saved Image history item
    fireEvent.click(within(sidebar).getByRole('button', { name: /new image/i }));
    expect(screen.getByText('No images generated yet')).toBeInTheDocument();

    fireEvent.click(within(nav).getByRole('button', { name: /^chat$/i }));
    expect(await screen.findByText('Welcome to Kairo AI.')).toBeInTheDocument();

    fireEvent.click(within(sidebar).getByText('A cinematic wide shot of a futuristic floating…'));
    expect(await screen.findByRole('heading', { name: /image studio/i })).toBeInTheDocument();
    expect(await screen.findByAltText(longPrompt)).toBeInTheDocument();
    expect(screen.getByText(longPrompt)).toBeInTheDocument();

    // Delete individual image directly from the 4th card button
    fireEvent.click(screen.getByRole('button', { name: /delete image 1/i }));
    await waitFor(() => {
      expect(screen.queryByAltText(longPrompt)).not.toBeInTheDocument();
      expect(screen.getByText('No images generated yet')).toBeInTheDocument();
    });
    expect(within(sidebar).queryByText('A cinematic wide shot of a futuristic floating…')).not.toBeInTheDocument();
  });
});
