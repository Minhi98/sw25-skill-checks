/**
 * Check links: @Check[…] in chat messages and journals becomes a button. Whoever clicks it
 * rolls that check for their own character: the tokens they control, or else their assigned
 * character. (Like PF2e's @Check links; the GM's dialog that writes them is in prompt.mjs.)
 *
 *   @Check[listen|tn:12]                   one of the 43 checks, by key or by name in any language
 *   @Check[adv:int|tn:14]                  Adventurer Level + an ability (dex agi str vit int mnd)
 *   @Check[name:Alchemy Lore|tn:12]        a custom check, by its item name
 *   @Check[work:Blacksmith|tn:12]          a work skill, by its name
 *   @Check[work:Excavator::Excavation::int]  one of a work skill's own checks, with that ability
 *                                          (without ::int: the best of the check's abilities)
 *   @Check[search|tn:10/13/16|mod:-2|natural|secret]{Search the clearing}
 *     tn:      target number; several (10/13/16) count the successes
 *     mod:     a modifier for everyone who rolls it
 *     natural: natural environment, so Ranger may be used for the checks that allow it
 *     secret:  rolled blind (only the GM sees the result)
 *     {…}:     the button's text (otherwise the check's name in the reader's language, and the TN)
 *
 * Hidden target numbers (the module setting "Hide target numbers from players", on by default):
 * players' buttons and everyone's rolls leave the TN out; the GM's buttons show it. Players
 * still see Success / Failure. (The number is in the link's text, so it's hidden from view, not
 * from someone reading the message's data.)
 *
 * The roll is the check item's own: 2d6 (or the item's formula) + its Base, which has the
 * class, ability, Mod, effects and gear in it, then the link's modifier. 6-6 is an automatic
 * success and 1-1 an automatic failure. A character without the check rolls it straight (2d6).
 */
import { ABILITIES, CHECKS } from "./checks-data.mjs";
import { MODULE_ID, checkByKey, checkKeyFrom, findRanger, mapItems, norm, rangerBase } from "./items.mjs";
import { bestAbility, findWorkCheck, findWorkSkill, workCheckLabel, workParts } from "./workskills.mjs";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const fmt = (k, d) => game.i18n.format(k, d);
const num = (v) => Number(v) || 0;
const ABILITY_KEYS = ABILITIES.map((a) => a.key);
/** Is the module set to keep target numbers from players? */
export function hideTN() {
  try { return !!game.settings.get(MODULE_ID, "hideTN"); } catch { return false; }
}

/** @Check[…]{…}; @SWCheck[…] (v0.12.0–v0.12.2) still works. */
const PATTERN = /@(?:SW)?Check\[([^\]\n]+)\](?:\{([^}\n]+)\})?/gi;

/* -------------------------------------------- */
/*  The link's text                             */
/* -------------------------------------------- */

/** Parse what is inside @Check[…]. Returns null when there's no check in it. */
export function parseSpec(text) {
  const [head, ...opts] = String(text ?? "").split("|").map((p) => p.trim());
  if (!head) return null;
  const spec = { tn: [], mod: 0, natural: false, secret: false };
  const lower = head.toLowerCase();
  if (lower.startsWith("adv:")) {
    const abi = lower.slice(4).trim();
    if (!ABILITY_KEYS.includes(abi)) return null;
    spec.adv = abi;
  } else if (lower.startsWith("name:")) {
    spec.name = head.slice(5).trim();
    if (!spec.name) return null;
  } else if (lower.startsWith("work:")) {
    const [skill, check, ability] = head.slice(5).split("::").map((p) => p.trim());
    spec.work = skill;
    if (check) spec.workCheck = check;
    if (check && ABILITY_KEYS.includes(ability?.toLowerCase())) spec.workAbility = ability.toLowerCase();
    if (!spec.work) return null;
  } else {
    const key = checkKeyFrom(head);
    if (key) spec.key = key;
    else spec.name = head; // not one of the 43: a custom check's name
  }
  for (const opt of opts) {
    const [k, ...rest] = opt.split(":");
    const v = rest.join(":").trim();
    switch (k.trim().toLowerCase()) {
      case "tn": case "dc": spec.tn = parseTN(v); break;
      case "mod": spec.mod = Math.trunc(num(v)); break;
      case "natural": spec.natural = true; break;
      case "secret": case "blind": spec.secret = true; break;
    }
  }
  return spec;
}

/** "12", "10/13/16", "10, 13" → [10, 13, 16]. */
export const parseTN = (text) =>
  String(text ?? "").split(/[\/,;\s]+/).map((v) => parseInt(v, 10)).filter((v) => Number.isFinite(v) && v > 0);

/** The text inside @Check[…] for a spec (the dialog writes links with it). */
export function specText(spec) {
  const plain = (name) => String(name).replace(/[\[\]{}|]/g, "");
  const head = spec.adv ? `adv:${spec.adv}` : spec.key ? spec.key : spec.work ? `work:${plain(spec.work)}${spec.workCheck ? `::${plain(spec.workCheck)}${spec.workAbility ? `::${spec.workAbility}` : ""}` : ""}` : `name:${plain(spec.name)}`;
  const parts = [head];
  if (spec.tn?.length) parts.push(`tn:${spec.tn.join("/")}`);
  if (spec.mod) parts.push(`mod:${spec.mod > 0 ? "+" : ""}${spec.mod}`);
  if (spec.natural && isNaturalCheck(spec)) parts.push("natural");
  if (spec.secret) parts.push("secret");
  return parts.join("|");
}

