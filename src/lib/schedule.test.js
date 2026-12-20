import {
  appointmentStart,
  formatSlotRange,
  holdsSlot,
  isOfficeHours,
  isPastSlot,
  parseISODate,
  slotToMinutes,
  splitByTime,
  startOfWeek,
  statusLabel,
  toISODate,
} from "./schedule";
import { canTransition, lockId, normaliseFaculty } from "../data/validate";

describe("slot parsing", () => {
  test("converts 12-hour labels to minutes", () => {
    expect(slotToMinutes("09:00 AM")).toBe(540);
    expect(slotToMinutes("01:30 PM")).toBe(810);
    expect(slotToMinutes("12:00 PM")).toBe(720);
    expect(slotToMinutes("nonsense")).toBeNull();
  });

  test("formats a 30 minute range", () => {
    expect(formatSlotRange("04:30 PM")).toBe("16:30–17:00");
  });

  test("rejects malformed dates", () => {
    expect(parseISODate("2026-02-30")).toBeNull();
    expect(parseISODate("2026-02-28")?.getDate()).toBe(28);
    expect(parseISODate("30/01/2026")).toBeNull();
    expect(parseISODate(undefined)).toBeNull();
  });
});

describe("calendar helpers", () => {
  test("weeks start on Monday", () => {
    const sunday = new Date(2026, 11, 20);
    expect(toISODate(startOfWeek(sunday))).toBe("2026-12-14");
    expect(toISODate(startOfWeek(new Date(2026, 11, 21)))).toBe("2026-12-21");
  });

  test("past slots are not bookable", () => {
    const now = new Date(2026, 11, 21, 10, 15);
    expect(isPastSlot("2026-12-21", "10:00 AM", now)).toBe(true);
    expect(isPastSlot("2026-12-21", "11:00 AM", now)).toBe(false);
  });

  test("appointment start combines date and slot", () => {
    const start = appointmentStart({ date: "2026-12-22", time: "02:30 PM" });
    expect(start.getHours()).toBe(14);
    expect(start.getMinutes()).toBe(30);
  });
});

describe("status rules", () => {
  test("declined is stored as Rejected for compatibility", () => {
    expect(statusLabel("Rejected")).toBe("Declined");
  });

  test("only pending and approved requests hold a slot", () => {
    expect(holdsSlot({ status: "Pending" })).toBe(true);
    expect(holdsSlot({})).toBe(true);
    expect(holdsSlot({ status: "Approved" })).toBe(true);
    expect(holdsSlot({ status: "Rejected" })).toBe(false);
    expect(holdsSlot({ status: "Cancelled" })).toBe(false);
  });

  test("recognises new and legacy office-hours records", () => {
    expect(isOfficeHours({ type: "office-hours" })).toBe(true);
    expect(isOfficeHours({ subject: "Office Hours / Open Session" })).toBe(true);
    expect(isOfficeHours({ subject: "Office Hours / Open Session", studentEmail: "a@b.c" })).toBe(false);
  });

  test("splits upcoming and past, closing finished statuses", () => {
    const now = new Date(2026, 11, 21, 12, 0);
    const { upcoming, past } = splitByTime(
      [
        { id: "a", date: "2026-12-22", time: "10:00 AM", status: "Approved" },
        { id: "b", date: "2026-12-20", time: "10:00 AM", status: "Approved" },
        { id: "c", date: "2026-12-23", time: "10:00 AM", status: "Rejected" },
        { id: "d", date: "2026-12-21", time: "03:30 PM" },
      ],
      now
    );
    expect(upcoming.map((a) => a.id)).toEqual(["d", "a"]);
    expect(past.map((a) => a.id)).toEqual(["c", "b"]);
  });
});

describe("faculty validation", () => {
  test("normalises whitespace and email case", () => {
    expect(
      normaliseFaculty({ name: "  Dr.  Asha  Rao ", department: "Physics", subject: "Optics", email: "A.Rao@Uni.edu " })
    ).toEqual({ name: "Dr. Asha Rao", department: "Physics", subject: "Optics", email: "a.rao@uni.edu" });
  });

  test("requires name, department and subject", () => {
    expect(() => normaliseFaculty({ name: "", department: "x", subject: "y" })).toThrow();
    expect(() => normaliseFaculty({ name: "x", department: "x", subject: "y", email: "bad" })).toThrow();
  });
});

describe("booking rules", () => {
  test("slot lock ids are stable and readable", () => {
    expect(lockId("t1", "2026-12-22", "01:30 PM")).toBe("t1_2026-12-22_1330");
  });

  test("status transitions match the security rules", () => {
    expect(canTransition("student", "Pending", "Cancelled")).toBe(true);
    expect(canTransition("student", "Pending", "Approved")).toBe(false);
    expect(canTransition("teacher", "Pending", "Approved")).toBe(true);
    expect(canTransition("teacher", "Completed", "Pending")).toBe(false);
  });
});
