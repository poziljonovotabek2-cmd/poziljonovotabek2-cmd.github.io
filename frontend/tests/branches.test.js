import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runnerImport } from "vite";

const { deriveBranches, normalise } = (await runnerImport(new URL("../src/content.ts", import.meta.url).pathname)).module;

const content = normalise(JSON.parse(readFileSync(new URL("../../content/content.json", import.meta.url), "utf8")));

test("every project is on the tree exactly once, on its own branch", () => {
  const onTree = deriveBranches(content).flatMap((b) => b.leaves.map((l) => `${b.id}/${l.project.id}`));
  assert.deepEqual(onTree.sort(), content.projects.map((p) => `${p.group}/${p.id}`).sort());
});

test("a fork asks what tells its projects apart, or which project when nothing does", () => {
  const project = (id, stack) => ({ ...content.projects[0], id, group: "g", stack });
  const fork = (a, b) => deriveBranches({ ...content, skills: [], projects: [project("a", a), project("b", b)] })[0];
  assert.equal(fork(["X", "Y"], ["X", "Z"]).question, "Built with?");
  assert.deepEqual(fork(["X", "Y"], ["X", "Z"]).leaves.map((l) => l.splitOn), ["Y", "Z"]);
  assert.equal(fork(["X"], ["X", "Z"]).question, "Which project?");
});
