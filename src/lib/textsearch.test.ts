import { expect, test } from "bun:test";
import { findText, type Query } from "./textsearch";

const text = "The cat sat. THE CAT concatenates.";
const find = (q: Partial<Query>, from = 0, to = from) =>
  findText(text, { what: "cat", matchCase: false, whole: false, up: false, ...q }, from, to);

test("finds the next match after the selection, ignoring case unless asked", () => {
  expect(find({})).toBe(4);
  expect(find({}, 4, 7)).toBe(17);
  expect(find({ matchCase: true }, 4, 7)).toBe(24); // con-cat-enates
  expect(find({ what: "dog" })).toBe(-1);
  expect(find({ what: "" })).toBe(-1);
});
test("searches up from the start of the selection", () => {
  expect(find({ up: true }, 17, 20)).toBe(4);
  expect(find({ up: true }, 4, 7)).toBe(-1);
  expect(find({ up: true }, 0)).toBe(-1);
});
test("whole words skip matches inside longer ones", () => {
  expect(find({ whole: true }, 17, 20)).toBe(-1);
  expect(find({ whole: true, up: true }, text.length)).toBe(17);
});
test("letters that grow when lower-cased don't shift the result", () => {
  expect(findText("İİ cat", { what: "CAT", matchCase: false, whole: false, up: false }, 0, 0)).toBe(3);
});
