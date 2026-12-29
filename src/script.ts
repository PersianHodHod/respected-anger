// ------------------------------------------------------------------------ imports
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import { z } from "zod";

// ------------------------------------------------------------------------ Zod & Types
const langObjectSchema = z.object({
  dir: z.enum(["ltr", "rtl"]),
  title: z.string(),
  dark: z.string(),
  light: z.string(),
});

const introObjectSchema = z.object({
  ar: z.array(z.string()).length(7),
  en: z.array(z.string()).length(7),
  es: z.array(z.string()).length(7),
  fa: z.array(z.string()).length(7),
});

const storyObjectSchema = z.object({
  text: z.string(),
  source: z.string(),
});

// ---- if you wanna add more use z.record(), otherwise z.object() for fix val
const localeSchema = z.record(z.string(), langObjectSchema);

const storySchema = z.object({
  ar: storyObjectSchema,
  en: storyObjectSchema,
  es: storyObjectSchema,
  fa: storyObjectSchema,
});

export type Locales = z.infer<typeof localeSchema>;
export type LangSettings = z.infer<typeof langObjectSchema>;
export type Intro = z.infer<typeof introObjectSchema>;
export type Story = z.infer<typeof storySchema>;

// ------------------------------------------------------------------------ Vars
let currentLang: string = "en";
let langSettings: LangSettings | null = null;
let localesCache: Locales | null = null;
let numberOfStories: number = 2;

// ------------------------------------------------------------------------ Events
document.querySelectorAll<HTMLElement>(".lang-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const selected = btn.getAttribute("data-lang");
    if (!selected) return;
    currentLang = selected;
    applyLang(currentLang);
  });
});

document.getElementById("darkBtn")?.addEventListener("click", () => {
  document.body.classList.remove("light-mode");
  document.body.classList.add("dark-mode");
});

document.getElementById("lightBtn")?.addEventListener("click", () => {
  document.body.classList.remove("dark-mode");
  document.body.classList.add("light-mode");
});

// ------------------------------------------------------------------------ Data & UI
// ----- get & validate localesCache data
async function fetchLocales(): Promise<Locales> {
  if (localesCache) return localesCache;
  const res = await fetch("data/langs.json");
  if (!res.ok) {
    throw new Error(`HTTP Error, status: ${res.status}`);
  }

  const raw: unknown = await res.json();
  const parsed = localeSchema.safeParse(raw);

  if (!parsed.success) {
    console.error(
      `Invalid langs.json structure: ${z.treeifyError(parsed.error)}`,
    );
    throw new Error(`Failed to validate locales JSON`);
  }

  localesCache = parsed.data;
  return localesCache;
}

// ----- get an element by ID and set its content
function setText(id: string, val: string) {
  const elm = document.getElementById(id);
  if (elm) elm.innerText = val;
}

async function applyLang(lang: string): Promise<void> {
  const locales = await fetchLocales();

  const settings = locales[lang] ?? locales["en"];
  if (!settings) {
    throw new Error(`Locales `);
  }
  langSettings = settings;
  document.body.setAttribute("dir", settings.dir);

  setText("pageTitle", settings.title);
  setText("mainHeading", settings.title);
  setText("darkBtn", `🌙 ${settings.dark}`);
  setText("lightBtn", `☀️ ${settings.light}`);

  loadIntro();
  loadStories();
}

// ----- get & validate Intro data
async function fetchIntro(): Promise<Intro> {
  const res = await fetch("data/intro.json");

  if (!res.ok) {
    throw new Error(`HTTP error, status: ${res.status}`);
  }

  const raw: unknown = await res.json();
  const parsedIntro = introObjectSchema.safeParse(raw);

  if (!parsedIntro.success) {
    console.error(
      `Invalid intro.JSON structure ${z.treeifyError(parsedIntro.error)}`,
    );
    throw new Error(`Failed to validate Intro JSON`);
  }
  const data = parsedIntro.data;
  return data;
}

async function loadIntro(): Promise<void> {
  const introContainer = document.getElementById("introText") as HTMLDivElement;
  const introData = await fetchIntro();

  const langKey = (
    currentLang in introData ? currentLang : "en"
  ) as keyof typeof introData;

  const introContent = introData[langKey];

  while (introContainer.firstElementChild) {
    introContainer.firstElementChild.remove();
  }

  introContent.forEach((paragraph) => {
    const p = document.createElement("p");
    p.textContent = paragraph;
    introContainer.appendChild(p);
  });
}

// ----- get & validate Story data
async function fetchStories() {
  const storyRequests = Array.from(
    { length: numberOfStories },
    async (_, idx) => {
      const storyNumber = idx + 1;
      const res = await fetch(`/data/story${storyNumber}.json`);
      if (!res.ok) {
        throw new Error(`HTTP Error, status: ${res.status}`);
      }

      const raw: unknown = await res.json();
      const parsedStory = storySchema.safeParse(raw);

      if (!parsedStory.success) {
        const errDetails = JSON.stringify(
          z.treeifyError(parsedStory.error),
          null,
          2,
        );
        throw new Error(`Invalid story.JSON structure: ${errDetails}`);
      }

      return parsedStory.data;
    },
  );
  return Promise.all(storyRequests);
}

async function loadStories() {
  const maskContainer = document.getElementById(
    "maskContainer",
  ) as HTMLDivElement;
  let count = 0;

  const storyJson = await fetchStories();
  // console.log(storyJson);

  while (maskContainer.firstChild) {
    maskContainer.firstChild.remove();
  }

  for (let i = 0; i < storyJson.length; i++) {
    count++;
    const col = document.createElement("div") as HTMLDivElement;
    col.className = "col-auto text-center";

    const img = document.createElement("img");
    img.src = "src/asset/imgs/mask.jpg";
    img.alt = `Story #${count}.`;
    img.setAttribute("data-bs-toggle", "modal");
    img.setAttribute("data-bs-target", "#storyModal");
    img.classList.add("img-thumbnail");

    const story = storyJson[i];
    if (!story) return;
    img.addEventListener("click", () => showStory(story, count));

    console.log(story);
    const label = document.createElement("div");
    label.textContent = `#${count}`;

    col.appendChild(img);
    col.appendChild(label);
    maskContainer.appendChild(col);
  }
}

function showStory(data: Story, index: number) {
  console.log(data, index);
  const langKey = (currentLang in data ? currentLang : "en") as keyof Story;
  const locale = data[langKey];

  setText("storyText", locale.text || "No content");
  setText("storySource", locale.source ? `Source: ${locale.source}` : "");

  const modalTitle = document.querySelector<HTMLElement>(
    "#storyModal .modal-title",
  );
  if (modalTitle) {
    modalTitle.innerText = `Story #${index}`;
  }
}

applyLang(currentLang);
