/**
 * Languages on the Description tab.
 *
 * - In edit mode, "Add standard languages" adds the core languages the character doesn't
 *   have yet (Trade Common comes spoken and read: every character has it).
 * - Speak / Read boxes can be blocked. Ancient Celestial can't be spoken, and Sylvan and
 *   Daemonic can't be read, so those boxes start blocked. In edit mode each box has a lock:
 *   click a closed lock to allow the box after all (an override), or an open one to block
 *   it, which is how a custom language gets "can't be spoken / read". The choice is saved
 *   on the language item (flags.sw25-skill-checks.lang = { conversation, reading }:
 *   "block" | "allow"; no value = the default).
 * - A blocked box can't be ticked from the sheet, the item sheet or a dragged-in item. A box
 *   that is already ticked when the module first sees it is taken as an existing override
 *   (its lock opens), so nothing anyone ticked is cleared.
 *
 * Languages are the system's own "language" items: system.conversation (Speak) and
 * system.reading (Read).
 */
import { MODULE_ID, norm } from "./items.mjs";

/**
 * The standard languages. names: the name to create first, then other names the same
 * language goes by (other books, this system's other languages), matched case-insensitively.
 * prefix: names that start with this count too ("Regional (Lukis)").
 * speak / read: false = that box starts blocked.
 */
