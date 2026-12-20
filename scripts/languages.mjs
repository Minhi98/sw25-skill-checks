/**
 * Standard languages for the Description tab's language list: in edit mode, "Add standard
 * languages" adds the core languages the character doesn't have yet (Trade Common comes
 * spoken and read: every character has it).
 *
 * Languages are the system's own "language" items: system.conversation (Speak) and
 * system.reading (Read).
 */
import { MODULE_ID, norm } from "./items.mjs";

/**
 * The standard languages. names: the name to create first, then other names the same
 * language goes by (other books, this system's other languages), matched case-insensitively.
 * prefix: also matches names that start with one of the names ("Regional (Lukis)").
 * speak / read: whether the language can be spoken / read at all (Ancient Celestial can't be
 * spoken; Sylvan and Daemonic can't be read). Not enforced on the sheet yet.
 */
const LANGUAGES = [
  { key: "trade", speak: true, read: true, known: true,
    names: { en: ["Trade Common", "Common"], ru: ["Общий торговый", "Торговый", "Всеобщий"], ja: ["交易共通語"] } },
  { key: "regional", speak: true, read: true, prefix: true,
    names: { en: ["Regional"], ru: ["Региональный", "Местный"], ja: ["地方語"] } },
  { key: "celestial", speak: false, read: true,
    names: { en: ["Ancient Celestial"], ru: ["Древний небесный"], ja: ["神紀文明語"] } },
  { key: "arcana", speak: true, read: true,
    names: { en: ["Arcana", "Arcane"], ru: ["Аркана"], ja: ["魔法文明語"] } },
  { key: "magitech", speak: true, read: true,
    names: { en: ["Magitech"], ru: ["Магитек"], ja: ["魔動機文明語"] } },
  { key: "sylvan", speak: true, read: false,
    names: { en: ["Sylvan"], ru: ["Сильван"], ja: ["妖精語"] } },
  { key: "daemonic", speak: true, read: false,
    names: { en: ["Daemonic", "Demonic", "Abyssal"], ru: ["Демонический"], ja: ["魔神語"] } },
  { key: "barbaric", speak: true, read: true,
    names: { en: ["Barbaric", "Barbarian"], ru: ["Варварский"], ja: ["汎用蛮族語"] } },
];

const lang = () => (["ru", "ja"].includes(game.i18n.lang) ? game.i18n.lang : "en");
const allNames = (l) => [...l.names.en, ...l.names.ru, ...l.names.ja].map(norm);

/** Which standard language a language item is, or null. */
export function languageOf(item) {
  const name = norm(item?.name);
  if (!name) return null;
  return LANGUAGES.find((l) => allNames(l).some((n) => name === n || (l.prefix && name.startsWith(n)))) ?? null;
}

/* -------------------------------------------- */
/*  Adding the standard languages               */
/* -------------------------------------------- */

/** Add the standard languages the character doesn't have. @returns {Promise<number>} */
export async function addStandardLanguages(actor) {
  const have = new Set((actor.itemTypes?.language ?? actor.items.filter((i) => i.type === "language"))
    .map((i) => languageOf(i)?.key).filter(Boolean));
  const docs = LANGUAGES.filter((l) => !have.has(l.key)).map((l) => ({
    name: (l.names[lang()] ?? l.names.en)[0],
    type: "language",
    system: { conversation: !!l.known, reading: !!l.known },
  }));
  if (docs.length) await actor.createEmbeddedDocuments("Item", docs);
  return docs.length;
}

/* -------------------------------------------- */
/*  The sheet                                   */
/* -------------------------------------------- */

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);

function findIn(html, selector) {
  const nodes = html?.jquery ? html.toArray() : [html];
  for (const el of nodes) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.matches(selector)) return el;
    const found = el.querySelector(selector);
    if (found) return found;
  }
  return null;
}

Hooks.on("renderActorSheet", (app, html) => {
  const actor = app.actor ?? app.document;
  if (actor?.type !== "character") return;
  try {
    const tab = findIn(html, '.tab[data-tab="description"]');
    const list = tab?.querySelector('.item-create[data-type="language"]')?.closest("ol, ul");
    if (!list) return;

    // edit mode: Add standard languages
    list.parentElement?.querySelector(".sw25sa-lang-actions")?.remove();
    if (app.isEditable && actor.system.isEdit) {
      const bar = document.createElement("div");
      bar.className = "sw25sa-lang-actions";
      bar.innerHTML = `<a class="sw25sa-add-langs" data-tooltip="${esc(loc("SW25SC.Lang.AddTip"))}"><i class="fa-solid fa-language"></i> ${esc(loc("SW25SC.Lang.Add"))}</a>`;
      list.after(bar);
      bar.querySelector("a").addEventListener("click", async (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const btn = ev.currentTarget;
        if (btn.classList.contains("busy")) return;
        btn.classList.add("busy");
        try {
          const added = await addStandardLanguages(actor);
          ui.notifications.info(added ? game.i18n.format("SW25SC.Lang.Done", { count: added }) : loc("SW25SC.Lang.None"));
        } catch (err) {
          console.error(`${MODULE_ID} | languages`, err);
        } finally {
          btn.classList.remove("busy");
        }
      });
    }
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the language tools`, err);
  }
});
