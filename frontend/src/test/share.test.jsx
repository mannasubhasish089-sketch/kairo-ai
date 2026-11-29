import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as puterClient from '../api/puterClient';
import App from '../App';

vi.mock('../api/puterClient', async () => {
  const actual = await vi.importActual('../api/puterClient');
  return {
    ...actual,
    getPuterAuthStatus: vi.fn().mockResolvedValue({ signedIn: false, username: null }),
    generateImageWithPuter: vi.fn().mockResolvedValue({
      src: 'https://example.com/shared-pic.png',
      thumbnail: 'data:image/jpeg;base64,thumb',
      prompt: 'Neon Bengal tram in rain',
      model: 'gpt-image-2.6-flare',
      modelLabel: 'GPT Image 2.6 Flare',
      ratio: '1:1',
      createdAt: '2026-11-29T10:00:00.000Z',
    }),
    speakText: vi.fn().mockResolvedValue({
      stop: vi.fn(),
      donePromise: Promise.resolve(),
    }),
  };
});

describe('Chat and Image Sharing', () => {
  const originalFetch = globalThis.fetch;
  const originalClipboard = navigator.clipboard;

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
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: originalClipboard,
    });
    window.history.replaceState({}, '', '/');
  });

  it('creates single or full share link from a chat response and deletes it via modal', async () => {
    const threadDetail = {
      thread_id: 'chat-t1',
      kind: 'chat',
      title: 'First question',
      created_at: '2026-11-29T10:00:00Z',
      updated_at: '2026-11-29T10:01:00Z',
      message_count: 4,
      images: [],
      messages: [
        { id: 'u1', role: 'user', content: 'First question', created_at: '2026-11-29T10:00:00Z' },
        { id: 'a1', role: 'assistant', content: 'First answer', model: 'qwen', created_at: '2026-11-29T10:00:05Z' },
        { id: 'u2', role: 'user', content: 'Second question', created_at: '2026-11-29T10:00:30Z' },
        { id: 'a2', role: 'assistant', content: 'Second answer', model: 'qwen', created_at: '2026-11-29T10:01:00Z' },
      ],
    };

    globalThis.fetch = vi.fn((url, opts = {}) => {
      const target = String(url);
      const method = String(opts?.method || 'GET').toUpperCase();
      if (target.includes('/api/health')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ status: 'ok', database: 'connected', configured_providers: ['groq'] }),
        });
      }
      if (target.includes('/api/models')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [{ provider: 'groq', model: 'qwen', label: 'Qwen', description: 'Fast', is_default: true }],
        });
      }
      if (target.includes('/api/threads/chat-t1')) {
        return Promise.resolve({ ok: true, status: 200, json: async () => threadDetail });
      }
      if (target.includes('/api/threads')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => [
            {
              thread_id: 'chat-t1',
              kind: 'chat',
              title: 'First question',
              created_at: '2026-11-29T10:00:00Z',
              updated_at: '2026-11-29T10:01:00Z',
              message_count: 4,
            },
          ],
        });
      }
      if (target.includes('/api/shares/chat-share-xyz') && method === 'DELETE') {
        expect(opts.headers['X-Share-Delete-Token']).toBe('del-tok-123');
        return Promise.resolve({ ok: true, status: 204 });
      }
      if (target.endsWith('/api/shares') && method === 'POST') {
        const body = JSON.parse(opts.body);
        expect(body).toEqual({
          kind: 'chat',
          scope: 'full',
          thread_id: 'chat-t1',
          target_id: 'a2',
        });
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({
            share_id: 'chat-share-xyz',
            delete_token: 'del-tok-123',
            kind: 'chat',
            scope: 'full',
            title: 'First question',
            created_at: '2026-11-29T10:02:00Z',
            messages: threadDetail.messages,
            images: [],
          }),
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({}) });
    });

    render(<App />);

    const sidebar = screen.getByRole('complementary', { name: /conversation history/i });
    fireEvent.click(await within(sidebar).findByText('First question'));

    expect(await screen.findByText('Second answer')).toBeInTheDocument();
    const shareButtons = screen.getAllByRole('button', { name: /^share response$/i });
    expect(shareButtons).toHaveLength(2);
    fireEvent.click(shareButtons[1]);

    const dialog = await screen.findByRole('dialog', { name: /share ai response/i });
    const modal = within(dialog);
    fireEvent.click(modal.getByRole('button', { name: /entire chat/i }));
    fireEvent.click(modal.getByRole('button', { name: /create public link/i }));

    const urlInput = await modal.findByLabelText(/public share url/i);
    expect(urlInput.value).toContain('/share/chat-share-xyz');

    fireEvent.click(modal.getByRole('button', { name: /delete link/i }));
    await waitFor(() => {
      expect(modal.getByRole('button', { name: /create public link/i })).toBeInTheDocument();
    });
  });

  it('shares a generated image from Image Studio', async () => {
    const savedImageRecord = {
      thread_id: 'img-t1',
      kind: 'image',
      title: 'Neon Bengal tram in rain',
      preview_image: 'data:image/jpeg;base64,thumb',
      created_at: '2026-11-29T10:00:00Z',
      updated_at: '2026-11-29T10:00:00Z',
      message_count: 1,
      messages: [],
      images: [
        {
          id: 'img-db-1',
          prompt: 'Neon Bengal tram in rain',
          src: 'https://example.com/shared-pic.png',
          thumbnail: 'data:image/jpeg;base64,thumb',
          model: 'gpt-image-2.6-flare',
          model_label: 'GPT Image 2.6 Flare',
          ratio: '1:1',
          created_at: '2026-11-29T10:00:00Z',
        },
      ],
    };

    globalThis.fetch = vi.fn((url, opts = {}) => {
      const target = String(url);
      const method = String(opts?.method || 'GET').toUpperCase();
      if (target.includes('/api/images/history')) {
        return Promise.resolve({ ok: true, status: 200, json: async () => savedImageRecord });
      }
      if (target.endsWith('/api/shares') && method === 'POST') {
        const body = JSON.parse(opts.body);
        expect(body).toEqual({
          kind: 'image',
          scope: 'single',
          thread_id: 'img-t1',
          target_id: 'img-db-1',
        });
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({
            share_id: 'img-share-999',
            delete_token: 'del-img-999',
            kind: 'image',
            scope: 'single',
            title: 'Neon Bengal tram in rain',
            created_at: '2026-11-29T10:05:00Z',
            messages: [],
            images: savedImageRecord.images,
          }),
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
      target: { value: 'Neon Bengal tram in rain' },
    });
    fireEvent.click(screen.getByRole('button', { name: /generate image/i }));

    expect(await screen.findByAltText('Neon Bengal tram in rain')).toBeInTheDocument();
    const shareImgBtn = screen.getByRole('button', { name: /share image 1/i });
    await waitFor(() => expect(shareImgBtn).not.toBeDisabled());
    fireEvent.click(shareImgBtn);

    const dialog = await screen.findByRole('dialog', { name: /share generated image/i });
    const modal = within(dialog);
    fireEvent.click(modal.getByRole('button', { name: /create public link/i }));

    const urlInput = await modal.findByLabelText(/public share url/i);
    expect(urlInput.value).toContain('/share/img-share-999');
  });

  it('renders read-only SharedView for /share/:id without fetching private threads and navigates home', async () => {
    window.history.replaceState({}, '', '/share/public-snap-1');

    globalThis.fetch = vi.fn((url) => {
      const target = String(url);
      if (target.includes('/api/shares/public-snap-1')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            share_id: 'public-snap-1',
            kind: 'chat',
            scope: 'single',
            title: 'What is FastAPI?',
            created_at: '2026-11-29T12:00:00Z',
            images: [],
            messages: [
              {
                id: 'm1',
                role: 'user',
                content: 'What is FastAPI?',
                created_at: '2026-11-29T12:00:00Z',
              },
              {
                id: 'm2',
                role: 'assistant',
                content: 'FastAPI is a modern Python web framework.',
                model: 'qwen/qwen3.8-27b',
                created_at: '2026-11-29T12:00:05Z',
              },
            ],
          }),
        });
      }
      return Promise.resolve({ ok: true, status: 200, json: async () => [] });
    });

    render(<App />);

    expect(
      await screen.findByText('FastAPI is a modern Python web framework.')
    ).toBeInTheDocument();
    expect(screen.getByText('Shared Chat')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /chat message/i })).not.toBeInTheDocument();

    // Ensure private thread history was never requested by public SharedView
    const calledUrls = globalThis.fetch.mock.calls.map(([u]) => String(u));
    expect(calledUrls.some((u) => u.includes('/api/threads'))).toBe(false);

    // Clicking Open KAIRO AI navigates back to main workspace
    fireEvent.click(screen.getByRole('button', { name: /^open kairo ai$/i }));
    expect(await screen.findByText('Welcome to Kairo AI.')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
  });
});
