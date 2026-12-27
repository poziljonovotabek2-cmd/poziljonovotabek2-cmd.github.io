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

let data, version, dirty = false;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}
function say(message, problem = false) {
  status.textContent = message;
  status.className = problem ? "problem" : "";
}
function changed() {
  dirty = true;
  say("Not saved yet");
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
  control.addEventListener("change", onChange);
  return el("label", {}, field.label, field.hint ? el("small", {}, field.hint) : "", control);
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
  );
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
      say("Saved. Reload the site to see it.");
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
  draw();
  saveButton.disabled = false;
} catch (error) {
  say(`Cannot load content/content.json (${error.message}). Check that the file exists and is valid, then reload.`, true);
}
