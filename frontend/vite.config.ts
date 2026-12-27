import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import content from "../content/content.json";

const { name, role, about } = content.profile;
const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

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
  ],
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
});
