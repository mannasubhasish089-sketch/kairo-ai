import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cpu,
  Mic,
  Palette,
  Settings,
  Square,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import {
  FONT_OPTIONS,
  FONT_SIZES,
  IMAGE_MODELS,
  IMAGE_RATIOS,
  STT_LANGUAGES,
  THEMES,
  TTS_VOICES,
} from '../themes';
import { speakText } from '../api/puterClient';

const TABS = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'models', label: 'Models & Voice', icon: Cpu },
];

export function SettingsModal({
  isOpen,
  onClose,
  themeId,
  onSelectTheme,
  fontId,
  onSelectFont,
  fontSizeId,
  onSelectFontSize,
  models,
  selectedModelKey,
  onSelectModel,
  ttsVoiceId,
  onSelectTtsVoice,
  ttsRate,
  onChangeTtsRate,
  sttLanguage,
  onSelectSttLanguage,
  imageModelId,
  onSelectImageModel,
  imageRatioId,
  onSelectImageRatio,
}) {
  const [activeTab, setActiveTab] = useState('appearance');
  const [testingVoice, setTestingVoice] = useState(false);
  const [voiceTestError, setVoiceTestError] = useState('');

  const closeBtnRef = useRef(null);
  const speechCtrlRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      speechCtrlRef.current?.stop?.();
      speechCtrlRef.current = null;
      setTestingVoice(false);
      return;
    }

    setVoiceTestError('');

    const timer = setTimeout(() => closeBtnRef.current?.focus(), 20);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleVoiceTest = async () => {
    if (testingVoice) {
      speechCtrlRef.current?.stop?.();
      speechCtrlRef.current = null;
      setTestingVoice(false);
      return;
    }
    setVoiceTestError('');
    setTestingVoice(true);
    try {
      const ctrl = await speakText({
        text: 'Hello! Your text-to-speech voice setting is ready.',
        voiceId: ttsVoiceId,
        rate: ttsRate,
      });
      speechCtrlRef.current = ctrl;
      await ctrl.donePromise;
    } catch (err) {
      setVoiceTestError(err?.message || 'Could not test voice playback.');
    } finally {
      speechCtrlRef.current = null;
      setTestingVoice(false);
    }
  };

  const controlStyle = {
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
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden"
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
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <Settings className="h-4 w-4" style={{ color: 'var(--accent)' }} aria-hidden="true" />
            <h2 id="settings-modal-title" className="text-base font-semibold">
              Settings
            </h2>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="cursor-pointer p-1.5"
            style={{ color: 'var(--text-secondary)', borderRadius: 'var(--radius-control)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div
          className="flex gap-1.5 border-b px-5 py-2.5"
          style={{ borderColor: 'var(--border-subtle)' }}
          role="tablist"
          aria-label="Settings categories"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className="flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  backgroundColor: selected ? 'var(--accent)' : 'transparent',
                  color: selected ? 'var(--on-accent)' : 'var(--text-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {activeTab === 'appearance' && (
            <>
              <section>
                <div className="mb-2.5 flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-secondary)' }}>
                    Color Theme
                  </h3>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {THEMES.length} presets
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {THEMES.map((item) => {
                    const isSelected = item.id === themeId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectTheme(item.id)}
                        className="flex cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors"
                        style={{
                          backgroundColor: isSelected ? 'var(--bg-surface-hover)' : 'var(--bg-canvas)',
                          borderWidth: 'var(--border-width)',
                          borderStyle: 'solid',
                          borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex shrink-0 items-center -space-x-1" aria-hidden="true">
                            {item.swatches.map((hex, i) => (
                              <span
                                key={i}
                                className="h-4 w-4 rounded-full border border-white/25"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold">{item.name}</div>
                            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {item.tag}
                            </div>
                          </div>
                        </div>
                        {isSelected && <Check className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-font-select"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <Type className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Font Family</span>
                  </label>
                  <select
                    id="settings-font-select"
                    value={fontId}
                    onChange={(e) => onSelectFont(e.target.value)}
                    className="w-full cursor-pointer px-3 py-2 text-xs outline-none"
                    style={controlStyle}
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {FONT_OPTIONS.find((f) => f.id === fontId)?.description}
                  </p>
                </div>

                <div>
                  <span
                    className="mb-1.5 block text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Text Size
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FONT_SIZES.map((sz) => {
                      const active = sz.id === fontSizeId;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => onSelectFontSize(sz.id)}
                          className="cursor-pointer px-2.5 py-2 text-xs font-medium"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'var(--bg-canvas)',
                            color: active ? 'var(--on-accent)' : 'var(--text-primary)',
                            borderWidth: 'var(--border-width)',
                            borderStyle: 'solid',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            borderRadius: 'var(--radius-control)',
                          }}
                        >
                          {sz.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            </>
          )}

          {activeTab === 'models' && (
            <>
              <section>
                <label
                  htmlFor="settings-chat-model"
                  className="mb-1.5 block text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  AI Chat Model
                </label>
                <select
                  id="settings-chat-model"
                  value={selectedModelKey}
                  onChange={(e) => onSelectModel(e.target.value)}
                  className="w-full cursor-pointer px-3 py-2 text-xs outline-none"
                  style={controlStyle}
                >
                  {models.length === 0 ? (
                    <option value="">No models loaded</option>
                  ) : (
                    models.map((m) => (
                      <option key={`${m.provider}::${m.model}`} value={`${m.provider}::${m.model}`}>
                        {m.label} — {m.description}
                      </option>
                    ))
                  )}
                </select>
                <p className="mt-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Ordered from highest reasoning quality to fastest lightweight models.
                </p>
              </section>

              <section className="space-y-3">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label
                      htmlFor="settings-tts-voice"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Text-to-Speech Voice (Read Aloud)</span>
                    </label>
                    <select
                      id="settings-tts-voice"
                      value={ttsVoiceId}
                      onChange={(e) => onSelectTtsVoice(e.target.value)}
                      className="w-full cursor-pointer px-3 py-2 text-xs outline-none"
                      style={controlStyle}
                    >
                      {TTS_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleVoiceTest}
                    className="flex cursor-pointer items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: testingVoice ? 'var(--danger)' : 'var(--accent)',
                      color: testingVoice ? '#ffffff' : 'var(--on-accent)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    {testingVoice ? (
                      <>
                        <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Test Voice</span>
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs" style={{ color: 'var(--text-secondary)' }}>
                    <label htmlFor="settings-tts-rate">Speech Speed</label>
                    <span className="font-mono">{ttsRate.toFixed(1)}x</span>
                  </div>
                  <input
                    id="settings-tts-rate"
                    type="range"
                    min="0.7"
                    max="1.5"
                    step="0.1"
                    value={ttsRate}
                    onChange={(e) => onChangeTtsRate(Number(e.target.value))}
                    className="w-full cursor-pointer"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                </div>

                {voiceTestError && (
                  <p role="alert" className="text-xs" style={{ color: 'var(--danger)' }}>
                    {voiceTestError}
                  </p>
                )}
              </section>

              <section>
                <label
                  htmlFor="settings-stt-language"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Voice Input Language (Speech-to-Text)</span>
                </label>
                <select
                  id="settings-stt-language"
                  value={sttLanguage}
                  onChange={(e) => onSelectSttLanguage(e.target.value)}
                  className="w-full cursor-pointer px-3 py-2 text-xs outline-none"
                  style={controlStyle}
                >
                  {STT_LANGUAGES.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Defaults to Auto-detect. Pick Bengali (বাংলা) or English if speech is detected in the wrong language.
                </p>
              </section>

              <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-image-model"
                    className="mb-1.5 block text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Default Image Model
                  </label>
                  <select
                    id="settings-image-model"
                    value={imageModelId}
                    onChange={(e) => onSelectImageModel(e.target.value)}
                    className="w-full cursor-pointer px-3 py-2 text-xs outline-none"
                    style={controlStyle}
                  >
                    {IMAGE_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="settings-image-ratio"
                    className="mb-1.5 block text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Default Aspect Ratio
                  </label>
                  <select
                    id="settings-image-ratio"
                    value={imageRatioId}
                    onChange={(e) => onSelectImageRatio(e.target.value)}
                    className="w-full cursor-pointer px-3 py-2 text-xs outline-none"
                    style={controlStyle}
                  >
                    {IMAGE_RATIOS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
