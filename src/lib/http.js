// ================================
// ======== Status Codes ==========
// ================================
// Sends JSON response with a status code and optional custom headers
export function sendJson(res, statusCode, payload, headers = {}) {
  // Sets content type and endpoint-specific headers
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    ...headers,
  });

  // Sends the JSON response body
  res.end(JSON.stringify(payload));
}

// ==============================
// ===== Body JSON Parser =======
// ==============================
export function readJsonBody(req) {
  // Collect request chunks and parse JSON body
  return new Promise((resolve, reject) => {
    let raw = '';

    req.on('data', (chunk) => {
      raw += chunk;
    });

    req.on('end', () => {
      // Empty body defaults to empty object
      if (!raw.trim()) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(raw));
      } catch (_error) {
        // Invalid JSON payload - throws 400
        const error = new Error('Request body must be valid JSON.');
        error.statusCode = 400;
        reject(error);
      }
    });

    req.on('error', (error) => {
      reject(error);
    });
  });
}

// ===================================
// ===== Contact ID Parser ===========
// ===================================
export function parseContactIdFromPath(pathname) {
  // Matches only routes shaped like /v1/contacts/:id
  const match = pathname.match(/^\/v1\/contacts\/([^/]+)$/);

  // Returns null when route pattern does not match
  if (!match) {
    return null;
  }

  // Id segment from URL pulled
  const rawId = match[1];

  // Rejects non-numeric id values with 400 error
  if (!/^\d+$/.test(rawId)) {
    const error = new Error('Contact id must be an integer.');
    error.statusCode = 400;
    throw error;
  }

  // Returns numeric id/model 
  return Number(rawId);
}
