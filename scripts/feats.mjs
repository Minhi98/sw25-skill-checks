/**
 * Combat Feats on the Features tab: a slot for each adventurer level that grants a combat
 * feat (1, 3, 5, 7, 9, 11, 13, 15).
 *
 * - Drag a combat feat (compendium, Items sidebar, the sheet's own feat list, or another
 *   slot) onto a slot. One from outside the character is added to it, in that slot; one the
 *   character already has just moves there. A feat already in the target slot moves out of
 *   it (it stays on the sheet).
 * - A slot above the character's adventurer level is locked: greyed, and it takes no drop.
 *   A feat already in it stays in it (greyed), e.g. after a level change.
 * - A slotted feat's row is moved from the system's Feats list into its slot, so that list only
 *   shows feats from other sources. × (or dropping it back on the Feats list) takes it out of
 *   its slot; the feat itself stays on the sheet.
 *
 * The slot is stored on the feat item: flags.sw25-skill-checks.featSlot = <level>.
 * Feats are the system's "combatability" items; the system's own list of them is unchanged.
 */
import { MODULE_ID } from "./items.mjs";

export const FEAT_LEVELS = [1, 3, 5, 7, 9, 11, 13, 15];
const FLAG = "featSlot";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const num = (v) => Number(v) || 0;
const advLevel = (actor) => num(actor.system.attributes?.advlevel?.value);
const featsOf = (actor) => actor.itemTypes?.combatability ?? actor.items.filter((i) => i.type === "combatability");
const slotOf = (item) => num(item.flags?.[MODULE_ID]?.[FLAG]) || null;

/** level → the feat in that slot (the first one, if two ever claim it). */
function slotted(actor) {
  const out = new Map();
  for (const feat of featsOf(actor).slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0))) {
    const lv = slotOf(feat);
    if (lv && FEAT_LEVELS.includes(lv) && !out.has(lv)) out.set(lv, feat);
  }
  return out;
}

/* -------------------------------------------- */
/*  Putting feats in and out of slots           */
/* -------------------------------------------- */

/** The drag data of a drop event (Foundry's own reader where there is one). */
function dragData(event) {
  const TE = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
  if (TE?.getDragEventData) return TE.getDragEventData(event);
  try { return JSON.parse(event.dataTransfer.getData("text/plain")); } catch { return {}; }
}

/** Put a dropped feat in a slot. */
async function dropInSlot(actor, level, data) {
  if (data?.type !== "Item" || !data.uuid) return ui.notifications.warn(loc("SW25SC.Feats.OnlyFeats"));
  const source = await fromUuid(data.uuid);
  if (!source || source.type !== "combatability") return ui.notifications.warn(loc("SW25SC.Feats.OnlyFeats"));
  if (level > advLevel(actor)) return ui.notifications.warn(game.i18n.format("SW25SC.Feats.Locked", { level }));

  const current = slotted(actor).get(level);
  if (current?.id === source.id && source.parent === actor) return; // dropped where it already is
  const flagPath = `flags.${MODULE_ID}.${FLAG}`;
  const updates = [];
  if (current) updates.push({ _id: current.id, [flagPath]: null }); // the old one moves out of the slot

  if (source.parent === actor) {
    updates.push({ _id: source.id, [flagPath]: level });
    await actor.updateEmbeddedDocuments("Item", updates);
  } else {
    if (updates.length) await actor.updateEmbeddedDocuments("Item", updates);
    const copy = source.toObject();
    for (const k of ["_id", "folder", "sort", "ownership", "_stats"]) delete copy[k];
    foundry.utils.setProperty(copy, flagPath, level);
    await actor.createEmbeddedDocuments("Item", [copy]);
  }
}

async function clearSlot(feat) {
  await feat.update({ [`flags.${MODULE_ID}.${FLAG}`]: null });
}

/* -------------------------------------------- */
/*  The section                                 */
/* -------------------------------------------- */

function slotMarkup(actor, level, feat, editable) {
  const open = level <= advLevel(actor);
  const cls = ["sw25sa-feat-slot", open ? "open" : "locked", feat ? "filled" : "empty"];
  const lockTip = open ? "" : ` data-tooltip="${esc(game.i18n.format("SW25SC.Feats.LockedTip", { level }))}"`;
  const head = `<span class="sw25sa-feat-level"${lockTip}>${esc(game.i18n.format("SW25SC.Feats.Level", { level }))}${open ? "" : ' <i class="fa-solid fa-lock"></i>'}</span>`;
  if (!feat) {
    const hint = open && editable ? `<span class="sw25sa-feat-empty">${esc(loc("SW25SC.Feats.DropHere"))}</span>` : "";
    return `<li class="${cls.join(" ")}" data-level="${level}">${head}${hint}</li>`;
  }
  // the system's own row for the feat is moved in here (see placeRows); this is only its place
  const remove = editable
    ? `<a class="sw25sa-feat-clear" data-tooltip="${esc(loc("SW25SC.Feats.Clear"))}"><i class="fa-solid fa-xmark"></i></a>`
    : "";
  return `<li class="${cls.join(" ")}" data-level="${level}" data-feat-id="${feat.id}">${head}<ol class="n-rows sw25sa-feat-row"></ol>${remove}</li>`;
}

