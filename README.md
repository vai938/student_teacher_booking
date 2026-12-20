# CampusConnect

Office-hours booking for a college department. Students see each teacher's week as a timetable of
30-minute slots, request one and say what they want to discuss. Teachers approve or decline from a
single queue and publish their own office hours. A faculty admin maintains the directory of teachers
and decides which sign-ups get teacher access.

**Live:** https://student-teacher-booking-pi.vercel.app. The [demo](https://student-teacher-booking-pi.vercel.app/demo)
opens all three portals on sample data that lives only in your browser tab, so you can try the
teacher and admin views without an account.

![CampusConnect home page with the booking walkthrough](docs/screenshots/landing.jpg)

The home page opens on a working preview of one booking seen from both sides: the student picks a
slot on Dr. Iyer's week, the request lands in her queue, she approves it and the student's slot turns
green. It's built from the app's own timetable and appointment components, plays once when it scrolls
into view, can be replayed or driven by clicking any open slot, and shows the finished state with
step-by-step controls when the device asks for reduced motion.

Built with React 18 (Create React App), React Router 6, Firebase Authentication and Cloud Firestore.
The original project report and a screen recording of the first version are in the repo
(`stu_teacher_booking_sys.pdf`, `student_teacher_booking.webm`).

## Roles and features

**Students**
- Search the faculty directory by name, department or subject.
- Open a teacher's timetable (Monday to Friday, seven 30-minute slots a day, four weeks ahead).
  Office hours, taken slots and your own requests are marked; past slots can't be picked.
- Request a slot with a course and an optional note. The slot is held while the request is pending.
- Follow requests under *My appointments*, split into upcoming and past, filterable by status.
  Withdraw a pending request or cancel an approved one.

**Teachers**
- A request queue, soonest first, with approve and decline. Sessions whose time has passed are
  listed separately so they can be marked completed.
- A weekly timetable of your own bookings. Select an empty slot to publish office hours, or a
  booking to act on it.
- A searchable history of every appointment addressed to you.

**Faculty admin**
- Add, edit and remove teachers in the directory.
- Approve teacher sign-ups by linking each account to its directory entry, and revoke access.
- A read-only list of all appointments.

Every screen has loading skeletons, empty states and recoverable errors. The layout works down to
a 390px-wide phone, where the timetable becomes a day strip with a slot list. Everything is usable
with a keyboard (arrow keys move around the timetable) and respects `prefers-reduced-motion`.

## Screens

