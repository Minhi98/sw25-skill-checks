/**
 * The check prompt: a GM dialog that posts check links (@SWCheck, see checklinks.mjs) to chat,
 * for every player to click and roll for their own character.
 *
 * Open it from the token controls (GM), or from a macro:
 *   game.modules.get("sw25-skill-checks").api.checkPrompt();
 *
 * Pick one or more checks (the 43 checks, Adventurer Level + an ability, or a custom check
 * that a party character has), a target number (or several), a modifier, and whether it is a
 * natural environment or rolled blind. The preview shows the links, ready to copy into a journal.
 */
import { ABILITIES, CHECKS } from "./checks-data.mjs";
import { MODULE_ID, mapItems, norm } from "./items.mjs";
import { checkLabel, isNaturalCheck, parseTN, specText } from "./checklinks.mjs";

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));
const loc = (k) => game.i18n.localize(k);
const byName = (a, b) => a.label.localeCompare(b.label, game.i18n.lang);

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
  if (customs.size) groups.push({ group: loc("SW25SC.Prompt.Custom"), items: [...customs.values()].sort(byName) });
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
      <div class="form-group">
        <label>${esc(loc("SW25SC.Prompt.TN"))}</label>
        <input type="text" name="tn" inputmode="numeric" placeholder="${esc(loc("SW25SC.Prompt.TNHint"))}">
      </div>
      <div class="form-group">
        <label>${esc(loc("SW25SC.Prompt.Mod"))}</label>
        <input type="number" name="mod" step="1" placeholder="0">
      </div>
      <div class="form-group">
        <label><i class="fa-solid fa-tree"></i> ${esc(loc("SW25SC.Prompt.Natural"))}</label>
        <div class="form-fields"><input type="checkbox" name="natural"></div>
        <p class="hint">${esc(loc("SW25SC.Prompt.NaturalHint"))}</p>
      </div>
      <div class="form-group">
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
      if (add.value && !this.#picked.includes(add.value)) this.#picked.push(add.value);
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
    content.addEventListener("input", () => this.#refresh());
    this.#refresh();
  }

  /** The form's settings (other than the checks). */
  #settings() {
    const f = this.element;
    return {
      tn: parseTN(f.querySelector('[name="tn"]').value),
      mod: Math.trunc(Number(f.querySelector('[name="mod"]').value) || 0),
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
    const links = this.#links();
    if (!links.length) return;
    const title = this.element.querySelector('[name="title"]').value.trim();
    const content = (title ? `<h3 class="sw25sa-prompt-title">${esc(title)}</h3>` : "") + links.map((l) => `<p>${l}</p>`).join("");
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
