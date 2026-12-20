/**
 * The Sword World 2.5 skill checks, grouped by the ability they use.
 *
 * key      – stable id, used for the actor flag and the lang key (SW25SC.Check.<key>)
 * ability  – sw25-ru ability key: dex | agi | str | vit | int | mnd (Spirit)
 * classes  – which class (or Adventurer level) normally applies; shown as a hint only
 * notes    – footnote markers from the rulebook table (see SW25SC.Note.*)
 * adv      – true when the check always uses Adventurer level (pre-selected for new characters)
 */
export const ABILITIES = [
  { key: "dex", label: "SW25.Ability.Dex.long" },
  { key: "agi", label: "SW25.Ability.Agi.long" },
  { key: "str", label: "SW25.Ability.Str.long" },
  { key: "vit", label: "SW25.Ability.Vit.long" },
  { key: "int", label: "SW25.Ability.Int.long" },
  { key: "mnd", label: "SW25.Ability.Mnd.long" },
];

/*
 * Left out because the sw25-ru sheet already rolls them:
 *   Fortitude, Willpower, Initiative, Monster Knowledge – default check items on every character
 *   Evasion, Accuracy – Battle tab;  Death – death check button;  Spellcasting – casting values
 */
export const CHECKS = [
  // Dexterity
  { key: "conceal", ability: "dex", classes: "Scout, Ranger" },
  { key: "firstAid", ability: "dex", classes: "Ranger" },
  { key: "disableDevice", ability: "dex", classes: "Scout, Ranger", notes: ["natural", "tools"] },
  { key: "pickpocket", ability: "dex", classes: "Scout" },
  { key: "disguise", ability: "dex", classes: "Scout", notes: ["disguise"] },
  { key: "setTrap", ability: "dex", classes: "Scout, Ranger", notes: ["natural", "tools"] },

  // Agility
  { key: "tumble", ability: "agi", classes: "Scout, Ranger" },
  { key: "hide", ability: "agi", classes: "Scout, Ranger" },
  { key: "acrobatics", ability: "agi", classes: "Scout, Ranger", notes: ["tools"] },
  { key: "riding", ability: "agi", classes: "Rider" },
  { key: "swim", ability: "agi", classes: "Adventurer", adv: true },
  { key: "jump", ability: "agi", classes: "Adventurer", adv: true, notes: ["tn10"] },
  { key: "climbAgi", ability: "agi", classes: "Scout, Ranger", notes: ["tn10"] },
  { key: "follow", ability: "agi", classes: "Scout, Ranger", notes: ["metal"] },

  // Strength
  { key: "climbStr", ability: "str", classes: "Adventurer", adv: true, notes: ["tn10"] },
  { key: "strength", ability: "str", classes: "Adventurer", adv: true },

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
  { key: "herbology", ability: "int", classes: "Sage, Rider, Alchemist" },
  { key: "spotTraps", ability: "int", classes: "Scout, Ranger", notes: ["natural"] },

  // Spirit
  { key: "performance", ability: "mnd", classes: "Bard" },

];
