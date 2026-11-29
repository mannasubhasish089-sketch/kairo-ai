import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  MessageSquare,
  Share2,
  User,
} from 'lucide-react';
import { fetchSharedSnapshot } from '../api/client';
import { DEFAULT_THEME_ID, getThemeById, THEMES } from '../themes';
import { KairoLogo } from './KairoLogo';
import { MarkdownContent } from './MarkdownContent';
import { ThemePicker } from './ThemePicker';

function getInitialThemeId() {
  try {
    const saved = localStorage.getItem('kairo-theme-id');
    if (saved && THEMES.some((t) => t.id === saved)) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_THEME_ID;
}

function inferDownloadExt(src) {
  if (typeof src !== 'string') return 'png';
  if (src.startsWith('data:image/webp')) return 'webp';
  if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) return 'jpg';
  return 'png';
}

function formatSharedDate(isoString) {
  if (!isoString) return '';
  try {
    return new Date(isoString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

export function SharedView({ shareId, onOpenApp }) {
  const [themeId, setThemeId] = useState(getInitialThemeId);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [snapshot, setSnapshot] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    const activeTheme = getThemeById(themeId);
    const root = document.documentElement;
    root.dataset.theme = activeTheme.id;
    root.dataset.themeMode = activeTheme.mode;
    root.style.colorScheme = activeTheme.mode;
    for (const [cssVar, value] of Object.entries(activeTheme.vars)) {
      root.style.setProperty(cssVar, value);
    }
  }, [themeId]);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setErrorMsg('');

    fetchSharedSnapshot(shareId)
      .then((data) => {
        if (!active) return;
        setSnapshot(data);
        setStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err?.message || 'Shared link not found or has been deleted.');
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [shareId]);

  const handleCopyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  return (
    <div className="flex min-h-full w-full flex-col">
      <header
        className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b px-3 sm:px-6"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'transparent',
          backdropFilter: 'blur(var(--surface-blur))',
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <KairoLogo themeId={themeId} size="sm" decorative />
          <span className="text-xs font-bold tracking-wider sm:text-sm">KAIRO</span>
          {snapshot && (
            <span
              className="hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium sm:inline-flex"
              style={{
                borderColor: 'var(--border-strong)',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              {snapshot.kind === 'image' ? (
                <ImageIcon className="h-3 w-3" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              ) : (
                <MessageSquare className="h-3 w-3" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              )}
              <span>{snapshot.kind === 'image' ? 'Shared Image' : 'Shared Chat'}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <ThemePicker themeId={themeId} onSelectTheme={setThemeId} />
          <button
            type="button"
            onClick={onOpenApp}
            className="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <span>Open KAIRO AI</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-4 py-6 sm:px-6">
        {status === 'loading' && (
          <div className="space-y-4 py-8" role="status" aria-busy="true" aria-label="Loading shared snapshot">
            <div
              className="h-16 w-full animate-pulse rounded-2xl"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            />
            <div
              className="h-48 w-full animate-pulse rounded-2xl"
              style={{ backgroundColor: 'var(--bg-surface)' }}
            />
          </div>
        )}

        {status === 'error' && (
          <div
            role="alert"
            className="mx-auto my-12 flex max-w-md flex-col items-center p-6 text-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderWidth: 'var(--border-width)',
              borderStyle: 'solid',
              borderColor: 'var(--border-strong)',
              borderRadius: 'var(--radius-card)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <AlertCircle className="h-8 w-8" style={{ color: 'var(--danger)' }} aria-hidden="true" />
            <h1 className="mt-3 text-base font-semibold">Shared link unavailable</h1>
            <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
              {errorMsg}
            </p>
            <button
              type="button"
              onClick={onOpenApp}
              className="mt-4 flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <span>Go to KAIRO AI</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {status === 'ready' && snapshot && (
          <div className="space-y-6">
            <section
              className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-card)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <div className="min-w-0 flex-1">
                <h1 className="break-words text-lg font-semibold sm:text-xl">{snapshot.title}</h1>
                <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                  Read-only snapshot · {snapshot.kind === 'image' ? 'Image Studio' : 'AI Chat'} ·{' '}
                  {snapshot.scope === 'full' ? 'Full session' : 'Selected output'}
                  {snapshot.created_at ? ` · ${formatSharedDate(snapshot.created_at)}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  handleCopyText('page-url', typeof window !== 'undefined' ? window.location.href : '')
                }
                className="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderWidth: 'var(--border-width)',
                  borderStyle: 'solid',
                  borderColor: 'var(--border-strong)',
                  borderRadius: 'var(--radius-control)',
                  color: copiedId === 'page-url' ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {copiedId === 'page-url' ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Share Link</span>
                  </>
                )}
              </button>
            </section>

            {snapshot.kind === 'chat' ? (
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
                {snapshot.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  if (isUser) {
                    return (
                      <div key={msg.id} className="flex justify-end gap-2.5">
                        <div
                          className="max-w-[85%] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap sm:max-w-[75%]"
                          style={{
                            backgroundColor: 'var(--bg-user-bubble)',
                            color: 'var(--text-primary)',
                            borderWidth: 'var(--border-width)',
                            borderStyle: 'solid',
                            borderColor: 'var(--border-subtle)',
                            borderRadius: 'var(--radius-card)',
                            boxShadow: 'var(--shadow-card)',
                          }}
                        >
                          {msg.content}
                        </div>
                        <div
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-strong)',
                            color: 'var(--text-secondary)',
                          }}
                          aria-hidden="true"
                        >
                          <User className="h-3.5 w-3.5" />
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={msg.id} className="flex items-start gap-3">
                      <div
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--accent)',
                        }}
                        aria-hidden="true"
                      >
                        <Bot className="h-4 w-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div
                          className="mb-1 flex items-center gap-2 text-xs"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                            AI Assistant
                          </span>
                          {msg.model && <span className="font-mono text-[11px]">{msg.model}</span>}
                        </div>

                        <MarkdownContent content={msg.content} />

                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyText(`msg-${msg.id}`, msg.content)}
                            className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {copiedId === `msg-${msg.id}` ? (
                              <>
                                <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  snapshot.images.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                }`}
              >
                {snapshot.images.map((item, idx) => {
                  const ext = inferDownloadExt(item.src);
                  return (
                    <figure
                      key={item.id || idx}
                      className="flex flex-col overflow-hidden"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderWidth: 'var(--border-width)',
                        borderStyle: 'solid',
                        borderColor: 'var(--border-subtle)',
                        borderRadius: 'var(--radius-card)',
                        boxShadow: 'var(--shadow-card)',
                      }}
                    >
                      <img
                        src={item.src}
                        alt={item.prompt}
                        className={`w-full bg-black/20 object-contain ${
                          snapshot.images.length === 1 ? 'max-h-[540px]' : 'h-72 object-cover'
                        }`}
                      />
                      <figcaption className="flex flex-1 flex-col justify-between gap-3 p-4">
                        <p className="whitespace-pre-wrap break-words text-xs font-medium leading-relaxed sm:text-sm">
                          {item.prompt}
                        </p>

                        <div
                          className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {item.model_label || item.model} · {item.ratio}
                          </p>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyText(`img-${item.id || idx}`, item.prompt)}
                              className="flex cursor-pointer items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderWidth: 'var(--border-width)',
                                borderStyle: 'solid',
                                borderColor: 'var(--border-strong)',
                                borderRadius: 'var(--radius-control)',
                                color:
                                  copiedId === `img-${item.id || idx}`
                                    ? 'var(--accent)'
                                    : 'var(--text-primary)',
                              }}
                            >
                              {copiedId === `img-${item.id || idx}` ? (
                                <>
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Copy Prompt</span>
                                </>
                              )}
                            </button>

                            <a
                              href={item.src}
                              download={`kairo-shared-image-${idx + 1}.${ext}`}
                              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderWidth: 'var(--border-width)',
                                borderStyle: 'solid',
                                borderColor: 'var(--border-strong)',
                                borderRadius: 'var(--radius-control)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Download</span>
                            </a>
                          </div>
                        </div>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            )}

            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={onOpenApp}
                className="flex cursor-pointer items-center gap-2 px-5 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <span>
                  {snapshot.kind === 'image'
                    ? 'Create your own images in KAIRO AI'
                    : 'Start your own chat in KAIRO AI'}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
