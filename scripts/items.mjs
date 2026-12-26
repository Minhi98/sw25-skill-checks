/**
 * The check items behind the Skill Checks card.
 *
 * Every row of the card is a real check item on the character, so everything the system
 * does with check items keeps working: effect and gear bonuses keyed by the check's name,
 * the Battle tab star, contests and chat cards, combat initiative and the Monster
 * Knowledge roll at the start of a fight.
 *
 * This file finds which item is which of the 43 checks, adds the missing ones, moves
 * the settings saved by earlier versions of the module onto the items, and keeps the
 * items' class names right when a class is deleted or renamed.
 */
import { CHECKS, ITEM_NAMES_EN, PACKAGES } from "./checks-data.mjs";

export const MODULE_ID = "sw25-skill-checks";

/**
 * Class text that names no class, so the system makes it a Straight Roll: class level 0
 * and no ability bonus, just 2d6 (+ Mod and effects). That is the rule for a check made
 * without the class — the "— (straight roll)" choice.
 *
 * The system's own "-" (an empty class) would add the ability bonus with no class level,
 * a roll the rules don't have, so on characters an empty class is turned into this one
 * (see registerStraightRollHooks / fixEmptyClasses).
 */
export const PLAIN = "—";

const BY_KEY = new Map(CHECKS.map((c) => [c.key, c]));
export const checkByKey = (key) => BY_KEY.get(key) ?? null;

/** The Check Package a known check starts in (the system's value: fine / move / obse / know), or null. */
export const packageFor = (key) => PACKAGES.find((p) => p.checks.includes(key))?.system ?? null;

export const norm = (s) => String(s ?? "").normalize("NFKC").trim().toLocaleLowerCase().replace(/ё/g, "е");
const lang = () => (["ru", "ja"].includes(game.i18n.lang) ? game.i18n.lang : "en");

/* -------------------------------------------- */
/*  Names                                       */
/* -------------------------------------------- */

/** The system's starter check data: names in ru / en / ja, ability, picture (read once). */
let starter = null;
let nameIndex = null;

export async function loadStarter() {
  if (starter) return starter;
  const enToKey = new Map(Object.entries(ITEM_NAMES_EN).map(([k, n]) => [norm(n), k]));
  try {
    const path = `systems/${game.system.id}/module/data/starter.json`;
    const res = await fetch(foundry.utils.getRoute?.(path) ?? `/${path}`);
    const data = await res.json();
    starter = (data.checks ?? [])
      .map((e) => ({ key: enToKey.get(norm(e.name?.en)), names: e.name ?? {}, ability: e.system?.checkabi, img: e.img }))
      .filter((e) => e.key);
  } catch (err) {
    console.warn(`${MODULE_ID} | could not read the system's starter check names; using the module's own`, err);
    starter = [];
  }
  nameIndex = null;
  return starter;
}

/** The names the system itself uses for its four default checks (world settings, then the translation). */
function systemNames() {
  const out = [];
  const setting = (k) => { try { return game.settings.get("sw25", k); } catch { return null; } };
  out.push([setting("effectVitResPC"), "fortitude"], [setting("effectMndResPC"), "willpower"],
    [setting("effectInitPC"), "initiative"], [setting("effectMKnowPC"), "monsterKnowledge"]);
  for (const [k, key] of [["ResVit", "fortitude"], ["ResMnd", "willpower"], ["Init", "initiative"], ["MKnow", "monsterKnowledge"], ["Death", "death"]])
    out.push([game.i18n.localize(`SW25.Config.${k}`), key]);
  return out;
}

/** normalized item name → check key */
function getNameIndex() {
  if (nameIndex) return nameIndex;
  nameIndex = new Map();
  const add = (name, key) => {
    const n = norm(name);
    if (n && !n.startsWith("sw25.") && !nameIndex.has(n)) nameIndex.set(n, key);
  };
  for (const [key, name] of Object.entries(ITEM_NAMES_EN)) add(name, key);
  for (const e of starter ?? []) for (const n of Object.values(e.names)) add(n, e.key);
  for (const [name, key] of systemNames()) add(name, key);
  for (const c of CHECKS) add(game.i18n.localize(`SW25SC.Check.${c.key}`), c.key);
  return nameIndex;
}

