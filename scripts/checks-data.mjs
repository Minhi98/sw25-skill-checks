/**
 * The 43 Sword World 2.5 skill checks of the core rulebooks, grouped by the ability they use.
 * Each one is a check item on the character; the sheet lists them A–Z by name within each
 * group, so the order here doesn't matter.
 *
 * key      – stable id, used for the actor flag and the lang key (SW25SC.Check.<key>)
 * ability  – sw25-ru ability key: dex | agi | str | vit | int | mnd (Spirit)
 * classes  – which class (or Adventurer level) normally applies; reference only, not shown
 * notes    – footnote markers from the rulebook table (see SW25SC.Note.*)
 * adv      – true when the check always uses Adventurer level (pre-selected for new characters)
 * ref      – where the full rules are ("CR1 p102"), shown in the tooltip
 * time     – time required, a SW25SC.Time key: instant | round | minute | tenMinutes | hour | minuteOrRound
 * follows  – the actor field whose class this check takes when it changes (the Battle tab's
 *            Attack Class / Evasion Class): attackskill | dodgeskill
 * syncType  – the sync button takes the best class of this system class type (skilltype), else a
 *            straight roll. Spellcasting: "magicuserskill", the wizard-type classes
 * syncClass – the only class that uses this check: the sync button takes it, else a straight
 *            roll, whatever other class descriptions say (Evocation: Alchemist)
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
  { key: "conceal", ability: "dex", classes: "Scout, Ranger", ref: "CR1 p102", time: "minute" },
  { key: "firstAid", ability: "dex", classes: "Ranger", ref: "CR1 p102", time: "tenMinutes" },
  { key: "disableDevice", ability: "dex", classes: "Scout, Ranger", notes: ["natural", "tools"], ref: "CR1 p102", time: "minute" },
  { key: "pickpocket", ability: "dex", classes: "Scout", ref: "CR1 p102", time: "round" },
  { key: "disguise", ability: "dex", classes: "Scout", notes: ["disguise"], ref: "CR1 p102", time: "tenMinutes" },
  { key: "accuracy", ability: "dex", classes: "Warrior-type class", follows: "attackskill", notes: ["followsAttack"], ref: "CR1 p102", time: "instant" },
  { key: "setTrap", ability: "dex", classes: "Scout, Ranger", notes: ["natural", "tools"], ref: "CR1 p102", time: "tenMinutes" },

  // Agility
  { key: "tumble", ability: "agi", classes: "Scout, Ranger", notes: ["metal"], ref: "CR1 p104", time: "instant" },
  { key: "hide", ability: "agi", classes: "Scout, Ranger", notes: ["metal"], ref: "CR1 p104", time: "minute" },
  { key: "evasion", ability: "agi", classes: "Fighter, Grappler, Fencer, Battle Dancer", follows: "dodgeskill", notes: ["followsEvasion"], ref: "CR1 p104", time: "instant" },
  { key: "acrobatics", ability: "agi", classes: "Scout, Ranger", notes: ["metal"], ref: "CR1 p104", time: "minute" },
  { key: "riding", ability: "agi", classes: "Rider", ref: "CR3 p82", time: "minute" },
  { key: "swim", ability: "agi", classes: "Adventurer", adv: true, ref: "CR2 p40", time: "minuteOrRound" },
  { key: "initiative", ability: "agi", classes: "Scout, Tactician", ref: "CR1 p104", time: "instant" },
  { key: "jump", ability: "agi", classes: "Adventurer", adv: true, notes: ["tn10"], ref: "CR1 p104", time: "round" },
  { key: "climbAgi", ability: "agi", classes: "Scout, Ranger", notes: ["tn10"], ref: "CR1 p104, p111", time: "minute" },
  { key: "follow", ability: "agi", classes: "Scout, Ranger", notes: ["metal"], ref: "CR1 p104", time: "tenMinutes" },

  // Strength
  { key: "climbStr", ability: "str", classes: "Adventurer", adv: true, notes: ["tn10"], ref: "CR1 p111", time: "minute" },
  { key: "strength", ability: "str", classes: "Adventurer", adv: true, ref: "CR1 p111", time: "round" },

  // Vitality
  { key: "death", ability: "vit", classes: "Adventurer", adv: true, ref: "CR1 p110", time: "instant" },
  { key: "fortitude", ability: "vit", classes: "Adventurer", adv: true, ref: "CR1 p110", time: "instant" },

  // Intelligence
  { key: "track", ability: "int", classes: "Scout, Ranger", ref: "CR1 p106", time: "minute" },
  { key: "notice", ability: "int", classes: "Scout, Ranger", notes: ["natural"], ref: "CR1 p106", time: "instant" },
  { key: "investigation", ability: "int", classes: "Any class", ref: "CR2 p40", time: "hour" },
  { key: "listen", ability: "int", classes: "Scout, Ranger", notes: ["natural"], ref: "CR1 p106", time: "round" },
  { key: "dangerSense", ability: "int", classes: "Scout, Ranger", ref: "CR1 p106", time: "instant" },
  { key: "insight", ability: "int", classes: "Sage, Alchemist", ref: "CR1 p106", time: "instant" },
  { key: "weakness", ability: "int", classes: "Rider", ref: "CR3 p82", time: "instant" },
  { key: "detect", ability: "int", classes: "Adventurer", adv: true, ref: "CR1 p106", time: "round" },
  { key: "search", ability: "int", classes: "Scout, Ranger, Geomancer", notes: ["natural"], ref: "CR1 p106", time: "tenMinutes" },
  { key: "cartography", ability: "int", classes: "Scout, Ranger, Sage, Rider", notes: ["natural"], ref: "CR1 p106", time: "tenMinutes" },
  { key: "meteorology", ability: "int", classes: "Scout, Ranger, Geomancer", ref: "CR1 p106", time: "minute" },
  { key: "pathology", ability: "int", classes: "Sage, Ranger", ref: "CR1 p106", time: "tenMinutes" },
  { key: "evocation", ability: "int", classes: "Alchemist", syncClass: "Alchemist", ref: "CR3 p82", time: "instant" },
  { key: "literature", ability: "int", classes: "Sage, Alchemist", ref: "CR1 p106", time: "tenMinutes" },
  { key: "engineering", ability: "int", classes: "Sage", ref: "CR1 p106", time: "tenMinutes" },
  { key: "appraise", ability: "int", classes: "Scout, Sage", ref: "CR1 p106", time: "tenMinutes" },
  { key: "spellcasting", ability: "int", classes: "Wizard-type class", syncType: "magicuserskill", notes: ["armor"], ref: "CR1 p106", time: "instant" },
  { key: "monsterKnowledge", ability: "int", classes: "Sage, Rider", notes: ["rider"], ref: "CR1 p106", time: "instant" },
  { key: "herbology", ability: "int", classes: "Sage, Rider, Alchemist", ref: "CR1 p106", time: "minute" },
  { key: "spotTraps", ability: "int", classes: "Scout, Ranger", notes: ["natural"], ref: "CR1 p106", time: "instant" },

  // Spirit
  { key: "performance", ability: "mnd", classes: "Bard", ref: "CR2 p40", time: "instant" },
  { key: "willpower", ability: "mnd", classes: "Adventurer", adv: true, ref: "CR1 p110", time: "instant" },
];

/**
 * Check packages, for the "By package" view.
 * system – the value of the check item's own Check Package field (system.checkpackage);
 *          the view groups the items by that field, custom checks included
 * checks – the package each of the 43 checks starts in: "Add missing skill checks" fills it
 *          in, and so does the first visit for existing checks that have none yet. Riding
 *          (Movement) and Weakness (Knowledge) come from the Rider's packages in CR3.
 */
