# Digital Alumni Management

A full stack alumni community app for alumni communities built with React, Express, and MongoDB.

## Run it locally in VS Code

1. Make sure MongoDB is running locally, or create a MongoDB Atlas database.
2. Copy `.env.example` to `.env` and set `MONGODB_URI`. Change `JWT_SECRET` to a long random value (for example, generate one with `openssl rand -base64 48`).
3. In the VS Code terminal, run `npm install` once, then `npm run dev`.
4. Open [http://localhost:5173](http://localhost:5173).
5. Create an account. In local development, the first account becomes the community admin; later accounts are alumni members.

The app serves the React client on port `5173` and the API on port `5002`. Ports `5000` and `5001` are avoided because macOS or existing local services may reserve them. Accounts and community data are persisted in MongoDB.

To insert the optional India-based illustrative alumni profiles and sample events, run `npm run seed:demo`. The script is idempotent and only inserts missing sample records. These profiles use fictional identities and reserved example email addresses. They are not verified alumni records.

## Features

- Secure registration, sign-in, sign-out, and seven-day HTTP-only session cookies.
- Password hashing, password change, auth rate limits, input validation, and admin/member access rules.
- Searchable, filterable alumni directory with admin-only create, edit, and delete controls plus CSV export.
- Alumni profile editing, skills/interests, mentor availability, and career-opportunity availability.
- Mentor discovery, one-to-one mentorship requests, and accept/decline responses.
- Community events with admin event creation, RSVP toggles, attendance counts, and capacity protection.
- Community analytics for class years, departments, locations, events, RSVPs, and mentorship engagement.
- In-app updates, directory sorting, bulk removal, sample data controls, and an interactive help guide.

## Admin setup for production

Set `NODE_ENV=production`, `JWT_SECRET`, and `MONGODB_URI` in the server environment. Public registration cannot create admin accounts. Create the initial admin with `npm run admin:create` from the trusted local server, or let an authenticated admin add another admin through `/api/users/admins`. Set `CLIENT_ORIGIN` to the exact public client origin when deploying separately from the API. If the API sits behind a reverse proxy, configure `TRUST_PROXY=true` only when the proxy is trusted. Forgot-password recovery requires an email provider and is not configured yet.

## API overview

- `/api/auth`: register, login, logout, current profile, profile update, password update
- `/api/alumni`: protected directory CRUD; writes require admin role
- `/api/events`: list, admin create/delete, member RSVP
- `/api/mentorship`: mentor discovery, requests, mentor responses
- `/api/analytics`: aggregate community activity and directory insights
- `/api/notifications`: pending mentor requests and upcoming event reminders
- `/api/health`: API and database connection status

The `.env` file is ignored by Git. Never commit database credentials, admin codes, or production signing secrets.