/** Which of the 43 checks this check item is, or null for a custom check. */
export function keyOf(item) {
  const flagged = item.flags?.[MODULE_ID]?.key;
  if (flagged && BY_KEY.has(flagged)) return flagged;
  const byName = getNameIndex().get(norm(item.name));
  if (byName) return byName;
  if (game.sw25?.names?.isItem?.(item.name, "deathcheck")) return "death";
  return null;
}

/**
 * The actor's check items: one per known check (the first one found), the rest custom.
 * @returns {{ byKey: Map<string, Item>, customs: Item[] }}
 */
export function mapItems(actor) {
  const byKey = new Map();
  const customs = [];
  const checks = (actor.itemTypes?.check ?? actor.items.filter((i) => i.type === "check"))
    .slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  for (const item of checks) {
    const key = keyOf(item);
    if (key && !byKey.has(key)) byKey.set(key, item);
    else customs.push(item);
  }
  return { byKey, customs };
}

/* -------------------------------------------- */
/*  Class names                                 */
/* -------------------------------------------- */

export const sameClass = (a, b) => (game.sw25?.names?.sameClass ? game.sw25.names.sameClass(a, b) : norm(a) === norm(b));

/** The character's classes (skill items). */
export const classesOf = (actor) => actor.itemTypes?.skill ?? actor.items.filter((i) => i.type === "skill");

/** What a removed class turns into: Adventurer Level for the Adventurer checks, a straight roll otherwise. */
export const fallbackFor = (key) => (checkByKey(key)?.adv ? "adv" : PLAIN);

const num = (v) => Number(v) || 0;

/** The Ranger class's name in the languages the system's worlds use (when game.sw25.names isn't there). */
const RANGER_NAMES = new Set(["ranger", "рейнджер", "レンジャー"]);
export const isRanger = (name) => {
  const key = game.sw25?.names?.classKey?.(name);
  return key ? key === "ranger" : RANGER_NAMES.has(norm(name));
};

/** The character's Ranger class (highest level if there are several), or null. */
export function findRanger(actor) {
  return classesOf(actor)
    .filter((i) => isRanger(i.name))
    .sort((a, b) => num(b.system.skilllevel) - num(a.system.skilllevel))[0] ?? null;
}

/**
 * The class texts the system itself understands besides a class name and "adv" (its check
 * items can hold them, e.g. from the starter compendium, though no dropdown offers them):
 * a type of class, or a book-style list of classes, which takes the highest of them.
 */
const FIGHTER_TYPE = ["Боевой тип", "Fighter type", "Warrior type", "戦士系技能"];
const MAGIC_TYPE = ["Магический тип (Мощность магии)", "Magic type (Magic Power)", "Magic-user type", "魔法使い系技能（魔力）"];
const alternatives = (text) => String(text ?? "").split(/\s*[,、]\s*|\s+(?:или|or)\s+|\s*または\s*/i).map((t) => t.trim()).filter(Boolean);

/** Class level the check item currently takes (what the system added for it). */
export function levelOf(actor, checkskill) {
  if (checkskill === "adv") return num(actor.system.attributes?.advlevel?.value);
  if (!checkskill || checkskill === PLAIN) return 0;
  const type = FIGHTER_TYPE.includes(checkskill) ? "fighterskill" : MAGIC_TYPE.includes(checkskill) ? "magicuserskill" : null;
  const names = alternatives(checkskill);
  const fits = (s) => (type ? s.system.skilltype === type : names.some((n) => sameClass(n, s.name)));
  return Math.max(0, ...classesOf(actor).filter(fits).map((s) => num(s.system.skilllevel)));
}

/**
 * The item's Base with Ranger's level in place of the class it takes (the Ranger tree
 * button, and natural-environment check links). Everything else in the Base (Mod,
 * effects, gear) is kept.
 */
export function rangerBase(actor, item, ranger) {
  const s = item.system;
  const abilityMod = num(actor.system.abilities?.[s.checkabi]?.mod);
  const classPart = s.directroll ? 0 : levelOf(actor, s.checkskill) + (s.checkabi ? abilityMod : 0);
  return num(s.checkbase) - classPart + num(ranger.system.skilllevel) + abilityMod;
}

