import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Share2,
  Square,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { MarkdownContent } from './MarkdownContent';
import { speakText } from '../api/puterClient';

function AssistantActions({
  messageId,
  content,
  isLatest,
  isStreaming,
  onRegenerate,
  onShare,
  speakingMsgId,
  loadingTtsId,
  onToggleSpeak,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (isStreaming || !content) return null;

  const isSpeaking = speakingMsgId === messageId;
  const isLoadingAudio = loadingTtsId === messageId;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy assistant response"
        className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors"
        style={{ color: 'var(--text-secondary)' }}
      >
        {copied ? (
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

      <button
        type="button"
        onClick={() => onToggleSpeak(messageId, content)}
        disabled={isLoadingAudio}
        aria-label={isSpeaking ? 'Stop reading aloud' : 'Read response aloud'}
        className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors disabled:opacity-60"
        style={{ color: isSpeaking ? 'var(--accent)' : 'var(--text-secondary)' }}
      >
        {isLoadingAudio ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>Loading...</span>
          </>
        ) : isSpeaking ? (
          <>
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            <span>Stop</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Listen</span>
          </>
        )}
      </button>

      {onShare && (
        <button
          type="button"
          onClick={onShare}
          aria-label="Share response"
          className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Share</span>
        </button>
      )}

      {isLatest && (
        <button
          type="button"
          onClick={onRegenerate}
          aria-label="Regenerate response"
          className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors"
          style={{ color: 'var(--text-secondary)' }}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Regenerate</span>
        </button>
      )}
    </div>
  );
}

export function MessageList({
  messages,
  isStreaming,
  streamError,
  onDismissError,
  onRegenerate,
  onShareMessage,
  ttsVoiceId,
  ttsRate,
  onReportError,
}) {
  const bottomRef = useRef(null);
  const speechCtrlRef = useRef(null);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [loadingTtsId, setLoadingTtsId] = useState(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    return () => {
      speechCtrlRef.current?.stop?.();
      speechCtrlRef.current = null;
    };
  }, []);

  const handleToggleSpeak = async (msgId, text) => {
    if (speakingMsgId === msgId) {
      speechCtrlRef.current?.stop?.();
      speechCtrlRef.current = null;
      setSpeakingMsgId(null);
      return;
    }

    speechCtrlRef.current?.stop?.();
    speechCtrlRef.current = null;
    setSpeakingMsgId(null);
    setLoadingTtsId(msgId);

    try {
      const ctrl = await speakText({ text, voiceId: ttsVoiceId, rate: ttsRate });
      speechCtrlRef.current = ctrl;
      setLoadingTtsId(null);
      setSpeakingMsgId(msgId);
      await ctrl.donePromise;
      setSpeakingMsgId((curr) => (curr === msgId ? null : curr));
    } catch (err) {
      setLoadingTtsId(null);
      setSpeakingMsgId(null);
      onReportError?.(err?.message || 'Unable to play speech for this message.');
    } finally {
      if (speechCtrlRef.current && speakingMsgId === msgId) {
        speechCtrlRef.current = null;
      }
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-3 py-6 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        {messages.map((msg, index) => {
          const isUser = msg.role === 'user';
          const isLatestAssistant = !isUser && index === messages.length - 1;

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

          const awaitingFirstToken = msg.isStreaming && !msg.content;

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
                <div className="mb-1 flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                    AI Assistant
                  </span>
                  {msg.model && <span className="font-mono text-[11px]">{msg.model}</span>}
                </div>

                {awaitingFirstToken ? (
                  <div className="flex items-center gap-1.5 py-2" role="status" aria-label="Generating response">
                    <span
                      className="typing-dot h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span
                      className="typing-dot h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                    <span
                      className="typing-dot h-2 w-2 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                    />
                  </div>
                ) : (
                  <MarkdownContent content={msg.content} />
                )}

                <AssistantActions
                  messageId={msg.id}
                  content={msg.content}
                  isLatest={isLatestAssistant}
                  isStreaming={Boolean(msg.isStreaming)}
                  onRegenerate={onRegenerate}
                  onShare={onShareMessage ? () => onShareMessage(index, msg) : undefined}
                  speakingMsgId={speakingMsgId}
                  loadingTtsId={loadingTtsId}
                  onToggleSpeak={handleToggleSpeak}
                />
              </div>
            </div>
          );
        })}

        {streamError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--danger)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-start gap-2">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                style={{ color: 'var(--danger)' }}
                aria-hidden="true"
              />
              <span>{streamError}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss error"
              className="cursor-pointer rounded p-0.5"
              style={{ color: 'var(--text-secondary)' }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
