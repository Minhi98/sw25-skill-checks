# SW2.5 Skill Checks

A Foundry VTT v14 module for the **Sword World 2.5 Plus** system (`sw25-ru`).
It adds the Sword World 2.5 skill checks to the **Check** tab of character sheets, grouped by ability.

It also lists the checks the system already rolls, marked with a ⧉ icon:
- **Default check items:** Fortitude, Willpower, Initiative, Monster Knowledge.
- **Elsewhere on the sheet:** Evasion and Accuracy (Battle tab), Death (death check button), Spellcasting (casting values).

To hide them, turn off **Add Duplicate Skills** in the module settings (it's on by default).

Each row has:

| Column | What it does |
|---|---|
| **☆** | Shows the check in the Battle tab's **Check** card, next to the system's starred checks. Click again (or the × in the Battle tab) to remove it. |
| **Check** | Click to roll. Hover for a one-line description, where the rules are (e.g. CR1 p102), the time required and any rule notes (−4 without Scout's Tools, Ranger only in natural environments, and so on). A small `*` means the check has notes. |
| **Class** | One of the character's classes, **Adventurer Level**, or **— (plain 2d6)**. Swim, Jump, Climb (Str), Strength and Detect start on Adventurer Level. Everything else starts on plain 2d6. |
| **🌲** | Only on checks a Ranger can do in natural environments only (Disable Device, Set Trap, Notice, Listen, Search, Cartography, Spot Traps), and only when the character has the Ranger class. Rolls the check with Ranger's level (+ the row's Mod) instead of the class picked in the dropdown. Also shown on those checks in the Battle tab. |
| **Base** | Class level + ability bonus + your modifier. These are the same numbers as the system's Class table, so level-ups and effects carry over automatically. Click to roll. |
| **Mod** | A free modifier for that check. |

Rolls use the system's own roll handler, so they produce the system's usual chat card.

## Views
The buttons at the top right of the card switch between two layouts. Each user's choice is remembered. In both, the checks in each group are listed A–Z.
- **By ability**: every check, grouped by Dexterity, Agility, Strength, Vitality, Intelligence and Spirit.
- **By package**: only the four check packages.
  - **Technique** (Dex): Conceal, Disable Device, Disguise, First Aid, Pickpocket, Set Trap
  - **Movement** (Agi): Acrobatics, Climb, Follow, Hide, Initiative, Riding, Tumble
  - **Observation** (Int): Danger Sense, Listen, Meteorology, Notice, Search, Spot Traps, Track
  - **Knowledge** (Int): Appraise, Cartography, Engineering, Herbology, Insight, Literature, Monster Knowledge, Pathology, Weakness

  Riding and Weakness come from the Rider's packages in CR3. Initiative and Monster Knowledge are duplicates of system checks, so they only appear while **Add Duplicate Skills** is on.

  The **⟳** button (By package view only) reads the **Skill Packages** in the descriptions of the character's classes and sets each check it finds to the best class for it, the one with the highest Base.
  - Both layouts are understood: "Technique: Conceal, Disable Device*, …" (Scout, Ranger) and one check per line under "… Check Package" headings (CR3's Alchemist and Rider).
  - A `*` entry (natural environments only, e.g. Ranger's Notice) is only used when no other class has that check.
  - A package that needs something learned first, such as Rider Observation ("※Rider must learn stunt [Search Command]"), is skipped.
  - Checks no class lists keep whatever you set. Mods and stars aren't touched. It's a one-off: click it again after levelling up or adding a class.
  Checks outside the packages (Swim, Jump, Strength, Detect and so on) are only in the By ability view.

## Battle tab
Starred skill checks appear in the Battle tab's **Check** card, after the system's starred checks, with the same roll button.
When the same name appears twice in that card, both get a note in brackets saying where each comes from, for example **Fortitude (Check)** and **Fortitude (Skill Check)**.
The two Climb checks are told apart by ability instead: **Climb (Agility)** and **Climb (Strength)**.
Duplicates stay out of the Battle tab while **Add Duplicate Skills** is off, even if starred.

## Settings (per user)
- **Add Duplicate Skills** (on by default): also lists the checks the system already rolls (see above).
- **Where the list goes**: as its own card below the Check section (default), or inside the Check section.

## Data
The choices are saved on each actor in
`flags.sw25-skill-checks.checks.<key> = { skill: "<skill item id>" | "adv" | "none", mod: <number>, star: <boolean> }`.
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
