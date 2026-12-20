import { initialsOf } from "./Monogram";

test("uses first and last name, skipping academic titles", () => {
  expect(initialsOf("Dr. Meera Iyer")).toBe("MI");
  expect(initialsOf("Prof. Hannah Lindqvist")).toBe("HL");
  expect(initialsOf("Riya Kapoor")).toBe("RK");
});

test("handles single names and empty values", () => {
  expect(initialsOf("ana")).toBe("A");
  expect(initialsOf("  ")).toBe("?");
  expect(initialsOf(undefined)).toBe("?");
});
