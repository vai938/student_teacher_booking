import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import SiteFooter from "../components/SiteFooter";
import StatusChip from "../components/StatusChip";
import Timetable from "../components/Timetable";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { SLOTS, addDays, fmt, formatSlotRange, slotKey, startOfWeek, toISODate, weekdays } from "../lib/schedule";

/** Illustrative week on the home page. Nothing here is saved anywhere. */
function useExampleWeek() {
  return useMemo(() => {
    const days = weekdays(addDays(startOfWeek(new Date()), 7));
    const iso = days.map(toISODate);
    const office = new Set([slotKey(iso[0], SLOTS[1]), slotKey(iso[0], SLOTS[2]), slotKey(iso[2], SLOTS[4]), slotKey(iso[2], SLOTS[5]), slotKey(iso[4], SLOTS[0])]);
    const booked = new Set([slotKey(iso[0], SLOTS[2]), slotKey(iso[1], SLOTS[3]), slotKey(iso[3], SLOTS[1]), slotKey(iso[2], SLOTS[4])]);
    return { days, office, booked };
  }, []);
}

export default function Landing() {
  const { days, office, booked } = useExampleWeek();
  const compact = useMediaQuery("(max-width: 760px)");
  const [picked, setPicked] = useState(null);
  const [activeDay, setActiveDay] = useState(toISODate(days[0]));

  const renderCell = (date, time) => {
    const key = slotKey(date, time);
    if (booked.has(key)) return { state: "booked", title: "Booked", describe: "already booked" };
    const isPicked = picked === key;
    const onSelect = () => setPicked(isPicked ? null : key);
    if (isPicked) return { state: "mine", title: "Requested", detail: "Pending", selected: true, onSelect, describe: "your example request" };
    if (office.has(key)) return { state: "office", title: "Office hours", onSelect, describe: "office hours, select to request" };
    return { state: "free", title: "", onSelect, describe: "free, select to request" };
  };

  const [pickedDate, pickedTime] = picked ? picked.split("|") : [];
  const pickedDay = pickedDate && days.find((d) => toISODate(d) === pickedDate);

  return (
    <>
      <main id="main" className="landing">
        <section className="hero container" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title" className="hero-title">
              Office hours, on one timetable.
            </h1>
            <p className="hero-lede">
              CampusConnect shows each teacher's week as a grid of 30-minute slots. Students pick one and say what they
              want to discuss. Teachers approve or decline from a single queue, and a faculty admin keeps the directory
              current.
            </p>
            <div className="hero-actions">
              <Link to="/student" className="btn btn-primary">
                Book office hours
              </Link>
              <Link to="/demo" className="btn btn-secondary">
                Try the demo
              </Link>
            </div>
            <p className="hero-aside">
              Teaching this term? <Link to="/tlogin">Sign in to your request queue</Link>.
            </p>
          </div>

          <figure className="hero-sheet">
            <figcaption className="hero-sheet-head">
              <span className="hero-sheet-title">Example week</span>
              <span className="hero-sheet-hint">Select a free slot to see how a request is marked.</span>
            </figcaption>
            <Timetable
              days={days}
              slots={SLOTS}
              renderCell={renderCell}
              compact={compact}
              activeDay={activeDay}
              onActiveDayChange={setActiveDay}
              caption="Example teacher timetable"
              todayISO=""
            />
            <p className="hero-sheet-status" aria-live="polite">
              {pickedDay
                ? `Requested ${fmt.dayMedium(pickedDay)}, ${formatSlotRange(pickedTime)}. In the app this reaches the teacher as a pending request.`
                : "Yellow marks your own requests, the way you'd highlight a printed timetable."}
            </p>
          </figure>
        </section>

        <section className="portals container" aria-labelledby="portals-title">
          <h2 id="portals-title" className="band-title">
            Three portals, one schedule
          </h2>
          <dl className="portal-table">
            <div className="portal-table-row">
              <dt>Students</dt>
              <dd>
                <p>
                  Search the directory by name, department or subject. Request a slot with a note, then follow it from
                  pending to approved. Withdraw or cancel if plans change.
                </p>
                <Link to="/slogin">Student sign in</Link>
              </dd>
            </div>
            <div className="portal-table-row">
              <dt>Teachers</dt>
              <dd>
                <p>
                  Approve or decline requests, publish office hours on your timetable and mark sessions completed.
                  Teacher accounts are approved by a faculty admin.
                </p>
                <Link to="/tlogin">Teacher sign in</Link>
              </dd>
            </div>
            <div className="portal-table-row">
              <dt>Faculty admin</dt>
              <dd>
                <p>
                  Maintain the faculty directory, approve teacher sign-ups and see every appointment in one read-only
                  list.
                </p>
                <Link to="/login">Admin sign in</Link>
              </dd>
            </div>
          </dl>
        </section>

        <section className="lifecycle container" aria-labelledby="lifecycle-title">
          <h2 id="lifecycle-title" className="band-title">
            How a request moves
          </h2>
          <ol className="lifecycle-track">
            <li>
              <StatusChip status="Pending" />
              <p>A student sends a request. The slot is held so nobody else can take it.</p>
            </li>
            <li>
              <StatusChip status="Approved" />
              <p>The teacher confirms it. It moves to both people's upcoming lists.</p>
            </li>
            <li>
              <StatusChip status="Completed" />
              <p>After the meeting the teacher marks it done, keeping the record accurate.</p>
            </li>
          </ol>
          <p className="lifecycle-note">
            A teacher can decline a pending request, and either side can cancel an approved one. Both free the slot
            straight away.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
