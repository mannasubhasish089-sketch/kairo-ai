import { Compass, Image as ImageIcon, Mail, MessageSquare, PanelLeft, Settings } from 'lucide-react';
import { KairoLogo } from './KairoLogo';
import { ThemePicker } from './ThemePicker';

export function Header({
  activeSection,
  onSelectSection,
  models,
  selectedModelKey,
  onSelectModel,
  themeId,
  onSelectTheme,
  onOpenSidebar,
  onStartTour,
  onOpenSettings,
  onOpenContact,
  isStreaming,
}) {
  return (
    <header
      className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-1.5 border-b px-2 sm:gap-2 sm:px-5"
      style={{
        borderColor: 'var(--border-subtle)',
        backgroundColor: 'transparent',
        backdropFilter: 'blur(var(--surface-blur))',
      }}
    >
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open sidebar"
          className="cursor-pointer p-1.5 transition-colors md:hidden"
          style={{
            color: 'var(--text-secondary)',
            backgroundColor: 'var(--bg-surface)',
            borderRadius: 'var(--radius-control)',
          }}
        >
          <PanelLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          <KairoLogo themeId={themeId} size="sm" decorative />
          <span className="text-xs font-bold tracking-wider sm:text-sm">KAIRO</span>
        </div>

        <nav
          data-tour="workspace-nav"
          aria-label="Workspace sections"
          className="hidden items-center gap-1 sm:flex"
        >
          <button
            type="button"
            onClick={() => onSelectSection('chat')}
            className="flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors"
            style={{
              backgroundColor: activeSection === 'chat' ? 'var(--bg-surface-hover)' : 'transparent',
              color: activeSection === 'chat' ? 'var(--text-primary)' : 'var(--text-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chat</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('image')}
            className="flex cursor-pointer items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors"
            style={{
              backgroundColor: activeSection === 'image' ? 'var(--bg-surface-hover)' : 'transparent',
              color: activeSection === 'image' ? 'var(--text-primary)' : 'var(--text-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Image</span>
          </button>
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {activeSection === 'chat' && (
          <>
            <label htmlFor="model-select" className="sr-only">
              AI Model
            </label>
            <select
              id="model-select"
              data-tour="model-select"
              value={selectedModelKey}
              onChange={(e) => onSelectModel(e.target.value)}
              disabled={isStreaming || models.length === 0}
              className="max-w-[84px] min-w-0 cursor-pointer truncate px-2 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 sm:max-w-[200px] sm:px-2.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
                boxShadow: 'var(--shadow-card)',
                backdropFilter: 'blur(var(--surface-blur))',
              }}
            >
              {models.length === 0 ? (
                <option value="">Loading models...</option>
              ) : (
                models.map((m) => (
                  <option key={`${m.provider}::${m.model}`} value={`${m.provider}::${m.model}`}>
                    {m.label}
                  </option>
                ))
              )}
            </select>
          </>
        )}

        <ThemePicker themeId={themeId} onSelectTheme={onSelectTheme} />

        <button
          type="button"
          onClick={onStartTour}
          aria-label="Website Tour"
          className="flex cursor-pointer items-center gap-1.5 p-1.5 text-xs font-medium transition-colors sm:px-2.5 sm:py-1.5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderWidth: 'var(--border-width)',
            borderStyle: 'solid',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
            borderRadius: 'var(--radius-control)',
            boxShadow: 'var(--shadow-card)',
            backdropFilter: 'blur(var(--surface-blur))',
          }}
        >
          <Compass className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
          <span className="hidden lg:inline">Website Tour</span>
        </button>

        <div data-tour="header-actions" className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex cursor-pointer items-center gap-1.5 p-1.5 text-xs font-medium transition-colors sm:px-2.5 sm:py-1.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderWidth: 'var(--border-width)',
              borderStyle: 'solid',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
              boxShadow: 'var(--shadow-card)',
              backdropFilter: 'blur(var(--surface-blur))',
            }}
          >
            <Settings className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span className="hidden lg:inline">Settings</span>
          </button>

          <button
            type="button"
            onClick={onOpenContact}
            aria-label="Contact Us"
            className="flex cursor-pointer items-center gap-1.5 p-1.5 text-xs font-medium transition-colors sm:px-2.5 sm:py-1.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderWidth: 'var(--border-width)',
              borderStyle: 'solid',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
              boxShadow: 'var(--shadow-card)',
              backdropFilter: 'blur(var(--surface-blur))',
            }}
          >
            <Mail className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <span className="hidden md:inline">Contact Us</span>
          </button>
        </div>
      </div>
    </header>
  );
}
