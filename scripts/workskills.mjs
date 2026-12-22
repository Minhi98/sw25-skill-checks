/**
 * Work skills: professional skills a player defines ("Blacksmith", "Waiter"), rolled as
 * 2d6 + the skill's level + its ability.
 *
 * They are the module's own item type, "sw25-skill-checks.workskill" (declared in module.json
 * under documentTypes, so Foundry reads it when the server loads the module). An item has a
 * level, an ability, a Mod, a description and Active Effects, and has nothing to do with the
 * system's classes: it never counts towards Adventurer Level or experience.
 *
 * A work skill can have its own checks (Excavator: Excavation), kept inside the item in
 * system.checks. Each is 2d6 + the work skill's level + the check's own ability and Mod; one
 * that can be made with several abilities is a row for each on the sheet. Being
 * part of the item, they travel with it and never appear among the character's skill checks.
 *
 * This file: the data model, the item window, and the Work Skills list of the Check tab's card.
 */
import { ABILITIES } from "./checks-data.mjs";
import { MODULE_ID, norm } from "./items.mjs";
import { columnsMarkup } from "./layout.mjs";

export const WORK_TYPE = `${MODULE_ID}.workskill`;

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const fmt = (k, d) => game.i18n.format(k, d);
const num = (v) => Number(v) || 0;
const int = (v) => Math.trunc(num(v));
const signed = (n) => (n >= 0 ? `+${n}` : `−${-n}`);

export const workSkillsOf = (actor) => actor.items.filter((i) => i.type === WORK_TYPE);
export const findWorkSkill = (actor, name) => workSkillsOf(actor).find((i) => norm(i.name) === norm(name)) ?? null;

/* -------------------------------------------- */
/*  The number                                  */
/* -------------------------------------------- */

/** The abilities a check is made with: the ticked ones, or the work skill's default if none is. */
export function checkAbilities(item, check) {
  const ticked = ABILITIES.map((a) => a.key).filter((k) => (check.abilities ?? []).includes(k));
  return ticked.length ? ticked : [item.system.ability];
}

export const checksOf = (item) => item.system.checks ?? [];
export const findWorkCheck = (item, name) => checksOf(item).find((c) => norm(c.name) === norm(name)) ?? null;

/** A name as one step of an attribute key: Foundry splits keys at full stops, so they are left out. */
const keyPart = (name) => String(name ?? "").replaceAll(".", "").trim();
/** The attribute key of a bonus to a work skill (and all its checks), or to one check of it. */
export const bonusKey = (item, check = null) => `system.effect.workskill.${keyPart(item.name)}.${check ? keyPart(check.name) : "all"}`;

/**
 * What a work skill, or one of its checks, adds to 2d6, in parts. Worked out when shown or rolled, not stored on the
 * item: the character's abilities and effects are only final once the whole actor is prepared.
 * A check has the work skill's level, but its own ability and Mod.
 * Effects: the system's blanket bonuses (all checks / skill checks / action checks), and
 *   system.effect.workskill.<work skill>.all       the work skill and all its checks
 *   system.effect.workskill.<work skill>.<check>   that check of that work skill
 * They have their own branch, not the system's checkbonus.<name>, so a work skill or its check
 * can share a name with a normal skill check without sharing its bonuses.
 */
export function workParts(actor, item, check = null, checkAbility = null) {
  const { level } = item.system;
  const ability = check ? checkAbility ?? checkAbilities(item, check)[0] : item.system.ability;
  const mod = (check ?? item.system).mod;
  const fx = actor.system.effect ?? {};
  const own = fx.workskill?.[keyPart(item.name)] ?? {};
  const checkKey = check ? keyPart(check.name) : "all";
  const parts = {
    level: num(level),
    ability: num(actor.system.abilities?.[ability]?.mod),
    mod: num(mod),
    effects: num(fx.allck) + num(fx.allsk) + num(fx.allsc) + num(fx.allac) + num(own.all) + (checkKey === "all" ? 0 : num(own[checkKey])),
  };
  return { ...parts, key: ability, total: parts.level + parts.ability + parts.mod + parts.effects };
}

