import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/global.css";
import "./styles/icons.css";
import "./styles/schemes.css";
import { App } from "./App";

// Safari on an iPhone zooms in on a focused text box and stays there. This stops it; pinching still works.
if (CSS.supports("-webkit-touch-callout", "none"))
  document.querySelector<HTMLMetaElement>("meta[name=viewport]")!.content += ", maximum-scale=1";

// Reusing the root across hot reloads keeps React state instead of remounting.
const root = (import.meta.hot.data.root ??= createRoot(document.getElementById("root")!));
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
