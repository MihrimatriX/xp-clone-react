import type { Nodes } from "../store/fs";

// What the browser tells us about the real machine, shown wherever XP shows hardware facts.
// 32-bit Windows can't use more than 3.25 GB, however much there is.
export const ramGb = () => Math.min(3.25, (navigator as { deviceMemory?: number }).deviceMemory ?? 1);
export const ramKb = () => ramGb() * 1024 * 1024 - 596; // a sliver is always reserved
export const processors = () => navigator.hardwareConcurrency || 1;
export const COMPUTER_NAME = "HOME-PC";

let gpu: string | undefined;
/** The graphics card as WebGL reports it, e.g. "NVIDIA GeForce RTX 3060". */
export function displayAdapter() {
  if (gpu !== undefined) return gpu;
  const gl = document.createElement("canvas").getContext("webgl");
  const info = gl?.getExtension("WEBGL_debug_renderer_info");
  const raw = String((info && gl?.getParameter(info.UNMASKED_RENDERER_WEBGL)) || "");
  gl?.getExtension("WEBGL_lose_context")?.loseContext(); // browsers cap the number of live contexts
  // Chrome on Windows says "ANGLE (Vendor, Card (0x…) Direct3D11 …, D3D11)"; keep the card.
  const card = /ANGLE \([^,]*, ([^,(]+)/.exec(raw)?.[1] ?? raw;
  gpu = card.replace(/\s*Direct3D.*$/, "").trim() || "VgaSave";
  return gpu;
}

// The C: drive: a 40 GB disk with Windows on it, plus whatever the user keeps.
export const DISK_SIZE = 40_007_729_152;
const WINDOWS_SIZE = 3_354_390_528;
export const diskUsed = (nodes: Nodes) =>
  WINDOWS_SIZE + Object.values(nodes).reduce((sum, n) => sum + Math.ceil(n.content.length / 4096) * 4096, 0);
/** "3.12 GB", "24.5 KB": three significant digits, like Explorer. */
export function formatBytes(bytes: number) {
  const units = ["bytes", "KB", "MB", "GB"];
  let i = 0,
    v = bytes;
  while (v >= 1000 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  // Truncated rather than rounded: Explorer never shows more than there is.
  const digits = i === 0 || v >= 100 ? 0 : v >= 10 ? 1 : 2;
  return `${(Math.floor(v * 10 ** digits) / 10 ** digits).toFixed(digits)} ${units[i]}`;
}
