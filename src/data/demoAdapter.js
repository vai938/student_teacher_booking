// In-memory data adapter for the public demo.
// It implements the same interface as firestoreAdapter but never imports
// Firebase, so nothing done in the demo can reach the real database. State
// lives in this module for the life of the tab: a request made as the demo
// student shows up in the demo teacher's queue, and a reload starts fresh.
import { addDays, holdsSlot, startOfWeek, statusOf, STATUS, toISODate } from "../lib/schedule";
import { ValidationError, buildBooking, buildOfficeHours, canTransition, normaliseFaculty } from "./validate";

const LATENCY = 350;
const wait = (ms = LATENCY) => new Promise((resolve) => setTimeout(resolve, ms));

export const DEMO_TEACHER_DIRECTORY_ID = "demo-f1";

export const demoSessions = {
  student: {
    user: { uid: "demo-student", email: "riya.kapoor@example.edu", displayName: "Riya Kapoor" },
    role: "student",
    teacherAccount: null,
    profile: { name: "Riya Kapoor", requestedRole: "student", hasProfile: true },
  },
  teacher: {
    user: { uid: "demo-teacher", email: "meera.iyer@example.edu", displayName: "Dr. Meera Iyer" },
    role: "teacher",
    teacherAccount: {
      id: "demo-teacher",
      directoryId: DEMO_TEACHER_DIRECTORY_ID,
      name: "Dr. Meera Iyer",
      email: "meera.iyer@example.edu",
    },
    profile: { name: "Dr. Meera Iyer", requestedRole: "teacher", hasProfile: true },
  },
  admin: {
    user: { uid: "demo-admin", email: "admin@example.edu", displayName: "Faculty admin" },
    role: "admin",
    teacherAccount: null,
    profile: { name: "Faculty admin", requestedRole: "student", hasProfile: true },
  },
};

/** Weekday `n` school days from today (negative for the past). */
function schoolDay(n) {
  let d = new Date();
  let remaining = Math.abs(n);
  const step = n >= 0 ? 1 : -1;
  while (remaining > 0) {
    d = addDays(d, step);
    if (d.getDay() !== 0 && d.getDay() !== 6) remaining -= 1;
  }
  return toISODate(d);
}

/** A weekday in the week after this one (0 = Monday). */
function nextWeek(dayIndex) {
  return toISODate(addDays(startOfWeek(new Date()), 7 + dayIndex));
}

