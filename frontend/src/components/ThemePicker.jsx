import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { THEMES } from '../themes';

export function ThemePicker({ themeId, onSelectTheme }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const activeTheme = THEMES.find((t) => t.id === themeId) || THEMES[0];

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} data-tour="theme-picker" className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Color theme: ${activeTheme.name}`}
        className="flex cursor-pointer items-center gap-1.5 px-2 py-1.5 text-xs font-medium transition-colors sm:gap-2 sm:px-2.5"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderWidth: 'var(--border-width)',
          borderStyle: 'solid',
          borderColor: open ? 'var(--accent)' : 'var(--border-strong)',
          color: 'var(--text-primary)',
          borderRadius: 'var(--radius-control)',
          boxShadow: 'var(--shadow-card)',
          backdropFilter: 'blur(var(--surface-blur))',
        }}
      >
        <Palette className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
        <span className="hidden sm:inline">{activeTheme.name}</span>
        <span
          className="h-2.5 w-2.5 rounded-full border"
          style={{
            backgroundColor: activeTheme.swatches[2],
            borderColor: 'var(--border-strong)',
          }}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose color theme"
          className="absolute right-0 z-50 mt-2 w-72 p-2"
          style={{
            backgroundColor:
              activeTheme.id === 'frosted-glass' ? 'rgba(15, 23, 42, 0.92)' : 'var(--bg-surface)',
            borderWidth: 'var(--border-width)',
            borderStyle: 'solid',
            borderColor: 'var(--border-strong)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-card)',
            backdropFilter: 'blur(20px)',
          }}
        >
          <div
            className="mb-1.5 flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wide"
            style={{ color: 'var(--text-muted)' }}
          >
            <span>UI/UX Color Themes</span>
            <span>{THEMES.length} styles</span>
          </div>

          <div className="grid max-h-80 grid-cols-1 gap-1 overflow-y-auto">
            {THEMES.map((item) => {
              const isSelected = item.id === activeTheme.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelectTheme(item.id);
                    setOpen(false);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 border px-2.5 py-2 text-left transition-colors"
                  style={{
                    backgroundColor: isSelected ? 'var(--bg-surface-hover)' : 'transparent',
                    borderColor: isSelected ? 'var(--accent)' : 'transparent',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex shrink-0 items-center -space-x-1" aria-hidden="true">
                      {item.swatches.map((hex, idx) => (
                        <span
                          key={idx}
                          className="h-4 w-4 rounded-full border border-white/25"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </span>

                    <div className="min-w-0">
                      <div
                        className="truncate text-xs font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.name}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {item.tag}
                      </div>
                    </div>
                  </div>

                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0"
                      style={{ color: 'var(--accent)' }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
