const jsonHeaders = { 'Content-Type': 'application/json' };

async function request(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { ...jsonHeaders, ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  health: () => request('/api/health'),
  bootstrap: () => request('/api/bootstrap'),
  face: (body) => request('/api/session/face', { method: 'POST', body }),
  chat: (body) => request('/api/chat', { method: 'POST', body }),
  addToCart: (body) => request('/api/cart/add', { method: 'POST', body }),
  confirmHitl: (body) => request('/api/hitl/confirm', { method: 'POST', body }),
  checkout: (body) => request('/api/checkout', { method: 'POST', body }),
  advanceShipping: (body) => request('/api/shipping/advance', { method: 'POST', body }),
  inspector: (sessionId) => request(`/api/inspector/${sessionId}`),
  poisonTest: (body) => request('/api/guard/poison-test', { method: 'POST', body }),
  runEval: () => request('/api/eval/run', { method: 'POST', body: {} }),
  captureFailure: (body) => request('/api/eval/capture', { method: 'POST', body }),
};
