const form = document.querySelector("form");
const main = document.querySelector("main");
const status = document.querySelector("[role=status]");
const saveButton = document.querySelector("[type=submit]");

const text = (key, label, hint) => ({ key, label, hint });
const must = (field) => ({ ...field, required: true });
const long = (field) => ({ ...field, long: true });
const lines = (key, label) => ({ key, label, hint: "One per line", long: true, lines: true });

const period = [text("start", "Start"), text("end", "End"), long(text("description", "Description"))];
const PROFILE = [
  text("name", "Name"), text("role", "Role"), text("tagline", "Tagline"), long(text("about", "About me")),
  text("location", "Location"), text("photo", "Photo", "A file in frontend/public, like /me.webp"),
];
/** `id` names the key that is filled in from the title once, and then never changes. */
const LISTS = [
  { title: "Projects", one: "project", of: (d) => d.projects, id: "id", name: "title", fields: [
    must(text("title", "Title")), must({ key: "group", label: "Branch", choices: true }), long(text("summary", "One sentence about it")),
    lines("details", "Details"), lines("stack", "Built with"), text("url", "Link", "Like https://github.com/..."),
    text("image", "Screenshot", "A file in frontend/public, like /projects/app.webp"),
  ] },
  { title: "Skills", one: "skill group", of: (d) => d.skills, id: "group", name: "label", fields: [must(text("label", "Group name")), lines("items", "Skills")] },
  { title: "Achievements", one: "achievement", of: (d) => d.achievements, name: "title", fields: [
    must(text("title", "Title")), text("date", "Date"), long(text("description", "Description")), text("url", "Link"),
  ] },
  { title: "Education", one: "school", of: (d) => d.education, name: "school", fields: [must(text("school", "School")), text("degree", "Degree"), ...period] },
  { title: "Experience", one: "job", of: (d) => d.experience, name: "company", fields: [must(text("company", "Company")), text("role", "Role"), ...period] },
  { title: "Links", one: "link", of: (d) => d.profile.links, name: "label", fields: [must(text("label", "Name")), must(text("url", "Address", "https://... or mailto:..."))] },
];

const LANGUAGES = { uz: "Uzbek", ru: "Russian" };
/** Every group of texts under "Translations". */
const GROUPS = [{ title: "About me", of: (d) => [d.profile], fields: PROFILE }, ...LISTS];
const translatable = (field) => !field.lang && !["group", "stack", "url", "image", "photo"].includes(field.key);
/** Names are often the same in every language, so a missing translation is not a problem. */
const isName = (field) => ["name", "title", "label", "items", "company"].includes(field.key);

let data, version, dirty = false;
/** Translations that were kept when their English text changed, as "uz English text". */
const outdated = new Set();
let toCheck = 0;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
function say(message, problem = false) {
  status.textContent = message;
  status.className = problem ? "problem" : "";
}
const reminder = () => (toCheck ? ` The English text changed: check what is marked "Check" under Translations (${toCheck}).` : "");
function changed() {
  dirty = true;
  say(`Not saved yet.${reminder()}`);
}

function input(item, field, onChange = () => {}) {
  const control = el(field.choices ? "select" : field.long ? "textarea" : "input", { required: Boolean(field.required) });
  if (field.long) control.rows = field.lines ? 5 : 3;
  control.fill = () => {
    if (field.choices) control.replaceChildren(...data.skills.filter((s) => s.group).map((s) => el("option", { value: s.group }, s.label)));
    control.value = field.lines ? item[field.key].join("\n") : item[field.key] ?? "";
  };
  control.fill();
  control.addEventListener("input", () => {
    if (field.required) control.setCustomValidity(control.value.trim() ? "" : "Fill in this field");
    item[field.key] = field.lines ? control.value.split("\n").map((l) => l.trim()).filter(Boolean) : control.value.trim() || null;
    changed();
  });
  let before = item[field.key];
  control.addEventListener("change", () => {
    if (translatable(field)) carry(before, item[field.key]);
    before = item[field.key];
    onChange();
  });
  return el("label", {}, field.label, field.hint ? el("small", {}, field.hint) : "", control);
}

/** How much of the shorter text is the same at the start and the end of both, from 0 to 1. */
function likeness(a, b) {
  const shorter = Math.min(a.length, b.length);
  let start = 0, end = 0;
  while (start < shorter && a[start] === b[start]) start++;
  while (end < shorter - start && a.at(-1 - end) === b.at(-1 - end)) end++;
  return (start + end) / shorter;
}