/** Can Ranger be used for this check in a natural environment? */
export const isNaturalCheck = (spec) => !!spec.key && (checkByKey(spec.key)?.notes ?? []).includes("natural");

const abilityAbbr = (abi) => loc(`SW25.Ability.${abi.charAt(0).toUpperCase()}${abi.slice(1)}.abbr`);

/** The check's name for this reader. */
export function checkLabel(spec) {
  if (spec.adv) return fmt("SW25SC.Link.Adv", { ability: abilityAbbr(spec.adv) });
  if (spec.key) {
    const name = loc(`SW25SC.Check.${spec.key}`);
    // two checks with one name (Climb: Agility and Strength) get their ability
    const twin = CHECKS.some((c) => c.key !== spec.key && loc(`SW25SC.Check.${c.key}`) === name);
    const ability = checkByKey(spec.key)?.ability;
    return twin && ability ? `${name} (${abilityAbbr(ability)})` : name;
  }
  if (spec.workCheck) return `${spec.workCheck} (${spec.work}${spec.workAbility ? `, ${abilityAbbr(spec.workAbility)}` : ""})`;
  return spec.work ?? spec.name;
}

const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

/**
 * "TN 12", "TN 10/13/16", with the modifier: what the button and the roll show.
 * forAll: text everyone sees (the roll's chat message), so a hidden TN is left out.
 */
function tnText(spec, { forAll = false } = {}) {
  const bits = [];
  const tn = hideTN() && (forAll || !game.user.isGM) ? [] : spec.tn;
  if (tn.length) bits.push(fmt("SW25SC.Link.TN", { tn: tn.join("/") }));
  if (spec.mod) bits.push(signed(spec.mod));
  return bits.join(" ");
}

function linkElement(raw, spec, label) {
  const a = document.createElement("a");
  a.className = "sw25sa-check-link";
  a.dataset.swCheck = raw;
  a.setAttribute("role", "button");
  const icons = [
    spec.natural && isNaturalCheck(spec) ? '<i class="fa-solid fa-tree" inert></i>' : "",
    spec.secret ? '<i class="fa-solid fa-eye-slash" inert></i>' : "",
    game.user.isGM && hideTN() && spec.tn.length ? '<i class="fa-solid fa-lock sw25sa-check-hidden" inert></i>' : "",
  ].join("");
  const text = label ? esc(label) : `${esc(checkLabel(spec))}${tnText(spec) ? ` <span class="sw25sa-check-tn">${esc(tnText(spec))}</span>` : ""}`;
  a.innerHTML = `<i class="fa-solid fa-dice-d6" inert></i>${text}${icons}`;
  const tip = [
    loc("SW25SC.Link.Tip"),
    spec.natural && isNaturalCheck(spec) ? loc("SW25SC.Link.NaturalTip") : "",
    spec.secret ? loc("SW25SC.Link.SecretTip") : "",
    game.user.isGM && hideTN() && spec.tn.length ? loc("SW25SC.Link.HiddenTip") : "",
  ].filter(Boolean).join("<br>");
  a.dataset.tooltip = tip;
  return a;
}

/* -------------------------------------------- */
/*  Rolling                                     */
/* -------------------------------------------- */

/** Who rolls when this user clicks: their controlled tokens, else their assigned character. */
function rollers() {
  const tokens = (canvas?.tokens?.controlled ?? []).filter((t) => t.actor?.isOwner);
  if (tokens.length) return tokens.map((t) => ({ actor: t.actor, token: t.document }));
  const own = game.user.character;
  return own ? [{ actor: own, token: null }] : [];
}

function findItem(actor, spec) {
  if (spec.key) return mapItems(actor).byKey.get(spec.key) ?? null;
  if (spec.name) {
    const checks = actor.itemTypes?.check ?? actor.items.filter((i) => i.type === "check");
    return checks.find((i) => norm(i.name) === norm(spec.name)) ?? null;
  }
  return null;
}

