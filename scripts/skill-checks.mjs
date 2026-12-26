/**
 * SW25+ Additions — additions to sw25-ru character sheets. This file: one Check section.
 * (The standard languages for the Description tab are in languages.mjs, the Combat Feats
 * slots for the Features tab in feats.mjs, the @Check links in checklinks.mjs and the GM's
 * check prompt in prompt.mjs. The card's Work Skills tab and its item type: workskills.mjs.)
 *
 * The card replaces the system's Check list. Every row is a real check item on the
 * character (see items.mjs), shown with the system's own row structure, so the system's
 * handlers do the work: the star (Battle tab), the Mod field, edit / delete, and the roll
 * with its chat card, contests, criticals and fumbles. The value shown is the item's own
 * Base, so every effect and gear bonus the system applies to that check is in it.
 *
 * The module adds: rows grouped by ability (or by check package) and sorted A–Z, a
 * Class dropdown, tooltips, the Ranger tree button, the Skill Packages sync button and,
 * in edit mode, "Add missing skill checks".
 *
 * CSS classes start with sw25sk- / sw25sa-. Not sw25sc-: since v2.4.1-ru.12.7 the system has its
 * own copy of an early version of this section. The copy steps aside while this module is on,
 * but its stylesheet (sw25sc-…) is still loaded and would restyle these rows.
 */
import { ABILITIES, CHECKS, PACKAGES } from "./checks-data.mjs";
import { columnsMarkup } from "./layout.mjs";
import { detectFromPackages } from "./packages.mjs";
import { registerLanguageHooks } from "./languages.mjs"; // the Description tab's languages
import "./feats.mjs"; // the Features tab's Combat Feats slots
import { registerCheckLinks } from "./checklinks.mjs"; // @Check links in chat and journals
import { checkPrompt, registerPromptButton } from "./prompt.mjs"; // the GM's check prompt
import { activateWorkSkills, registerWorkSkills, workSkillsMarkup } from "./workskills.mjs"; // the Work Skills tab
import {
  MODULE_ID, PLAIN, addMissingChecks, checkByKey, classesOf, keyOf, loadStarter, mapItems,
  fillPackages, findRanger, fixEmptyClasses, followBattleClasses, levelOf, migrateLegacy, norm, rangerBase,
  registerClassHooks, registerStraightRollHooks, sameClass,
} from "./items.mjs";

const SCROLL_SELECTORS = [".n-body", ".sheet-body", ".tab.check", ".tab.battle", ".window-content"];

/* -------------------------------------------- */
/*  Settings                                    */
/* -------------------------------------------- */

/** Re-render every open character sheet (after a setting that changes what they show). */
function rerenderSheets() {
  for (const app of Object.values(ui.windows ?? {})) {
    if ((app.actor ?? app.document)?.type === "character") app.render(false);
  }
}

/**
 * Load the stylesheet with the module version in its address, so a browser that cached
 * an older version's CSS fetches the new one after an update (instead of laying out
 * new markup with old styles). Loaded here rather than through module.json "styles".
 */
