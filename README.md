# Contacts API

RESTful API for managing a contacts resource, built with Node.js.  
Designed for testing endpoints.

---

## Description

A small RESTful API that allows users to:

- Create, Read, Update, Delete (CRUD) contacts
- Filter and sort contacts
- Pass automated tests

The project is containerized using Docker for easy setup and consistent environment.

---

## Implementation Notes

- Implemented filtering, sorting, and pagination using public exports from `@jworkman-fs/asl` (`ContactModel`, `filterContacts`, `sortContacts`, and `Pager`).
- Followed the assignment-required request flow for the contacts resource: Filtering -> Sorting -> Pagination.
- Reviewed the package's included test expectations to confirm route and response compatibility with assignment checks.

---

### Prerequisites

- [Docker](https://www.docker.com/get-started)
- Node.js v18 (inside container)
- npm (inside container)
- Git

---

### Running the API
-Inside the container shell:
```bash
npm start
```
-The API will run on:
[contacts-api](http://localhost:8080/contacts)

---

### Testing
- The test script will check CRUD, sorting, filtering, headers, and endpoint compliance with the API specification.

---

### AI Disclosure
Parts of this README and supporting instructions were generated with the assistance of AI (ChatGPT/Codex) to streamline documentation and clarify setup instructions. Final project code and testing were written and executed by the developer.