/** What one character rolls for the link: { formula, label } (null if it can't be rolled here). */
function rollPlan(actor, spec) {
  if (spec.adv) {
    const a = actor.system.abilities?.[spec.adv];
    const base = a?.advbase ?? num(actor.system.attributes?.advlevel?.value) + num(a?.mod);
    return { dice: "2d6", base: num(base), label: checkLabel(spec) };
  }
  if (spec.work) {
    const work = findWorkSkill(actor, spec.work);
    if (work && !spec.workCheck) return { dice: "2d6", base: workParts(actor, work).total, label: work.name };
    const check = work && findWorkCheck(work, spec.workCheck);
    if (check) {
      const ability = spec.workAbility ?? bestAbility(actor, work, check);
      return { dice: "2d6", base: workParts(actor, work, check, ability).total, label: workCheckLabel(work, check, ability) };
    }
  }
  const item = findItem(actor, spec);
  if (!item) return { dice: "2d6", base: 0, label: fmt("SW25SC.Link.Straight", { name: checkLabel(spec) }) };
  if (item.system.checkmethod === "power") {
    ui.notifications.warn(fmt("SW25SC.Link.Power", { name: item.name }));
    return null;
  }
  let base = num(item.system.checkbase);
  let label = item.name;
  const ranger = spec.natural && isNaturalCheck(spec) ? findRanger(actor) : null;
  if (ranger) {
    const withRanger = rangerBase(actor, item, ranger);
    if (withRanger > base) {
      base = withRanger;
      label = fmt("SW25SC.Ranger.RollLabel", { name: item.name, ranger: ranger.name });
    }
  }
  return { dice: item.system.formula || "2d6", base, label };
}

/** Success / failure text for a roll against the link's target numbers (spec.tn). */
function outcome(roll, spec) {
  const d = roll.dice?.[0];
  const pair = d && d.faces === 6 && d.results.length === 2 ? d.results.map((r) => r.result) : null;
  const crit = !!pair && pair.every((r) => r === 6);
  const fumble = !!pair && pair.every((r) => r === 1);
  const auto = crit ? loc("SW25SC.Link.AutoSuccess") : fumble ? loc("SW25SC.Link.AutoFailure") : "";
  if (!spec.tn.length) return auto ? `<div class="sw25sa-outcome ${crit ? "success" : "failure"}">${esc(auto)}</div>` : "";
  const passes = spec.tn.map((tn) => crit || (!fumble && roll.total >= tn));
  const wins = passes.filter(Boolean).length;
  const cls = wins ? "success" : "failure";
  let text;
  if (spec.tn.length === 1) text = loc(wins ? "SW25SC.Link.Success" : "SW25SC.Link.Failure");
  else {
    text = fmt("SW25SC.Link.Successes", { n: wins, of: spec.tn.length });
    // which ones it beat would give the numbers away
    if (!hideTN()) text += ` (${spec.tn.map((tn, i) => `${tn} ${passes[i] ? "✓" : "✗"}`).join(" · ")})`;
  }
  return `<div class="sw25sa-outcome ${cls}">${esc(text)}${auto ? ` <span class="sw25sa-outcome-auto">— ${esc(auto)}</span>` : ""}</div>`;
}

export async function rollLink(raw) {
  const spec = parseSpec(raw);
  if (!spec) return;
  const who = rollers();
  if (!who.length) return ui.notifications.warn(loc("SW25SC.Link.NoActor"));
  for (const { actor, token } of who) {
    const plan = rollPlan(actor, spec);
    if (!plan) continue;
    const terms = [plan.dice, plan.base, spec.mod].filter((t, i) => i === 0 || t);
    const formula = terms.map((t, i) => (i === 0 ? t : t > 0 ? `+ ${t}` : `- ${-t}`)).join(" ");
    const roll = await new Roll(formula, actor.getRollData()).evaluate();
    const shown = tnText(spec, { forAll: true });
    const flavor = `${esc(plan.label)} (${esc(loc("SW25.Check"))})${shown ? ` · ${esc(shown)}` : ""}`;
    const data = {
      speaker: ChatMessage.getSpeaker({ actor, token }),
      flavor,
      content: `${await roll.render()}${outcome(roll, spec)}`,
      rolls: [roll],
      sound: CONFIG.sounds?.dice,
      flags: { [MODULE_ID]: { checkLink: raw } },
    };
    ChatMessage.applyRollMode(data, spec.secret ? "blindroll" : game.settings.get("core", "rollMode"));
    await ChatMessage.create(data);
  }
}

/* -------------------------------------------- */
/*  Hooks                                       */
/* -------------------------------------------- */

const busy = new WeakSet(); // one roll per click, even on a double click

export function registerCheckLinks() {
  (CONFIG.TextEditor ??= {}).enrichers ??= [];
  CONFIG.TextEditor.enrichers.push({
    id: "sw25sa-check",
    pattern: PATTERN,
    enricher: async (match) => {
      const spec = parseSpec(match[1]);
      return spec ? linkElement(match[1], spec, match[2]) : null;
    },
  });

  document.addEventListener("click", async (event) => {
    const link = event.target?.closest?.(".sw25sa-check-link");
    if (!link) return;
    event.preventDefault();
    event.stopPropagation();
    if (busy.has(link)) return;
    busy.add(link);
    try { await rollLink(link.dataset.swCheck); }
    catch (err) { console.error(`${MODULE_ID} | check link`, err); }
    finally { setTimeout(() => busy.delete(link), 800); }
  });

  // a chat message whose text wasn't enriched still gets its buttons
  Hooks.on("renderChatMessageHTML", async (message, element) => {
    const content = element?.querySelector?.(".message-content");
    if (!content || !/@(?:SW)?Check\[/i.test(content.innerHTML)) return;
    const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    content.innerHTML = await TE.enrichHTML(content.innerHTML, { relativeTo: message });
  });
}
