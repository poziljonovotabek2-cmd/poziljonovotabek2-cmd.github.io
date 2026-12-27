/** The languages of the site and every text on it that does not come from content.json. */

export const LANGS = { en: "English", uz: "O‘zbekcha", ru: "Русский" } as const;
export type Lang = keyof typeof LANGS;

/** The first wish that names a language the site has: "ru-RU" gives "ru". */
export function pickLang(wishes: readonly (string | null)[]): Lang {
  const codes = wishes.map((w) => w?.toLowerCase().split("-")[0] ?? "");
  return codes.find((c): c is Lang => Object.hasOwn(LANGS, c)) ?? "en";
}

const english = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const ruPlural = new Intl.PluralRules("ru");
const russian = (n: number, one: string, few: string, many: string) => {
  const rule = ruPlural.select(n);
  return `${n} ${rule === "one" ? one : rule === "few" ? few : many}`;
};
/** Keeps a number on the same line as its noun. */
const together = (s: string) => s.replaceAll(" ", "\u00a0");

const en = {
  sections: {
    about: "About", projects: "Projects", skills: "Skills", experience: "Experience",
    achievements: "Achievements", education: "Education", contact: "Contact",
  },
  rootQuestion: "What brings you here?",
  questions: { stack: "Built with?", project: "Which project?" },
  projects: (n: number) => english(n, "project"),
  skills: (n: number) => english(n, "skill"),
  intro: (skills: number, projects: number) =>
    `I build AI models, backends, Telegram bots and games. This tree holds all of it: ${together(en.projects(projects))} as fruit, ${together(en.skills(skills))} as leaves.`,
  introHint: "Pick a branch to follow it, or skip the walk.",
  readAll: "Read the whole CV",
  wholeCv: "The whole CV",
  print: "Print or save as PDF",
  messageMe: "Message me directly",
  codeOnGithub: "The code for many of these is on GitHub.",
  githubProfile: "See my GitHub profile",
  builtWith: "Built with",
  visit: (title: string) => `Visit ${title}`,
  tryIt: (title: string) => `Try ${title}`,
  findOnBranch: (branch: string) => `Find it on the ${branch} branch`,
  onThisBranch: (projects: number) => `${en.projects(projects)} on this branch`,
  undo: "Undo last step",
  range: (start: string, end: string) => `${start} to ${end}`,
  skip: "Skip to the whole CV",
  introduction: "Introduction",
  sectionsNav: "Sections",
  language: "Language",
  toLight: "Switch to light theme",
  toDark: "Switch to dark theme",
  trail: "Path taken",
  branchSkills: (branch: string) => `${branch} skills`,
  branchProjects: (branch: string) => `${branch} projects`,
  showing: (title: string) => `Showing ${title}.`,
  portrait: (name: string | null) => (name ? `Portrait of ${name}` : "Portrait"),
  screenshot: (title: string) => `Screenshot of ${title}`,
  shots: {
    title: {
      alt: "Night Breach title screen: a soldier in a gas mask and night-vision goggles beside the Play Survival and Training buttons.",
      caption: "Title screen",
    },
    wave: {
      alt: "Night Breach in play: a low-poly zombie stands in a dim hangar, with on-screen aim, fire, swap and reload controls.",
      caption: "In play, wave 1",
    },
  },
};
export type Ui = typeof en;