/** The @Check links for a work skill and its checks, as { text, note } (see checklinks.mjs). */
export function checkNotations(item) {
  const plain = (name) => String(name).replace(/[\[\]{}|]/g, "").trim();
  const skill = `work:${plain(item.name)}`;
  const out = [{ text: `@Check[${skill}]`, note: loc("SW25SC.Work.NoteSkill") }];
  for (const c of checksOf(item)) {
    const head = `${skill}::${plain(c.name)}`;
    const abilities = checkAbilities(item, c);
    const label = (k) => loc(abilityLabel(k));
    if (!c.abilities?.length) {
      out.push({ text: `@Check[${head}]`, note: `${c.name}, ${label(abilities[0])}` });
      continue;
    }
    for (const k of abilities) out.push({ text: `@Check[${head}::${k}]`, note: `${c.name}, ${label(k)}` });
    if (abilities.length > 1) out.push({ text: `@Check[${head}]`, note: fmt("SW25SC.Work.NoteBest", { name: c.name }) });
  }
  out[0].example = `@Check[${skill}|tn:12|mod:-2]`;
  return out;
}

/** Name shown on a check's roll: "Excavation (Excavator, Strength)". */
export const workCheckLabel = (item, check, ability) => `${check.name} (${item.name}, ${loc(abilityLabel(ability))})`;

/** Of the abilities a check can be made with, the one with the highest total (for a link that names none). */
export const bestAbility = (actor, item, check) => checkAbilities(item, check)
  .reduce((a, b) => (workParts(actor, item, check, b).total > workParts(actor, item, check, a).total ? b : a));

/* -------------------------------------------- */
/*  A work skill's checks                       */
/* -------------------------------------------- */

const plainChecks = (item) => checksOf(item).map((c) => ({ id: c.id, name: c.name, abilities: [...(c.abilities ?? [])], mod: num(c.mod) }));

/** The whole list is saved each time: Foundry can't update one entry of an array. */
const updateCheck = (item, id, changes) =>
  item.update({ "system.checks": plainChecks(item).map((c) => (c.id === id ? { ...c, ...changes } : c)) });
const removeCheck = (item, id) => item.update({ "system.checks": plainChecks(item).filter((c) => c.id !== id) });
const addCheck = (item) => item.update({
  "system.checks": [...plainChecks(item), { id: foundry.utils.randomID(), name: loc("SW25SC.Work.NewCheck"), abilities: [], mod: 0 }],
});

/** Open a work skill's window on its Checks tab. */
function openChecks(item) {
  const sheet = item.sheet;
  if (sheet.rendered) {
    sheet.activateTab?.("checks");
    sheet.bringToTop?.();
    return;
  }
  if (sheet._tabs?.[0]) sheet._tabs[0].active = "checks";
  sheet.render(true);
}

/* -------------------------------------------- */
/*  The item type and its window                */
/* -------------------------------------------- */

const abilityLabel = (key) => ABILITIES.find((a) => a.key === key)?.label ?? "";

/** Active Effects under the same three headings as the system's item windows. */
function effectSections(item) {
  const sections = [
    { type: "temporary", label: "SW25.Effect.Temporary", effects: [] },
    { type: "passive", label: "SW25.Effect.Passive", effects: [] },
    { type: "inactive", label: "SW25.Effect.Inactive", effects: [] },
  ];
  for (const e of item.effects) {
    const from = fromLevelOf(e);
    const waiting = !e.disabled && belowLevel(e);
    sections[e.disabled ? 2 : e.isTemporary ? 0 : 1].effects.push({
      id: e.id, name: e.name, img: e.img, disabled: e.disabled, duration: e.duration,
      from: from || "",
      waiting,
      status: waiting ? fmt("SW25SC.Work.Waiting", { level: from }) : "",
    });
  }
  return sections;
}

/** The work skill level an effect starts at (flags.sw25-skill-checks.fromLevel), 0 = always. */
export const fromLevelOf = (effect) => Math.max(0, int(effect.flags?.[MODULE_ID]?.fromLevel));

/** Is this a work skill's effect whose level isn't reached yet? */
const belowLevel = (effect) => {
  const item = effect.parent;
  return item?.type === WORK_TYPE && num(item.system?.level) < fromLevelOf(effect);
};

/**
 * Such an effect counts as suppressed: Foundry's own state for "switched on, but not applying
 * now" (the system uses it for race effects that start at an Adventurer Level). It is worked
 * out from the level each time, so nothing is switched on or off in the saved data.
 */
function registerFromLevel() {
  const proto = CONFIG.ActiveEffect?.documentClass?.prototype;
  if (!proto) return;
  let owner = proto;
  while (owner && !Object.getOwnPropertyDescriptor(owner, "isSuppressed")) owner = Object.getPrototypeOf(owner);
  const original = owner && Object.getOwnPropertyDescriptor(owner, "isSuppressed").get;
  Object.defineProperty(proto, "isSuppressed", {
    configurable: true,
    get() { return belowLevel(this) || !!original?.call(this); },
  });
}

