import { expect, test } from "bun:test";
import { nextCpu, processes, storageBytes } from "./taskmgr";

test("every window gets a process with a stable PID; dialogs like Run don't", () => {
  const wins = [
    { id: "a", appId: "notepad" },
    { id: "b", appId: "run" },
    { id: "c", appId: "display" },
  ];
  const a = processes(wins, "Ada"),
    b = processes(wins, "Ada");
  const own = a.filter((p) => p.winId);
  expect(own.map((p) => p.image)).toEqual(["notepad.exe", "rundll32.exe"]);
  expect(own.map((p) => p.pid)).toEqual(b.filter((p) => p.winId).map((p) => p.pid));
  expect(a.find((p) => p.image === "explorer.exe")?.user).toBe("Ada");
  expect(new Set(a.map((p) => p.pid)).size).toBe(a.length);
});

test("a program that runs without a window is listed too, once", () => {
  const list = processes([{ id: "m", appId: "msnmsgr" }], "Ada", ["msnmsgr.exe"]);
  expect(list.filter((p) => p.image === "msnmsgr.exe")).toHaveLength(1);
  expect(new Set(list.map((p) => p.pid)).size).toBe(list.length);
});

test("CPU readings stay within 0..100 and move toward the load", () => {
  let v = 0;
  for (let i = 0; i < 50; i++) v = nextCpu(v, 10, () => 0.5);
  expect(v).toBeGreaterThan(25);
  expect(nextCpu(100, 0, () => 1)).toBeLessThanOrEqual(100);
  expect(nextCpu(0, 0, () => 0)).toBeGreaterThanOrEqual(0);
});

test("storage size counts keys and values as UTF-16", () => {
  const m = new Map([["k", "abc"]]);
  const store = {
    length: m.size,
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
  };
  expect(storageBytes(store)).toBe(8);
});
