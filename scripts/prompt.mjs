/**
 * The check prompt: a GM dialog that posts check links (@SWCheck, see checklinks.mjs) to chat,
 * for every player to click and roll for their own character.
 *
 * Open it from the token controls (GM), or from a macro:
 *   game.modules.get("sw25-skill-checks").api.checkPrompt();
 *
 * Pick one or more checks (the 43 checks, Adventurer Level + an ability, or a custom check
 * that a party character has), a target number (or several), a modifier, and whether it is a
 * natural environment or rolled blind. The target number and the modifier are either typed in
 * (Custom) or picked from the core rulebook's guidelines for GMs (Guideline). The preview shows the links, ready to copy into a journal.
 */
import { ABILITIES, CHECKS } from "./checks-data.mjs";
import { MODULE_ID, mapItems, norm } from "./items.mjs";
import { checkLabel, hideTN, isNaturalCheck, parseTN, specText } from "./checklinks.mjs";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const byName = (a, b) => a.label.localeCompare(b.label, game.i18n.lang);

/** The core rulebook's guideline target numbers (lang SW25SC.Prompt.TNGuide.<tn>). */
const TN_GUIDE = [5, 7, 9, 11, 13, 15, 17, 19, 21];
/** The guideline modifiers: advantage / disadvantage of four degrees (lang SW25SC.Prompt.Tier.<key>). */
const MOD_TIERS = [["overwhelming", 4], ["severe", 3], ["apparent", 2], ["slight", 1]];

/** The 43-check keys with the same name as this one (Climb: Agility and Strength), itself first. */
function twinsOf(head) {
  if (head.includes(":")) return [head];
  const name = loc(`SW25SC.Check.${head}`);
  return [head, ...CHECKS.filter((c) => c.key !== head && loc(`SW25SC.Check.${c.key}`) === name).map((c) => c.key)];
}

/** A Custom / Guideline switch with the two inputs for one field. */
function modeField(field, label, custom, guide) {
  return `
      <div class="form-group sw25sa-prompt-mode" data-field="${field}" data-mode="custom">
        <label>${esc(label)}</label>
        <div class="form-fields">
          <span class="sw25sa-prompt-switch">
            <button type="button" data-mode="custom" class="active">${esc(loc("SW25SC.Prompt.Custom"))}</button>
            <button type="button" data-mode="guide">${esc(loc("SW25SC.Prompt.Guide"))}</button>
          </span>
          <span class="sw25sa-prompt-input" data-mode="custom">${custom}</span>
          <span class="sw25sa-prompt-input" data-mode="guide" hidden>${guide}</span>
        </div>
      </div>`;
}

function tnField() {
  const custom = `<input type="text" name="tn" inputmode="numeric" placeholder="${esc(loc("SW25SC.Prompt.TNHint"))}">`;
  const guide = `<select name="tnGuide"><option value="">—</option>${TN_GUIDE
    .map((tn) => `<option value="${tn}">${tn} — ${esc(loc(`SW25SC.Prompt.TNGuide.${tn}`))}</option>`).join("")}</select>`;
  return modeField("tn", loc("SW25SC.Prompt.TN"), custom, guide);
}

function modField() {
  const custom = `<input type="number" name="mod" step="1" placeholder="0">`;
  const tier = (key, n, side) => `<option value="${side * n}">${esc(game.i18n.format(`SW25SC.Prompt.${side > 0 ? "Advantage" : "Disadvantage"}`, { tier: loc(`SW25SC.Prompt.Tier.${key}`), mod: side > 0 ? `+${n}` : `−${n}` }))}</option>`;
  const guide = `<select name="modGuide">
      ${MOD_TIERS.map(([k, n]) => tier(k, n, 1)).join("")}
      <option value="0" selected>${esc(loc("SW25SC.Prompt.NoMod"))}</option>
      ${MOD_TIERS.slice().reverse().map(([k, n]) => tier(k, n, -1)).join("")}
    </select>`;
  return modeField("mod", loc("SW25SC.Prompt.Mod"), custom, guide);
}

/** The characters players own (for their custom checks). */
const partyCharacters = () => game.actors.filter((a) => a.type === "character" && a.hasPlayerOwner);

