import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteImageFromHistory,
  deleteThread,
  fetchHealth,
  fetchModels,
  fetchThreadDetail,
  fetchThreads,
  renameThread,
  saveImageHistory,
  streamChat,
} from '../api/client';
import {
  DEFAULT_THEME_ID,
  FONT_OPTIONS,
  FONT_SIZES,
  getThemeById,
  IMAGE_MODELS,
  IMAGE_RATIOS,
  STT_LANGUAGES,
  THEMES,
  TTS_VOICES,
} from '../themes';

const STORAGE_KEYS = {
  theme: 'kairo-theme-id',
  font: 'kairo-font-id',
  fontSize: 'kairo-font-size',
  ttsVoice: 'kairo-tts-voice',
  ttsRate: 'kairo-tts-rate',
  sttLanguage: 'kairo-stt-language',
  imageModel: 'kairo-image-model',
  imageRatio: 'kairo-image-ratio',
};

const LEGACY_KEYS = {
  'kairo-theme-id': 'my-project-theme-id',
  'kairo-font-id': 'my-project-font-id',
  'kairo-font-size': 'my-project-font-size',
  'kairo-tts-voice': 'my-project-tts-voice',
  'kairo-tts-rate': 'my-project-tts-rate',
  'kairo-image-model': 'my-project-image-model',
  'kairo-image-ratio': 'my-project-image-ratio',
};

