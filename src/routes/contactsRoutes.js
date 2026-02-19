// Imports contacts controller handlers 
import {
  getContactsIndex,
  postContacts,
  getContactById,
  putContactById,
  deleteContactById,
} from '../controllers/contactsController.js';

// Handles contacts route matching and dispatch
export async function handleContactsRoutes(req, res, requestUrl, method, pathname) {
  // GET /v1/contacts
  if (method === 'GET' && pathname === '/v1/contacts') {
    getContactsIndex(req, res, requestUrl);
    return true;
  }

  // POST /v1/contacts
  if (method === 'POST' && pathname === '/v1/contacts') {
    await postContacts(req, res);
    return true;
  }

  // GET /v1/contacts/:id
  if (method === 'GET' && pathname.startsWith('/v1/contacts/')) {
    getContactById(res, pathname);
    return true;
  }

  // PUT /v1/contacts/:id
  if (method === 'PUT' && pathname.startsWith('/v1/contacts/')) {
    await putContactById(req, res, pathname);
    return true;
  }

  // DELETE /v1/contacts/:id
  if (method === 'DELETE' && pathname.startsWith('/v1/contacts/')) {
    deleteContactById(res, pathname);
    return true;
  }

  // Route not handled in contacts routes
  return false;
}
