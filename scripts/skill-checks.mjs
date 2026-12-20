/**
 * SW2.5 Skill Checks — adds the Sword World 2.5 skill checks to the Check tab of
 * sw25-ru character sheets, and lets starred ones show in the Battle tab's Check card.
 *
 * Each check stores, per actor:
 *   flags["sw25-skill-checks"].checks.<key> = {
 *     skill: "<itemId>" | "adv" | "none",   // class (skill item) or Adventurer level
 *     mod:   Number,                        // free modifier
 *     star:  Boolean                        // shown in the Battle tab
 *   }
 *
 * The total is class level + ability bonus (the same numbers the system shows in its
 * Class table), so it follows level-ups and effects automatically. Clicking a check
 * rolls 2d6 + total through the system's own `.rollable` handler, so the chat card,
 * criticals and fumbles look exactly like the system's other checks.
 */
import { ABILITIES, CHECKS, PACKAGES } from "./checks-data.mjs";
import { detectFromPackages } from "./packages.mjs";

const MODULE_ID = "sw25-skill-checks";
/** Bullet points of the sync button's tooltip, in order (lang keys SW25SC.Sync.Points.<key>). */
const SYNC_POINTS = ["best", "general"];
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
  if (document.querySelector(`link[data-sw25sc-styles]`)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.dataset.sw25scStyles = version;
  document.head.append(link);
}

Hooks.once("init", () => {
  loadStyles();
  game.settings.register(MODULE_ID, "showDuplicates", {
    name: "SW25SC.Settings.ShowDuplicates.Name",
    hint: "SW25SC.Settings.ShowDuplicates.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: true,
    onChange: rerenderSheets,
  });
  game.settings.register(MODULE_ID, "view", {
    scope: "client",
    config: false,
    type: String,
    default: "ability", // "ability" | "package" – the toggle in the card header
    onChange: rerenderSheets,
  });
  game.settings.register(MODULE_ID, "placement", {
    name: "SW25SC.Settings.Placement.Name",
    hint: "SW25SC.Settings.Placement.Hint",
    scope: "client",
    config: true,
    type: String,
    choices: {
      after: "SW25SC.Settings.Placement.After",
      inside: "SW25SC.Settings.Placement.Inside",
    },
    default: "after",
    onChange: rerenderSheets,
  });
});

/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const num = (v) => Number(v) || 0;
const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);
const sameName = (s) => String(s ?? "").trim().toLocaleLowerCase();

/** The Ranger class's name in the languages the system's worlds use (game terms only). */
const RANGER_NAMES = new Set(["ranger", "рейнджер", "レンジャー"]);

/** The character's Ranger class (highest level if there are several), or null. */
function findRanger(actor) {
  const skills = actor.itemTypes?.skill ?? actor.items.filter((i) => i.type === "skill");
  const norm = (s) => String(s ?? "").normalize("NFKC").trim().toLocaleLowerCase();
  return skills
    .filter((i) => RANGER_NAMES.has(norm(i.name)))
    .sort((a, b) => num(b.system.skilllevel) - num(a.system.skilllevel))[0] ?? null;
}

/** Sort described checks A–Z by their shown name (in the current language). */
const byName = (a, b) => a.name.localeCompare(b.name, game.i18n.lang) || a.check.ability.localeCompare(b.check.ability);

/** Checks to show: the duplicates of system checks only when the setting is on. */
function visibleChecks() {
  const dups = game.settings.get(MODULE_ID, "showDuplicates");
  return CHECKS.filter((c) => dups || !c.dup);
}

/** The saved state of one check, with defaults for checks never touched. */
function getState(actor, check) {
  const saved = actor.getFlag(MODULE_ID, `checks.${check.key}`) ?? {};
  const fallback = check.adv ? "adv" : "none"; // the check's default
  let skill = saved.skill ?? fallback;
  if (skill === "auto") skill = "none"; // saved by v0.2's auto mode, which was removed
  // A class that has since been removed from the character: back to the default
  // (Adventurer Level for the Adventurer checks, plain 2d6 for the rest).
  if (skill !== "none" && skill !== "adv" && actor.items.get(skill)?.type !== "skill") skill = fallback;
  return { skill, mod: num(saved.mod), star: !!saved.star };
}

/**
 * Class level + ability bonus for the chosen source, as the system computes it.
 * (getState has already turned a removed class into the check's default.)
 * @returns {{ base:number, source:string|null }}  source is null for plain 2d6
 */
