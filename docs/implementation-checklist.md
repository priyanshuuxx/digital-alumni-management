# Local implementation checklist

| Phase | Retain and improve | Verification |
|---|---|---|
| 1 | Accounts, sessions, dashboards, institution configuration | API suite passed |
| 2 | Directory, academic configuration, verification | API suite passed |
| 3 | Mentor matching, booking conflicts, journeys, skill comparison and referrals | API suite passed for matching, booking, and scoped access |
| 4 | Connections, messaging, jobs, events, workplace visits, and notifications | API suite passed; focused desktop connection and messaging journey passed after the UI robustness fix |
| 5 | CSV preview, duplicate detection, analytics, and audit logs | API suite passed; browser import journey passed on initial run |
| 6 | Accessibility, control inventory, responsive verification, and documentation | Build and lint passed; responsive browser matrix requires a final clean run |

Keep the existing career and community modules. Merge repeated department lists into institution settings. Remove branded imagery. Existing functional modules remain available pending review.

Workplace visits are retained by explicit user decision. The institution administrator manages a single settings document through GET and PUT /api/v1/institution. New registrations use its departments, programs, batches, student-review policy and alumni enrollment rule. Changing the academic lists preserves historical records. Connection requests use a unique unordered member pair; only the recipient can accept. Scheduled mentorship records reserve the start time for each participant via partial unique indexes.

Recent hardening adds a 1 MiB bounded JSON parser for the documented import size, enrollment-number duplicate detection, audited administrator actions, read-state for notifications, member blocking, and server-side edit endpoints for events and opportunities. All development and verification remain local; this checklist does not imply a deployment or a version-control action.
