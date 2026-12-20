import { useMemo } from "react";
import { Link } from "react-router-dom";
import AppointmentRow from "../components/AppointmentRow";
import SiteFooter from "../components/SiteFooter";
import StatusChip from "../components/StatusChip";
import Timetable from "../components/Timetable";
import BookingFlow from "../components/landing/BookingFlow";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { SLOTS, STATUS, addDays, slotKey, startOfWeek, toISODate, weekdays } from "../lib/schedule";

/** Sample records for the role previews. Nothing here is stored anywhere. */
function useSamples() {
  return useMemo(() => {
    const monday = addDays(startOfWeek(new Date()), 7);
    const days = weekdays(monday);
    const iso = days.map(toISODate);
    const lastWeek = weekdays(addDays(monday, -14)).map(toISODate);

    const student = [
      { id: "s-1", teacherName: "Prof. Daniel Okafor", subject: "Linear Algebra", department: "Mathematics", date: iso[1], time: SLOTS[4], status: STATUS.APPROVED, reason: "Going over my eigenvalue problem set." },
      { id: "s-2", teacherName: "Dr. Meera Iyer", subject: "Data Structures", department: "Computer Science", date: iso[3], time: SLOTS[1], status: STATUS.PENDING, reason: "Questions on AVL tree rotations before the quiz." },
      { id: "s-3", teacherName: "Dr. Meera Iyer", subject: "Algorithms", department: "Computer Science", date: lastWeek[2], time: SLOTS[2], status: STATUS.COMPLETED },
    ];

    const week = new Map([
      [slotKey(iso[0], SLOTS[0]), { state: "approved", title: "Leo Brandt", detail: "Confirmed" }],
      [slotKey(iso[0], SLOTS[1]), { state: "office", title: "Office hours", detail: "Room 214" }],
      [slotKey(iso[0], SLOTS[2]), { state: "pending", title: "Kabir Malhotra", detail: "Pending" }],
      [slotKey(iso[1], SLOTS[3]), { state: "approved", title: "Ana Petrović", detail: "Confirmed" }],
      [slotKey(iso[1], SLOTS[4]), { state: "approved", title: "Riya Kapoor", detail: "Confirmed" }],
      [slotKey(iso[2], SLOTS[0]), { state: "pending", title: "Sam Osei", detail: "Pending" }],
      [slotKey(iso[2], SLOTS[4]), { state: "office", title: "Office hours", detail: "Room 214" }],
      [slotKey(iso[2], SLOTS[5]), { state: "office", title: "Office hours", detail: "Room 214" }],
      [slotKey(iso[3], SLOTS[2]), { state: "approved", title: "Kabir Malhotra", detail: "Confirmed" }],
      [slotKey(iso[3], SLOTS[6]), { state: "pending", title: "Leo Brandt", detail: "Pending" }],
      [slotKey(iso[4], SLOTS[1]), { state: "office", title: "Office hours", detail: "Room 214" }],
      [slotKey(iso[4], SLOTS[3]), { state: "approved", title: "Ana Petrović", detail: "Confirmed" }],
    ]);

    const directory = [
      { name: "Dr. Meera Iyer", initials: "MI", department: "Computer Science", subject: "Data Structures, Algorithms", account: "meera.iyer@example.edu" },
      { name: "Prof. Daniel Okafor", initials: "DO", department: "Mathematics", subject: "Linear Algebra, Probability", account: "d.okafor@example.edu" },
      { name: "Dr. Sofia Marín", initials: "SM", department: "Physics", subject: "Electromagnetism, Optics", account: null },
      { name: "Dr. Arjun Sethi", initials: "AS", department: "Computer Science", subject: "Databases, Distributed Systems", account: "a.sethi@example.edu" },
    ];

    return { days, student, week, directory };
  }, []);
}

