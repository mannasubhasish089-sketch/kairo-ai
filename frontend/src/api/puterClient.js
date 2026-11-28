import { IMAGE_MODELS, IMAGE_RATIOS, TTS_VOICES } from '../themes';
import { API_BASE } from './client';

let puterModulePromise = null;

async function getPuter() {
  if (!puterModulePromise) {
    puterModulePromise = import('@heyputer/puter.js').then(
      (mod) => mod.default || mod.puter || mod
    );
  }
  return puterModulePromise;
}

function formatPuterError(err, fallback) {
  if (!err) return fallback;
  if (typeof err === 'string') return err;
  const code = err.code || err?.error?.code;
  const msg = err.message || err.msg || err?.error?.msg || err?.error?.message;
  if (code === 'insufficient_funds') {
    return 'Account credits are exhausted. Please check your cloud balance to continue.';
  }
  if (code === 'auth_window_closed') {
    return 'Authentication window was closed before completing.';
  }
  if (code === 'popup_blocked') {
    return 'Popup blocked by browser. Please allow popups for this site and try again.';
  }
  return msg || fallback;
}

export async function getPuterAuthStatus() {
  try {
    const puter = await getPuter();
    const signedIn = Boolean(puter?.auth?.isSignedIn?.());
    if (!signedIn) return { signedIn: false, username: null };
    const user = await puter.auth.getUser();
    return { signedIn: true, username: user?.username || 'Cloud User' };
  } catch {
    return { signedIn: false, username: null };
  }
}

export async function signInPuter() {
  try {
    const puter = await getPuter();
    await puter.auth.signIn();
    const user = await puter.auth.getUser();
    return { signedIn: true, username: user?.username || 'Cloud User' };
  } catch (err) {
    throw new Error(formatPuterError(err, 'Failed to sign in.'));
  }
}

export async function signOutPuter() {
  try {
    const puter = await getPuter();
    await puter.auth.signOut();
    return { signedIn: false, username: null };
  } catch (err) {
    throw new Error(formatPuterError(err, 'Failed to sign out.'));
  }
}

async function createImageThumbnail(src, targetSize = 128) {
  if (!src || typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), 1500);
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        const iw = img.naturalWidth || img.width || targetSize;
        const ih = img.naturalHeight || img.height || targetSize;
        const scale = Math.max(targetSize / iw, targetSize / ih);
        const sw = iw * scale;
        const sh = ih * scale;
        ctx.drawImage(img, (targetSize - sw) / 2, (targetSize - sh) / 2, sw, sh);
        const thumb = canvas.toDataURL('image/jpeg', 0.78);
        resolve(thumb.startsWith('data:image/') ? thumb : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

async function optimizeImageForHistory(src, maxDataUriLength = 3_400_000) {
  if (!src || !src.startsWith('data:') || src.length <= maxDataUriLength) {
    return src;
  }
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return src;
  }
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(src), 2000);
    const img = new Image();
    img.onload = () => {
      clearTimeout(timer);
      try {
        const iw = img.naturalWidth || img.width || 1024;
        const ih = img.naturalHeight || img.height || 1024;
        const maxDim = 1536;
        const ratio = Math.min(1, maxDim / Math.max(iw, ih));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(iw * ratio));
        canvas.height = Math.max(1, Math.round(ih * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.9, 0.82, 0.72]) {
          const webp = canvas.toDataURL('image/webp', quality);
          if (webp.startsWith('data:image/') && webp.length <= maxDataUriLength) {
            resolve(webp);
            return;
          }
          const jpeg = canvas.toDataURL('image/jpeg', quality);
          if (jpeg.startsWith('data:image/') && jpeg.length <= maxDataUriLength) {
            resolve(jpeg);
            return;
          }
        }
        resolve(src);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(src);
    };
    img.src = src;
  });
}

