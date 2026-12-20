# SW2.5 Skill Checks

A Foundry VTT v14 module for the **Sword World 2.5 Plus** system (`sw25-ru`).
It adds the Sword World 2.5 skill checks to the **Check** tab of character sheets, grouped by ability.

Checks the system already rolls are left out:
- **Default check items:** Fortitude, Willpower, Initiative, Monster Knowledge.
- **Elsewhere on the sheet:** Evasion and Accuracy (Battle tab), Death (death check button), Spellcasting (casting values).

To bring any of them back, restore its line in `scripts/checks-data.mjs` and its name and description in `lang/en.json`.

Each row has:

| Column | What it does |
|---|---|
| **Check** | Click to roll. Hover to see what the check does, which class usually has it, and any rule notes (−4 without Scout's Tools, Ranger only in natural environments, and so on). A small `*` means the check has notes. |
| **Class** | One of the character's classes, **Adventurer Level**, or **— (plain 2d6)**. Swim, Jump, Climb (Str), Strength and Detect start on Adventurer Level. Everything else starts on plain 2d6. |
| **Base** | Class level + ability bonus + your modifier. These are the same numbers as the system's Class table, so level-ups and effects carry over automatically. Click to roll. |
| **Mod** | A free modifier for that check. |

Rolls use the system's own roll handler, so they produce the system's usual chat card.

## Settings (per user)
- **Show only assigned checks**: hides checks set to plain 2d6. The filter button on the card toggles it too.
- **Where the list goes**: as its own card below the Check section (default), or inside the Check section.

The chevron on the card collapses it.

## Data
The choices are saved on each actor in
`flags.sw25-skill-checks.checks.<key> = { skill: "<skill item id>" | "adv" | "none", mod: <number> }`.
Nothing is created or changed in the actor's items.

## Install
In Foundry, open **Add-on Modules → Install Module**, paste this into **Manifest URL** and click **Install**:

```
https://github.com/Minhi98/sw25-skill-checks/releases/latest/download/module.json
```

Then enable **SW2.5 Skill Checks** in your world's **Manage Modules**. Foundry shows an **Update** button whenever there is a newer release.

## Releasing a new version
1. Commit your changes and push them to `main`.
2. On GitHub, go to **Releases → Draft a new release**. Create a new tag such as `v0.3.2` and click **Publish release**.
3. The **Release** workflow (`.github/workflows/release.yml`) does the rest:
   - sets `version` in `module.json` to the tag (without the `v`), and points `download` at this release;
   - zips the module and attaches `module.json` and `module.zip` to the release.

   You don't need to edit the version in `module.json` by hand. The **Actions** tab shows the workflow's progress.

## Translating
Every string is in `lang/en.json` under `SW25SC`. Copy it to `ru.json` / `ja.json` / `ko.json`, translate it, and add the file to `languages` in `module.json`.
Ability names and "Adventurer Level" come from the system's own translations.
