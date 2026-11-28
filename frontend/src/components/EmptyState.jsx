import { useEffect, useState } from 'react';
import { KairoLogo } from './KairoLogo';

export const HERO_PROMPTS = [
  'Welcome to Kairo AI.',
  'What are you building today?',
  'How are you doing today?',
  'What’s on your mind?',
  'What would you like to create?',
  'Need a little help today?',
  'What can I help you with?',
  'Ready to explore something new?',
  'Got an idea in mind?',
  'Shall we get started?',
  'What would you like to know?',
];

export function EmptyState({ themeId }) {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charCount, setCharCount] = useState(HERO_PROMPTS[0].length);
  const [phase, setPhase] = useState('pausing'); // 'pausing' | 'deleting' | 'typing'

  const currentPhrase = HERO_PROMPTS[phraseIndex];

  useEffect(() => {
    let timer;
    if (phase === 'pausing') {
      timer = setTimeout(() => setPhase('deleting'), 1800);
    } else if (phase === 'deleting') {
      if (charCount > 0) {
        timer = setTimeout(() => setCharCount((c) => c - 1), 32);
      } else {
        timer = setTimeout(() => {
          setPhraseIndex((idx) => (idx + 1) % HERO_PROMPTS.length);
          setPhase('typing');
        }, 260);
      }
    } else if (phase === 'typing') {
      if (charCount < currentPhrase.length) {
        timer = setTimeout(() => setCharCount((c) => c + 1), 48);
      } else {
        setPhase('pausing');
      }
    }
    return () => clearTimeout(timer);
  }, [phase, charCount, currentPhrase.length]);

  const visibleText = currentPhrase.slice(0, charCount);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-10">
      <div className="mb-4">
        <KairoLogo themeId={themeId} size="lg" decorative={false} />
      </div>

      <h1
        aria-label={currentPhrase}
        className="min-h-[2.75rem] text-center text-2xl font-semibold tracking-tight sm:min-h-[3.25rem] sm:text-3xl"
      >
        <span>{visibleText}</span>
        <span
          aria-hidden="true"
          className={`ml-1 inline-block h-[0.95em] w-[2.5px] translate-y-[0.12em] rounded-full ${
            phase === 'pausing' ? 'typewriter-caret' : ''
          }`}
          style={{ backgroundColor: 'var(--accent)' }}
        />
      </h1>
    </div>
  );
}
