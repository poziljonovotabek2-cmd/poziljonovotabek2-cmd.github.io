import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runnerImport } from "vite";

const load = async (path) => (await runnerImport(new URL(path, import.meta.url).pathname)).module;
const { deriveBranches, translate } = await load("../src/content.ts");
const { pickLang, UI } = await load("../src/text.ts");

const content = JSON.parse(readFileSync(new URL("../../content/content.json", import.meta.url), "utf8"));

test("a translation changes the words but not the tree, its addresses or the stack", () => {
  const shape = (c) => ({
    tree: deriveBranches(c).map((b) => [b.id, b.question, b.leaves.map((l) => [l.project.id, l.splitOn])]),
    kept: c.projects.map((p) => [p.id, p.group, p.url, p.image, p.stack]),
    links: [...c.profile.links, ...c.achievements].map((l) => l.url),
  });
  for (const lang of ["uz", "ru"]) {
    const translated = translate(content, lang);
    assert.deepEqual(shape(translated), shape(content));
    assert.notEqual(translated.profile.about, content.profile.about);
  }
});

test("a text with no entry stays English, and only the table's own entries count", () => {
  const project = { ...content.projects[0], id: "Yes", stack: ["Yes"], summary: "Yes", details: ["constructor", "No entry"] };
  const [p] = translate({ ...content, projects: [project], translations: { ru: { Yes: "Да" } } }, "ru").projects;
  assert.deepEqual([p.id, p.stack, p.summary, p.details], ["Yes", ["Yes"], "Да", ["constructor", "No entry"]]);
  assert.equal(translate(content, "en"), content);
});

test("every translation belongs to a text in the content", () => {
  const { translations, ...rest } = content;
  const texts = new Set();
  JSON.stringify(rest, (_, value) => (typeof value === "string" && texts.add(value), value));
  for (const words of Object.values(translations ?? {})) {
    assert.deepEqual(Object.keys(words).filter((key) => !texts.has(key)), []);
  }
});

test("numbers take the right form of the noun", () => {
  assert.deepEqual([1, 2, 5, 21].map(UI.ru.projects), ["1 проект", "2 проекта", "5 проектов", "21 проект"]);
  assert.deepEqual([1, 2, 5, 21].map(UI.ru.skills), ["1 навык", "2 навыка", "5 навыков", "21 навык"]);
  assert.equal(UI.uz.projects(4), "4 ta loyiha");
  assert.deepEqual([1, 2].map(UI.en.projects), ["1 project", "2 projects"]);
});

test("the first known language wins, whatever its region", () => {
  assert.equal(pickLang(["uz", "ru"]), "uz");
  assert.equal(pickLang(["xx", null, "de-DE", "ru-RU", "en"]), "ru");
  assert.equal(pickLang([null, "constructor"]), "en");
});
