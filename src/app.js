// Imports Node's HTTP module to build API server
import http from 'node:http';
// Imports ASL package as a default object 
import asl from '@jworkman-fs/asl';

// Pulls required ASL helpers 
const { ContactModel, filterContacts, sortContacts, Pager } = asl;


// ================================
// ======== Status Codes ==========
// ================================
// Sends JSON response with a status code and optional custom headers
function sendJson(res, statusCode, payload, headers = {}) {
  // Sets content type and endpoint-specific headers
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    ...headers,
  });

  // Sends the JSON response body
  res.end(JSON.stringify(payload));
}

// ========================================
// ======= Header-based filtering =========
// ========================================
function applyFiltering(dataset, req) {
  // Defined custom filter headers 
  const by = req.headers['x-filter-by'];
  const operator = req.headers['x-filter-operator'];
  const value = req.headers['x-filter-value'];

  // Checks if request attempted filtering 
  const hasAnyFilterHeader = Boolean(by || operator || value);
  // Checks if request has all required filter headers
  const hasAllFilterHeaders = Boolean(by && operator && value);

  // Rejects partial filter input with error message 
  if (hasAnyFilterHeader && !hasAllFilterHeaders) {
    const error = new Error('Filtering requires X-Filter-By, X-Filter-Operator, and X-Filter-Value.');
    error.statusCode = 400;
    throw error;
  }

  // Returns original data if no/partial headers 
  if (!hasAllFilterHeaders) {
    return dataset;
  }

  // Filters using ASL package params - returns results or empty array for no matches 
  return filterContacts(by, operator, value, dataset);
}

// ==========================
// ======== Sorting =========
// ==========================
function applySorting(dataset, requestUrl) {
  // Reads sort values - string
  const sort = requestUrl.searchParams.get('sort');
  const direction = requestUrl.searchParams.get('direction') || 'asc';

  // Keeps original order if no sort requested
  if (!sort) {
    return dataset;
  }

  // Validates direction - 'asc' or 'desc' - rejects invalid input with error message
  if (!['asc', 'desc'].includes(direction)) {
    const error = new Error('Invalid direction value. Allowed values are "asc" or "desc".');
    error.statusCode = 400;
    throw error;
  }

  // ASL valid sort requests else throws error
  return sortContacts(dataset, sort, direction);
}

// ==========================
// ======= Pagination =======
// ==========================
function applyPagination(dataset, requestUrl) {
  // Page/limit values 
  const page = requestUrl.searchParams.get('page') || '1';
  const limit = requestUrl.searchParams.get('limit') || '10';

  // Checks if pagination inputs are positive integers 
  if (!/^\d+$/.test(page) || !/^\d+$/.test(limit)) {
    const error = new Error('Pagination values for "page" and "limit" must be positive integers.');
    error.statusCode = 400;
    throw error;
  }

  // Handles empty datasets - no pagination errors thrown - only empty results/zero totals in headers
  if (dataset.length === 0) {
    return {
      results: [],
      headers: {
        'X-Page-Next': 1,
        'X-Page-Prev': 1,
        'X-Results-Total': 0,
        'X-Page-Total': 0,
      },
    };
  }

  // Creates pager context - valid numeric values
  const pager = new Pager(dataset, Number(page), Number(limit));

  // Returns paginated rows and headers needed for navigation 
  return {
    results: pager.results(),
    headers: {
      'X-Page-Next': pager.next(),
      'X-Page-Prev': pager.prev(),
      'X-Results-Total': pager.total,
      'X-Page-Total': pager.pages,
    },
  };
}

// ==============================
// ===== Body JSON Parser =======
// ==============================
function readJsonBody(req) {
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

// Fresh server instance
export function createApp() {
  // Creates HTTP server - routes incoming request
  return http.createServer((req, res) => {
    // Parses request URL once 
    const requestUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost:8080'}`);
    // Value for route handling - defaults to GET 
    const method = req.method || 'GET';
    const pathname = requestUrl.pathname;

    // =================================
    // ==== Handles GET/index route ====
    // =================================
    if (method === 'GET' && pathname === '/v1/contacts') {
      try {
        // Clone in-memory contacts dataset - avoid cross-request mutations
        const allContacts = [...ContactModel.index()];
        // Filtering rules - custom headers
        const filteredContacts = applyFiltering(allContacts, req);
        // Sorting rules - query params
        const sortedContacts = applySorting(filteredContacts, requestUrl);
        // Pagination after filtering and sorting
        const { results, headers } = applyPagination(sortedContacts, requestUrl);

        // Returns success response - pagination headers/current page data
        return sendJson(res, 200, results, headers);
      } catch (error) {
        // Returns bad request - input validation failures
        if (error.statusCode === 400) {
          return sendJson(res, 400, { message: error.message });
        }

        // Range error - page is outside available pages
        if (error.name === 'PagerOutOfRangeError') {
          return sendJson(res, 416, { message: error.message });
        }

        // Returns 400 for errors
        if (
          error.name === 'InvalidContactSchemaError' ||
          error.name === 'InvalidOperatorError' ||
          error.name === 'InvalidEnumError' ||
          error.name === 'PagerLimitExceededError'
        ) {
          return sendJson(res, 400, { message: error.message });
        }

        // Returns 200 for no matches
        if (error.name === 'NoContactsFoundError') {
          return sendJson(res, 200, [], {
            'X-Page-Next': 1,
            'X-Page-Prev': 1,
            'X-Results-Total': 0,
            'X-Page-Total': 0,
          });
        }

        // Generic server failure for unexpected runtime errors
        return sendJson(res, 500, { message: error.message });
      }
    }

    // ===============================
    // ==== Handles POST route =======
    // ===============================
    if (method === 'POST' && pathname === '/v1/contacts') {
      (async () => {
        try {
          // Parse JSON request body
          const body = await readJsonBody(req);
          // Create contact in ASL model
          const created = ContactModel.create(body);

          // Redirect response to new contact
          return sendJson(res, 303, { message: 'Contact created.' }, {
            Location: `/v1/contacts/${created.id}`,
          });
        } catch (error) {
          // Input validation failures
          if (error.statusCode === 400) {
            return sendJson(res, 400, { message: error.message });
          }

          // ASL contact validation errors
          if (
            error.name === 'InvalidContactSchemaError' ||
            error.name === 'InvalidContactFieldError' ||
            error.name === 'BlankContactFieldError' ||
            error.name === 'DuplicateContactResourceError' ||
            error.name === 'InvalidContactResourceError'
          ) {
            return sendJson(res, 400, { message: error.message });
          }

          // Generic server failure for unexpected runtime errors
          return sendJson(res, 500, { message: error.message });
        }
      })();
      return;
    }

    // Returns JSON 404 for undefined route 
    if (method && pathname) {
      return sendJson(res, 404, { message: 'Route not found.' });
    }

    // Returns bad request fallback - requests missing method/path
    return sendJson(res, 400, { message: 'Invalid request.' });
  });
}
