# Digital Alumni Management

A full stack alumni community app for alumni communities built with React, Express, and MongoDB.

## Run it locally in VS Code

1. Make sure MongoDB is running locally, or create a MongoDB Atlas database.
2. Copy `.env.example` to `.env` and set `MONGODB_URI`. Change `JWT_SECRET` to a long random value (for example, generate one with `openssl rand -base64 48`).
3. In the VS Code terminal, run `npm install` once, then `npm run dev`. Keep that terminal running; if the app is already up, the command now detects it and prints the existing URL instead of starting duplicate servers.
4. Open [http://localhost:5173](http://localhost:5173).
5. Register as a student or alum. Public registration cannot create administrators. To create the first administrator from the trusted local server, run `npm run admin:create` in the VS Code terminal; an existing administrator can create additional admins through the protected admin user-management API.

The app serves the React client on port `5173` and the API on port `5002`. Ports `5000` and `5001` are avoided because macOS or existing local services may reserve them. Accounts and community data are persisted in MongoDB.

To insert the optional India-based illustrative alumni profiles and sample events, run `npm run seed:demo`. The script is idempotent and only inserts missing sample records. These profiles use fictional identities and reserved example email addresses. They are not verified alumni records.

To add public, institution-sourced alumni profiles and employer listings, run `npm run seed:real`. It inserts/upserts profiles published by IIT Delhi, IIT Bombay, and BITS Pilani without inventing email addresses. It also imports three Microsoft India postings checked on 25 November 2026; students apply through Microsoft Careers. Public alumni profiles are not registered members and cannot receive in-app messages. Check the employer page before applying because listings can close.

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

## Admin setup for production

Set `NODE_ENV=production`, `JWT_SECRET`, and `MONGODB_URI` in the server environment. Set `CLIENT_ORIGIN` to the exact public client origin when deploying separately from the API. If the API sits behind a reverse proxy, configure `TRUST_PROXY=true` only when the proxy is trusted. Forgot-password email recovery is not configured yet; add a trusted email provider before enabling password-reset links.

## API overview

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
