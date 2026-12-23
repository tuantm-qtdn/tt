import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { audio } from "./audio/audio.ts";
import "./styles/index.css";

const root = document.getElementById("root");
if (!root) throw new Error("Thiếu phần tử #root");

audio.install();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
