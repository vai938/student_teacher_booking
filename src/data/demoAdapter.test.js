import { addDays, startOfWeek, toISODate } from "../lib/schedule";
import { DEMO_TEACHER_DIRECTORY_ID, demoAdapter, demoSessions } from "./demoAdapter";

const teacher = { id: DEMO_TEACHER_DIRECTORY_ID, name: "Dr. Meera Iyer", department: "Computer Science" };
// A Wednesday two weeks out is always bookable.
const date = toISODate(addDays(startOfWeek(new Date()), 16));

function once(subscribe) {
  return new Promise((resolve) => {
    const unsubscribe = subscribe((data) => {
      unsubscribe();
      resolve(data);
    });
  });
}

describe("demo adapter", () => {
  test("a booked slot can't be booked twice", async () => {
    const input = { session: demoSessions.student, teacher, date, time: "09:00 AM", subject: "Algorithms", studentName: "Riya" };
    await demoAdapter.requestBooking(input);
    await expect(demoAdapter.requestBooking(input)).rejects.toMatchObject({ code: "slot-taken" });
  });

  test("a student's request reaches the teacher's schedule", async () => {
    const schedule = await once((cb) => demoAdapter.watchTeacherSchedule(DEMO_TEACHER_DIRECTORY_ID, cb));
    expect(schedule.some((a) => a.date === date && a.time === "09:00 AM" && a.studentUid === "demo-student")).toBe(true);
  });

  test("declining frees the slot", async () => {
    const schedule = await once((cb) => demoAdapter.watchTeacherSchedule(DEMO_TEACHER_DIRECTORY_ID, cb));
    const appt = schedule.find((a) => a.date === date && a.time === "09:00 AM");
    await demoAdapter.setBookingStatus(appt, "Rejected", "teacher");
    const availability = await once((cb) => demoAdapter.watchAvailability(DEMO_TEACHER_DIRECTORY_ID, cb));
    expect(availability.locks.some((l) => l.date === date && l.time === "09:00 AM")).toBe(false);
  });

  test("rejects transitions a role isn't allowed to make", async () => {
    const schedule = await once((cb) => demoAdapter.watchTeacherSchedule(DEMO_TEACHER_DIRECTORY_ID, cb));
    const declined = schedule.find((a) => a.status === "Rejected");
    await expect(demoAdapter.setBookingStatus(declined, "Approved", "teacher")).rejects.toThrow();
  });

  test("past slots can't be requested", async () => {
    const past = toISODate(addDays(new Date(), -7));
    await expect(
      demoAdapter.requestBooking({ session: demoSessions.student, teacher, date: past, time: "09:00 AM", subject: "x", studentName: "y" })
    ).rejects.toThrow(/already started/);
  });
});