function resolve(actor, check, state) {
  if (state.skill === "none") return { base: 0, source: null };
  if (state.skill === "adv") return { base: num(actor.system.abilities?.[check.ability]?.advbase), source: "adv" };
  const item = actor.items.get(state.skill);
  return { base: num(item.system.skillbase?.[check.ability]), source: item.id };
}

const formulaFor = (total) => (total ? `2d6${total > 0 ? "+" : ""}${total}` : "2d6");

/** Everything both tabs need to show and roll one check. */
/**
 * @param {Item|null} ranger  the character's Ranger class: for checks a Ranger only has in
 *                            natural environments, adds a roll with Ranger's level (`nature`)
 */
function describe(actor, check, ranger = null) {
  const state = getState(actor, check);
  const res = resolve(actor, check, state);
  const name = loc(`SW25SC.Check.${check.key}`);
  const rollLabel = game.i18n.format("SW25SC.RollLabel", { name });
  const total = res.base + state.mod;
  const formula = formulaFor(total);

  // Tooltip: a one-line description and where the rules are ("CR1 p102"); below a line, the extra info.
  const ref = check.ref ? `<p class="sw25sc-tip-ref">${esc(check.ref)}</p>` : "";
  const extra = [
    check.time ? `<i class="fa-solid fa-hourglass-half"></i> ${esc(loc(`SW25SC.Time.${check.time}`))}` : null,
    ...(check.notes ?? []).map((n) => `• ${esc(loc(`SW25SC.Note.${n}`))}`),
    check.dup ? `<em>${esc(loc(`SW25SC.Dup.${check.dup}`))}</em>` : null,
  ].filter(Boolean);
  const tipHtml = `<strong>${esc(rollLabel)}</strong>`
    + `<p>${esc(loc(`SW25SC.Desc.${check.key}`))}</p>${ref}`
    + (extra.length ? `<hr><p class="sw25sc-tip-extra">${extra.join("<br>")}</p>` : "");

  const rollAttrs = `data-roll="${formula}" data-label="${esc(rollLabel)}" data-checktype=""`;

  // The tree button: the same check rolled with Ranger's level, whatever the dropdown says.
  let nature = null;
  if (ranger && (check.notes ?? []).includes("natural")) {
    const nTotal = num(ranger.system.skillbase?.[check.ability]) + state.mod;
    const nFormula = formulaFor(nTotal);
    const rangerName = `${ranger.name} ${num(ranger.system.skilllevel)}`;
    const nLabel = game.i18n.format("SW25SC.Ranger.RollLabel", { name, ranger: ranger.name });
    const nTip = game.i18n.format("SW25SC.Ranger.Tip", { ranger: rangerName, formula: nFormula });
    nature = {
      total: nTotal,
      formula: nFormula,
      button: `<a class="sw25sc-ranger rollable" data-roll="${nFormula}" data-label="${esc(nLabel)}" data-checktype="" data-tooltip-text="${esc(nTip)}" data-tooltip="${esc(nTip)}"><i class="fa-solid fa-tree"></i></a>`,
    };
  }
  return { check, state, res, name, rollLabel, total, formula, tipHtml, rollAttrs, nature };
}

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
/*  Check tab: the Skill Checks card            */
/* -------------------------------------------- */

/**
 * One group: header + rows. With `title`, the header has two lines – the title, then
 * the ability and its bonus ("Technique" / "Dexterity +2"); without, just the ability.
 */
function groupMarkup(abilityLabel, abilityMod, rows, title = null) {
  const ability = `${esc(abilityLabel)} <em>${signed(abilityMod)}</em>`;
  const name = title
    ? `<span class="sw25sc-group-title"><span class="sw25sc-group-name">${esc(title)}</span><span class="sw25sc-group-sub">${ability}</span></span>`
    : `<span>${ability}</span>`;
  return `
      <div class="sw25sc-group">
        <h4 class="sw25sc-group-head${title ? " sw25sc-two-line" : ""}">
          <span></span>
          ${name}
          <small>${esc(loc("SW25SC.Col.Class"))}</small>
          <small>${esc(loc("SW25SC.Col.Base"))}</small>
          <small>${esc(loc("SW25SC.Col.Mod"))}</small>
        </h4>
        <ol class="sw25sc-list">${rows.join("")}</ol>
      </div>`;
}

