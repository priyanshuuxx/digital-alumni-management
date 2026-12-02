# Local REST API

Use `http://localhost:5051/api/v1`. The web client uses the relative prefix through Vite. Existing callers can use `/api` as an alias. Import the [Postman collection](phase-1.postman_collection.json) and choose a request from its feature folder. Set its password and resource-ID variables locally. Use the same hostname for sign-in and every authenticated request so the cookie jar can send the session.

## Request conventions

- Send `application/json` for structured writes. Private PDFs use a binary request body with `Content-Type: application/pdf`.
- Sessions use the `alumni_session` cookie. The API verifies the signed account ID and session version, loads the current user, and checks role and ownership. Changing a role field in the client cannot grant permission.
- A successful write returns the resource, a result object, or a status message. Validation commonly returns 400, missing/expired sessions 401, denied access 403, missing resources 404, conflicting state 409, oversized requests 413, rate limits 429, and unavailable services 503. Most error responses include a JSON `message` string.
- Directory entries, login accounts, opportunities, connections, requests, and conversations have distinct IDs. Obtain a directory entry's `userId` before initiating an account-to-account workflow. Imported profiles can have an empty `userId`.
- For manual testing, start with a fresh local database, configure an administrator, then create a fictional student and alumnus. Keep each role's session in its own cookie jar. Sending a POST, PUT, PATCH, or DELETE request manually changes that local database.

## Public access, accounts, and institution

| Method | Path | Input and result |
| --- | --- | --- |
| GET | `/health` | Service and database state. |
| GET | `/public/opportunities` | Current curated job links for the public landing page. |
| GET | `/institution` | Current public name, logo, academic lists, contact details, and verification policy. Defaults are returned on a new installation. |
| PUT | `/institution` | Administrator. Replace all settings using the structure returned by GET. An empty logo string clears the optional logo. |
| POST | `/auth/register` | Name, email, password, role, graduation year, department, and verification details. Use a program/batch from current settings when configured. Returns the signed-in account. |
| POST | `/auth/login`, `/auth/logout` | Login accepts email and password and can check the selected role. Logout clears the cookie. |
| GET, PATCH | `/auth/me` | Current account and profile updates. The profile editor sends its allowlisted academic and career fields. |
| POST | `/auth/presence` | Updates the signed-in member's last-seen time. |
| PATCH | `/auth/password` | `currentPassword` and `newPassword`. Rotates the session version. |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Submit `email`, then use the token from the local test mailbox with `password`. |
| POST | `/auth/email-verification/send`, `/auth/email-verification/confirm` | Resend as the signed-in member. Confirm with the unexpired `token`. |
| POST | `/auth/resubmit` | A rejected account submits corrected `institution` and `enrollmentNumber` for review. |
| GET | `/dashboard` | Member-scoped or administrator dashboard data. |

## Directory, accounts, and files

| Method | Path | Input and result |
| --- | --- | --- |
| GET | `/alumni` | `page` starts at 1, `size` ranges from 1 to 100. Filters include `search`, `year`, `department`, `status`, `location`, `saved=true`, and `mentors=true`. Supply `sort` and `direction`. Paged response includes `rows`, `total`, `page`, and `size`. The legacy request without a page returns a bounded array. |
| GET | `/alumni/summary` | Total, status counts, existing departments and graduation years, and sample count. |
| GET, POST, PUT, DELETE | `/alumni/:id` for reads, edits, and deletion, `/alumni` for creation | Members can read. Administrator writes use directory record IDs. |
| GET | `/alumni/saved` | Current account's saved directory IDs. |
| POST | `/alumni/:id/save` | Toggles the bookmark for that directory row. |
| POST | `/alumni/import/preview`, `/alumni/import` | Administrator. Send the same JSON `records` array to preview, then to confirm. Preview returns ready rows and row-specific errors. Import validates again and returns imported/skipped counts. |
| DELETE | `/alumni/sample-data` | Administrator. Removes directory entries explicitly marked illustrative samples. |
| GET | `/users/accounts?page=1`, `/users/pending-alumni` | Administrator member list and pending student/alumni reviews. |
| PATCH | `/users/:id/verification` | Administrator. Set `decision` to `verified` or `rejected` for a pending account. Rejection requires a `note`. |
| PATCH | `/users/:id/suspension` | Administrator. Boolean `suspended` applies to a member account. |
| POST | `/users/admins` | An existing administrator provisions another administrator with name, email, and password. |
| PUT | `/documents/:kind` | A student/alumnus uploads their own binary PDF, up to 2 MiB. Choose `resume` or `verification`. Resubmitting the same kind replaces the previous file. |
| GET | `/documents/:owner/:kind` | Verification PDF for administrator review. Resume for its owner or an alumnus with an eligible referral from the owner. Returns an attachment. |