function loadStyles() {
  const version = game.modules.get(MODULE_ID)?.version ?? "dev";
  const path = `modules/${MODULE_ID}/styles/skill-checks.css`;
  const href = `${foundry.utils.getRoute?.(path) ?? `/${path}`}?v=${encodeURIComponent(version)}`;
  if (document.querySelector(`link[data-sw25sk-styles]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.sw25skStyles = version;
  document.head.append(link);
}

Hooks.once("init", () => {
  loadStyles();
  game.settings.register(MODULE_ID, "view", {
    scope: "client",
    config: false,
    type: String,
    default: "ability", // "ability" | "package" – the toggle in the card header
    onChange: rerenderSheets,
  });
  game.settings.register(MODULE_ID, "tab", {
    scope: "client",
    config: false,
    type: String,
    default: "skill", // "skill" | "work" – Skill Checks / Work Skills in the card title
    onChange: rerenderSheets,
  });
  game.settings.register(MODULE_ID, "workView", {
    scope: "client",
    config: false,
    type: String,
    default: "skills", // "skills" | "checks" – the toggle in the Work Skills tab
    onChange: rerenderSheets,
  });
  game.settings.register(MODULE_ID, "hideTN", {
    name: "SW25SC.Settings.HideTN.Name",
    hint: "SW25SC.Settings.HideTN.Hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    onChange: () => ui.chat?.render?.(),
  });
  registerClassHooks();
  registerStraightRollHooks();
  registerLanguageHooks();
  registerCheckLinks();
  registerPromptButton();
  registerWorkSkills();
  // for macros: game.modules.get("sw25-skill-checks").api.checkPrompt()
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = { checkPrompt };
});

// The system's starter data has the check names in every language; read it once, then redraw.
Hooks.once("ready", async () => {
  await loadStarter();
  rerenderSheets();
});

/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const num = (v) => Number(v) || 0;


/** Find the first element matching `selector` in a jQuery/HTMLElement render result. */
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

function fromHTML(markup) {
  const tpl = document.createElement("template");
  tpl.innerHTML = markup.trim();
  return [...tpl.content.children];
}

/* -------------------------------------------- */
/*  One row                                     */
/* -------------------------------------------- */

/** The system's contest attributes for a check (data-resist and friends), from its own helper. */
function resistAttrs(item) {
  const helper = globalThis.Handlebars?.helpers?.resistAttributes;
  if (!helper) return "";
  try { return String(helper(item.type, item.system.resistinfo) ?? ""); } catch { return ""; }
}

/** The roll attributes the system puts on its own check rows, so its roll handler treats ours the same. */
function rollAttrs(item, { formula, label } = {}) {
  const s = item.system;
  const name = label ?? item.name;
  if (s.checkmethod === "power") {
    return `class="powerrollable" data-roll="${esc(s.formula)}" data-label="${esc(name)}" data-pt="${esc(s.powertable)}" data-apply="${esc(s.applypower)}" data-powertype="${esc(s.powerTypesButton)}"`;
  }
  const roll = formula ?? `${s.formula || "2d6"}+${num(s.checkbase)}`;
  return `class="rollable" data-roll="${esc(roll)}" data-label="${esc(name)}" data-pt="${esc(s.powertable)}" data-apply="${esc(s.applycheck)}" data-checktype="${esc(s.checkTypesButton)}" ${resistAttrs(item)}`;
}
/** Add classes to the `class="…"` the roll attributes start with. */
const withClass = (attrs, cls) => attrs.replace(/^class="([^"]*)"/, `class="$1 ${cls}"`);


/** Tooltip of a row: one line, where the rules are, then time and notes below a line. */
function tooltipFor(item, check) {
  if (!check) return `<strong>${esc(item.name)}</strong><p>${esc(loc("SW25SC.CustomCheck"))}</p>`;
  const ref = check.ref ? `<p class="sw25sk-tip-ref">${esc(check.ref)}</p>` : "";
  const extra = [
    check.time ? `<i class="fa-solid fa-hourglass-half"></i> ${esc(loc(`SW25SC.Time.${check.time}`))}` : null,
    ...(check.notes ?? []).map((n) => `• ${esc(loc(`SW25SC.Note.${n}`))}`),
  ].filter(Boolean);
  return `<strong>${esc(item.name)}</strong>`
    + `<p>${esc(loc(`SW25SC.Desc.${check.key}`))}</p>${ref}`
    + (extra.length ? `<hr><p class="sw25sk-tip-extra">${extra.join("<br>")}</p>` : "");
}

/**
 * The tree button: the same check rolled with Ranger's level, whatever the dropdown says.
 * Only for checks a Ranger can do in natural environments only. Everything else in the
 * item's Base (Mod, effects, gear) is kept; only the class part is swapped for Ranger's.
 */
function natureButton(actor, item, check, ranger) {
  if (!ranger || !(check?.notes ?? []).includes("natural") || item.system.checkmethod === "power") return "";
  const s = item.system;
  const total = rangerBase(actor, item, ranger);
  const formula = `${s.formula || "2d6"}+${total}`;
  const label = game.i18n.format("SW25SC.Ranger.RollLabel", { name: item.name, ranger: ranger.name });
  const tip = game.i18n.format("SW25SC.Ranger.Tip", { ranger: `${ranger.name} ${num(ranger.system.skilllevel)}`, formula });
  return `<a ${withClass(rollAttrs(item, { formula, label }), "sw25sk-ranger")} data-tooltip-text="${esc(tip)}" data-tooltip="${esc(tip)}"><i class="fa-solid fa-tree"></i></a>`;
}

/** The Class dropdown: straight roll, Adventurer Level, each class — and whatever else the item has. */
function classOptions(actor, item) {
  const current = item.system.checkskill ?? "";
  const advLevel = num(actor.system.attributes?.advlevel?.value);
  const opts = [
    [PLAIN, loc("SW25SC.NoClass")],
    ["adv", `${loc("SW25.Attributes.Advlevel")} ${advLevel}`],
    ...classesOf(actor)
      .slice().sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang))
      .map((s) => [s.name, `${s.name} ${num(s.system.skilllevel)}`]),
  ];
  // a class text set elsewhere (the item sheet, a dragged-in compendium item): keep it selectable.
  // "Sage" the character doesn't have rolls straight; a list like "Scout or Ranger" takes the highest.
  if (current && !opts.some(([v]) => v === current)) {
    const level = levelOf(actor, current);
    const label = level > 0
      ? game.i18n.format("SW25SC.ClassOther", { name: current, level })
      : game.i18n.format("SW25SC.ClassNotOwned", { name: current });
    opts.push([current, label]);
  }
  return opts
    .map(([v, label]) => `<option value="${esc(v)}"${v === current ? " selected" : ""}>${esc(label)}</option>`)
    .join("");
}

function buildRow(actor, item, check, { editable, isEdit, ranger }) {
  const s = item.system;
  const plain = s.directroll || s.checkskill === PLAIN;
  const tip = tooltipFor(item, check);
  const attrs = rollAttrs(item);
  const marks = (check?.notes ?? []).length ? `<sup>*</sup>` : "";

  // The system's own star: the item's bookmark, shown in the Battle tab's Check card.
  const on = !!s.bookmark;
  const starIcon = `<i class="${on ? "fa-solid" : "fa-regular"} fa-star"></i>`;
  const star = editable
    ? `<a class="changebookmark sw25sk-star n-star${on ? " on" : ""}" data-tooltip="${esc(loc(on ? "SW25SC.Unpin" : "SW25SC.Pin"))}">${starIcon}</a>`
    : `<span class="sw25sk-star n-star${on ? " on" : ""}">${on ? starIcon : ""}</span>`;

  const controls = `
        <a class="item-control item-edit" data-tooltip="${esc(loc(editable ? "SW25SC.Edit" : "SW25SC.ViewItem"))}"><i class="fa-solid ${editable ? "fa-pen-to-square" : "fa-eye"}"></i></a>
        ${editable && isEdit ? `<a class="item-control item-delete" data-tooltip="${esc(loc("SW25SC.Delete"))}"><i class="fa-solid fa-trash"></i></a>` : ""}`;

  const classes = ["item", "sw25sk-row"];
  if (plain) classes.push("sw25sk-unassigned");
  if (!check) classes.push("sw25sk-custom");

  return `
    <li class="${classes.join(" ")}" data-item-id="${item.id}"${check ? ` data-sw25sk-key="${check.key}"` : ""}>
      ${star}
      <span class="sw25sk-namecell">
        <span ${withClass(attrs, "sw25sk-name")} data-tooltip-html="${esc(tip)}" data-tooltip="${esc(tip)}" data-tooltip-class="sw25sk-tooltip" data-tooltip-direction="UP">${esc(item.name)}${marks}</span>
        ${natureButton(actor, item, check, ranger)}
      </span>
      <select class="sw25sk-skill" ${editable ? "" : "disabled"}>${classOptions(actor, item)}</select>
      <span ${withClass(attrs, "sw25sk-base")} data-tooltip-text="${esc(`${s.formula || "2d6"}+${num(s.checkbase)}`)}">${num(s.checkbase)}</span>
      <input class="cm-change sw25sk-mod" type="text" name="checkmodInput" value="${s.checkmod ?? ""}" data-dtype="Number" ${editable ? "" : "disabled"}/>
      <span class="sw25sk-controls">${controls}</span>
    </li>`;
}

/* -------------------------------------------- */
/*  The card                                    */
/* -------------------------------------------- */

/**
 * One group: header + rows. With `title`, the header has two lines – the title, then
 * the ability and its bonus ("Technique" / "Dexterity +2"); without, just the ability.
 */
function groupMarkup(abilityLabel, abilityMod, rows, title = null) {
  const ability = abilityLabel === null ? "" : `${esc(abilityLabel)}${abilityMod === null ? "" : ` <em>${abilityMod >= 0 ? "+" : ""}${abilityMod}</em>`}`;
  const name = title
    ? `<span class="sw25sk-group-title"><span class="sw25sk-group-name">${esc(title)}</span><span class="sw25sk-group-sub">${ability}</span></span>`
    : `<span>${ability}</span>`;
  return `
      <div class="sw25sk-group">
        <h4 class="sw25sk-group-head${title ? " sw25sk-two-line" : ""}">
          <span></span>
          ${name}
          <small>${esc(loc("SW25SC.Col.Class"))}</small>
          <small>${esc(loc("SW25SC.Col.Base"))}</small>
          <small>${esc(loc("SW25SC.Col.Mod"))}</small>
          <span></span>
        </h4>
        <ol class="sw25sk-list">${rows.join("")}</ol>
      </div>`;
}

/** The card title: Skill Checks and Work Skills, side by side; the active one is shown below. */
function titleTabs(active) {
  const tab = (key, label) => `<a class="sw25sk-tab${active === key ? " active" : ""}" data-tab-key="${key}">${esc(loc(label))}</a>`;
  return `<h3 class="sw25sk-tabs">${tab("skill", "SW25SC.Title")}${tab("work", "SW25SC.Work.Title")}</h3>`;
}

function buildSection(actor, { editable }) {
  if (game.settings.get(MODULE_ID, "tab") === "work") {
    return `<section class="n-card sw25sk-card sw25sk-view-work">${titleTabs("work")}${workSkillsMarkup(actor, { editable })}</section>`;
  }
  const isEdit = !!actor.system.isEdit;
  const view = game.settings.get(MODULE_ID, "view") === "package" ? "package" : "ability";
  const ranger = findRanger(actor);
  const opts = { editable, isEdit, ranger };
  const abilityMod = (key) => num(actor.system.abilities?.[key]?.mod);
  const byName = (a, b) => a.item.name.localeCompare(b.item.name, game.i18n.lang);

  // Every check item: the 43 known checks and the custom ones.
  const { byKey, customs } = mapItems(actor);
  const known = [...byKey].map(([key, item]) => ({ item, check: checkByKey(key) }));
  const all = [...known, ...customs.map((item) => ({ item, check: null }))];

  const groups = [];
  if (view === "package") {
    // grouped by the item's own Check Package field; checks without one are left out
    for (const pkg of PACKAGES) {
      const rows = all.filter((r) => r.item.system.checkpackage === pkg.system).sort(byName)
        .map((r) => buildRow(actor, r.item, r.check, opts));
      if (!rows.length) continue;
      const ability = loc(ABILITIES.find((a) => a.key === pkg.ability).label);
      groups.push(groupMarkup(ability, abilityMod(pkg.ability), rows, loc(`SW25SC.Package.${pkg.key}`)));
    }
  } else {
    // grouped by the item's own ability, so a custom check lands where its setting says
    for (const ab of ABILITIES) {
      const rows = all.filter((r) => r.item.system.checkabi === ab.key).sort(byName)
        .map((r) => buildRow(actor, r.item, r.check, opts));
      if (rows.length) groups.push(groupMarkup(loc(ab.label), abilityMod(ab.key), rows));
    }
    const abilityKeys = ABILITIES.map((a) => a.key);
    const rows = all.filter((r) => !abilityKeys.includes(r.item.system.checkabi)).sort(byName)
      .map((r) => buildRow(actor, r.item, r.check, opts));
    if (rows.length) groups.push(groupMarkup(loc("SW25SC.NoAbility"), null, rows));
  }

  const viewButton = (v, icon) => `
          <a class="sw25sk-view${view === v ? " active" : ""}" data-view="${v}">
            <i class="fa-solid ${icon}"></i> ${esc(loc(`SW25SC.View.${v}`))}
          </a>`;

  // Both views: set the classes from the Skill Packages in the class descriptions.
  const sync = editable
    ? `<a class="sw25sk-sync" data-tooltip="${esc(loc("SW25SC.Sync.Title"))}" aria-label="${esc(loc("SW25SC.Sync.Title"))}"><i class="fa-solid fa-arrows-rotate"></i></a>`
    : "";

  // + New (the system's own create handler) and, in edit mode, Add missing skill checks
  const actions = editable ? `
      <div class="sw25sk-actions">
        ${isEdit ? `<a class="sw25sk-add-missing" data-tooltip="${esc(loc("SW25SC.AddMissing.Tip"))}"><i class="fa-solid fa-list-check"></i> ${esc(loc("SW25SC.AddMissing.Label"))}</a>` : ""}
        <a class="item-control item-create sw25sk-new" data-type="check"><i class="fa-solid fa-plus"></i> ${esc(loc("SW25SC.New"))}</a>
      </div>` : "";

  const empty = groups.length ? "" : `<p class="sw25sk-empty">${esc(loc(editable ? "SW25SC.Empty" : "SW25SC.EmptyView"))}</p>`;

  return `
    <section class="n-card sw25sk-card sw25sk-view-${view}">
      ${titleTabs("skill")}
      <div class="sw25sk-tools">${sync}<div class="sw25sk-views">${viewButton("ability", "fa-table-list")}${viewButton("package", "fa-layer-group")}
      </div></div>
      ${columnsMarkup(groups)}
      ${empty}
      ${actions}
    </section>`;
}

/* -------------------------------------------- */
/*  Battle tab                                  */
/* -------------------------------------------- */

/** The system shows starred check items itself; add the tree button to the natural-only ones. */
function addBattleTrees(actor, battleList) {
  const ranger = findRanger(actor);
  if (!ranger) return;
  for (const li of battleList.querySelectorAll(":scope > li.n-chk-row[data-item-id]")) {
    if (li.querySelector(".sw25sk-ranger")) continue;
    const item = actor.items.get(li.dataset.itemId);
    if (item?.type !== "check") continue;
    const markup = natureButton(actor, item, checkByKey(keyOf(item)), ranger);
    if (!markup) continue;
    const [btn] = fromHTML(markup);
    li.insertBefore(btn, li.querySelector(".n-btn"));
  }
}

/* -------------------------------------------- */
/*  Actions                                     */
/* -------------------------------------------- */

function rememberScroll(app) {
  const root = app.element?.[0] ?? app.element;
  if (!root?.querySelector) return;
  app._sw25skScroll = SCROLL_SELECTORS.map((sel) => [sel, root.querySelector(sel)?.scrollTop ?? 0]);
}

function restoreScroll(app) {
  const saved = app._sw25skScroll;
  if (!saved) return;
  delete app._sw25skScroll;
  const root = app.element?.[0] ?? app.element;
  // after the window is in the DOM again
  requestAnimationFrame(() => {
    for (const [sel, top] of saved) {
      const el = root?.querySelector?.(sel);
      if (el && top) el.scrollTop = top;
    }
  });
}

/** The class with the highest Base for a check's ability, among those that fit; undefined if none does. */
function bestClass(actor, check, fits) {
  const base = (cls) => num(cls.system.skillbase?.[check.ability]);
  return classesOf(actor).filter(fits).sort((a, b) => base(b) - base(a) || num(b.system.skilllevel) - num(a.system.skilllevel))[0];
}

/**
 * The sync button. Some checks are set by rule, the rest from the Skill Packages:
 * - Adventurer checks (Swim, Jump, Climb (Adventurer), Strength, Detect, Death, Fortitude,
 *   Willpower): Adventurer Level, whatever the class descriptions say;
 * - Accuracy / Evasion: the Battle tab's Attack Class / Evasion Class (none = straight roll);
 * - Spellcasting: the best wizard-type class (by the class type set on the class item), or a
 *   straight roll without one;
 * - Evocation: Alchemist only, or a straight roll without it;
 * - every other check: the best class whose description lists it in its Skill Packages.
 *   Checks no class lists keep whatever they were set to.
 */
async function syncFromPackages(app) {
  const actor = app.actor;
  const { classes, picks } = detectFromPackages(actor);
  const { byKey } = mapItems(actor);

  const plan = new Map(); // check key → class text
  for (const check of CHECKS) {
    if (check.adv) plan.set(check.key, "adv");
    else if (check.follows) {
      const raw = actor.system?.[check.follows];
      plan.set(check.key, raw && raw !== "-" ? raw : PLAIN);
    } else if (check.syncType) {
      plan.set(check.key, bestClass(actor, check, (c) => c.system.skilltype === check.syncType)?.name ?? PLAIN);
    } else if (check.syncClass) {
      plan.set(check.key, bestClass(actor, check, (c) => sameClass(check.syncClass, c.name))?.name ?? PLAIN);
    }
  }
  const byRule = new Set(plan.keys());
  for (const [key, { item: cls }] of picks) if (!plan.has(key)) plan.set(key, cls.name);

  const updates = [];
  let set = 0;
  let fromPackages = 0;
  for (const [key, value] of plan) {
    const item = byKey.get(key);
    if (!item) continue; // not on this character yet
    set++;
    if (!byRule.has(key)) fromPackages++;
    const update = { _id: item.id };
    if (item.system.checkskill !== value) update["system.checkskill"] = value;
    if (checkByKey(key).follows) update[`flags.${MODULE_ID}.followed`] = value; // in step with the Battle tab again
    if (Object.keys(update).length > 1) updates.push(update);
  }
  rememberScroll(app);
  if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);

  const missing = [...plan.keys()].filter((k) => !byKey.has(k)).length;
  const note = classes.length
    ? (fromPackages ? "" : ` ${loc("SW25SC.Sync.NoChecks")}`)
    : ` ${loc("SW25SC.Sync.NoPackages")}`;
  ui.notifications.info(game.i18n.format(fromPackages ? "SW25SC.Sync.Done" : "SW25SC.Sync.DoneRules", {
    count: set,
    packages: fromPackages,
    classes: classes.map((c) => `${c.name} ${num(c.system.skilllevel)}`).join(", "),
  }) + note + (missing ? ` ${game.i18n.format("SW25SC.Sync.Missing", { missing })}` : ""));
}

function activateListeners(app, section) {
  const actor = app.actor;
  const busy = (fn) => async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const btn = ev.currentTarget;
    if (btn.classList.contains("busy")) return;
    btn.classList.add("busy");
    try { await fn(ev); }
    catch (err) { console.error(`${MODULE_ID} |`, err); }
    finally { btn.classList.remove("busy"); }
  };

  for (const btn of section.querySelectorAll(".sw25sk-tab")) {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (btn.classList.contains("active")) return;
      rememberScroll(app);
      await game.settings.set(MODULE_ID, "tab", btn.dataset.tabKey); // re-renders the sheets
    });
  }
  activateWorkSkills(actor, section, { onChange: () => rememberScroll(app) });

  for (const btn of section.querySelectorAll(".sw25sk-view[data-view]")) {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (btn.classList.contains("active")) return;
      rememberScroll(app);
      await game.settings.set(MODULE_ID, "view", btn.dataset.view); // re-renders the sheets
    });
  }

  section.querySelector(".sw25sk-sync")?.addEventListener("click", busy(() => syncFromPackages(app)));

  section.querySelector(".sw25sk-add-missing")?.addEventListener("click", busy(async () => {
    rememberScroll(app);
    const added = await addMissingChecks(actor);
    ui.notifications.info(added
      ? game.i18n.format("SW25SC.AddMissing.Done", { count: added })
      : loc("SW25SC.AddMissing.None"));
  }));

  for (const row of section.querySelectorAll(".sw25sk-row:not(.sw25sa-work-row)")) {
    const item = actor.items.get(row.dataset.itemId);
    const select = row.querySelector(".sw25sk-skill");
    select.addEventListener("change", (ev) => {
      ev.stopPropagation(); // not a sheet field
      rememberScroll(app);
      item?.update({ "system.checkskill": select.value });
    });
    // Mod: the system's own cm-change handler saves it; Enter just finishes the edit
    row.querySelector(".sw25sk-mod")?.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); ev.currentTarget.blur(); }
    });
    row.querySelector(".cm-change")?.addEventListener("change", () => rememberScroll(app));
    row.querySelector(".changebookmark")?.addEventListener("click", () => rememberScroll(app));
  }
}

/* -------------------------------------------- */
/*  Hook                                        */
/* -------------------------------------------- */

Hooks.on("renderActorSheet", (app, html) => {
  const actor = app.actor ?? app.document;
  if (actor?.type !== "character") return;
  const editable = app.isEditable;

  if (editable) {
    migrateLegacy(actor).catch((err) => console.error(`${MODULE_ID} | migration`, err));
    fixEmptyClasses(actor).catch((err) => console.error(`${MODULE_ID} | empty classes`, err));
    fillPackages(actor).catch((err) => console.error(`${MODULE_ID} | check packages`, err));
    followBattleClasses(actor).catch((err) => console.error(`${MODULE_ID} | Battle tab classes`, err));
  }

  try {
    const checkTab = findIn(html, '.tab[data-tab="check"]');
    if (checkTab) {
      checkTab.querySelector(".sw25sk-card")?.remove();
      const [section] = fromHTML(buildSection(actor, { editable }));
      const checksCard = checkTab.querySelector(".n-checks-card");
      if (checksCard) {
        checksCard.after(section);
        checksCard.classList.add("sw25sk-replaced"); // one Check section: the module's card takes over
      } else {
        checkTab.append(section); // classic sheet: the system's list stays as it is
      }
      activateListeners(app, section);
    }
  } catch (err) {
    console.error(`${MODULE_ID} | could not build the Skill Checks card`, err);
  }

  try {
    const battleList = findIn(html, '.tab[data-tab="battle"] .n-skillchecks ol.n-chk');
    if (battleList) addBattleTrees(actor, battleList);
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the tree buttons to the Battle tab`, err);
  }

  restoreScroll(app);
});
