import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { fileDialog } from "../shell/FileDialog";
import { msgBox } from "../shell/MessageBox";
import { useTitle } from "../shell/Window";
import { deleteNodes, setWallpaper } from "../../lib/files";
import { isImage, type AppProps } from "../../lib/registry";
import { rotateSvg, svgFromDataUrl, svgToDataUrl } from "../../lib/svg";
import { Icon, cls } from "../../lib/ui";
import { PICS, childrenOf, extOf, useFs } from "../../store/fs";
import { useWindows } from "../../store/windows";
import "../../styles/picture-viewer.css";

const ZOOMS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
const SLIDE_MS = 5000;
const fs = () => useFs.getState();
const collator = new Intl.Collator(undefined, { numeric: true });

/** Turns a picture a quarter turn and returns it in the format its name says. */
async function rotate(src: string, ext: string, clockwise: boolean) {
  // SVGs turn as vectors, so they stay sharp and stay SVG.
  if (ext === "svg") return svgToDataUrl(rotateSvg(svgFromDataUrl(src), clockwise));
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  [c.width, c.height] = [img.height, img.width];
  const g = c.getContext("2d")!;
  g.translate(c.width / 2, c.height / 2);
  g.rotate(((clockwise ? 1 : -1) * Math.PI) / 2);
  g.drawImage(img, -img.width / 2, -img.height / 2);
  return c.toDataURL(ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "image/png", 0.92);
}

function Tool({
  icon,
  title,
  onClick,
  disabled,
}: {
  icon: string;
  title: string;
  onClick: () => unknown;
  disabled: boolean;
}) {
  return (
    <button
      className="pv-tool flat"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={() => void onClick()}
    >
      <Icon name={icon} size={20} />
    </button>
  );
}

