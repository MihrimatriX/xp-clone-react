import { expect, test } from "bun:test";
import { rotateSvg, svgFromDataUrl, svgSize, svgToDataUrl } from "./svg";

const pic = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><rect width="10" height="20"/></svg>`;

test("reads the size from width/height or the viewBox", () => {
  expect(svgSize(pic)).toEqual({ w: 640, h: 480 });
  expect(svgSize(`<svg viewBox="0 0 30 40"></svg>`)).toEqual({ w: 30, h: 40 });
  expect(svgSize(`<svg width="100%" height="100%" viewBox="0,0,30,40"></svg>`)).toEqual({ w: 30, h: 40 });
  expect(svgSize(`<svg></svg>`)).toBeNull();
});

test("a quarter turn swaps the size and keeps the drawing", () => {
  const cw = rotateSvg(pic, true);
  expect(svgSize(cw)).toEqual({ w: 480, h: 640 });
  expect(cw).toContain("translate(480 0) rotate(90)");
  expect(cw).toContain('<svg width="640" height="480" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">');
  expect(cw).toContain('<rect width="10" height="20"/>'); // only the root's size is touched
  expect(rotateSvg(pic, false)).toContain("translate(0 640) rotate(-90)");
  // Four turns come back to the original size.
  let s = pic;
  for (let i = 0; i < 4; i++) s = rotateSvg(s, true);
  expect(svgSize(s)).toEqual({ w: 640, h: 480 });
});

test("round-trips data URLs, plain and base64", () => {
  expect(svgFromDataUrl(svgToDataUrl(pic))).toBe(pic);
  expect(svgFromDataUrl(`data:image/svg+xml;base64,${btoa(pic)}`)).toBe(pic);
});
