import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/brygada-1918/wght.css";
import "@fontsource-variable/instrument-sans/wght.css";
import "./styles/base.css";
import "./styles/tree.css";
import "./styles/cv.css";
import "./styles/print.css";
import raw from "../../content/content.json";
import type { Content } from "./content";
import { Site } from "./Site";

const content: Content = raw; // so a missing or misspelt field fails the build

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Site content={content} />
  </StrictMode>,
);
