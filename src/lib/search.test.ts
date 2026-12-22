import { expect, test } from "bun:test";
import { DOCS, ROOT, SHARED } from "../store/fs";
import { seed } from "../store/seed";
import { findFiles } from "./search";

const nodes = seed();
const names = (from: string, name: string, text = "") => findFiles(nodes, from, name, text).map((n) => n.name);

test("a plain name matches part of it, wildcards match all of it", () => {
  expect(names(ROOT, "NOTE")).toEqual(expect.arrayContaining(["notes.txt", "notepad.exe"]));
  expect(names(ROOT, "*.ini").sort()).toEqual(["boot.ini", "system.ini", "win.ini"]);
  expect(names(ROOT, "?otes.txt")).toEqual(["notes.txt"]);
  expect(names(ROOT, "a.b")).toEqual([]); // the dot is a dot, not "any character"
});

test("only what lies below the chosen folder is searched", () => {
  expect(names(DOCS, "sunset")).toEqual(["Sunset.svg"]);
  expect(names(SHARED, "sunset")).toEqual([]);
});

test("a phrase looks inside text files, not at markup or picture data", () => {
  expect(names(ROOT, "", "defragment")).toEqual(["notes.txt"]);
  expect(names(ROOT, "", "font-size")).not.toContain("Welcome.rtf");
  expect(names(ROOT, "", "data:image")).toEqual([]);
});
