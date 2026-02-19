// Imports Node's HTTP module to build API server
import http from 'node:http';
// Imports contacts route dispatcher 
import { handleContactsRoutes } from './routes/contactsRoutes.js';
// Imports JSON response helper 
import { sendJson } from './lib/http.js';

// Fresh server instance
export function createApp() {
  // Creates HTTP server - routes incoming request
  return http.createServer((req, res) => {
    // Parses request URL once 
    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost:8080'}`);
    // Value for route handling - defaults to GET 
    const method = req.method || 'GET';
    const pathname = requestUrl.pathname;

    (async () => {
      // Route dispatch for contacts resource
      const handled = await handleContactsRoutes(req, res, requestUrl, method, pathname);

      // Stops processing if route already handled response
      if (handled) {
        return;
      }

      // Returns JSON 404 for undefined route 
      if (method && pathname) {
        sendJson(res, 404, { message: 'Route not found.' });
        return;
      }

      // Returns bad request fallback - requests missing method/path
      sendJson(res, 400, { message: 'Invalid request.' });
    })().catch((error) => {
      // Generic server failure for unexpected runtime errors
      sendJson(res, 500, { message: error.message });
    });
  });
}