function seed() {
  const faculty = [
    { id: DEMO_TEACHER_DIRECTORY_ID, name: "Dr. Meera Iyer", department: "Computer Science", subject: "Data Structures, Algorithms", email: "meera.iyer@example.edu", uid: "demo-teacher" },
    { id: "demo-f2", name: "Prof. Daniel Okafor", department: "Mathematics", subject: "Linear Algebra, Probability", email: "d.okafor@example.edu" },
    { id: "demo-f3", name: "Dr. Sofia Marín", department: "Physics", subject: "Electromagnetism, Optics", email: "" },
    { id: "demo-f4", name: "Dr. Arjun Sethi", department: "Computer Science", subject: "Databases, Distributed Systems", email: "a.sethi@example.edu" },
    { id: "demo-f5", name: "Prof. Hannah Lindqvist", department: "Economics", subject: "Microeconomics, Econometrics", email: "" },
  ];
  const byId = Object.fromEntries(faculty.map((f) => [f.id, f]));
  const riya = demoSessions.student.user;

  const booking = (id, teacherId, student, date, time, subject, reason, status) => ({
    id,
    type: "booking",
    studentUid: student.uid,
    studentName: student.name,
    studentEmail: student.email,
    teacherId,
    teacherName: byId[teacherId].name,
    teacherEmail: byId[teacherId].email,
    department: byId[teacherId].department,
    subject,
    date,
    time,
    reason,
    status,
  });
  const me = { uid: riya.uid, name: "Riya Kapoor", email: riya.email };
  const kabir = { uid: "demo-s2", name: "Kabir Malhotra", email: "kabir.m@example.edu" };
  const ana = { uid: "demo-s3", name: "Ana Petrović", email: "ana.petrovic@example.edu" };
  const leo = { uid: "demo-s4", name: "Leo Brandt", email: "leo.brandt@example.edu" };

  const officeHours = (id, teacherId, date, time, reason) => ({
    id,
    type: "office-hours",
    teacherId,
    teacherUid: teacherId === DEMO_TEACHER_DIRECTORY_ID ? "demo-teacher" : `uid-${teacherId}`,
    teacherName: byId[teacherId].name,
    teacherEmail: byId[teacherId].email,
    createdBy: byId[teacherId].name,
    department: byId[teacherId].department,
    subject: "Office Hours / Open Session",
    date,
    time,
    reason,
    status: STATUS.APPROVED,
  });

  const appointments = [
    booking("demo-a1", DEMO_TEACHER_DIRECTORY_ID, me, schoolDay(2), "10:00 AM", "Data Structures", "Questions on AVL tree rotations before the quiz.", STATUS.PENDING),
    booking("demo-a2", "demo-f2", me, schoolDay(3), "02:30 PM", "Linear Algebra", "Going over my eigenvalue problem set.", STATUS.APPROVED),
    booking("demo-a3", DEMO_TEACHER_DIRECTORY_ID, me, schoolDay(-4), "11:00 AM", "Algorithms", "Feedback on the dynamic programming assignment.", STATUS.COMPLETED),
    booking("demo-a4", "demo-f4", me, schoolDay(-2), "03:30 PM", "Databases", "Normalisation exercise.", STATUS.DECLINED),
    booking("demo-a5", DEMO_TEACHER_DIRECTORY_ID, kabir, schoolDay(1), "11:00 AM", "Algorithms", "Can we go through the greedy proof from Tuesday's lecture?", STATUS.PENDING),
    booking("demo-a6", DEMO_TEACHER_DIRECTORY_ID, ana, schoolDay(3), "01:30 PM", "Data Structures", "Project proposal: a persistent B-tree.", STATUS.PENDING),
    booking("demo-a7", DEMO_TEACHER_DIRECTORY_ID, leo, schoolDay(2), "03:30 PM", "Algorithms", "Midterm regrade question 4.", STATUS.APPROVED),
    booking("demo-a8", DEMO_TEACHER_DIRECTORY_ID, kabir, schoolDay(-3), "09:00 AM", "Data Structures", "Heap implementation review.", STATUS.COMPLETED),
    officeHours("demo-o1", DEMO_TEACHER_DIRECTORY_ID, schoolDay(1), "02:30 PM", "Room 214, open questions on the current problem set."),
    officeHours("demo-o2", DEMO_TEACHER_DIRECTORY_ID, schoolDay(4), "10:00 AM", "Room 214, project check-ins."),
    officeHours("demo-o3", DEMO_TEACHER_DIRECTORY_ID, nextWeek(1), "11:00 AM", "Room 214, exam preparation."),
    officeHours("demo-o4", "demo-f2", schoolDay(2), "09:00 AM", "Maths help desk, Library level 2."),
    officeHours("demo-o5", "demo-f2", nextWeek(3), "02:30 PM", "Maths help desk, Library level 2."),
  ];

  const accounts = [
    { id: "demo-teacher", directoryId: DEMO_TEACHER_DIRECTORY_ID, name: "Dr. Meera Iyer", email: "meera.iyer@example.edu", approvedBy: "demo-admin" },
  ];

  const users = [
    { id: "demo-teacher", uid: "demo-teacher", name: "Dr. Meera Iyer", email: "meera.iyer@example.edu", requestedRole: "teacher" },
    { id: "demo-u2", uid: "demo-u2", name: "Arjun Sethi", email: "a.sethi@example.edu", requestedRole: "teacher" },
    { id: "demo-u3", uid: "demo-u3", name: "Tomás Reyes", email: "t.reyes@example.edu", requestedRole: "teacher" },
  ];

  return { faculty, appointments, accounts, users };
}

function createStore() {
  let state = seed();
  let counter = 0;
  const listeners = new Set();

  const notify = () => listeners.forEach((l) => setTimeout(l, 0));

  return {
    nextId: (prefix) => `${prefix}-${Date.now().toString(36)}-${(counter += 1)}`,
    get: () => state,
    subscribe(select, onData) {
      const listener = () => onData(select(state));
      listeners.add(listener);
      const first = setTimeout(listener, LATENCY);
      return () => {
        clearTimeout(first);
        listeners.delete(listener);
      };
    },
    update(mutate) {
      state = mutate(state);
      notify();
    },
  };
}

const store = createStore();

function slotTaken(state, teacherId, date, time) {
  return state.appointments.some(
    (a) => a.type === "booking" && a.teacherId === teacherId && a.date === date && a.time === time && holdsSlot(a)
  );
}

function findAppt(state, id) {
  const appt = state.appointments.find((a) => a.id === id);
  if (!appt) throw new ValidationError("That record no longer exists.");
  return appt;
}

const patchAppt = (id, patch) => (s) => ({
  ...s,
  appointments: s.appointments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
});

