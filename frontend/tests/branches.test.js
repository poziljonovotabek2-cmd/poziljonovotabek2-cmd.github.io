import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runnerImport } from "vite";

const load = async (path) => (await runnerImport(new URL(path, import.meta.url).pathname)).module;
const { deriveBranches, isLive, translate } = await load("../src/content.ts");
const { fitsCrown } = await load("../src/tree/layout.ts");

const content = JSON.parse(readFileSync(new URL("../../content/content.json", import.meta.url), "utf8"));

test("every project is on the tree exactly once, on its own branch", () => {
  const onTree = deriveBranches(content).flatMap((b) => b.leaves.map((l) => `${b.id}/${l.project.id}`));
  assert.deepEqual(onTree.sort(), content.projects.map((p) => `${p.group}/${p.id}`).sort());
});

test("a fork asks what tells its projects apart, or which project when nothing does", () => {
  const project = (id, stack) => ({ ...content.projects[0], id, group: "g", stack });
  const fork = (a, b) => deriveBranches({ ...content, skills: [], projects: [project("a", a), project("b", b)] })[0];
  assert.equal(fork(["X", "Y"], ["X", "Z"]).question, "stack");
  assert.deepEqual(fork(["X", "Y"], ["X", "Z"]).leaves.map((l) => l.splitOn), ["Y", "Z"]);
  assert.equal(fork(["X"], ["X", "Z"]).question, "project");
});

test("the upright tree is used only when its labels fit", () => {
  const branches = (n, leaves) => Array.from({ length: n }, () => ({ label: "Machine learning", skills: [], leaves: Array(leaves).fill({}) }));
  assert.equal(fitsCrown(branches(3, 2), 770, 1), true);
  assert.equal(fitsCrown(branches(3, 4), 770, 1), false);
  assert.equal(fitsCrown(branches(5, 1), 770, 1), false);
  assert.equal(fitsCrown(branches(3, 2), 770, 2), false);
  // 740 is the width of the stage on a 1366 px screen.
  for (const lang of ["en", "uz", "ru"]) assert.equal(fitsCrown(deriveBranches(translate(content, lang)), 740, 1), true, lang);
});

test("a project invites visitors to try it only when its link is more than its code", () => {
  const live = (url) => isLive({ ...content.projects[0], url });
  assert.equal(live("https://someone.github.io/app/"), true);
  assert.deepEqual(["https://github.com/someone/app", null, "javascript:alert(1)"].map(live), [false, false, false]);
});
