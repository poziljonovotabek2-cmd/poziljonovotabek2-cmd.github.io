import { useEffect, useState, type CSSProperties } from "react";
import type { Branch } from "../content";
import { useSize, useTween } from "../hooks";
import type { Ui } from "../text";
import { crown, fitsCrown, vine, type Point } from "./layout";

interface Props {
  ui: Ui;
  branches: Branch[];
  branchId: string | null;
  projectId: string | null;
  onBranch: (id: string) => void;
  onProject: (branchId: string, projectId: string) => void;
}

export const GROW_MS = 820;
export const LEAF = "M0 0C7-10 24-12 38-1C25 8 8 9 0 0Z";
const VEINS = "M0 0C12-2 25-2 34-1M9-1.5L15-7M17-2L23-7M10-1L16 4M18-1.5L24 3.5";
const FRUIT = "M0 2C-9 2-14-5-13-13C-12-20-7-23-4-24L-6-31L-1.5-27L0-32L1.5-27L6-31L4-24C7-23 12-20 13-13C14-5 9 2 0 2Z";

const at = (p: Point): CSSProperties => ({ left: p.x, top: p.y });

export function Tree({ ui, branches, branchId, projectId, onBranch, onProject }: Props) {
  const [ref, size] = useSize<HTMLDivElement>();
  const [hovered, setHovered] = useState<string | null>(null);
  const grown = useTween(branches.map((b) => (b.id === branchId ? 1 : 0)), GROW_MS);
  // The opening growth plays once; without this it would replay whenever printing hides and shows the tree.
  const [sprouting, setSprouting] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setSprouting(false), 3500);
    return () => clearTimeout(timer);
  }, []);
  const isVine = !fitsCrown(branches, size.w, size.rem / 16);
  const layout = isVine
    ? vine(branches, size.w, size.rem / 16, grown)
    : crown(branches, size.w, Math.max(480, size.h), grown);
  const total = layout.fibres.length;

  return (
    <nav className={`tree tree--${layout.mode}${sprouting ? " tree--sprouting" : ""}`} aria-labelledby="root-question">
      <p id="root-question" className="tree__root-question" style={isVine ? undefined : at(layout.rootQuestion)}>
        {ui.rootQuestion}
      </p>
      <div ref={ref} className="tree__stage" style={isVine ? { height: layout.height } : undefined}>
        {size.w > 0 && (
          <>
            <svg className="tree__drawing" width={size.w} height={layout.height} aria-hidden="true" focusable="false">
              {branches.map((b, i) => {
                const state = branchId === null ? "rest" : b.id === branchId ? "on" : "off";
                const area = layout.branches[i]!.area;
                const own = layout.fibres.filter((fibre) => fibre.branch === i);
                return (
                  <g key={b.id} className={`branch branch--${state}${hovered === b.id ? " is-hovered" : ""}`}>
                    {own.map((fibre, k) => {
                      const open = fibre.kind === "project" && b.leaves[fibre.index]?.project.id === projectId;
                      return (
                        <path
                          key={fibre.key}
                          className={`fibre${open ? " fibre--open" : ""}`}
                          d={fibre.d}
                          pathLength={1}
                          style={{ animationDelay: `${((k * 7 + i * 3) % total) * 22}ms` }}
                        />
                      );
                    })}
                    {own.map((fibre, k) => {
                      const open = fibre.kind === "project" && b.leaves[fibre.index]?.project.id === projectId;
                      return (
                        <g
                          key={fibre.key}
                          transform={`translate(${fibre.x.toFixed(1)} ${fibre.y.toFixed(1)}) rotate(${fibre.angle.toFixed(1)}) scale(${fibre.scale.toFixed(3)})`}
                        >
                          <g
                            className={fibre.kind === "skill" ? "leaf" : `fruit${open ? " fruit--open" : ""}`}
                            style={{ animationDelay: `${1000 + ((k * 5 + i) % total) * 40}ms` }}
                          >
                            <path className="organ" d={fibre.kind === "skill" ? LEAF : FRUIT} />
                            {fibre.kind === "skill" ? <path className="vein" d={VEINS} /> : <path className="vein" d="M-7-15C-8-9-5-3-1-1M0-20C-3-14-3-7 0-1M7-15C8-9 5-3 1-1" />}
                          </g>
                        </g>
                      );
                    })}
                    {state !== "on" && (
                      <rect
                        x={area.x} y={area.y} width={area.w} height={area.h} fill="transparent" className="branch__area"
                        onClick={() => {
                          setHovered(null); // this area disappears now, so it never sees the pointer leave
                          onBranch(b.id);
                        }}
                        onPointerEnter={() => setHovered(b.id)}
                        onPointerLeave={() => setHovered(null)}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            <ul className="tree__branches">
              {branches.map((b, i) => {
                const l = layout.branches[i]!;
                const on = b.id === branchId;
                const settled = on && (grown[i] ?? 0) > 0.6;
                return (
                  <li key={b.id}>
                    <button
                      type="button"
                      id={`branch-${b.id}`}
                      className="node"
                      style={at(l.label)}
                      aria-current={on ? "true" : undefined}
                      onClick={() => onBranch(b.id)}
                      onPointerEnter={() => setHovered(b.id)}
                      onPointerLeave={() => setHovered(null)}
                    >
                      {b.label}
                    </button>
                    {on && (
                      <div className={`tree__grown${settled ? " is-settled" : ""}`}>
                        <ul aria-label={ui.branchSkills(b.label)}>
                          {b.skills.map((s, k) => (
                            <li key={s} className={`skill skill--${l.skills[k]!.side}`} style={at(l.skills[k]!)}>
                              {s}
                            </li>
                          ))}
                        </ul>
                        {b.question && (
                          <p className="tree__question" style={at(l.question)}>{ui.questions[b.question]}</p>
                        )}
                        <ul aria-label={ui.branchProjects(b.label)}>
                          {b.leaves.map(({ project, splitOn }, j) => (
                            <li key={project.id}>
                              <button
                                type="button"
                                className={`pick${b.leaves.length === 1 ? " pick--only" : ""}`}
                                style={at(l.projects[j]!)}
                                aria-current={project.id === projectId ? "true" : undefined}
                                onClick={() => onProject(b.id, project.id)}
                              >
                                {b.question && splitOn && <span className="pick__split">{splitOn}</span>}
                                <span className="pick__title">{project.title}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </nav>
  );
}
