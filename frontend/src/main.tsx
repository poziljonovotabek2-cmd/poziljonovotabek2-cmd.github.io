import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/brygada-1918/wght.css";
import "@fontsource-variable/brygada-1918/wght-italic.css";
import "@fontsource-variable/instrument-sans/wght.css";
import "./styles/base.css";
import "./styles/tree.css";
import "./styles/cv.css";
import "./styles/print.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