const uz: Ui = {
  sections: {
    about: "Men haqimda", projects: "Loyihalar", skills: "Ko‘nikmalar", experience: "Tajriba",
    achievements: "Yutuqlar", education: "Ta’lim", contact: "Aloqa",
  },
  rootQuestion: "Sizni nima qiziqtiradi?",
  questions: { stack: "Nima asosida yaratilgan?", project: "Qaysi loyiha?" },
  projects: (n) => `${n} ta loyiha`,
  skills: (n) => `${n} ta ko‘nikma`,
  intro: (skills, projects) =>
    `Men sun’iy intellekt modellari, backend tizimlari, Telegram botlar va o‘yinlar yarataman. Hammasi shu daraxtda: mevalar\u00a0– ${together(uz.projects(projects))}, barglar\u00a0– ${together(uz.skills(skills))}.`,
  introHint: "Biror shoxni tanlab, u bo‘ylab yuring yoki rezyumeni birdan to‘liq o‘qing.",
  readAll: "Rezyumeni to‘liq o‘qish",
  wholeCv: "To‘liq rezyume",
  print: "Chop etish yoki PDF qilib saqlash",
  messageMe: "Menga to‘g‘ridan-to‘g‘ri yozing",
  codeOnGithub: "Bu loyihalar ko‘pchiligining kodi GitHub’da bor.",
  githubProfile: "GitHub profilimni ko‘ring",
  builtWith: "Texnologiyalar:",
  visit: (title) => `“${title}” loyihasini ochish`,
  tryIt: (title) => `“${title}” loyihasini sinab ko‘ring`,
  findOnBranch: (branch) => `“${branch}” shoxida ko‘rsatish`,
  onThisBranch: (projects) => `Bu shoxda ${uz.projects(projects)} bor`,
  undo: "Bir qadam ortga",
  range: (start, end) => `${start} – ${end}`,
  skip: "To‘liq rezyumega o‘tish",
  introduction: "Tanishuv",
  sectionsNav: "Bo‘limlar",
  language: "Til",
  toLight: "Yorug‘ mavzuga o‘tish",
  toDark: "Qorong‘i mavzuga o‘tish",
  trail: "Bosib o‘tilgan yo‘l",
  branchSkills: (branch) => `Ko‘nikmalar: ${branch}`,
  branchProjects: (branch) => `Loyihalar: ${branch}`,
  showing: (title) => `“${title}” loyihasi ochiq.`,
  portrait: (name) => (name ? `Portret: ${name}` : "Portret"),
  screenshot: (title) => `Ekran surati: ${title}`,
  shots: {
    title: {
      alt: "Night Breach bosh ekrani: gazniqob va tungi ko‘rish moslamasini taqqan askar, yonida Play Survival va Training tugmalari.",
      caption: "Bosh ekran",
    },
    wave: {
      alt: "Night Breach o‘yin paytida: nim qorong‘i angarda low-poly uslubidagi zombi turibdi, ekranda nishonga olish, otish, qurol almashtirish va qayta o‘qlash tugmalari.",
      caption: "O‘yin payti, 1-to‘lqin",
    },
  },
};

const ru: Ui = {
  sections: {
    about: "Обо мне", projects: "Проекты", skills: "Навыки", experience: "Опыт",
    achievements: "Достижения", education: "Образование", contact: "Контакты",
  },
  rootQuestion: "Что вас интересует?",
  questions: { stack: "На чём сделано?", project: "Какой проект?" },
  projects: (n) => russian(n, "проект", "проекта", "проектов"),
  skills: (n) => russian(n, "навык", "навыка", "навыков"),
  intro: (skills, projects) =>
    `Я создаю модели ИИ, бэкенд, Telegram-ботов и игры. Всё это есть на дереве: плоды\u00a0– ${together(ru.projects(projects))}, листья\u00a0– ${together(ru.skills(skills))}.`,
  introHint: "Выберите ветку и пройдите по ней или сразу читайте всё резюме.",
  readAll: "Читать резюме целиком",
  wholeCv: "Резюме целиком",
  print: "Распечатать или сохранить в PDF",
  messageMe: "Напишите мне напрямую",
  codeOnGithub: "Код многих из этих проектов есть на GitHub.",
  githubProfile: "Посмотреть мой профиль на GitHub",
  builtWith: "Технологии:",
  visit: (title) => `Открыть проект «${title}»`,
  tryIt: (title) => `Попробовать «${title}»`,
  findOnBranch: (branch) => `Показать на ветке «${branch}»`,
  onThisBranch: (projects) => `На этой ветке ${ru.projects(projects)}`,
  undo: "Шаг назад",
  range: (start, end) => `${start} – ${end}`,
  skip: "Перейти к полному резюме",
  introduction: "Вступление",
  sectionsNav: "Разделы",
  language: "Язык",
  toLight: "Включить светлую тему",
  toDark: "Включить тёмную тему",
  trail: "Пройденный путь",
  branchSkills: (branch) => `Навыки: ${branch}`,
  branchProjects: (branch) => `Проекты: ${branch}`,
  showing: (title) => `Открыт проект «${title}».`,
  portrait: (name) => (name ? `Портрет: ${name}` : "Портрет"),
  screenshot: (title) => `Снимок экрана: ${title}`,
  shots: {
    title: {
      alt: "Главный экран Night Breach: солдат в противогазе и приборе ночного видения, рядом кнопки Play Survival и Training.",
      caption: "Главный экран",
    },
    wave: {
      alt: "Night Breach во время игры: в полутёмном ангаре стоит низкополигональный зомби, на экране кнопки прицеливания, стрельбы, смены оружия и перезарядки.",
      caption: "Во время игры, волна 1",
    },
  },
};

export const UI: Record<Lang, Ui> = { en, uz, ru };