export const demoAdapter = {
  kind: "demo",

  watchFaculty(onData) {
    return store.subscribe((s) => s.faculty, onData);
  },

  watchStudentBookings(uid, onData) {
    return store.subscribe((s) => s.appointments.filter((a) => a.studentUid === uid), onData);
  },

  watchAvailability(teacherId, onData) {
    return store.subscribe(
      (s) => ({
        officeHours: s.appointments.filter((a) => a.type === "office-hours" && a.teacherId === teacherId),
        locks: s.appointments
          .filter((a) => a.type === "booking" && a.teacherId === teacherId && holdsSlot(a))
          .map((a) => ({ id: a.id, teacherId, date: a.date, time: a.time, bookingId: a.id })),
      }),
      onData
    );
  },

  watchTeacherSchedule(directoryId, onData) {
    return store.subscribe((s) => s.appointments.filter((a) => a.teacherId === directoryId), onData);
  },

  watchAllAppointments(onData) {
    return store.subscribe((s) => s.appointments, onData);
  },

  watchTeacherApplicants(onData) {
    return store.subscribe((s) => s.users.filter((u) => u.requestedRole === "teacher"), onData);
  },

  watchTeacherAccounts(onData) {
    return store.subscribe((s) => s.accounts, onData);
  },

  async requestBooking(input) {
    const record = buildBooking(input);
    await wait();
    if (slotTaken(store.get(), record.teacherId, record.date, record.time)) {
      const err = new Error("Slot already taken");
      err.code = "slot-taken";
      throw err;
    }
    const id = store.nextId("demo-a");
    store.update((s) => ({ ...s, appointments: [...s.appointments, { id, ...record }] }));
    return { id };
  },

  async withdrawBooking(appt) {
    if (statusOf(appt) !== STATUS.PENDING) throw new ValidationError("Only pending requests can be withdrawn.");
    await wait();
    store.update((s) => ({ ...s, appointments: s.appointments.filter((a) => a.id !== appt.id) }));
  },

  async setBookingStatus(appt, status, role) {
    const from = statusOf(findAppt(store.get(), appt.id));
    if (!canTransition(role, from, status)) {
      throw new ValidationError(`A ${from.toLowerCase()} appointment can't be changed to that status.`);
    }
    await wait();
    store.update(patchAppt(appt.id, { status }));
  },

  async publishOfficeHours(input) {
    const record = buildOfficeHours(input);
    await wait();
    const id = store.nextId("demo-o");
    store.update((s) => ({ ...s, appointments: [...s.appointments, { id, ...record }] }));
    return { id };
  },

  async deleteRecord(appt) {
    await wait();
    store.update((s) => ({ ...s, appointments: s.appointments.filter((a) => a.id !== appt.id) }));
  },

  async addFaculty(values) {
    const entry = normaliseFaculty(values);
    await wait();
    const id = store.nextId("demo-f");
    store.update((s) => ({ ...s, faculty: [...s.faculty, { id, ...entry }] }));
    return { id };
  },

  async updateFaculty(id, values) {
    const entry = normaliseFaculty(values);
    await wait();
    store.update((s) => ({ ...s, faculty: s.faculty.map((f) => (f.id === id ? { ...f, ...entry } : f)) }));
  },

  async deleteFaculty(entry, linkedAccount) {
    await wait();
    store.update((s) => ({
      ...s,
      faculty: s.faculty.filter((f) => f.id !== entry.id),
      accounts: linkedAccount ? s.accounts.filter((a) => a.id !== linkedAccount.id) : s.accounts,
    }));
  },

  async approveTeacher({ applicant, entry, adminUid }) {
    if (!applicant?.uid || !entry?.id) throw new ValidationError("Choose the directory entry for this teacher.");
    await wait();
    store.update((s) => ({
      ...s,
      accounts: [
        ...s.accounts.filter((a) => a.id !== applicant.uid),
        { id: applicant.uid, directoryId: entry.id, name: entry.name, email: applicant.email, approvedBy: adminUid },
      ],
      faculty: s.faculty.map((f) => (f.id === entry.id ? { ...f, uid: applicant.uid, email: applicant.email || f.email } : f)),
    }));
  },

  async revokeTeacher(account, entry) {
    await wait();
    store.update((s) => ({
      ...s,
      accounts: s.accounts.filter((a) => a.id !== account.id),
      faculty: s.faculty.map((f) => {
        if (!entry || f.id !== entry.id) return f;
        const { uid, ...rest } = f;
        return rest;
      }),
    }));
  },
};
