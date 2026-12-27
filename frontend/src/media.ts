import type { Project } from "./content";

export interface Shot { src: string; srcSet?: string; width: number; height: number; alt: string; caption: string }

/** Screenshots kept in public/projects, by project id. A project's own `image` in content.json wins. */
const SHOTS: Record<string, Shot[]> = {
  "night-breach": [
    {
      src: "/projects/night-breach-title-1280.webp",
      srcSet: "/projects/night-breach-title-720.webp 720w, /projects/night-breach-title-1280.webp 1280w",
      width: 1280,
      height: 720,
      alt: "Night Breach title screen: a soldier in a gas mask and night-vision goggles beside the Play Survival and Training buttons.",
      caption: "Title screen",
    },
    {
      src: "/projects/night-breach-wave-800.webp",
      width: 800,
      height: 360,
      alt: "Night Breach in play: a low-poly zombie stands in a dim hangar, with on-screen aim, fire, swap and reload controls.",
      caption: "In play, wave 1",
    },
  ],
};

export function shotsFor(project: Project): Shot[] {
  if (project.image) {
    return [{ src: project.image, width: 1280, height: 720, alt: `Screenshot of ${project.title}`, caption: project.title }];
  }
  return SHOTS[project.id] ?? [];
}