/** Options for the "Add a check" list: { group, items: [{ head, label }] }. */
function checkOptions() {
  const groups = ABILITIES.map((abi) => ({
    group: loc(abi.label),
    items: CHECKS.filter((c) => c.ability === abi.key).map((c) => ({ head: c.key, label: loc(`SW25SC.Check.${c.key}`) })).sort(byName),
  }));
  groups.push({
    group: loc("SW25.Attributes.Advlevel"),
    items: ABILITIES.map((abi) => ({ head: `adv:${abi.key}`, label: checkLabel({ adv: abi.key }) })),
  });
  const customs = new Map();
  for (const actor of partyCharacters()) {
    for (const item of mapItems(actor).customs) {
      const name = item.name.replace(/[\[\]{}|]/g, "").trim();
      if (name && !customs.has(norm(name))) customs.set(norm(name), { head: `name:${name}`, label: name });
    }
  }
  if (customs.size) groups.push({ group: loc("SW25SC.Prompt.CustomChecks"), items: [...customs.values()].sort(byName) });
  return groups;
}

/** What a picked check's head ("listen", "adv:int", "name:…") stands for, for its label. */
function specOfHead(head) {
  if (head.startsWith("adv:")) return { adv: head.slice(4) };
  if (head.startsWith("name:")) return { name: head.slice(5) };
  return { key: head };
}

