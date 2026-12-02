# Digital Alumni Management

Digital Alumni Management helps an institution maintain an alumni directory and gives students a way to find mentors, compare career paths, and request referrals. Each installation serves one school, college, or university. The administrator controls its identity and academic lists.

## Run locally

Use Node.js 24, npm, and a running local MongoDB server. The Vite client defaults to port **5174** and the Express API to **5051**.

1. In a fresh checkout, copy `.env.example` to `.env`. Keep an existing local configuration if one is already present. Set `MONGODB_URI=mongodb://127.0.0.1:27017/alumni-management`. Generate a signing secret with `openssl rand -base64 48` and put the output in `JWT_SECRET`.
2. Run `npm ci` to install the lockfile dependencies, then `npm run dev`. Keep that terminal open. Open [the local portal](http://localhost:5174).
3. In a second terminal, run `npm run admin:create` and enter the first administrator's name, email, and password. Sign in using the **Administrator** account type.
4. Open **Institution settings**. Set the institution name, logo, contact details, departments, programs, batches, and registration policy. Save and reload the page. The registration form reads the same settings from MongoDB.
5. Register separate student and alumni accounts for a walkthrough. Use a fictional address for each. Approve the new alumnus from **Alumni verification**. With student review enabled, review the student there as well.

The campus photo is licensed for reuse and carries a credit on the sign-in screen. Configuration uses a single MongoDB document. Changing a list affects new registrations and preserves previously recorded academic details.

## What each role can do

| Role | Common tasks |
| --- | --- |
| Student | Search and save alumni profiles, connect, find a mentor, compare reported skills, submit referrals, explore jobs and visits, RSVP, and message eligible members. |
| Alumni | Submit university details for review, edit a career timeline, offer mentorship, respond to referrals, post opportunities, and host events. |
| Administrator | Configure the institution, review accounts and verification evidence, manage directory records, preview CSV imports, export filtered records, review audit history, and examine aggregate activity. |

**Workplace visits** share the opportunities board with jobs and internships. A visit has a date and capacity. A reservation appears among the student's responses, and the host can review it alongside job applications.

## Local configuration

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Local database for development. Use a distinct database for demonstrations. |
| `JWT_SECRET` | Random, private signing key shared across API restarts. |
| `PORT`, `CLIENT_PORT`, `CLIENT_ORIGIN` | API port, frontend port, and allowed browser origin. For the defaults, set the origin to `http://localhost:5174`. |
| `TRUST_PROXY` | Leave false for a direct local setup. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `MAIL_FROM` | Optional local test mail sink for password resets and email confirmation. Leave the host and sender empty to run without mail. |
| `SMTP_USER`, `SMTP_PASSWORD` | Optional credentials for a local SMTP test sink that requires authentication. |
| `TEST_MONGODB_URI` | Local MongoDB used by isolated test suites. The test harness chooses a separate database name. |
| `PLAYWRIGHT_CHROME` | Set to `1` to use a local Chrome installation for browser tests. |

The API health check reports database connectivity. If startup reports a port conflict, set the ports and origin together and restart. [Local API health](http://localhost:5051/api/v1/health)

## Data and architecture

React Router handles public and protected pages. React state holds form drafts, query results, and current selections. Vite forwards API requests to Express. Express authenticates the HTTP-only session cookie, checks the caller's role and relationship to each record, then reads or writes MongoDB through Mongoose. Dashboard counts, matches, and lists come from stored records.

The account and directory models serve different lifecycles. An administrator can import a graduate's directory entry before that person registers for an account. Connections, mentorships, referrals, and messages reference account IDs. The directory has its own IDs for editing and bookmarks. A private PDF is served through an authorized download route.

The frontend uses React, Vite, React Router, Axios, Tailwind CSS, Roboto, and Lucide icons. The server uses Node.js, Express, Mongoose, bcrypt, JWTs, Helmet, rate limiting, and optional Nodemailer. Tests use Node's test runner and Playwright.

## Local demonstration and verification

For optional fictional directory profiles and events, use a separate local database. Run the development server with the same demonstration URI when viewing the fixtures.

```sh
MONGODB_URI=mongodb://127.0.0.1:27017/alumni-demo npm run seed:demo
MONGODB_URI=mongodb://127.0.0.1:27017/alumni-demo npm run dev
```

`npm run seed:demo` is safe to run again. It adds only missing fictional records and never deletes existing data. The local portfolio data set contains 200 alumni accounts and directory records, 30 jobs and workplace visits, 16 events, 50 conversations, and 20 mentorship requests. Sign in as `demo.student@alumni-demo.test` with `DemoPass123!` to browse the student experience and seeded messages. Use `demo.admin@alumni-demo.test` with the same password to open the Analytics page and administrator workflow.

| Command | Result to inspect |
| --- | --- |
| `npm test` | API integration assertions against a temporary MongoDB database and an in-process email test double. |
| `PLAYWRIGHT_CHROME=1 npm run test:browser` | Browser journeys against local test servers. The configured widths include 375, 430, 768, 1024, and 1440 pixels. With Playwright's Chromium installed, `npm run test:browser` also works. |
| `npm run lint` | JavaScript and JSX correctness checks. |
| `npm run build` | Local frontend bundle in `dist/`, including the privacy page. |

Use the functionality checklist for actual results and remaining checks. A build verifies compilation. Browser and database tests cover separate failure modes.

## Project references

- [REST API and request conventions](docs/api.md)
- [Postman collection for local testing](docs/phase-1.postman_collection.json)
- [System design, algorithms, and interview walkthroughs](docs/interview-guide.md)
- [Authentication sequence and dashboard guide](docs/phase-1.md)
- [Implementation checklist and known gaps](docs/implementation-checklist.md)
- [Sign-in screenshot](docs/screenshots/sign-in.png), [student dashboard](docs/screenshots/student-dashboard.png), and [mobile dashboard](docs/screenshots/student-dashboard-mobile.png)

## Limitations

Default registration requires working local MongoDB. Password recovery needs an email test sink to deliver its link. Mentor and skill scores depend on self-reported profile fields. Directory counts can include imported profiles without accounts. Employment and skill summaries describe the available records and their reported fields. Using the optional demonstration seed changes those summaries.
