function getGmXhr() {
  try {
    if (typeof GM_xmlhttpRequest === 'function') return GM_xmlhttpRequest;
  } catch {
    // Ignore
  }
  try {
    if (typeof globalThis.GM_xmlhttpRequest === 'function') {
      return globalThis.GM_xmlhttpRequest;
    }
  } catch {
    // Ignore
  }
  try {
    if (typeof GM === 'object' && GM !== null && typeof GM.xmlHttpRequest === 'function') {
      return GM.xmlHttpRequest.bind(GM);
    }
  } catch {
    // Ignore
  }
  return null;
}

function parseRawHeaders(raw = '') {
  const headers = new Headers();
  if (!raw || typeof raw !== 'string') return headers;
  for (const line of raw.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const name = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (name) {
      try {
        headers.append(name, value);
      } catch {
        // Ignore invalid header names/values
      }
    }
  }
  return headers;
}

function normalizeInitHeaders(initHeaders) {
  const out = {};
  if (!initHeaders) return out;
  if (initHeaders instanceof Headers) {
    for (const [k, v] of initHeaders.entries()) out[k] = v;
  } else if (Array.isArray(initHeaders)) {
    for (const [k, v] of initHeaders) out[k] = v;
  } else if (typeof initHeaders === 'object') {
    for (const [k, v] of Object.entries(initHeaders)) {
      if (v !== undefined && v !== null) out[k] = String(v);
    }
  }
  return out;
}

function isSameOriginUrl(urlStr) {
  try {
    const base = globalThis.location?.href || 'https://music.youtube.com/';
    const resolved = new URL(urlStr, base);
    if (!globalThis.location?.origin) return false;
    return resolved.origin === globalThis.location.origin;
  } catch {
    return false;
  }
}

export function createGmFetch({ nativeFetch = globalThis.fetch?.bind(globalThis) } = {}) {
  return async function gmFetch(input, init = {}) {
    const urlStr = typeof input === 'string' ? input : input?.url || String(input);

    // Keep same-origin YouTube Music requests on native fetch to preserve session cookies
    if (isSameOriginUrl(urlStr)) {
      return await nativeFetch(input, init);
    }

    const gmXhr = getGmXhr();
    if (!gmXhr) {
      return await nativeFetch(input, init);
    }

    const method = (init.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
    const headers = normalizeInitHeaders(init.headers || (typeof input === 'object' ? input?.headers : undefined));
    const signal = init.signal;

    let data = init.body;
    if (data instanceof URLSearchParams) {
      data = data.toString();
      if (!headers['Content-Type'] && !headers['content-type']) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
      }
    }

    return await new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new DOMException('The operation was aborted.', 'AbortError'));
        return;
      }

      let settled = false;
      let reqHandle = null;

      const onAbort = () => {
        if (settled) return;
        settled = true;
        try {
          reqHandle?.abort?.();
        } catch {
          // Ignore abort failure
        }
        reject(new DOMException('The operation was aborted.', 'AbortError'));
      };

      if (signal) {
        signal.addEventListener('abort', onAbort, { once: true });
      }

      const cleanup = () => {
        if (signal) signal.removeEventListener('abort', onAbort);
      };

      try {
        reqHandle = gmXhr({
          method,
          url: urlStr,
          headers,
          data,
          responseType: 'arraybuffer',
          anonymous: init.credentials === 'omit',
          onload(res) {
            if (settled) return;
            settled = true;
            cleanup();

            const status = typeof res.status === 'number' && res.status > 0 ? res.status : 200;
            const statusText = res.statusText || '';
            const resHeaders = parseRawHeaders(res.responseHeaders || '');

            let bodyBuffer;
            if (res.response instanceof ArrayBuffer) {
              bodyBuffer = res.response;
            } else if (ArrayBuffer.isView(res.response)) {
              bodyBuffer = res.response.buffer.slice(
                res.response.byteOffset,
                res.response.byteOffset + res.response.byteLength,
              );
            } else {
              const text = typeof res.responseText === 'string' ? res.responseText : '';
              bodyBuffer = new TextEncoder().encode(text).buffer;
            }

            // Status codes like 204/304 cannot carry a body in Fetch Response constructor
            const nullBodyStatus = status === 204 || status === 205 || status === 304;
            const response = new Response(nullBodyStatus ? null : bodyBuffer, {
              status,
              statusText,
              headers: resHeaders,
            });

            try {
              Object.defineProperty(response, 'url', {
                value: res.finalUrl || urlStr,
              });
            } catch {
              // Ignore read-only url property
            }

            resolve(response);
          },
          onerror(err) {
            if (settled) return;
            settled = true;
            cleanup();
            reject(new TypeError(err?.error || err?.statusText || 'Network request failed'));
          },
          ontimeout() {
            if (settled) return;
            settled = true;
            cleanup();
            reject(new TypeError('Network request timed out'));
          },
          onabort() {
            if (settled) return;
            settled = true;
            cleanup();
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          },
        });
      } catch (err) {
        if (!settled) {
          settled = true;
          cleanup();
          reject(err);
        }
      }
    });
  };
}