async function manageEffect(item, control) {
  const effect = item.effects.get(control.closest("[data-effect-id]")?.dataset.effectId);
  switch (control.dataset.action) {
    case "create": {
      const type = control.closest("[data-effect-type]")?.dataset.effectType;
      return item.createEmbeddedDocuments("ActiveEffect", [{
        name: item.name,
        img: "icons/svg/aura.svg",
        origin: item.uuid,
        transfer: true, // on the character, not only on the item
        disabled: type === "inactive",
        ...(type === "temporary" ? { duration: { value: 1, units: "rounds" } } : {}),
      }]);
    }
    case "edit": return effect?.sheet.render(true);
    case "toggle": return effect?.update({ disabled: !effect.disabled });
    case "delete": return effect?.delete();
  }
}

/** Defined at init: Foundry's base classes are looked up then, not when this file loads. */
function defineClasses() {
  const f = foundry.data.fields;

  class WorkSkillData extends foundry.abstract.TypeDataModel {
    static defineSchema() {
      return {
        level: new f.NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 1 }),
        ability: new f.StringField({ required: true, blank: false, initial: "dex", choices: ABILITIES.map((a) => a.key) }),
        mod: new f.NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        checks: new f.ArrayField(new f.SchemaField({
          id: new f.StringField({ required: true, blank: false, initial: () => foundry.utils.randomID() }),
          name: new f.StringField({ required: true, blank: true, initial: "" }),
          abilities: new f.ArrayField(new f.StringField({ choices: ABILITIES.map((a) => a.key) })), // empty = the default ability
          mod: new f.NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        })),
        description: new f.HTMLField({ required: true, blank: true, initial: "" }),
      };
    }
  }

  class WorkSkillSheet extends foundry.appv1.sheets.ItemSheet {
    static get defaultOptions() {
      return foundry.utils.mergeObject(super.defaultOptions, {
        classes: ["sw25", "sheet", "item", "sw25sa-work-sheet"],
        template: `modules/${MODULE_ID}/templates/work-skill.hbs`,
        width: 620,
        height: 480,
        tabs: [{ navSelector: ".sheet-tabs", contentSelector: ".sheet-body", initial: "description" }],
      });
    }

    getData() {
      const context = super.getData();
      const actor = this.item.actor;
      context.item = this.item;
      context.system = this.item.system;
      context.abilities = Object.fromEntries(ABILITIES.map((a) => [a.key, a.label]));
      context.onCharacter = !!actor?.system?.abilities;
      context.total = context.onCharacter ? workParts(actor, this.item).total : 0;
      context.effects = effectSections(this.item);
      context.notations = checkNotations(this.item);
      context.abilityHeads = ABILITIES.map((a) => ({ label: a.label, abbr: `${a.label.replace(/\.long$/, "")}.abbr` }));
      context.checks = checksOf(this.item).map((c) => ({
        id: c.id, name: c.name, mod: c.mod, key: bonusKey(this.item, c),
        abilities: ABILITIES.map((a) => ({ key: a.key, label: a.label, on: (c.abilities ?? []).includes(a.key) })),
      }));
      context.effectKey = bonusKey(this.item);
      return context;
    }

    activateListeners(html) {
      super.activateListeners(html);
      if (!this.isEditable) return;
      const root = html?.jquery ? html[0] : html;
      root?.querySelector?.(".sw25sa-check-new")?.addEventListener("click", (ev) => { ev.preventDefault(); addCheck(this.item); });
      for (const row of root?.querySelectorAll?.(".sw25sa-check-row") ?? []) {
        const id = row.dataset.checkId;
        row.querySelector(".sw25sa-check-delete")?.addEventListener("click", (ev) => { ev.preventDefault(); removeCheck(this.item, id); });
        row.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" && ev.target.matches("input")) { ev.preventDefault(); ev.target.blur(); }
        });
        row.addEventListener("change", (ev) => {
          ev.stopPropagation(); // saved here, with the whole list
          updateCheck(this.item, id, {
            name: row.querySelector('[data-field="name"]').value.trim() || loc("SW25SC.Work.NewCheck"),
            mod: int(row.querySelector('[data-field="mod"]').value),
            abilities: [...row.querySelectorAll("[data-ability]:checked")].map((b) => b.dataset.ability),
          });
        });
      }
      for (const input of root?.querySelectorAll?.(".sw25sa-from-level") ?? []) {
        input.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter") { ev.preventDefault(); input.blur(); }
        });
        input.addEventListener("change", (ev) => {
          ev.stopPropagation(); // not one of the item's own fields
          const effect = this.item.effects.get(input.closest("[data-effect-id]").dataset.effectId);
          effect?.update({ [`flags.${MODULE_ID}.fromLevel`]: Math.max(0, int(input.value)) });
        });
      }
      html.on("click", ".effect-control", (ev) => {
        ev.preventDefault();
        manageEffect(this.item, ev.currentTarget).catch((err) => console.error(`${MODULE_ID} | work skill effect`, err));
      });
    }

    /** An emptied or non-numeric box counts as 0 instead of failing validation. */
    async _updateObject(event, formData) {
      // the Checks tab's boxes have names only so the focus stays put when the window redraws
      for (const key of Object.keys(formData)) if (key.startsWith("sw25sa-")) delete formData[key];
      if ("system.level" in formData) formData["system.level"] = Math.max(0, int(formData["system.level"]));
      if ("system.mod" in formData) formData["system.mod"] = int(formData["system.mod"]);
      return super._updateObject(event, formData);
    }
  }
  return { WorkSkillData, WorkSkillSheet };
}

