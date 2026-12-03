import { expect, test } from "bun:test";
import { cleanStyle, textToHtml } from "./wordpad";

test("style filter keeps formatting and drops anything that can load or run code", () => {
  expect(cleanStyle("color: red; font-weight: bold")).toBe("color: red; font-weight: bold");
  expect(cleanStyle("background-image: url(x); position: fixed; color: blue")).toBe("color: blue");
  expect(cleanStyle("background-color: url(javascript:alert(1))")).toBe("");
  expect(cleanStyle("font-family: 'Times New Roman'")).toBe("font-family: 'Times New Roman'");
});

test("plain text becomes escaped paragraphs", () => {
  expect(textToHtml("a<b>\n\nc")).toBe("<div>a&lt;b&gt;</div><div><br></div><div>c</div>");
});
