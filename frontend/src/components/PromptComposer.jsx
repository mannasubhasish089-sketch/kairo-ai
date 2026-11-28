import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowUp, Loader2, Mic, Square, X } from 'lucide-react';
import { transcribeAudio } from '../api/client';
import { STT_LANGUAGES } from '../themes';

function pickSupportedAudioFormat() {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) {
    return { mimeType: '', ext: 'webm' };
  }
  const candidates = [
    { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
    { mimeType: 'audio/webm', ext: 'webm' },
    { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
    { mimeType: 'audio/mp4', ext: 'm4a' },
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c.mimeType)) || { mimeType: '', ext: 'webm' };
}

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function PromptComposer({ isStreaming, onSend, onStop, sttLanguage = 'auto' }) {
  const [text, setText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [voiceError, setVoiceError] = useState('');

  const textareaRef = useRef(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const sttLanguageRef = useRef(sttLanguage);

  useEffect(() => {
    sttLanguageRef.current = sttLanguage;
  }, [sttLanguage]);

  const activeSttSpec =
    STT_LANGUAGES.find((item) => item.id === sttLanguage) || STT_LANGUAGES[0];

  const resize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const cleanupMedia = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    recorderRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupMedia();
    };
  }, []);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (isStreaming || isRecording || isTranscribing || !text.trim()) return;
    const payload = text;
    setText('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    await onSend(payload);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const startRecording = async () => {
    if (isStreaming || isRecording || isTranscribing) return;
    setVoiceError('');

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setVoiceError('Voice recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      chunksRef.current = [];

      const { mimeType, ext } = pickSupportedAudioFormat();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        cleanupMedia();
        setIsRecording(false);
        setElapsedSec(0);
        setVoiceError('Microphone recording encountered an error. Please try again.');
      };

      recorder.onstop = async () => {
        const recordedType = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: recordedType });
        chunksRef.current = [];
        cleanupMedia();
        setIsRecording(false);
        setElapsedSec(0);

        if (blob.size === 0) {
          setVoiceError('No audio captured. Please try speaking again.');
          return;
        }

        setIsTranscribing(true);
        try {
          const result = await transcribeAudio(
            blob,
            `recording.${ext}`,
            sttLanguageRef.current
          );
          const spoken = (result?.text || '').trim();
          if (!spoken) {
            setVoiceError('No speech detected. Try speaking closer to the mic.');
            return;
          }
          setText((prev) => (prev.trim() ? `${prev.trimEnd()} ${spoken}` : spoken));
          setTimeout(() => {
            resize();
            textareaRef.current?.focus();
          }, 0);
        } catch (err) {
          setVoiceError(err?.message || 'Speech-to-text failed. Please try again.');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setElapsedSec(0);
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      cleanupMedia();
      setIsRecording(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setVoiceError('Microphone access was denied. Please allow mic permission in your browser.');
      } else {
        setVoiceError(err?.message || 'Could not access microphone.');
      }
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    } else {
      cleanupMedia();
      setIsRecording(false);
      setElapsedSec(0);
    }
  };

  return (
    <div className="shrink-0 px-3 pt-2 pb-4 sm:px-6">
      {voiceError && (
        <div
          role="alert"
          className="mx-auto mb-2 flex w-full max-w-3xl items-center justify-between gap-2 px-3 py-2 text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderWidth: 'var(--border-width)',
            borderStyle: 'solid',
            borderColor: 'var(--danger)',
            borderRadius: 'var(--radius-control)',
            color: 'var(--text-primary)',
          }}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--danger)' }} aria-hidden="true" />
            <span>{voiceError}</span>
          </div>
          <button
            type="button"
            onClick={() => setVoiceError('')}
            aria-label="Dismiss voice error"
            className="cursor-pointer p-0.5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        data-tour="composer"
        className="composer-box mx-auto flex w-full max-w-3xl items-end gap-2 px-3.5 py-2.5 transition-colors"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderWidth: 'var(--border-width)',
          borderStyle: 'solid',
          borderColor: isRecording ? 'var(--danger)' : 'var(--border-strong)',
          borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--shadow-card)',
          backdropFilter: 'blur(var(--surface-blur))',
        }}
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            resize();
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            isRecording
              ? 'Listening... click stop when finished'
              : isTranscribing
                ? 'Transcribing speech...'
                : 'Ask anything... (Shift+Enter for new line)'
          }
          aria-label="Chat message"
          className="no-focus-ring max-h-44 min-h-[24px] flex-1 resize-none bg-transparent py-1 text-sm outline-none"
          style={{ color: 'var(--text-primary)' }}
        />

        {isRecording && (
          <span
            className="mb-1.5 flex items-center gap-1.5 font-mono text-xs"
            style={{ color: 'var(--danger)' }}
            role="status"
            aria-live="polite"
          >
            <span className="h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: 'var(--danger)' }} />
            {formatDuration(elapsedSec)}
          </span>
        )}

        {isRecording ? (
          <button
            type="button"
            onClick={stopRecording}
            aria-label="Stop voice recording"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors"
            style={{
              backgroundColor: 'var(--danger)',
              color: '#ffffff',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            disabled={isStreaming || isTranscribing}
            title={`Voice input (${activeSttSpec.label})`}
            aria-label={isTranscribing ? 'Transcribing audio' : 'Start voice input'}
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-45"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderWidth: 'var(--border-width)',
              borderStyle: 'solid',
              borderColor: 'var(--border-subtle)',
              color: isTranscribing ? 'var(--accent)' : 'var(--text-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            {isTranscribing ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}

        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors"
            style={{
              backgroundColor: 'var(--danger)',
              color: '#ffffff',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Square className="h-4 w-4 fill-current" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!text.trim() || isRecording || isTranscribing}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <ArrowUp className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
          </button>
        )}
      </form>

      <p
        className="mx-auto mt-2 max-w-3xl text-center text-[11px]"
        style={{ color: 'var(--text-muted)' }}
      >
        AI-generated responses can make mistakes. Verify important code and facts.
      </p>
    </div>
  );
}
