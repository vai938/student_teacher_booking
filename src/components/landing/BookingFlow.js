import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AppointmentRow from "../AppointmentRow";
import Timetable from "../Timetable";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import {
  SLOTS,
  STATUS,
  addDays,
  fmt,
  formatSlotRange,
  formatSlotStart,
  parseISODate,
  slotKey,
  startOfWeek,
  toISODate,
  weekdays,
} from "../../lib/schedule";

/*
 * The landing-page walkthrough: one booking seen from both portals at once.
 * It is built from the app's own Timetable and AppointmentRow components and
 * runs entirely in local state. Nothing here reads or writes any data.
 *
 * Stages: 0 idle, 1 slot picked, 2 request sent (pending, in the queue),
 * 3 teacher approved, 4 confirmed on the student's side.
 */

const NOTE = "Going over question 3 of the problem set.";
const CANCELLED = Symbol("cancelled");

const STEPS = [
  {
    title: "Pick a free slot",
    text: "Riya opens Dr. Iyer's week and chooses a 30-minute slot.",
  },
  {
    title: "The slot is held",
    text: "The booking and a slot lock are written in one transaction, so nobody else can take that time.",
  },
  {
    title: "The teacher approves",
    text: "The request arrives at the top of Dr. Iyer's queue. One click approves it.",
  },
  {
    title: "Confirmed on both sides",
    text: "Riya's slot turns green and the meeting moves to both upcoming lists.",
  },
];

function useFlowWeek() {
  return useMemo(() => {
    const monday = addDays(startOfWeek(new Date()), 7);
    const days = weekdays(monday);
    const iso = days.map(toISODate);
    const k = (d, s) => slotKey(iso[d], SLOTS[s]);
    const office = new Set([k(0, 1), k(0, 2), k(2, 3), k(2, 4), k(2, 5), k(4, 0), k(4, 1)]);
    const booked = new Set([k(0, 2), k(1, 2), k(1, 5), k(2, 3), k(3, 1), k(3, 3), k(4, 6)]);
    const queue = [
      {
        id: "flow-kabir",
        type: "booking",
        studentName: "Kabir Malhotra",
        subject: "Algorithms",
        department: "Computer Science",
        date: iso[1],
        time: SLOTS[2],
        reason: "Can we go through the greedy proof from Tuesday's lecture?",
      },
      {
        id: "flow-ana",
        type: "booking",
        studentName: "Ana Petrović",
        subject: "Data Structures",
        department: "Computer Science",
        date: iso[3],
        time: SLOTS[3],
        reason: "Project proposal: a persistent B-tree.",
      },
    ];
    return { monday, days, office, booked, queue, defaultTarget: { date: iso[2], time: SLOTS[4] } };
  }, []);
}

function Avatar({ initials, tone }) {
  return (
    <span className={`flow-avatar flow-avatar-${tone}`} aria-hidden="true">
      {initials}
    </span>
  );
}

