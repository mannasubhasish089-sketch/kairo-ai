import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageSquare,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { createShareLink, deleteShareLink } from '../api/client';

const SAVED_SHARES_KEY = 'kairo-shared-links';
const MAX_SAVED_SHARES = 30;

function readSavedShares() {
  try {
    const raw = localStorage.getItem(SAVED_SHARES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSavedShares(items) {
  try {
    localStorage.setItem(SAVED_SHARES_KEY, JSON.stringify(items.slice(0, MAX_SAVED_SHARES)));
  } catch {
    // ignore storage failures
  }
}

function buildShareUrl(shareId) {
  if (typeof window === 'undefined') return `/share/${shareId}`;
  return `${window.location.origin}/share/${shareId}`;
}

function sliceSingleChatTurn(messages, targetIndex, targetId) {
  if (!Array.isArray(messages) || messages.length === 0) return [];
  let idx = targetId ? messages.findIndex((m) => m.id === targetId) : -1;
  if (idx < 0 && typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex < messages.length) {
    idx = targetIndex;
  }
  if (idx < 0) idx = messages.length - 1;
  const target = messages[idx];
  for (let i = idx - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === 'user') {
      return [messages[i], target];
    }
  }
  return [target];
}

function sanitizeMessages(list) {
  return (list || [])
    .filter((m) => m && !m.isStreaming && String(m.content || '').trim())
    .map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      provider: m.provider || null,
      model: m.model || null,
      created_at: m.created_at || null,
    }));
}

function sanitizeImages(list) {
  return (list || [])
    .filter((img) => img && img.src && img.prompt)
    .map((img) => ({
      id: img.id,
      prompt: img.prompt,
      src: img.src,
      thumbnail: img.thumbnail || null,
      model: img.model,
      model_label: img.modelLabel || img.model_label || img.model,
      ratio: img.ratio || '1:1',
      created_at: img.created_at || img.createdAt || null,
    }));
}

