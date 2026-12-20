// Input validation shared by the Firestore and demo adapters, so both reject
// the same things with the same messages. Firestore rules repeat the checks
// server-side; these exist to give people a clear message before a write.
import { SLOTS, isPastSlot, parseISODate, slotToMinutes, pad } from "../lib/schedule";

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function oneLine(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function paragraph(value, max) {
  return String(value ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
}

export function assertBookableSlot(date, time, now = new Date()) {
  if (!parseISODate(date)) throw new ValidationError("Pick a date.");
  if (!SLOTS.includes(time)) throw new ValidationError("Pick one of the listed time slots.");
  if (isPastSlot(date, time, now)) throw new ValidationError("That slot has already started. Pick a later one.");
}

/** "10:00 AM" -> "1000"; used in slot lock ids. */
export function slotCode(time) {
  const mins = slotToMinutes(time);
  return `${pad(Math.floor(mins / 60))}${pad(mins % 60)}`;
}

export function lockId(teacherId, date, time) {
  return `${teacherId}_${date}_${slotCode(time)}`;
}

export function buildBooking({ session, teacher, date, time, subject, message, studentName }) {
  assertBookableSlot(date, time);
  if (!teacher?.id) throw new ValidationError("Choose a teacher first.");
  const name = oneLine(studentName, 120);
  const topic = oneLine(subject, 120);
  if (!name) throw new ValidationError("Add your name so the teacher knows who's coming.");
  if (!topic) throw new ValidationError("Add the course or subject you want to discuss.");
  return {
    type: "booking",
    studentUid: session.user.uid,
    studentName: name,
    studentEmail: oneLine(session.user.email, 254),
    teacherId: teacher.id,
    teacherName: oneLine(teacher.name, 120),
    teacherEmail: oneLine(teacher.email, 254).toLowerCase(),
    department: oneLine(teacher.department, 120),
    subject: topic,
    date,
    time,
    reason: paragraph(message, 1000),
    status: "Pending",
  };
}

export function buildOfficeHours({ session, date, time, department, notes }) {
  assertBookableSlot(date, time);
  const account = session.teacherAccount;
  if (!account?.directoryId) throw new ValidationError("Your account isn't linked to a directory entry yet.");
  const text = paragraph(notes, 1000);
  if (!text) throw new ValidationError("Add a short note, such as the room or what the session covers.");
  const name = oneLine(account.name || session.profile?.name, 120);
  return {
    type: "office-hours",
    teacherId: account.directoryId,
    teacherUid: session.user.uid,
    teacherName: name,
    teacherEmail: oneLine(session.user.email, 254).toLowerCase(),
    createdBy: name || "Teacher",
    date,
    time,
    department: oneLine(department, 120),
    subject: "Office Hours / Open Session",
    reason: text,
    status: "Approved",
  };
}

export function normaliseFaculty({ name, department, subject, email }) {
  const entry = {
    name: oneLine(name, 120),
    department: oneLine(department, 120),
    subject: oneLine(subject, 160),
    email: oneLine(email, 254).toLowerCase(),
  };
  if (!entry.name) throw new ValidationError("Enter the teacher's name.");
  if (!entry.department) throw new ValidationError("Enter a department.");
  if (!entry.subject) throw new ValidationError("Enter at least one subject.");
  if (entry.email && !EMAIL_RE.test(entry.email)) {
    throw new ValidationError("Enter a valid email address, or leave it blank.");
  }
  return entry;
}

/** Status changes each role may make. Mirrors firestore.rules. */
export const TRANSITIONS = {
  student: { Pending: ["Cancelled"], Approved: ["Cancelled"] },
  teacher: {
    Pending: ["Approved", "Rejected"],
    Approved: ["Completed", "Cancelled"],
  },
};

export function canTransition(role, from, to) {
  return Boolean(TRANSITIONS[role]?.[from]?.includes(to));
}
