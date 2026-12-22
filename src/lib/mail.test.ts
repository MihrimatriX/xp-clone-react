import { expect, test } from "bun:test";
import { badAddress, draftFrom, mailto } from "./mail";
import type { Message } from "../store/mail";

const m: Message = {
  id: "1",
  folder: "inbox",
  from: "ada@example.com",
  to: "me@example.com",
  cc: "bob@example.com",
  subject: "Lunch",
  body: "At noon?",
  date: Date.UTC(2003, 4, 1, 9),
  read: true,
};

test("replies go to the sender and quote the message", () => {
  const d = draftFrom("reply", m);
  expect(d).toMatchObject({ to: "ada@example.com", cc: "", subject: "Re: Lunch" });
  expect(d.body).toContain("----- Original Message -----\nFrom: ada@example.com");
  expect(d.body.endsWith("\n\nAt noon?")).toBe(true);
  expect(draftFrom("replyall", m).cc).toBe("bob@example.com");
  expect(draftFrom("reply", { ...m, subject: "Re: Lunch" }).subject).toBe("Re: Lunch");
});

test("forwarding leaves the address to the user", () => {
  expect(draftFrom("forward", m)).toMatchObject({ to: "", subject: "Fw: Lunch" });
});

test("addresses are checked, also with names around them", () => {
  expect(badAddress("ada@example.com; Bob <bob@example.com>", "")).toBeUndefined();
  expect(badAddress("ada@example.com, bob")).toBe("bob");
});

test("mailto links carry every field, escaped", () => {
  expect(
    mailto({ to: "Ada <ada@example.com>; b@example.com", cc: "c@example.com", subject: "Q&A", body: "1\n2" }),
  ).toBe("mailto:ada%40example.com,b%40example.com?cc=c%40example.com&subject=Q%26A&body=1%0D%0A2");
  expect(mailto({ to: "a@example.com", cc: "", subject: "", body: "" })).toBe("mailto:a%40example.com");
});