class CheckPrompt extends foundry.applications.api.ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: "sw25sa-check-prompt",
    tag: "form",
    classes: ["sw25sa-prompt"],
    window: { title: "SW25SC.Prompt.Title", icon: "fa-solid fa-dice-d6", resizable: true, contentClasses: ["standard-form"] },
    position: { width: 460, height: "auto" },
    form: { handler: CheckPrompt.#onSubmit, closeOnSubmit: true },
  };

  /** The picked checks, by head, in the order they were added. */
  #picked = [];

  async _renderHTML() {
    const options = checkOptions()
      .map((g) => `<optgroup label="${esc(g.group)}">${g.items.map((i) => `<option value="${esc(i.head)}">${esc(i.label)}</option>`).join("")}</optgroup>`)
      .join("");
    return `
      <div class="form-group">
        <label>${esc(loc("SW25SC.Prompt.Message"))}</label>
        <input type="text" name="title" placeholder="${esc(loc("SW25SC.Prompt.MessageHint"))}">
      </div>
      <div class="form-group">
        <label>${esc(loc("SW25SC.Prompt.Checks"))}</label>
        <select name="add"><option value="">${esc(loc("SW25SC.Prompt.Add"))}</option>${options}</select>
      </div>
      <ul class="sw25sa-prompt-chips"></ul>
      ${tnField()}
      ${modField()}
      <div class="form-group sw25sa-prompt-flag">
        <label><i class="fa-solid fa-tree"></i> ${esc(loc("SW25SC.Prompt.Natural"))}</label>
        <div class="form-fields"><input type="checkbox" name="natural"></div>
        <p class="hint">${esc(loc("SW25SC.Prompt.NaturalHint"))}</p>
      </div>
      <div class="form-group sw25sa-prompt-flag">
        <label><i class="fa-solid fa-eye-slash"></i> ${esc(loc("SW25SC.Prompt.Secret"))}</label>
        <div class="form-fields"><input type="checkbox" name="secret"></div>
        <p class="hint">${esc(loc("SW25SC.Prompt.SecretHint"))}</p>
      </div>
      <div class="form-group stacked">
        <label>${esc(loc("SW25SC.Prompt.Preview"))} <a class="sw25sa-prompt-copy" data-tooltip="${esc(loc("SW25SC.Prompt.Copy"))}"><i class="fa-solid fa-copy"></i></a></label>
        <textarea class="sw25sa-prompt-preview" readonly rows="3"></textarea>
      </div>
      <footer class="form-footer">
        <button type="submit" name="post"><i class="fa-solid fa-comment"></i> ${esc(loc("SW25SC.Prompt.Post"))}</button>
      </footer>`;
  }

  _replaceHTML(result, content) {
    content.innerHTML = result;
    const add = content.querySelector('select[name="add"]');
    add.addEventListener("change", () => {
      // a check that shares its name (Climb) comes with its twin; either can be removed after
      for (const head of add.value ? twinsOf(add.value) : []) if (!this.#picked.includes(head)) this.#picked.push(head);
      add.value = "";
      this.#refresh();
    });
    content.querySelector(".sw25sa-prompt-chips").addEventListener("click", (ev) => {
      const chip = ev.target.closest("[data-head]");
      if (!chip) return;
      this.#picked = this.#picked.filter((h) => h !== chip.dataset.head);
      this.#refresh();
    });
    content.querySelector(".sw25sa-prompt-copy").addEventListener("click", async () => {
      const text = this.#links().join("\n");
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        ui.notifications.info(loc("SW25SC.Prompt.Copied"));
      } catch {
        content.querySelector(".sw25sa-prompt-preview").select();
      }
    });
    for (const group of content.querySelectorAll(".sw25sa-prompt-mode")) {
      group.querySelector(".sw25sa-prompt-switch").addEventListener("click", (ev) => {
        const mode = ev.target.closest("button[data-mode]")?.dataset.mode;
        if (!mode) return;
        group.dataset.mode = mode;
        for (const b of group.querySelectorAll(".sw25sa-prompt-switch button")) b.classList.toggle("active", b.dataset.mode === mode);
        for (const i of group.querySelectorAll(".sw25sa-prompt-input")) i.hidden = i.dataset.mode !== mode;
        this.#refresh();
      });
    }
    content.addEventListener("input", () => this.#refresh());
    content.addEventListener("change", () => this.#refresh());
    this.#refresh();
  }

  /** "custom" or "guide" for the target number / the modifier. */
  #mode(field) {
    return this.element.querySelector(`.sw25sa-prompt-mode[data-field="${field}"]`)?.dataset.mode ?? "custom";
  }

  /** The form's settings (other than the checks). */
  #settings() {
    const f = this.element;
    return {
      tn: this.#mode("tn") === "guide" ? parseTN(f.querySelector('[name="tnGuide"]').value) : parseTN(f.querySelector('[name="tn"]').value),
      mod: Math.trunc(Number(f.querySelector(this.#mode("mod") === "guide" ? '[name="modGuide"]' : '[name="mod"]').value) || 0),
      natural: f.querySelector('[name="natural"]').checked,
      secret: f.querySelector('[name="secret"]').checked,
    };
  }

  /** One link per picked check. */
  #links() {
    const s = this.#settings();
    return this.#picked.map((head) => `@SWCheck[${specText({ ...specOfHead(head), ...s })}]`);
  }

  #refresh() {
    const root = this.element;
    if (!root) return;
    root.querySelector(".sw25sa-prompt-chips").innerHTML = this.#picked
      .map((head) => {
        const spec = specOfHead(head);
        const tree = isNaturalCheck(spec) ? ' <i class="fa-solid fa-tree" data-tooltip="' + esc(loc("SW25SC.Prompt.NaturalChip")) + '"></i>' : "";
        return `<li><span>${esc(checkLabel(spec))}${tree}</span><a data-head="${esc(head)}" data-tooltip="${esc(loc("SW25SC.Prompt.Remove"))}"><i class="fa-solid fa-xmark"></i></a></li>`;
      })
      .join("") || `<li class="empty">${esc(loc("SW25SC.Prompt.None"))}</li>`;
    root.querySelector(".sw25sa-prompt-preview").value = this.#links().join("\n");
    root.querySelector('button[name="post"]').disabled = !this.#picked.length;
  }

  static async #onSubmit() {
    if (!this.#picked.length) return;
    const settings = this.#settings();
    const title = this.element.querySelector('[name="title"]').value.trim();
    const heading = title ? `<h3 class="sw25sa-prompt-title">${esc(title)}</h3>` : "";
    let links = this.#links();
    if (hideTN() && settings.tn.length) {
      // the TN goes in a message to the GM only (players' clients never get it); the links point to it
      const ref = foundry.utils.randomID();
      links = this.#picked.map((head) => `@SWCheck[${specText({ ...specOfHead(head), ...settings, tn: [], ref })}]`);
      const names = this.#picked.map((head) => esc(checkLabel(specOfHead(head)))).join(", ");
      await ChatMessage.create({
        speaker: { alias: game.user.name },
        whisper: game.users.filter((u) => u.isGM).map((u) => u.id),
        content: `<p><i class="fa-solid fa-lock"></i> ${esc(game.i18n.format("SW25SC.Prompt.HiddenNote", { tn: settings.tn.join("/") }))}</p>${heading}<p>${names}</p>`,
        flags: { [MODULE_ID]: { hiddenTN: { [ref]: settings.tn } } },
      });
    }
    const content = heading + links.map((l) => `<p>${l}</p>`).join("");
    await ChatMessage.create({ speaker: { alias: game.user.name }, content, flags: { [MODULE_ID]: { checkPrompt: true } } });
  }
}

export function checkPrompt() {
  const open = foundry.applications.instances?.get("sw25sa-check-prompt");
  if (open) return open.bringToFront?.() ?? open.render({ force: true });
  return new CheckPrompt().render({ force: true });
}

/** A GM button in the token controls, next to the system's Roll Request. */
export function registerPromptButton() {
  Hooks.on("getSceneControlButtons", (controls) => {
    const tools = controls?.tokens?.tools;
    if (!tools || !game.user.isGM) return;
    tools.sw25saCheckPrompt = {
      name: "sw25saCheckPrompt",
      title: "SW25SC.Prompt.Title",
      icon: "fa-solid fa-list-check",
      order: Object.keys(tools).length + 1,
      button: true,
      visible: true,
      onChange: () => checkPrompt(),
    };
  });
}
