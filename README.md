# Digital Alumni Management

A full stack alumni community app for alumni communities built with React, Express, and MongoDB.

## Project status

Phase 1 adds the account foundation and role-specific dashboards to the existing React, Express, and MongoDB app. The portal centralizes alumni information and gives students a way to find mentors, understand career paths, and track opportunities. The existing modules are the starting point for the remaining phases.

## Run locally

1. Use Node.js 22.13 or later and make sure MongoDB is running. The default connection is `mongodb://127.0.0.1:27017/alumni-management`.
2. Copy `.env.example` to `.env` if you do not already have it. Generate a signing secret with `openssl rand -base64 48` and set `JWT_SECRET`. To use data from an earlier checkout, point `MONGODB_URI` to that database.
3. Run `npm ci`, then `npm run dev`.
   Vite reloads frontend edits. Restart the dev command after changing server code or environment settings.
4. Open [the portal at localhost:5174](http://localhost:5174). The API defaults to port `5051`. Change `CLIENT_PORT`, `PORT`, and `CLIENT_ORIGIN` together when changing the local URLs.
5. Register as a student or alumnus. To create the first administrator, run `npm run admin:create` in a trusted terminal, then choose Administrator on the sign-in screen. An existing administrator can provision additional administrators through the protected API.

Run `npm run seed:demo` to add clearly marked fictional directory profiles and sample events. The development seed only inserts missing records. The existing `seed:real` command imports institution-sourced profiles and previously curated job postings. Check their source and expiry before use.

## Verification commands

| Command | Coverage |
| --- | --- |
| `npm test` | API integration tests with a uniquely named temporary database. Override the MongoDB connection with `TEST_MONGODB_URI` if needed. |
| `npx playwright install chromium`, then `npm run test:browser` | Desktop, tablet, and mobile browser tests. With Chrome installed, `PLAYWRIGHT_CHROME=1 npm run test:browser` uses it instead. The test servers use ports 5274 and 5151. |
| `npm run lint` | JavaScript correctness checks. |
| `npm run build` | Production frontend build in `dist/`, including the privacy page. |

See [Phase 1 architecture, API, and interview guide](docs/phase-1.md) and the [Postman collection](docs/phase-1.postman_collection.json).

## Phase 1 screenshots

- [Sign-in screen](docs/screenshots/sign-in.png)
- [Student dashboard](docs/screenshots/student-dashboard.png)
- [Student dashboard on mobile](docs/screenshots/student-dashboard-mobile.png)

## Features

- Secure registration, sign-in, sign-out, and seven-day HTTP-only session cookies.
- Three account roles: admins manage community data, alumni share opportunities, and students browse and respond. Only students and alumni can register publicly; admin creation is restricted to an authenticated admin or the local server setup command.
- Password hashing, password change, auth rate limits, input validation, and admin/member access rules.
- Searchable, filterable alumni directory with admin-only create, edit, and delete controls plus CSV export.
- Public alumni profiles labeled with their institution, source, and source review date; direct messaging is enabled only for registered people.
- Alumni profile editing, skills/interests, mentor availability, and career-opportunity availability.
- Mentor discovery, one-to-one mentorship requests, and accept/decline responses.
- Rule-based mentor matching from student skills, career interests, department, and alumni availability, with visible match scores.
- Alumni career journey timelines, student skill-gap comparison from verified alumni profiles, and protected referral request tracking.
- Community events with admin/alumni event creation, RSVP toggles, attendance counts, and capacity protection.
- Searchable and filterable alumni job/internship board, capped workplace visit signups, student application notes, application status tracking, and alumni review.
- Private student-to-alumni conversations with role-checked participants.
- Community analytics for class years, departments, locations, events, RSVPs, and mentorship engagement.
- In-app updates, directory sorting, bulk removal, sample data controls, and an interactive help guide.

## Production setup

- Use MongoDB Atlas for persistence, a Render Node service running `npm ci` and `npm start` for the API, and a Vercel Vite project building `dist/` for the frontend.
- On Render, configure `NODE_ENV=production`, `MONGODB_URI`, a strong `JWT_SECRET`, and the exact HTTPS frontend `CLIENT_ORIGIN`. Use `/api/v1/health` as the health check. Set `TRUST_PROXY=true` only when the deployment has one trusted proxy hop.
- At the frontend host, proxy `/api/:path*` to `https://YOUR-RENDER-SERVICE.onrender.com/api/:path*`. Serve the SPA entry for deep links such as `/workspace/profile` and `/reset-password`, and let static files such as `/privacy.html` resolve directly. The proxy keeps browser API calls and session cookies on the frontend origin.
- Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, and `MAIL_FROM` for password recovery and email verification. Set `SMTP_USER` and `SMTP_PASSWORD` when your SMTP provider requires credentials. The deployment needs network access to the selected SMTP endpoint. Verify delivery to a test mailbox before handing the portal to users.
- Phase 1 uses process-local rate limiting, suitable for a single API instance. The current deployment instructions cover the local Phase 1 implementation. Hosted deployment, private file storage, expanded analytics, audit logs, and the remaining workflows are tracked in the phase guide.

## API overview

The versioned API uses `/api/v1`. Existing `/api` endpoints use the same router for compatibility.

- `/api/auth`: student/alumni register, login, logout, current profile, profile update, password update
- `/api/users/admins`: create admin accounts (authenticated admins only)
- `/api/alumni`: protected directory CRUD; writes require admin role
- `/api/events`: list, admin/alumni create, creator/admin delete, member RSVP
- `/api/mentorship`: mentor discovery, requests, mentor responses
- `/api/analytics`: aggregate community activity and directory insights
- `/api/notifications`: pending mentor requests and upcoming event reminders
- `/api/opportunities`: alumni job posts and workplace visit applications
- `/api/conversations`: private student and alumni conversations
- `/api/health`: API and database connection status

## Public data sources

- [IIT Delhi Alumni Relations](https://alumni.iitd.ac.in/distinguished-alum-awards) and [IIT Delhi Alumni Impact Report 2024](https://alumni.iitd.ac.in/public/frontend/annual-report/IITDEF%20and%20AR%20Annual%20Report.pdf)
- [IIT Bombay institutional presentation (June 2024)](https://www.ir.iitb.ac.in/sites/www.ir.iitb.ac.in/files/basicpage/IITB_IR_Presentation_11June2024.pdf)
- [BITS Pilani alumni and awardees](https://www.bits-pilani.ac.in/alumni/)
- [Microsoft India careers](https://careers.microsoft.com/v2/global/en/locations/india.html)

The `.env` file is ignored by Git. Never commit database credentials, admin codes, or production signing secrets.