| Student booking | Teacher request queue |
| --- | --- |
| ![Student booking a slot on a teacher's timetable](docs/screenshots/booking.jpg) | ![Teacher request queue with approve and decline](docs/screenshots/teacher.jpg) |
| **Teacher timetable** | **Faculty admin directory** |
| ![Teacher's weekly timetable with pending and confirmed bookings](docs/screenshots/teacher-timetable.jpg) | ![Faculty directory with teacher account status](docs/screenshots/admin.jpg) |

![The walkthrough, the student timetable and the teacher queue at 390px](docs/screenshots/mobile.jpg)

### Design

Light mode throughout. Oxblood (`#7B1E2B`) is the brand colour and marks anything you act on: the
slot you've picked, primary buttons, the current tab. Status colours are kept separate and always
paired with a text label: amber for pending, ivy green (`#2E6A4F`) for confirmed, warm greys for
completed and cancelled. Names and headings are set in Newsreader, timetable data and the interface in
Geist; both are self-hosted from npm (`@fontsource-variable/*`), so there are no third-party font
requests. Motion is reserved for the home-page walkthrough and for responses to what you do (picking a
slot, sending a request, approving one), and all of it is switched off under `prefers-reduced-motion`.

## How a booking works

1. The student picks a free slot. The client writes two documents in one transaction: the booking
   in `appointments` (status `Pending`) and a lock in `slotLocks/{teacherId}_{date}_{HHmm}`.
2. If someone else already holds the lock, the transaction fails and the student is asked to pick
   another time. Under the security rules a lock can be created but never overwritten, so two
   students can't end up with the same slot even if they submit at the same moment.
3. The teacher approves (`Approved`) or declines (`Rejected`, shown as *Declined*). Declining, or
   either side cancelling, deletes the lock in the same batch so the slot opens up again.
4. After the meeting the teacher marks it `Completed`.

The status values match the ones the original version of the app stored, so older records still
display correctly.

## Architecture

```
src/
  App.js                 routes; portals are wrapped in <RequireRole>
  context/SessionContext Firebase session (real) and a fixed session (demo)
  data/
    firestoreAdapter.js  every Firestore read and write
    demoAdapter.js       same interface, in-memory, never imports Firebase
    validate.js          input validation and status rules shared by both adapters
    DataContext.js       picks the adapter for a subtree; useLive() subscription hook
  lib/
    firebase.js          initialises Firebase from REACT_APP_FIREBASE_* (nothing hard-coded)
    auth.js              sign-in, sign-up, password reset, role lookup, error messages
    schedule.js          slots, dates, status helpers (unit tested)
  components/            Timetable, dialogs, toasts, appointment list, layout pieces
  pages/                 landing, auth, student, teacher, admin, demo
firestore.rules          security rules (see below)
```

Pages never talk to Firestore directly. They call `useData()`, which returns either the Firestore
adapter or, under `/demo`, the in-memory one. The demo therefore runs the real portal components and
the same validation, but has no code path to the database.

### Data model

| Collection | Written by | Contents |
| --- | --- | --- |
| `users/{uid}` | the user, at sign-up | name, email, `requestedRole` (a request, grants nothing) |
| `admins/{uid}` | project owner, in the Firebase console | presence makes the user an admin |
| `teacherAccounts/{uid}` | admin | `directoryId` of the teacher's directory entry; presence makes the user a teacher |
| `teachers/{id}` | admin | directory entry: name, department, subjects, optional work email |
| `appointments/{id}` | student (`type: "booking"`), teacher (`type: "office-hours"`) | date, slot, status, note |
| `slotLocks/{teacherId_date_slot}` | student, with the booking | which booking holds the slot; no personal data |

## Security model

- **Roles come from documents the user can't write.** Admin is `admins/{uid}`, created by the
  project owner. Teacher is `teacherAccounts/{uid}`, created by an admin when approving a sign-up.
  Everyone else is a student. The route guards read the role from those documents, and so do the
  rules.
- **There's no public admin sign-up.** `/register` redirects to the admin sign-in page.
- **Teacher sign-ups start unapproved.** A new teacher sees a waiting page until an admin links
  their account to a directory entry.
- **`firestore.rules`** enforces the same boundaries on the data. Users read and write only their
  own profile and can never set a role. Students create bookings only for themselves and read only
  their own. Teachers read and update only bookings addressed to their directory entry. Only admins
  write the directory and teacher accounts. Document shapes, field types, sizes and status values
  are validated, and a student can only move their own booking to `Cancelled`.
- Firebase web config isn't a secret (it ships in the bundle), but it's read from environment
  variables and `.env` is not tracked.

### Deploying the rules and creating the first admin

The rules in this repo are not deployed automatically. To apply them:

```bash
npm install -g firebase-tools
firebase login
firebase use <your-project-id>
firebase deploy --only firestore:rules,firestore:indexes
```

Then create the first admin:

1. Sign in to the app once with the account that should be admin (it starts as a student).
2. In the Firebase console, go to Authentication > Users and copy that user's UID.
3. In Firestore, create a document at `admins/<that UID>`. The fields don't matter; for example
   `note: "owner"`.
4. Sign out and back in. The account now opens the Faculty admin portal.

To give someone teacher access, have them sign up at `/tregister`, make sure they have an entry in
the faculty directory, then approve them under *Teacher accounts* in the admin portal.

Accounts created by the earlier version of the app had a self-assigned `role` field. It's now
ignored: former admins need an `admins/{uid}` document, and former teachers appear in the admin's
approval list. Appointments created before this version have no `teacherId`, so under the new rules
they're visible to the student who made them and to admins, but not to teachers.

## Running locally

Requires Node 18 or newer and a Firebase project with Email/Password (and optionally Google)
sign-in enabled and a Firestore database.

```bash
git clone https://github.com/vai938/student_teacher_booking.git
cd student_teacher_booking
npm ci
cp .env.example .env   # then fill in the values
npm start              # http://localhost:3000
```

The values for `.env` are under Firebase console > Project settings > General > Your apps:

```
REACT_APP_FIREBASE_API_KEY=
REACT_APP_FIREBASE_AUTH_DOMAIN=
REACT_APP_FIREBASE_PROJECT_ID=
REACT_APP_FIREBASE_STORAGE_BUCKET=
REACT_APP_FIREBASE_MESSAGING_SENDER_ID=
REACT_APP_FIREBASE_APP_ID=
```

Without them the landing page and the demo still work; the portals show a setup notice instead.

Other scripts:

```bash
npm test -- --watchAll=false   # unit tests (scheduling rules, validation, demo adapter)
npm run build                  # production build in build/
```

## Deployment

The app is deployed on Vercel with the Create React App preset. `vercel.json` adds the SPA rewrite
and a few security headers. Set the six `REACT_APP_FIREBASE_*` variables in the Vercel project for
Production and Preview, and add the deployment's domain under Authentication > Settings > Authorized
domains in Firebase so Google sign-in works there.

## Known limitations

- Slot times are fixed (seven 30-minute slots a day, weekdays only).
- There are no email or calendar notifications; status changes show up in the app.
- Teachers can't block out times they're unavailable; they decline requests instead.
- One student can request many slots. There's no per-student limit yet.