/** The key of one of the 43 checks from a key or a check name in any language ("listen", "Listen"), or null. */
export function checkKeyFrom(text) {
  const t = String(text ?? "").trim();
  if (BY_KEY.has(t)) return t;
  const lower = norm(t);
  for (const k of BY_KEY.keys()) if (k.toLowerCase() === lower) return k;
  return getNameIndex().get(lower) ?? null;
}

/* -------------------------------------------- */
/*  Adding the missing checks                   */
/* -------------------------------------------- */

const PACK_NAMES = ["sw25-checks", "checks", "ru-checks"];

/** Compendium check items by key, from the system's starter "Skill checks" packs. */
async function compendiumSources() {
  const order = lang() === "ru" ? ["ru-checks", "sw25-checks", "checks"] : PACK_NAMES;
  const packs = game.packs
    .filter((p) => p.documentName === "Item" && PACK_NAMES.includes(p.metadata?.name))
    .sort((a, b) => order.indexOf(a.metadata.name) - order.indexOf(b.metadata.name));
  const found = new Map();
  for (const pack of packs) {
    let index;
    try { index = await pack.getIndex({ fields: ["type"] }); } catch { continue; }
    for (const e of index) {
      if (e.type && e.type !== "check") continue;
      const key = getNameIndex().get(norm(e.name));
      if (key && !found.has(key)) found.set(key, { pack, id: e._id });
    }
  }
  return found;
}

/** Item data for one check: from the compendium if it has it, else from the starter data / this module. */
async function itemDataFor(check, compendium) {
  let data = null;
  const src = compendium.get(check.key);
  if (src) {
    try {
      const doc = await src.pack.getDocument(src.id);
      data = doc?.toObject();
      if (data) for (const k of ["_id", "folder", "sort", "ownership", "_stats"]) delete data[k];
    } catch (err) {
      console.warn(`${MODULE_ID} | could not read ${check.key} from ${src.pack.collection}`, err);
    }
  }
  if (!data) {
    const st = (starter ?? []).find((e) => e.key === check.key);
    data = {
      name: st?.names?.[lang()] ?? st?.names?.en ?? ITEM_NAMES_EN[check.key],
      type: "check",
      ...(st?.img ? { img: st.img } : {}),
      system: {},
    };
  }
  data.system ??= {};
  data.system.checkabi ||= check.ability;
  data.system.checkskill = fallbackFor(check.key); // chosen with the dropdown or the sync button
  data.system.checkpackage ||= packageFor(check.key) ?? "";
  data.flags = foundry.utils.mergeObject(data.flags ?? {}, { [MODULE_ID]: { key: check.key, packageSet: true } });
  return data;
}

/**
 * Add the checks the character doesn't have yet.
 * @returns {Promise<number>} how many were added
 */
export async function addMissingChecks(actor) {
  await loadStarter();
  const { byKey } = mapItems(actor);
  const missing = CHECKS.filter((c) => !byKey.has(c.key));
  if (!missing.length) return 0;
  const compendium = await compendiumSources();
  const docs = [];
  for (const check of missing) docs.push(await itemDataFor(check, compendium));
  // settings saved by earlier versions of the module go straight onto the new items
  for (const d of docs) Object.assign(d.system, legacyChanges(actor, d.flags[MODULE_ID].key, d.system));
  await actor.createEmbeddedDocuments("Item", docs);
  await clearLegacy(actor, missing.map((c) => c.key));
  return docs.length;
}

/* -------------------------------------------- */
/*  Settings saved by earlier versions          */
/* -------------------------------------------- */

/** v0.8 and earlier kept class / mod / star in actor flags; these are the same settings as item fields. */
function legacyChanges(actor, key, current = {}) {
  const saved = actor.flags?.[MODULE_ID]?.checks?.[key];
  if (!saved) return {};
  const out = {};
  if (saved.skill === "adv") out.checkskill = "adv";
  else if (saved.skill === "none" || saved.skill === "auto") out.checkskill = PLAIN;
  else if (saved.skill) out.checkskill = actor.items.get(saved.skill)?.name ?? fallbackFor(key);
  if (Number(saved.mod)) out.checkmod = Number(saved.mod);
  if (saved.star && !current.bookmark) out.bookmark = true;
  return out;
}

