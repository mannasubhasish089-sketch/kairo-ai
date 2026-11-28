import { useEffect, useState } from 'react';
import { useChatApp } from './hooks/useChatApp';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { EmptyState } from './components/EmptyState';
import { MessageList } from './components/MessageList';
import { PromptComposer } from './components/PromptComposer';
import { ContactModal } from './components/ContactModal';
import { SettingsModal } from './components/SettingsModal';
import { ImageStudio } from './components/ImageStudio';
import { WebsiteTour } from './components/WebsiteTour';

export default function App() {
  const [contactOpen, setContactOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const {
    activeSection,
    setActiveSection,
    themeId,
    setThemeId,
    fontId,
    setFontId,
    fontSizeId,
    setFontSizeId,
    ttsVoiceId,
    setTtsVoiceId,
    ttsRate,
    setTtsRate,
    sttLanguage,
    setSttLanguage,
    imageModelId,
    setImageModelId,
    imageRatioId,
    setImageRatioId,
    health,
    models,
    selectedModelKey,
    setSelectedModelKey,
    threads,
    searchQuery,
    setSearchQuery,
    activeThreadId,
    messages,
    isLoadingThread,
    activeImageThreadId,
    imageGallery,
    isLoadingImageThread,
    isSavingImage,
    isStreaming,
    streamError,
    setStreamError,
    sidebarOpen,
    setSidebarOpen,
    startNewChat,
    startNewImage,
    selectThread,
    recordGeneratedImage,
    removeImageItem,
    sendMessage,
    stopStreaming,
    regenerateLast,
    renameThreadTitle,
    removeThread,
  } = useChatApp();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && sidebarOpen) setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sidebarOpen, setSidebarOpen]);

  return (
    <div className="flex h-full w-full overflow-hidden">
      <a href="#main-chat" className="skip-link">
        Skip to main content
      </a>

      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        threads={threads}
        activeThreadId={activeThreadId}
        activeImageThreadId={activeImageThreadId}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onNewChat={startNewChat}
        onNewImage={startNewImage}
        onSelectThread={selectThread}
        onRenameThread={renameThreadTitle}
        onDeleteThread={removeThread}
        onStartTour={() => setTourOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenContact={() => setContactOpen(true)}
        health={health}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          models={models}
          selectedModelKey={selectedModelKey}
          onSelectModel={setSelectedModelKey}
          themeId={themeId}
          onSelectTheme={setThemeId}
          onOpenSidebar={() => setSidebarOpen(true)}
          onStartTour={() => setTourOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenContact={() => setContactOpen(true)}
          isStreaming={isStreaming}
        />

        <main id="main-chat" className="relative z-0 flex min-h-0 flex-1 flex-col">
          {activeSection === 'image' ? (
            <ImageStudio
              imageModelId={imageModelId}
              onSelectImageModel={setImageModelId}
              imageRatioId={imageRatioId}
              onSelectImageRatio={setImageRatioId}
              gallery={imageGallery}
              isLoadingHistory={isLoadingImageThread}
              isSavingHistory={isSavingImage}
              onImageGenerated={recordGeneratedImage}
              onDeleteImage={removeImageItem}
            />
          ) : (
            <>
              {isLoadingThread ? (
                <div
                  className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-8"
                  role="status"
                  aria-busy="true"
                >
                  <div
                    className="h-10 w-2/3 animate-pulse rounded-xl"
                    style={{ backgroundColor: 'var(--bg-surface)' }}
                  />
                  <div
                    className="h-24 w-full animate-pulse rounded-xl"
                    style={{ backgroundColor: 'var(--bg-surface)' }}
                  />
                </div>
              ) : messages.length === 0 ? (
                <EmptyState themeId={themeId} />
              ) : (
                <MessageList
                  messages={messages}
                  isStreaming={isStreaming}
                  streamError={streamError}
                  onDismissError={() => setStreamError('')}
                  onRegenerate={regenerateLast}
                  ttsVoiceId={ttsVoiceId}
                  ttsRate={ttsRate}
                  onReportError={setStreamError}
                />
              )}

              <PromptComposer
                isStreaming={isStreaming}
                onSend={sendMessage}
                onStop={stopStreaming}
                sttLanguage={sttLanguage}
              />
            </>
          )}
        </main>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        themeId={themeId}
        onSelectTheme={setThemeId}
        fontId={fontId}
        onSelectFont={setFontId}
        fontSizeId={fontSizeId}
        onSelectFontSize={setFontSizeId}
        models={models}
        selectedModelKey={selectedModelKey}
        onSelectModel={setSelectedModelKey}
        ttsVoiceId={ttsVoiceId}
        onSelectTtsVoice={setTtsVoiceId}
        ttsRate={ttsRate}
        onChangeTtsRate={setTtsRate}
        sttLanguage={sttLanguage}
        onSelectSttLanguage={setSttLanguage}
        imageModelId={imageModelId}
        onSelectImageModel={setImageModelId}
        imageRatioId={imageRatioId}
        onSelectImageRatio={setImageRatioId}
      />

      <ContactModal isOpen={contactOpen} onClose={() => setContactOpen(false)} />

      <WebsiteTour
        isOpen={tourOpen}
        onClose={() => setTourOpen(false)}
        themeId={themeId}
      />
    </div>
  );
}
