/**
 * SW2.5 Skill Checks — adds the full list of Sword World 2.5 skill checks to the
 * Check tab of sw25-ru character sheets.
 *
 * Each check stores, per actor, which class (skill item) or the Adventurer level it
 * uses, plus a free modifier:
 *   flags["sw25-skill-checks"].checks.<key> = { skill: "<itemId>" | "adv" | "none", mod: Number }
 *
 * The total is class level + ability bonus (the same numbers the system shows in its
 * Class table), so it follows level-ups and effects automatically. Clicking a check
 * rolls 2d6 + total through the system's own `.rollable` handler, so the chat card,
 * criticals and fumbles look exactly like the system's other checks.
 */
import { ABILITIES, CHECKS } from "./checks-data.mjs";

const MODULE_ID = "sw25-skill-checks";
const SCROLL_SELECTORS = [".n-body", ".sheet-body", ".tab.check", ".window-content"];

/* -------------------------------------------- */
/*  Settings                                    */
/* -------------------------------------------- */

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "assignedOnly", {
    name: "SW25SC.Settings.AssignedOnly.Name",
    hint: "SW25SC.Settings.AssignedOnly.Hint",
    scope: "client",
    config: true,
    type: Boolean,
    default: false,
  });
  game.settings.register(MODULE_ID, "collapsed", {
    scope: "client",
    config: false,
    type: Boolean,
    default: false,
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
  });
});

/* -------------------------------------------- */
/*  Helpers                                     */
/* -------------------------------------------- */

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const num = (v) => Number(v) || 0;
const signed = (n) => (n >= 0 ? `+${n}` : `${n}`);

/** The saved state of one check, with defaults for checks never touched. */
function getState(actor, check) {
  const saved = actor.getFlag(MODULE_ID, `checks.${check.key}`) ?? {};
  let skill = saved.skill ?? (check.adv ? "adv" : "none");
  if (skill === "auto") skill = "none"; // saved by v0.2's auto mode, which was removed
  return { skill, mod: num(saved.mod) };
}

/**
 * Class level + ability bonus for the chosen source, as the system computes it.
 * @returns {{ base:number, source:string|null, missing:boolean }}  source is null for plain 2d6
 */
function resolve(actor, check, state) {
  if (state.skill === "none") return { base: 0, source: null, missing: false };
  if (state.skill === "adv")
    return { base: num(actor.system.abilities?.[check.ability]?.advbase), source: "adv", missing: false };
  const item = actor.items.get(state.skill);
  if (!item || item.type !== "skill") return { base: 0, source: null, missing: true }; // class removed
  return { base: num(item.system.skillbase?.[check.ability]), source: item.id, missing: false };
}

const formulaFor = (total) => (total ? `2d6${total > 0 ? "+" : ""}${total}` : "2d6");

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

/* -------------------------------------------- */
/*  Markup                                      */
/* -------------------------------------------- */

function buildSection(actor, { editable }) {
  const assignedOnly = game.settings.get(MODULE_ID, "assignedOnly");
  const collapsed = game.settings.get(MODULE_ID, "collapsed");
  const skills = [...(actor.itemTypes?.skill ?? actor.items.filter((i) => i.type === "skill"))]
    .sort((a, b) => a.name.localeCompare(b.name));
  const advLevel = num(actor.system.attributes?.advlevel?.value);

  const groups = [];
  for (const ab of ABILITIES) {
    const abilityMod = num(actor.system.abilities?.[ab.key]?.mod);
    const rows = [];
    for (const check of CHECKS.filter((c) => c.ability === ab.key)) {
      const state = getState(actor, check);
      const res = resolve(actor, check, state);
      if (assignedOnly && !res.source) continue;
      rows.push(buildRow(actor, check, state, res, skills, advLevel, editable));
    }
    if (!rows.length) continue;
    groups.push(`
      <div class="sw25sc-group">
        <h4 class="sw25sc-group-head">
          <span>${esc(loc(ab.label))} <em>${signed(abilityMod)}</em></span>
          <small>${esc(loc("SW25SC.Col.Class"))}</small>
          <small>${esc(loc("SW25SC.Col.Base"))}</small>
          <small>${esc(loc("SW25SC.Col.Mod"))}</small>
        </h4>
        <ol class="sw25sc-list">${rows.join("")}</ol>
      </div>`);
  }

  const body = groups.length
    ? `<div class="sw25sc-groups">${groups.join("")}</div>`
    : `<p class="sw25sc-empty">${esc(loc("SW25SC.NoneAssigned"))}</p>`;

  return `
    <section class="n-card sw25sc-card${collapsed ? " sw25sc-collapsed" : ""}">
      <h3>${esc(loc("SW25SC.Title"))}</h3>
      <div class="sw25sc-toolbar">
        <a class="sw25sc-toggle-assigned${assignedOnly ? " active" : ""}" data-tooltip="${esc(loc("SW25SC.AssignedOnlyTip"))}">
          <i class="fa-solid fa-filter"></i> ${esc(loc(assignedOnly ? "SW25SC.ShowAll" : "SW25SC.AssignedOnly"))}
        </a>
        <a class="sw25sc-toggle-collapse" data-tooltip="${esc(loc(collapsed ? "SW25SC.Expand" : "SW25SC.Collapse"))}">
          <i class="fa-solid ${collapsed ? "fa-chevron-down" : "fa-chevron-up"}"></i>
        </a>
      </div>
      ${body}
    </section>`;
}

