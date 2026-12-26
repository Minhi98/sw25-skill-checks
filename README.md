# SW25+ Additions

A Foundry VTT v14 module for the **Sword World 2.5 Plus** system (`sw25-ru`), with additions to its character sheets:
- **Skill checks:** a single Check section with the 43 skill checks of the core rulebooks, grouped by ability. See below.
- **Work skills:** professional skills the player defines, as their own item type. See [Work skills](#work-skills).
- **Languages:** a button that adds the standard languages. See [Languages](#languages).
- **Combat Feats:** a slot on the Features tab for each adventurer level that grants a combat feat. See [Combat Feats](#combat-feats).
- **Check prompt:** a GM dialog that posts check buttons to chat for each player to roll for their own character, like PF2e's "Generate Check Prompt". See [Check prompt and check links](#check-prompt-and-check-links).

(The module's id is still `sw25-skill-checks`, so existing installs and links keep working.)

## Skill checks
Every row is a real **check item** on the character, the same kind the system uses for its own checks. So everything the system does with check items applies:
- **Bonuses:** effect and gear bonuses that name a check, like "+2 to Hide", and "all checks" modifiers.
- **Battle tab:** the ☆ puts the check in the Battle tab's Check card.
- **Rolls:** contests and chat cards work as usual.
- **Combat:** Initiative is rolled in combat, and Monster Knowledge at the start of a fight.

The module's card replaces the system's own Check list on the new character sheet. On the classic sheet, the card is added below the system's list.

### Adding the checks
A new character only has the system's default checks: Fortitude, Willpower, Initiative and Monster Knowledge.
Turn on the sheet's **edit mode** and click **Add missing skill checks** to add the rest.
- **Source:** checks come from the system's starter **Skill checks** compendium when it exists, so their names match what gear and effects look for. Otherwise they're built from the system's starter data, or from this module.
- **Repeats:** checks the character already has are never added twice, so the button is safe to click again.
- **+ New** adds a custom check. It goes under the ability set on it, or under **No ability**, and is shown in italics.

**Accuracy and Evasion** take their class from the Battle tab's **Attack Class** and **Evasion Class** (Battle tab → Setting). They follow it one way, and only when it changes: a class you pick on the check itself stays until the Battle tab's choice changes again, and the Battle tab is never changed from here. With no class chosen there, they're a straight roll.
**Death Check** uses Adventurer level. **Spellcasting** is listed for completeness; the Spells tab has the casting values for each school.

### Each row
| Column | What it does |
|---|---|
| **☆** | The item's own star. Starred checks show in the Battle tab's **Check** card. |
| **Check** | Click to roll. Hover for a one-line description, where the rules are (e.g. CR1 p102), the time required and any rule notes. A small `*` means the check has notes. |
| **🌲** | On checks a Ranger can do in natural environments only (Cartography, Disable Device, Listen, Notice, Search, Set Trap, Spot Traps), when the character has the Ranger class. Rolls the check with Ranger's level instead of the class in the dropdown, keeping everything else: Mod, effects and gear. Also added to those checks in the Battle tab. |
| **Class** | **— (straight roll)**, **Adventurer Level**, or one of the character's classes. New checks start on Adventurer Level for Swim, Jump, Climb (Adventurer), Strength, Detect, Death, Fortitude and Willpower, and on a straight roll for the rest. That includes Initiative and Monster Knowledge, which the system would give Scout and "Sage or Rider". Other classes have them too (a Tactician's Initiative, for one), so the sync button picks their class. A class the character doesn't have (e.g. "Sage" on a new character's Monster Knowledge) stays selectable, and rolls straight too. So does a class text the system reads but no dropdown offers, such as "Scout or Ranger" on an item dragged in from the starter compendium; it shows the level it takes, the highest of those classes. |
| **Base** | The item's value, as the system works it out, with every effect included. Click to roll. |
| **Mod** | The item's Mod, the same field as the Fortitude and Willpower boxes in the header. |
| **✎ / 🗑** | Open the check item. Delete it (edit mode only). |

When a class is **deleted**, its checks go back to their default: Adventurer Level for the Adventurer checks, a straight roll for the rest. When a class is **renamed**, its checks follow the new name.

### Views
The buttons at the top right of the card switch between two layouts. Each user's choice is remembered. In both, the checks in each group are listed A–Z.
- **By ability**: every check, grouped by Dexterity, Agility, Strength, Vitality, Intelligence and Spirit, then **No ability**.
- **By package**: the checks by their **Check Package**, the field on each check item (the item sheet calls Technique "Finesse"). Custom checks show up under theirs, and checks with no package are left out. The system also uses this field for package-wide bonuses.
  The 43 checks start in these packages. "Add missing skill checks" sets them, and existing checks without a package get theirs once, so a package you clear or change on the item sheet stays as you set it:
  - **Technique** (Dex): Conceal, Disable Device, Disguise, First Aid, Pickpocket, Set Trap
  - **Movement** (Agi): Acrobatics, Climb, Follow, Hide, Initiative, Riding, Tumble
  - **Observation** (Int): Danger Sense, Listen, Meteorology, Notice, Search, Spot Traps, Track
  - **Knowledge** (Int): Appraise, Cartography, Engineering, Herbology, Insight, Literature, Monster Knowledge, Pathology, Weakness

  Riding and Weakness come from the Rider's packages in CR3.

### Sync button
The **⟳** button (top right, in both views) sets each check's class:
- **Adventurer checks** (Swim, Jump, Climb (Adventurer), Strength, Detect, Death, Fortitude, Willpower): Adventurer Level, whatever the class descriptions say.
- **Accuracy and Evasion:** the Battle tab's Attack Class and Evasion Class, or a straight roll when none is chosen there.
- **Spellcasting:** the best wizard-type class, going by the class type set on the class item; a straight roll without one. The Spells tab still has the casting values for each school.
- **Evocation:** Alchemist, the only class that uses it; a straight roll without it.
- **Every other check:** the best class for it, the one with the highest Base, among the classes whose descriptions list it in their **Skill Packages**.

How the Skill Packages are read:
- These layouts are understood: "Technique: Conceal, Disable Device*, …" (Scout, Ranger), one check per line under "… Check Package" headings (CR3's Alchemist and Rider), and points with only checks on them, such as "• Initiative check" (Tactician) or "• Tumble, Riding". Reading stops at the next part of the description ("Special Resource:", "Note:", "Source:" and so on).
- A `*` entry (natural environments only, e.g. Ranger's Notice) is only used when no other class has that check.
- A package that needs something learned first, such as Rider Observation ("※Rider must learn stunt [Search Command]"), is skipped.
- Checks no class lists keep whatever you set, and checks not on the character yet are skipped. Mods and stars aren't touched. It's a one-off: click it again after levelling up or adding a class.

### Data
Everything is stored on the check items themselves: class (`system.checkskill`), Mod (`system.checkmod`), star (`system.bookmark`) and Check Package (`system.checkpackage`). Accuracy and Evasion also remember the last Battle tab class they followed (`flags.sw25-skill-checks.followed`).
The module tags the items it adds with `flags.sw25-skill-checks.key`. Other check items are recognised by name, in English, Russian and Japanese.
**No class = Straight Roll.** Without the right class, a check's class level counts as 0 and the ability bonus can't be added, so it's just 2d6 (plus Mod and effects).
"— (straight roll)" is stored as the class `—`, which names no class, so the system rolls it straight.
The system's own "-" (an empty class) would add the ability bonus, which the rules don't allow, so on characters the module turns it into `—`. That applies to new check items (+ New, dragged in, the defaults), to "-" saved from the item sheet, and to existing checks when an owner opens the sheet.

Upgrading from v0.8 or earlier: the class, Mod and star saved by the old version move onto the check items the first time an owner opens the sheet. Checks that aren't on the character yet get theirs when **Add missing skill checks** adds them.

## Work skills
Professional skills a player defines, like "Blacksmith" or "Waiter", rolled as **2d6 + level + ability**. Click **Work Skills** beside **Skill Checks** in the title of the Check tab's card. They are grouped by ability, and each row has the name, **Level**, **Base** (what is added to 2d6) and **Mod**. Level and Mod can be typed in the row; click the name or the Base to roll.
- **+ New** adds one and opens it. Its **Default Ability**, used when rolling the work skill itself, is set in the item's window.
- **Skills / Checks** (top right) switches between the work skills and their own checks. In **Checks**, each work skill is a category: click its name to roll the skill itself. Under it are its checks, with the **Ability**, **Base** and **Mod**. A check is 2d6 + the work skill's level + the ability + its own Mod. One that can be made with several abilities has a row for each; they share the Mod.
- **Adding checks:** the **+** in a category, or the **Checks** tab of the item's window, where you name them and tick the abilities each can use (none ticked = the Default Ability). The tab also lists the `@Check` links for the work skill and its checks, ready to copy. The checks are part of the item, so they come along when it's dragged from a compendium.
- **Effects:** the item has an Effects tab, like feats. An effect applies to the character while it is on. For a bonus that starts at a certain level, put that level in the effect's **From level** box: it applies by itself once the work skill reaches it, and stops if the level goes below it. Empty means always. Example keys, for an Excavator:
  - +1 to its Excavation check only: `system.effect.workskill.Excavator.Excavation`, Add, 1
  - +1 to the work skill and all its checks: `system.effect.workskill.Excavator.all`, Add, 1
  - +1 Accuracy with warhammers: `system.effect.weaponcathit.warhammer`, Add, 1
  The names must match exactly (full stops are left out); the Effects tab lists the keys, ready to copy. Work skills have their own keys, so a check that shares its name with a normal skill check doesn't share its bonuses.
- The system's effects on all checks, skill checks and action checks count too.
- They don't count as classes: no effect on Adventurer Level or experience.

Work skills are a new item type (`sw25-skill-checks.workskill`), so **restart Foundry** after updating to the first version that has them (v0.13.0). If the module is turned off, they are unavailable until it's on again.

## Languages
In the **Description** tab's language list, turn on the sheet's **edit mode** and click **Add standard languages**. It adds the ones the character doesn't have yet:

| Language | Speak | Read |
|---|---|---|
| Trade Common | ✓ (ticked) | ✓ (ticked) |
| Regional (region) (rename it to the region, e.g. "Regional (Lukis)") | ✓ | ✓ |
| Ancient Celestial | 🔒 | ✓ |
| Arcana | ✓ | ✓ |
| Magitech | ✓ | ✓ |
| Sylvan | ✓ | 🔒 |
| Daemonic | ✓ | 🔒 |
| Barbaric | ✓ | ✓ |

**Trade Common** comes spoken and read, because every character has it. The others start unticked.
New languages go after the ones already there, in the table's order. Languages added by v0.10.3 or earlier had no fixed order; the first time an owner opens the sheet they're put in order once (standard languages first, in the table's order, then the others). A list you've arranged yourself is left as it is.
Languages the character already has are recognised by name in English, Russian and Japanese, including the names other books use, such as "Arcane", "Abyssal" or "Barbarian". Any name starting with "Regional" counts as Regional. They aren't added twice.

### Blocked boxes
A **🔒** box is blocked: greyed out and can't be ticked, from the sheet, the item sheet or a dragged-in item. Ancient Celestial's Speak, and Sylvan's and Daemonic's Read, start blocked.
In edit mode every Speak / Read box has a small lock:
- **Closed lock:** click it to allow that box after all (an override, e.g. for a house rule).
- **Open lock:** click it to block that box. This is how a **custom language** gets "can't be spoken" or "can't be read". Blocking a ticked box unticks it.

The choice is saved on the language item (`flags.sw25-skill-checks.lang`). A box that was already ticked before the module blocked it is kept, and its lock opens, so nothing anyone ticked is cleared.

## Combat Feats
The Features tab gets a **Combat Feats** section at the top, above all the system's feature groups, with a slot for each adventurer level that grants a combat feat: **1, 3, 5, 7, 9, 11, 13 and 15**.
- **Drag a combat feat onto a slot** from a compendium, the Items sidebar, the Feats list on the sheet, or another slot. A feat from outside the character is added to it, already in that slot. One the character already has just moves there. If the slot was taken, the feat that was there goes back to the Feats list.
- A slotted feat **moves into its slot**: its row (star, tags, description and all) leaves the Feats list, so the Feats list only shows feats from other sources.
- A slot **above the character's adventurer level** is locked (🔒, greyed) and takes no drop. A feat already in it stays there, greyed, if the level goes down.
- **×**, or dragging the feat back onto the Feats list, takes it out of its slot. The feat stays on the sheet.
- The count next to the title shows filled slots out of the slots open at the current level.

Only combat feats (the system's Feats items) go in the slots. The slot is saved on the feat item (`flags.sw25-skill-checks.featSlot`).

## Check prompt and check links
**The prompt (GM).** Open it with the **list-check** button in the token controls, or from a macro:
```js
game.modules.get("sw25-skill-checks").api.checkPrompt();
```
- **Checks:** pick one or more: any of the 43 checks (grouped by ability), Adventurer Level + an ability, or a custom check or work skill that a player's character has. A check that comes in two abilities (Climb) adds both; remove the one you don't want.
- **Target number:** **Custom** takes one (12) or several (10/13/16, e.g. for Monster Knowledge): with several, the roll says how many it beat. **Guideline** picks one from the target-number guidelines for GMs (5 to 21, from "even someone without the class almost always succeeds" to "requires abilities, an applicable class, and even a bit of luck").
- **Modifier:** added to everyone's roll. **Custom** takes any number; **Guideline** picks a degree of advantage or disadvantage from the guidelines for GMs, e.g. "+1 (Slight advantage)" or "−4 (Overwhelming disadvantage)".
- **Natural environment** 🌲: for the checks a Ranger can make only outdoors (Listen, Search, Notice…), a character with Ranger rolls with it when that's higher.
- **Roll blind:** only the GM sees the results.
- **Message:** an optional title above the buttons.

**Post to chat** posts one button per check. The **Links** box shows the same as text: copy it into a journal and the buttons work there too.

**Hidden target numbers.** The module setting **Hide target numbers from players** (on by default):
- Players' buttons show the check without its TN; yours show the TN with a 🔒.
- Rolls leave the TN out (everyone sees them), but still say Success or Failure. With several TNs they say how many it beat, not which.
- It hides the number from view only: it's still in the link's text, so a player reading the message's data could find it.

**The buttons.** Clicking one rolls that check for the clicker's own character: the tokens they control, or else their assigned character. The roll is the check item's own: 2d6 + its Base (class, ability, Mod, effects and gear), then the prompt's modifier. 6-6 is an automatic success and 1-1 an automatic failure (the system's session tally counts it). A character without that check rolls it straight (2d6). The check is found by the module's key, so it works whatever language the item's name is in.

**Writing links by hand** (chat, journals; `@SWCheck[…]` from v0.12.0–v0.12.2 still works):
```
@Check[listen|tn:12]                       a check, by key or by name
@Check[adv:int|tn:14]                      Adventurer Level + an ability (dex agi str vit int mnd)
@Check[name:Alchemy Lore|tn:12]            a custom check, by its item name
@Check[work:Blacksmith|tn:12]                a work skill, by its name
@Check[work:Excavator::Excavation::int|tn:12]  one of its checks with an ability (left out: the best one)
@Check[search|tn:10/13/16|mod:-2|natural|secret]{Search the clearing}
```
`{…}` sets the button's text. Without it the button shows the check's name in the reader's language, and the TN.

## Install
In Foundry, open **Add-on Modules → Install Module**, paste one of these into **Manifest URL** and click **Install**:

- **Release** (stable, only what's been published as a release):
  ```
  https://github.com/Minhi98/sw25-skill-checks/releases/latest/download/module.json
  ```
- **Dev** (straight from `main`, whatever was last pushed):
  ```
  https://raw.githubusercontent.com/Minhi98/sw25-skill-checks/main/module.json
  ```

Then enable **SW25+ Additions** in your world's **Manage Modules**.
Foundry only offers an **Update** when the `version` in the manifest is higher than the installed one. For the dev link, that means bumping `version` in `module.json` when you push a change you want to pick up.
Each install stays on its own link: a dev install keeps updating from `main`, and a release install from the releases. To switch, uninstall and install again with the other link.

## Releasing a new version
1. Commit your changes and push them to `main`.
2. On GitHub, go to **Releases → Draft a new release**. Create a new tag such as `v0.3.2` and click **Publish release**.
3. The **Release** workflow (`.github/workflows/release.yml`) does the rest:
   - sets `version` in `module.json` to the tag (without the `v`), and points `manifest` and `download` at the releases (the `module.json` on `main` points at `main` itself: that's the dev link);
   - zips the module and attaches `module.json` and `module.zip` to the release.

   You don't need to edit the version in `module.json` by hand. The **Actions** tab shows the workflow's progress.

## Translating
Every string is in `lang/en.json` under `SW25SC`. Copy it to `ru.json` / `ja.json` / `ko.json`, translate it, and add the file to `languages` in `module.json`.
Ability names and "Adventurer Level" come from the system's own translations.
