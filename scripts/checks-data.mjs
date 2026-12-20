/**
 * The Sword World 2.5 skill checks, grouped by the ability they use.
 *
 * key      – stable id, used for the actor flag and the lang key (SW25SC.Check.<key>)
 * ability  – sw25-ru ability key: dex | agi | str | vit | int | mnd (Spirit)
 * classes  – which class (or Adventurer level) normally applies; shown as a hint only
 * notes    – footnote markers from the rulebook table (see SW25SC.Note.*)
 * adv      – true when the check always uses Adventurer level (pre-selected for new characters)
 * dup      – the sw25-ru sheet already rolls this check; shown only while the
 *            "Add Duplicate Skills" setting is on (the default). The value says where the system has it:
 *              item   – a default check item on every character (Check tab)
 *              battle – the Battle tab
 *              button – the death check button
 *              magic  – the casting values
 */
export const ABILITIES = [
  { key: "dex", label: "SW25.Ability.Dex.long" },
  { key: "agi", label: "SW25.Ability.Agi.long" },
  { key: "str", label: "SW25.Ability.Str.long" },
  { key: "vit", label: "SW25.Ability.Vit.long" },
  { key: "int", label: "SW25.Ability.Int.long" },
  { key: "mnd", label: "SW25.Ability.Mnd.long" },
];

export const CHECKS = [
  // Dexterity
  { key: "conceal", ability: "dex", classes: "Scout, Ranger" },
  { key: "firstAid", ability: "dex", classes: "Ranger" },
  { key: "disableDevice", ability: "dex", classes: "Scout, Ranger", notes: ["natural", "tools"] },
  { key: "pickpocket", ability: "dex", classes: "Scout" },
  { key: "disguise", ability: "dex", classes: "Scout", notes: ["disguise"] },
  { key: "accuracy", ability: "dex", classes: "Warrior-type class", dup: "battle" },
  { key: "setTrap", ability: "dex", classes: "Scout, Ranger", notes: ["natural", "tools"] },

  // Agility
  { key: "tumble", ability: "agi", classes: "Scout, Ranger" },
  { key: "hide", ability: "agi", classes: "Scout, Ranger" },
  { key: "evasion", ability: "agi", classes: "Fighter, Grappler, Fencer, Battle Dancer", dup: "battle" },
  { key: "acrobatics", ability: "agi", classes: "Scout, Ranger", notes: ["tools"] },
  { key: "riding", ability: "agi", classes: "Rider" },
  { key: "swim", ability: "agi", classes: "Adventurer", adv: true },
  { key: "initiative", ability: "agi", classes: "Scout, Tactician", dup: "item" },
  { key: "jump", ability: "agi", classes: "Adventurer", adv: true, notes: ["tn10"] },
  { key: "climbAgi", ability: "agi", classes: "Scout, Ranger", notes: ["tn10"] },
  { key: "follow", ability: "agi", classes: "Scout, Ranger", notes: ["metal"] },

  // Strength
  { key: "climbStr", ability: "str", classes: "Adventurer", adv: true, notes: ["tn10"] },
  { key: "strength", ability: "str", classes: "Adventurer", adv: true },

  // Vitality
  { key: "death", ability: "vit", classes: "Adventurer", adv: true, dup: "button" },
  { key: "fortitude", ability: "vit", classes: "Adventurer", adv: true, dup: "item" },

  // Intelligence
  { key: "track", ability: "int", classes: "Scout, Ranger" },
  { key: "notice", ability: "int", classes: "Scout, Ranger", notes: ["natural"] },
  { key: "investigation", ability: "int", classes: "Any class" },
  { key: "listen", ability: "int", classes: "Scout, Ranger" },
  { key: "dangerSense", ability: "int", classes: "Scout, Ranger" },
  { key: "insight", ability: "int", classes: "Sage, Alchemist" },
  { key: "weakness", ability: "int", classes: "Rider" },
  { key: "detect", ability: "int", classes: "Adventurer", adv: true },
  { key: "banish", ability: "int", classes: "Warlock" },
  { key: "search", ability: "int", classes: "Scout, Ranger, Geomancer", notes: ["natural"] },
  { key: "cartography", ability: "int", classes: "Scout, Ranger, Sage, Rider" },
  { key: "meteorology", ability: "int", classes: "Scout, Ranger, Geomancer" },
  { key: "pathology", ability: "int", classes: "Sage, Ranger" },
  { key: "evocation", ability: "int", classes: "Alchemist" },
  { key: "literature", ability: "int", classes: "Sage, Alchemist" },
  { key: "engineering", ability: "int", classes: "Sage" },
  { key: "appraise", ability: "int", classes: "Scout, Sage" },
  { key: "spellcasting", ability: "int", classes: "Wizard-type class", notes: ["armor"], dup: "magic" },
  { key: "monsterKnowledge", ability: "int", classes: "Sage, Rider", notes: ["rider"], dup: "item" },
  { key: "herbology", ability: "int", classes: "Sage, Rider, Alchemist" },
  { key: "spotTraps", ability: "int", classes: "Scout, Ranger", notes: ["natural"] },

  // Spirit
  { key: "performance", ability: "mnd", classes: "Bard" },
  { key: "willpower", ability: "mnd", classes: "Adventurer", adv: true, dup: "item" },
];

/**
 * Check packages, for the "By package" view. Each package uses one ability.
 * checks      – the package's skills, in rulebook order
 * specialized – its specialized checks; marked ◆. Ones not in `checks` are listed after them.
 */
export const PACKAGES = [
  {
    key: "technique",
    ability: "dex",
    checks: ["conceal", "firstAid", "disableDevice", "pickpocket", "disguise", "setTrap"],
    specialized: ["disableDevice"],
  },
  {
    key: "movement",
    ability: "agi",
    checks: ["tumble", "hide", "acrobatics", "climbAgi", "follow"],
    specialized: ["hide", "acrobatics", "initiative"],
  },
  {
    key: "observation",
    ability: "int",
    checks: ["track", "notice", "listen", "dangerSense", "search", "meteorology", "spotTraps"],
    specialized: ["search", "listen"],
  },
  {
    key: "knowledge",
    ability: "int",
    checks: ["insight", "cartography", "appraise", "pathology", "literature", "engineering", "herbology"],
    specialized: ["appraise", "monsterKnowledge"],
  },
];