function Cursor({ cursor }) {
  return (
    <div
      className={`flow-cursor${cursor.visible ? " is-visible" : ""}${cursor.pressed ? " is-pressed" : ""}`}
      style={{ transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)` }}
      aria-hidden="true"
    >
      <svg width="22" height="24" viewBox="0 0 22 24">
        <path
          d="M3 2.2l14.6 10.3-6.4 1.2 3.7 7.4-2.9 1.4-3.6-7.4-5 4.2z"
          fill="#201a1e"
          stroke="#fff"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className="flow-cursor-ring" />
    </div>
  );
}

export default function BookingFlow() {
  const { monday, days, office, booked, queue, defaultTarget } = useFlowWeek();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const paneMode = useMediaQuery("(max-width: 960px)");
  const compact = useMediaQuery("(max-width: 600px)");

  const [stage, setStage] = useState(0);
  const [target, setTarget] = useState(defaultTarget);
  const [typed, setTyped] = useState("");
  const [pane, setPane] = useState("student");
  const [activeDay, setActiveDay] = useState(defaultTarget.date);
  const [others, setOthers] = useState({}); // local approve/decline on the other queue rows
  const [cursor, setCursor] = useState({ x: 40, y: 40, visible: false, pressed: false });
  const [flight, setFlight] = useState(null); // { text, tone }
  const [running, setRunning] = useState(false);
  const [announce, setAnnounce] = useState("");

  const windowRef = useRef(null);
  const flightRef = useRef(null);
  const runId = useRef(0);
  const shortcuts = useRef({});
  const started = useRef(false);
  const visitorActed = useRef(false);
  // Only announce stages the visitor caused, not the autoplay on page load.
  const say = useCallback((text) => {
    if (visitorActed.current) setAnnounce(text);
  }, []);
  const live = useRef({ paneMode, compact });
  live.current = { paneMode, compact };

  // In reduced motion the preview opens on the finished state.
  useEffect(() => {
    if (reduced && !started.current) {
      setStage(4);
      setTyped(NOTE);
    }
  }, [reduced]);

  const cancel = useCallback(() => {
    runId.current += 1;
    shortcuts.current = {};
    setRunning(false);
    setCursor((c) => ({ ...c, visible: false, pressed: false }));
    setFlight(null);
  }, []);

  useEffect(() => {
    const ids = runId;
    return () => {
      ids.current += 1;
    };
  }, []);

  const play = useCallback(
    async (slot, { fromUser = false } = {}) => {
      const id = ++runId.current;
      shortcuts.current = {};
      const alive = () => {
        if (runId.current !== id) throw CANCELLED;
      };
      /** Waits `ms`, or less if the visitor clicks the matching control (`key`). */
      const wait = (ms, key) =>
        new Promise((resolve) => {
          const done = () => {
            clearTimeout(timer);
            if (key) delete shortcuts.current[key];
            resolve();
          };
          const timer = setTimeout(done, ms);
          if (key) shortcuts.current[key] = done;
        }).then(alive);

      const rectOf = (selector) => {
        const root = windowRef.current;
        const el = root?.querySelector(selector);
        if (!root || !el) return null;
        const r = el.getBoundingClientRect();
        const w = root.getBoundingClientRect();
        return { x: r.left - w.left, y: r.top - w.top, w: r.width, h: r.height };
      };

      const moveTo = async (selector, key) => {
        const r = rectOf(selector);
        if (r) setCursor({ x: r.x + r.w * 0.55, y: r.y + r.h * 0.55, visible: true, pressed: false });
        await wait(720, key);
      };

      const press = async () => {
        setCursor((c) => ({ ...c, pressed: true }));
        await wait(160);
        setCursor((c) => ({ ...c, pressed: false }));
      };

      const fly = async (from, to, text, tone) => {
        if (live.current.paneMode) return;
        const a = rectOf(from);
        const b = rectOf(to);
        if (!a || !b) return;
        setFlight({ text, tone });
        await wait(16);
        const el = flightRef.current;
        if (!el) return;
        const start = `translate3d(${a.x + a.w / 2}px, ${a.y + a.h / 2}px, 0) translate(-50%, -50%)`;
        const end = `translate3d(${b.x + b.w / 2}px, ${b.y + b.h / 2}px, 0) translate(-50%, -50%)`;
        const anim = el.animate(
          [
            { transform: `${start} scale(0.7)`, opacity: 0 },
            { transform: `${start} scale(1)`, opacity: 1, offset: 0.12 },
            { transform: `${end} scale(1)`, opacity: 1, offset: 0.86 },
            { transform: `${end} scale(0.85)`, opacity: 0 },
          ],
          { duration: 820, easing: "cubic-bezier(0.65, 0, 0.25, 1)", fill: "forwards" }
        );
        await anim.finished.catch(() => {});
        alive();
        setFlight(null);
      };

      setRunning(true);
      setFlight(null);
      setTarget(slot);
      setActiveDay(slot.date);
      setOthers({});
      setTyped("");
      setPane("student");
      setStage(0);

      try {
        if (!fromUser) {
          await wait(60);
          await moveTo('[data-marker="target"]');
          await press();
        }
        setStage(1);
        say(STEPS[0].title);
        await wait(360);
        for (let i = 1; i <= NOTE.length; i += 1) {
          setTyped(NOTE.slice(0, i));
          await wait(22);
        }
        await wait(240);
        await moveTo('[data-flow="send"]', "send");
        await press();
        setStage(2);
        say(`${STEPS[1].title}. ${STEPS[1].text}`);
        await wait(140);
        await fly('[data-marker="target"]', '[data-flow="queue"]', `Request, ${formatSlotStart(slot.time)}`, "pending");
        if (live.current.paneMode) {
          await wait(900);
          setPane("teacher");
          await wait(500);
        } else {
          await wait(450);
        }
        await moveTo('[data-flow="approve"]', "approve");
        await wait(320, "approve");
        await press();
        setStage(3);
        say(STEPS[2].title);
        await wait(380);
        await fly(".flow-queue .is-new .status-chip", '[data-marker="target"]', "Approved", "approved");
        if (live.current.paneMode) {
          await wait(700);
          setPane("student");
          await wait(350);
        }
        setStage(4);
        say(`${STEPS[3].title}. ${STEPS[3].text}`);
        setCursor((c) => ({ ...c, visible: false }));
        setRunning(false);
      } catch (err) {
        if (err !== CANCELLED) throw err;
      }
    },
    [say]
  );

  // Play once, when the window first scrolls into view.
  useEffect(() => {
    if (reduced || started.current || !windowRef.current) return undefined;
    let timer;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          timer = setTimeout(() => play(defaultTarget), 650);
          io.disconnect();
        }
      },
      { threshold: 0.45 }
    );
    io.observe(windowRef.current);
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, [reduced, play, defaultTarget]);

  // --- Visitor controls ---------------------------------------------------
  const pickSlot = (slot) => {
    started.current = true;
    visitorActed.current = true;
    if (reduced) {
      cancel();
      setTarget(slot);
      setTyped(NOTE);
      setOthers({});
      setStage(1);
      setAnnounce(`${STEPS[0].title}. Select Send request to continue.`);
      return;
    }
    play(slot, { fromUser: true });
  };

  const send = () => {
    visitorActed.current = true;
    if (shortcuts.current.send) {
      shortcuts.current.send();
    } else if (stage === 1) {
      cancel();
      setTyped(NOTE);
      setStage(2);
      setAnnounce(`${STEPS[1].title}. ${STEPS[1].text}`);
    }
  };

  const approve = () => {
    visitorActed.current = true;
    if (shortcuts.current.approve) {
      shortcuts.current.approve();
    } else if (stage === 2) {
      cancel();
      setStage(4);
      setAnnounce(`${STEPS[3].title}. ${STEPS[3].text}`);
    }
  };

  const decline = () => {
    visitorActed.current = true;
    cancel();
    setStage(0);
    setAnnounce("Declined. The slot is open again.");
  };

  const jump = (next) => {
    started.current = true;
    visitorActed.current = true;
    cancel();
    setTyped(NOTE);
    setOthers({});
    setStage(next);
    if (paneMode) setPane(next === 3 ? "teacher" : "student");
    setAnnounce(`${STEPS[next - 1].title}. ${STEPS[next - 1].text}`);
  };

  const replay = () => {
    started.current = true;
    visitorActed.current = true;
    if (reduced) {
      jump(1);
      return;
    }
    play(defaultTarget);
  };

  // --- Student view -------------------------------------------------------
  const targetKey = slotKey(target.date, target.time);
  const renderCell = (date, time) => {
    const key = slotKey(date, time);
    const isTarget = key === targetKey;
    if (isTarget && stage === 1) {
      return { state: office.has(key) ? "office" : "free", title: "Selected", selected: true, onSelect: () => {}, describe: "selected", marker: "target" };
    }
    if (isTarget && (stage === 2 || stage === 3)) {
      return { state: "pending", title: "Your request", detail: "Pending", describe: "your request, pending", marker: "target" };
    }
    if (isTarget && stage === 4) {
      return { state: "approved", title: "Confirmed", detail: "Dr. Meera Iyer", describe: "your appointment, confirmed", marker: "target" };
    }
    if (booked.has(key)) return { state: "booked", title: "Booked", describe: "already booked" };
    const onSelect = () => pickSlot({ date, time });
    const marker = isTarget ? "target" : undefined;
    if (office.has(key)) {
      return { state: "office", title: "Office hours", detail: "Room 214", onSelect, describe: "office hours, select to try a request", marker };
    }
    return { state: "free", title: "", onSelect, describe: "free, select to try a request", marker };
  };

  // --- Teacher view -------------------------------------------------------
  const riya = {
    id: "flow-riya",
    type: "booking",
    studentName: "Riya Kapoor",
    subject: "Algorithms",
    department: "Computer Science",
    date: target.date,
    time: target.time,
    reason: NOTE,
    status: stage >= 3 ? STATUS.APPROVED : STATUS.PENDING,
  };
  const rows = [...(stage >= 2 ? [riya] : []), ...queue.map((q) => ({ ...q, status: others[q.id] || STATUS.PENDING }))];
  const waitingCount = rows.filter((r) => r.status === STATUS.PENDING).length;

  const rowActions = (row) => {
    if (row.status !== STATUS.PENDING) return null;
    if (row.id === "flow-riya") {
      return (
        <>
          <button type="button" className="btn btn-approve btn-sm" data-flow="approve" onClick={approve}>
            Approve
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={decline}>
            Decline
          </button>
        </>
      );
    }
    return (
      <>
        <button type="button" className="btn btn-approve btn-sm" onClick={() => setOthers((o) => ({ ...o, [row.id]: STATUS.APPROVED }))}>
          Approve
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOthers((o) => ({ ...o, [row.id]: STATUS.DECLINED }))}>
          Decline
        </button>
      </>
    );
  };

  const targetDay = parseISODate(target.date);
  const activeStep = stage === 0 ? -1 : stage - 1;
  const showStudent = !paneMode || pane === "student";
  const showTeacher = !paneMode || pane === "teacher";

  return (
    <div className="flow">
      <div
        ref={windowRef}
        className={`flow-window${running ? " is-running" : ""}`}
        role="region"
        aria-label="Interactive preview: one booking, seen by the student and the teacher"
      >
        <div className="flow-bar">
          <span className="flow-bar-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="flow-bar-title">CampusConnect</span>
          {paneMode && (
            <div className="flow-switch" role="group" aria-label="Choose which portal to show">
              <button type="button" aria-pressed={pane === "student"} onClick={() => setPane("student")}>
                Student
              </button>
              <button type="button" aria-pressed={pane === "teacher"} onClick={() => setPane("teacher")}>
                Teacher
                {stage === 2 && <span className="flow-switch-dot" aria-label="(new request)" />}
              </button>
            </div>
          )}
          <button type="button" className="flow-replay" onClick={replay}>
            <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 8a5.5 5.5 0 1 0 1.7-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M2 1.8v3.6h3.6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Replay
          </button>
        </div>

        <div className="flow-panes">
          <section className="flow-pane flow-pane-student" hidden={!showStudent} aria-label="Student portal, Riya Kapoor">
            <header className="flow-pane-head">
              <Avatar initials="RK" tone="student" />
              <div className="flow-pane-who">
                <p className="flow-pane-name">Riya Kapoor</p>
                <p className="flow-pane-role">Student portal</p>
              </div>
              <p className="flow-pane-week">
                Next week
                <span>{fmt.weekRange(monday)}</span>
              </p>
            </header>
            <div className="flow-teacher-line">
              <h3 className="display">Dr. Meera Iyer</h3>
              <p>Computer Science, Algorithms</p>
            </div>
            <div className="flow-grid">
              <Timetable
                days={days}
                slots={SLOTS}
                renderCell={renderCell}
                compact={compact}
                activeDay={activeDay}
                onActiveDayChange={setActiveDay}
                caption="Dr. Meera Iyer's timetable in the preview"
                todayISO=""
              />
            </div>

            {stage === 1 && (
              <div
                className={`flow-composer${SLOTS.indexOf(target.time) >= 4 ? " is-top" : ""}`}
                role="group"
                aria-label="Request form in the preview"
              >
                <div className="flow-composer-when">
                  <strong>{targetDay ? fmt.dayLong(targetDay) : ""}</strong>
                  <span>{formatSlotRange(target.time)}</span>
                </div>
                <dl className="flow-composer-fields">
                  <div>
                    <dt>Course</dt>
                    <dd>Algorithms</dd>
                  </div>
                  <div className="flow-composer-note">
                    <dt>What would you like to discuss?</dt>
                    <dd>
                      {typed}
                      <span className="flow-caret" aria-hidden="true" />
                    </dd>
                  </div>
                </dl>
                <button type="button" className="btn btn-primary btn-sm" data-flow="send" onClick={send}>
                  Send request
                </button>
              </div>
            )}

            {(stage === 2 || stage === 3) && (
              <p className="flow-toast" key="sent">
                <span className="flow-toast-dot is-pending" aria-hidden="true" />
                Request sent. The slot is held while Dr. Iyer replies.
              </p>
            )}
            {stage === 4 && (
              <p className="flow-toast" key="done">
                <span className="flow-toast-dot is-approved" aria-hidden="true" />
                Dr. Iyer approved your request for {targetDay ? fmt.dayMedium(targetDay) : ""}, {formatSlotStart(target.time)}.
              </p>
            )}
          </section>

          <section className="flow-pane flow-pane-teacher" hidden={!showTeacher} aria-label="Teacher portal, Dr. Meera Iyer">
            <header className="flow-pane-head">
              <Avatar initials="MI" tone="teacher" />
              <div className="flow-pane-who">
                <p className="flow-pane-name">Dr. Meera Iyer</p>
                <p className="flow-pane-role">Teacher portal</p>
              </div>
            </header>
            <div className="flow-tabs" aria-hidden="true">
              <span className="is-active">
                Requests <span className="portal-view-count">{waitingCount}</span>
              </span>
              <span>Timetable</span>
              <span>History</span>
            </div>
            <p className="flow-section">Waiting for a reply</p>
            <ul className="appt-list flow-queue" data-flow="queue">
              {rows.map((row) => (
                <AppointmentRow
                  key={row.id}
                  appt={row}
                  perspective="teacher"
                  highlight={row.id === "flow-riya"}
                  actions={rowActions(row)}
                />
              ))}
            </ul>
          </section>
        </div>

        <Cursor cursor={cursor} />
        {flight && (
          <div ref={flightRef} className={`flow-flight is-${flight.tone}`} aria-hidden="true">
            {flight.text}
          </div>
        )}
      </div>

      <div className="flow-foot">
        <ol className="flow-steps">
          {STEPS.map((s, i) => {
            const state = i < activeStep ? "is-done" : i === activeStep ? "is-active" : "";
            return (
              <li key={s.title}>
                <button
                  type="button"
                  className={`flow-step ${state}`}
                  aria-current={i === activeStep ? "step" : undefined}
                  onClick={() => jump(i + 1)}
                >
                  <span className="flow-step-num" aria-hidden="true">
                    {i < activeStep ? (
                      <svg width="12" height="12" viewBox="0 0 12 12">
                        <path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span className="flow-step-title">{s.title}</span>
                  <span className="flow-step-text">{s.text}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <p className="flow-caption">{STEPS[Math.max(activeStep, 0)].text}</p>
        <p className="flow-note">
          {reduced
            ? "Animation is off because your device asks for reduced motion, so the preview shows where the booking ends up. Select a step to see each stage, or pick an open slot to walk through it yourself."
            : "Select any open slot in the student view to run it yourself. The preview runs in your browser and saves nothing."}
        </p>
        <p className="visually-hidden" aria-live="polite">
          {announce}
        </p>
      </div>
    </div>
  );
}