function readStored(key, validList, fallback) {
  try {
    const saved = localStorage.getItem(key) ?? localStorage.getItem(LEGACY_KEYS[key]);
    if (saved && (!validList || validList.includes(saved))) return saved;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function writeStored(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    // ignore
  }
}

function mergeServerImagesWithUiKeys(
  serverImages = [],
  existingGallery = [],
  newestUiKey = null
) {
  const existingKeyById = new Map();
  for (const item of existingGallery) {
    if (item?.id && item?._uiKey) {
      existingKeyById.set(item.id, item._uiKey);
    }
  }
  const reversed = [...serverImages].reverse();
  return reversed.map((img, idx) => ({
    ...img,
    _uiKey:
      existingKeyById.get(img.id) || (idx === 0 && newestUiKey ? newestUiKey : img.id),
  }));
}

function toThreadSummary(detail) {
  return {
    thread_id: detail.thread_id,
    kind: detail.kind || 'chat',
    title: detail.title,
    preview_image: detail.preview_image ?? null,
    created_at: detail.created_at,
    updated_at: detail.updated_at,
    message_count: detail.message_count ?? detail.images?.length ?? 0,
  };
}

export function useChatApp() {
  const [activeSection, setActiveSection] = useState('chat'); // 'chat' | 'image'
  const [themeId, setThemeId] = useState(() =>
    readStored(
      STORAGE_KEYS.theme,
      THEMES.map((t) => t.id),
      DEFAULT_THEME_ID
    )
  );
  const [fontId, setFontId] = useState(() =>
    readStored(
      STORAGE_KEYS.font,
      FONT_OPTIONS.map((f) => f.id),
      'theme-default'
    )
  );
  const [fontSizeId, setFontSizeId] = useState(() =>
    readStored(
      STORAGE_KEYS.fontSize,
      FONT_SIZES.map((s) => s.id),
      'standard'
    )
  );
  const [ttsVoiceId, setTtsVoiceId] = useState(() =>
    readStored(
      STORAGE_KEYS.ttsVoice,
      TTS_VOICES.map((v) => v.id),
      TTS_VOICES[0].id
    )
  );
  const [ttsRate, setTtsRate] = useState(() => {
    const raw = Number(readStored(STORAGE_KEYS.ttsRate, null, '1'));
    return Number.isFinite(raw) && raw >= 0.6 && raw <= 1.6 ? raw : 1;
  });
  const [sttLanguage, setSttLanguage] = useState(() =>
    readStored(
      STORAGE_KEYS.sttLanguage,
      STT_LANGUAGES.map((l) => l.id),
      'auto'
    )
  );
  const [imageModelId, setImageModelId] = useState(() =>
    readStored(
      STORAGE_KEYS.imageModel,
      IMAGE_MODELS.map((m) => m.id),
      IMAGE_MODELS[0].id
    )
  );
  const [imageRatioId, setImageRatioId] = useState(() =>
    readStored(
      STORAGE_KEYS.imageRatio,
      IMAGE_RATIOS.map((r) => r.id),
      '1:1'
    )
  );

  const [health, setHealth] = useState(null);
  const [models, setModels] = useState([]);
  const [selectedModelKey, setSelectedModelKey] = useState('');
  const [threads, setThreads] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeThreadId, setActiveThreadId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [isLoadingThread, setIsLoadingThread] = useState(false);
  const [activeImageThreadId, setActiveImageThreadId] = useState(null);
  const [imageGallery, setImageGallery] = useState([]);
  const [isLoadingImageThread, setIsLoadingImageThread] = useState(false);
  const [isSavingImage, setIsSavingImage] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const abortRef = useRef(null);
  const imageThreadCacheRef = useRef(new Map());
  const imageGalleryRef = useRef(imageGallery);
  imageGalleryRef.current = imageGallery;

  useEffect(() => {
    const activeTheme = getThemeById(themeId);
    const activeFont = FONT_OPTIONS.find((f) => f.id === fontId) || FONT_OPTIONS[0];
    const activeSize = FONT_SIZES.find((s) => s.id === fontSizeId) || FONT_SIZES[1];

    const root = document.documentElement;
    root.dataset.theme = activeTheme.id;
    root.dataset.themeMode = activeTheme.mode;
    root.style.colorScheme = activeTheme.mode;

    for (const [cssVar, value] of Object.entries(activeTheme.vars)) {
      root.style.setProperty(cssVar, value);
    }

    if (activeFont.ui) {
      root.style.setProperty('--font-ui', activeFont.ui);
    }
    if (activeFont.heading) {
      root.style.setProperty('--font-heading', activeFont.heading);
    }
    root.style.setProperty('--font-size-base', activeSize.px);

    writeStored(STORAGE_KEYS.theme, activeTheme.id);
    writeStored(STORAGE_KEYS.font, activeFont.id);
    writeStored(STORAGE_KEYS.fontSize, activeSize.id);
  }, [themeId, fontId, fontSizeId]);

  useEffect(() => {
    writeStored(STORAGE_KEYS.ttsVoice, ttsVoiceId);
    writeStored(STORAGE_KEYS.ttsRate, ttsRate);
    writeStored(STORAGE_KEYS.sttLanguage, sttLanguage);
    writeStored(STORAGE_KEYS.imageModel, imageModelId);
    writeStored(STORAGE_KEYS.imageRatio, imageRatioId);
  }, [ttsVoiceId, ttsRate, sttLanguage, imageModelId, imageRatioId]);

  const loadThreads = useCallback(async (query = '') => {
    try {
      const list = await fetchThreads(query);
      setThreads(list);
    } catch {
      // keep existing threads if transient network failure
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const [healthRes, modelsRes, threadsRes] = await Promise.allSettled([
        fetchHealth(),
        fetchModels(),
        fetchThreads(''),
      ]);
      if (!active) return;

      if (healthRes.status === 'fulfilled') setHealth(healthRes.value);
      if (modelsRes.status === 'fulfilled') {
        const available = modelsRes.value;
        setModels(available);
        const def = available.find((m) => m.is_default) || available[0];
        if (def) setSelectedModelKey(`${def.provider}::${def.model}`);
      }
      if (threadsRes.status === 'fulfilled') setThreads(threadsRes.value);
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadThreads(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, loadThreads]);

  const selectedModel = (() => {
    if (!selectedModelKey) return models[0] || null;
    const [provider, model] = selectedModelKey.split('::');
    return models.find((m) => m.provider === provider && m.model === model) || models[0] || null;
  })();

  const startNewChat = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setActiveSection('chat');
    setIsStreaming(false);
    setStreamError('');
    setActiveThreadId(null);
    setMessages([]);
    setSidebarOpen(false);
  }, []);

  const startNewImage = useCallback(() => {
    setActiveSection('image');
    setActiveImageThreadId(null);
    setImageGallery([]);
    setSidebarOpen(false);
  }, []);

  const upsertThreadSummary = useCallback((detail) => {
    const summary = toThreadSummary(detail);
    setThreads((prev) => [
      summary,
      ...prev.filter((t) => t.thread_id !== summary.thread_id),
    ]);
  }, []);

  const selectThread = useCallback(
    async (threadId, kindHint = null) => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      setIsStreaming(false);
      setStreamError('');
      setSidebarOpen(false);

      if (kindHint === 'image') {
        setActiveSection('image');
        setActiveImageThreadId(threadId);
        const cachedGallery = imageThreadCacheRef.current.get(threadId);
        if (cachedGallery) {
          setImageGallery(cachedGallery);
          setIsLoadingImageThread(false);
          return;
        }
        setIsLoadingImageThread(true);
      } else {
        setActiveSection('chat');
        setActiveThreadId(threadId);
        setIsLoadingThread(true);
      }

      try {
        const detail = await fetchThreadDetail(threadId);
        if (detail.kind === 'image') {
          const stableGallery = mergeServerImagesWithUiKeys(detail.images || []);
          imageThreadCacheRef.current.set(detail.thread_id, stableGallery);
          setActiveSection('image');
          setActiveImageThreadId(detail.thread_id);
          setImageGallery(stableGallery);
        } else {
          setActiveSection('chat');
          setActiveThreadId(detail.thread_id);
          setMessages(detail.messages || []);
        }
      } catch (err) {
        setStreamError(err.message || 'Failed to load history item.');
      } finally {
        setIsLoadingThread(false);
        setIsLoadingImageThread(false);
      }
    },
    []
  );

  const recordGeneratedImage = useCallback(
    async (result) => {
      const uiKey = `img-ui-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const optimisticItem = {
        ...result,
        id: uiKey,
        _uiKey: uiKey,
      };
      const optimisticGallery = [optimisticItem, ...imageGalleryRef.current];
      setImageGallery(optimisticGallery);
      setIsSavingImage(true);

      try {
        const saved = await saveImageHistory({
          threadId: activeImageThreadId,
          prompt: result.prompt,
          src: result.src,
          thumbnail: result.thumbnail,
          model: result.model,
          modelLabel: result.modelLabel,
          ratio: result.ratio,
        });

        if (saved?.thread_id) {
          const stableGallery = mergeServerImagesWithUiKeys(
            saved.images || [],
            optimisticGallery,
            uiKey
          );
          imageThreadCacheRef.current.set(saved.thread_id, stableGallery);
          setActiveImageThreadId(saved.thread_id);
          setImageGallery(stableGallery);
          if (searchQuery.trim()) {
            await loadThreads(searchQuery);
          } else {
            upsertThreadSummary(saved);
          }
        }
        return saved;
      } finally {
        setIsSavingImage(false);
      }
    },
    [activeImageThreadId, loadThreads, searchQuery, upsertThreadSummary]
  );

  const removeImageItem = useCallback(
    async (imageId) => {
      const targetThreadId = activeImageThreadId;
      const previousGallery = imageGalleryRef.current;
      const optimisticRemaining = previousGallery.filter(
        (img) => (img.id || img._uiKey) !== imageId
      );
      setImageGallery(optimisticRemaining);

      if (!targetThreadId || String(imageId).startsWith('img-ui-')) {
        if (targetThreadId && optimisticRemaining.length > 0) {
          imageThreadCacheRef.current.set(targetThreadId, optimisticRemaining);
        }
        return;
      }

      try {
        const res = await deleteImageFromHistory(targetThreadId, imageId);
        if (res?.deleted_thread) {
          imageThreadCacheRef.current.delete(targetThreadId);
          setActiveImageThreadId((curr) => (curr === targetThreadId ? null : curr));
          setThreads((prev) => prev.filter((t) => t.thread_id !== targetThreadId));
        } else if (res?.thread) {
          const stableGallery = mergeServerImagesWithUiKeys(
            res.thread.images || [],
            optimisticRemaining
          );
          imageThreadCacheRef.current.set(targetThreadId, stableGallery);
          setImageGallery(stableGallery);
          upsertThreadSummary(res.thread);
        }
      } catch (err) {
        setImageGallery(previousGallery);
        throw err;
      }
    },
    [activeImageThreadId, upsertThreadSummary]
  );

  const runStreamTurn = useCallback(
    async ({ prompt, targetThreadId, regenerate = false }) => {
      const assistantTempId = `stream-${Date.now()}`;
      const provider = selectedModel?.provider;
      const model = selectedModel?.model;

      setStreamError('');
      setIsStreaming(true);

      setMessages((prev) => {
        const next = [...prev];
        if (regenerate) {
          while (next.length > 0 && next[next.length - 1].role === 'assistant') {
            next.pop();
          }
        } else {
          next.push({
            id: `user-${Date.now()}`,
            role: 'user',
            content: prompt,
            created_at: new Date().toISOString(),
          });
        }
        next.push({
          id: assistantTempId,
          role: 'assistant',
          content: '',
          provider,
          model,
          isStreaming: true,
          created_at: new Date().toISOString(),
        });
        return next;
      });

      const controller = new AbortController();
      abortRef.current = controller;
      let resolvedThreadId = targetThreadId;

      try {
        await streamChat({
          threadId: targetThreadId,
          message: prompt,
          provider,
          model,
          regenerate,
          signal: controller.signal,
          onMeta: (meta) => {
            resolvedThreadId = meta.thread_id;
            setActiveThreadId(meta.thread_id);
          },
          onDelta: (delta) => {
            const chunk = delta.content || '';
            if (!chunk) return;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantTempId ? { ...m, content: m.content + chunk } : m
              )
            );
          },
          onDone: (done) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantTempId
                  ? {
                      ...m,
                      id: done.message_id || m.id,
                      content: done.content || m.content,
                      isStreaming: false,
                    }
                  : m
              )
            );
          },
          onError: (errData) => {
            setStreamError(errData.detail || 'The AI provider failed to respond.');
          },
        });
      } catch (err) {
        if (err.name !== 'AbortError') {
          setStreamError(err.message || 'Streaming interrupted.');
        }
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
        setMessages((prev) =>
          prev
            .map((m) => (m.id === assistantTempId ? { ...m, isStreaming: false } : m))
            .filter((m) => !(m.id === assistantTempId && !m.content.trim()))
        );
        if (resolvedThreadId) {
          await loadThreads(searchQuery);
        }
      }
    },
    [selectedModel, searchQuery, loadThreads]
  );

  const sendMessage = useCallback(
    async (rawText) => {
      const prompt = rawText.trim();
      if (!prompt || isStreaming) return;
      await runStreamTurn({ prompt, targetThreadId: activeThreadId, regenerate: false });
    },
    [activeThreadId, isStreaming, runStreamTurn]
  );

  const stopStreaming = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const regenerateLast = useCallback(async () => {
    if (isStreaming) return;
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    await runStreamTurn({
      prompt: lastUser.content,
      targetThreadId: activeThreadId,
      regenerate: true,
    });
  }, [activeThreadId, isStreaming, messages, runStreamTurn]);

  const renameThreadTitle = useCallback(async (threadId, newTitle) => {
    const updated = await renameThread(threadId, newTitle);
    setThreads((prev) =>
      prev.map((t) => (t.thread_id === threadId ? { ...t, title: updated.title } : t))
    );
  }, []);

  const removeThread = useCallback(
    async (threadId) => {
      await deleteThread(threadId);
      imageThreadCacheRef.current.delete(threadId);
      setThreads((prev) => prev.filter((t) => t.thread_id !== threadId));
      if (activeThreadId === threadId) {
        setActiveThreadId(null);
        setMessages([]);
      }
      if (activeImageThreadId === threadId) {
        setActiveImageThreadId(null);
        setImageGallery([]);
      }
    },
    [activeThreadId, activeImageThreadId]
  );

  return {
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
    selectedModel,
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
  };
}