function buildSection(actor, { editable }) {
  const skills = [...(actor.itemTypes?.skill ?? actor.items.filter((i) => i.type === "skill"))]
    .sort((a, b) => a.name.localeCompare(b.name));
  const advLevel = num(actor.system.attributes?.advlevel?.value);
  const checks = visibleChecks();
  const byKey = new Map(checks.map((c) => [c.key, c]));
  const ranger = findRanger(actor);
  const view = game.settings.get(MODULE_ID, "view") === "package" ? "package" : "ability";
  const abilityMod = (key) => num(actor.system.abilities?.[key]?.mod);

  const groups = [];
  if (view === "package") {
    for (const pkg of PACKAGES) {
      const rows = pkg.checks
        .filter((k) => byKey.has(k)) // duplicates of system checks are hidden when the setting is off
        .map((k) => describe(actor, byKey.get(k), ranger))
        .sort(byName)
        .map((d) => buildRow(d, skills, advLevel, editable));
      if (!rows.length) continue;
      const ability = loc(ABILITIES.find((a) => a.key === pkg.ability).label);
      groups.push(groupMarkup(ability, abilityMod(pkg.ability), rows, loc(`SW25SC.Package.${pkg.key}`)));
    }
  } else {
    for (const ab of ABILITIES) {
      const rows = checks
        .filter((c) => c.ability === ab.key)
        .map((c) => describe(actor, c, ranger))
        .sort(byName)
        .map((d) => buildRow(d, skills, advLevel, editable));
      if (!rows.length) continue;
      groups.push(groupMarkup(loc(ab.label), abilityMod(ab.key), rows));
    }
  }

  const viewButton = (v, icon) => `
          <a class="sw25sc-view${view === v ? " active" : ""}" data-view="${v}" data-tooltip="${esc(loc(`SW25SC.View.${v}Tip`))}">
            <i class="fa-solid ${icon}"></i> ${esc(loc(`SW25SC.View.${v}`))}
          </a>`;

  // By package view: set the classes from the Skill Packages in the class descriptions.
  // Tooltip: a title, then one bullet per SW25SC.Sync.Points.<key>.
  const syncTip = `<strong>${esc(loc("SW25SC.Sync.Title"))}</strong>`
    + SYNC_POINTS.map((k) => `<br>• ${esc(loc(`SW25SC.Sync.Points.${k}`))}`).join("");
  const sync = view === "package" && editable
    ? `<a class="sw25sc-sync" data-tooltip-html="${esc(syncTip)}" data-tooltip="${esc(syncTip)}" data-tooltip-class="sw25sc-tooltip"><i class="fa-solid fa-arrows-rotate"></i></a>`
    : "";

  return `
    <section class="n-card sw25sc-card sw25sc-view-${view}">
      <h3>${esc(loc("SW25SC.Title"))}</h3>
      <div class="sw25sc-tools">${sync}<div class="sw25sc-views">${viewButton("ability", "fa-table-list")}${viewButton("package", "fa-layer-group")}
      </div></div>
      <div class="sw25sc-groups">${groups.join("")}</div>
    </section>`;
}

function buildRow(d, skills, advLevel, editable) {
  const { check, state, res } = d;
  const opts = [
    `<option value="none"${state.skill === "none" ? " selected" : ""}>${esc(loc("SW25SC.NoClass"))}</option>`,
    `<option value="adv"${state.skill === "adv" ? " selected" : ""}>${esc(loc("SW25.Attributes.Advlevel"))} ${advLevel}</option>`,
    ...skills.map((s) =>
      `<option value="${esc(s.id)}"${state.skill === s.id ? " selected" : ""}>${esc(s.name)} ${num(s.system.skilllevel)}</option>`),
  ];

  const marks = (check.notes ?? []).length ? `<sup>*</sup>` : "";
  const dupMark = check.dup ? ` <i class="fa-solid fa-clone sw25sc-dup-mark"></i>` : "";

  // Same look as the system's star on its check rows; ours toggles the flag, not item.system.bookmark.
  const starTip = esc(loc(state.star ? "SW25SC.Unpin" : "SW25SC.Pin"));
  const starIcon = `<i class="${state.star ? "fa-solid" : "fa-regular"} fa-star"></i>`;
  const star = editable
    ? `<a class="sw25sc-star n-star${state.star ? " on" : ""}" data-tooltip="${starTip}">${starIcon}</a>`
    : `<span class="sw25sc-star n-star${state.star ? " on" : ""}">${state.star ? starIcon : ""}</span>`;

  const classes = ["sw25sc-row"];
  if (!res.source) classes.push("sw25sc-unassigned");
  if (check.dup) classes.push("sw25sc-dup");

  return `
    <li class="${classes.join(" ")}" data-sw25sc-key="${check.key}">
      ${star}
      <span class="sw25sc-namecell">
        <span class="sw25sc-name rollable" ${d.rollAttrs} data-tooltip-html="${esc(d.tipHtml)}" data-tooltip="${esc(d.tipHtml)}" data-tooltip-class="sw25sc-tooltip" data-tooltip-direction="UP">${esc(d.name)}${marks}${dupMark}</span>
        ${d.nature?.button ?? ""}
      </span>
      <select class="sw25sc-skill" ${editable ? "" : "disabled"}>${opts.join("")}</select>
      <span class="sw25sc-base rollable" ${d.rollAttrs} data-tooltip-text="${esc(d.formula)}" data-tooltip="${esc(d.formula)}">${d.total}</span>
      <input class="sw25sc-mod" type="number" step="1" value="${state.mod}" ${editable ? "" : "disabled"}/>
    </li>`;
}

