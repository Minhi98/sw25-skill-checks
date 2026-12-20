/**
 * Reads the "Skill Packages" part of a class (skill item) description and works out
 * which skill checks that class gives. It understands both layouts used in the books:
 *
 *   Skill Packages:
 *     • Technique: Conceal, Disable Device*, Set Trap*, First Aid
 *     • Movement: Tumble, Hide, Acrobatics, Climb, Follow
 *   * Natural environments only
 *
 *   Rider Knowledge Check Package
 *   Standard Value: Rider level + Intelligence modifier
 *   Weakness check (see p. 85)
 *   Cartography check (see CR I, p. 107)
 *
 *   Skill Packages:
 *     • Initiative check                       (a point with no package name: Tactician)
 *     • Tumble, Riding / Tumble and Riding      (several checks with no package name)
 *
 * A trailing "*" marks a check the class only gets in natural environments.
 * A package whose heading says it needs something first ("※Rider must learn stunt
 * [Search Command]") is skipped, since the sheet can't tell whether that's been learned.
 * Names are matched loosely: case, spaces, punctuation, a trailing "s" and the word
 * "check" are ignored, so "Spot Trap*" matches Spot Traps.
 */
import { CHECKS } from "./checks-data.mjs";

/** Other spellings → check key. */
const ALIASES = {
  climb: "climbAgi", // the packages' Climb is the Agility one (Scout / Ranger)
  climbing: "climbAgi",
  concealment: "conceal",
  danger: "dangerSense",
  disablingdevice: "disableDevice",
  spottrap: "spotTraps",
};

export const normalize = (s) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bchecks?\b/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .replace(/s$/, "");

let lookup = null;
/** normalized name → check key: aliases, then the names in the language file. */
function getLookup() {
  if (lookup) return lookup;
  lookup = new Map();
  const add = (name, key) => {
    const n = normalize(name);
    if (n && !lookup.has(n)) lookup.set(n, key);
  };
  for (const [alias, key] of Object.entries(ALIASES)) add(alias, key);
  for (const c of CHECKS) {
    add(game.i18n.localize(`SW25SC.Check.${c.key}`), c.key);
    add(c.key.replace(/([A-Z])/g, " $1"), c.key); // "spotTraps" → "spot Traps"
  }
  return lookup;
}

/** HTML → plain text with one line per paragraph / list item. */
function htmlToText(html) {
  const marked = String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div|h[1-6]|ul|ol|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n");
  const div = document.createElement("div");
  div.innerHTML = marked;
  return div.textContent ?? "";
}

const CONDITIONAL = /※|must learn|requires?\b|only (?:if|after|when)/i;

/**
 * Parse one description.
 * @returns {null | Map<string, {natural: boolean}>}  null when there is no Skill Packages text
 */
export function parsePackages(html) {
  const text = htmlToText(html);
  const start = text.search(/skill\s+packages?|check\s+packages?/i);
  if (start < 0) return null;

  // Stop at the footnote or the next section of the description, whichever comes first.
  const rest = text.slice(start);
  const end = rest.search(/\n\s*(?:\*|source\s*:|notes?\s*:|special resources?\s*:|class features?\s*:|other requirements?\s*:|(?:weapon|armou?r|shield) restrictions)/i);
  const body = end >= 0 ? rest.slice(0, end) : rest;

  const map = getLookup();
  const checks = new Map();
  let skipping = false; // inside a package that needs a stunt or similar first

  for (let line of body.split("\n")) {
    line = line.replace(/\([^)]*\)/g, " ").replace(/^[\s•·\-–—]+/, "").trim();
    if (!line) continue;

    // "Package: A, B" – or a point with only checks on it ("Initiative check", "Tumble, Riding")
    let list = line;
    const labelled = line.match(/^([^:,]{1,60}):\s*(.*)$/);
    if (labelled) {
      const [, label, after] = labelled;
      if (/standard value/i.test(label)) continue;
      skipping = CONDITIONAL.test(label);
      list = after;
    } else if (/package/i.test(line) && !line.includes(",")) {
      skipping = CONDITIONAL.test(line); // a heading line such as "Rider Knowledge Check Package"
      continue;
    }
    if (skipping || !list) continue;

    for (let token of list.split(/\s*[,;、，]\s*|\s+(?:and|or|и|или)\s+|\s*または\s*/i)) {
      token = token.trim().replace(/\.$/, "");
      if (!token) continue;
      const natural = /[*＊]/.test(token);
      const key = map.get(normalize(token.replace(/[*＊]/g, "")));
      if (!key) continue; // prose, or a check this module doesn't list
      const prev = checks.get(key);
      if (!prev || (prev.natural && !natural)) checks.set(key, { natural }); // unrestricted wins
    }
  }
  return checks;
}

/**
 * For each check some class on the actor lists in its Skill Packages, the best class
 * for it: the highest Base (class level + ability bonus). A class that only gets the
 * check in natural environments (Ranger*) is used only when no other class has it.
 *
 * @returns {{ classes: Item[], picks: Map<string, {item: Item, base: number, natural: boolean}> }}
 *   classes – the classes that have Skill Packages text
 */
export function detectFromPackages(actor) {
  const skills = actor.itemTypes?.skill ?? actor.items.filter((i) => i.type === "skill");
  const byKey = new Map(CHECKS.map((c) => [c.key, c]));
  const classes = [];
  const picks = new Map();

  for (const item of skills) {
    const found = parsePackages(item.system?.description);
    if (!found) continue;
    classes.push(item);
    for (const [key, { natural }] of found) {
      const check = byKey.get(key);
      const base = Number(item.system.skillbase?.[check.ability]) || 0;
      const prev = picks.get(key);
      const better =
        !prev ||
        (prev.natural && !natural) ||
        (prev.natural === natural && base > prev.base);
      if (better) picks.set(key, { item, base, natural });
    }
  }
  return { classes, picks };
}
