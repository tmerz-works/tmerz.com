import { expect, test } from "vite-plus/test";
import { isNightTime } from "./theme";

const at = (h: number, m = 0) => new Date(2026, 11, 23, h, m);

test("night runs from 19:00 to 7:00 local time", () => {
  expect(isNightTime(at(6, 59))).toBe(true);
  expect(isNightTime(at(7, 0))).toBe(false);
  expect(isNightTime(at(12, 0))).toBe(false);
  expect(isNightTime(at(18, 59))).toBe(false);
  expect(isNightTime(at(19, 0))).toBe(true);
  expect(isNightTime(at(0, 0))).toBe(true);
});