/* -------------------------------------------- */
/*  Battle tab: starred checks in its Check card */
/* -------------------------------------------- */

/**
 * Adds the starred skill checks to the Battle tab's Check card, after the system's
 * starred check items. When a name appears twice in that card, both get a note in
 * parentheses: "(Check)" for the system's item, "(Skill Check)" for ours. Our two
 * Climb checks get their ability instead, e.g. "Climb (Agility)".
 */
function addBattleRows(app, actor, battleList, editable) {
  for (const el of battleList.querySelectorAll(".n-chk-name[data-sw25sc-orig]")) {
    el.textContent = el.dataset.sw25scOrig;
    el.dataset.tooltip = el.dataset.sw25scOrig;
  }
  const ranger = findRanger(actor);
  const starred = visibleChecks().map((c) => describe(actor, c, ranger)).filter((d) => d.state.star).sort(byName);
  if (!starred.length) return;

  const systemRows = [...battleList.querySelectorAll(":scope > li.n-chk-row:not(.sw25sc-chk-row)")];
  // The name as the system wrote it (before any "(Check)" note this module added).
  const originalName = (el) => (el.dataset.sw25scOrig ??= el.textContent.trim());
  const systemNames = new Set(systemRows.map((li) => {
    const el = li.querySelector(".n-chk-name");
    return el ? sameName(originalName(el)) : "";
  }));

  const ourCount = {};
  for (const d of starred) ourCount[sameName(d.name)] = (ourCount[sameName(d.name)] ?? 0) + 1;

  const clashing = new Set();
  const rows = starred.map((d) => {
    const key = sameName(d.name);
    const notes = [];
    if (ourCount[key] > 1) notes.push(loc(ABILITIES.find((a) => a.key === d.check.ability).label));
    if (systemNames.has(key)) { notes.push(loc("SW25SC.FromSkillCheck")); clashing.add(key); }
    const label = notes.length ? `${d.name} (${notes.join(", ")})` : d.name;

    const unpin = editable
      ? `<a class="sw25sc-unpin n-chk-x" data-tooltip="${esc(loc("SW25SC.Unpin"))}"><i class="fa-solid fa-xmark"></i></a>`
      : "";
    return `
      <li class="n-chk-row sw25sc-chk-row" data-sw25sc-key="${d.check.key}">
        <span class="sw25sc-chk-icon"><i class="fa-solid fa-dice"></i></span>
        <span class="n-chk-name" data-tooltip-html="${esc(d.tipHtml)}" data-tooltip="${esc(d.tipHtml)}" data-tooltip-class="sw25sc-tooltip">${esc(label)}</span>
        ${d.nature?.button ?? ""}
        <a class="rollable n-btn" ${d.rollAttrs}><b>${signed(d.total)}</b></a>
        ${unpin}
      </li>`;
  });

  // Mark the system's rows that share a name with one of ours.
  for (const li of systemRows) {
    const nameEl = li.querySelector(".n-chk-name");
    if (!nameEl || !clashing.has(sameName(originalName(nameEl)))) continue;
    const label = `${originalName(nameEl)} (${loc("SW25SC.FromCheck")})`;
    nameEl.textContent = label;
    nameEl.dataset.tooltip = label;
  }

  const nodes = fromHTML(rows.join(""));
  const hint = battleList.querySelector(":scope > .n-empty");
  for (const node of nodes) battleList.insertBefore(node, hint);

  for (const li of nodes) {
    li.querySelector(".sw25sc-unpin")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      saveCheck(app, li.dataset.sw25scKey, { star: false });
    });
  }
}

/* -------------------------------------------- */
/*  Saving and listeners                        */
/* -------------------------------------------- */

function rememberScroll(app) {
  const root = app.element?.[0] ?? app.element;
  if (!root?.querySelector) return;
  app._sw25scScroll = SCROLL_SELECTORS.map((sel) => [sel, root.querySelector(sel)?.scrollTop ?? 0]);
}