export function registerWorkSkills() {
  if (!foundry.abstract?.TypeDataModel || !foundry.appv1?.sheets?.ItemSheet) return;
  registerFromLevel();
  const { WorkSkillData, WorkSkillSheet } = defineClasses();
  (CONFIG.Item.dataModels ??= {})[WORK_TYPE] = WorkSkillData;
  (CONFIG.Item.typeIcons ??= {})[WORK_TYPE] = "fa-solid fa-hammer";
  foundry.documents.collections.Items.registerSheet(MODULE_ID, WorkSkillSheet, {
    types: [WORK_TYPE],
    makeDefault: true,
    label: "SW25SC.Work.Sheet",
  });
  // The system registers its item window for every type, but it has no template for this one.
  Hooks.once("ready", () => {
    const sheets = CONFIG.Item.sheetClasses?.[WORK_TYPE] ?? {};
    for (const id of Object.keys(sheets)) if (!id.startsWith(`${MODULE_ID}.`)) delete sheets[id];
    for (const sheet of Object.values(sheets)) sheet.default = true;
  });
}

/* -------------------------------------------- */
/*  The list on the Check tab                   */
/* -------------------------------------------- */

function rowMarkup(actor, item, { editable, isEdit }) {
  const p = workParts(actor, item);
  const roll = rollAttrs(item.name, p.total);
  const tip = tipFor(item.name, p);
  const off = editable ? "" : "disabled";
  return `
    <li class="item sw25sc-row sw25sa-work-row" data-item-id="${item.id}">
      <span class="sw25sc-namecell"><span class="rollable sw25sc-name" ${roll} ${tipAttrs(tip)}>${esc(item.name)}</span></span>
      <input class="sw25sc-mod sw25sa-work-input" type="text" inputmode="numeric" data-field="level" value="${p.level}" aria-label="${esc(loc("SW25SC.Work.Level"))}" ${off}/>
      <span class="rollable sw25sc-base" ${roll} data-tooltip-text="2d6+${p.total}">${p.total}</span>
      <input class="sw25sc-mod sw25sa-work-input" type="text" inputmode="numeric" data-field="mod" value="${p.mod}" aria-label="${esc(loc("SW25SC.Col.Mod"))}" ${off}/>
      <span class="sw25sc-controls">
        <a class="item-control item-edit" data-tooltip="${esc(loc(editable ? "SW25SC.Work.Edit" : "SW25SC.ViewItem"))}"><i class="fa-solid ${editable ? "fa-pen-to-square" : "fa-eye"}"></i></a>
        ${editable && isEdit ? `<a class="item-control item-delete" data-tooltip="${esc(loc("SW25SC.Work.Delete"))}"><i class="fa-solid fa-trash"></i></a>` : ""}
      </span>
    </li>`;
}

const rollAttrs = (label, total) => `data-roll="${esc(`2d6+${total}`)}" data-label="${esc(label)}" data-apply="-"`;

