import type { ReactNode } from "react";
import { isLive, safeUrl, type Branch, type Content, type Link, type Project } from "./content";
import { shotsFor } from "./media";
import type { Ui } from "./text";
import { LEAF } from "./tree/Tree";

type SectionId = keyof Ui["sections"];

/** Sections that have something to say, in reading order. */
export function visibleSections(c: Content): SectionId[] {
  const { about, photo } = c.profile;
  const all: [SectionId, boolean][] = [
    ["about", Boolean(about || photo)],
    ["projects", c.projects.length > 0],
    ["skills", c.skills.some((s) => s.items.length > 0)],
    ["experience", c.experience.length > 0],
    ["achievements", c.achievements.length > 0],
    ["education", c.education.length > 0],
    ["contact", c.profile.links.some((l) => CONVERSATION.test(l.url ?? ""))],
  ];
  return all.filter(([, show]) => show).map(([id]) => id);
}

interface Props {
  ui: Ui;
  content: Content;
  branches: Branch[];
  onShowOnTree: (branchId: string, projectId: string) => void;
}

export function Cv({ ui, content, branches, onShowOnTree }: Props) {
  const bodies: Record<SectionId, () => ReactNode> = {
    about: () => <About ui={ui} content={content} />,
    projects: () => <Projects ui={ui} content={content} branches={branches} onShowOnTree={onShowOnTree} />,
    skills: () => <Skills content={content} />,
    experience: () =>
      content.experience.map((e, i) => (
        <Entry key={i} title={e.role ?? e.company} sub={e.role ? e.company : null} when={span(ui, e.start, e.end)} text={e.description} />
      )),
    achievements: () =>
      content.achievements.map((a, i) => (
        <Entry key={i} title={a.title} sub={null} when={a.date} text={a.description} url={a.url} />
      )),
    education: () =>
      content.education.map((e, i) => (
        <Entry key={i} title={e.degree ?? e.school} sub={e.degree ? e.school : null} when={span(ui, e.start, e.end)} text={e.description} />
      )),
    contact: () => <DirectRoutes ui={ui} links={content.profile.links} />,
  };

  return (
    <div className="cv" id="cv" tabIndex={-1}>
      <div className="cv__bar">
        <p>{ui.wholeCv}</p>
        <button type="button" className="button button--quiet" onClick={() => window.print()}>{ui.print}</button>
      </div>
      {visibleSections(content).map((id) => (
        <section key={id} id={id} className={`section section--${id}`} aria-labelledby={`${id}-title`}>
          <h2 id={`${id}-title`}>{ui.sections[id]}</h2>
          <div className="section__body">{bodies[id]()}</div>
        </section>
      ))}
    </div>
  );
}

function span(ui: Ui, start: string | null, end: string | null): string | null {
  return start && end ? ui.range(start, end) : start || end;
}

function Entry(props: { title: string; sub: string | null; when: string | null; text: string | null; url?: string | null }) {
  const url = safeUrl(props.url);
  return (
    <article className="entry">
      {props.when && <p className="entry__when">{props.when}</p>}
      <div>
        <h3>{url ? <a href={url}>{props.title}</a> : props.title}</h3>
        {props.sub && <p className="entry__sub">{props.sub}</p>}
        {props.text && <p>{props.text}</p>}
      </div>
    </article>
  );
}

export function Links({ links }: { links: Link[] }) {
  const usable = links.flatMap((l) => {
    const url = safeUrl(l.url);
    return url ? [{ label: l.label, url }] : [];
  });
  if (!usable.length) return null;
  return (
    <ul className="links">
      {usable.map((l) => (
        <li key={l.url}>
          <a className="button button--quiet" href={l.url}>{l.label}</a>
          {l.url.startsWith("mailto:") && <span className="print-only"> ({l.url.slice(7)})</span>}
        </li>
      ))}
    </ul>
  );
}

/** Links that open a conversation, as opposed to a page to read. */
const CONVERSATION = /^(mailto:|tel:|https?:\/\/(www\.)?(t\.me|telegram\.me|wa\.me|api\.whatsapp\.com)\/)/i;

function DirectRoutes({ ui, links }: { ui: Ui; links: Link[] }) {
  const routes = links.flatMap((l) => {
    const url = safeUrl(l.url);
    return url && CONVERSATION.test(url) ? [{ label: l.label, url }] : [];
  });
  if (!routes.length) return null;
  return (
    <div className="routes">
      <h3>{ui.messageMe}</h3>
      <ul>
        {routes.map((r) => <li key={r.url}><a className="button" href={r.url}>{r.label}</a></li>)}
      </ul>
    </div>
  );
}

function About({ ui, content: { profile } }: { ui: Ui; content: Content }) {
  return (
    <div className="about">
      {profile.photo && <img src={profile.photo} alt={ui.portrait(profile.name)} loading="lazy" />}
      <div>
        {profile.about?.split(/\n{2,}/).map((p) => <p key={p}>{p}</p>)}
      </div>
    </div>
  );
}

export function ProjectLink({ ui, project }: { ui: Ui; project: Project }) {
  const url = safeUrl(project.url);
  if (!url) return null;
  return isLive(project)
    ? <p><a className="button" href={url}>{ui.tryIt(project.title)}</a></p>
    : <p><a href={url}>{ui.visit(project.title)}</a></p>;
}

function Projects({ ui, content, branches, onShowOnTree }: Props) {
  const github = content.profile.links.find((l) => l.url?.startsWith("https://github.com/"))?.url;
  const projects = content.projects.map((p) => {
    const branch = branches.find((b) => b.id === p.group);
    const shots = shotsFor(p, ui);
    return (
      <article key={p.id} className="project">
        <header>
          <h3>{p.title}</h3>
          {p.summary && <p className="project__summary">{p.summary}</p>}
        </header>
        <div className="project__facts">
          {p.details.length > 0 && <ul className="notes">{p.details.map((d) => <li key={d}>{d}</li>)}</ul>}
          <div className="project__side">
            {p.stack.length > 0 && <p className="stack"><b>{ui.builtWith}</b> {p.stack.join(", ")}</p>}
            <ProjectLink ui={ui} project={p} />
            {branch && (
              <button type="button" className="text-button" onClick={() => onShowOnTree(branch.id, p.id)}>
                {ui.findOnBranch(branch.label)}<span className="sr-only">: {p.title}</span>
              </button>
            )}
          </div>
        </div>
        {shots.length > 0 && (
          <div className="project__shots">
            {shots.map((s) => (
              <figure key={s.src} style={{ flexGrow: s.width / s.height }}>
                <img src={s.src} srcSet={s.srcSet} sizes="(min-width: 800px) 40vw, 92vw" width={s.width} height={s.height} alt={s.alt} loading="lazy" />
                <figcaption>{s.caption}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </article>
    );
  });
  return (
    <>
      {projects}
      {github && <p className="more">{ui.codeOnGithub} <a href={github}>{ui.githubProfile}</a></p>}
    </>
  );
}

function Skills({ content }: { content: Content }) {
  return content.skills.filter((s) => s.items.length > 0).map((s) => (
    <div key={s.group} className="sprig">
      <h3>{s.label}</h3>
      <ul>
        {s.items.map((item) => (
          <li key={item}>
            <svg viewBox="-1 -13 40 23" width="30" height="17" aria-hidden="true"><path d={LEAF} /><path d="M0 0C12-2 25-2 34-1" /></svg>
            {item}
          </li>
        ))}
      </ul>
    </div>
  ));
}
