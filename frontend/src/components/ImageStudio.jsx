import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { IMAGE_MODELS, IMAGE_RATIOS } from '../themes';
import { generateImageWithPuter } from '../api/puterClient';

function inferDownloadExt(src) {
  if (typeof src !== 'string') return 'png';
  if (src.startsWith('data:image/webp')) return 'webp';
  if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) return 'jpg';
  return 'png';
}

export function ImageStudio({
  imageModelId,
  onSelectImageModel,
  imageRatioId,
  onSelectImageRatio,
  gallery: controlledGallery,
  isLoadingHistory = false,
  isSavingHistory = false,
  onImageGenerated,
  onDeleteImage,
  onShareImage,
}) {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [localGallery, setLocalGallery] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const gallery = controlledGallery ?? localGallery;

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (isGenerating || !prompt.trim()) return;

    setIsGenerating(true);
    setError('');
    try {
      const result = await generateImageWithPuter({
        prompt,
        model: imageModelId,
        ratioId: imageRatioId,
      });
      setPrompt('');
      setIsGenerating(false);
      if (onImageGenerated) {
        await onImageGenerated(result);
      } else {
        setLocalGallery((prev) => [result, ...prev]);
      }
    } catch (err) {
      setError(err?.message || 'Image generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDelete = async (imageId) => {
    if (!imageId || deletingId === imageId) return;
    setError('');
    if (onDeleteImage) {
      setDeletingId(imageId);
      try {
        await onDeleteImage(imageId);
      } catch (err) {
        setError(err?.message || 'Could not delete image.');
      } finally {
        setDeletingId((curr) => (curr === imageId ? null : curr));
      }
    } else {
      setLocalGallery((prev) => prev.filter((item) => (item._uiKey || item.id) !== imageId));
    }
  };

  const handleCopyPrompt = async (key, fullPrompt) => {
    try {
      await navigator.clipboard.writeText(fullPrompt);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const selectedModel = IMAGE_MODELS.find((m) => m.id === imageModelId) || IMAGE_MODELS[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Image Studio</h1>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                Generate images from prompts and revisit creations anytime from sidebar history.
              </p>
            </div>
            {isSavingHistory && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: 'var(--border-subtle)',
                  borderRadius: 'var(--radius-control)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Loader2 className="h-3 w-3 animate-spin" style={{ color: 'var(--accent)' }} aria-hidden="true" />
                <span>Saving to history...</span>
              </span>
            )}
          </div>

          <form
            onSubmit={handleGenerate}
            className="space-y-3 p-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderWidth: 'var(--border-width)',
              borderStyle: 'solid',
              borderColor: 'var(--border-strong)',
              borderRadius: 'var(--radius-card)',
              boxShadow: 'var(--shadow-card)',
              backdropFilter: 'blur(var(--surface-blur))',
            }}
          >
            <label htmlFor="image-prompt-input" className="sr-only">
              Image prompt
            </label>
            <textarea
              id="image-prompt-input"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image you want to create..."
              className="no-focus-ring w-full resize-y bg-transparent text-sm outline-none"
              style={{ color: 'var(--text-primary)' }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Image model"
                  value={imageModelId}
                  onChange={(e) => onSelectImageModel(e.target.value)}
                  disabled={isGenerating}
                  className="cursor-pointer px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderWidth: 'var(--border-width)',
                    borderStyle: 'solid',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {IMAGE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Aspect ratio"
                  value={imageRatioId}
                  onChange={(e) => onSelectImageRatio(e.target.value)}
                  disabled={isGenerating || !selectedModel.supportsRatio}
                  className="cursor-pointer px-2.5 py-1.5 text-xs outline-none disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderWidth: 'var(--border-width)',
                    borderStyle: 'solid',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {IMAGE_RATIOS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={isGenerating || !prompt.trim()}
                className="flex cursor-pointer items-center gap-1.5 px-4 py-2 text-xs font-semibold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Generate Image</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--danger)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" style={{ color: 'var(--danger)' }} aria-hidden="true" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                aria-label="Dismiss image error"
                className="cursor-pointer p-0.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {isGenerating && (
            <div
              role="status"
              aria-label="Generating image"
              className="flex h-64 items-center justify-center animate-pulse"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Creating your image with {selectedModel.label}...
              </span>
            </div>
          )}

          {isLoadingHistory ? (
            <div
              role="status"
              aria-label="Loading image history"
              className="flex h-64 items-center justify-center animate-pulse"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Loading saved image history...
              </span>
            </div>
          ) : gallery.length === 0 && !isGenerating ? (
            <div
              className="flex flex-col items-center justify-center py-14 text-center"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderWidth: 'var(--border-width)',
                borderStyle: 'solid',
                borderColor: 'var(--border-subtle)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <ImageIcon className="h-8 w-8 opacity-60" style={{ color: 'var(--accent)' }} aria-hidden="true" />
              <p className="mt-3 text-sm font-medium">No images generated yet</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
                Enter a prompt above to create and save an image to your history.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {gallery.map((item, idx) => {
                const itemKey = item._uiKey || item.id || `${item.createdAt || item.created_at}-${idx}`;
                const targetDeleteId = item.id || item._uiKey;
                const modelLabel = item.modelLabel || item.model_label || item.model;
                const fileExt = inferDownloadExt(item.src);
                return (
                  <figure
                    key={itemKey}
                    className="flex flex-col overflow-hidden"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderWidth: 'var(--border-width)',
                      borderStyle: 'solid',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: 'var(--radius-card)',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    <img
                      src={item.src}
                      alt={item.prompt}
                      loading="lazy"
                      decoding="async"
                      className="h-64 w-full object-cover"
                    />
                    <figcaption className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                      <p className="max-h-36 overflow-y-auto whitespace-pre-wrap break-words text-xs font-medium leading-relaxed">
                        {item.prompt}
                      </p>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                          {modelLabel} · {item.ratio}
                        </p>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyPrompt(itemKey, item.prompt)}
                            aria-label={`Copy prompt ${idx + 1}`}
                            title="Copy full prompt"
                            className="cursor-pointer p-1.5"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderWidth: 'var(--border-width)',
                              borderStyle: 'solid',
                              borderColor: 'var(--border-strong)',
                              borderRadius: 'var(--radius-control)',
                              color: copiedId === itemKey ? 'var(--accent)' : 'var(--text-primary)',
                            }}
                          >
                            {copiedId === itemKey ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => setPrompt(item.prompt)}
                            aria-label={`Reuse prompt ${idx + 1}`}
                            title="Reuse prompt"
                            className="cursor-pointer p-1.5"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderWidth: 'var(--border-width)',
                              borderStyle: 'solid',
                              borderColor: 'var(--border-strong)',
                              borderRadius: 'var(--radius-control)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          <a
                            href={item.src}
                            download={`image-${idx + 1}.${fileExt}`}
                            aria-label={`Download image ${idx + 1}`}
                            title="Download image"
                            className="p-1.5"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderWidth: 'var(--border-width)',
                              borderStyle: 'solid',
                              borderColor: 'var(--border-strong)',
                              borderRadius: 'var(--radius-control)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>

                          {onShareImage && (
                            <button
                              type="button"
                              onClick={() => onShareImage(item, idx)}
                              disabled={isSavingHistory && String(item.id || '').startsWith('img-ui-')}
                              aria-label={`Share image ${idx + 1}`}
                              title="Share image"
                              className="cursor-pointer p-1.5 transition-opacity disabled:opacity-50"
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderWidth: 'var(--border-width)',
                                borderStyle: 'solid',
                                borderColor: 'var(--border-strong)',
                                borderRadius: 'var(--radius-control)',
                                color: 'var(--text-primary)',
                              }}
                            >
                              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDelete(targetDeleteId)}
                            disabled={deletingId === targetDeleteId}
                            aria-label={`Delete image ${idx + 1}`}
                            title="Delete image"
                            className="cursor-pointer p-1.5 transition-opacity disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderWidth: 'var(--border-width)',
                              borderStyle: 'solid',
                              borderColor: 'var(--border-strong)',
                              borderRadius: 'var(--radius-control)',
                              color: 'var(--danger)',
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
