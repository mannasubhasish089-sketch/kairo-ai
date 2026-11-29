export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

async function requestJson(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.detail) detail = String(errBody.detail);
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail);
  }
  if (response.status === 204) return null;
  return response.json();
}

export function fetchHealth() {
  return requestJson('/health');
}

export function fetchModels() {
  return requestJson('/models');
}

export function fetchThreads(search = '') {
  const params = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
  return requestJson(`/threads${params}`);
}

export function fetchThreadDetail(threadId) {
  return requestJson(`/threads/${encodeURIComponent(threadId)}`);
}

export function renameThread(threadId, title) {
  return requestJson(`/threads/${encodeURIComponent(threadId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  });
}

export function deleteThread(threadId) {
  return requestJson(`/threads/${encodeURIComponent(threadId)}`, {
    method: 'DELETE',
  });
}

export function saveImageHistory({
  threadId,
  prompt,
  src,
  thumbnail,
  model,
  modelLabel,
  ratio,
}) {
  return requestJson('/images/history', {
    method: 'POST',
    body: JSON.stringify({
      thread_id: threadId || null,
      prompt,
      src,
      thumbnail: thumbnail || null,
      model,
      model_label: modelLabel,
      ratio,
    }),
  });
}

export function deleteImageFromHistory(threadId, imageId) {
  return requestJson(
    `/images/history/${encodeURIComponent(threadId)}/${encodeURIComponent(imageId)}`,
    { method: 'DELETE' }
  );
}

export function createShareLink(payload) {
  return requestJson('/shares', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchSharedSnapshot(shareId) {
  return requestJson(`/shares/${encodeURIComponent(shareId)}`);
}

export function deleteShareLink(shareId, deleteToken) {
  return requestJson(`/shares/${encodeURIComponent(shareId)}`, {
    method: 'DELETE',
    headers: {
      'X-Share-Delete-Token': deleteToken,
    },
  });
}

export async function transcribeAudio(
  audioBlob,
  filename = 'recording.webm',
  language = 'auto'
) {
  const formData = new FormData();
  formData.append('file', audioBlob, filename);
  if (language && language !== 'auto') {
    formData.append('language', language);
  }

  const response = await fetch(`${API_BASE}/transcribe`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    let detail = `Transcription failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore non-JSON body
    }
    throw new Error(detail);
  }
  return response.json();
}

/**
 * Parse a single SSE event block ("event: ...\ndata: ...").
 */
export function parseSseBlock(block) {
  let event = 'message';
  const dataLines = [];
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith('event:')) {
      event = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0) return null;
  try {
    return { event, data: JSON.parse(dataLines.join('\n')) };
  } catch {
    return null;
  }
}

export async function streamChat({
  threadId,
  message,
  provider,
  model,
  regenerate = false,
  signal,
  onMeta,
  onDelta,
  onDone,
  onError,
}) {
  const response = await fetch(`${API_BASE}/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      thread_id: threadId || null,
      message,
      provider,
      model,
      regenerate,
    }),
    signal,
  });

  if (!response.ok) {
    let detail = `Stream request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  if (!response.body) {
    throw new Error('Streaming is not supported by this browser response.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatchBlock = (rawBlock) => {
    const parsed = parseSseBlock(rawBlock);
    if (!parsed) return;
    if (parsed.event === 'meta') onMeta?.(parsed.data);
    else if (parsed.event === 'delta') onDelta?.(parsed.data);
    else if (parsed.event === 'done') onDone?.(parsed.data);
    else if (parsed.event === 'error') onError?.(parsed.data);
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex;
    while ((sepIndex = buffer.search(/\r?\n\r?\n/)) !== -1) {
      const match = buffer.match(/\r?\n\r?\n/);
      const sepLength = match ? match[0].length : 2;
      const block = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + sepLength);
      if (block.trim()) dispatchBlock(block);
    }
  }

  if (buffer.trim()) {
    dispatchBlock(buffer);
  }
}
