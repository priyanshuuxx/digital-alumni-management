# Phase 1 review guide

## Architecture

```mermaid
flowchart LR
    Member[Student, alumnus, or administrator] --> Client[React and React Router]
    Client --> Proxy[Same-origin API proxy]
    Proxy --> API[Express API]
    API --> Auth[Session and role middleware]
    Auth --> Routes[Account and dashboard routes]
    Routes --> Mongo[(MongoDB)]
    Routes --> Mail[Nodemailer SMTP]
```

The original app used a single dashboard and had working community modules. Phase 1 retains those modules and adds routed account screens and role-scoped dashboard data. Express builds one API router and mounts it at both `/api/v1` and the previous `/api` prefix.

## Account access and security

The React entry routes work before sign-in and after a reload. Axios sends the browser's session cookie through the SPA's origin. Express hashes credentials with bcrypt, signs the account ID and session version into an HS256 JWT, and sets an HTTP-only, SameSite=Lax cookie with a seven-day lifetime. Production sets Secure. Browser writes from other origins are rejected. The account's MongoDB record supplies the role on every protected request. Login can check the account type selected in the UI. The selected type never grants authorization.

```mermaid
sequenceDiagram
    participant Browser
    participant Express
    participant MongoDB
    Browser->>Express: POST /api/v1/auth/login
    Express->>MongoDB: Find normalized email
    MongoDB-->>Express: User record and password hash
    Express->>Express: Check bcrypt hash and sign JWT
    Express-->>Browser: HTTP-only session cookie
    Browser->>Express: GET /api/v1/dashboard
    Express->>MongoDB: Load account and check session version
    Express->>MongoDB: Query records allowed for that role
    Express-->>Browser: Dashboard data
```

- **Collections.** `users` has a unique normalized email and hides password hashes and account token fields from normal selection. A new alumni account enters pending status and creates a directory record when no record with that email exists.
- **Password reset and email verification.** Each link uses a 32-byte random value. MongoDB stores its SHA-256 digest and expiry. The browser reads the token from the URL fragment and submits it in a POST body. An atomic conditional update makes each link single-use. The latest link for a given purpose supersedes the previous one. Password reset and password change increment the account session version. Logout clears the browser's cookie.
- **Behavior and edge cases.** Duplicate email addresses yield 409. Public administrator registration yields 403. Empty or expired sessions yield 401. Password-reset requests use the same success message for known and unknown addresses. Without SMTP, reset displays a service-unavailable message while regular sign-in remains available. Email ownership verification and university alumni verification are distinct states.
- **Complexity.** Email and token lookup use indexes. Bcrypt's work is dominated by its configured cost factor. Each session check loads one account by ID.
- **Interview questions.** Why keep a session version in MongoDB? How does a conditional update prevent concurrent token reuse? What protections do HttpOnly, SameSite, and origin checks provide individually?

## Dashboards

React lazy-loads the dashboard after the current-account check. It requests a summary from `GET /api/v1/dashboard` and shows loading, error with retry, and empty states. Student and alumni views use their own requests, conversations, and role-relevant jobs. Administrators get community totals, verified and pending counts, department distribution, mentorship and referral summaries, and recent verification approvals.

- **Collections.** `users`, `alumnis`, `conversations`, `mentorshiprequests`, `referralrequests`, `opportunities`, and `events`. The inherited schema uses Mongoose's pluralized collection names.
- **Business logic.** The member profile-completion percentage is fulfilled fields divided by role-required profile fields, rounded to a whole percent. Resume, contact details, and supporting documents are optional. An account's role and ID determine scope. The employment breakdown counts verified alumni accounts with and without a reported company. Department distribution counts directory records, which can include external or illustrative records when explicitly imported. Upcoming events use future dates and recorded capacity.
- **Complexity.** Member panels return at most four matching records per category and five upcoming events. Administrative aggregation groups qualifying records by a stored field and returns a bounded department list. Aggregate work scales with the qualifying data.
- **Interview questions.** Why count registered alumni separately from directory records? Where should ownership filtering happen? How would you index the mentorship list as data grows?

## Phase 1 API

| Method and endpoint | Access |
| --- | --- |
| GET `/api/v1/health` | Public. Returns 503 when the database is unavailable. |
| POST `/api/v1/auth/register` and `/api/v1/auth/login` | Public account access. Registration accepts student and alumni roles. |
| POST `/api/v1/auth/logout` | Clears the supplied browser session cookie. |
| GET and PATCH `/api/v1/auth/me` | Signed-in account. |
| PATCH `/api/v1/auth/password` | Signed-in account and current password. |
| POST `/api/v1/auth/forgot-password` and `/api/v1/auth/reset-password` | Public requests. Recovery requires configured SMTP. |
| POST `/api/v1/auth/email-verification/send` | Signed-in account, configured SMTP. |
| POST `/api/v1/auth/email-verification/confirm` | Valid, unexpired, unused verification token. |
| GET `/api/v1/dashboard` | Signed-in account, scoped by role. |
| GET `/api/v1/analytics` and `/api/v1/users/pending-alumni` | Administrators. |

## Manual review

1. Register as a student, reload the dashboard, open Account settings, and change the password.
2. Register as an alumnus and verify the dashboard displays the pending status. Sign in as a provisioned administrator and open Alumni verification.
3. Test invalid credentials, direct navigation to an administrator-only page from a student account, and sign-out.
4. On an SMTP-configured test instance, request and follow a password reset link, then repeat with the same link to confirm it has expired. Verify an email address and check the status in Account settings.
5. Review the account forms and role dashboards at desktop, tablet, and mobile sizes with keyboard navigation.

## Remaining phases

| Phase | Review scope |
| --- | --- |
| 2 | Directory search and server pagination, expanded profiles, privacy preferences, uploads, verification history, resubmission, suspension/restoration, and user management. |
| 3 | Weighted mentor matching and algorithm documentation, scheduling and concurrency, mentorship milestones, timeline and skill comparison, secure referral attachments and history. |
| 4 | Connections and blocking, expanded bookmarks, messages and notifications, moderated jobs and events, atomic capacity and registrations. |
| 5 | Recharts and filtered analytics, CSV preview and export, suspected duplicates, audit history and moderation. |
| 6 | Full accessibility, performance and security review, related demo fixtures, remaining diagrams and screenshots, and Vercel/Render/Atlas deployment verification. |

## Campus image credit

The authentication photo is [Main block1.jpg by Medicapsweb](https://commons.wikimedia.org/wiki/File:Main_block1.jpg), distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The portal uses a resized WebP with a navy overlay.
