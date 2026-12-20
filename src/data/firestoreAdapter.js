import {
  collection,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  addDoc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { holdsSlot, statusOf, STATUS } from "../lib/schedule";
import {
  ValidationError,
  buildBooking,
  buildOfficeHours,
  canTransition,
  lockId,
  normaliseFaculty,
  slotCode,
} from "./validate";

const APPTS = "appointments";

const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

function watch(q, onData, onError) {
  return onSnapshot(q, (snap) => onData(rows(snap)), onError);
}

/** Subscribes to several queries and emits once every one has delivered. */
function watchAll(queries, combine, onData, onError) {
  const results = new Array(queries.length);
  const seen = new Set();
  const unsubs = queries.map((q, i) =>
    onSnapshot(
      q,
      (snap) => {
        results[i] = rows(snap);
        seen.add(i);
        if (seen.size === queries.length) onData(combine(results));
      },
      onError
    )
  );
  return () => unsubs.forEach((u) => u());
}

function slotError() {
  const err = new Error("Slot already taken");
  err.code = "slot-taken";
  return err;
}

/** A booking created by this version holds a slot lock; legacy ones don't. */
function hasLock(appt) {
  return appt.type === "booking" && appt.teacherId && appt.date && appt.time;
}

function lockRef(appt) {
  return doc(db, "slotLocks", lockId(appt.teacherId, appt.date, appt.time));
}

export const firestoreAdapter = {
  kind: "firestore",

  // ---- reads --------------------------------------------------------------
  watchFaculty(onData, onError) {
    return watch(collection(db, "teachers"), onData, onError);
  },

  watchStudentBookings(uid, onData, onError) {
    return watch(query(collection(db, APPTS), where("studentUid", "==", uid)), onData, onError);
  },

  /** Public availability for one teacher: published office hours plus taken slots. */
  watchAvailability(teacherId, onData, onError) {
    return watchAll(
      [
        query(collection(db, APPTS), where("teacherId", "==", teacherId), where("type", "==", "office-hours")),
        query(collection(db, "slotLocks"), where("teacherId", "==", teacherId)),
      ],
      ([officeHours, locks]) => ({ officeHours, locks }),
      onData,
      onError
    );
  },

  watchTeacherSchedule(directoryId, onData, onError) {
    return watch(query(collection(db, APPTS), where("teacherId", "==", directoryId)), onData, onError);
  },

  watchAllAppointments(onData, onError) {
    return watch(collection(db, APPTS), onData, onError);
  },

  /** People who signed up asking for teacher access (plus legacy self-declared teachers). */
  watchTeacherApplicants(onData, onError) {
    return watchAll(
      [
        query(collection(db, "users"), where("requestedRole", "==", "teacher")),
        query(collection(db, "users"), where("role", "==", "teacher")),
      ],
      ([requested, legacy]) => {
        const byUid = new Map();
        [...legacy, ...requested].forEach((u) => u.uid && byUid.set(u.uid, u));
        return [...byUid.values()];
      },
      onData,
      onError
    );
  },

  watchTeacherAccounts(onData, onError) {
    return watch(collection(db, "teacherAccounts"), onData, onError);
  },

  // ---- student actions ----------------------------------------------------
  async requestBooking(input) {
    const booking = buildBooking(input);
    const bookingRef = doc(collection(db, APPTS));
    const lock = doc(db, "slotLocks", lockId(booking.teacherId, booking.date, booking.time));
    try {
      await runTransaction(db, async (tx) => {
        const existing = await tx.get(lock);
        if (existing.exists()) throw slotError();
        tx.set(bookingRef, { ...booking, createdAt: serverTimestamp() });
        tx.set(lock, {
          teacherId: booking.teacherId,
          date: booking.date,
          time: booking.time,
          slot: slotCode(booking.time),
          bookingId: bookingRef.id,
        });
      });
    } catch (err) {
      // Under the security rules a lost race surfaces as permission-denied
      // (the lock can't be overwritten), so report it as a taken slot.
      if (err.code === "permission-denied") {
        const taken = await getDoc(lock).then((d) => d.exists(), () => false);
        if (taken) throw slotError();
      }
      throw err;
    }
    return { id: bookingRef.id };
  },

  /** Pending requests are withdrawn (deleted), as in the original app. */
  async withdrawBooking(appt) {
    if (statusOf(appt) !== STATUS.PENDING) throw new ValidationError("Only pending requests can be withdrawn.");
    const batch = writeBatch(db);
    batch.delete(doc(db, APPTS, appt.id));
    if (hasLock(appt)) batch.delete(lockRef(appt));
    await batch.commit();
  },

  // ---- status changes (student cancel, teacher approve/decline/complete) ---
  async setBookingStatus(appt, status, role) {
    const from = statusOf(appt);
    if (!canTransition(role, from, status)) {
      throw new ValidationError(`A ${from.toLowerCase()} appointment can't be changed to that status.`);
    }
    const batch = writeBatch(db);
    batch.update(doc(db, APPTS, appt.id), { status, updatedAt: serverTimestamp() });
    if (hasLock(appt) && holdsSlot(appt) && !holdsSlot({ status })) batch.delete(lockRef(appt));
    await batch.commit();
  },

  // ---- teacher actions ----------------------------------------------------
  async publishOfficeHours(input) {
    const record = buildOfficeHours(input);
    const ref = await addDoc(collection(db, APPTS), { ...record, createdAt: serverTimestamp() });
    return { id: ref.id };
  },

  /** Removes an office-hours block or a booking record from the teacher's schedule. */
  async deleteRecord(appt) {
    const batch = writeBatch(db);
    batch.delete(doc(db, APPTS, appt.id));
    if (hasLock(appt) && holdsSlot(appt)) batch.delete(lockRef(appt));
    await batch.commit();
  },

  // ---- admin actions ------------------------------------------------------
  async addFaculty(values) {
    const ref = await addDoc(collection(db, "teachers"), { ...normaliseFaculty(values), createdAt: serverTimestamp() });
    return { id: ref.id };
  },

  async updateFaculty(id, values) {
    await updateDoc(doc(db, "teachers", id), normaliseFaculty(values));
  },

  /** Deleting an entry also removes the teacher account linked to it. */
  async deleteFaculty(entry, linkedAccount) {
    const batch = writeBatch(db);
    batch.delete(doc(db, "teachers", entry.id));
    if (linkedAccount) batch.delete(doc(db, "teacherAccounts", linkedAccount.id));
    await batch.commit();
  },

  async approveTeacher({ applicant, entry, adminUid }) {
    if (!applicant?.uid || !entry?.id) throw new ValidationError("Choose the directory entry for this teacher.");
    const batch = writeBatch(db);
    batch.set(doc(db, "teacherAccounts", applicant.uid), {
      directoryId: entry.id,
      name: entry.name,
      email: (applicant.email || "").toLowerCase(),
      approvedAt: serverTimestamp(),
      approvedBy: adminUid,
    });
    batch.update(doc(db, "teachers", entry.id), {
      uid: applicant.uid,
      email: (applicant.email || entry.email || "").toLowerCase(),
    });
    await batch.commit();
  },

  async revokeTeacher(account, entry) {
    const batch = writeBatch(db);
    batch.delete(doc(db, "teacherAccounts", account.id));
    if (entry) batch.update(doc(db, "teachers", entry.id), { uid: deleteField() });
    await batch.commit();
  },
};