export function ShareModal({ target, onClose }) {
  const [scope, setScope] = useState('single');
  const [status, setStatus] = useState('idle'); // idle | creating | created | error
  const [createdShare, setCreatedShare] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [savedShares, setSavedShares] = useState(() => readSavedShares());
  const [manageOpen, setManageOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [copiedSavedId, setCopiedSavedId] = useState(null);

  useEffect(() => {
    if (!target) return;
    setScope('single');
    setStatus('idle');
    setCreatedShare(null);
    setErrorMsg('');
    setCopiedUrl(false);
    setManageOpen(false);
    setSavedShares(readSavedShares());

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [target, onClose]);

  if (!target) return null;

  const isImage = target.kind === 'image';
  const allMessages = !isImage ? sanitizeMessages(target.messages) : [];
  const allImages = isImage ? sanitizeImages(target.images) : [];
  const selectedImages = isImage
    ? [
        allImages[target.selectedIndex] ||
          allImages.find((img) => img.id === target.targetId) ||
          allImages[0],
      ].filter(Boolean)
    : [];
  const singleTurnMessages = !isImage
    ? sliceSingleChatTurn(allMessages, target.selectedIndex, target.targetId)
    : [];

  const canShareFull = isImage ? allImages.length > 1 : allMessages.length > 2;
  const activeScope = canShareFull ? scope : 'single';
  const previewCount = isImage
    ? activeScope === 'full'
      ? allImages.length
      : selectedImages.length
    : activeScope === 'full'
      ? allMessages.length
      : singleTurnMessages.length;

  const previewText = isImage
    ? (selectedImages[0]?.prompt || 'Generated image')
    : (
        singleTurnMessages.find((m) => m.role === 'user')?.content ||
        singleTurnMessages[0]?.content ||
        'Shared AI response'
      );

  const shareUrl = createdShare ? buildShareUrl(createdShare.share_id) : '';

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  };

  const handleCreateShare = async () => {
    setStatus('creating');
    setErrorMsg('');

    const hasPersistedTarget =
      Boolean(target.threadId) &&
      Boolean(target.targetId) &&
      !String(target.targetId).startsWith('stream-') &&
      !String(target.targetId).startsWith('img-ui-') &&
      !String(target.targetId).startsWith('user-');

    const payload = {
      kind: target.kind,
      scope: activeScope,
    };

    if (hasPersistedTarget) {
      payload.thread_id = target.threadId;
      payload.target_id = target.targetId;
    } else if (isImage) {
      payload.images = activeScope === 'full' ? allImages : selectedImages;
    } else {
      payload.messages = activeScope === 'full' ? allMessages : singleTurnMessages;
    }

    try {
      const created = await createShareLink(payload);
      setCreatedShare(created);
      setStatus('created');
      const nextUrl = buildShareUrl(created.share_id);
      const copied = await copyText(nextUrl);
      setCopiedUrl(copied);

      const entry = {
        share_id: created.share_id,
        delete_token: created.delete_token,
        kind: created.kind,
        scope: created.scope,
        title: created.title,
        created_at: created.created_at,
      };
      const updated = [entry, ...readSavedShares().filter((s) => s.share_id !== entry.share_id)];
      writeSavedShares(updated);
      setSavedShares(updated);
    } catch (err) {
      setStatus('error');
      setErrorMsg(err?.message || 'Could not create public share link.');
    }
  };

  const handleDeleteShare = async (shareId, deleteToken) => {
    if (!shareId || !deleteToken || deletingId === shareId) return;
    setDeletingId(shareId);
    setErrorMsg('');
    try {
      await deleteShareLink(shareId, deleteToken);
      const updated = readSavedShares().filter((s) => s.share_id !== shareId);
      writeSavedShares(updated);
      setSavedShares(updated);
      if (createdShare?.share_id === shareId) {
        setCreatedShare(null);
        setStatus('idle');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Could not delete shared link.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function' || !shareUrl) return;
    try {
      await navigator.share({
        title: createdShare?.title || 'Shared from KAIRO AI',
        url: shareUrl,
      });
    } catch {
      // ignore user-cancelled native share dialog
    }
  };

  const cardBtnStyle = {
    backgroundColor: 'var(--bg-canvas)',
    borderWidth: 'var(--border-width)',
    borderStyle: 'solid',
    borderColor: 'var(--border-strong)',
    color: 'var(--text-primary)',
    borderRadius: 'var(--radius-control)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto p-5 sm:p-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderWidth: 'var(--border-width)',
          borderStyle: 'solid',
          borderColor: 'var(--border-strong)',
          borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--shadow-card)',
          color: 'var(--text-primary)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center"
              style={{
                ...cardBtnStyle,
                color: 'var(--accent)',
              }}
              aria-hidden="true"
            >
              <Share2 className="h-4 w-4" />
            </span>
            <div>
              <h2 id="share-modal-title" className="text-base font-semibold">
                {isImage ? 'Share Generated Image' : 'Share AI Response'}
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Create a read-only public snapshot link anyone can open.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share modal"
            className="cursor-pointer p-1.5"
            style={{ color: 'var(--text-secondary)', borderRadius: 'var(--radius-control)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {!createdShare ? (
            <>
              <div className="space-y-2">
                <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Choose what to include
                </p>
                <div className={`grid gap-2 ${canShareFull ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                  <button
                    type="button"
                    onClick={() => setScope('single')}
                    aria-pressed={activeScope === 'single'}
                    className="flex cursor-pointer flex-col items-start gap-1 p-3 text-left transition-colors"
                    style={{
                      backgroundColor:
                        activeScope === 'single' ? 'var(--bg-surface-hover)' : 'var(--bg-canvas)',
                      borderWidth: 'var(--border-width)',
                      borderStyle: 'solid',
                      borderColor:
                        activeScope === 'single' ? 'var(--accent)' : 'var(--border-subtle)',
                      borderRadius: 'var(--radius-card)',
                    }}
                  >
                    <span className="text-xs font-semibold">
                      {isImage ? 'This image & prompt' : 'This prompt & response'}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {isImage
                        ? 'Shares only this selected image.'
                        : 'Shares only this answer and its prompt.'}
                    </span>
                  </button>

                  {canShareFull && (
                    <button
                      type="button"
                      onClick={() => setScope('full')}
                      aria-pressed={activeScope === 'full'}
                      className="flex cursor-pointer flex-col items-start gap-1 p-3 text-left transition-colors"
                      style={{
                        backgroundColor:
                          activeScope === 'full' ? 'var(--bg-surface-hover)' : 'var(--bg-canvas)',
                        borderWidth: 'var(--border-width)',
                        borderStyle: 'solid',
                        borderColor:
                          activeScope === 'full' ? 'var(--accent)' : 'var(--border-subtle)',
                        borderRadius: 'var(--radius-card)',
                      }}
                    >
                      <span className="text-xs font-semibold">
                        {isImage ? 'Entire image gallery' : 'Entire chat'}
                      </span>
                      <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {isImage
                          ? `Shares all ${allImages.length} images in this session.`
                          : `Shares all ${allMessages.length} messages in this thread.`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div
                className="flex items-start gap-3 p-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderWidth: 'var(--border-width)',
                  borderStyle: 'solid',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-card)',
                }}
              >
                {isImage && (selectedImages[0]?.thumbnail || selectedImages[0]?.src) ? (
                  <img
                    src={selectedImages[0].thumbnail || selectedImages[0].src}
                    alt={selectedImages[0].prompt}
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--accent)' }}
                    aria-hidden="true"
                  >
                    {isImage ? (
                      <ImageIcon className="h-4 w-4" />
                    ) : (
                      <MessageSquare className="h-4 w-4" />
                    )}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{previewText}</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    Static snapshot · {previewCount}{' '}
                    {isImage
                      ? previewCount === 1
                        ? 'image'
                        : 'images'
                      : previewCount === 1
                        ? 'message'
                        : 'messages'}{' '}
                    · Later edits stay private
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--danger)', color: 'var(--text-primary)' }}
                >
                  <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--danger)' }} aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="cursor-pointer px-4 py-2 text-xs font-medium"
                  style={cardBtnStyle}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateShare}
                  disabled={status === 'creating'}
                  className="flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-opacity disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {status === 'creating' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Creating link...</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Create Public Link</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div
                className="flex items-center gap-2 p-2.5"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderWidth: 'var(--border-width)',
                  borderStyle: 'solid',
                  borderColor: 'var(--accent)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <input
                  type="text"
                  readOnly
                  aria-label="Public share URL"
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  className="no-focus-ring min-w-0 flex-1 bg-transparent px-2 text-xs outline-none"
                  style={{ color: 'var(--text-primary)' }}
                />
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(shareUrl);
                    setCopiedUrl(ok);
                    if (ok) setTimeout(() => setCopiedUrl(false), 1800);
                  }}
                  className="flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {copiedUrl ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                  style={{ borderColor: 'var(--danger)', color: 'var(--text-primary)' }}
                >
                  <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--danger)' }} aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                    style={cardBtnStyle}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open Preview</span>
                  </a>

                  {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                      style={cardBtnStyle}
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Share via App</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteShare(createdShare.share_id, createdShare.delete_token)}
                  disabled={deletingId === createdShare.share_id}
                  className="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                  style={{
                    ...cardBtnStyle,
                    color: 'var(--danger)',
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete Link</span>
                </button>
              </div>
            </div>
          )}

          {savedShares.length > 0 && (
            <div className="border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setManageOpen((o) => !o)}
                className="flex w-full cursor-pointer items-center justify-between text-xs font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span>Manage your shared links ({savedShares.length})</span>
                {manageOpen ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {manageOpen && (
                <ul className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {savedShares.map((item) => {
                    const itemUrl = buildShareUrl(item.share_id);
                    return (
                      <li
                        key={item.share_id}
                        className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{item.title}</p>
                          <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                            {item.kind === 'image' ? 'Image' : 'Chat'} ·{' '}
                            {item.scope === 'full' ? 'Full' : 'Single'}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await copyText(itemUrl);
                              if (ok) {
                                setCopiedSavedId(item.share_id);
                                setTimeout(() => setCopiedSavedId(null), 1500);
                              }
                            }}
                            aria-label={`Copy link for ${item.title}`}
                            title="Copy link"
                            className="cursor-pointer p-1.5"
                            style={{ color: copiedSavedId === item.share_id ? 'var(--accent)' : 'var(--text-secondary)' }}
                          >
                            {copiedSavedId === item.share_id ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>

                          <a
                            href={itemUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open link for ${item.title}`}
                            title="Open link"
                            className="p-1.5"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>

                          <button
                            type="button"
                            onClick={() => handleDeleteShare(item.share_id, item.delete_token)}
                            disabled={deletingId === item.share_id}
                            aria-label={`Delete link for ${item.title}`}
                            title="Delete link"
                            className="cursor-pointer p-1.5 disabled:opacity-50"
                            style={{ color: 'var(--danger)' }}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