const ROLE_LINKS = [
  { key: "student", label: "Student", who: "Riya Kapoor, second-year student", signIn: "/slogin" },
  { key: "teacher", label: "Teacher", who: "Dr. Meera Iyer, Computer Science", signIn: "/tlogin" },
  { key: "admin", label: "Faculty admin", who: "the department's directory admin", signIn: "/login" },
];

export default function Landing() {
  const { days, student, week, directory } = useSamples();
  const compact = useMediaQuery("(max-width: 600px)");

  return (
    <>
      <main id="main" className="landing">
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero-intro">
            <h1 id="hero-title" className="hero-title display">
              Office hours, without the email chain.
            </h1>
            <div className="hero-side">
              <p className="hero-lede">
                CampusConnect puts every teacher's week on one timetable. Students request a 30-minute slot, teachers
                approve from a single queue, and the slot is held the moment it's requested, so two students never get
                the same time.
              </p>
              <div className="hero-actions">
                <Link to="/demo" className="btn btn-primary btn-lg">
                  Try the live demo
                </Link>
                <Link to="/slogin" className="btn btn-secondary btn-lg">
                  Sign in
                </Link>
              </div>
            </div>
          </div>
          <div className="hero-stage">
            <div className="container">
              <BookingFlow />
            </div>
          </div>
        </section>

        <section className="roles container" aria-labelledby="roles-title">
          <div className="band-head">
            <h2 id="roles-title" className="band-title display">
              One timetable, three roles
            </h2>
            <p className="band-sub">
              Each portal shows only what that person needs, and the database rules enforce the same limits on the
              data itself.
            </p>
          </div>

          <article className="role" aria-labelledby="role-student">
            <div className="role-copy">
              <h3 id="role-student" className="role-name display">
                Students
              </h3>
              <p>
                Search the faculty directory by name, department or subject, open a teacher's week and request a slot
                with a short note. Every request is tracked from pending to approved, and can be withdrawn or cancelled
                if plans change.
              </p>
              <div className="role-links">
                <Link to="/demo/student" className="text-link">
                  Open the student demo
                </Link>
                <Link to="/slogin" className="text-link quiet">
                  Student sign in
                </Link>
              </div>
            </div>
            <div className="plate" aria-hidden="true" inert="">
              <div className="plate-head">
                <p className="plate-title display">My appointments</p>
                <div className="plate-chips">
                  <span className="segmented-item is-active">
                    All <span className="segmented-count">3</span>
                  </span>
                  <span className="segmented-item">
                    Pending <span className="segmented-count">1</span>
                  </span>
                  <span className="segmented-item">
                    Approved <span className="segmented-count">1</span>
                  </span>
                </div>
              </div>
              <ul className="appt-list plate-list">
                {student.map((a) => (
                  <AppointmentRow key={a.id} appt={a} perspective="student" muted={a.status === STATUS.COMPLETED} />
                ))}
              </ul>
            </div>
          </article>

          <article className="role" aria-labelledby="role-teacher">
            <div className="role-copy">
              <h3 id="role-teacher" className="role-name display">
                Teachers
              </h3>
              <p>
                A request queue sorted by time, with approve and decline. A weekly timetable of every booking, where an
                empty slot becomes published office hours in two clicks. Sessions that have passed are listed so they
                can be marked completed.
              </p>
              <div className="role-links">
                <Link to="/demo/teacher" className="text-link">
                  Open the teacher demo
                </Link>
                <Link to="/tlogin" className="text-link quiet">
                  Teacher sign in
                </Link>
              </div>
            </div>
            <div className="plate plate-week" aria-hidden="true" inert="">
              <div className="plate-head">
                <p className="plate-title display">Your week</p>
                <ul className="legend plate-legend">
                  <li>
                    <span className="legend-swatch tt-office" /> Office hours
                  </li>
                  <li>
                    <span className="legend-swatch tt-pending" /> Pending
                  </li>
                  <li>
                    <span className="legend-swatch tt-approved" /> Confirmed
                  </li>
                </ul>
              </div>
              <Timetable
                days={days}
                slots={SLOTS}
                compact={compact}
                activeDay={toISODate(days[0])}
                renderCell={(date, time) => week.get(slotKey(date, time)) || { state: "free", title: "" }}
                todayISO=""
              />
            </div>
          </article>

          <article className="role" aria-labelledby="role-admin">
            <div className="role-copy">
              <h3 id="role-admin" className="role-name display">
                Faculty admin
              </h3>
              <p>
                Keeps the directory students book from, and decides who gets teacher access by linking each teacher
                sign-up to its directory entry. There's no public admin sign-up: the first admin is created by the
                project owner.
              </p>
              <div className="role-links">
                <Link to="/demo/admin" className="text-link">
                  Open the admin demo
                </Link>
                <Link to="/login" className="text-link quiet">
                  Admin sign in
                </Link>
              </div>
            </div>
            <div className="plate" aria-hidden="true" inert="">
              <div className="plate-head">
                <p className="plate-title display">Faculty directory</p>
                <span className="plate-pill">1 account waiting for approval</span>
              </div>
              <table className="data-table plate-table">
                <thead>
                  <tr>
                    <th>Teacher</th>
                    <th>Department</th>
                    <th>Teacher account</th>
                  </tr>
                </thead>
                <tbody>
                  {directory.map((t) => (
                    <tr key={t.name}>
                      <th>
                        <span className="person">
                          <span className="monogram">{t.initials}</span>
                          <span className="person-text">
                            <span className="person-name">{t.name}</span>
                            <span className="person-sub">{t.subject}</span>
                          </span>
                        </span>
                      </th>
                      <td>{t.department}</td>
                      <td>
                        {t.account ? <span className="link-state is-linked">Linked</span> : <span className="link-state">Not linked</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </section>

        <section className="integrity container" aria-labelledby="integrity-title">
          <div className="integrity-copy">
            <h2 id="integrity-title" className="band-title display">
              Two students, one slot
            </h2>
            <p>
              When a student sends a request, the app writes the booking and a lock for that slot in a single Firestore
              transaction. The security rules let a lock be created but never overwritten, so if two people submit at
              the same moment, the second write fails and that student is asked to pick another time.
            </p>
            <p>
              Declining or cancelling deletes the lock in the same batch, so the slot opens up again straight away.
            </p>
          </div>
          <div className="integrity-side">
            <ol className="lifecycle">
              <li>
                <StatusChip status={STATUS.PENDING} />
                <p>Sent by the student. The slot is held.</p>
              </li>
              <li>
                <StatusChip status={STATUS.APPROVED} />
                <p>Confirmed by the teacher. It appears in both upcoming lists.</p>
              </li>
              <li>
                <StatusChip status={STATUS.COMPLETED} />
                <p>Marked done by the teacher after the meeting.</p>
              </li>
            </ol>
            <p className="lifecycle-aside">
              <StatusChip status={STATUS.DECLINED} /> <StatusChip status={STATUS.CANCELLED} /> Either one frees the slot.
            </p>
          </div>
        </section>

        <section className="cta-band" aria-labelledby="cta-title">
          <div className="container cta-inner">
            <div className="cta-copy">
              <h2 id="cta-title" className="band-title display">
                Open any portal with sample data
              </h2>
              <p>
                The demo runs the real portal screens on made-up people, entirely in your browser tab. A request you
                send as the student shows up in the teacher's queue.
              </p>
            </div>
            <ul className="cta-roles">
              {ROLE_LINKS.map((r) => (
                <li key={r.key}>
                  <Link to={`/demo/${r.key}`} className="cta-role">
                    <span className="cta-role-label">{r.label}</span>
                    <span className="cta-role-who">Signed in as {r.who}</span>
                    <svg className="cta-role-arrow" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                      <path d="M4 9h10M10 5l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