async function clearLegacy(actor, keys) {
  const saved = actor.flags?.[MODULE_ID]?.checks ?? {};
  const gone = keys.filter((k) => k in saved);
  if (!gone.length) return;
  const update = {};
  for (const k of gone) update[`flags.${MODULE_ID}.checks.-=${k}`] = null;
  await actor.update(update, { render: false });
}

const migrating = new Set();
/** Once per actor and session: move old flag settings onto the check items that exist. */
export async function migrateLegacy(actor) {
  const saved = actor.flags?.[MODULE_ID]?.checks;
  if (!saved || !Object.keys(saved).length || migrating.has(actor.uuid) || !actor.isOwner) return;
  migrating.add(actor.uuid);
  const { byKey } = mapItems(actor);
  const updates = [];
  const done = [];
  for (const key of Object.keys(saved)) {
    const item = byKey.get(key);
    if (!item) continue; // added later with "Add missing skill checks", which applies it then
    const changes = legacyChanges(actor, key, item.system);
    const set = {};
    for (const [f, v] of Object.entries(changes)) set[`system.${f}`] = v;
    if (Object.keys(set).length) updates.push({ _id: item.id, ...set });
    done.push(key);
  }
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
  await clearLegacy(actor, done);
}

/* -------------------------------------------- */
/*  Check Packages                              */
/* -------------------------------------------- */

/**
 * Once per item (marked with flags, so later changes on the item sheet stay as you set them):
 * known checks without a Check Package get theirs, and the system's default Initiative /
 * Monster Knowledge class becomes a straight roll.
 */
export async function fillPackages(actor) {
  if (!actor.isOwner) return;
  const { byKey } = mapItems(actor);
  const updates = [];
  for (const [key, item] of byKey) {
    const flags = item.flags?.[MODULE_ID] ?? {};
    const update = { _id: item.id };
    if (!flags.packageSet) {
      update[`flags.${MODULE_ID}.packageSet`] = true;
      const pkg = packageFor(key);
      if (pkg && !item.system.checkpackage) update["system.checkpackage"] = pkg;
    }
    // the system's default Initiative / Monster Knowledge class: a straight roll instead (once)
    if (SYSTEM_DEFAULTS[key] && !flags.defaultReset) {
      update[`flags.${MODULE_ID}.defaultReset`] = true;
      if (isSystemDefault(key, item.system.checkskill)) update["system.checkskill"] = PLAIN;
    }
    if (Object.keys(update).length > 1) updates.push(update);
  }
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
}

/* -------------------------------------------- */
/*  Accuracy / Evasion follow the Battle tab    */
/* -------------------------------------------- */

/**
 * The Battle tab's Attack Class and Evasion Class (actor.system.attackskill / dodgeskill)
 * set the class of the Accuracy and Evasion checks. One way only, and only when that choice
 * changes: a different class picked on the check itself stays until the Battle tab's choice
 * changes again, and the Battle tab is never changed from here. No class there ("-") is a
 * straight roll.
 */
export async function followBattleClasses(actor) {
  if (!actor.isOwner) return;
  const { byKey } = mapItems(actor);
  const updates = [];
  for (const check of CHECKS.filter((c) => c.follows)) {
    const item = byKey.get(check.key);
    if (!item) continue;
    const raw = actor.system?.[check.follows];
    const wanted = raw && raw !== "-" ? raw : PLAIN;
    if (item.flags?.[MODULE_ID]?.followed === wanted) continue; // nothing new on the Battle tab
    const update = { _id: item.id, [`flags.${MODULE_ID}.followed`]: wanted };
    if (item.system.checkskill !== wanted) update["system.checkskill"] = wanted;
    updates.push(update);
  }
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
}

/* -------------------------------------------- */
/*  Initiative and Monster Knowledge defaults   */
/* -------------------------------------------- */

