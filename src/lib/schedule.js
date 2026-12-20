// Scheduling primitives shared by the student and teacher views.
// Appointments store `date` as "YYYY-MM-DD" (local calendar date) and `time`
// as one of the slot labels below, e.g. "10:00 AM" — the format the original
// app wrote, so existing records are read without migration.

export const SLOT_MINUTES = 30;

export const SLOTS = [
  "09:00 AM",
  "10:00 AM",
  "11:00 AM",
  "01:30 PM",
  "02:30 PM",
  "03:30 PM",
  "04:30 PM",
];

/** Weeks ahead (including the current one) a student can browse. */
export const BOOKING_HORIZON_WEEKS = 4;

export const STATUS = {
  PENDING: "Pending",
  APPROVED: "Approved",
  COMPLETED: "Completed",
  DECLINED: "Rejected", // stored value used by the original app
  CANCELLED: "Cancelled",
};

const STATUS_LABELS = {
  Pending: "Pending",
  Approved: "Approved",
  Completed: "Completed",
  Rejected: "Declined",
  Cancelled: "Cancelled",
};

export function statusOf(appt) {
  return STATUS_LABELS[appt?.status] ? appt.status : STATUS.PENDING;
}

export function statusLabel(status) {
  return STATUS_LABELS[status] || "Pending";
}

/** A request still holds its slot while it's pending or approved. */
export function holdsSlot(appt) {
  const s = statusOf(appt);
  return s === STATUS.PENDING || s === STATUS.APPROVED;
}

const LEGACY_OFFICE_HOURS_SUBJECT = "Office Hours / Open Session";

/** Office-hours blocks are published by teachers and have no student. */
export function isOfficeHours(appt) {
  if (!appt) return false;
  if (appt.type === "office-hours") return true;
  return !appt.studentEmail && appt.subject === LEGACY_OFFICE_HOURS_SUBJECT;
}

export function pad(n) {
  return String(n).padStart(2, "0");
}

export function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISODate(iso) {
  if (typeof iso !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // Reject dates that JavaScript would silently roll over (e.g. 2026-02-30).
  if (d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
  return d;
}

/** "10:00 AM" -> minutes after midnight, or null if unparseable. */
export function slotToMinutes(label) {
  if (typeof label !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(label.trim());
  if (!m) return null;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  return h * 60 + Number(m[2]);
}

function minutesToClock(mins) {
  return `${Math.floor(mins / 60)}:${pad(mins % 60)}`;
}

/** "10:00 AM" -> "10:00" (24-hour, the way timetables print it). */
export function formatSlotStart(label) {
  const mins = slotToMinutes(label);
  return mins == null ? label || "" : minutesToClock(mins);
}

/** "10:00 AM" -> "10:00–10:30". */
export function formatSlotRange(label) {
  const mins = slotToMinutes(label);
  if (mins == null) return label || "";
  return `${minutesToClock(mins)}–${minutesToClock(mins + SLOT_MINUTES)}`;
}

/** Start of an appointment as a Date, or null if the record is malformed. */
export function appointmentStart(appt) {
  const day = parseISODate(appt?.date);
  if (!day) return null;
  const mins = slotToMinutes(appt.time) ?? slotToMinutes(SLOTS[0]);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(mins / 60), mins % 60);
}

export function isPastSlot(isoDate, slot, now = new Date()) {
  const start = appointmentStart({ date: isoDate, time: slot });
  return !start || start.getTime() <= now.getTime();
}

/** Monday of the week containing `date`. */
export function startOfWeek(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  return d;
}

/** Monday–Friday of the week starting at `monday`. */
export function weekdays(monday) {
  return [0, 1, 2, 3, 4].map((i) => addDays(monday, i));
}

const dayShort = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const dayLong = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long" });
const dayMedium = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const monthShort = new Intl.DateTimeFormat("en-GB", { month: "short" });
const rangeFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

export const fmt = {
  dayShort: (d) => dayShort.format(d),
  dayLong: (d) => dayLong.format(d),
  dayMedium: (d) => dayMedium.format(d),
  monthShort: (d) => monthShort.format(d),
  weekRange: (monday) => `${rangeFmt.format(monday)} – ${rangeFmt.format(addDays(monday, 4))}`,
};

/** Monday of the first week worth showing: next week once this one's school days are over. */
export function firstBookableMonday(now = new Date()) {
  const weekend = now.getDay() === 0 || now.getDay() === 6;
  return startOfWeek(weekend ? addDays(now, 2) : now);
}

/** "This week", "Next week", "Last week" or "In 3 weeks", relative to today. */
export function weekLabel(monday, now = new Date()) {
  const diff = Math.round((monday.getTime() - startOfWeek(now).getTime()) / (7 * 24 * 3600 * 1000));
  if (diff === 0) return "This week";
  if (diff === 1) return "Next week";
  if (diff === -1) return "Last week";
  return diff > 0 ? `In ${diff} weeks` : `${-diff} weeks ago`;
}

export function slotKey(isoDate, slot) {
  return `${isoDate}|${slot}`;
}

/** Splits appointments into upcoming (soonest first) and past (latest first). */
export function splitByTime(appointments, now = new Date()) {
  const upcoming = [];
  const past = [];
  appointments.forEach((a) => {
    const start = appointmentStart(a);
    const s = statusOf(a);
    const closed = s === STATUS.COMPLETED || s === STATUS.DECLINED || s === STATUS.CANCELLED;
    if (!start || start.getTime() < now.getTime() || closed) past.push(a);
    else upcoming.push(a);
  });
  const startMs = (a) => appointmentStart(a)?.getTime() || 0;
  upcoming.sort((a, b) => startMs(a) - startMs(b));
  past.sort((a, b) => startMs(b) - startMs(a));
  return { upcoming, past };
}