const LANGUAGES = [
  { key: "trade", speak: true, read: true, known: true,
    names: { en: ["Trade Common", "Common"], ru: ["Общий торговый", "Торговый", "Всеобщий"], ja: ["交易共通語"] } },
  { key: "regional", speak: true, read: true,
    names: { en: ["Regional (region)"], ru: ["Региональный (регион)"], ja: ["地方語（地域）"] },
    prefix: { en: ["Regional"], ru: ["Региональный", "Местный"], ja: ["地方語"] } },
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

const FIELDS = { conversation: "speak", reading: "read" };
const lang = () => (["ru", "ja"].includes(game.i18n.lang) ? game.i18n.lang : "en");
const flat = (o) => Object.values(o ?? {}).flat().map(norm);

/** Which standard language a language item (or a bare {name}) is, or null. */
export function languageOf(item) {
  const name = norm(item?.name);
  if (!name) return null;
  return LANGUAGES.find((l) => flat(l.names).includes(name) || flat(l.prefix).some((p) => name.startsWith(p))) ?? null;
}

/** The saved lock choice for one box ("block" | "allow"), or undefined for the default. */
const lockOf = (item, field, changes) =>
  foundry.utils.getProperty(changes ?? {}, `flags.${MODULE_ID}.lang.${field}`) ?? item.flags?.[MODULE_ID]?.lang?.[field];

/** Is this box blocked: by its lock, else by the standard language's rule. */
export function isBlocked(item, field, changes) {
  const lock = lockOf(item, field, changes);
  if (lock === "block") return true;
  if (lock === "allow") return false;
  const l = languageOf({ name: changes?.name ?? item.name });
  return !!l && l[FIELDS[field]] === false;
}

/* -------------------------------------------- */
/*  Refusing blocked ticks                      */
/* -------------------------------------------- */

export function registerLanguageHooks() {
  // a dragged-in or copied language that already ticks a blocked box: keep it, as an override
  Hooks.on("preCreateItem", (item, data) => {
    if (item.type !== "language") return;
    const fix = {};
    for (const field of Object.keys(FIELDS))
      if (data.system?.[field] && isBlocked(item, field)) fix[`flags.${MODULE_ID}.lang.${field}`] = "allow";
    if (Object.keys(fix).length) item.updateSource(fix);
  });
  // ticking a blocked box (sheet, item sheet, macro): refused
  Hooks.on("preUpdateItem", (item, changes) => {
    if (item.type !== "language") return;
    for (const field of Object.keys(FIELDS)) {
      const path = `system.${field}`;
      if (foundry.utils.getProperty(changes, path) === true && isBlocked(item, field, changes))
        foundry.utils.setProperty(changes, path, false);
    }
  });
}

/** Boxes ticked before the module blocked them: open their lock (owner), so nothing is cleared. */
async function keepExistingTicks(actor) {
  if (!actor.isOwner) return;
  const updates = [];
  for (const item of languagesOf(actor)) {
    const fix = {};
    for (const field of Object.keys(FIELDS))
      if (item.system[field] && isBlocked(item, field)) fix[`flags.${MODULE_ID}.lang.${field}`] = "allow";
    if (Object.keys(fix).length) updates.push({ _id: item.id, ...fix });
  }
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
}

/** The lock button: block a box (unticking it) or allow it. */
async function toggleLock(item, field) {
  const blocked = isBlocked(item, field);
  const update = { [`flags.${MODULE_ID}.lang.${field}`]: blocked ? "allow" : "block" };
  if (!blocked && item.system[field]) update[`system.${field}`] = false;
  await item.update(update);
}

/* -------------------------------------------- */
/*  Adding the standard languages               */
/* -------------------------------------------- */

const languagesOf = (actor) => actor.itemTypes?.language ?? actor.items.filter((i) => i.type === "language");
const SORT_STEP = globalThis.CONST?.SORT_INTEGER_DENSITY ?? 100000;

/**
 * Add the standard languages the character doesn't have, after the ones it has, in the
 * table's order (each with its own sort value, so the order survives a reload).
 * @returns {Promise<number>}
 */
export async function addStandardLanguages(actor) {
  const own = languagesOf(actor);
  const have = new Set(own.map((i) => languageOf(i)?.key).filter(Boolean));
  let sort = Math.max(0, ...own.map((i) => Number(i.sort) || 0));
  const docs = LANGUAGES.filter((l) => !have.has(l.key)).map((l) => ({
    name: (l.names[lang()] ?? l.names.en)[0],
    type: "language",
    sort: (sort += SORT_STEP),
    system: { conversation: !!l.known, reading: !!l.known },
  }));
  if (docs.length) await actor.createEmbeddedDocuments("Item", docs);
  return docs.length;
}

/**
 * Languages that share a sort value (added before each got its own) have no fixed order, so
 * they can come back in a different one after a reload. If any do, number them all once:
 * standard languages first in the table's order, then the others in their current order.
 * A list whose languages all have their own values (one you arranged) is left alone.
 */
async function fixLanguageOrder(actor) {
  if (!actor.isOwner) return;
  const own = languagesOf(actor);
  const sorts = own.map((i) => Number(i.sort) || 0);
  if (own.length < 2 || new Set(sorts).size === sorts.length) return;
  const rank = (i) => { const k = LANGUAGES.findIndex((l) => l === languageOf(i)); return k < 0 ? LANGUAGES.length : k; };
  const ordered = own.map((item, at) => ({ item, at }))
    .sort((a, b) => rank(a.item) - rank(b.item) || (Number(a.item.sort) || 0) - (Number(b.item.sort) || 0) || a.at - b.at);
  const updates = ordered.map(({ item }, n) => ({ _id: item.id, sort: (n + 1) * SORT_STEP }));
  await actor.updateEmbeddedDocuments("Item", updates);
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

function busyClick(fn) {
  return async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const btn = ev.currentTarget;
    if (btn.classList.contains("busy")) return;
    btn.classList.add("busy");
    try { await fn(); } catch (err) { console.error(`${MODULE_ID} | languages`, err); } finally { btn.classList.remove("busy"); }
  };
}

Hooks.on("renderActorSheet", (app, html) => {
  const actor = app.actor ?? app.document;
  if (actor?.type !== "character") return;
  try {
    const tab = findIn(html, '.tab[data-tab="description"]');
    const list = tab?.querySelector('.item-create[data-type="language"]')?.closest("ol, ul");
    if (!list) return;
    const editing = app.isEditable && actor.system.isEdit;

    for (const li of list.querySelectorAll("li.item[data-item-id]")) {
      const item = actor.items.get(li.dataset.itemId);
      if (item?.type !== "language") continue;
      for (const [field, cls] of [["conversation", "cv-change"], ["reading", "rd-change"]]) {
        const box = li.querySelector(`input.${cls}`);
        if (!box) continue;
        const blocked = isBlocked(item, field);
        const what = field === "conversation" ? "Speak" : "Read";
        if (blocked) {
          box.disabled = true;
          box.classList.add("sw25sa-lang-blocked");
        }
        if (editing) {
          const lock = document.createElement("a");
          lock.className = `sw25sa-lang-lock${blocked ? " closed" : ""}`;
          lock.dataset.tooltip = loc(`SW25SC.Lang.${blocked ? "Allow" : "Block"}${what}`);
          lock.innerHTML = `<i class="fa-solid ${blocked ? "fa-lock" : "fa-lock-open"}"></i>`;
          lock.addEventListener("click", busyClick(() => toggleLock(item, field)));
          box.after(lock);
          box.parentElement?.classList.add("sw25sa-lang-cell");
        }
      }
    }

    // edit mode: Speak / Read columns a little wider, for the locks (rows and header alike)
    if (editing) {
      for (const cell of list.querySelectorAll(".sw25sa-lang-cell")) cell.style.flex = "0 0 44px";
      for (const head of list.querySelectorAll(".items-header .item-element")) head.style.flex = "0 0 44px";
    }

    if (app.isEditable) {
      keepExistingTicks(actor).catch((err) => console.error(`${MODULE_ID} | languages`, err));
      fixLanguageOrder(actor).catch((err) => console.error(`${MODULE_ID} | language order`, err));
    }

    // edit mode: Add standard languages
    list.parentElement?.querySelector(".sw25sa-lang-actions")?.remove();
    if (editing) {
      const bar = document.createElement("div");
      bar.className = "sw25sa-lang-actions";
      bar.innerHTML = `<a class="sw25sa-add-langs" data-tooltip="${esc(loc("SW25SC.Lang.AddTip"))}"><i class="fa-solid fa-language"></i> ${esc(loc("SW25SC.Lang.Add"))}</a>`;
      list.after(bar);
      bar.querySelector("a").addEventListener("click", busyClick(async () => {
        const added = await addStandardLanguages(actor);
        ui.notifications.info(added ? game.i18n.format("SW25SC.Lang.Done", { count: added }) : loc("SW25SC.Lang.None"));
      }));
    }
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the language tools`, err);
  }
});
