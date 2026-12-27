import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { deriveBranches, translate, type Content } from "./content";
import { Cv, Links, visibleSections } from "./Cv";
import { scrollBehaviour, useLang, usePath, useTheme } from "./hooks";
import { Panel } from "./Panel";
import { LANGS, UI, type Lang } from "./text";
import { GROW_MS, Tree } from "./tree/Tree";

export function Site({ content: original }: { content: Content }) {
  const [lang, setLang] = useLang();
  const ui = UI[lang];
  const content = useMemo(() => translate(original, lang), [original, lang]);
  const { profile } = content;
  const branches = useMemo(() => deriveBranches(content), [content]);
  const [path, go] = usePath();
  const [theme, switchTheme] = useTheme();
  const panelHeading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLElement>(null);

  const branch = branches.find((b) => b.id === path.branch) ?? null;
  const only = branch?.leaves.length === 1 ? branch.leaves[0]!.project : null;
  const project = branch?.leaves.find((l) => l.project.id === path.project)?.project ?? only;

  const name = profile.name ?? "Your Name";

  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.title = [profile.name, profile.role].filter(Boolean).join(", ") || "CV"; // as in vite.config.ts
  }, [lang, profile]);

  // Back and Forward can remove the focused element; without this, Tab would then skip the panel.
  const shown = `${branch?.id}/${project?.id}`;
  const lastShown = useRef(shown);
  useEffect(() => {
    if (lastShown.current === shown) return;
    lastShown.current = shown;
    if (document.activeElement === document.body) panelHeading.current?.focus({ preventScroll: true });
  }, [shown]);

  /** Where the panel sits below the tree, bring it into view; beside the tree, leave the page still. */
  const revealPanel = () =>
    requestAnimationFrame(() => {
      const heading = panelHeading.current;
      if (!heading) return;
      heading.focus({ preventScroll: true });
      const box = heading.getBoundingClientRect();
      if (box.top < 0 || box.top > window.innerHeight * 0.6) {
        heading.closest(".panel")?.scrollIntoView({ behavior: scrollBehaviour(), block: "start" });
      }
    });

  const chooseBranch = (id: string) => go({ branch: id, project: null });
  /** A branch's only project shows without being named; naming it would add a Back step that changes nothing. */
  const goToProject = (branchId: string, projectId: string) =>
    go({ branch: branchId, project: branches.find((b) => b.id === branchId)?.leaves.length === 1 ? null : projectId });
  const chooseProject = (branchId: string, projectId: string) => {
    goToProject(branchId, projectId);
    revealPanel();
  };
  const backToRoot = () => {
    const last = branch?.id;
    go({ branch: null, project: null });
    if (last) document.getElementById(`branch-${last}`)?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ behavior: scrollBehaviour(), block: "start" });
  };
  const backToBranch = () => {
    if (!branch) return;
    go({ branch: branch.id, project: null });
    revealPanel();
  };
  const showOnTree = (branchId: string, projectId: string) => {
    goToProject(branchId, projectId);
    top.current?.scrollIntoView({ behavior: scrollBehaviour(), block: "start" });
    // The project's button can take focus only once its branch has grown.
    const timer = setTimeout(() => {
      const pick = top.current?.querySelector<HTMLElement>(".pick[aria-current]");
      pick?.focus({ preventScroll: true });
      pick?.scrollIntoView({ behavior: scrollBehaviour(), block: "center" });
    }, GROW_MS + 100);
    // The visitor has moved on: do not pull them back.
    for (const type of ["pointerdown", "keydown", "wheel"]) {
      window.addEventListener(type, () => clearTimeout(timer), { once: true });
    }
  };

  const skillTotal = branches.reduce((n, b) => n + b.skills.length, 0);
  const projectTotal = branches.reduce((n, b) => n + b.leaves.length, 0);
  const sections = visibleSections(content);

  return (
    <>
      <a className="skip" href="#cv">{ui.skip}</a>
      <main>
        <section className={`plate${branch ? " plate--walking" : ""}`} ref={top} aria-label={ui.introduction}>
          <nav className="contents" aria-label={ui.sectionsNav}>
            <ul>
              {sections.map((id) => (
                <li key={id}><a href={`#${id}`}>{ui.sections[id]}</a></li>
              ))}
            </ul>
            <div className="switches">
              <div className="langs" role="group" aria-label={ui.language}>
                {(Object.keys(LANGS) as Lang[]).map((l) => (
                  <button key={l} type="button" className="switch" lang={l} aria-label={LANGS[l]} aria-pressed={l === lang} onClick={() => setLang(l)}>
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
              <button type="button" className="switch" onClick={switchTheme} aria-label={theme === "dark" ? ui.toLight : ui.toDark}>
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                  {theme === "dark" ? (
                    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
                  ) : (
                    <path d="M16.5 12a4.5 4.5 0 1 1-9 0a4.5 4.5 0 0 1 9 0ZM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
                  )}
                </svg>
              </button>
            </div>
          </nav>

          <header className="title">
            <h1>{name}</h1>
            {profile.role && <p className="title__role">{profile.role}</p>}
            {profile.location && <p className="title__role">{profile.location}</p>}
            {profile.tagline && <p className="title__tagline">{profile.tagline}</p>}
            <Links links={profile.links} />
          </header>

          {branches.length > 0 && (
            <Tree
              ui={ui}
              branches={branches}
              branchId={branch?.id ?? null}
              projectId={project?.id ?? null}
              onBranch={chooseBranch}
              onProject={chooseProject}
            />
          )}

          <div className="panel">
            {branch ? (
              <Panel
                ui={ui}
                branch={branch}
                project={project}
                headingRef={panelHeading}
                onRoot={backToRoot}
                onBranch={backToBranch}
                onProject={(id) => chooseProject(branch.id, id)}
              />
            ) : branches.length > 0 && (
              <div className="intro">
                <p>{ui.intro(branches.map((b) => b.label).join(", "), skillTotal, projectTotal)}</p>
                <p>{ui.introHint}</p>
                <a className="button" href="#cv">{ui.readAll}</a>
              </div>
            )}
          </div>
          <p className="sr-only" role="status">
            {branch &&
              `${branch.label}: ${ui.skills(branch.skills.length)}, ${ui.projects(branch.leaves.length)}. ${
                project ? ui.showing(project.title) : branch.question ? ui.questions[branch.question] : ""
              }`}
          </p>
        </section>

        <Cv ui={ui} content={content} branches={branches} onShowOnTree={showOnTree} />
      </main>
    </>
  );
}
