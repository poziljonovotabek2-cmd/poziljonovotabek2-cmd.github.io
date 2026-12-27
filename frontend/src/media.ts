import type { Project } from "./content";
import type { Ui } from "./text";

interface Picture { src: string; srcSet?: string; width: number; height: number; text: keyof Ui["shots"] }
export type Shot = Omit<Picture, "text"> & { alt: string; caption: string }

/** Screenshots kept in public/projects, by project id. A project's own `image` in content.json wins. */
const SHOTS: Record<string, Picture[]> = {
  "night-breach": [
    {
      src: "/projects/night-breach-title-1280.webp",
      srcSet: "/projects/night-breach-title-720.webp 720w, /projects/night-breach-title-1280.webp 1280w",
      width: 1280,
      height: 720,
      text: "title",
    },
    {
      src: "/projects/night-breach-wave-800.webp",
      width: 800,
      height: 360,
      text: "wave",
    },
  ],
};

export function shotsFor(project: Project, ui: Ui): Shot[] {
  if (project.image) {
    return [{ src: project.image, width: 1280, height: 720, alt: ui.screenshot(project.title), caption: project.title }];
  }
  return (SHOTS[project.id] ?? []).map(({ text, ...shot }) => ({ ...shot, ...ui.shots[text] }));
}
