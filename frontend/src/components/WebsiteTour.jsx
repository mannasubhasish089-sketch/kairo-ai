import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';

export const TOUR_STEPS = [
  {
    id: 'welcome',
    target: null,
    badge: 'Welcome',
    title: 'Welcome to KAIRO',
    description:
      'Take a quick guided tour of KAIRO. Explore multi-model AI chat, Image Studio, voice input, custom themes, and preferences.',
  },
  {
    id: 'workspace',
    target: 'workspace-nav',
    badge: 'Workspace',
    title: 'Chat & Image Studio',
    description:
      'Switch effortlessly between live AI Chat conversations and Image Studio to generate custom artwork from text prompts.',
  },
  {
    id: 'models',
    target: 'model-select',
    badge: 'AI Models',
    title: 'Multi-Provider AI Models',
    description:
      'Pick any model from Sarvam AI, Groq, Google Gemini, or OpenRouter — ranked from flagship output quality to ultra-fast.',
  },
  {
    id: 'themes',
    target: 'theme-picker',
    badge: 'Themes',
    title: '8 UI/UX Color Themes',
    description:
      'Instantly switch across 8 dark and light themes including Apple Bento, Glassmorphism, Neo-Brutalism, Neumorphism, and more.',
  },
  {
    id: 'composer',
    target: 'composer',
    badge: 'Input & Voice',
    title: 'Ask or Speak Your Prompt',
    description:
      'Type any message or click the Microphone button for automatic speech-to-text, and use Listen on replies for Read Aloud audio.',
  },
  {
    id: 'history',
    target: 'sidebar-history',
    badge: 'History',
    title: 'Saved Chat & Image History',
    description:
      'Start new chats or image sessions, search past prompts and images, and rename or manage your saved history anytime from the sidebar.',
  },
  {
    id: 'controls',
    target: 'header-actions',
    badge: 'Preferences',
    title: 'Settings & Contact Us',
    description:
      'Customize fonts, text scale, default image models, and Read Aloud voices in Settings — or reach out directly via Contact Us.',
  },
];

function findVisibleTargetRect(targetAttr) {
  if (!targetAttr || typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const candidates = document.querySelectorAll(`[data-tour="${targetAttr}"]`);
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    const inViewport = rect.right > 0 && rect.left < vw && rect.bottom > 0 && rect.top < vh;
    if (rect.width > 0 && rect.height > 0 && inViewport) {
      return rect;
    }
  }
  return null;
}

function computeCardPosition(targetRect, cardSize) {
  if (!targetRect || typeof window === 'undefined') return null;

  const pad = 16;
  const gap = 14;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = cardSize.width || Math.min(360, vw - pad * 2);
  const cardH = cardSize.height || 230;

  let left = targetRect.left + targetRect.width / 2 - cardW / 2;
  left = Math.max(pad, Math.min(left, vw - cardW - pad));

  const spaceBelow = vh - targetRect.bottom - pad;
  const spaceAbove = targetRect.top - pad;

  let top;
  if (spaceBelow >= cardH + gap) {
    top = targetRect.bottom + gap;
  } else if (spaceAbove >= cardH + gap) {
    top = targetRect.top - cardH - gap;
  } else {
    top = Math.max(pad, Math.min((vh - cardH) / 2, vh - cardH - pad));
  }

  return { top, left, width: Math.min(360, vw - pad * 2) };
}