function restoreScroll(app) {
  const saved = app._sw25scScroll;
  if (!saved) return;
  delete app._sw25scScroll;
  const root = app.element?.[0] ?? app.element;
  // after the window is in the DOM again
  requestAnimationFrame(() => {
    for (const [sel, top] of saved) {
      const el = root?.querySelector?.(sel);
      if (el && top) el.scrollTop = top;
    }
  });
}

/**
 * The sync button: set each check's class to the best class whose description lists it
 * in its Skill Packages. Checks no class lists keep whatever they were set to.
 */
async function syncFromPackages(app) {
  const actor = app.actor;
  const { classes, picks } = detectFromPackages(actor);
  if (!classes.length) {
    ui.notifications.warn(loc("SW25SC.Sync.NoPackages"));
    return;
  }
  if (!picks.size) {
    ui.notifications.warn(loc("SW25SC.Sync.NoChecks"));
    return;
  }
  const update = {};
  for (const [key, { item }] of picks) update[`flags.${MODULE_ID}.checks.${key}.skill`] = item.id;
  rememberScroll(app);
  await actor.update(update);
  ui.notifications.info(game.i18n.format("SW25SC.Sync.Done", {
    count: picks.size,
    classes: classes.map((c) => `${c.name} ${num(c.system.skilllevel)}`).join(", "),
  }));
}

/** Save some fields of one check; the others stay as they are. */
async function saveCheck(app, key, patch) {
  rememberScroll(app);
  const update = {};
  for (const [field, value] of Object.entries(patch)) update[`flags.${MODULE_ID}.checks.${key}.${field}`] = value;
  await app.actor.update(update);
}

function activateListeners(app, section) {
  section.querySelector(".sw25sc-sync")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const btn = ev.currentTarget;
    if (btn.classList.contains("busy")) return;
    btn.classList.add("busy");
    try {
      await syncFromPackages(app);
    } catch (err) {
      console.error(`${MODULE_ID} | could not read the Skill Packages`, err);
    } finally {
      btn.classList.remove("busy");
    }
  });

  for (const btn of section.querySelectorAll(".sw25sc-view")) {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (btn.classList.contains("active")) return;
      rememberScroll(app);
      await game.settings.set(MODULE_ID, "view", btn.dataset.view); // re-renders the sheets
    });
  }

  for (const row of section.querySelectorAll(".sw25sc-row")) {
    const key = row.dataset.sw25scKey;
    const select = row.querySelector(".sw25sc-skill");
    const input = row.querySelector(".sw25sc-mod");

    row.querySelector("a.sw25sc-star")?.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      saveCheck(app, key, { star: !ev.currentTarget.classList.contains("on") });
    });

    // Keep these changes away from the sheet's own submit-on-change form handler.
    for (const el of [select, input]) {
      el.addEventListener("change", (ev) => ev.stopPropagation());
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); ev.currentTarget.blur(); }
      });
    }
    select.addEventListener("change", () => saveCheck(app, key, { skill: select.value }));
    input.addEventListener("change", () => saveCheck(app, key, { mod: num(input.value) }));
  }
}

/* -------------------------------------------- */
/*  Hook                                        */
/* -------------------------------------------- */

Hooks.on("renderActorSheet", (app, html) => {
  const actor = app.actor ?? app.document;
  if (actor?.type !== "character") return;
  const editable = app.isEditable;

  try {
    const checkTab = findIn(html, '.tab[data-tab="check"]');
    if (checkTab) {
      checkTab.querySelector(".sw25sc-card")?.remove();
      const [section] = fromHTML(buildSection(actor, { editable }));

      const checksCard = checkTab.querySelector(".n-checks-card");
      const placement = game.settings.get(MODULE_ID, "placement");
      if (checksCard && placement === "inside") {
        section.classList.remove("n-card");
        section.classList.add("sw25sc-inside");
        checksCard.append(section);
      } else if (checksCard) {
        checksCard.after(section);
      } else {
        checkTab.append(section); // classic sheet
      }
      activateListeners(app, section);
    }
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the skill checks to the Check tab`, err);
  }

  try {
    // The new sheet's Battle tab only; the classic sheet has no Check card there.
    const battleList = findIn(html, '.tab[data-tab="battle"] .n-skillchecks ol.n-chk');
    if (battleList) {
      battleList.querySelectorAll(".sw25sc-chk-row").forEach((li) => li.remove());
      addBattleRows(app, actor, battleList, editable);
    }
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the starred skill checks to the Battle tab`, err);
  }

  restoreScroll(app);
});
