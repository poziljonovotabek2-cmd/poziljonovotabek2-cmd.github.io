/** Shapes in content.json, plus the tree derived from them. */
import type { Lang, Ui } from "./text";

export interface Link { label: string; url: string | null }
export interface Profile {
  name: string | null;
  role: string | null;
  tagline: string | null;
  about: string | null;
  location: string | null;
  photo: string | null;
  links: Link[];
}
export interface SkillGroup { group: string; label: string; items: string[] }
export interface Project {
  id: string;
  group: string;
  title: string;
  summary: string | null;
  details: string[];
  stack: string[];
  url: string | null;
  image: string | null;
}
export interface Achievement { title: string; date: string | null; description: string | null; url: string | null }
export interface Education {
  school: string; degree: string | null; start: string | null; end: string | null; description: string | null;
}
export interface Experience {
  company: string; role: string | null; start: string | null; end: string | null; description: string | null;
}
export interface Content {
  profile: Profile;
  skills: SkillGroup[];
  projects: Project[];
  achievements: Achievement[];
  education: Education[];
  experience: Experience[];
  /** By language, then by the exact English text. */
  translations?: Partial<Record<Lang, Record<string, string>>>;
}

/** The same content in another language. A text without a translation stays English; ids, urls and `stack` never change. */
export function translate(content: Content, lang: Lang): Content {
  const words = content.translations?.[lang];
  if (!words) return content;
  const t = (text: string) => (Object.hasOwn(words, text) ? words[text]! : text);
  const opt = (text: string | null) => text && t(text);
  const { profile: p } = content;
  return {
    ...content,
    profile: {
      ...p, name: opt(p.name), role: opt(p.role), tagline: opt(p.tagline), about: opt(p.about), location: opt(p.location),
      links: p.links.map((l) => ({ ...l, label: t(l.label) })),
    },
    skills: content.skills.map((s) => ({ ...s, label: t(s.label), items: s.items.map(t) })),
    projects: content.projects.map((x) => ({ ...x, title: t(x.title), summary: opt(x.summary), details: x.details.map(t) })),
    achievements: content.achievements.map((a) => ({ ...a, title: t(a.title), date: opt(a.date), description: opt(a.description) })),
    education: content.education.map((e) => ({
      ...e, school: t(e.school), degree: opt(e.degree), start: opt(e.start), end: opt(e.end), description: opt(e.description),
    })),
    experience: content.experience.map((e) => ({
      ...e, company: t(e.company), role: opt(e.role), start: opt(e.start), end: opt(e.end), description: opt(e.description),
    })),
  };
}

/** Only follow links with a harmless scheme, whatever ends up in content.json. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^(https?:|mailto:|tel:|\/(?!\/))/i.test(url) ? url : null;
}

/** A project hosted anywhere but GitHub's code pages is one that visitors can use. */
export function isLive(project: Project): boolean {
  return safeUrl(project.url) !== null && !/^https?:\/\/(www\.)?github\.com\//i.test(project.url!);
}

export interface TreeLeaf {
  project: Project;
  /** The stack entry that tells this project apart from its siblings. */
  splitOn: string | null;
}
export interface Branch {
  id: string;
  label: string;
  skills: string[];
  leaves: TreeLeaf[];
  /** The second question, asked only where a branch forks. */
  question: keyof Ui["questions"] | null;
}

function labelFromId(id: string): string {
  const words = id.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One branch per group that has projects, in file order. Groups with only skills stay in the skills section. */
export function deriveBranches(content: Content): Branch[] {
  const withProjects = new Set(content.projects.map((p) => p.group));
  const ids = [...new Set([...content.skills.map((s) => s.group), ...withProjects])].filter((id) => withProjects.has(id));
  return ids.map((id) => {
    const groups = content.skills.filter((s) => s.group === id);
    const projects = content.projects.filter((p) => p.group === id);
    const leaves = projects.map((project) => ({
      project,
      splitOn:
        project.stack.find((item) => projects.every((o) => o === project || !o.stack.includes(item))) ?? null,
    }));
    const splits = leaves.length > 1 && leaves.every((l) => l.splitOn !== null);
    return {
      id,
      label: groups[0]?.label ?? labelFromId(id),
      skills: [...new Set(groups.flatMap((g) => g.items))],
      leaves,
      question: leaves.length > 1 ? (splits ? "stack" : "project") : null,
    };
  });
}