export async function generateImageWithPuter({ prompt, model, ratioId }) {
  const cleanPrompt = (prompt || '').trim();
  if (!cleanPrompt) {
    throw new Error('Please enter a prompt describing the image.');
  }

  const puter = await getPuter();
  const modelSpec = IMAGE_MODELS.find((m) => m.id === model) || IMAGE_MODELS[0];
  const ratioSpec = IMAGE_RATIOS.find((r) => r.id === ratioId) || IMAGE_RATIOS[0];

  const options = { model: modelSpec.id };
  if (modelSpec.supportsRatio) {
    options.ratio = { w: ratioSpec.w, h: ratioSpec.h };
  }

  try {
    const imgElement = await puter.ai.txt2img(cleanPrompt, options);
    const rawSrc = imgElement?.src || '';
    if (!rawSrc) {
      throw new Error('No image URL was returned by the model.');
    }
    const [src, thumbnail] = await Promise.all([
      optimizeImageForHistory(rawSrc),
      createImageThumbnail(rawSrc),
    ]);
    return {
      src,
      thumbnail,
      prompt: cleanPrompt,
      model: modelSpec.id,
      modelLabel: modelSpec.label,
      ratio: ratioSpec.id,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    throw new Error(formatPuterError(err, 'Image generation failed. Please try again.'));
  }
}

export function cleanTextForSpeech(markdown) {
  return String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[#>*_~|-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function speakText({ text, voiceId = 'browser', rate = 1 }) {
  const plain = cleanTextForSpeech(text);
  if (!plain) {
    throw new Error('Nothing readable to speak.');
  }

  const voiceSpec =
    TTS_VOICES.find((v) => v.id === voiceId) ||
    TTS_VOICES.find((v) => v.id === 'browser') ||
    TTS_VOICES[0];

  if (voiceSpec.provider === 'sarvam') {
    const capped = plain.length > 2400 ? `${plain.slice(0, 2397)}...` : plain;
    const response = await fetch(`${API_BASE}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: capped,
        voice_id: voiceSpec.id,
        rate: Math.min(2, Math.max(0.5, Number(rate) || 1)),
      }),
    });

    if (!response.ok) {
      let detail = `Text-to-speech failed (${response.status})`;
      try {
        const body = await response.json();
        if (body?.detail) detail = String(body.detail);
      } catch {
        // ignore parse error
      }
      throw new Error(detail);
    }

    const blob = await response.blob();
    const audioUrl = URL.createObjectURL(blob);
    const audio = new Audio(audioUrl);
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      URL.revokeObjectURL(audioUrl);
    };

    const donePromise = new Promise((resolve, reject) => {
      audio.onended = () => {
        cleanup();
        resolve();
      };
      audio.onerror = () => {
        cleanup();
        reject(new Error('Audio playback failed.'));
      };
    });

    try {
      await audio.play();
    } catch (err) {
      cleanup();
      throw err;
    }

    return {
      stop: () => {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // ignore cleanup error
        }
        cleanup();
      },
      donePromise,
    };
  }

  if (voiceSpec.provider === 'browser') {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      throw new Error('Browser speech synthesis is unavailable. Choose another TTS voice in Settings.');
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(plain.slice(0, 4000));
    utterance.rate = Math.min(2, Math.max(0.6, Number(rate) || 1));

    const donePromise = new Promise((resolve, reject) => {
      utterance.onend = () => resolve();
      utterance.onerror = (ev) => {
        if (ev?.error === 'canceled' || ev?.error === 'interrupted') resolve();
        else reject(new Error('Browser speech playback failed.'));
      };
    });

    window.speechSynthesis.speak(utterance);
    return {
      stop: () => window.speechSynthesis.cancel(),
      donePromise,
    };
  }

  const puter = await getPuter();
  const capped = plain.length > 2950 ? `${plain.slice(0, 2947)}...` : plain;

  let audio;
  try {
    audio = await puter.ai.txt2speech(capped, voiceSpec.options);
  } catch (err) {
    throw new Error(formatPuterError(err, 'Text-to-speech failed.'));
  }

  if (!audio || typeof audio.play !== 'function') {
    throw new Error('Invalid audio output returned by text-to-speech.');
  }

  if (rate && typeof audio.playbackRate === 'number') {
    audio.playbackRate = Math.min(2, Math.max(0.6, Number(rate) || 1));
  }

  const donePromise = new Promise((resolve, reject) => {
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error('Audio playback failed.'));
  });

  await audio.play();
  return {
    stop: () => {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore cleanup error
      }
    },
    donePromise,
  };
}
