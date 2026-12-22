/**
 * Work skills: professional skills a player defines ("Blacksmith", "Waiter"), rolled as
 * 2d6 + the skill's level + its ability.
 *
 * They are the module's own item type, "sw25-skill-checks.workskill" (declared in module.json
 * under documentTypes, so Foundry reads it when the server loads the module). An item has a
 * level, an ability, a Mod, a description and Active Effects, and has nothing to do with the
 * system's classes: it never counts towards Adventurer Level or experience.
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

/**
 * What a work skill adds to 2d6, in parts. Worked out when shown or rolled, not stored on the
 * item: the character's abilities and effects are only final once the whole actor is prepared.
 * Effects: the system's blanket bonuses (all checks / skill checks / action checks) and its
 * bonus to one check by name, system.effect.checkbonus.<name>.
 */
export function workParts(actor, item) {
  const { level, ability, mod } = item.system;
  const fx = actor.system.effect ?? {};
  const parts = {
    level: num(level),
    ability: num(actor.system.abilities?.[ability]?.mod),
    mod: num(mod),
    effects: num(fx.allck) + num(fx.allsk) + num(fx.allsc) + num(fx.allac) + num(fx.checkbonus?.[item.name]),
  };
  return { ...parts, total: parts.level + parts.ability + parts.mod + parts.effects };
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
      context.effectKey = `system.effect.checkbonus.${this.item.name}`;
      return context;
    }

    activateListeners(html) {
      super.activateListeners(html);
      if (!this.isEditable) return;
      const root = html?.jquery ? html[0] : html;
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
  const formula = `2d6+${p.total}`;
  const roll = `data-roll="${esc(formula)}" data-label="${esc(item.name)}" data-apply="-"`;
  const breakdown = [
    `${loc("SW25SC.Work.Level")} ${p.level}`,
    `${loc(abilityLabel(item.system.ability))} ${signed(p.ability)}`,
    p.mod ? `${loc("SW25SC.Col.Mod")} ${signed(p.mod)}` : "",
    p.effects ? `${loc("SW25.Effects")} ${signed(p.effects)}` : "",
  ].filter(Boolean).join(" · ");
  const tip = `<strong>${esc(item.name)}</strong><p>${esc(breakdown)}</p>`;
  const off = editable ? "" : "disabled";
  return `
    <li class="item sw25sc-row sw25sa-work-row" data-item-id="${item.id}">
      <span class="sw25sc-namecell"><span class="rollable sw25sc-name" ${roll} data-tooltip-html="${esc(tip)}" data-tooltip="${esc(tip)}" data-tooltip-class="sw25sc-tooltip" data-tooltip-direction="UP">${esc(item.name)}</span></span>
      <input class="sw25sc-mod sw25sa-work-input" type="text" inputmode="numeric" data-field="level" value="${p.level}" aria-label="${esc(loc("SW25SC.Work.Level"))}" ${off}/>
      <span class="rollable sw25sc-base" ${roll} data-tooltip-text="${esc(formula)}">${p.total}</span>
      <input class="sw25sc-mod sw25sa-work-input" type="text" inputmode="numeric" data-field="mod" value="${p.mod}" aria-label="${esc(loc("SW25SC.Col.Mod"))}" ${off}/>
      <span class="sw25sc-controls">
        <a class="item-control item-edit" data-tooltip="${esc(loc(editable ? "SW25SC.Work.Edit" : "SW25SC.ViewItem"))}"><i class="fa-solid ${editable ? "fa-pen-to-square" : "fa-eye"}"></i></a>
        ${editable && isEdit ? `<a class="item-control item-delete" data-tooltip="${esc(loc("SW25SC.Work.Delete"))}"><i class="fa-solid fa-trash"></i></a>` : ""}
      </span>
    </li>`;
}

/** The card's content in the Work Skills tab: rows by ability, A–Z, and "+ New". */
export function workSkillsMarkup(actor, { editable }) {
  const isEdit = !!actor.system.isEdit;
  const all = workSkillsOf(actor).sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
  const groups = ABILITIES.map((ab) => {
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
  return `${columnsMarkup(groups)}${empty}${actions}`;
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