## Mentorship, career discovery, and referrals

| Method | Path | Input and result |
| --- | --- | --- |
| GET | `/mentorship/mentors` | Ranked eligible mentors and matching skills, interests, topics, and department evidence. |
| GET, POST | `/mentorship/requests` | List one's requests, or send `mentorId`, `topic`, and `message` to request mentorship. |
| PATCH | `/mentorship/requests/:id` | A participant updates `status` according to the workflow. Scheduling uses an ISO `scheduledAt` and optional HTTP(S) `meetingLink`. |
| GET | `/career?target=Designer` | Career timelines, skills reported by matching roles, comparison candidates, and referral contacts. |
| GET | `/career/compare/:id` | Compare the current user's skills to the selected alumni account. Returns `matching`, `missing`, `additional`, and `percent`. |
| GET, POST | `/referrals` | List inbound/outbound referrals according to role, or send `alumnusId`, `company`, `jobTitle`, `message`, and an optional `jobUrl`. |
| PATCH | `/referrals/:id` | Student or addressed alumnus updates an eligible status. |

## Connections, messaging, and notifications

| Method | Path | Input and result |
| --- | --- | --- |
| GET, POST | `/connections` | List the current account's connections, or send a request to another eligible member using `userId`. |
| PATCH, DELETE | `/connections/:id` | Recipient accepts an incoming pending request. Either participant can end a pending or accepted connection. |
| GET, POST | `/conversations` | List one's threads, or open a private conversation with `alumniId` and an initial `body`. |
| GET | `/conversations/:id` | Participant-only history and incoming read-state update. |
| POST | `/conversations/:id/messages` | A participant sends a `body` of 2–2,000 characters. |
| GET | `/notifications` | Current user's activity and reminders. |
| PATCH | `/notifications/read` | Mark supplied notification IDs, or all current notifications with `{ "all": true }`, as read. |
| POST, DELETE | `/connections/block/:userId` | Block or unblock another member. Blocking removes any shared connection and prevents new connection requests and messages. |

## Opportunities, workplace visits, and events

| Method | Path | Input and result |
| --- | --- | --- |
| GET | `/opportunities`, `/opportunities/mine` | Current opportunities, or personal applications/owned postings. Filter current opportunities by `type=job` or `type=office_visit`. Internships use job type and internship employment type. |
| POST | `/opportunities` | Verified alumnus or administrator posts type, title, company, description, location, and job/visit details. Visits require a future date and have a capacity. |
| POST | `/opportunities/:id/apply` | Student submits an optional message for a community posting or requests a place on a visit. Curated jobs direct applicants to the employer. |
| PATCH | `/opportunities/:id/applications/:applicationId` | Posting owner or administrator reviews a response. Supported statuses include `In review`, `Contacted`, `Accepted`, and `Declined`. |
| PATCH | `/opportunities/:id` | Posting owner or administrator edits a current community opportunity. Capacity cannot be lowered below current responses. |
| DELETE | `/opportunities/:id` | Posting owner or administrator removes a posting. |
| GET, POST | `/events` | List events, or create one as an eligible alumnus/administrator. Supply title, future date, format, location, and capacity. |
| POST | `/events/:id/rsvp` | Toggles the current member's RSVP. The response includes the updated event. |
| PATCH | `/events/:id` | Event owner or administrator edits a future event. Capacity cannot be lowered below attendance. |
| DELETE | `/events/:id` | Event creator or administrator removes an event. |

## Reports and audit

| Method | Path | Input and result |
| --- | --- | --- |
| GET | `/analytics?range=90` | Administrator aggregation report. Time windows include 30, 90, 365 days, and `all`. Activity counts have time windows. Directory distributions describe the stored directory. |
| GET | `/audit-logs?page=1&resource=users` | Administrator-only, 25 rows per page. The resource filter is optional. Returns `rows`, `total`, and `page`. |

The [interview guide](interview-guide.md) explains the denominators, indexes, limits, and data relationships behind these endpoints.