export default function PictureViewer({ win }: AppProps) {
  const [fileId, setFileId] = useState(win.props.fileId);
  const file = useFs((s) => s.nodes[fileId ?? ""]);
  // Every picture next to this one, so Previous/Next walk the folder like XP does.
  const siblings = useFs(
    useShallow((s) =>
      childrenOf(s.nodes, file?.parentId ?? PICS)
        .filter((n) => n.type === "file" && isImage(extOf(n.name)))
        .sort((a, b) => collator.compare(a.name, b.name))
        .map((n) => n.id),
    ),
  );
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const asked = win.props.page === "slideshow"; // "View as a slide show" in a picture folder
  const [show, setShow] = useState(asked);
  const [playing, setPlaying] = useState(true);
  const [bar, setBar] = useState(false); // the slide show's controls, out while the mouse moves
  const barTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const root = useRef<HTMLDivElement>(null);
  useTitle(win.id, file ? `${file.name} - Windows Picture and Fax Viewer` : "Windows Picture and Fax Viewer");

  const index = siblings.indexOf(fileId ?? "");
  const go = (d: number) => {
    if (!siblings.length) return;
    setFileId(siblings[(index + d + siblings.length) % siblings.length]);
    setZoom("fit");
  };
  // Zooming steps from the current effective scale, so "+" after Best Fit grows from what's on screen.
  const scaleNow = () => {
    if (zoom !== "fit") return zoom;
    const box = root.current?.querySelector(".pv-stage")?.getBoundingClientRect();
    return box && natural.w ? Math.min(1, box.width / natural.w, box.height / natural.h) : 1;
  };
  const zoomBy = (dir: 1 | -1) => {
    const now = scaleNow();
    const next = dir > 0 ? ZOOMS.find((z) => z > now + 1e-3) : ZOOMS.findLast((z) => z < now - 1e-3);
    if (next) setZoom(next);
  };
  const canRotate = !!file;
  const turn = async (clockwise: boolean) => {
    if (!file || !canRotate) return;
    try {
      fs().write(file.id, await rotate(file.content, extOf(file.name), clockwise));
    } catch {
      msgBox("This picture can't be rotated.", { title: "Windows Picture and Fax Viewer", kind: "error" });
    }
  };
  const remove = async () => {
    if (!file) return;
    const next = siblings[index + 1] ?? siblings[index - 1];
    await deleteNodes([file.id]);
    if (!fs().nodes[file.id] || fs().nodes[file.id]!.parentId !== file.parentId) setFileId(next);
  };
  const copyTo = async () => {
    if (!file) return;
    const id = await fileDialog({
      mode: "save",
      filters: [{ label: `${extOf(file.name).toUpperCase()} Image`, exts: [extOf(file.name)] }],
      name: file.name,
      folder: file.parentId ?? PICS,
    });
    if (id) fs().write(id, file.content);
  };
  const edit = () => file && useWindows.getState().open("mspaint", { fileId: file.id });

  const startShow = () => {
    setPlaying(true);
    setShow(true);
  };
  // A show started from a folder leaves nothing behind when it ends.
  const endShow = () => (asked ? useWindows.getState().close(win.id) : setShow(false));
  const showBar = () => {
    setBar(true);
    clearTimeout(barTimer.current);
    barTimer.current = setTimeout(() => setBar(false), 3000);
  };
  useEffect(() => () => clearTimeout(barTimer.current), []);
  // No deps: every new picture starts its own five seconds.
  useEffect(() => {
    if (!show) return;
    const t = playing ? setInterval(() => go(1), SLIDE_MS) : undefined;
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") endShow();
      else if (["ArrowRight", "PageDown", "Enter"].includes(e.key)) go(1);
      else if (["ArrowLeft", "PageUp"].includes(e.key)) go(-1);
      else if (e.key === " ") setPlaying(!playing);
    };
    addEventListener("keydown", key);
    return () => {
      clearInterval(t);
      removeEventListener("keydown", key);
    };
  });

  const keys = (e: KeyboardEvent) => {
    const act: Record<string, () => unknown> = {
      ArrowLeft: () => go(-1),
      ArrowRight: () => go(1),
      PageUp: () => go(-1),
      PageDown: () => go(1),
      "+": () => zoomBy(1),
      "=": () => zoomBy(1),
      "-": () => zoomBy(-1),
      Delete: remove,
      F11: startShow,
      ...(e.ctrlKey
        ? { b: () => setZoom("fit"), a: () => setZoom(1), k: () => turn(true), l: () => turn(false), e: edit }
        : {}),
    };
    const fn = act[e.key];
    if (fn) {
      e.preventDefault();
      void fn();
    }
  };

  return (
    <div ref={root} className="picture-viewer" tabIndex={0} onKeyDown={keys}>
      <div className={cls("pv-stage", zoom !== "fit" && "scroll")}>
        {file ? (
          <img
            key={file.id + file.mtime}
            src={file.content}
            alt={file.name}
            draggable={false}
            onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            style={
              zoom === "fit"
                ? undefined
                : { width: natural.w * zoom, height: natural.h * zoom, maxWidth: "none", maxHeight: "none" }
            }
          />
        ) : (
          <p className="pv-empty">No preview available</p>
        )}
      </div>
      <div className="pv-toolbar">
        <Tool
          icon="pv-prev"
          title="Previous Image (Left Arrow)"
          onClick={() => go(-1)}
          disabled={siblings.length < 2}
        />
        <Tool icon="pv-next" title="Next Image (Right Arrow)" onClick={() => go(1)} disabled={siblings.length < 2} />
        <span className="pv-sep" />
        <Tool icon="pv-fit" title="Best Fit (Ctrl+B)" onClick={() => setZoom("fit")} disabled={!file} />
        <Tool icon="pv-actual" title="Actual Size (Ctrl+A)" onClick={() => setZoom(1)} disabled={!file} />
        <Tool icon="pv-slideshow" title="Start Slide Show (F11)" onClick={startShow} disabled={!file} />
        <span className="pv-sep" />
        <Tool icon="pv-zoomin" title="Zoom In (+)" onClick={() => zoomBy(1)} disabled={!file} />
        <Tool icon="pv-zoomout" title="Zoom Out (-)" onClick={() => zoomBy(-1)} disabled={!file} />
        <span className="pv-sep" />
        <Tool icon="pv-rotcw" title="Rotate Clockwise (Ctrl+K)" onClick={() => turn(true)} disabled={!canRotate} />
        <Tool
          icon="pv-rotccw"
          title="Rotate Counterclockwise (Ctrl+L)"
          onClick={() => turn(false)}
          disabled={!canRotate}
        />
        <span className="pv-sep" />
        <Tool icon="pv-delete" title="Delete (Del)" onClick={remove} disabled={!file} />
        <Tool icon="pv-copy" title="Copy To" onClick={copyTo} disabled={!file} />
        <Tool
          icon="pv-wallpaper"
          title="Set as Desktop Background"
          onClick={() => file && setWallpaper(file)}
          disabled={!file}
        />
        <Tool icon="paint" title="Edit (Ctrl+E)" onClick={edit} disabled={!file} />
        <span className="pv-sep" />
        <Tool
          icon="help"
          title="Help (F1)"
          onClick={() => useWindows.getState().open("helpctr", { page: "media" })}
          disabled={false}
        />
      </div>
      {show &&
        file &&
        createPortal(
          <div className={cls("pv-slideshow", bar && "awake")} onMouseMove={showBar} onClick={() => go(1)}>
            <img key={file.id} src={file.content} alt={file.name} />
            {bar && (
              <div className="pv-bar" onClick={(e) => e.stopPropagation()}>
                {slideButton("Start Slide Show", "M5 3l9 6-9 6z", () => setPlaying(true), playing)}
                {slideButton(
                  "Pause Slide Show",
                  "M4 3h3.500v12H4zM10.500 3H14v12h-3.500z",
                  () => setPlaying(false),
                  !playing,
                )}
                {slideButton("Previous Picture", "M3 3h2.500v12H3zM15 3v12L6 9z", () => go(-1))}
                {slideButton("Next Picture", "M12.500 3H15v12h-2.500zM3 3v12l9-6z", () => go(1))}
                {slideButton(
                  "Close the window",
                  "M3.500 5.500l2-2L9 7l3.500-3.500 2 2L11 9l3.500 3.500-2 2L9 11l-3.500 3.500-2-2L7 9z",
                  endShow,
                )}
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

const slideButton = (title: string, path: string, onClick: () => void, on = false) => (
  <button className={cls("flat", on && "on")} title={title} onClick={onClick}>
    <svg viewBox="0 0 18 18" aria-hidden>
      <path d={path} />
    </svg>
  </button>
);
