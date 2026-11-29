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
import { ShareModal } from './components/ShareModal';
import { SharedView } from './components/SharedView';

function getShareIdFromLocation() {
  if (typeof window === 'undefined') return null;
  const pathMatch = window.location.pathname.match(/^\/share\/([A-Za-z0-9_-]+)\/?$/);
  if (pathMatch) return pathMatch[1];
  const params = new URLSearchParams(window.location.search);
  const queryShare = params.get('share');
  return queryShare && /^[A-Za-z0-9_-]+$/.test(queryShare) ? queryShare : null;
}

function ChatWorkspace() {
  const [contactOpen, setContactOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState(null);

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
              onShareImage={(item, idx) =>
                setShareTarget({
                  kind: 'image',
                  threadId: activeImageThreadId,
                  targetId: item.id || item._uiKey,
                  images: imageGallery,
                  selectedIndex: idx,
                })
              }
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
                  onShareMessage={(idx, msg) =>
                    setShareTarget({
                      kind: 'chat',
                      threadId: activeThreadId,
                      targetId: msg.id,
                      messages,
                      selectedIndex: idx,
                    })
                  }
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

      <ShareModal target={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
}

export default function App() {
  const [shareId, setShareId] = useState(getShareIdFromLocation);

  useEffect(() => {
    const syncRoute = () => setShareId(getShareIdFromLocation());
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  if (shareId) {
    return (
      <SharedView
        shareId={shareId}
        onOpenApp={() => {
          if (typeof window !== 'undefined') {
            window.history.pushState({}, '', '/');
          }
          setShareId(null);
        }}
      />
    );
  }

  return <ChatWorkspace />;
}