/** After an edit of an English text, or of a list of lines, gives the new text the translations of the old one. */
function carry(before, after) {
  const renamed = new Map();
  if (Array.isArray(before)) {
    const added = after.filter((line) => !before.includes(line));
    for (const old of before.filter((line) => !after.includes(line))) {
      const best = Math.max(...added.map((line) => likeness(old, line)));
      // A line that has little in common with the old one is a new text, not an edit.
      if (best > 0.5) renamed.set(old, ...added.splice(added.findIndex((line) => likeness(old, line) === best), 1));
    }
  } else if (before && after) renamed.set(before, after);
  for (const [old, text] of renamed) {
    for (const [lang, entries] of Object.entries(data.translations)) {
      if (old === text || !entries[old] || entries[text]) continue;
      entries[text] = entries[old]; // the old entry stays for other places with that text; saving drops unused ones
      outdated.add(`${lang} ${text}`);
    }
  }
  drawTranslations(renamed);
  changed();
}

function translationRow(text) {
  const fields = Object.entries(LANGUAGES).map(([lang, label]) => ({ key: text, label, lang, long: true }));
  const labels = fields.map((f) => input(data.translations[f.lang], f));
  const boxes = labels.map((label) => label.querySelector("textarea"));
  boxes.forEach((box, i) => (box.lang = fields[i].lang));
  const legend = el("legend", {}, text);
  const note = el("small");
  const row = el("fieldset", { text }, legend, note, ...labels);
  row.rename = (to) => {
    row.text = legend.textContent = to;
    fields.forEach((f, i) => { f.key = to; boxes[i].fill(); });
  };
  /** Returns how many translations are missing and how many need a check. */
  row.review = (wanted) => {
    const missing = fields.filter((f) => !data.translations[f.lang][row.text]);
    const check = fields.filter((f) => !missing.includes(f) && outdated.has(`${f.lang} ${row.text}`));
    const problem = missing.length === 1 || (missing.length > 0 && wanted && /\p{L}/u.test(row.text));
    const names = (list) => list.map((f) => f.label).join(", ");
    note.textContent = [
      missing.length && (problem ? `Missing: ${names(missing)}` : "Shown in English everywhere"),
      check.length && `Check: ${names(check)}. The English text changed.`,
    ].filter(Boolean).join(". ");
    note.className = problem || check.length ? "problem" : "";
    return [problem ? missing.length : 0, check.length];
  };
  row.addEventListener("input", ({ target }) => {
    const { lang } = target;
    if (!data.translations[lang][row.text]) delete data.translations[lang][row.text];
    outdated.delete(`${lang} ${row.text}`);
    drawTranslations();
    changed();
  });
  return row;
}

/** Updates the rows in place: replacing them would take the focus away from a box that was just clicked. */
function drawTranslations(renamed = new Map()) {
  const seen = new Set();
  toCheck = 0;
  for (const node of main.querySelectorAll(".translations details")) {
    const texts = new Map();
    for (const item of node.item.of(data)) for (const field of node.item.fields.filter(translatable)) {
      for (const text of [item[field.key]].flat()) {
        if (!text || seen.has(text)) continue; // a shared text has one row, where it comes first
        seen.add(text);
        texts.set(text, !isName(field));
      }
    }
    const rows = new Map([...node.querySelectorAll("fieldset")].map((row) => [row.text, row]));
    for (const [old, row] of [...rows]) {
      if (texts.has(old)) continue;
      const to = renamed.get(old);
      rows.delete(old);
      if (texts.has(to) && !rows.has(to)) {
        rows.set(to, row);
        row.rename(to);
      } else row.remove();
    }
    let missing = 0, check = 0, last = node.firstChild;
    for (const [text, wanted] of texts) {
      const row = rows.get(text) ?? translationRow(text);
      if (last.nextSibling !== row) last.after(row);
      last = row;
      const [m, c] = row.review(wanted);
      missing += m;
      check += c;
    }
    toCheck += check;
    node.hidden = !texts.size;
    node.firstChild.textContent = node.item.title + (missing ? `, ${missing} missing` : "") + (check ? `, ${check} to check` : "");
  }
}

function slug(value, taken) {
  const base = value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "item";
  let result = base;
  for (let n = 2; taken.includes(result); n++) result = `${base}-${n}`;
  return result;
}