export function WebsiteTour({ isOpen, onClose, themeId }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [cardPos, setCardPos] = useState(null);

  const cardRef = useRef(null);
  const nextBtnRef = useRef(null);

  const step = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const measure = useCallback(() => {
    if (!isOpen) return;
    const rect = findVisibleTargetRect(step.target);
    setTargetRect(rect);

    const measuredRect = cardRef.current?.getBoundingClientRect();
    const size = {
      width: measuredRect?.width || 0,
      height: measuredRect?.height || 0,
    };
    setCardPos(computeCardPosition(rect, size));
  }, [isOpen, step.target]);

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
      setTargetRect(null);
      setCardPos(null);
      return;
    }
    const focusTimer = setTimeout(() => nextBtnRef.current?.focus(), 20);
    return () => clearTimeout(focusTimer);
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen) return;
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isOpen, stepIndex, measure]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        setStepIndex((idx) => (idx < TOUR_STEPS.length - 1 ? idx + 1 : idx));
      } else if (e.key === 'ArrowLeft') {
        setStepIndex((idx) => (idx > 0 ? idx - 1 : idx));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleNext = () => {
    if (isLast) {
      onClose();
    } else {
      setStepIndex((idx) => idx + 1);
    }
  };

  const handleBack = () => {
    setStepIndex((idx) => Math.max(0, idx - 1));
  };

  const cardSurfaceBg =
    themeId === 'frosted-glass' ? 'rgba(15, 23, 42, 0.94)' : 'var(--bg-surface)';

  return (
    <div
      className="fixed inset-0 z-[60]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="website-tour-title"
      aria-describedby="website-tour-description"
    >
      {/* Clickable dim backdrop (with spotlight cutout when target is highlighted) */}
      <div
        className={`fixed inset-0 ${targetRect ? 'bg-transparent' : 'bg-black/68 backdrop-blur-[2px]'}`}
        onClick={onClose}
        aria-hidden="true"
      />

      {targetRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed transition-all duration-200"
          style={{
            top: Math.max(4, targetRect.top - 6),
            left: Math.max(4, targetRect.left - 6),
            width: targetRect.width + 12,
            height: targetRect.height + 12,
            borderRadius: 'var(--radius-control)',
            border: '2px solid var(--accent)',
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.68)',
          }}
        />
      )}

      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className="fixed p-5 transition-all duration-200"
        style={{
          ...(cardPos
            ? {
                top: `${cardPos.top}px`,
                left: `${cardPos.left}px`,
                width: `${cardPos.width}px`,
              }
            : {
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 'min(24rem, calc(100vw - 2rem))',
              }),
          backgroundColor: cardSurfaceBg,
          borderWidth: 'var(--border-width)',
          borderStyle: 'solid',
          borderColor: 'var(--border-strong)',
          borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--shadow-card)',
          color: 'var(--text-primary)',
          backdropFilter: 'blur(20px)',
        }}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--accent)' }}
            >
              Website Tour · {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close website tour"
            className="cursor-pointer p-1 transition-colors"
            style={{ color: 'var(--text-secondary)', borderRadius: 'var(--radius-control)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <h2 id="website-tour-title" className="text-base font-semibold tracking-tight">
          {step.title}
        </h2>

        <p
          id="website-tour-description"
          className="mt-1.5 text-xs leading-relaxed"
          style={{ color: 'var(--text-secondary)' }}
        >
          {step.description}
        </p>

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Tour steps">
            {TOUR_STEPS.map((item, idx) => {
              const active = idx === stepIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Tour step ${idx + 1}: ${item.title}`}
                  onClick={() => setStepIndex(idx)}
                  className="h-2 cursor-pointer rounded-full transition-all"
                  style={{
                    width: active ? '1.15rem' : '0.45rem',
                    backgroundColor: active ? 'var(--accent)' : 'var(--border-strong)',
                  }}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {isFirst ? (
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer px-2.5 py-1.5 text-xs font-medium"
                style={{ color: 'var(--text-secondary)', borderRadius: 'var(--radius-control)' }}
              >
                Skip
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBack}
                className="flex cursor-pointer items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderWidth: 'var(--border-width)',
                  borderStyle: 'solid',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
            )}

            <button
              ref={nextBtnRef}
              type="button"
              onClick={handleNext}
              className="flex cursor-pointer items-center gap-1 px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <span>{isLast ? 'Finish' : 'Next'}</span>
              {!isLast && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