function tipFor(title, p) {
  const parts = [
    `${loc("SW25SC.Work.Level")} ${p.level}`,
    `${loc(abilityLabel(p.key))} ${signed(p.ability)}`,
    p.mod ? `${loc("SW25SC.Col.Mod")} ${signed(p.mod)}` : "",
    p.effects ? `${loc("SW25.Effects")} ${signed(p.effects)}` : "",
  ].filter(Boolean).join(" · ");
  return `<strong>${esc(title)}</strong><p>2d6+${p.total}</p><p>${esc(parts)}</p>`;
}
const tipAttrs = (tip) => `data-tooltip-html="${esc(tip)}" data-tooltip="${esc(tip)}" data-tooltip-class="sw25sc-tooltip" data-tooltip-direction="UP"`;

/** Checks view: one work skill as a group (its title rolls the skill itself) with its checks. */
function checkGroupMarkup(actor, item, { editable, isEdit }) {
  const own = workParts(actor, item);
  const off = editable ? "" : "disabled";
  const rows = checksOf(item).slice().sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang)).flatMap((c) => checkAbilities(item, c).map((ability, _, all) => {
    const p = workParts(actor, item, c, ability);
    const roll = rollAttrs(workCheckLabel(item, c, ability), p.total);
    return `
      <li class="sw25sc-row sw25sa-work-row" data-check-id="${esc(c.id)}" data-ability="${ability}">
        <span class="sw25sc-namecell"><span class="rollable sw25sc-name" ${roll} ${tipAttrs(tipFor(c.name, p))}>${esc(c.name)}</span></span>
        <span class="sw25sa-check-ability">${esc(loc(abilityLabel(ability)))}</span>
        <span class="rollable sw25sc-base" ${roll} data-tooltip-text="2d6+${p.total}">${p.total}</span>
        <input class="sw25sc-mod sw25sa-check-mod" type="text" inputmode="numeric" value="${p.mod}" aria-label="${esc(loc("SW25SC.Col.Mod"))}" ${off}/>
        <span class="sw25sc-controls">${editable && isEdit ? `<a class="sw25sa-check-delete" data-tooltip="${esc(loc(all.length > 1 ? "SW25SC.Work.RemoveAbility" : "SW25SC.Work.DeleteCheck"))}"><i class="fa-solid fa-trash"></i></a>` : ""}</span>
      </li>`;
  }));
  return `
    <div class="sw25sc-group sw25sa-check-group" data-item-id="${item.id}">
      <h4 class="sw25sc-group-head">
        <span class="rollable sw25sa-skill-roll" ${rollAttrs(item.name, own.total)} ${tipAttrs(tipFor(item.name, own))}><i class="fa-solid fa-dice-d6"></i><b>${esc(item.name)}</b><em>${own.level}</em></span>
        <small>${esc(loc("SW25SC.Work.Ability"))}</small>
        <small>${esc(loc("SW25SC.Col.Base"))}</small>
        <small>${esc(loc("SW25SC.Col.Mod"))}</small>
        <span class="sw25sc-controls">
          ${editable ? `<a class="sw25sa-check-add" data-tooltip="${esc(loc("SW25SC.Work.AddCheck"))}"><i class="fa-solid fa-plus"></i></a>` : ""}
          <a class="sw25sa-check-open" data-tooltip="${esc(loc(editable ? "SW25SC.Work.EditChecks" : "SW25SC.ViewItem"))}"><i class="fa-solid ${editable ? "fa-pen-to-square" : "fa-eye"}"></i></a>
        </span>
      </h4>
      <ol class="sw25sc-list">${rows.join("")}</ol>
    </div>`;
}

export const workView = () => (game.settings.get(MODULE_ID, "workView") === "checks" ? "checks" : "skills");

