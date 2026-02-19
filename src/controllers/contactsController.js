// Imports ASL package as a default object 
import asl from '@jworkman-fs/asl';
// Imports HTTP helpers 
import { sendJson, readJsonBody, parseContactIdFromPath } from '../lib/http.js';

// Pulls required ASL helpers 
const { ContactModel, filterContacts, sortContacts, Pager } = asl;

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

// ===========================================
// ===== Duplicate Email Guards ==============
// ===========================================
function checkUniqueEmailForCreate(contact) {
  // Skip duplicate checks if email not provided
  if (!contact || typeof contact.email === 'undefined') {
    return;
  }

  // Checks if email already exists
  const hasDuplicate = ContactModel.index().some((existing) => existing.email === contact.email);

  // Throws validation-style 400 if duplicate found
  if (hasDuplicate) {
    const error = new Error('A contact with the same email already exists.');
    error.statusCode = 400;
    throw error;
  }
}

function checkUniqueEmailForUpdate(id, contact) {
  // Skip duplicate checks if email was not provided
  if (!contact || typeof contact.email === 'undefined') {
    return;
  }

  // Checks for duplicates - excludes current contact id
  const hasDuplicate = ContactModel
    .index()
    .some((existing) => existing.email === contact.email && existing.id !== Number(id));

  // Throws validation-style 400 if duplicate found
  if (hasDuplicate) {
    const error = new Error('A contact with the same email already exists.');
    error.statusCode = 400;
    throw error;
  }
}

// =================================
// ==== Handles GET/index route ====
// =================================
export function getContactsIndex(req, res, requestUrl) {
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

    // Range error if page is outside available pages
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
export async function postContacts(req, res) {
  try {
    // Parse JSON request body
    const body = await readJsonBody(req);
    // Check duplicate email before create
    checkUniqueEmailForCreate(body);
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
}

// =====================================
// ==== Handles GET/:id route ==========
// =====================================
export function getContactById(res, pathname) {
  try {
    // Parse and validate contact id from path
    const id = parseContactIdFromPath(pathname);

    // Route mismatch fallback for invalid paths
    if (id === null) {
      return sendJson(res, 404, { message: 'Route not found.' });
    }

    // Load one contact by id
    const contact = ContactModel.show(id);
    // Return selected contact payload
    return sendJson(res, 200, contact);
  } catch (error) {
    // Reject invalid id format
    if (error.statusCode === 400) {
      return sendJson(res, 400, { message: error.message });
    }

    // Contact missing in data source
    if (error.name === 'ContactNotFoundError') {
      return sendJson(res, 404, { message: error.message });
    }

    // Generic server failure for unexpected runtime errors
    return sendJson(res, 500, { message: error.message });
  }
}

// =====================================
// ==== Handles PUT/:id route ==========
// =====================================
export async function putContactById(req, res, pathname) {
  try {
    // Parse and validate contact id from path
    const id = parseContactIdFromPath(pathname);

    // Route mismatch fallback for invalid paths
    if (id === null) {
      return sendJson(res, 404, { message: 'Route not found.' });
    }

    // Parse JSON payload for full contact update
    const body = await readJsonBody(req);
    // Enforce unique email constraint before model update
    checkUniqueEmailForUpdate(id, body);
    // Update contact in ASL model
    ContactModel.update(id, body);

    // Redirect to show endpoint for updated contact
    return sendJson(res, 303, { message: 'Contact updated.' }, {
      Location: `/v1/contacts/${id}`,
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
      error.name === 'InvalidContactResourceError'
    ) {
      return sendJson(res, 400, { message: error.message });
    }

    // Contact missing in data source
    if (error.name === 'ContactNotFoundError') {
      return sendJson(res, 404, { message: error.message });
    }

    // Generic server failure for unexpected runtime errors
    return sendJson(res, 500, { message: error.message });
  }
}

// ========================================
// ==== Handles DELETE/:id route ==========
// ========================================
export function deleteContactById(res, pathname) {
  try {
    // Parse and validate contact id from path
    const id = parseContactIdFromPath(pathname);

    // Route mismatch fallback for invalid paths
    if (id === null) {
      return sendJson(res, 404, { message: 'Route not found.' });
    }

    // Remove contact in ASL model
    ContactModel.remove(id);

    // Redirect to index after successful delete
    return sendJson(res, 303, { message: 'Contact deleted.' }, {
      Location: '/v1/contacts',
    });
  } catch (error) {
    // Reject invalid id format
    if (error.statusCode === 400) {
      return sendJson(res, 400, { message: error.message });
    }

    // Contact missing in data source
    if (error.name === 'ContactNotFoundError') {
      return sendJson(res, 404, { message: error.message });
    }

    // Generic server failure for unexpected runtime errors
    return sendJson(res, 500, { message: error.message });
  }
}
