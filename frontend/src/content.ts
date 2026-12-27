/** Shapes served by GET /api/content, plus the tree derived from them. */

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
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function list<T>(v: unknown): T[] {
  return Array.isArray(v) ? (v as T[]) : [];
}

/** The backend validates the file; this only fills gaps so the UI never meets undefined. */
export function normalise(raw: unknown): Content {
  if (!isRecord(raw) || !isRecord(raw.profile)) throw new Error("Unexpected content shape");
  const p = raw.profile as Partial<Profile>;
  return {
    profile: {
      name: p.name ?? null,
      role: p.role ?? null,
      tagline: p.tagline ?? null,
      about: p.about ?? null,
      location: p.location ?? null,
      photo: p.photo ?? null,
      links: list<Link>(p.links),
    },
    skills: list<SkillGroup>(raw.skills).map((s) => ({ ...s, items: list<string>(s.items) })),
    projects: list<Project>(raw.projects).map((x) => ({
      ...x,
      details: list<string>(x.details),
      stack: list<string>(x.stack),
    })),
    achievements: list<Achievement>(raw.achievements),
    education: list<Education>(raw.education),
    experience: list<Experience>(raw.experience),
  };
}

/** Only follow links with a harmless scheme, whatever ends up in content.json. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return /^(https?:|mailto:|tel:|\/(?!\/))/i.test(url) ? url : null;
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
  question: string | null;
}

export const ROOT_QUESTION = "What brings you here?";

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
      question: leaves.length > 1 ? (splits ? "Built with?" : "Which project?") : null,
    };
  });
}

export function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}
