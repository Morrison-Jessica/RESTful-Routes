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
[contacts-api](http://localhost:8080/v1/contacts)

---

### Testing
- Copy the assignment test script into this project:
```bash
docker compose exec contacts-api wdv-cli asl contacts-book setup:tests
```
- Run the tests:
```bash
docker compose exec contacts-api npx jest
```
- The test script checks CRUD, sorting, filtering, headers, and endpoint compliance.

---

## Validation

Date: 2026-02-18  
Environment: Docker (`node:18`, service `contacts-api`)

### Commands Run
```bash
docker compose up -d
docker compose exec contacts-api wdv-cli asl contacts-book setup:tests
docker compose exec contacts-api npx jest
```

### Results Summary
- `GET /v1/contacts` -> 200 (default 10 results)
- `GET /v1/contacts?sort=nope&direction=asc` -> 400
- `GET /v1/contacts?page=9999&limit=10` -> 416
- `GET /v1/contacts/11` -> 200
- `GET /v1/contacts/abc` -> 400
- `GET /v1/contacts/99999` -> 404
- `POST /v1/contacts` (valid JSON) -> 303 + `Location`
- `POST /v1/contacts` (invalid JSON) -> 400
- `POST /v1/contacts` (duplicate email) -> 400
- `PUT /v1/contacts/:id` (valid) -> 303 + `Location`
- `PUT /v1/contacts/abc` -> 400
- `PUT /v1/contacts/99999` -> 404
- `DELETE /v1/contacts/:id` (existing) -> 303 + `Location: /v1/contacts`
- `DELETE /v1/contacts/abc` -> 400
- `DELETE /v1/contacts/99999` -> 404

### contacts.test.js Compatibility Checks
- Sorting ID expectations: PASS
- Filtering ID expectations: PASS
- Pagination length checks (`limit=5`, `limit=7`): PASS

---

### AI Disclosure
Parts of this README and supporting instructions were generated with the assistance of AI (ChatGPT/Codex) to streamline documentation and clarify setup instructions. Final project code and testing were written and executed by the developer.