export const PACKAGES = [
  { key: "technique", ability: "dex", system: "fine", checks: ["conceal", "firstAid", "disableDevice", "pickpocket", "disguise", "setTrap"] },
  { key: "movement", ability: "agi", system: "move", checks: ["tumble", "hide", "acrobatics", "climbAgi", "follow", "initiative", "riding"] },
  { key: "observation", ability: "int", system: "obse", checks: ["track", "notice", "listen", "dangerSense", "search", "meteorology", "spotTraps"] },
  {
    key: "knowledge",
    ability: "int",
    system: "know",
    checks: ["insight", "cartography", "appraise", "pathology", "literature", "engineering", "herbology", "monsterKnowledge", "weakness"],
  },
];

/**
 * The English names of the check items in the system's starter "Skill checks" compendium.
 * Check items are matched to the checks above by name (these, the names in the system's
 * starter data in every language, and the names in this module's language files).
 */
export const ITEM_NAMES_EN = {
  conceal: "Conceal", firstAid: "First Aid", disableDevice: "Disable Device", pickpocket: "Pickpocket",
  disguise: "Disguise", accuracy: "Accuracy", setTrap: "Set Trap",
  tumble: "Tumble", hide: "Hide", evasion: "Evasion", acrobatics: "Acrobatics", riding: "Riding", swim: "Swim",
  initiative: "Initiative", jump: "Jump", climbAgi: "Climb (Scout or Ranger)", follow: "Follow",
  climbStr: "Climb (Adventurer)", strength: "Strength Check",
  death: "Death Check", fortitude: "Fortitude",
  track: "Track", notice: "Notice", investigation: "Investigation", listen: "Listen", dangerSense: "Danger Sense",
  insight: "Insight", weakness: "Weakness", detect: "Detect", search: "Search", cartography: "Cartography",
  meteorology: "Meteorology", pathology: "Pathology", evocation: "Evocation", literature: "Literature",
  engineering: "Engineering", appraise: "Appraise", spellcasting: "Spellcasting", monsterKnowledge: "Monster Knowledge",
  herbology: "Herbology", spotTraps: "Spot Trap",
  performance: "Performance", willpower: "Willpower",
};
