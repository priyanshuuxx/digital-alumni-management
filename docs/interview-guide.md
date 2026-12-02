# System design and interview guide

## Architecture

The local application uses a React and Vite client, an Express API, and MongoDB through Mongoose. The browser holds only UI state. An HTTP-only signed session cookie identifies the account; the API reloads that account and performs role, ownership, verification, suspension, and relationship checks before each protected action.

One `Institution` document configures a single installation. Its name, logo, contact information, departments, programs, batches, and verification policies are fetched by the public registration experience and by the administrator settings screen. No tenant routing, subscription logic, cloud service, or institution-specific branding is included.

## Core data relationships

- `User` is the canonical login, verification, profile, and preference record.
- `Alumni` is the independently manageable directory record. It may exist before a graduate registers.
- `Connection`, `Conversation`, `MentorshipRequest`, `ReferralRequest`, `Opportunity`, and `Event` reference user IDs and enforce their own ownership rules.
- `PrivateDocument` stores a bounded PDF with server-side authorization. It is never exposed as a public URL.

## Matching and conflict controls

Mentor results are deterministic, explainable scores. Shared skills contribute 40 points, interests 30, requested topics 15, department 10, and an available slot 5. Inputs are normalized before comparison, and the response returns the matching evidence instead of claiming an AI recommendation.

Mentorship scheduling validates a future time, optional HTTPS meeting URL, participant access, and existing reservations. Partial unique indexes protect a mentor or requester from holding the same scheduled time twice. Referral state transitions are role-scoped and retain a short status history. Workplace visits use an atomic capacity predicate so two concurrent reservations cannot overbook the visit.

## Security decisions

- Password hashes use bcrypt. Sessions contain a signed account ID and session version, so password changes and suspensions invalidate old sessions.
- API validation bounds strings, IDs, pagination, uploads, and JSON payloads. CSV import accepts at most 500 rows and previews without writes.
- The mail service accepts only a local SMTP sink in this local-development project. MongoDB startup rejects non-local connection hosts.
- Blocking removes existing connections and prevents new requests and messages in either direction.
- Administrator mutations are recorded in a minimal audit log without passwords, tokens, or file contents.

## Complexity and scalability

Directory list queries are server-paginated and use indexes for email, enrollment number, department, graduation year, and common account filters. The current project deliberately favors understandable MongoDB queries for a portfolio-scale, single-institution installation. At larger scale, text search, background aggregation, object storage for documents, and an explicit notification collection would be natural next steps.

## Demo walkthrough

1. Configure a fictional institution in Institution settings.
2. Register a student and an alumnus using any valid email addresses, then approve the alumnus.
3. Populate career details, offer mentorship, create a workplace visit, and let the student reserve a place.
4. Import a small CSV using preview first, show the audit history, then explain that all data and tests run locally.
