import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import content from "../content/content.json";

const { name, role, about } = content.profile;
const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

// GitHub Pages sends no security headers, so the policy travels in the page. React sets styles on elements.
const csp =
  "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; " +
  "img-src 'self' https: data:; font-src 'self' data:; base-uri 'none'; form-action 'none'";

export default defineConfig({
  plugins: [
    react(),
    {
      // Link previews read the HTML without running scripts, so the name has to be in it.
      name: "cv-head",
      transformIndexHtml: (html) =>
        html
          .replaceAll("%CV_TITLE%", () => escape([name, role].filter(Boolean).join(", ") || "CV"))
          .replaceAll("%CV_ABOUT%", () => escape(about ?? "A CV laid out as a decision tree.")),
    },
    {
      name: "csp",
      apply: "build", // the dev server needs inline scripts
      transformIndexHtml: () => [
        { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: csp }, injectTo: "head-prepend" },
      ],
    },
  ],
  server: {
    port: 5173,
    fs: { allow: [".", "../content"] },
  },
});
