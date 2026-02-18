// Imports HTTP module to create server
import http from 'node:http';

// ---------------------------------------------
// Export function tests isolated server instances 
export function createApp() {
  // Configured HTTP server handles incoming request & sends response
  return http.createServer((req, res) => {
    // Reads path names & parameters
    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost:8080'}`);

    // Requests are clearly named variables for route matching
    const method = req.method || 'GET';
    const pathname = requestUrl.pathname;

// ---------------------------------------------
// Route placeholders - added later 
// ---------------------------------------------

    // For now - returns JSON 404 response for unknown routes
    if (method && pathname) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'Route not found.' }));
      return;
    }

    // Fallback for unexpected incomplete requests - method/path data.
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ message: 'Invalid request.' }));
  });
}
