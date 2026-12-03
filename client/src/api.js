const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK' } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// `retries` is only set for requests that are safe to repeat on the server.
async function request(path, { method = 'GET', json, body, headers = {}, timeoutMs = 20000, retries = 0 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      let response;
      try {
        response = await fetch(`/api${path}`, {
          method,
          headers: json ? { 'Content-Type': 'application/json', ...headers } : headers,
          body: json ? JSON.stringify(json) : body,
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (cause) {
        throw new ApiError(cause.name === 'TimeoutError'
          ? 'The server took too long to respond. Please retry.'
          : 'Cannot reach the server. Check your internet connection and retry.');
      }
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) {
        throw new ApiError(data?.error?.message || 'The server returned an unexpected response. Please retry.',
          { status: response.status, code: data?.error?.code || 'ERROR' });
      }
      return data;
    } catch (error) {
      const temporary = error.status === 0 || [502, 503, 504].includes(error.status);
      if (!temporary || attempt >= retries) throw error;
      await sleep(1000 * (attempt + 1));
    }
  }
}

export const api = {
  meta: () => request('/meta', { retries: 2 }),
  create: (json) => request('/sessions', { method: 'POST', json, retries: 2 }),
  session: (id) => request(`/sessions/${id}`, { retries: 2 }),
  start: (id) => request(`/sessions/${id}/start`, { method: 'POST', retries: 2 }),
  transcribe: (id, position, blob) => request(`/sessions/${id}/questions/${position}/transcribe`,
    { method: 'POST', body: blob, headers: { 'Content-Type': blob.type }, timeoutMs: 100000 }),
  saveAnswer: (id, position, json) => request(`/sessions/${id}/questions/${position}/answer`, { method: 'PUT', json, retries: 2 }),
  skip: (id, position) => request(`/sessions/${id}/questions/${position}/skip`, { method: 'POST', retries: 2 }),
  end: (id) => request(`/sessions/${id}/end`, { method: 'POST', retries: 2 }),
  evaluate: (id) => request(`/sessions/${id}/evaluate`, { method: 'POST', timeoutMs: 200000 }),
};
