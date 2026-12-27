import type { RefObject } from "react";
import { isLive, type Branch, type Project } from "./content";
import { ProjectLink } from "./Cv";
import { shotsFor } from "./media";
import type { Ui } from "./text";

interface Props {
  ui: Ui;
  branch: Branch;
  project: Project | null;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onRoot: () => void;
  onBranch: () => void;
  onProject: (id: string) => void;
}

export function Panel({ ui, branch, project, headingRef, onRoot, onBranch, onProject }: Props) {
  const forked = branch.leaves.length > 1;
  return (
    <>
      <nav className="trail" aria-label={ui.trail}>
        <ol>
          <li><button type="button" onClick={onRoot}>{ui.rootQuestion}</button></li>
          <li>
            {forked && project ? (
              <button type="button" onClick={onBranch}>{branch.label}</button>
            ) : (
              <span aria-current={project ? undefined : "step"}>{branch.label}</span>
            )}
          </li>
          {project && <li><span aria-current="step">{project.title}</span></li>}
        </ol>
        <button type="button" className="undo" onClick={forked && project ? onBranch : onRoot}>
          {ui.undo}
        </button>
      </nav>
      {project ? (
        <Find key={project.id} ui={ui} project={project} headingRef={headingRef} />
      ) : (
        <div className="find" key={branch.id}>
          <h2 ref={headingRef} tabIndex={-1}>{branch.label}</h2>
          <p>{ui.onThisBranch(branch.leaves.length)}</p>
          <ul className="choices">
            {branch.leaves.map(({ project: p, splitOn }) => (
              <li key={p.id}>
                <button type="button" onClick={() => onProject(p.id)}>
                  {splitOn && <span className="choices__split">{splitOn}</span>}
                  <span className="choices__title">{p.title}</span>
                  {p.summary && <span className="choices__summary">{p.summary}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function Find({ ui, project, headingRef }: { ui: Ui; project: Project; headingRef: Props["headingRef"] }) {
  const shot = shotsFor(project, ui)[0];
  const live = isLive(project);
  return (
    <article className="find">
      <h2 ref={headingRef} tabIndex={-1}>{project.title}</h2>
      {project.summary && <p className="find__summary">{project.summary}</p>}
      {live && <ProjectLink ui={ui} project={project} />}
      {shot && (
        <img src={shot.src} srcSet={shot.srcSet} sizes="(min-width: 1160px) 34vw, 92vw" width={shot.width} height={shot.height} alt={shot.alt} />
      )}
      {project.details.length > 0 && (
        <ul className="notes">{project.details.map((d) => <li key={d}>{d}</li>)}</ul>
      )}
      {project.stack.length > 0 && <p className="stack"><b>{ui.builtWith}</b> {project.stack.join(", ")}</p>}
      {!live && <ProjectLink ui={ui} project={project} />}
    </article>
  );
}