function card(list, item, index, items) {
  const name = () => item[list.name] || `New ${list.one}`;
  const summary = el("summary", {}, name());
  const move = (to) => {
    items.splice(to, 0, ...items.splice(index, 1));
    changed();
    draw();
    const [up, down] = cardOf(item).querySelectorAll(".row button");
    const pressed = to < index ? up : down;
    (pressed.disabled ? (pressed === up ? down : up) : pressed).focus();
  };
  const remove = () => {
    if (!confirm(`Delete "${name()}"?`)) return;
    const section = [...main.children].indexOf(node.parentElement);
    items.splice(index, 1);
    changed();
    draw();
    const next = items[index] ?? items[index - 1];
    (next ? cardOf(next).querySelector("summary") : main.children[section].querySelector(":scope > button")).focus();
  };
  const named = () => {
    summary.textContent = name();
    if (list.id && !item[list.id] && item[list.name]) item[list.id] = slug(item[list.name], items.map((i) => i[list.id]));
    if (list.id === "group") for (const select of main.querySelectorAll("select")) select.fill();
  };
  const button = (label, onclick, disabled = false) =>
    el("button", { type: "button", onclick, disabled, ariaLabel: `${label}: ${name()}` }, label);
  const node = el("details", {}, summary, ...list.fields.map((f) => input(item, f, f.key === list.name ? named : undefined)),
    el("div", { className: "row" }, button("Move up", () => move(index - 1), index === 0),
      button("Move down", () => move(index + 1), index === items.length - 1), button("Delete", remove)));
  node.item = item;
  // A closed card cannot show the browser's message about an empty field.
  node.addEventListener("invalid", () => (node.open = true), true);
  return node;
}

const cardOf = (item) => [...main.querySelectorAll("details")].find((d) => d.item === item);

function draw(focused) {
  const open = new Set([...main.querySelectorAll("details[open]")].map((d) => d.item));
  const add = (list) => {
    const item = Object.fromEntries(list.fields.map((f) => [f.key, f.lines ? [] : null]));
    if (list.id) item[list.id] = null;
    if (list.one === "project") item.group = data.skills[0]?.group ?? null;
    list.of(data).push(item);
    changed();
    draw(item);
  };
  main.replaceChildren(
    el("section", {}, el("h2", {}, "About me"), ...PROFILE.map((f) => input(data.profile, f))),
    ...LISTS.map((list) => el("section", {}, el("h2", {}, list.title),
      ...list.of(data).map((item, i, items) => card(list, item, i, items)),
      el("button", { type: "button", onclick: () => add(list) }, `Add ${list.one}`))),
    el("section", { className: "translations" }, el("h2", {}, "Translations"),
      el("p", {}, "The Uzbek and Russian text for every English text above. An empty box is fine: visitors then see the English text."),
      ...GROUPS.map((group) => el("details", { item: group }, el("summary")))),
  );
  drawTranslations();
  for (const node of main.querySelectorAll("details")) {
    node.open = open.has(node.item) || node.item === focused;
    if (node.item === focused) node.querySelector("input").focus();
  }
}

/** ["body", "projects", 4, "url"] becomes "projects 5, url". */
const place = (loc) => loc.slice(1).reduce((all, part) => (typeof part === "number" ? `${all} ${part + 1}` : all ? `${all}, ${part}` : part), "");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveButton.disabled = main.inert = true;
  say("Saving and rebuilding the site");
  try {
    const response = await fetch("content", {
      method: "PUT", headers: { "Content-Type": "application/json", "If-Match": version }, body: JSON.stringify(data),
    });
    if (response.ok) {
      version = response.headers.get("ETag");
      dirty = false;
      say(`Saved. Reload the site to see it.${reminder()}`);
    } else {
      const { detail } = await response.json();
      say(Array.isArray(detail) ? "Not saved:\n" + detail.map((d) => [place(d.loc), d.msg].filter(Boolean).join(": ")).join("\n") : detail, true);
    }
  } catch {
    say("Not saved: the admin program is not answering. Start it again with ./admin and press Save. If it then says the file was changed, copy your new text and reload this page.", true);
  }
  saveButton.disabled = main.inert = false;
  if (document.activeElement === document.body) saveButton.focus();
});
window.addEventListener("beforeunload", (event) => dirty && event.preventDefault());

saveButton.disabled = true;
try {
  const response = await fetch("content");
  if (!response.ok) throw new Error(`error ${response.status}`);
  version = response.headers.get("ETag");
  data = await response.json();
  data.translations ??= {};
  // Without a prototype, a text such as "constructor" is a key like any other.
  for (const lang in LANGUAGES) data.translations[lang] = Object.assign(Object.create(null), data.translations[lang]);
  draw();
  saveButton.disabled = false;
} catch (error) {
  say(`Cannot load content/content.json (${error.message}). Check that the file exists and is valid, then reload.`, true);
}