/**
 * The system creates Initiative with the Scout class and Monster Knowledge with "Sage or
 * Rider", but other classes have these checks too (a Tactician's Initiative, for one).
 * Like every other check they start as a straight roll; the sync button picks the class
 * from the Skill Packages in the class descriptions.
 */
const SYSTEM_DEFAULTS = {
  initiative: [["Scout"]],
  monsterKnowledge: [["Sage", "Rider"], ["Sage"]],
};
const splitClasses = (text) => String(text ?? "").split(/\s*[,、]\s*|\s+(?:или|or)\s+|\s*または\s*/i).map((t) => t.trim()).filter(Boolean);
/** Is this the class text the system gives the check (in any language)? */
function isSystemDefault(key, text) {
  const names = splitClasses(text);
  return (SYSTEM_DEFAULTS[key] ?? []).some((set) =>
    set.length === names.length && set.every((cls) => names.some((n) => sameClass(n, cls))));
}

/* -------------------------------------------- */
/*  No class = Straight Roll                    */
/* -------------------------------------------- */

const isEmptyClass = (v) => !String(v ?? "").trim();
const onCharacter = (item) => item.type === "check" && item.parent?.type === "character";

/** Check items created on a character (+ New, dragged in, the system's defaults) or saved
 *  from the item sheet with "-" get the Straight Roll class instead of an empty one; so do
 *  the system's default Initiative and Monster Knowledge. */
export function registerStraightRollHooks() {
  Hooks.on("preCreateItem", (item, data) => {
    if (!onCharacter(item)) return;
    const cls = data.system?.checkskill;
    const key = SYSTEM_DEFAULTS[keyOf(item)] ? keyOf(item) : null;
    if (isEmptyClass(cls) || (key && isSystemDefault(key, cls)))
      item.updateSource({ "system.checkskill": PLAIN, [`flags.${MODULE_ID}.defaultReset`]: true });
  });
  Hooks.on("preUpdateItem", (item, changes) => {
    if (!onCharacter(item) || !foundry.utils.hasProperty(changes, "system.checkskill")) return;
    if (isEmptyClass(foundry.utils.getProperty(changes, "system.checkskill")))
      foundry.utils.setProperty(changes, "system.checkskill", PLAIN);
  });
}

/** Check items that already have an empty class (made before this version): fix them once. */
export async function fixEmptyClasses(actor) {
  if (!actor.isOwner) return;
  const updates = (actor.itemTypes?.check ?? actor.items.filter((i) => i.type === "check"))
    .filter((c) => isEmptyClass(c.system.checkskill))
    .map((c) => ({ _id: c.id, "system.checkskill": PLAIN }));
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
}

/* -------------------------------------------- */
/*  Classes deleted or renamed                  */
/* -------------------------------------------- */

export function registerClassHooks() {
  // A class is deleted: checks that used it go back to their default.
  Hooks.on("deleteItem", async (item, options, userId) => {
    if (userId !== game.user.id || item.type !== "skill" || item.parent?.type !== "character") return;
    const actor = item.parent;
    if (classesOf(actor).some((s) => sameClass(s.name, item.name))) return; // another class of that name is left
    const updates = (actor.itemTypes?.check ?? [])
      .filter((c) => c.system.checkskill && sameClass(c.system.checkskill, item.name))
      .map((c) => ({ _id: c.id, "system.checkskill": fallbackFor(keyOf(c)) }));
    if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
  });

  // A class is renamed: its checks follow the new name.
  Hooks.on("preUpdateItem", (item, changes) => {
    if (item.type === "skill" && "name" in changes && changes.name !== item.name) item._sw25skOldName = item.name;
  });
  Hooks.on("updateItem", async (item, changes, options, userId) => {
    const old = item._sw25skOldName;
    delete item._sw25skOldName;
    if (!old || userId !== game.user.id || item.parent?.type !== "character") return;
    const updates = (item.parent.itemTypes?.check ?? [])
      .filter((c) => c.system.checkskill === old)
      .map((c) => ({ _id: c.id, "system.checkskill": item.name }));
    if (updates.length) await item.parent.updateEmbeddedDocuments("Item", updates);
  });
}
