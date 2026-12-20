/**
 * Combat Feats on the Features tab: a slot for each adventurer level that grants a combat
 * feat (1, 3, 5, 7, 9, 11, 13, 15).
 *
 * - Drag a combat feat (compendium, Items sidebar, the sheet's own feat list, or another
 *   slot) onto a slot. One from outside the character is added to it, in that slot; one the
 *   character already has just moves there. A feat already in the target slot moves out of
 *   it (it stays on the sheet).
 * - A slot above the character's adventurer level is locked: greyed, and it takes no drop.
 *   A feat already in it stays shown (greyed), e.g. after a level change.
 * - × takes a feat out of its slot; the feat itself stays on the sheet.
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
  const head = `<span class="sw25sa-feat-level">${esc(game.i18n.format("SW25SC.Feats.Level", { level }))}${open ? "" : ' <i class="fa-solid fa-lock"></i>'}</span>`;
  if (!feat) {
    const hint = open ? (editable ? loc("SW25SC.Feats.DropHere") : "—") : loc("SW25SC.Feats.NotYet");
    return `<li class="${cls.join(" ")}" data-level="${level}"${lockTip}>${head}<span class="sw25sa-feat-empty">${esc(hint)}</span></li>`;
  }
  // a filled slot uses the system's row hooks: li.item[data-item-id] → picture posts to chat, edit opens the feat
  const remove = editable
    ? `<a class="sw25sa-feat-clear" data-tooltip="${esc(loc("SW25SC.Feats.Clear"))}"><i class="fa-solid fa-xmark"></i></a>`
    : "";
  return `
    <li class="item ${cls.join(" ")}" data-level="${level}" data-item-id="${feat.id}"${lockTip}${editable ? ' draggable="true"' : ""}>
      ${head}
      <span class="sw25sa-feat-body">
        <a class="rollable sw25sa-feat-img" data-roll-type="item" data-tooltip="${esc(loc("SW25SC.Feats.ToChat"))}"><img src="${esc(feat.img)}" width="24" height="24" alt=""/></a>
        <a class="item-control item-edit sw25sa-feat-name" data-tooltip="${esc(loc("SW25SC.Feats.Open"))}">${esc(feat.name)}</a>
        ${remove}
      </span>
    </li>`;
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

function activate(actor, section) {
  for (const slot of section.querySelectorAll(".sw25sa-feat-slot")) {
    const level = num(slot.dataset.level);
    const open = slot.classList.contains("open");

    // a filled slot can be dragged to another slot (or anywhere a feat can go)
    if (slot.dataset.itemId) {
      slot.addEventListener("dragstart", (ev) => {
        const feat = actor.items.get(slot.dataset.itemId);
        if (!feat) return;
        ev.stopPropagation();
        ev.dataTransfer.setData("text/plain", JSON.stringify({ type: "Item", uuid: feat.uuid }));
      });
    }
    slot.querySelector(".sw25sa-feat-clear")?.addEventListener("click", async (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const feat = actor.items.get(slot.dataset.itemId);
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
    // right after the system's own combat feat list (its "+" button is data-type="combatability")
    // (new sheet: the button sits beside its list in a <div>; classic sheet: inside the list's header row)
    const btn = tab.querySelector('.item-create[data-type="combatability"]');
    const systemList = btn ? (btn.closest("ol, ul") ?? btn.parentElement) : null;
    if (systemList && systemList !== tab) systemList.after(section);
    else tab.prepend(section);
    if (app.isEditable) activate(actor, section);
  } catch (err) {
    console.error(`${MODULE_ID} | could not add the Combat Feats slots`, err);
  }
});
