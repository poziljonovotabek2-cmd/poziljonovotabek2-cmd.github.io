import { useEffect, useMemo, useRef } from "react";
import { count, deriveBranches, type Content } from "./content";
import { Cv, Links, visibleSections } from "./Cv";
import { scrollBehaviour, usePath, useTheme } from "./hooks";
import { Panel } from "./Panel";
import { GROW_MS, Tree } from "./tree/Tree";

export function Site({ content }: { content: Content }) {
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
      <a className="skip" href="#cv">Skip to the whole CV</a>
      <main>
        <section className={`plate${branch ? " plate--walking" : ""}`} ref={top} aria-label="Introduction">
          <nav className="contents" aria-label="Sections">
            <ul>
              {sections.map((s) => (
                <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>
              ))}
            </ul>
            <button type="button" className="theme" onClick={switchTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                {theme === "dark" ? (
                  <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
                ) : (
                  <path d="M16.5 12a4.5 4.5 0 1 1-9 0a4.5 4.5 0 0 1 9 0ZM12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
                )}
              </svg>
            </button>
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
                branch={branch}
                project={project}
                headingRef={panelHeading}
                onRoot={backToRoot}
                onBranch={backToBranch}
                onProject={(id) => chooseProject(branch.id, id)}
              />
            ) : branches.length > 0 && (
              <div className="intro">
                <p>
                  My CV is a decision tree. Every line in the trunk ends in something I know or something I built:{" "}
                  {count(skillTotal, "skill").replace(" ", "\u00a0")} as leaves, {count(projectTotal, "project").replace(" ", "\u00a0")} as fruit.
                </p>
                <p>Pick a branch to follow it, or skip the walk.</p>
                <a className="button" href="#cv">Read the whole CV</a>
              </div>
            )}
          </div>
          <p className="sr-only" role="status">
            {branch &&
              `${branch.label}: ${count(branch.skills.length, "skill")}, ${count(branch.leaves.length, "project")}. ${
                project ? `Showing ${project.title}.` : (branch.question ?? "")
              }`}
          </p>
        </section>

        <Cv content={content} branches={branches} onShowOnTree={showOnTree} />
      </main>
    </>
  );
}