/** The card's content in the Work Skills tab: the Skills / Checks switch, the chosen view, and "+ New". */
export function workSkillsMarkup(actor, { editable }) {
  const view = workView();
  const button = (v, icon) => `
        <a class="sw25sc-view${view === v ? " active" : ""}" data-work-view="${v}" data-tooltip="${esc(loc(`SW25SC.Work.View.${v}Tip`))}"><i class="fa-solid ${icon}"></i> ${esc(loc(`SW25SC.Work.View.${v}`))}</a>`;
  const tools = `<div class="sw25sc-tools"><div class="sw25sc-views">${button("skills", "fa-hammer")}${button("checks", "fa-list-check")}</div></div>`;
  const isEdit = !!actor.system.isEdit;
  const all = workSkillsOf(actor).sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
  const groups = view === "checks" ? all.map((i) => checkGroupMarkup(actor, i, { editable, isEdit })) : ABILITIES.map((ab) => {
    const rows = all.filter((i) => i.system.ability === ab.key);
    if (!rows.length) return "";
    return `
      <div class="sw25sc-group">
        <h4 class="sw25sc-group-head">
          <span>${esc(loc(ab.label))} <em>${signed(num(actor.system.abilities?.[ab.key]?.mod))}</em></span>
          <small>${esc(loc("SW25SC.Work.Level"))}</small>
          <small>${esc(loc("SW25SC.Col.Base"))}</small>
          <small>${esc(loc("SW25SC.Col.Mod"))}</small>
          <span></span>
        </h4>
        <ol class="sw25sc-list">${rows.map((i) => rowMarkup(actor, i, { editable, isEdit })).join("")}</ol>
      </div>`;
  });
  const empty = all.length ? "" : `<p class="sw25sc-empty">${esc(loc(editable ? "SW25SC.Work.Empty" : "SW25SC.Work.EmptyView"))}</p>`;
  const actions = editable ? `
      <div class="sw25sc-actions">
        <a class="sw25sa-work-new" data-tooltip="${esc(loc("SW25SC.Work.NewTip"))}"><i class="fa-solid fa-plus"></i> ${esc(loc("SW25SC.New"))}</a>
      </div>` : "";
  return `${tools}${columnsMarkup(groups)}${empty}${actions}`;
}

/** Create a work skill and open it, since its name and ability are set in its window. */
async function createWorkSkill(actor) {
  const types = game.documentTypes?.Item;
  if (types && !types.includes(WORK_TYPE)) return ui.notifications.warn(loc("SW25SC.Work.Restart"), { permanent: true });
  const [item] = await actor.createEmbeddedDocuments("Item", [{ name: loc("SW25SC.Work.NewName"), type: WORK_TYPE }]);
  item?.sheet?.render(true);
}

export function activateWorkSkills(actor, section, { onChange } = {}) {
  let creating = false;
  section.querySelector(".sw25sa-work-new")?.addEventListener("click", async (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (creating) return;
    creating = true;
    onChange?.();
    try { await createWorkSkill(actor); }
    catch (err) { console.error(`${MODULE_ID} | new work skill`, err); }
    finally { creating = false; }
  });
  for (const btn of section.querySelectorAll("[data-work-view]")) {
    btn.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (btn.classList.contains("active")) return;
      onChange?.();
      await game.settings.set(MODULE_ID, "workView", btn.dataset.workView); // re-renders the sheets
    });
  }
  for (const group of section.querySelectorAll(".sw25sa-check-group")) {
    const item = actor.items.get(group.dataset.itemId);
    if (!item) continue;
    const click = (el, fn) => el?.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      try { await fn(); } catch (err) { console.error(`${MODULE_ID} | work skill check`, err); }
    });
    click(group.querySelector(".sw25sa-check-open"), () => openChecks(item));
    click(group.querySelector(".sw25sa-check-add"), async () => { onChange?.(); await addCheck(item); openChecks(item); });
    for (const row of group.querySelectorAll("[data-check-id]")) {
      const id = row.dataset.checkId;
      click(row.querySelector(".sw25sa-check-delete"), () => {
        onChange?.();
        // a check with several abilities loses only this row's; otherwise the check goes
        const ticked = checksOf(item).find((c) => c.id === id)?.abilities ?? [];
        return ticked.length > 1
          ? updateCheck(item, id, { abilities: ticked.filter((a) => a !== row.dataset.ability) })
          : removeCheck(item, id);
      });
      const mod = row.querySelector(".sw25sa-check-mod");
      mod.addEventListener("focus", () => mod.select());
      mod.addEventListener("keydown", (ev) => { if (ev.key === "Enter") { ev.preventDefault(); mod.blur(); } });
      mod.addEventListener("change", (ev) => {
        ev.stopPropagation();
        onChange?.();
        updateCheck(item, id, { mod: int(mod.value) });
      });
    }
  }
  for (const input of section.querySelectorAll(".sw25sa-work-input")) {
    const item = actor.items.get(input.closest("[data-item-id]").dataset.itemId);
    const field = input.dataset.field;
    input.addEventListener("focus", () => input.select());
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); input.blur(); }
    });
    input.addEventListener("change", (ev) => {
      ev.stopPropagation(); // not one of the sheet's own fields
      const value = field === "level" ? Math.max(0, int(input.value)) : int(input.value);
      input.value = value;
      if (!item || value === item.system[field]) return;
      onChange?.();
      item.update({ [`system.${field}`]: value });
    });
  }
}