/** A plain row, for a sheet that has no row of its own for the feat. */
function fallbackRow(feat) {
  return `<li class="item n-row" data-item-id="${feat.id}"><div class="n-row-main">
    <a class="rollable n-row-img" data-roll-type="item"><img src="${esc(feat.img)}" width="30" height="30" alt=""/></a>
    <div class="n-row-text"><h4 class="item-label"><a class="item-control item-edit">${esc(feat.name)}</a></h4></div></div></li>`;
}

function sectionMarkup(actor, editable) {
  const slots = slotted(actor);
  const openCount = FEAT_LEVELS.filter((lv) => lv <= advLevel(actor)).length;
  const filled = FEAT_LEVELS.filter((lv) => lv <= advLevel(actor) && slots.has(lv)).length;
  return `
    <div class="sw25sa-feats">
      <h3 class="n-h3">${esc(loc("SW25SC.Feats.Title"))}<em data-tooltip="${esc(loc("SW25SC.Feats.CountTip"))}">${filled}/${openCount}</em></h3>
      <ol class="sw25sa-feat-slots">
        ${FEAT_LEVELS.map((lv) => slotMarkup(actor, lv, slots.get(lv), editable)).join("")}
      </ol>
    </div>`;
}

/**
 * Move each slotted feat's row out of the system's Feats list into its slot, so the list only
 * shows feats from other sources. The row keeps everything the system gave it (star, tags,
 * description, drag), since it is the same element.
 */
function placeRows(actor, tab, section, systemBox) {
  for (const slot of section.querySelectorAll(".sw25sa-feat-slot[data-feat-id]")) {
    const id = slot.dataset.featId;
    const holder = slot.querySelector(".sw25sa-feat-row");
    const row = [...tab.querySelectorAll(`li.item[data-item-id="${id}"]`)].find((li) => !section.contains(li));
    if (row) holder.append(row);
    else holder.insertAdjacentHTML("beforeend", fallbackRow(actor.items.get(id)));
  }
  if (!systemBox) return;
  // the system list's count and its "—" line follow what's left in it
  const left = systemBox.querySelectorAll("li.item[data-item-id]").length;
  const count = systemBox.querySelector(":scope > .n-h3 > em");
  if (count) count.textContent = String(left);
  const list = systemBox.querySelector(":scope > ol.n-rows");
  if (list && !left && !list.querySelector(".n-empty")) list.insertAdjacentHTML("beforeend", '<li class="n-empty">—</li>');
}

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

/** The actor's feat that a drag carries, or null (another actor's, a compendium's, not an item). */
const ownFeat = (actor, data) =>
  data?.type === "Item" && data.uuid ? featsOf(actor).find((i) => i.uuid === data.uuid) ?? null : null;

function activate(actor, section, systemBox) {
  for (const slot of section.querySelectorAll(".sw25sa-feat-slot")) {
    const level = num(slot.dataset.level);
    const open = slot.classList.contains("open");

    slot.querySelector(".sw25sa-feat-clear")?.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const feat = actor.items.get(slot.dataset.featId);
      if (feat) await clearSlot(feat);
    });

    // drops: handled here and kept from the sheet's own drop handling
    slot.addEventListener("dragover", (ev) => {
      ev.preventDefault();
      if (open) slot.classList.add("drag-over");
    });
    slot.addEventListener("dragleave", () => slot.classList.remove("drag-over"));
    slot.addEventListener("drop", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      slot.classList.remove("drag-over");
      if (!open) return ui.notifications.warn(game.i18n.format("SW25SC.Feats.Locked", { level }));
      try { await dropInSlot(actor, level, dragData(ev)); }
      catch (err) { console.error(`${MODULE_ID} | combat feat slot`, err); }
    });
  }

  // a slotted feat dropped back on the system's Feats list leaves its slot
  systemBox?.addEventListener("drop", (ev) => {
    const feat = ownFeat(actor, dragData(ev));
    if (!feat || !slotOf(feat)) return; // anything else: the sheet's own handling (sorting, adding)
    ev.preventDefault();
    ev.stopPropagation();
    clearSlot(feat).catch((err) => console.error(`${MODULE_ID} | combat feat slot`, err));
  });
}

Hooks.on("renderActorSheet", (app, html) => {
  const actor = app.actor ?? app.document;
  if (actor?.type !== "character") return;
  try {
    const tab = findIn(html, '.tab[data-tab="features"]');
    if (!tab) return;
    tab.querySelector(".sw25sa-feats")?.remove();
    const tpl = document.createElement("template");
    tpl.innerHTML = sectionMarkup(actor, app.isEditable).trim();
    const section = tpl.content.firstElementChild;
    // first in the tab, above all the system's groups (full width: .sw25sa-feats in the CSS)
    tab.prepend(section);
    // the system's own Feats list, by its "+" button (data-type="combatability"): the section of
    // the tab it sits in (new sheet), or the list itself (classic sheet)
    const btn = tab.querySelector('.item-create[data-type="combatability"]');
    let systemBox = btn ?? null;
    while (systemBox && systemBox.parentElement !== tab) systemBox = systemBox.parentElement;
    placeRows(actor, tab, section, systemBox);
    if (app.isEditable) activate(actor, section, systemBox);
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the Combat Feats slots`, err);
  }
});
