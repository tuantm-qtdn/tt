import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { audio } from "./audio/audio.ts";
import { pwa } from "./pwa.ts";
import "./styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Thiếu phần tử #root");

audio.install();
pwa.setup(import.meta.env.PROD);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