function buildRow(actor, check, state, res, skills, advLevel, editable) {
  const name = loc(`SW25SC.Check.${check.key}`);
  const rollLabel = game.i18n.format("SW25SC.RollLabel", { name });
  const total = res.base + state.mod;
  const formula = formulaFor(total);

  // Tooltip: what it does, who normally has it, rule notes.
  const tipHtml = [
    `<strong>${esc(rollLabel)}</strong>`,
    esc(loc(`SW25SC.Desc.${check.key}`)),
    `<em>${esc(loc("SW25SC.UsualClass"))}:</em> ${esc(check.classes)}`,
    ...(check.notes ?? []).map((n) => `• ${esc(loc(`SW25SC.Note.${n}`))}`),
  ].join("<br>");

  const opts = [
    `<option value="none"${state.skill === "none" ? " selected" : ""}>${esc(loc("SW25SC.NoClass"))}</option>`,
    `<option value="adv"${state.skill === "adv" ? " selected" : ""}>${esc(loc("SW25.Attributes.Advlevel"))} ${advLevel}</option>`,
    ...skills.map((s) =>
      `<option value="${esc(s.id)}"${state.skill === s.id ? " selected" : ""}>${esc(s.name)} ${num(s.system.skilllevel)}</option>`),
  ];
  if (res.missing) opts.unshift(`<option value="${esc(state.skill)}" selected>${esc(loc("SW25SC.MissingClass"))}</option>`);

  const marks = (check.notes ?? []).length ? `<sup>*</sup>` : "";
  const rollAttrs = `data-roll="${formula}" data-label="${esc(rollLabel)}" data-checktype=""`;

  const classes = ["sw25sc-row"];
  if (!res.source) classes.push("sw25sc-unassigned");
  if (res.missing) classes.push("sw25sc-missing");

  return `
    <li class="${classes.join(" ")}" data-sw25sc-key="${check.key}">
      <span class="sw25sc-name rollable" ${rollAttrs} data-tooltip-html="${esc(tipHtml)}" data-tooltip="${esc(tipHtml)}" data-tooltip-direction="UP">${esc(name)}${marks}</span>
      <select class="sw25sc-skill" ${editable ? "" : "disabled"}>${opts.join("")}</select>
      <span class="sw25sc-base rollable" ${rollAttrs} data-tooltip-text="${esc(formula)}" data-tooltip="${esc(formula)}">${total}</span>
      <input class="sw25sc-mod" type="number" step="1" value="${state.mod}" ${editable ? "" : "disabled"}/>
    </li>`;
}

/* -------------------------------------------- */
/*  Sheet integration                           */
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

async function saveCheck(app, key, data) {
  rememberScroll(app);
  await app.actor.update({ [`flags.${MODULE_ID}.checks.${key}`]: data });
}

function activateListeners(app, section) {
  section.querySelector(".sw25sc-toggle-assigned")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    rememberScroll(app);
    await game.settings.set(MODULE_ID, "assignedOnly", !game.settings.get(MODULE_ID, "assignedOnly"));
    app.render(false);
  });

  section.querySelector(".sw25sc-toggle-collapse")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const collapsed = !game.settings.get(MODULE_ID, "collapsed");
    await game.settings.set(MODULE_ID, "collapsed", collapsed);
    section.classList.toggle("sw25sc-collapsed", collapsed);
    const icon = ev.currentTarget.querySelector("i");
    icon?.classList.toggle("fa-chevron-down", collapsed);
    icon?.classList.toggle("fa-chevron-up", !collapsed);
  });

  for (const row of section.querySelectorAll(".sw25sc-row")) {
    const key = row.dataset.sw25scKey;
    const select = row.querySelector(".sw25sc-skill");
    const input = row.querySelector(".sw25sc-mod");

    // Keep these changes away from the sheet's own submit-on-change form handler.
    for (const el of [select, input]) {
      el.addEventListener("change", (ev) => ev.stopPropagation());
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") { ev.preventDefault(); ev.currentTarget.blur(); }
      });
    }

    select.addEventListener("change", () => {
      saveCheck(app, key, { skill: select.value, mod: num(input.value) });
    });
    input.addEventListener("change", () => {
      saveCheck(app, key, { skill: select.value, mod: num(input.value) });
    });
  }
}

Hooks.on("renderActorSheet", (app, html) => {
  try {
    const actor = app.actor ?? app.document;
    if (actor?.type !== "character") return;

    const checkTab = findIn(html, '.tab[data-tab="check"]');
    if (!checkTab) return;
    checkTab.querySelector(".sw25sc-card")?.remove();

    const tpl = document.createElement("template");
    tpl.innerHTML = buildSection(actor, { editable: app.isEditable }).trim();
    const section = tpl.content.firstElementChild;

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
    restoreScroll(app);
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the skill checks to the sheet`, err);
  }
});
