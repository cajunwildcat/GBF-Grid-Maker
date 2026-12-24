const omegaMods = { "Ironflame's": "Fire", "Oceansoul's": "Water", "Lifetree's": "Earth", "Stormwyrm's": "Wind", "Knightcode's": "Light", "Mistfall's": "Dark" };
const optimusMods = { "Fire's": { element: "Fire", size: "small" }, "Water's": { element: "Water", size: "small" }, "Earth's": { element: "Earth", size: "small" }, "Wind's": { element: "Wind", size: "small" }, "Light's": { element: "Light", size: "small" }, "Dark's": { element: "Dark", size: "small" }, "Hellfire's": { element: "Fire", size: "medium" }, "Tsunami's": { element: "Water", size: "medium" }, "Mountain's": { element: "Earth", size: "medium" }, "Whirlwind's": { element: "Wind", size: "medium" }, "Thunder's": { element: "Light", size: "medium" }, "Hatred's": { element: "Dark", size: "medium" }, "Inferno's": { element: "Fire", size: "big" }, "Hoarfrost's": { element: "Water", size: "big" }, "Terra's": { element: "Earth", size: "big" }, "Ventosus's": { element: "Wind", size: "big" }, "Zion's": { element: "Light", size: "big" }, "Oblivion's": { element: "Dark", size: "big" } };
const odiousMods = {"Taboo Doomfire's": "Fire", "Taboo Allowater's": "Water", "Taboo Famishgold's": "Earth", "Taboo Dreadwind's": "Wind", "Taboo Banelight's": "Light", "Taboo Netherfell's": "Dark" }
const unboostedMods = {
    "Blaze's": "Fire", "Snowfall's": "Water", "Ridge's": "Earth", "Tranquility's": "Wind", "Glimmer's": "Light", "Purgatory's": "Dark",
    "Scarlet": "Fire", "Cobalt": "Water", "Amber": "Earth", "Jade": "Wind", "Golden": "Light", "Graphite": "Dark",
    // Supremacy (Xeno and Exo weapons); "True" may precede these prefixes
    "Dreadflame's": "Fire", "Glacial": "Water", "Adjudicator's": "Earth", "Horseman's": "Wind", "Solaris's": "Light", "Phantom's": "Dark",
    // Sovereign (Astral weapons)
    "Heliacal": "Fire", "Verglas": "Water", "Evergreen": "Earth", "Verdant": "Wind", "Radiant": "Light", "Slaughterous": "Dark"
};
// Standardized event weapons (from Rocket Launcher on): skill 1 is "<size word> <element word>", an unboostable EX skill.
const eventWeaponElements = { Blaze: "fire", Flood: "water", Grounds: "earth", Gale: "wind", Shine: "light", Shadow: "dark" };
const vivificationMods = {
    "Iron's": "Ironflame's", "Ocean's": "Oceansoul's", "Life's": "Lifetree's",
    "Storm's": "Stormwyrm's", "Knight's": "Knightcode's", "Mist's": "Mistfall's"
};
// Skills that count weapons use the equipped grid weapons (calcData.weaps, including the extra slots), each entry
// { slot, id, type, skills } with its active skills. countWeapons counts the weapons that satisfy predicate(weapon).
function countWeapons(weapons, predicate) {
    return weapons.filter(predicate).length;
}
// Predicate: the weapon has an active skill starting with the prefix, e.g. "Ironflame's" or "Taboo Doomfire's".
const hasSkillWithPrefix = prefix => weapon => weapon.skills.some(skill => skill.name.startsWith(`${prefix} `));
// Predicate: the weapon is of the given type (compared case-insensitively).
const isWeaponType = type => weapon => weapon.type?.toLowerCase() === type.toLowerCase();
function sourceWeapon(weapons, weaponSlot) {
    const source = weapons.find(weapon => weapon.slot === weaponSlot);
    if (!source) throw new Error(`Missing weapon in slot ${weaponSlot} for a weapon count calculation.`);
    return source;
}
// Weapons sharing the source weapon's type (Voltage, Wrath, Convergence).
function weaponTypeCount(weapons, weaponSlot) {
    return countWeapons(weapons, isWeaponType(sourceWeapon(weapons, weaponSlot).type));
}
// Resonator: any three equipped weapons share an ID.
function hasTripleWeapon(weapons) {
    return weapons.some(weapon => countWeapons(weapons, other => other.id === weapon.id) >= 3);
}
// Trituration: 23 Omega ATK (max 46 per copy, before aura boosts) per equipped Militis weapon, only as the mainhand, or as
// the auxiliary weapon (wp1) when the MC's auxiliary class can use its type and the mainhand shares its element.
function triturationValue({ weapons, weaponSlot, mc }) {
    const source = sourceWeapon(weapons, weaponSlot);
    const mainhand = weapons.find(weapon => weapon.slot === "mh");
    const active = weaponSlot === "mh" || (weaponSlot === "wp1" && mc?.auxiliary && mc.weaponTypes.includes(source.type?.toLowerCase())
        && mainhand?.element?.toLowerCase() === source.element?.toLowerCase());
    return active ? Math.min(46, 23 * countWeapons(weapons, weapon => weapon.series === "militis")) : 0;
}
const tabooValue = rate => ({ weapons, tabooPrefix }) => rate * countWeapons(weapons, hasSkillWithPrefix(tabooPrefix));
function voltageValue(rate) {
    return ({ weapons, weaponSlot }) => rate * weaponTypeCount(weapons, weaponSlot);
}
function weaponTypeValue(rate, cap = Number.POSITIVE_INFINITY) {
    return ({ weapons, weaponSlot }) => rate * Math.min(weaponTypeCount(weapons, weaponSlot), cap);
}
function convergenceValue(value) {
    return ({ weapons, weaponSlot }) => weaponTypeCount(weapons, weaponSlot) >= 4 ? value : 0;
}
// exMight and hp are [SL10, SL15, SL20]; extra stats are keyed by stat name; extraFn adds a per-level stat
function ultimaFirstSkill(exMight, hp, extra = {}, extraFn) {
    const result = {};
    [10, 15, 20].forEach((sl, i) => {
        result[sl] = [
            { value: exMight[i], statName: MODS.ex_might, target: { weapon: "<weapon type>" } },
            { value: hp[i], statName: MODS.hp, target: { weapon: "<weapon type>" } },
            ...Object.entries(extra).map(([statName, values]) => ({ value: values[i], statName, target: { weapon: "<weapon type>" } })),
            ...(extraFn ? [{ ...extraFn(sl), target: { weapon: "<weapon type>" } }] : [])
        ];
    });
    return result;
}
// Seraphic first skills amplify their element's allies by 10% (SR), 20% (II) and 23% (III); only the highest elem amp applies.
function seraphicBlessings(names) {
    const result = {};
    for (const name of names) {
        for (const [suffix, value] of [["", 10], [" II", 20], [" III", 23]]) {
            result[name + suffix] = [{ value, statName: MODS.elem_dmg_amp, target: { element: "<element>" }, mutualHighest: "elem amp" }];
        }
    }
    return result;
}
// Dark Opus Revelation tiers: the mutual-highest damage-type cap plus extra [statName, upgrade 1, upgrade 2] stats.
function opusRevelation(selection, capStat, capValue, extras) {
    const cap = { value: capValue, statName: capStat, target: "all", mutualHighest: capStat };
    const tier = i => [cap, ...extras.map(([statName, ...values]) => ({ value: values[i], statName, target: "all" }))];
    return { [`2:${selection}`]: [cap], [`2:${selection}:1`]: tier(0), [`2:${selection}:2`]: tier(1) };
}
// "passive a echo" bonus DMG: Deathstrike, Fourth Pursuit and Deceitful Fallacy are mutually exclusive and only the highest
// applies. All Deathstrike copies add together and compete as one source, as do all Fourth Pursuit copies.
const deathstrikeBonusDmg = { mutualHighest: "passive a echo", mutualHighestGroup: "deathstrike" };
const pursuitBonusDmg = { mutualHighest: "passive a echo", mutualHighestGroup: "fourth pursuit" };
// Sephira weapon skills, named after their element. Soul (HP) and Tek (crit rate) apply only in Arcarum. Maxi grants
// 20 Arcarum DMG cap, which copies of the same element do not stack, and from SL20 also 5 DMG cap everywhere.
// Militis weapons' Sephira Manus <Latin element> grants 6 DA and TA, or 60 in Arcarum. Sephira Salire grants 3 N.A. DMG cap
// and enmity (coefficient 15); in Arcarum, 10 N.A. DMG cap, enmity (coefficient 40) and 40 HP DMG (as Bloodshed).
function sephiraSkills() {
    const inArcarum = value => ({ arcarum }) => arcarum ? value : 0;
    const latinNames = { Fire: "Ignis", Water: "Aquae", Earth: "Terra", Wind: "Ventus", Light: "Lux", Dark: "Tenebris" };
    const result = {};
    for (const element of ["Fire", "Water", "Earth", "Wind", "Light", "Dark"]) {
        const target = { element: element.toLowerCase() };
        const arcarumCap = { value: inArcarum(20), statName: MODS.dmg_cap_arc, target, mutualHighest: "sephira maxi" };
        result[`Sephira Maxi-${element}`] = { 10: [arcarumCap], 15: [arcarumCap], 20: [arcarumCap, { value: 5, statName: MODS.dmg_cap, target }] };
        result[`Sephira ${element}soul`] = { 10: [{ value: inArcarum(15), statName: MODS.hp, target }], 15: [{ value: inArcarum(18), statName: MODS.hp, target }] };
        result[`Sephira Manus ${latinNames[element]}`] = [MODS.da, MODS.ta].map(statName => ({ value: ({ arcarum }) => arcarum ? 60 : 6, statName, target }));
        result[`Sephira Salire ${latinNames[element]}`] = [
            { value: ({ arcarum }) => arcarum ? 10 : 3, statName: MODS.na_dmg_cap, target },
            { value: ({ hp, arcarum }) => EnmityFormula(hp, arcarum ? 40 : 15), statName: MODS.normal_enmity, target },
            { value: inArcarum(40), statName: MODS.hp_dmg, target }
        ];
        result[`Sephira ${element}-Tek`] = { 10: [{ value: inArcarum(20), statName: MODS.crit_rate, target }], 15: [{ value: inArcarum(30), statName: MODS.crit_rate, target }] };
    }
    return result;
}
// New World Foundation first skills are massive EX Might for the weapon's element. They upgrade at SL15 (4★) instead of having
// an upgraded name: before that they apply only as the mainhand. Their secondary effects are not added yet, except
// Emperor-Judgement's Awakening (Melody of Judgement), which also grants 30 earth DMG reduction.
function newWorldFirstSkills(names) {
    const stats = (name, value, mainhandOnly) => [
        { value, statName: MODS.ex_might, target: { element: "<element>" } },
        ...(name === "Emperor-Judgement's Awakening" ? [{ value: 30, statName: MODS.earth_reduction, target: { element: "<element>" } }] : [])
    ].map(stat => mainhandOnly ? { ...stat, source: { slot: "mh" } } : stat);
    return Object.fromEntries(names.map(name => [name, { 10: stats(name, 18, true), 15: stats(name, 23), 20: stats(name, 25.5) }]));
}
// Divine Ruination/Honing/Fathoms: 40 EX Might and 7 DMG cap plus their own stats for allies of the weapon's element,
// all requiring a 280% elemental aura.
function opusDivineSkill(extras) {
    return [[MODS.ex_might, 40], [MODS.dmg_cap, 7], ...extras].map(([statName, value]) => ({ value, statName, target: { element: "<element>" }, when: { elementAura: true } }));
}
// Boostable Dark Opus third skills by selection tag: [skill family, size]. Renunciation weapons get the Omega
// version (big: "<omega prefix> <family> III", medium: "... II") and Repudiation weapons the Optimus one.
const opusBoostableSkills = {
    stamina: ["Stamina", "big"], enmity: ["Enmity", "big"], progression: ["Progression", "big"], glory: ["Glory", "big"],
    strife: ["Trium", "medium"], celere: ["Celere", "medium"], majesty: ["Majesty", "medium"]
};
function mikillLas(multiattackPenalty) {
    return [
        { value: 100000, statName: MODS.dmg_supp, target: "all", source: { slot: "mh" } },
        { value: 10, statName: MODS.dmg_cap, target: "all", source: { slot: "mh" } },
        { value: multiattackPenalty, statName: MODS.da, target: "all", source: { slot: "mh" } },
        { value: multiattackPenalty, statName: MODS.ta, target: "all", source: { slot: "mh" } }
    ];
}

// Awakening stats share a target and any extra conditions. base holds the flat ATK and HP the awakening adds to the
// weapon's own stats (at max awakening level), which count toward base ATK and HP (baseStats.js), not the grid stats.
function awakeningStats(target, entries, { base, ...extra } = {}) {
    const stats = entries.map(([statName, value]) => ({ statName, value, target, ...extra }));
    if (base) stats.base = base;
    return stats;
}

// A weapon awakening as teamData stores it (e.g. "Attack", "C.A.", "Skill DMG"), as a key of weaponAwakeningData.
function weaponAwakeningKey(awk) {
    const key = String(awk ?? "").toLowerCase().replaceAll(".", "");
    return key === "skill dmg" ? "skill" : key;
}

const weaponAwakeningData = {
    celestial: {
        attack: awakeningStats({ weapon: "<weapon type>" }, [[MODS.normal_might, 10], [MODS.ex_might, 10], [MODS.ta, 5], [MODS.na_dmg_cap, 5]]),
        ca: awakeningStats({ weapon: "<weapon type>" }, [[MODS.normal_might, 10], [MODS.ex_might, 10], [MODS.ca_dmg_cap, 10], [MODS.sp_ca_dmg_cap, 5]]),
        skill: awakeningStats({ weapon: "<weapon type>" }, [[MODS.normal_might, 10], [MODS.ex_might, 10], [MODS.skill_dmg_cap, 10], [MODS.skill_dmg_supp, 20000]])
    },
    ennead: {
        attack: awakeningStats("all", [[MODS.normal_might, 25]], { base: { atk: 500 } }),
        defense: awakeningStats("all", [[MODS.def, 10], [MODS.hp, 25]], { base: { hp: 100 } }),
        special: awakeningStats("all", [[MODS.ca_dmg_cap, 5], [MODS.dmg_cap, 3]], { base: { atk: 200, hp: 50 } })
    },
    exo: {
        // Weapon-specific attack bonus is unimplemented: CA supp +300000, DMG supp +30000,
        // NA cap +10%, or skill cap +15%; the saved wiki does not identify which weapons use each.
        attack: awakeningStats("all", [[MODS.ex_might, 20], [MODS.dmg_cap, 10]], { source: { slot: "mh" } }),
        special: awakeningStats("all", [[MODS.normal_might, 20], [MODS.hp, 20]])
    },
    grand: {
        attack: awakeningStats("all", [[MODS.normal_might, 40], [MODS.dmg_cap, 5]]),
        defense: awakeningStats("all", [[MODS.hp, 40], [MODS.def, 20]]),
        ca: awakeningStats("all", [[MODS.weapon_ca_dmg, 20], [MODS.ca_dmg_cap, 10], [MODS.ca_dmg_supp, 100000]]),
        skill: awakeningStats("all", [[MODS.skill_dmg_cap, 25], [MODS.skill_dmg, 20]]),
        healing: awakeningStats("all", [[MODS.heal_cap, 30], [MODS.debuff_res, 10]]),
        multiattack: awakeningStats("all", [[MODS.da, 20], [MODS.ta, 10]])
    },
    pg: {
        attack: awakeningStats("all", [[MODS.ex_might, 15]], { base: { atk: 500 } }),
        defense: awakeningStats("all", [[MODS.def, 20]], { base: { hp: 1000 } }),
        special: awakeningStats("all", [[MODS.skill_dmg_cap, 5], [MODS.dmg_cap, 3]], { base: { atk: 200, hp: 50 } })
    },
    "10star": {
        attack: awakeningStats({ element: "<element>" }, [[MODS.normal_might, 35]], { base: { atk: 500 } }),
        defense: awakeningStats({ element: "<element>" }, [[MODS.def, 15], [MODS.hp, 55]]),
        special: awakeningStats({ element: "<element>" }, [[MODS.ca_dmg_cap, 7], [MODS.dmg_cap, 5]], { base: { atk: 200, hp: 50 } })
    },
    revansmkII: {
        attack: awakeningStats({ element: "<element>" }, [[MODS.normal_might, 35], [MODS.ex_might, 10], [MODS.elem_atk, 15]], { base: { atk: 500 } }),
        defense: awakeningStats({ element: "<element>" }, [[MODS.def, 15], [MODS.hp, 55], [MODS.debuff_res, 5], [MODS.heal_cap, 5], ["<advantage> reduction", 5]]),
        special: awakeningStats({ element: "<element>" }, [[MODS.ca_dmg_cap, 10], [MODS.skill_dmg_cap, 5], [MODS.na_dmg_cap, 4], [MODS.dmg_cap, 5]], { base: { atk: 200, hp: 50 } })
    },
    rowv: {
        attack: awakeningStats("all", [[MODS.normal_might, 35]]),
        defense: awakeningStats("all", [[MODS.hp, 30], [MODS.def, 10]])
    },
    leon: { attack: awakeningStats({ weapon: ["gun", "katana"] }, [[MODS.na_dmg_cap, 10], [MODS.ex_might, 10], [MODS.hp, 10]]) },
    aetos: { skill: awakeningStats({ weapon: ["dagger", "spear"] }, [[MODS.skill_dmg_cap, 20], [MODS.normal_might, 10], [MODS.hp, 10]]) },
    tauros: { skill: awakeningStats({ weapon: ["melee", "harp"] }, [[MODS.skill_dmg_cap, 20], [MODS.normal_might, 10], [MODS.hp, 10]]) },
    angelos: { attack: awakeningStats({ weapon: ["axe", "staff"] }, [[MODS.na_dmg_cap, 10], [MODS.ex_might, 10], [MODS.hp, 10]]) },
    moros: { ca: awakeningStats({ weapon: ["sabre", "bow"] }, [[MODS.ca_dmg_cap, 20], [MODS.ex_might, 10], [MODS.hp, 10]]) }
};

// Character awakenings at max level (every level's bonus summed): flat ATK and HP added to the character's base stats
// (baseStats.js), and stats for the character (frame "awakening", not capped). DA and TA include Balanced's multiattack.
const characterAwakeningData = {
    balanced: { atk: 4000, hp: 2000, stats: [[MODS.passive_ca_dmg, 20], [MODS.da, 4], [MODS.ta, 4]] },
    attack: { atk: 8000, hp: 0, stats: [[MODS.passive_ca_dmg, 25], [MODS.ca_dmg_cap, 15]] },
    defense: { atk: 1000, hp: 4000, stats: [[MODS.def, 20], [MODS.dmg_reduction, 5]] },
    multiattack: { atk: 3000, hp: 0, stats: [[MODS.da, 10], [MODS.ta, 5], [MODS.passive_ca_dmg, 5], [MODS.na_dmg_amp, 5], [MODS.na_dmg_cap, 5]] },
    // No awakening levels.
    none: { atk: 0, hp: 0, stats: [] }
};

// A character slot's awakening (characters are Balanced unless set).
function characterAwakening(awk) {
    return characterAwakeningData[String(awk ?? "balanced").toLowerCase()] ?? characterAwakeningData.balanced;
}

// Every omega, odious and optimus aura prefix, grouped by lowercase element.
const auraPrefixesByElement = {};
for (const [prefix, element] of [
    ...Object.entries(omegaMods),
    ...Object.entries(odiousMods),
    ...Object.entries(optimusMods).map(([prefix, { element }]) => [prefix, element])
]) {
    (auraPrefixesByElement[element.toLowerCase()] ??= []).push(prefix);
}
const gridSkillCaps = {
    //red
    [MODS.normal_might]: { cap: Number.POSITIVE_INFINITY },
    [MODS.omega_might]: { cap: Number.POSITIVE_INFINITY },
    [MODS.od_might]: { cap: Number.POSITIVE_INFINITY },
    [MODS.normal_stamina]: { cap: Number.POSITIVE_INFINITY },
    [MODS.omega_stamina]: { cap: Number.POSITIVE_INFINITY },
    [MODS.od_stamina]: { cap: Number.POSITIVE_INFINITY },
    [MODS.normal_enmity]: { cap: 800 },
    [MODS.omega_enmity]: { cap: 800 },
    [MODS.od_enmity]: { cap: 800 },
    [MODS.passive_enmity]: { cap: Number.POSITIVE_INFINITY },
    [MODS.ex_might]: { cap: Number.POSITIVE_INFINITY },
    [MODS.ex_might_sp]: { cap: 80 },
    [MODS.perpetuity]: { cap: Number.POSITIVE_INFINITY },
    [MODS.elem_atk_prog]: { cap: 75 },
    [MODS.da]: { cap: 75 },
    [MODS.ta]: { cap: 75 },
    // Normal attack hit number. Hidden: calculated but not shown in the grid stats table yet.
    [MODS.flurry]: { cap: Number.POSITIVE_INFINITY, hidden: true },
    [MODS.crit_rate]: { cap: 100 },
    [MODS.crit_rate_sp]: { cap: 100 },
    [MODS.counter_rate]: { cap: 20 },
    [MODS.counter_dmg]: { cap: Number.POSITIVE_INFINITY },
    [MODS.elem_atk]: { cap: 40 },
    [MODS.fire_optimus]: { cap: 90 },
    [MODS.water_optimus]: { cap: 90 },
    [MODS.earth_optimus]: { cap: 90 },
    [MODS.wind_optimus]: { cap: 90 },
    [MODS.light_optimus]: { cap: 90 },
    [MODS.dark_optimus]: { cap: 90 },
    [MODS.fire_omega]: { cap: 100 },
    [MODS.water_omega]: { cap: 100 },
    [MODS.earth_omega]: { cap: 100 },
    [MODS.wind_omega]: { cap: 100 },
    [MODS.light_omega]: { cap: 100 },
    [MODS.dark_omega]: { cap: 100 },
    [MODS.fire_od]: { cap: 100 },
    [MODS.water_od]: { cap: 100 },
    [MODS.earth_od]: { cap: 100 },
    [MODS.wind_od]: { cap: 100 },
    [MODS.light_od]: { cap: 100 },
    [MODS.dark_od]: { cap: 100 },
    [MODS.bonus_dmg]: { cap: 50 },
    [MODS.bonus_des_dmg]: { cap: 50 },
    [MODS.bonus_dmg_ca]: { cap: 20 },
    [MODS.bonus_des_dmg_ca]: { cap: 20 },
    // Bonus Superior Elemental DMG. Hidden: calculated but not shown in the grid stats table yet.
    [MODS.superior_bonus_dmg]: { cap: Number.POSITIVE_INFINITY, hidden: true },
    [MODS.rigor]: { cap: 20 },
    //green
    [MODS.hp]: { cap: 400 },
    [MODS.hp_flat]: { cap: Number.POSITIVE_INFINITY },
    [MODS.hp_cut]: { cap: 70 },
    [MODS.hp_dmg]: { cap: 40 },
    [MODS.heal_cap]: { cap: 100 },
    [MODS.turn_dmg]: { cap: Number.POSITIVE_INFINITY },
    //blue
    [MODS.def]: { cap: 400 },
    [MODS.hit_to_def]: { cap: Number.POSITIVE_INFINITY },
    [MODS.debuff_res]: { cap: 30 },
    [MODS.fire_reduction]: { cap: 30 },
    [MODS.water_reduction]: { cap: 30 },
    [MODS.earth_reduction]: { cap: 30 },
    [MODS.wind_reduction]: { cap: 30 },
    [MODS.light_reduction]: { cap: 30 },
    [MODS.dark_reduction]: { cap: 30 },
    [MODS.dmg_reduction]: { cap: Number.POSITIVE_INFINITY },
    [MODS.null_amp]: { cap: Number.POSITIVE_INFINITY },
    //yellow
    [MODS.dmg_cap]: { cap: 20 },
    [MODS.dmg_cap_sp]: { cap: 20 },
    [MODS.na_dmg_cap]: { cap: 20 },
    [MODS.weapon_ca_dmg]: { cap: 120 },
    [MODS.passive_ca_dmg]: { cap: Number.POSITIVE_INFINITY },
    [MODS.ca_dmg_cap]: { cap: 100 },
    [MODS.ca_dmg_supp]: { cap: 1000000 },
    [MODS.ca_dmg_supp_sp]: { cap: Number.POSITIVE_INFINITY },
    [MODS.cb_dmg]: { cap: 120 },
    [MODS.cb_dmg_cap]: { cap: 100 },
    [MODS.elem_dmg_amp]: { cap: Number.POSITIVE_INFINITY },
    [MODS.dmg_amp]: { cap: 20 },
    [MODS.omega_dmg_amp]: { cap: 20 },
    [MODS.od_dmg_amp]: { cap: 20 },
    [MODS.cb_dmg_amp]: { cap: 200 },
    [MODS.fc_dmg_amp]: { cap: 200 },
    [MODS.fc_dmg_cap]: { cap: Number.POSITIVE_INFINITY },
    [MODS.crit_amp]: { cap: 20 },
    [MODS.skill_dmg_cap]: { cap: 100 },
    [MODS.skill_dmg]: { cap: Number.POSITIVE_INFINITY },
    [MODS.skill_dmg_supp]: { cap: 200000 },
    // "skill hit rate": { cap: Number.POSITIVE_INFINITY },
    [MODS.skill_dmg_supp_sp]: { cap: Number.POSITIVE_INFINITY },
    [MODS.dmg_supp]: { cap: 100000 },
    [MODS.na_dmg_supp]: { cap: 100000 },
    [MODS.na_dmg_supp_sp]: { cap: Number.POSITIVE_INFINITY },
    [MODS.charge_gain]: { cap: 50 },
    [MODS.na_dmg_amp]: { cap: 30 },
    [MODS.na_dmg_amp_sp]: { cap: 20 },
    [MODS.ca_dmg_amp]: { cap: 30 },
    [MODS.ca_dmg_amp_sp]: { cap: 20 },
    [MODS.sp_ca_dmg_cap]: { cap: 60 },
    [MODS.skill_dmg_amp]: { cap: 30 },
    [MODS.skill_dmg_amp_sp]: { cap: 20 },
    [MODS.def_ignore]: { cap: 30 },
    [MODS.dmg_cap_arc]: { cap: 20 },
    [MODS.ca_dmg_amp_arc]: { cap: 20 },
    [MODS.na_dmg_amp_arc]: { cap: 15 },
    [MODS.skill_dmg_amp_arc]: { cap: 10 },
    [MODS.skill_dmg_cap_sp]: { cap: 60 },
    [MODS.charge_bar_gain]: { cap: 100 },
    //overskills (calcData.js gridOverskills)
    [MODS.crit_dmg]: { cap: 100 },
    [MODS.overskill_hp]: { cap: 20 },
    [MODS.dmg_cap_pen]: { cap: 20 },
    [MODS.added_hit]: { cap: 100 },
}
// Grid stats display in the order of gridSkillCaps' keys.
const gridStatOrder = Object.fromEntries(Object.keys(gridSkillCaps).map((statName, index) => [statName, index]));
const weaponSkillData = {
    "aegis": {
        "small": {
            10: [{ value: 12, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 14, statName: MODS.hp, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 15, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 17, statName: MODS.hp, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 18, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 21, statName: MODS.hp, target: { element: "<element>" } }]
        },
        "big ii": {
            10: [{ value: 19, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 24, statName: MODS.hp, target: { element: "<element>" } }]
        },
        "small omega": {
            10: [{ value: 12, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 14.5, statName: MODS.hp, target: { element: "<element>" } }]
        },
        "medium omega": {
            10: [{ value: 15, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 18, statName: MODS.hp, target: { element: "<element>" } }],
            20: [{ value: 20, statName: MODS.hp, target: { element: "<element>" } }]
        }
    },

    "apotheosis": {
        "big ii": {
            10: [{ value: 17, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 17, statName: MODS.hp, target: { element: "<element>" } }, { value: 1, statName: MODS.dmg_amp, target: { element: "<element>" } }],
            15: [{ value: 20, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 20, statName: MODS.hp, target: { element: "<element>" } }, { value: 1.5, statName: MODS.dmg_amp, target: { element: "<element>" } }],
            20: [{ value: 22, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 22, statName: MODS.hp, target: { element: "<element>" } }, { value: 1.75, statName: MODS.dmg_amp, target: { element: "<element>" } }],
            25: [{ value: 24, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 24, statName: MODS.hp, target: { element: "<element>" } }, { value: 2, statName: MODS.dmg_amp, target: { element: "<element>" } }]
        }
    },

    "aramis": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 30 : 15, statName: MODS.skill_dmg_cap_sp, target: { element: "<element>" } },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 10 : 5, statName: MODS.skill_dmg_amp_sp, target: { element: "<element>" } }
        ]
    },

    "arts": {
        "unboosted": {
            10: [{ value: 10, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 15, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }],
            20: [{ value: 20, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }]
        }
    },

    "ascendancy": {
        "unboosted": [{ value: 10, statName: MODS.sp_ca_dmg_cap, target: { element: "<element>" } }]
    },

    "athos": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 12.5 : 6.25, statName: MODS.da, target: { element: "<element>" } },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 12.5 : 6.25, statName: MODS.ta, target: { element: "<element>" } },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 10 : 5, statName: MODS.na_dmg_amp_sp, target: { element: "<element>" } }
        ]
    },

    "auspice": {
        "small": {
            10: [{ value: 12, statName: MODS.hp, target: { element: "<element>" } }, { value: 5, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 14, statName: MODS.hp, target: { element: "<element>" } }, { value: 7.5, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 15, statName: MODS.hp, target: { element: "<element>" } }, { value: 7.5, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 17, statName: MODS.hp, target: { element: "<element>" } }, { value: 10, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
        "medium odious": {
            10: [{ value: 18, statName: MODS.hp, target: { element: "<element>" } }, { value: 9, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 20.4, statName: MODS.hp, target: { element: "<element>" } }, { value: 12, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
    },

    "bastion": {
        "big odious": {
            10: [{ value: (i) => EnmityFormula(i.hp, 12), statName: MODS.od_enmity, target: { element: "<element>" } }, { value: (i) => GarrisonFormula(i.hp, 12), statName: MODS.def, target: { element: "<element>" } }],
            15: [{ value: (i) => EnmityFormula(i.hp, 15), statName: MODS.od_enmity, target: { element: "<element>" } }, { value: (i) => GarrisonFormula(i.hp, 15), statName: MODS.def, target: { element: "<element>" } }]
        },
    },

    "betrayal": {
        "medium": {
            10: [{ value: (i) => i.turn <= 8 ? 8 : 0, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: (i) => i.turn <= 8 ? 10 : 0, statName: MODS.normal_might, target: { element: "<element>" } }]
        }
    },

    "bladeshield": {
        "small": {
            10: [{ value: 12, statName: MODS.hp, target: { element: "<element>" } }, { value: 2, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 14, statName: MODS.hp, target: { element: "<element>" } }, { value: 3, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
    },

    "bloodrage": {
        "medium": {
            10: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 5, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 10, statName: MODS.hit_to_def, target: { element: "<element>" } }],
            15: [{ value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 6.5, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 10, statName: MODS.hit_to_def, target: { element: "<element>" } }]
        },
    },

    "bloodshed": {
        "big": {
            10: [{ value: 15, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 20, statName: MODS.hp_dmg, target: { element: "<element>" } }],
            15: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 20, statName: MODS.hp_dmg, target: { element: "<element>" } }]
        }
    },

    "celere": {
        "small": {
            10: [{ value: 10, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 2, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 3, statName: MODS.crit_rate, target: { element: "<element>" } }],
            20: [{ value: 13, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 4, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 5, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 6.5, statName: MODS.crit_rate, target: { element: "<element>" } }],
            20: [{ value: 16, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 7.5, statName: MODS.crit_rate, target: { element: "<element>" } }],
            25: [{ value: 17.5, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 8.5, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
        "medium odious": {
            10: [{ value: 14.4, statName: MODS.od_might, target: { element: "<element>" } }, { value: 6, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 17.4, statName: MODS.od_might, target: { element: "<element>" } }, { value: 7.8, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 15, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 8, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 10, statName: MODS.crit_rate, target: { element: "<element>" } }],
            20: [{ value: 20, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 11, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
        "big ii": {
            10: [{ value: 16, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 10, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 20, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 12, statName: MODS.crit_rate, target: { element: "<element>" } }]
        }
    },

    "clarity": {
        "small": {
            15: [{ value: 3, statName: MODS.counter_rate, target: { element: "<element>" }, unboosted: true }, { value: 20, statName: MODS.counter_dmg, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 3, statName: MODS.counter_rate, target: { element: "<element>" }, unboosted: true }, { value: 16, statName: MODS.counter_dmg, target: { element: "<element>" } }],
            15: [{ value: 3, statName: MODS.counter_rate, target: { element: "<element>" }, unboosted: true }, { value: 23.5, statName: MODS.counter_dmg, target: { element: "<element>" } }]
        }
    },

    "convergence": {
        "unboosted": [
            { value: convergenceValue(40), statName: MODS.ex_might, target: { element: "<element>" } },
            { value: convergenceValue(25), statName: MODS.def, target: { element: "<element>" } },
            { value: convergenceValue(7), statName: MODS.dmg_cap_sp, target: { element: "<element>" } }
        ]
    },

    "crux": {
        "big": {
            10: [{ value: 80000, statName: MODS.ca_dmg_supp, target: { element: "<element>" } }],
            15: [{ value: 105000, statName: MODS.ca_dmg_supp, target: { element: "<element>" } }]
        },
        "big odious": {
            10: [{ value: 96000, statName: MODS.ca_dmg_supp, target: { element: "<element>" } }],
            15: [{ value: 126000, statName: MODS.ca_dmg_supp, target: { element: "<element>" } }]
        },
        "unboosted": [{ value: 400000, statName: MODS.ca_dmg_supp, target: { element: "<element>" } }]
    },


    // Deathstrike bonus DMG adds up across copies before competing with other passive A echoes (see deathstrikeBonusDmg).
    "deathstrike": {
        "medium": {
            10: [{ value: 2.35, statName: MODS.bonus_dmg, target: { element: "<element>" }, ...deathstrikeBonusDmg }],
            15: [{ value: 3, statName: MODS.bonus_dmg, target: { element: "<element>" }, ...deathstrikeBonusDmg }]
        },
        "big": {
            10: [{ value: 3.5, statName: MODS.bonus_dmg, target: { element: "<element>" }, ...deathstrikeBonusDmg }],
            15: [{ value: 4.5, statName: MODS.bonus_dmg, target: { element: "<element>" }, ...deathstrikeBonusDmg }]
        },
    },

    "demolishment": {
        "big": {
            10: [{ value: 2.5, statName: MODS.na_dmg_amp, target: { element: "<element>" } }],
            15: [{ value: 3, statName: MODS.na_dmg_amp, target: { element: "<element>" } }]
        }
    },

    "devastation": {
        "small": {
            10: [{ value: 1.75, statName: MODS.ta, target: { element: "<element>" } }],
            15: [{ value: 2.5, statName: MODS.ta, target: { element: "<element>" } }]
        },
    },

    "dual-edge": {
        "small": {
            10: [{ value: 2.2, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 3.5, statName: MODS.da, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 3.5, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 5, statName: MODS.da, target: { element: "<element>" } }],
            20: [{ value: 6, statName: MODS.da, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 5, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 7, statName: MODS.da, target: { element: "<element>" } }]
        },
    },

    "empowerment": {
        "big odious": {
            10: [{ value: 1.2, statName: MODS.od_dmg_amp, target: { element: "<element>" } }],
            15: [{ value: 1.8, statName: MODS.od_dmg_amp, target: { element: "<element>" } }]
        },
    },

    "encouragement": {
        "medium": {
            10: [{ value: 15, statName: MODS.hp, target: { element: "<element>" } }, { value: 2.15, statName: MODS.ta, target: { element: "<element>" } }],
            15: [{ value: 17, statName: MODS.hp, target: { element: "<element>" } }, { value: 2.9, statName: MODS.ta, target: { element: "<element>" } }]
        },
    },

    "enforcement": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 20 : 0, statName: MODS.ex_might, target: { element: "<element>" } },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 15 : 0, statName: MODS.def, target: { element: "<element>" } }
        ]
    },

    "enmity": {
        "small": {
            10: [{value: (i) => EnmityFormula(i.hp, 6), statName: MODS.normal_enmity, target: { element: "<element>" }}],
            15: [{value: (i) => EnmityFormula(i.hp, 7), statName: MODS.normal_enmity, target: { element: "<element>" }}],
            20: [{value: (i) => EnmityFormula(i.hp, 7.5), statName: MODS.normal_enmity, target: { element: "<element>" }}],
        },
        "small odious": {
            10: [{ value: (i) => EnmityFormula(i.hp, 7.2), statName: MODS.od_enmity, target: { element: "<element>" } }],
            15: [{ value: (i) => EnmityFormula(i.hp, 8.4), statName: MODS.od_enmity, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{value: (i) => EnmityFormula(i.hp, 8), statName: MODS.normal_enmity, target: { element: "<element>" }}],
            15: [{value: (i) => EnmityFormula(i.hp, 10), statName: MODS.normal_enmity, target: { element: "<element>" }}],
        },
        "big": {
            10: [{value: (i) => EnmityFormula(i.hp, 10), statName: MODS.normal_enmity, target: { element: "<element>" }}],
            15: [{value: (i) => EnmityFormula(i.hp, 12.5), statName: MODS.normal_enmity, target: { element: "<element>" }}],
            20: [{value: (i) => EnmityFormula(i.hp, 13.5), statName: MODS.normal_enmity, target: { element: "<element>" }}],
            25: [{value: (i) => EnmityFormula(i.hp, 14.5), statName: MODS.normal_enmity, target: { element: "<element>" }}],
        },
        "massive": {
            15: [{value: (i) => EnmityFormula(i.hp, 18.75), statName: MODS.normal_enmity, target: { element: "<element>" }}],
        },
    },

    "essence": {
        "medium": {
            10: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
    },

    "exertion": {
        "unboosted": [
            { value: (i) => HPScalingFormula(i.hp, 20, 5), statName: MODS.da, target: { element: "<element>" } },
            { value: (i) => HPScalingFormula(i.hp, 20, 5), statName: MODS.ta, target: { element: "<element>" } }
        ]
    },

    "fandango": {
        "small": {
            10: [{ value: 1.35, statName: MODS.ta, target: { element: "<element>" } }, { value: 10, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 2, statName: MODS.ta, target: { element: "<element>" } }, { value: 12, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 2.15, statName: MODS.ta, target: { element: "<element>" } }, { value: 12, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 2.9, statName: MODS.ta, target: { element: "<element>" } }, { value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 3.65, statName: MODS.ta, target: { element: "<element>" } }, { value: 16, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "medium odious": {
            10: [{ value: 14.4, statName: MODS.od_might, target: { element: "<element>" } }, { value: 2.58, statName: MODS.ta, target: { element: "<element>" } }],
            15: [{ value: 17.4, statName: MODS.od_might, target: { element: "<element>" } }, { value: 3.48, statName: MODS.ta, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 3.45, statName: MODS.ta, target: { element: "<element>" } }, { value: 15, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 4.2, statName: MODS.ta, target: { element: "<element>" } }, { value: 18, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 4.95, statName: MODS.ta, target: { element: "<element>" } }, { value: 20, statName: MODS.normal_might, target: { element: "<element>" } }],
            25: [{ value: 5.7, statName: MODS.ta, target: { element: "<element>" } }, { value: 22, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "big odious": {
            10: [{ value: 18, statName: MODS.od_might, target: { element: "<element>" } }, { value: 4.14, statName: MODS.ta, target: { element: "<element>" } }],
            15: [{ value: 21.6, statName: MODS.od_might, target: { element: "<element>" } }, { value: 5.04, statName: MODS.ta, target: { element: "<element>" } }]
        }
    },

    "fortitude": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 10000, 60000), statName: MODS.dmg_supp, target: { element: "<element>" } }]
    },

    "garrison": {
        "small": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 6), statName: MODS.def, target: { element: "<element>" } }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 7), statName: MODS.def, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 8), statName: MODS.def, target: { element: "<element>" } }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 10), statName: MODS.def, target: { element: "<element>" } }],
            20: [{ value: (i) => GarrisonFormula(i.hp, 11), statName: MODS.def, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 10), statName: MODS.def, target: { element: "<element>" } }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 12.5), statName: MODS.def, target: { element: "<element>" } }],
            20: [{ value: (i) => GarrisonFormula(i.hp, 13.5), statName: MODS.def, target: { element: "<element>" } }]
        },
        "big odious": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 12), statName: MODS.def, target: { element: "<element>" } }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 15), statName: MODS.def, target: { element: "<element>" } }]
        }
    },

    "glory": {
        "medium odious": {
            10: [{ value: 8.4, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 4.2, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 10.8, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 4.2, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 11.4, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 6, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 13.2, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 6, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 7, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 3.5, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 9, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 3.5, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 9.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 5, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 11, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 5, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 10, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 4.8, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 12, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 4.8, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 12.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 6.8, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 14.5, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 6.8, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }],
            20: [{ value: 14.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 7.8, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 16.5, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 7.8, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }],
            25: [{ value: 16.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 8.8, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }, { value: 18.5, statName: MODS.cb_dmg, target: { element: "<element>" } }, { value: 8.8, statName: MODS.cb_dmg_cap, target: { element: "<element>" } }]
        },
    },

    "grace": {
        "small": {
            10: [{ value: 3, statName: MODS.debuff_res, target: { element: "<element>" } }, { value: 12, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 4, statName: MODS.debuff_res, target: { element: "<element>" } }, { value: 14, statName: MODS.hp, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 5, statName: MODS.debuff_res, target: { element: "<element>" } }, { value: 15, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 6.5, statName: MODS.debuff_res, target: { element: "<element>" } }, { value: 17, statName: MODS.hp, target: { element: "<element>" } }]
        },
    },

    "haunt": {
        "medium": {
            10: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }, { value: -10, statName: MODS.da, target: { element: "<element>" }, unboosted: true }],
            15: [{ value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }, { value: -10, statName: MODS.da, target: { element: "<element>" }, unboosted: true }]
        },
    },

    "healing": {
        "small": {
            10: [{ value: 5, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 7.5, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 7.5, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 10, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 10, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 15, statName: MODS.heal_cap, target: { element: "<element>" } }],
            20: [{ value: 17.5, statName: MODS.heal_cap, target: { element: "<element>" } }]
        }
    },

    "heed": {
        "big": {
            10: [{ value: 2.5, statName: MODS.da, target: { element: "<element>" } }, { value: 3, statName: MODS.counter_rate, target: { element: "<element>" }, unboosted: true }, { value: 20, statName: MODS.counter_dmg, target: { element: "<element>" } }],
            15: [{ value: 3.5, statName: MODS.da, target: { element: "<element>" } }, { value: 3, statName: MODS.counter_rate, target: { element: "<element>" }, unboosted: true }, { value: 30, statName: MODS.counter_dmg, target: { element: "<element>" } }]
        }
    },

    "heroism": {
        "medium": {
            10: [{ value: 3.5, statName: MODS.da, target: { element: "<element>" } }, { value: 12, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 5, statName: MODS.da, target: { element: "<element>" } }, { value: 14, statName: MODS.hp, target: { element: "<element>" } }]
        },
    },

    "impalement": {
        "big": {
            10: [{ value: 1.75, statName: MODS.def_ignore, target: { element: "<element>" } }, { value: 10, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 2, statName: MODS.def_ignore, target: { element: "<element>" } }, { value: 12, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
    },

    "initiation": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 100000, 600000), statName: MODS.ca_dmg_supp, target: { element: "<element>" } }]
    },

    "insignia": {
        // Insignia also deals 5% of max HP as damage every turn, which auras do not boost.
        "big": {
            10: [{ value: 15, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 5, statName: MODS.turn_dmg, target: { element: "<element>" }, unboosted: true }],
            15: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 5, statName: MODS.turn_dmg, target: { element: "<element>" }, unboosted: true }]
        },
    },

    "majesty": {
        "small": {
            10: [{ value: 10, statName: MODS.hp, target: { element: "<element>" } }, { value: 10, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 12, statName: MODS.hp, target: { element: "<element>" } }, { value: 12, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 12.5, statName: MODS.hp, target: { element: "<element>" } }, { value: 12.5, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 12, statName: MODS.hp, target: { element: "<element>" } }, { value: 12, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 14.5, statName: MODS.hp, target: { element: "<element>" } }, { value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 15.5, statName: MODS.hp, target: { element: "<element>" } }, { value: 15.5, statName: MODS.normal_might, target: { element: "<element>" } }],
            25: [{ value: 16.5, statName: MODS.hp, target: { element: "<element>" } }, { value: 16.5, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 15, statName: MODS.hp, target: { element: "<element>" } }, { value: 15, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 18, statName: MODS.hp, target: { element: "<element>" } }, { value: 18, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 20, statName: MODS.hp, target: { element: "<element>" } }, { value: 20, statName: MODS.normal_might, target: { element: "<element>" } }],
            25: [{ value: 22, statName: MODS.hp, target: { element: "<element>" } }, { value: 22, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "big ii": {
            20: [{ value: 22, statName: MODS.hp, target: { element: "<element>" } }, { value: 22, statName: MODS.normal_might, target: { element: "<element>" } }],
        },
        "big ii odious": {
            10: [{ value: 20.4, statName: MODS.od_might, target: { element: "<element>" } }, { value: 20.4, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 24, statName: MODS.od_might, target: { element: "<element>" } }, { value: 24, statName: MODS.hp, target: { element: "<element>" } }]
        },
    },

    "maneuver": {
        "unboosted": [{ value: 50000, statName: MODS.na_dmg_supp, target: { element: "<element>" } }]
    },

    "marvel": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 50000, 150000), statName: MODS.skill_dmg_supp, target: { element: "<element>" } }]
    },

    "might": {
        "small": {
            10: [{ value: 10, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 13, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 16, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 15, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 20, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "big ii": {
            10: [{ value: 16, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 20, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 22, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
        "massive": {
            10: [{ value: 17, statName: MODS.normal_might, target: { element: "<element>" } }],
            15: [{ value: 22, statName: MODS.normal_might, target: { element: "<element>" } }],
            20: [{ value: 25.5, statName: MODS.normal_might, target: { element: "<element>" } }]
        },
    },
    "mystery": {
        "small": {
            10: [{ value: 5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }],
            15: [{ value: 7.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 7, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }],
            15: [{ value: 9.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 10, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }],
            15: [{ value: 12.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }]
        },
        "massive": {
            10: [{ value: 20, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }],
            15: [{ value: 25, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }]
        },
    },

    "onslaught": {
        "big": {
            10: [{ value: 1.75, statName: MODS.bonus_dmg_ca, target: { element: "<element>" } }],
            15: [{ value: 2, statName: MODS.bonus_dmg_ca, target: { element: "<element>" } }]
        },
    },

    // Supplemental DMG on critical hits only (when: { crit: true }), sharing the general supplemental DMG cap.
    "craft": {
        "unboosted": [{ value: 20000, statName: MODS.dmg_supp, target: { element: "<element>" }, when: { crit: true } }]
    },
    "impulse": {
        "unboosted": [
            { value: 50000, statName: MODS.dmg_supp, target: { element: "<element>" }, when: { crit: true } },
            { value: 10, statName: MODS.dmg_cap_sp, target: { element: "<element>" }, when: { crit: true } }
        ]
    },

    "pact": {
        "big odious": {
            10: [{ value: 6500, statName: MODS.dmg_supp, target: { element: "<element>" } }],
            15: [{ value: 7000, statName: MODS.dmg_supp, target: { element: "<element>" } }]
        },
        "unboosted": [{ value: 50000, statName: MODS.dmg_supp, target: { element: "<element>" } }]
    },

    "persistence": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 30000, 10000), statName: MODS.dmg_supp, target: { element: "<element>" } }]
    },

    "porthos": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 50 : 25, statName: MODS.cb_dmg_amp, target: { element: "<element>" } },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 50 : 25, statName: MODS.fc_dmg_amp, target: { element: "<element>" } },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 10 : 5, statName: MODS.ca_dmg_amp_sp, target: { element: "<element>" } }
        ]
    },

    "precocity": {
        "medium odious": {
            10: [{ value: 6, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 9, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 7.8, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 12, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 5, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 7.5, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 6.5, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 10, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 8, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 10, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 10, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 15, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
    },

    "primacy": {
        "medium": {
            10: [{ value: 12, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 3.5, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 14.5, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 5, statName: MODS.da, target: { element: "<element>" } }],
            20: [{ value: 16, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 6, statName: MODS.da, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 15, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 5, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 7, statName: MODS.da, target: { element: "<element>" } }]
        },
        "big ii": {
            10: [{ value: 16, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 7, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 20, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 9, statName: MODS.da, target: { element: "<element>" } }]
        },
    },

    "progression": {
        "medium": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 0.7, 10), statName: MODS.elem_atk_prog, target: { element: "<element>" } }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 0.8, 10), statName: MODS.elem_atk_prog, target: { element: "<element>" } }],
            20: [{ value: (i) => ProgressionFormula(i.turn, 1, 10), statName: MODS.elem_atk_prog, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 1, 15), statName: MODS.elem_atk_prog, target: { element: "<element>" } }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 1.2, 15), statName: MODS.elem_atk_prog, target: { element: "<element>" } }],
            20: [{ value: (i) => ProgressionFormula(i.turn, 1.5, 15), statName: MODS.elem_atk_prog, target: { element: "<element>" } }],
            25: [{ value: (i) => ProgressionFormula(i.turn, 1.8, 15), statName: MODS.elem_atk_prog, target: { element: "<element>" } }]
        },
        "big odious": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 1.2, 15), statName: MODS.elem_atk_prog, target: { element: "<element>" } }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 1.44, 15), statName: MODS.elem_atk_prog, target: { element: "<element>" } }]
        },
    },

    "puncturing": {
        "small odious": {
            10: [{ value: 0.8, statName: MODS.def_ignore, target: { element: "<element>" } }],
            15: [{ value: 1, statName: MODS.def_ignore, target: { element: "<element>" } }]
        },
    },

    "quenching": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 600000, 100000), statName: MODS.ca_dmg_supp, target: { element: "<element>" } }]
    },

    "quintessence": {
        "unboosted": {
            10: [{ value: 5.5, statName: MODS.dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 7, statName: MODS.dmg_cap, target: { element: "<element>" } }]
        }
    },

    "refuge": {
        "small": {
            10: [{ value: 3, statName: MODS.debuff_res, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 5, statName: MODS.debuff_res, target: { element: "<element>" } }]
        }
    },

    "resonator": {
        "unboosted": [
            { value: ({ weapons }) => hasTripleWeapon(weapons) ? 40 : 0, statName: MODS.ex_might, target: { element: "<element>" } },
            { value: ({ weapons }) => hasTripleWeapon(weapons) ? 25 : 0, statName: MODS.def, target: { element: "<element>" } },
            { value: ({ weapons }) => hasTripleWeapon(weapons) ? 7 : 0, statName: MODS.dmg_cap_sp, target: { element: "<element>" } }
        ]
    },

    "restraint": {
        "small": {
            10: [{ value: 2.2, statName: MODS.da, target: { element: "<element>" } }, { value: 2, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 3.5, statName: MODS.da, target: { element: "<element>" } }, { value: 3, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 3.5, statName: MODS.da, target: { element: "<element>" } }, { value: 5, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 5, statName: MODS.da, target: { element: "<element>" } }, { value: 6.5, statName: MODS.crit_rate, target: { element: "<element>" } }],
            20: [{ value: 6, statName: MODS.da, target: { element: "<element>" } }, { value: 7.5, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
    },

    "reticle": {
        "unboosted": [{ value: 20, statName: MODS.crit_rate, target: { element: "<element>" } }]
    },

    "rigor": {
        "big": {
            10: [{ value: 1.75, statName: MODS.rigor, target: { element: "<element>" } }],
            15: [{ value: 2, statName: MODS.rigor, target: { element: "<element>" } }]
        }
    },

    "sapience": {
        "small odious": {
            10: [{ value: 1.62, statName: MODS.ta, target: { element: "<element>" } }, { value: 6, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 2.4, statName: MODS.ta, target: { element: "<element>" } }, { value: 9, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 2.15, statName: MODS.ta, target: { element: "<element>" } }, { value: 7.5, statName: MODS.heal_cap, target: { element: "<element>" } }],
            15: [{ value: 2.9, statName: MODS.ta, target: { element: "<element>" } }, { value: 10, statName: MODS.heal_cap, target: { element: "<element>" } }]
        },
    },

    "sentence": {
        "medium odious": {
            10: [{ value: 8.4, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 4.2, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 11.4, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 6, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }]
        },
        "small": {
            10: [{ value: 5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 2, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 7.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 3, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 7, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 3.5, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 9.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 5, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }]
        },
        "medium omega": {
            10: [{ value: 7, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 7, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 9.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 9.5, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 10, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 4.8, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 12.5, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }, { value: 6.8, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }]
        },
    },

    "spearhead": {
        "small": {
            10: [{ value: 1.35, statName: MODS.ta, target: { element: "<element>" } }, { value: 2, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 2, statName: MODS.ta, target: { element: "<element>" } }, { value: 3, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 2.15, statName: MODS.ta, target: { element: "<element>" } }, { value: 5, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 2.9, statName: MODS.ta, target: { element: "<element>" } }, { value: 6.5, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
    },
    "resolve": {
        "medium": {
            10: [{ value: 5, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 3, statName: MODS.counter_rate, target: { element: "<element>" }, unboosted: true }, { value: 16, statName: MODS.counter_dmg, target: { element: "<element>" } }],
            15: [{ value: 6.5, statName: MODS.crit_rate, target: { element: "<element>" } }, { value: 3, statName: MODS.counter_rate, target: { element: "<element>" }, unboosted: true }, { value: 23.5, statName: MODS.counter_dmg, target: { element: "<element>" } }]
        }
    },
    // Boost to DA and TA per turn, reaching its maximum after 10 turns
    "abandon": {
        "small": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 0.175, 1.75), statName: MODS.da, target: { element: "<element>" } }, { value: (i) => ProgressionFormula(i.turn, 0.175, 1.75), statName: MODS.ta, target: { element: "<element>" } }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 0.25, 2.5), statName: MODS.da, target: { element: "<element>" } }, { value: (i) => ProgressionFormula(i.turn, 0.25, 2.5), statName: MODS.ta, target: { element: "<element>" } }]
        }
    },
    // EX skills of Xeno and Exo weapons, e.g. "Dreadflame's Supremacy", "True Dreadflame's Supremacy", "Dreadflame's Supremacy: Decimation"
    "supremacy": {
        "unboosted": {
            10: [{ value: 18, statName: MODS.ex_might, target: { element: "<element>" } }],
            15: [{ value: 23, statName: MODS.ex_might, target: { element: "<element>" } }],
            20: [{ value: 25.5, statName: MODS.ex_might, target: { element: "<element>" } }]
        }
    },
    "true supremacy": {
        "unboosted": {
            10: [{ value: 18, statName: MODS.ex_might, target: { element: "<element>" } }, { value: 12, statName: MODS.hp, target: { element: "<element>" } }],
            15: [{ value: 23, statName: MODS.ex_might, target: { element: "<element>" } }, { value: 14.5, statName: MODS.hp, target: { element: "<element>" } }],
            20: [{ value: 25.5, statName: MODS.ex_might, target: { element: "<element>" } }, { value: 16, statName: MODS.hp, target: { element: "<element>" } }]
        }
    },
    "supremacy: decimation": {
        "unboosted": {
            10: [{ value: 18, statName: MODS.ex_might, target: { element: "<element>" } }, { value: 5, statName: MODS.dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 23, statName: MODS.ex_might, target: { element: "<element>" } }, { value: 5, statName: MODS.dmg_cap, target: { element: "<element>" } }],
            20: [{ value: 25.5, statName: MODS.ex_might, target: { element: "<element>" } }, { value: 5, statName: MODS.dmg_cap, target: { element: "<element>" } }]
        }
    },
    // EX skill of Astral weapons, e.g. "Heliacal Sovereign"
    "sovereign": {
        "unboosted": {
            10: [{ value: 25, statName: MODS.ex_might, target: { element: "<element>" } }],
            15: [{ value: 33, statName: MODS.ex_might, target: { element: "<element>" } }],
            20: [{ value: 37, statName: MODS.ex_might, target: { element: "<element>" } }]
        }
    },
    // Boosts chain bursts of any element
    "Chain Force": {
        10: [{ value: 40, statName: MODS.cb_dmg, target: "all" }, { value: 20, statName: MODS.cb_dmg_cap, target: "all" }],
        15: [{ value: 50, statName: MODS.cb_dmg, target: "all" }, { value: 30, statName: MODS.cb_dmg_cap, target: "all" }],
        20: [{ value: 60, statName: MODS.cb_dmg, target: "all" }, { value: 40, statName: MODS.cb_dmg_cap, target: "all" }]
    },

    "spectacle": {
        "unboosted": [{ value: 100000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }]
    },

    "stamina": {
        "small": {
            10: [{ value: (i) => StaminaFormula(i.hp, "small", 10, 85), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "small", 15, 85), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            20: [{ value: (i) => StaminaFormula(i.hp, "small", 20, 85), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            25: [{ value: (i) => StaminaFormula(i.hp, "small", 25, 85), statName: MODS.normal_stamina, target: { element: "<element>" }}],
        },
        "medium": {
            10: [{ value: (i) => StaminaFormula(i.hp, "medium", 10, 65), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "medium", 15, 65), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            20: [{ value: (i) => StaminaFormula(i.hp, "medium", 20, 65), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            25: [{ value: (i) => StaminaFormula(i.hp, "medium", 25, 65), statName: MODS.normal_stamina, target: { element: "<element>" }}],
        },
        "big": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big", 10, 56.4), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big", 15, 56.4), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            20: [{ value: (i) => StaminaFormula(i.hp, "big", 20, 56.4), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            25: [{ value: (i) => StaminaFormula(i.hp, "big", 25, 56.4), statName: MODS.normal_stamina, target: { element: "<element>" }}],
        },
        "big ii": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big ii", 10, 53.7), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big ii", 15, 53.7), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            20: [{ value: (i) => StaminaFormula(i.hp, "big ii", 20, 53.7), statName: MODS.normal_stamina, target: { element: "<element>" }}],
            25: [{ value: (i) => StaminaFormula(i.hp, "big ii", 25, 53.7), statName: MODS.normal_stamina, target: { element: "<element>" }}],
        },
        "medium omega": {
            10: [{ value: (i) => StaminaFormula(i.hp, "medium", 10, 60.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "medium", 15, 60.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
            20: [{ value: (i) => StaminaFormula(i.hp, "medium", 20, 60.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
            25: [{ value: (i) => StaminaFormula(i.hp, "medium", 25, 60.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
        },
        "big omega": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big", 10, 56.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big", 15, 56.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
            20: [{ value: (i) => StaminaFormula(i.hp, "big", 20, 56.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
            25: [{ value: (i) => StaminaFormula(i.hp, "big", 25, 56.4), statName: MODS.omega_stamina, target: { element: "<element>" }}],
        },
        "small odious": {
            10: [{ value: (i) => StaminaFormula(i.hp, "small", 10, 79.1), statName: MODS.od_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "small", 15, 79.1), statName: MODS.od_stamina, target: { element: "<element>" }}],
        },
        "big odious": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big", 10, 53.0), statName: MODS.od_stamina, target: { element: "<element>" }}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big", 15, 53.0), statName: MODS.od_stamina, target: { element: "<element>" }}],
        },
    },

    "stratagem": {
        "medium": {
            15: [{ value: 1.4, statName: MODS.crit_amp, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 1.4, statName: MODS.crit_amp, target: { element: "<element>" } }],
            15: [{ value: 1.8, statName: MODS.crit_amp, target: { element: "<element>" } }]
        },
    },

    "strike": {
        "elementSuffix": {
            10: [{ value: 5, statName: MODS.na_dmg_cap, target: { element: "<element>" } }],
            15: [{ value: 7.5, statName: MODS.na_dmg_cap, target: { element: "<element>" } }]
        }
    },

    "striking art": {
        "elementSuffix": [
            { value: 10, statName: MODS.skill_dmg_cap, target: { element: "<element>" } },
            { value: 5, statName: MODS.na_dmg_cap, target: { element: "<element>" } }
        ]
    },

    "surge": {
        "unboosted": [
            { value: (i) => HPScalingFormula(i.hp, 5, 35), statName: MODS.da, target: { element: "<element>" } },
            { value: (i) => HPScalingFormula(i.hp, 5, 35), statName: MODS.ta, target: { element: "<element>" } }
        ]
    },

    "sweep": {
        "big": {
            10: [{ value: 15, statName: MODS.normal_might, target: { element: "<element>", weapon: "staff" } }],
            15: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>", weapon: "staff" } }]
        },
    },

    "tempering": {
        "medium odious": {
            10: [{ value: 3.84, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 18000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }],
            15: [{ value: 5.4, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 21600, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }]
        },
        "small": {
            10: [{ value: 2.5, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 10000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }],
            15: [{ value: 3.5, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 12500, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 3.2, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 15000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }],
            15: [{ value: 4.5, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 18000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }]
        },
        "big": {
            10: [{ value: 4, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 20000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }],
            15: [{ value: 5.5, statName: MODS.skill_dmg_cap, target: { element: "<element>" } }, { value: 25000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }]
        },
    },

    "trium": {
        "small odious": {
            10: [{ value: 3, statName: MODS.ta, target: { element: "<element>" } }, { value: 3, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 4.2, statName: MODS.ta, target: { element: "<element>" } }, { value: 4.2, statName: MODS.da, target: { element: "<element>" } }]
        },
        "medium odious": {
            10: [{ value: 4.2, statName: MODS.ta, target: { element: "<element>" } }, { value: 4.2, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 6, statName: MODS.ta, target: { element: "<element>" } }, { value: 6, statName: MODS.da, target: { element: "<element>" } }]
        },
        "small": {
            10: [{ value: 2.5, statName: MODS.ta, target: { element: "<element>" } }, { value: 2.5, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 3.5, statName: MODS.ta, target: { element: "<element>" } }, { value: 3.5, statName: MODS.da, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 3.5, statName: MODS.ta, target: { element: "<element>" } }, { value: 3.5, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 5, statName: MODS.ta, target: { element: "<element>" } }, { value: 5, statName: MODS.da, target: { element: "<element>" } }],
            20: [{ value: 6, statName: MODS.ta, target: { element: "<element>" } }, { value: 6, statName: MODS.da, target: { element: "<element>" } }],
            25: [{ value: 7, statName: MODS.ta, target: { element: "<element>" } }, { value: 7, statName: MODS.da, target: { element: "<element>" } }],
        },
        "big": {
            10: [{ value: 5, statName: MODS.ta, target: { element: "<element>" } }, { value: 5, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 7, statName: MODS.ta, target: { element: "<element>" } }, { value: 7, statName: MODS.da, target: { element: "<element>" } }],
        },
        "big ii": {
            10: [{ value: 7, statName: MODS.ta, target: { element: "<element>" } }, { value: 7, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 9, statName: MODS.ta, target: { element: "<element>" } }, { value: 9, statName: MODS.da, target: { element: "<element>" } }],
        },
        "massive": {
            10: [{ value: 10, statName: MODS.ta, target: { element: "<element>" } }, { value: 10, statName: MODS.da, target: { element: "<element>" } }],
            15: [{ value: 14, statName: MODS.ta, target: { element: "<element>" } }, { value: 14, statName: MODS.da, target: { element: "<element>" } }],
        },
    },

    "tyranny": {
        "big odious": {
            10: [{ value: 18, statName: MODS.od_might, target: { element: "<element>" } }, { value: 10, statName: MODS.hp_cut, target: { element: "<element>" }, unboosted: true }],
            15: [{ value: 21.6, statName: MODS.od_might, target: { element: "<element>" } }, { value: 10, statName: MODS.hp_cut, target: { element: "<element>" }, unboosted: true }]
        },
        "big": {
            10: [{ value: 15, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 10, statName: MODS.hp_cut, target: { element: "<element>" }, unboosted: true }],
            15: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 10, statName: MODS.hp_cut, target: { element: "<element>" }, unboosted: true }],
        },
        "massive": {
            10: [{ value: 18, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 10, statName: MODS.hp_cut, target: { element: "<element>" }, unboosted: true }],
            15: [{ value: 23, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 10, statName: MODS.hp_cut, target: { element: "<element>" }, unboosted: true }],
            20: [{ value: 25.5, statName: MODS.normal_might, target: { element: "<element>" } }, { value: 10, statName: MODS.hp_cut, target: { element: "<element>" }, unboosted: true }],
        },
    },

    // Unboostable; first skills apply to the Ultima weapon's own weapon type, keyed by selection tag
    "ultima": {
        "1:atk": ultimaFirstSkill([25, 30, 35], [10, 15, 20]),
        "1:ma": ultimaFirstSkill([15, 20, 25], [10, 15, 20], { [MODS.da]: [20, 22.5, 25], [MODS.ta]: [20, 22.5, 25] }),
        "1:hp": ultimaFirstSkill([15, 20, 25], [20, 25, 30]),
        "1:stamina": ultimaFirstSkill([15, 20, 25], [15, 20, 25], {}, (sl) => ({ value: (i) => StaminaFormula(i.hp, "big ii", sl, 53.7), statName: MODS.normal_stamina })),
        "1:enmity": ultimaFirstSkill([15, 20, 25], [10, 15, 20], {}, (sl) => ({ value: (i) => EnmityFormula(i.hp, { 10: 10, 15: 12.5, 20: 13.5 }[sl]), statName: MODS.normal_enmity })),
        "1:crit": ultimaFirstSkill([15, 20, 25], [10, 15, 20], { [MODS.crit_rate]: [15, 17.5, 20] }),
        "2:auto": [{ value: 10, statName: MODS.na_dmg_cap, target: "all", mutualHighest: "na dmg cap" }],
        "2:skill": [{ value: 50, statName: MODS.skill_dmg_cap, target: "all", mutualHighest: "skill dmg cap" }],
        "2:ca": [{ value: 50, statName: MODS.ca_dmg_cap, target: "all", mutualHighest: "ca dmg cap" }],
        "2:cb": [{ value: 50, statName: MODS.cb_dmg_cap, target: "all", mutualHighest: "cb dmg cap" }],
        "3:cap": [{ value: 10, statName: MODS.dmg_cap, target: "all" }],
        "3:healing": [{ value: 50, statName: MODS.heal_cap, target: "all" }],
        "3:seraphic": [{ value: 25, statName: MODS.elem_dmg_amp, target: "all", mutualHighest: "elem amp" }],
        "3:cbgain": [{ value: 10, statName: MODS.charge_bar_gain, target: "all" }],
    },

    // Selected Dark Opus second skills (Revelations), keyed by "2:<selection>[:<upgrade>]"; they affect every ally.
    // They upgrade at level 210 (Ruber/Albus/Ater/Pallidus) and 240 (II), adding stats to the base cap.
    "dark opus": {
        ...opusRevelation("auto", MODS.na_dmg_cap, 10, [[MODS.da, 2.5, 5], [MODS.ta, 2.5, 5]]),
        // TODO: skill hit rate has no grid stat yet
        ...opusRevelation("skill", MODS.skill_dmg_cap, 50, [/* ["skill hit rate", 5, 10] */]),
        ...opusRevelation("ca", MODS.ca_dmg_cap, 50, [[MODS.sp_ca_dmg_cap, 2.5, 5]]),
        ...opusRevelation("cb", MODS.cb_dmg_cap, 50, [[MODS.fc_dmg_cap, 10, 20]]),
        // Unboostable third skills (Pendulum keys) affect every ally, except Divine Ruination/Honing/Fathoms, which affect allies
        // of the weapon's element; stats with when: { elementAura: true } apply only while the
        // weapon element's Omega, Taboo or Optimus boost is at least 280%. Boostable ones are listed in opusBoostableSkills.
        "3:apple": [{ value: 100, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 30, statName: MODS.ca_dmg_cap, target: "all" }],
        "3:conduct": [{ value: 5, statName: MODS.turn_dmg, target: "all" }],
        "3:echo": [{ value: 20, statName: MODS.bonus_dmg, target: "all", mutualHighest: "passive a echo" }, { value: -100, statName: MODS.charge_bar_gain, target: "all" }],
        "3:ruination": opusDivineSkill([[MODS.da, 25], [MODS.ta, 25], [MODS.na_dmg_amp_sp, 10]]),
        "3:honing": opusDivineSkill([[MODS.skill_dmg_cap_sp, 30], [MODS.skill_dmg_amp_sp, 10]]),
        "3:fathoms": opusDivineSkill([[MODS.cb_dmg_amp, 100], [MODS.fc_dmg_amp, 100], [MODS.ca_dmg_amp_sp, 10]]),
    },

    "verity": {
        "small": {
            10: [{ value: 2.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 3.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
            20: [{ value: 4.0, statName: MODS.crit_rate, target: { element: "<element>" } }]
        },
        "medium": {
            10: [{ value: 5.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 6.5, statName: MODS.crit_rate, target: { element: "<element>" } }],
            20: [{ value: 7.5, statName: MODS.crit_rate, target: { element: "<element>" } }],
        },
        "big": {
            10: [{ value: 8.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 10.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
            20: [{ value: 11.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
        },
        "big ii": {
            10: [{ value: 10.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 12.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
        },
        "massive": {
            10: [{ value: 16.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
            15: [{ value: 20.0, statName: MODS.crit_rate, target: { element: "<element>" } }],
        },
    },
    "verve": {
        "medium": {
            10: [{ value: 15, statName: MODS.hp, target: { element: "<element>" } }, { value: (i) => StaminaFormula(i.hp, "medium", 10, 65), statName: MODS.normal_stamina, target: { element: "<element>" } }],
            15: [{ value: 17, statName: MODS.hp, target: { element: "<element>" } }, { value: (i) => StaminaFormula(i.hp, "medium", 15, 65), statName: MODS.normal_stamina, target: { element: "<element>" } }]
        },
    },

    // Odious count skills, named "<element prefix> <skill>" (e.g. "Doomfire's Vitiation"): per weapon with a matching
    // Taboo skill, for allies of that element. Vitiation and Execration are unboostable; Guile is boosted by the Taboo aura.
    "vitiation": [
        { value: tabooValue(4), statName: MODS.ex_might, target: { element: "<element>" } },
        { value: tabooValue(2), statName: MODS.dmg_cap_sp, target: { element: "<element>" } }
    ],
    "execration": [
        { value: tabooValue(3), statName: MODS.ca_dmg_amp, target: { element: "<element>" } },
        { value: tabooValue(1.5), statName: MODS.sp_ca_dmg_cap, target: { element: "<element>" } }
    ],
    "guile": [{ value: tabooValue(3), statName: MODS.skill_dmg_amp, target: { element: "<element>" } }],

    // Fortified <weapon group> (Militis weapons), any name: 4 DEF to every ally per equipped weapon of the source weapon's
    // type (the group name is not used, e.g. "Fortified Blade" is on a katana), of any element, up to 20 per copy.
    "fortified": [{ value: weaponTypeValue(4), statName: MODS.def, target: "all", maxValue: 20 }],

    // Standardized event weapon first skills, keyed by size word (see eventWeaponElements): Armed/Clawed are big/medium
    // EX Might and Resilient/Willed big/medium EX HP (wiki EX Might and EX Aegis tables; Big EX Aegis SL15 is unknown).
    "event weapon": {
        Armed: { 10: [{ value: 15, statName: MODS.ex_might, target: { element: "<element>" } }], 15: [{ value: 18, statName: MODS.ex_might, target: { element: "<element>" } }] },
        Clawed: { 10: [{ value: 12, statName: MODS.ex_might, target: { element: "<element>" } }], 15: [{ value: 14.5, statName: MODS.ex_might, target: { element: "<element>" } }] },
        Resilient: { 10: [{ value: 15, statName: MODS.hp, target: { element: "<element>" } }] },
        Willed: { 10: [{ value: 12, statName: MODS.hp, target: { element: "<element>" } }], 15: [{ value: 14.5, statName: MODS.hp, target: { element: "<element>" } }] },
    },

    // Omega Trituration (e.g. "Knightcode's Trituration") has no tier, so it parses as small; see triturationValue.
    "trituration": {
        "small omega": { 10: [{ value: triturationValue, statName: MODS.normal_might, target: { element: "<element>" } }] }
    },

    "vivification": [
        { value: ({ weapons, omegaPrefix }) => 2 * countWeapons(weapons, hasSkillWithPrefix(omegaPrefix)), statName: MODS.ex_might, target: "all" },
        { value: ({ weapons, omegaPrefix }) => countWeapons(weapons, hasSkillWithPrefix(omegaPrefix)), statName: MODS.dmg_cap, target: "all" }
    ],

    "voltage": {
        "I": [{ value: voltageValue(4), statName: MODS.ex_might_sp, target: "all" }],
        "II": [{ value: voltageValue(8), statName: MODS.ex_might_sp, target: "all" }]
    },

    "wrath": {
        "unboosted": [
            { value: weaponTypeValue(2, 10), statName: MODS.ex_might_sp, target: "all" },
            { value: weaponTypeValue(1, 10), statName: MODS.hp, target: "all" },
            { value: weaponTypeValue(1, 10), statName: MODS.da, target: "all" },
            { value: weaponTypeValue(1, 10), statName: MODS.ta, target: "all" }
        ]
    },

    "zenith art": {
        "elementSuffix": [
            { value: 10, statName: MODS.skill_dmg_cap, target: { element: "<element>" } },
            { value: 10, statName: MODS.ca_dmg_cap, target: { element: "<element>" } }
        ]
    },

    "zenith strike": {
        "elementSuffix": [
            { value: 10, statName: MODS.ca_dmg_cap, target: { element: "<element>" } },
            { value: 5, statName: MODS.na_dmg_cap, target: { element: "<element>" } }
        ]
    },

    /// Uniques
    //draconic weapons and draconic weapons provenance
    "Wilnas's Firestorm": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: MODS.ex_might, target: { element: "fire" } }],
    "Wamdus's Flood": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: MODS.ex_might, target: { element: "water" } }],
    "Galleon's Landslide": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: MODS.ex_might, target: { element: "earth" } }],
    "Ewiyar's Gale": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: MODS.ex_might, target: { element: "wind" } }],
    "Lu Woh's Authority": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: MODS.ex_might, target: { element: "light" } }],
    "Fediel's Eclipse": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: MODS.ex_might, target: { element: "dark" } }],

    //exaltos
    "Odious Exalto Ardendi": [
        { value: 25, statName: MODS.fire_od, aura: "Taboo Doomfire's" }
    ],
    "Odious Exalto Aquae": [
        { value: 25, statName: MODS.water_od, aura: "Taboo Allowater's" }
    ],
    "Odious Exalto Caliginis": [
        { value: 25, statName: MODS.dark_od, aura: "Taboo Netherfell's" }
    ],
    "Omega Exalto Ardendi": [
        { value: 20, statName: MODS.fire_omega, aura: "Ironflame's" }
    ],
    "Omega Exalto Aquae": [
        { value: 20, statName: MODS.water_omega, aura: "Oceansoul's" }
    ],
    "Omega Exalto Terrae": [
        { value: 20, statName: MODS.earth_omega, aura: "Lifetree's" }
    ],
    "Omega Exalto Aeros": [
        { value: 20, statName: MODS.wind_omega, aura: "Stormwyrm's" }
    ],
    "Omega Exalto Luminis": [
        { value: 20, statName: MODS.light_omega, aura: "Knightcode's" }
    ],
    "Omega Exalto Caliginis": [
        { value: 20, statName: MODS.dark_omega, aura: "Mistfall's" }
    ],

    "Optimus Exalto Ardendi": [
        { value: 30, statName: MODS.fire_optimus, aura: "Fire's" },
        { value: 30, statName: MODS.fire_optimus, aura: "Hellfire's" },
        { value: 30, statName: MODS.fire_optimus, aura: "Inferno's" },
    ],
    "Optimus Exalto Aquae": [
        { value: 30, statName: MODS.water_optimus, aura: "Water's" },
        { value: 30, statName: MODS.water_optimus, aura: "Tsunami's" },
        { value: 30, statName: MODS.water_optimus, aura: "Hoarfrost's" },
    ],
    "Optimus Exalto Terrae": [
        { value: 30, statName: MODS.earth_optimus, aura: "Earth's" },
        { value: 30, statName: MODS.earth_optimus, aura: "Mountain's" },
        { value: 30, statName: MODS.earth_optimus, aura: "Terra's" },
    ],
    "Optimus Exalto Aeros": [
        { value: 30, statName: MODS.wind_optimus, aura: "Wind's" },
        { value: 30, statName: MODS.wind_optimus, aura: "Whirlwind's" },
        { value: 30, statName: MODS.wind_optimus, aura: "Ventosus's" },
    ],
    "Optimus Exalto Luminis": [
        { value: 30, statName: MODS.light_optimus, aura: "Light's" },
        { value: 30, statName: MODS.light_optimus, aura: "Thunder's" },
        { value: 30, statName: MODS.light_optimus, aura: "Zion's" },
    ],
    "Optimus Exalto Caliginis": [
        { value: 30, statName: MODS.dark_optimus, aura: "Dark's" },
        { value: 30, statName: MODS.dark_optimus, aura: "Hatred's" },
        { value: 30, statName: MODS.dark_optimus, aura: "Oblivion's" },
    ],
    //nwf
    "Tidings of the New World": {
        10: [{ value: 18, statName: MODS.ex_might, target: "all" }, { value: 12, statName: MODS.hp, target: "all" }],
        15: [{ value: 23, statName: MODS.ex_might, target: "all" }, { value: 14.5, statName: MODS.hp, target: "all" }]
    },
    ...sephiraSkills(),
    // Beast Essence: second skills of the beast weapons ("Essence of the <direction>", and Qilin Bow's Culmination of
    // Nightfall), 5.5/7/10 DMG cap at SL10/15/20 for allies of the weapon's element.
    ...Object.fromEntries(["Essence of the East", "Essence of the West", "Essence of the North", "Essence of the South", "Culmination of Nightfall"]
        .map(name => [name, Object.fromEntries([[10, 5.5], [15, 7], [20, 10]].map(([sl, value]) => [sl, [{ value, statName: MODS.dmg_cap, target: { element: "<element>" } }]]))])),
    ...newWorldFirstSkills(["Empress-Justice's Virtue", "Lovers-Death's Demise", "Fool-Hanged Man's Perseverance", "Magician-Tower's Calamity",
        "Hermit-Temperance's Accord", "Chariot-Star's Wish", "Strength-Devil's Seduction", "High Priestess-Moon's Bewitching",
        "Emperor-Judgement's Awakening", "Hierophant-Sun's Blessing"]),
    // Ancestral weapons (unboostable, SL10/SL15): first skills use the Ancestral (massive) size of their skill, second skills
    // are Covenants. All affect allies of the weapon's element. Lu Woh's Horn's White Covenant is not added.
    "Firestorm's Enmity": { 10: [{ value: (i) => EnmityFormula(i.hp, 15), statName: MODS.normal_enmity, target: { element: "<element>" } }], 15: [{ value: (i) => EnmityFormula(i.hp, 18.75), statName: MODS.normal_enmity, target: { element: "<element>" } }] },
    "Flood's Verity": { 10: [{ value: 16, statName: MODS.crit_rate, target: { element: "<element>" } }], 15: [{ value: 20, statName: MODS.crit_rate, target: { element: "<element>" } }] },
    "Landslide's Mystery": { 10: [{ value: 20, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }], 15: [{ value: 25, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }] },
    "Gale's Might": { 10: [{ value: 25, statName: MODS.normal_might, target: { element: "<element>" } }], 15: [{ value: 33, statName: MODS.normal_might, target: { element: "<element>" } }] },
    "Authority's Trium": {
        10: [{ value: 10, statName: MODS.da, target: { element: "<element>" } }, { value: 10, statName: MODS.ta, target: { element: "<element>" } }],
        15: [{ value: 14, statName: MODS.da, target: { element: "<element>" } }, { value: 14, statName: MODS.ta, target: { element: "<element>" } }]
    },
    "Eclipse's Stamina": {
        10: [{ value: (i) => StaminaFormula(i.hp, "ancestral", 10, 50.4), statName: MODS.normal_stamina, target: { element: "<element>" } }],
        15: [{ value: (i) => StaminaFormula(i.hp, "ancestral", 15, 50.4), statName: MODS.normal_stamina, target: { element: "<element>" } }]
    },
    "Vermillion Covenant": [{ value: (i) => HPScalingFormula(i.hp, 10000, 60000), statName: MODS.dmg_supp, target: { element: "<element>" } }],
    "Gold Covenant": [{ value: 400000, statName: MODS.ca_dmg_supp, target: { element: "<element>" } }],
    "Emerald Covenant": [{ value: 100000, statName: MODS.skill_dmg_supp, target: { element: "<element>" } }],
    "Black Covenant": [{ value: (i) => HPScalingFormula(i.hp, 600000, 100000), statName: MODS.ca_dmg_supp, target: { element: "<element>" } }],
    // Critical-hit supplemental DMG (when: { crit: true }): Wamdus's Cnidocyte for water allies, Hollowsky Bow for bow and gun allies
    // Standardized event weapon second skills: only as the MC's mainhand.
    "Synchronized Artistry": [
        { value: 20, statName: MODS.da, target: { mc: true }, source: { slot: "mh" } },
        { value: 10, statName: MODS.ta, target: { mc: true }, source: { slot: "mh" } }
    ],
    "Technical Artistry": [{ value: 20, statName: MODS.skill_dmg, target: { mc: true }, source: { slot: "mh" } }],
    "Covert Artistry": [{ value: 20, statName: MODS.weapon_ca_dmg, target: { mc: true }, source: { slot: "mh" } }],
    // Memoria Azuria: big EX Might for every ally, and 10 C.A. DMG cap for allies of its element (light) as the mainhand.
    "Bonds of Blue": { 10: [{ value: 15, statName: MODS.ex_might, target: "all" }], 15: [{ value: 18, statName: MODS.ex_might, target: "all" }] },
    "Always and Forever": [{ value: 10, statName: MODS.ca_dmg_cap, target: { element: "<element>" }, source: { slot: "mh" } }],
    "Azure Covenant": [{ value: 50000, statName: MODS.dmg_supp, target: { element: "water" }, when: { crit: true } }],
    "Deleterious Covenant": [{ value: 30000, statName: MODS.dmg_supp, target: { weapon: ["bow", "gun"] }, when: { crit: true } }],
    "Sephirath Haton": [
        { value: 8, statName: MODS.na_dmg_amp, target: { weapon: "staff" } }, { value: 8, statName: MODS.na_dmg_amp, target: { weapon: "axe" } }
    ],
    //celestials
    "Guiding Star's Splendor": [
        { value: 30, statName: MODS.normal_might, target: "all" }, { value: 25, statName: MODS.def, target: "all" }, { value: 30, statName: MODS.hp, target: "all" }
    ],
    "Star-Sea Sovereign's Decree": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "sabre" } }, { value: 5, statName: MODS.da, target: { weapon: "sabre" } }, { value: 5, statName: MODS.ta, target: { weapon: "sabre" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "sabre" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "sabre" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "sabre" } }
    ],
    "Dualblade Flash's Bond": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "dagger" } }, { value: 5, statName: MODS.da, target: { weapon: "dagger" } }, { value: 5, statName: MODS.ta, target: { weapon: "dagger" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "dagger" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "dagger" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "dagger" } }
    ],
    "Dawnfinder's Calm": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "spear" } }, { value: 5, statName: MODS.da, target: { weapon: "spear" } }, { value: 5, statName: MODS.ta, target: { weapon: "spear" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "spear" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "spear" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "spear" } }
    ],
    "Pillar-Smasher's Conviction": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "axe" } }, { value: 5, statName: MODS.da, target: { weapon: "axe" } }, { value: 5, statName: MODS.ta, target: { weapon: "axe" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "axe" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "axe" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "axe" } }
    ],
    "Ultimate Wisdom's Shine": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "staff" } }, { value: 5, statName: MODS.da, target: { weapon: "staff" } }, { value: 5, statName: MODS.ta, target: { weapon: "staff" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "staff" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "staff" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "staff" } }
    ],
    "Cloud of Howling Twilight": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "gun" } }, { value: 5, statName: MODS.da, target: { weapon: "gun" } }, { value: 5, statName: MODS.ta, target: { weapon: "gun" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "gun" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "gun" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "gun" } }
    ],
    "Realm-Breaker's Animus": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "melee" } }, { value: 5, statName: MODS.da, target: { weapon: "melee" } }, { value: 5, statName: MODS.ta, target: { weapon: "melee" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "melee" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "melee" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "melee" } }
    ],
    "Heaven-Eye's Light": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "bow" } }, { value: 5, statName: MODS.da, target: { weapon: "bow" } }, { value: 5, statName: MODS.ta, target: { weapon: "bow" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "bow" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "bow" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "bow" } }
    ],
    "Mystic Musician's Melody": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "harp" } }, { value: 5, statName: MODS.da, target: { weapon: "harp" } }, { value: 5, statName: MODS.ta, target: { weapon: "harp" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "harp" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "harp" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "harp" } }
    ],
    "Cyclic Rebirth's Reverie": [
        { value: 20, statName: MODS.ex_might, target: "all" }, { value: 10, statName: MODS.da, target: "all" }, { value: 5, statName: MODS.ta, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 5, statName: MODS.ca_dmg_cap, target: "all" }, { value: 5, statName: MODS.dmg_cap, target: "all" },
        { value: 20, statName: MODS.ex_might, target: { weapon: "katana" } }, { value: 5, statName: MODS.da, target: { weapon: "katana" } }, { value: 5, statName: MODS.ta, target: { weapon: "katana" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { weapon: "katana" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { weapon: "katana" } }, { value: 5, statName: MODS.dmg_cap, target: { weapon: "katana" } }
    ],
    //destroyers; tier I only affects the MC, later tiers affect all allies of the weapon's element
    "Destruction's Godblade I": [
        { value: 25, statName: MODS.ex_might, target: { element: "<element>", mc: true } }, { value: 15, statName: MODS.bonus_des_dmg, target: { element: "<element>", mc: true } }
    ],
    "Destruction's Godblade II": [
        { value: 25, statName: MODS.ex_might, target: { element: "<element>" } }, { value: 15, statName: MODS.bonus_des_dmg, target: { element: "<element>" } }
    ],
    "Destruction's Godblade III": [
        { value: 35, statName: MODS.ex_might, target: { element: "<element>" }}, { value: 20, statName: MODS.bonus_des_dmg, target: { element: "<element>" }}
    ],
    "Rebirth's Godshield I": [
        { value: 20, statName: MODS.hp, target: { element: "<element>", mc: true } }, { value: 5, statName: MODS.bonus_des_dmg_ca, target: { element: "<element>", mc: true } }
    ],
    "Rebirth's Godshield II": [
        { value: 20, statName: MODS.hp, target: { element: "<element>" } }, { value: 5, statName: MODS.bonus_des_dmg_ca, target: { element: "<element>" } }
    ],
    "Rebirth's Godshield III": [
        { value: 30, statName: MODS.hp, target: { element: "<element>" }}, { value: 10, statName: MODS.bonus_des_dmg_ca, target: { element: "<element>" }}
    ],
    // Selected Destroyer third skills (Godstrike/Godflair/Godheart), named "Destroyer 3:<selection>:<element>[:II]".
    // Active only while the weapon element's Omega, Taboo or Optimus boost is at least 280%.
    // Entries are [statName, value, mutualHighest category].
    destroyer: {
        auto: [[MODS.na_dmg_cap, 10, "na dmg cap"], [MODS.na_dmg_supp_sp, 20000]],
        skill: [[MODS.skill_dmg_cap, 50, "skill dmg cap"], [MODS.skill_dmg_supp_sp, 30000]],
        ca: [[MODS.ca_dmg_cap, 50, "ca dmg cap"], [MODS.ca_dmg_supp_sp, 300000]],
        common: [[MODS.elem_dmg_amp, 30, "elem amp"], ["<advantage> reduction", 30]],
    },
    // Seraphic weapons' first skills: SR, SSR and upgraded SSR (e.g. Sword of Valorblaze) tiers.
    ...seraphicBlessings(["Michael's Blessing", "Gabriel's Blessing", "Uriel's Blessing", "Raphael's Blessing", "Teachers' Guidance", "Debauchery's Sway"]),
    //mainhand-only Hraesvelgr skills; Geisa Ari only affects the MC
    "Geisa Ari": [
        { value: 30, statName: MODS.na_dmg_amp, target: { mc: true }, source: { slot: "mh" } }
    ],
    "Mikill Las": mikillLas(-100),
    "Mikill Las II": mikillLas(-50),
    "Mikill Las III": mikillLas(0),
}

// Celestial weapon-type skills have a "II" upgrade adding 10 ele atk for the matching weapon type
for (const name of ["Star-Sea Sovereign's Decree", "Dualblade Flash's Bond", "Dawnfinder's Calm", "Pillar-Smasher's Conviction", "Ultimate Wisdom's Shine", "Cloud of Howling Twilight", "Realm-Breaker's Animus", "Heaven-Eye's Light", "Mystic Musician's Melody", "Cyclic Rebirth's Reverie"]) {
    const base = weaponSkillData[name];
    const { target } = base.find(stat => stat.target !== "all");
    weaponSkillData[`${name} II`] = [...base, { value: 10, statName: MODS.elem_atk, target }];
}

// Beast weapons' positional first skills, named "<Optimus prefix> <First|Second|Third|Fourth> <skill>": boostable, for the
// matching-element ally in that 1-based party position (target.slot), keyed by lowercase "<position> <skill>".
weaponSkillData.positional = {
    "first dash": {
        // First Dash also lowers ATK by 15%, a separate modifier from the grid stats:
        // { value: -15, statName: "atk", target: { element: "<element>" }, unboosted: true }
        10: [{ value: 5, statName: MODS.ta, target: { element: "<element>" } }],
        15: [{ value: 7, statName: MODS.ta, target: { element: "<element>" } }]
    },
    "second insignia": weaponSkillData.insignia.big,
    // Third Spur's SL10 value is unknown.
    "third spur": { 15: [{ value: 18, statName: MODS.weapon_ca_dmg, target: { element: "<element>" } }] },
    "fourth pursuit": {
        10: [{ value: 10, statName: MODS.bonus_dmg, target: { element: "<element>" }, ...pursuitBonusDmg }, { value: -30, statName: MODS.charge_bar_gain, target: { element: "<element>" }, unboosted: true }],
        15: [{ value: 12, statName: MODS.bonus_dmg, target: { element: "<element>" }, ...pursuitBonusDmg }, { value: -30, statName: MODS.charge_bar_gain, target: { element: "<element>" }, unboosted: true }]
    },
};

// Summon auras, keyed by summon ID, then "main" (main and support summon) or "sub" (sub summon slots), then uncap.
// Uncap keys are 0, 3, 4, 5 (stars) and t1–t5 (transcendence stages); only the levels where the aura changes are listed,
// and a summon uses the highest listed level at or below its uncap (see summonAuraLevel in calcData.js).
// Entries are aura boosts ({ value, aura: <weapon skill prefix> }) or stats like weapon skill stats ({ value, statName, target }).
// Summon stats do not count toward grid caps. Supplemental damage based on the foe's max HP (Robur summons and Belial) is
// mutual-highest ("summon foe hp supp"). Summons left out or partly calculated are listed in missing-skill-data.md.
// Effects with source: { slot: "s-main" } don't apply from the support summon (e.g. Optimus summons' Elemental ATK from t4).
// Elemental ATK auras use MODS.elem_atk, Normal ATK (and "allies' ATK") auras use MODS.normal_might.

// An elemental ATK aura that starts at `start` on turn 1 and rises by `perTurn` each turn, up to `max`.
const summonTurnBoost = (start, perTurn, max) => ({ turn }) => Math.min(start + perTurn * (turn - 1), max);
// An effect that applies only to allies at or above `threshold`% HP.
const summonHPThreshold = (threshold, value) => ({ hp }) => hp >= threshold ? value : 0;
// An Odious summon main aura: `base` plus `perWeapon` for each equipped Odious weapon of the aura's element, up to a total of `max`.
// Every Odious weapon is assumed to be at exorcision level 5.
const odiousSummonAura = (aura, base, perWeapon, max) => ({
    value: ({ weapons }) => Math.min(max, base + perWeapon * countWeapons(weapons ?? [], weapon => weapon.series === "odious" && weapon.element?.toLowerCase() === odiousMods[aura].toLowerCase())),
    aura
});

const summonAuraData = {
    // Agni
    2040094000: {
        main: {
            0: [{ value: 80, aura: "Fire's" }, { value: 80, aura: "Hellfire's" }, { value: 80, aura: "Inferno's" }],
            3: [{ value: 120, aura: "Fire's" }, { value: 120, aura: "Hellfire's" }, { value: 120, aura: "Inferno's" }],
            4: [{ value: 140, aura: "Fire's" }, { value: 140, aura: "Hellfire's" }, { value: 140, aura: "Inferno's" }],
            5: [{ value: 150, aura: "Fire's" }, { value: 150, aura: "Hellfire's" }, { value: 150, aura: "Inferno's" }],
            t3: [{ value: 160, aura: "Fire's" }, { value: 160, aura: "Hellfire's" }, { value: 160, aura: "Inferno's" }],
            t4: [{ value: 160, aura: "Fire's" }, { value: 160, aura: "Hellfire's" }, { value: 160, aura: "Inferno's" }, { value: 30, statName: MODS.elem_atk, target: { element: "fire" }, source: { slot: "s-main" } }],
            t5: [{ value: 170, aura: "Fire's" }, { value: 170, aura: "Hellfire's" }, { value: 170, aura: "Inferno's" }, { value: 30, statName: MODS.elem_atk, target: { element: "fire" }, source: { slot: "s-main" } }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 10, statName: MODS.hp, target: { element: "fire" } }],
            t5: [{ value: 20, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 20, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // Albacore
    2040024000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "dark" } }, { value: 20, statName: MODS.hp, target: { element: "dark" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "dark" } }, { value: 25, statName: MODS.hp, target: { element: "dark" } }],
        },
    },
    // Alex Louis Armstrong
    2040456000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.def, target: { element: "water" } }],
            3: [{ value: 90, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.def, target: { element: "water" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.def, target: { element: "water" } }],
        },
    },
    // All Might
    2040426000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 20, statName: MODS.cb_dmg, target: "all" }],
        },
    },
    // Alphonse Elric
    2040455000: {
        main: {
            3: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.skill_dmg, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.skill_dmg, target: "all" }],
        },
    },
    // Anat
    2040006000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Anat, for Love and War
    2040297000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Aoi Todo
    2040422000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
    },
    // Aphrodite
    2040216000: {
        main: {
            4: [{ value: 10, statName: MODS.def, target: { element: "light" } }],
        },
    },
    // Apollo
    2040023000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "light" } }],
            4: [{ value: 80, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Arbiter of Lies
    2040397000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.crit_rate, target: { element: "light" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.crit_rate, target: { element: "light" } }],
        },
    },
    // Artemis
    2040381000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "light" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: MODS.hp, target: { element: "light" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "light" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Asuna Kagurazaka
    2040434000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: "all" }],
            3: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
    },
    // Athena (Summer)
    2040369000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Athena (Summon)
    2040021000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 80, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 20, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // Audumbla
    2040045000: {
        main: {
            0: [{ value: 120, statName: MODS.cb_dmg, target: { element: "water" } }],
            3: [{ value: 150, statName: MODS.cb_dmg, target: { element: "water" } }],
        },
    },
    // Automagod Triumvirate
    2040394000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: { element: "dark" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.normal_might, target: { element: "dark" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "dark" } }],
        },
    },
    // Avaritia
    2040072000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "earth" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "earth" } }],
        },
    },
    // Baal (Summon)
    2040013000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["earth", "light"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["earth", "light"] } }],
            4: [{ value: 70, statName: MODS.elem_atk, target: { element: ["earth", "light"] } }, { value: 25, statName: MODS.hp, target: { element: ["earth", "light"] } }],
        },
    },
    // Bahamut
    2040003000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "dark" } }],
            5: [{ value: 150, statName: MODS.elem_atk, target: { element: "dark" } }],
            t1: [{ value: 150, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Baihu
    2040378000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
        sub: {
            5: [{ value: 20, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Bastet
    2040462000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "light" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.na_dmg_cap, target: { element: "light" } }, { value: 30000, statName: MODS.na_dmg_supp, target: "all" }],
            3: [{ value: 10, statName: MODS.na_dmg_cap, target: { element: "light" } }, { value: 50000, statName: MODS.na_dmg_supp, target: "all" }],
        },
    },
    // Bastet (Summer)
    2040437000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Beelzebub
    2040408000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 90, statName: MODS.elem_atk, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Beelzebub (Summer)
    2040429000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 90, statName: MODS.elem_atk, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Behemoth
    2040019000: {
        main: {
            0: [{ value: 120, statName: MODS.cb_dmg, target: { element: "dark" } }],
            3: [{ value: 150, statName: MODS.cb_dmg, target: { element: "dark" } }],
        },
    },
    // Belial
    2040347000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
        sub: {
            0: [{ value: 15000, statName: MODS.dmg_supp, target: "all", mutualHighest: "summon foe hp supp" }],
            3: [{ value: 20000, statName: MODS.dmg_supp, target: "all", mutualHighest: "summon foe hp supp" }],
            4: [{ value: 30000, statName: MODS.dmg_supp, target: "all", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Belial (Summer)
    2040411000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Bellringer Angel
    2040192000: {
        main: {
            0: [{ value: 20, statName: MODS.hp, target: { element: "light" } }],
            3: [{ value: 30, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Belmervolk (Summon)
    2040446000: {
        main: {
            0: [odiousSummonAura("Taboo Doomfire's", 40, 5, 60)],
            3: [odiousSummonAura("Taboo Doomfire's", 80, 10, 120)],
            4: [odiousSummonAura("Taboo Doomfire's", 100, 12.5, 150)],
            5: [odiousSummonAura("Taboo Doomfire's", 120, 15, 180)],
        },
    },
    // Blessed Wedding
    2040380000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.da, target: { element: "water" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }, { value: 15, statName: MODS.da, target: { element: "water" } }],
        },
    },
    // Blue Orbit
    2040184000: {
        main: {
            0: [{ value: 100, statName: MODS.cb_dmg, target: "all" }],
            3: [{ value: 150, statName: MODS.cb_dmg, target: "all" }],
        },
    },
    // Bonito
    2040167000: {
        main: {
            4: [{ value: 10, statName: MODS.def, target: { element: "water" } }],
        },
    },
    // Branwen
    2040060000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "water" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "water" } }],
        },
    },
    // Byakuya Kuchiki, Kenpachi Zaraki, and Mayuri Kurotsuchi
    2040459000: {
        main: {
            0: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.cb_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.cb_dmg, target: "all" }],
        },
    },
    // C.C.
    2040331000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.hp, target: "all" }],
            5: [{ value: 30, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.hp, target: "all" }],
        },
    },
    // Cassiopeia
    2040443000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: MODS.dmg_supp, target: { element: "wind" }, mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: MODS.dmg_supp, target: { element: "wind" }, mutualHighest: "summon foe hp supp" }],
        },
    },
    // Cat Parade
    2040312000: {
        main: {
            0: [{ value: 60, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 70, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Celeste Omega
    2040046000: {
        main: {
            0: [{ value: 50, aura: "Mistfall's" }],
            3: [{ value: 100, aura: "Mistfall's" }],
            4: [{ value: 120, aura: "Mistfall's" }],
            5: [{ value: 140, aura: "Mistfall's" }],
            t3: [{ value: 150, aura: "Mistfall's" }],
            t4: [{ value: 160, aura: "Mistfall's" }],
            t5: [{ value: 170, aura: "Mistfall's" }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.normal_might, target: { element: "dark" } }],
            t5: [{ value: 10, statName: MODS.normal_might, target: { element: "dark" } }, { value: 10, statName: MODS.def, target: { element: "dark" } }],
        },
    },
    // Cerberus (Summer)
    2040420000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Cerberus (Summon)
    2040032000: {
        main: {
            0: [{ value: 25, statName: MODS.elem_atk, target: { element: ["dark", "fire"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["dark", "fire"] } }],
            4: [{ value: 40, statName: MODS.elem_atk, target: { element: ["dark", "fire"] } }, { value: 3, statName: MODS.ta, target: { element: ["dark", "fire"] } }],
        },
    },
    // Cerberus, Hellhound Trifecta
    2040305000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Charybdis
    2040363000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "water" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: MODS.hp, target: { element: "water" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "water" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "water" } }],
        },
    },
    // Cocytus
    2040010000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 60, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Colossal Hermit
    2040373000: {
        main: {
            0: [{ value: 20, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.hp, target: { element: "light" } }, { value: 20, statName: MODS.def, target: { element: "light" } }],
            3: [{ value: 30, statName: MODS.elem_atk, target: { element: "light" } }, { value: 30, statName: MODS.hp, target: { element: "light" } }, { value: 30, statName: MODS.def, target: { element: "light" } }],
        },
    },
    // Colossus Omega
    2040034000: {
        main: {
            0: [{ value: 50, aura: "Ironflame's" }],
            3: [{ value: 100, aura: "Ironflame's" }],
            4: [{ value: 120, aura: "Ironflame's" }],
            5: [{ value: 140, aura: "Ironflame's" }],
            t3: [{ value: 150, aura: "Ironflame's" }],
            t4: [{ value: 160, aura: "Ironflame's" }],
            t5: [{ value: 170, aura: "Ironflame's" }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.normal_might, target: { element: "fire" } }],
            t5: [{ value: 10, statName: MODS.normal_might, target: { element: "fire" } }, { value: 10, statName: MODS.def, target: { element: "fire" } }],
        },
    },
    // Commander of Destruction
    2040438000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: MODS.dmg_supp, target: { element: "earth" }, mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: MODS.dmg_supp, target: { element: "earth" }, mutualHighest: "summon foe hp supp" }],
        },
    },
    // Corow
    2040044000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "light" } }, { value: 10, statName: MODS.hp, target: { element: "light" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "light" } }, { value: 15, statName: MODS.hp, target: { element: "light" } }],
            4: [{ value: 50, statName: MODS.normal_might, target: { element: "light" } }, { value: 20, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Crimson Spear, Ebony Scythe
    2040259000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["fire", "dark"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["fire", "dark"] } }, { value: 15, statName: MODS.hp, target: { element: ["fire", "dark"] } }],
        },
    },
    // Custos Citrullus
    2040168000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: { element: "earth" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "earth" } }, { value: 15, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Cutest Golden Statue in the Skies
    2040386000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 10, statName: MODS.def, target: { element: "earth" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.def, target: { element: "earth" } }],
        },
    },
    // Cybele
    2040036000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "earth" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "earth" } }],
            4: [{ value: 60, statName: MODS.normal_might, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Dancing Man
    2040337000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 20, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // Dark Angel Olivia
    2040005000: {
        main: {
            0: [{ value: 25, statName: MODS.normal_might, target: { element: "dark" } }, { value: 25, statName: MODS.hp, target: { element: "dark" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "dark" } }, { value: 40, statName: MODS.hp, target: { element: "dark" } }],
            4: [{ value: 60, statName: MODS.normal_might, target: { element: "dark" } }, { value: 40, statName: MODS.hp, target: { element: "dark" } }, { value: 25, statName: MODS.cb_dmg, target: "all" }],
        },
    },
    // Dark Flame Scion
    2040198000: {
        main: {
            0: [{ value: 30, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 40, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Death (SSR)
    2040238000: {
        main: {
            3: [{ value: 120, statName: MODS.normal_might, target: { element: "dark" } }],
            4: [{ value: 130, statName: MODS.normal_might, target: { element: "dark" } }],
            5: [{ value: 140, statName: MODS.normal_might, target: { element: "dark" } }],
        },
        sub: {
            3: [{ value: 7, statName: MODS.elem_dmg_amp, target: { element: "dark" } }],
            4: [{ value: 10, statName: MODS.elem_dmg_amp, target: { element: "dark" } }],
        },
    },
    // Deepflight Oyster
    2040371000: {
        main: {
            0: [{ value: 20, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.hp, target: { element: "water" } }, { value: 20, statName: MODS.def, target: { element: "water" } }],
            3: [{ value: 30, statName: MODS.elem_atk, target: { element: "water" } }, { value: 30, statName: MODS.hp, target: { element: "water" } }, { value: 30, statName: MODS.def, target: { element: "water" } }],
        },
    },
    // Deirdre
    2040095000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Delinquent Spirit
    2040325000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Demi Agni
    2040269000: {
        main: {
            0: [{ value: 70, aura: "Fire's" }, { value: 70, aura: "Hellfire's" }, { value: 70, aura: "Inferno's" }],
            3: [{ value: 110, aura: "Fire's" }, { value: 110, aura: "Hellfire's" }, { value: 110, aura: "Inferno's" }],
            4: [{ value: 130, aura: "Fire's" }, { value: 130, aura: "Hellfire's" }, { value: 130, aura: "Inferno's" }],
        },
    },
    // Demi Hades
    2040274000: {
        main: {
            0: [{ value: 70, aura: "Dark's" }, { value: 70, aura: "Hatred's" }, { value: 70, aura: "Oblivion's" }],
            3: [{ value: 110, aura: "Dark's" }, { value: 110, aura: "Hatred's" }, { value: 110, aura: "Oblivion's" }],
            4: [{ value: 130, aura: "Dark's" }, { value: 130, aura: "Hatred's" }, { value: 130, aura: "Oblivion's" }],
        },
    },
    // Demi Titan
    2040271000: {
        main: {
            0: [{ value: 70, aura: "Earth's" }, { value: 70, aura: "Mountain's" }, { value: 70, aura: "Terra's" }],
            3: [{ value: 110, aura: "Earth's" }, { value: 110, aura: "Mountain's" }, { value: 110, aura: "Terra's" }],
            4: [{ value: 130, aura: "Earth's" }, { value: 130, aura: "Mountain's" }, { value: 130, aura: "Terra's" }],
        },
    },
    // Demi Varuna
    2040270000: {
        main: {
            0: [{ value: 70, aura: "Water's" }, { value: 70, aura: "Tsunami's" }, { value: 70, aura: "Hoarfrost's" }],
            3: [{ value: 110, aura: "Water's" }, { value: 110, aura: "Tsunami's" }, { value: 110, aura: "Hoarfrost's" }],
            4: [{ value: 130, aura: "Water's" }, { value: 130, aura: "Tsunami's" }, { value: 130, aura: "Hoarfrost's" }],
        },
    },
    // Demi Zephyrus
    2040272000: {
        main: {
            0: [{ value: 70, aura: "Wind's" }, { value: 70, aura: "Whirlwind's" }, { value: 70, aura: "Ventosus's" }],
            3: [{ value: 110, aura: "Wind's" }, { value: 110, aura: "Whirlwind's" }, { value: 110, aura: "Ventosus's" }],
            4: [{ value: 130, aura: "Wind's" }, { value: 130, aura: "Whirlwind's" }, { value: 130, aura: "Ventosus's" }],
        },
    },
    // Demi Zeus
    2040273000: {
        main: {
            0: [{ value: 70, aura: "Light's" }, { value: 70, aura: "Thunder's" }, { value: 70, aura: "Zion's" }],
            3: [{ value: 110, aura: "Light's" }, { value: 110, aura: "Thunder's" }, { value: 110, aura: "Zion's" }],
            4: [{ value: 130, aura: "Light's" }, { value: 130, aura: "Thunder's" }, { value: 130, aura: "Zion's" }],
        },
    },
    // Destiny Nocturnes
    2040400000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "earth" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "earth" } }],
        },
    },
    // Diablo
    2040062000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "dark" } }, { value: 10, statName: MODS.hp, target: { element: "dark" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "dark" } }, { value: 15, statName: MODS.hp, target: { element: "dark" } }],
            4: [{ value: 50, statName: MODS.normal_might, target: { element: "dark" } }, { value: 20, statName: MODS.hp, target: { element: "dark" } }],
        },
    },
    // Dogu
    2040342000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Dragon Knights
    2040181000: {
        main: {
            0: [{ value: 10, statName: MODS.def, target: "all" }],
            3: [{ value: 20, statName: MODS.def, target: "all" }],
            4: [{ value: 30, statName: MODS.def, target: "all" }],
        },
    },
    // Dragon's Rage
    2040324000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 50, statName: MODS.elem_atk, target: "all" }, { value: 10, statName: MODS.hp, target: "all" }],
        },
    },
    // Druj
    2040133000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }, { value: 10, statName: MODS.hit_to_def, target: "all" }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Dynamic Merc Duo
    2040360000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Ebisu
    2040085000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Elil
    2040344000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Eren
    2040255000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["fire", "wind"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["fire", "wind"] } }, { value: 15, statName: MODS.hp, target: { element: ["fire", "wind"] } }],
        },
    },
    // Europa (Summon)
    2040225000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 160, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Ewiyar (Summon)
    2040406000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
        sub: {
            0: [{ value: 10, aura: "Wind's" }, { value: 10, aura: "Whirlwind's" }, { value: 10, aura: "Ventosus's" }],
            3: [{ value: 20, aura: "Wind's" }, { value: 20, aura: "Whirlwind's" }, { value: 20, aura: "Ventosus's" }],
            4: [{ value: 40, aura: "Wind's" }, { value: 40, aura: "Whirlwind's" }, { value: 40, aura: "Ventosus's" }],
        },
    },
    // Fafnir
    2040099000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Fairy Princess
    2040442000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "light" } }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: MODS.dmg_supp, target: { element: "light" }, mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: MODS.dmg_supp, target: { element: "light" }, mutualHighest: "summon foe hp supp" }],
        },
    },
    // Fediel (Summon)
    2040418000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
        sub: {
            0: [{ value: 10, aura: "Dark's" }, { value: 10, aura: "Hatred's" }, { value: 10, aura: "Oblivion's" }],
            3: [{ value: 20, aura: "Dark's" }, { value: 20, aura: "Hatred's" }, { value: 20, aura: "Oblivion's" }],
            4: [{ value: 40, aura: "Dark's" }, { value: 40, aura: "Hatred's" }, { value: 40, aura: "Oblivion's" }],
        },
    },
    // Fenrir
    2040049000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "water" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "water" } }],
            4: [{ value: 40, statName: MODS.normal_might, target: { element: "water" } }],
        },
    },
    // Flamek Pact
    2040309000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 30, statName: MODS.crit_rate, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 30, statName: MODS.crit_rate, target: { element: "dark" } }],
        },
    },
    // Forest Ranger
    2040219000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "earth" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "earth" } }],
        },
    },
    // Freyr (Summon)
    2040281000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Freyr (Yukata)
    2040374000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // From Ladiva with Love
    2040329000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "light" } }],
        },
    },
    // Frost Lord's Army
    2040384000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "water" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "water" } }],
        },
    },
    // Gabriel (Summon)
    2040311000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "water" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.dmg_cap, target: { element: "water" } }],
            3: [{ value: 10, statName: MODS.dmg_cap, target: { element: "water" } }],
            4: [{ value: 15, statName: MODS.dmg_cap, target: { element: "water" } }],
        },
    },
    // Galleon (Summon)
    2040401000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
        sub: {
            0: [{ value: 10, aura: "Earth's" }, { value: 10, aura: "Mountain's" }, { value: 10, aura: "Terra's" }],
            3: [{ value: 20, aura: "Earth's" }, { value: 20, aura: "Mountain's" }, { value: 20, aura: "Terra's" }],
            4: [{ value: 40, aura: "Earth's" }, { value: 40, aura: "Mountain's" }, { value: 40, aura: "Terra's" }],
        },
    },
    // Garuda
    2040071000: {
        main: {
            0: [{ value: 25, statName: MODS.normal_might, target: { element: "wind" } }, { value: 25, statName: MODS.hp, target: { element: "wind" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "wind" } }, { value: 40, statName: MODS.hp, target: { element: "wind" } }],
            4: [{ value: 60, statName: MODS.normal_might, target: { element: "wind" } }, { value: 40, statName: MODS.hp, target: { element: "wind" } }, { value: 25, statName: MODS.cb_dmg, target: "all" }],
        },
    },
    // Gearcycle
    2040295000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Gigante Blazer
    2040279000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { element: "light" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }, { value: 15, statName: MODS.weapon_ca_dmg, target: { element: "light" } }],
        },
    },
    // Giyu Tomioka
    2040389000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: "all" }],
            3: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.hp, target: "all" }],
        },
    },
    // God Albacore
    2040334000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.hp, target: { element: "water" } }],
        },
    },
    // God Rabbit Gigamax
    2040432000: {
        main: {
            0: [{ value: 20, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Godsworn Alexiel
    2040205000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 160, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Gold Ship and Mejiro McQueen
    2040404000: {
        main: {
            0: [{ value: 60, statName: MODS.normal_might, target: { element: "earth" } }, { value: 10, statName: MODS.cb_dmg, target: { element: "earth" } }],
            3: [{ value: 60, statName: MODS.normal_might, target: { element: "earth" } }, { value: 10, statName: MODS.hp, target: { element: "earth" } }, { value: 10, statName: MODS.cb_dmg, target: { element: "earth" } }],
            4: [{ value: 60, statName: MODS.normal_might, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }, { value: 20, statName: MODS.cb_dmg, target: { element: "earth" } }],
        },
    },
    // Golden Piña
    2040364000: {
        main: {
            0: [{ value: 30, statName: MODS.elem_atk, target: { element: ["wind", "light"] } }, { value: 10, statName: MODS.def, target: { element: ["wind", "light"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["wind", "light"] } }, { value: 15, statName: MODS.def, target: { element: ["wind", "light"] } }],
            4: [{ value: 50, statName: MODS.elem_atk, target: { element: ["wind", "light"] } }, { value: 20, statName: MODS.def, target: { element: ["wind", "light"] } }],
        },
    },
    // Goregrinders
    2040365000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.hit_to_def, target: "all" }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.hit_to_def, target: "all" }],
        },
    },
    // Gorgon Sisters
    2040328000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Gorilla
    2040285000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Grani
    2040007000: {
        main: {
            0: [{ value: 150, statName: MODS.cb_dmg, target: "all" }],
            3: [{ value: 180, statName: MODS.cb_dmg, target: "all" }],
            4: [{ value: 200, statName: MODS.cb_dmg, target: "all" }, { value: 100, statName: MODS.cb_dmg_cap, target: "all" }],
        },
    },
    // Grendel
    2040022000: {
        main: {
            0: [{ value: 20, statName: MODS.hp, target: { element: "fire" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // Grimnir (Summon)
    2040261000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 160, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Grueler
    2040178000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Guardian Ku-Keoloewa
    2040387000: {
        main: {
            0: [{ value: 20, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 20, statName: MODS.hp, target: { element: "wind" } }, { value: 20, statName: MODS.def, target: { element: "wind" } }],
            3: [{ value: 30, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 30, statName: MODS.hp, target: { element: "wind" } }, { value: 30, statName: MODS.def, target: { element: "wind" } }],
        },
    },
    // Gugalanna
    2040026000: {
        main: {
            0: [{ value: 120, statName: MODS.cb_dmg, target: { element: "wind" } }],
            3: [{ value: 150, statName: MODS.cb_dmg, target: { element: "wind" } }],
        },
    },
    // H.P.A.
    2040207000: {
        main: {
            0: [{ value: 10, statName: MODS.normal_might, target: "all" }],
            3: [{ value: 20, statName: MODS.normal_might, target: "all" }],
        },
    },
    // Hades
    2040090000: {
        main: {
            0: [{ value: 80, aura: "Dark's" }, { value: 80, aura: "Hatred's" }, { value: 80, aura: "Oblivion's" }],
            3: [{ value: 120, aura: "Dark's" }, { value: 120, aura: "Hatred's" }, { value: 120, aura: "Oblivion's" }],
            4: [{ value: 140, aura: "Dark's" }, { value: 140, aura: "Hatred's" }, { value: 140, aura: "Oblivion's" }],
            5: [{ value: 150, aura: "Dark's" }, { value: 150, aura: "Hatred's" }, { value: 150, aura: "Oblivion's" }],
            t3: [{ value: 160, aura: "Dark's" }, { value: 160, aura: "Hatred's" }, { value: 160, aura: "Oblivion's" }],
            t4: [{ value: 160, aura: "Dark's" }, { value: 160, aura: "Hatred's" }, { value: 160, aura: "Oblivion's" }, { value: 30, statName: MODS.elem_atk, target: { element: "dark" }, source: { slot: "s-main" } }],
            t5: [{ value: 170, aura: "Dark's" }, { value: 170, aura: "Hatred's" }, { value: 170, aura: "Oblivion's" }, { value: 30, statName: MODS.elem_atk, target: { element: "dark" }, source: { slot: "s-main" } }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 10, statName: MODS.hp, target: { element: "dark" } }],
            t5: [{ value: 20, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 20, statName: MODS.hp, target: { element: "dark" } }],
        },
    },
    // Halluel and Malluel (Summon)
    2040275000: {
        main: {
            0: [{ value: 30, statName: MODS.elem_atk, target: "all" }, { value: 20, statName: MODS.da, target: "all" }],
            3: [{ value: 40, statName: MODS.elem_atk, target: "all" }, { value: 30, statName: MODS.da, target: "all" }],
            4: [{ value: 50, statName: MODS.elem_atk, target: "all" }, { value: 50, statName: MODS.da, target: "all" }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.da, target: "all" }],
            3: [{ value: 10, statName: MODS.da, target: "all" }],
            4: [{ value: 20, statName: MODS.da, target: "all" }, { value: 10, statName: MODS.ta, target: "all" }],
        },
    },
    // Hamsa
    2040296000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.hp, target: { element: "wind" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.hp, target: { element: "wind" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 20, statName: MODS.hp, target: { element: "wind" } }],
        },
    },
    // Harvest Myconid
    2040097000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Heimdallr
    2040350000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "light" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Hekate (Summon)
    2040416000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Hekatonkheir
    2040030000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "light" } }, { value: 20, statName: MODS.hp, target: { element: "light" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "light" } }, { value: 25, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Hisoka
    2040440000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.skill_dmg, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.skill_dmg, target: "all" }, { value: 10, statName: MODS.skill_dmg_cap, target: "all" }],
        },
    },
    // Huanglong
    2040157000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 50, statName: MODS.elem_atk, target: "all" }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
    },
    // Idle Sparkle
    2040393000: {
        main: {
            0: [{ value: 40, statName: MODS.def, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
            3: [{ value: 50, statName: MODS.def, target: { element: "earth" } }, { value: 30, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Ifrit
    2040016000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 60, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Ignis Dragon
    2040383000: {
        main: {
            0: [{ value: 30, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: { element: "fire" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: { element: "fire" } }],
        },
    },
    // Ikelos
    2040142000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: { element: "water" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "water" } }, { value: 15, statName: MODS.hp, target: { element: "water" } }],
        },
    },
    // Illuyanka
    2040109000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Jack-o'-Lantern
    2040041000: {
        main: {
            0: [{ value: 10, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 20, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // JEHUTY
    2040294000: {
        main: {
            3: [{ value: 40, statName: MODS.elem_atk, target: "all" }, { value: 10, statName: MODS.hp, target: "all" }, { value: 10, statName: MODS.da, target: "all" }],
        },
    },
    // Joya
    2040115000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.def, target: "all" }],
        },
    },
    // Judgement (SSR)
    2040245000: {
        main: {
            3: [{ value: 100, statName: MODS.normal_might, target: { element: "wind" } }, { value: 10, statName: MODS.def, target: "all" }],
            4: [{ value: 110, statName: MODS.normal_might, target: { element: "wind" } }, { value: 10, statName: MODS.def, target: "all" }],
            5: [{ value: 130, statName: MODS.normal_might, target: { element: "wind" } }, { value: 10, statName: MODS.def, target: "all" }],
        },
        sub: {
            3: [{ value: 7, statName: MODS.elem_dmg_amp, target: { element: "wind" } }],
            4: [{ value: 10, statName: MODS.elem_dmg_amp, target: { element: "wind" } }],
        },
    },
    // Justice (SSR)
    2040236000: {
        main: {
            3: [{ value: 100, statName: MODS.normal_might, target: { element: "water" } }, { value: 10, statName: MODS.def, target: "all" }],
            4: [{ value: 110, statName: MODS.normal_might, target: { element: "water" } }, { value: 10, statName: MODS.def, target: "all" }],
            5: [{ value: 130, statName: MODS.normal_might, target: { element: "water" } }, { value: 10, statName: MODS.def, target: "all" }],
        },
        sub: {
            3: [{ value: 20, statName: MODS.hp, target: { element: "water" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "water" } }],
        },
    },
    // Kaguya (Summer)
    2040375000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Kaguya (Summon)
    2040114000: {
        main: {
            4: [{ value: 50, statName: MODS.da, target: "all" }, { value: 25, statName: MODS.ta, target: "all" }],
        },
    },
    // Kero-chan
    2040234000: {
        main: {
            0: [{ value: 10, statName: MODS.normal_might, target: "all" }],
            3: [{ value: 20, statName: MODS.normal_might, target: "all" }],
            4: [{ value: 60, statName: MODS.normal_might, target: "all" }],
            5: [{ value: 60, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.hp, target: "all" }],
        },
    },
    // King Krustacea
    2040123000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 10, statName: MODS.def, target: "all" }],
        },
    },
    // Kirari
    2040073000: {
        main: {
            0: [{ value: 15, statName: MODS.hp, target: "all" }, { value: 10, statName: MODS.def, target: "all" }],
            3: [{ value: 20, statName: MODS.hp, target: "all" }, { value: 15, statName: MODS.def, target: "all" }],
        },
    },
    // Kirari Moroboshi
    2040058000: {
        main: {
            0: [{ value: 15, statName: MODS.hp, target: "all" }],
            3: [{ value: 20, statName: MODS.hp, target: "all" }],
        },
    },
    // Kisuke Urahara
    2040460000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Knight of Knights
    2040252000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
    },
    // Kotaro Katsura and Elizabeth
    2040405000: {
        main: {
            0: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 20, statName: MODS.hp, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 20, statName: MODS.hp, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 20, statName: MODS.hp, target: "all" }],
        },
    },
    // Krelkulkil
    2040301000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Lady Katapillar
    2040129000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Leviathan Omega
    2040028000: {
        main: {
            0: [{ value: 50, aura: "Oceansoul's" }],
            3: [{ value: 100, aura: "Oceansoul's" }],
            4: [{ value: 120, aura: "Oceansoul's" }],
            5: [{ value: 140, aura: "Oceansoul's" }],
            t3: [{ value: 150, aura: "Oceansoul's" }],
            t4: [{ value: 160, aura: "Oceansoul's" }],
            t5: [{ value: 170, aura: "Oceansoul's" }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.normal_might, target: { element: "water" } }],
            t5: [{ value: 10, statName: MODS.normal_might, target: { element: "water" } }, { value: 10, statName: MODS.def, target: { element: "water" } }],
        },
    },
    // Levin Sisters (Summon)
    2040189000: {
        main: {
            0: [{ value: 10, statName: MODS.def, target: "all" }],
            3: [{ value: 20, statName: MODS.def, target: "all" }],
        },
    },
    // Lich (Summon)
    2040012000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["dark", "water"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["dark", "water"] } }],
            4: [{ value: 60, statName: MODS.elem_atk, target: { element: ["dark", "water"] } }, { value: 20, statName: MODS.hp, target: { element: ["dark", "water"] } }],
        },
    },
    // Lodern
    2040457000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
        sub: {
            0: [{ value: 20, statName: MODS.skill_dmg, target: { element: "fire" } }, { value: 10, statName: MODS.skill_dmg_cap, target: "all" }, { value: 50000, statName: MODS.skill_dmg_supp, target: "all" }],
            3: [{ value: 20, statName: MODS.skill_dmg, target: { element: "fire" } }, { value: 20, statName: MODS.skill_dmg_cap, target: "all" }, { value: 100000, statName: MODS.skill_dmg_supp, target: "all" }],
        },
    },
    // Lonesome Dragoness (Summon)
    2040228000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Lu Woh (Summon)
    2040409000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "light" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "light" } }],
        },
        sub: {
            0: [{ value: 10, aura: "Light's" }, { value: 10, aura: "Thunder's" }, { value: 10, aura: "Zion's" }],
            3: [{ value: 20, aura: "Light's" }, { value: 20, aura: "Thunder's" }, { value: 20, aura: "Zion's" }],
            4: [{ value: 40, aura: "Light's" }, { value: 40, aura: "Thunder's" }, { value: 40, aura: "Zion's" }],
        },
    },
    // Lucifer
    2040056000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "light" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "light" } }],
            5: [{ value: 150, statName: MODS.elem_atk, target: { element: "light" } }],
            t1: [{ value: 150, statName: MODS.elem_atk, target: "all" }],
            t5: [{ value: 150, statName: MODS.elem_atk, target: "all" }, { value: 50, statName: MODS.hp, target: "all" }],
        },
    },
    // Lumiel Gourmet
    2040214000: {
        main: {
            0: [{ value: 10, statName: MODS.def, target: "all" }],
            3: [{ value: 20, statName: MODS.def, target: "all" }],
        },
    },
    // Luminiera Omega
    2040047000: {
        main: {
            0: [{ value: 50, aura: "Knightcode's" }],
            3: [{ value: 100, aura: "Knightcode's" }],
            4: [{ value: 120, aura: "Knightcode's" }],
            5: [{ value: 140, aura: "Knightcode's" }],
            t3: [{ value: 150, aura: "Knightcode's" }],
            t4: [{ value: 160, aura: "Knightcode's" }],
            t5: [{ value: 170, aura: "Knightcode's" }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.normal_might, target: { element: "light" } }],
            t5: [{ value: 10, statName: MODS.normal_might, target: { element: "light" } }, { value: 10, statName: MODS.def, target: { element: "light" } }],
        },
    },
    // Lunalu (Summon)
    2040286000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Macula Marius (Summer)
    2040293000: {
        main: {
            0: [{ value: 60, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 90, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Macula Marius (Summon)
    2040002000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 80, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.hp, target: { element: "water" } }],
        },
    },
    // Macutanmacar (Summon)
    2040452000: {
        main: {
            0: [odiousSummonAura("Taboo Dreadwind's", 40, 5, 60)],
            3: [odiousSummonAura("Taboo Dreadwind's", 80, 10, 120)],
            4: [odiousSummonAura("Taboo Dreadwind's", 100, 12.5, 150)],
        },
    },
    // Magus (Summon)
    2040064000: {
        main: {
            0: [{ value: 25, statName: MODS.normal_might, target: { element: "light" } }],
            3: [{ value: 30, statName: MODS.normal_might, target: { element: "light" } }, { value: 20, statName: MODS.charge_bar_gain, target: "all" }],
        },
    },
    // Magus, Triad of Wisdom
    2040310000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Mahisha
    2040050000: {
        main: {
            0: [{ value: 20, statName: MODS.hp, target: { element: "light" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Mammon
    2040067000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "wind" } }, { value: 20, statName: MODS.hp, target: { element: "wind" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "wind" } }, { value: 25, statName: MODS.hp, target: { element: "wind" } }],
        },
    },
    // Mammoth
    2040368000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: MODS.hp, target: { element: "earth" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "earth" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Manawydan
    2040015000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "water" } }, { value: 20, statName: MODS.hp, target: { element: "water" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "water" } }, { value: 25, statName: MODS.hp, target: { element: "water" } }],
        },
    },
    // Mandrake (Summer)
    2040403000: {
        main: {
            0: [{ value: 70, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
            3: [{ value: 90, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Marduk
    2040043000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "earth" } }, { value: 10, statName: MODS.charge_bar_gain, target: "all" }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "earth" } }, { value: 20, statName: MODS.charge_bar_gain, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: { element: "earth" } }, { value: 20, statName: MODS.charge_bar_gain, target: "all" }],
        },
    },
    // Marduk, Battlefield Reaper
    2040323000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Mari and Unit 08
    2040445000: {
        main: {
            0: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.skill_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.skill_dmg, target: "all" }],
        },
    },
    // Mars (Summer)
    2040428000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Medusa (Summon)
    2040059000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 80, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Mepple and Mipple
    2040299000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }, { value: 10, statName: MODS.hp, target: { element: "light" } }],
            4: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Metatron (Summon)
    2040330000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "light" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "light" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.dmg_cap, target: { element: "light" } }],
            3: [{ value: 10, statName: MODS.dmg_cap, target: { element: "light" } }],
            4: [{ value: 15, statName: MODS.dmg_cap, target: { element: "light" } }],
        },
    },
    // Michael (Summon)
    2040306000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.dmg_cap, target: { element: "fire" } }],
            3: [{ value: 10, statName: MODS.dmg_cap, target: { element: "fire" } }],
            4: [{ value: 15, statName: MODS.dmg_cap, target: { element: "fire" } }],
        },
    },
    // Midgardsormr
    2040018000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "earth" } }, { value: 25, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Milia
    2040170000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Milim Nava
    2040431000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.skill_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.skill_dmg, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.skill_dmg, target: "all" }, { value: 15, statName: MODS.skill_dmg_cap, target: "all" }],
        },
    },
    // Mithra
    2040039000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "wind" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "wind" } }],
        },
    },
    // Morgana Car
    2040288000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 10, statName: MODS.hp, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 10, statName: MODS.hp, target: { element: "dark" } }],
            4: [{ value: 60, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 10, statName: MODS.hp, target: { element: "dark" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }],
            5: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 10, statName: MODS.hp, target: { element: "dark" } }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
    },
    // Ms. Tart Man (Summer)
    2040461000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
        sub: {
            0: [{ value: 15, statName: MODS.hp, target: { element: "earth" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "earth" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Mukku
    2040345000: {
        main: {
            0: [{ value: 30, statName: MODS.elem_atk, target: { element: ["fire", "wind"] } }, { value: 10, statName: MODS.hp, target: { element: ["fire", "wind"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["fire", "wind"] } }, { value: 15, statName: MODS.hp, target: { element: ["fire", "wind"] } }],
            4: [{ value: 50, statName: MODS.elem_atk, target: { element: ["fire", "wind"] } }, { value: 20, statName: MODS.hp, target: { element: ["fire", "wind"] } }],
        },
    },
    // Nacht
    2040212000: {
        main: {
            4: [{ value: 10, statName: MODS.hp, target: { element: "dark" } }],
        },
    },
    // Narita
    2040291000: {
        main: {
            4: [{ value: 10, statName: MODS.hp, target: { element: "dark" } }],
        },
    },
    // Narophirmidas (Summon)
    2040451000: {
        main: {
            0: [odiousSummonAura("Taboo Famishgold's", 40, 5, 60)],
            3: [odiousSummonAura("Taboo Famishgold's", 80, 10, 120)],
            4: [odiousSummonAura("Taboo Famishgold's", 100, 12.5, 150)],
        },
    },
    // Nephthys
    2040011000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Neptune
    2040069000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "water" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "water" } }],
        },
    },
    // Nezha (Summon)
    2040042000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["wind", "fire"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["wind", "fire"] } }],
            4: [{ value: 70, statName: MODS.elem_atk, target: { element: ["wind", "fire"] } }, { value: 25, statName: MODS.hp, target: { element: ["wind", "fire"] } }],
        },
    },
    // Nihuyvintae (Summon)
    2040447000: {
        main: {
            0: [odiousSummonAura("Taboo Allowater's", 40, 5, 60)],
            3: [odiousSummonAura("Taboo Allowater's", 80, 10, 120)],
            4: [odiousSummonAura("Taboo Allowater's", 100, 12.5, 150)],
            5: [odiousSummonAura("Taboo Allowater's", 120, 15, 180)],
        },
    },
    // Nobiyo
    2040290000: {
        main: {
            3: [{ value: 20, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.hp, target: "all" }],
        },
    },
    // Nobunaga, Feitan, Machi, and Uvogin
    2040439000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 90, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Noire (Summon)
    2040424000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Nyarlathotep
    2040352000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Oceanus
    2040033000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["water", "light"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["water", "light"] } }],
            4: [{ value: 70, statName: MODS.elem_atk, target: { element: ["water", "light"] } }, { value: 25, statName: MODS.hp, target: { element: ["water", "light"] } }],
        },
    },
    // Odajumoki Gang
    2040113000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Odin
    2040029000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: ["light", "dark"] } }],
            3: [{ value: 75, statName: MODS.elem_atk, target: { element: ["light", "dark"] } }],
            4: [{ value: 75, statName: MODS.elem_atk, target: { element: ["light", "dark"] } }, { value: 15, statName: MODS.hp, target: { element: ["light", "dark"] } }],
        },
    },
    // Orologia (Summon)
    2040433000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 20, statName: MODS.hp, target: { element: "dark" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 40, statName: MODS.hp, target: { element: "dark" } }],
        },
    },
    // Owlcat
    2040366000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: MODS.hp, target: { element: "wind" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "wind" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "wind" } }],
        },
    },
    // Oxymoron
    2040076000: {
        main: {
            0: [{ value: 25, statName: MODS.elem_atk, target: { element: ["fire", "water"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["fire", "water"] } }],
        },
    },
    // Papahlukruva (Summon)
    2040453000: {
        main: {
            0: [odiousSummonAura("Taboo Banelight's", 40, 5, 60)],
            3: [odiousSummonAura("Taboo Banelight's", 80, 10, 120)],
            4: [odiousSummonAura("Taboo Banelight's", 100, 12.5, 150)],
        },
    },
    // Phoenix
    2040008000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Poppet Hareloom
    2040463000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.na_dmg_cap, target: { element: "dark" } }, { value: 30000, statName: MODS.na_dmg_supp, target: "all" }],
            3: [{ value: 10, statName: MODS.na_dmg_cap, target: { element: "dark" } }, { value: 50000, statName: MODS.na_dmg_supp, target: "all" }],
        },
    },
    // Poseidon (Summon)
    2040037000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "water" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "water" } }],
            4: [{ value: 40, statName: MODS.normal_might, target: { element: "water" } }],
        },
    },
    // Poseidon, the Tide Father
    2040302000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Princess Knight
    2040303000: {
        main: {
            0: [{ value: 30, statName: MODS.elem_atk, target: { element: ["light", "wind"] } }, { value: 10, statName: MODS.weapon_ca_dmg, target: { element: ["light", "wind"] } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: ["light", "wind"] } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: ["light", "wind"] } }],
        },
    },
    // Princess Long Ji
    2040340000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Proto-Joya
    2040348000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.hp, target: { element: "wind" } }],
        },
    },
    // Qilin
    2040158000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: "all" }, { value: 50, statName: MODS.skill_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.elem_atk, target: "all" }, { value: 50, statName: MODS.skill_dmg, target: "all" }, { value: 25, statName: MODS.skill_dmg_cap, target: "all" }],
        },
    },
    // Qinglong
    2040379000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
        sub: {
            5: [{ value: 20, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Queen Bee
    2040141000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Quetzalcoatl
    2040009000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["wind", "earth"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["wind", "earth"] } }],
        },
    },
    // Rainy Day
    2040332000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 10, statName: MODS.def, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 20, statName: MODS.def, target: { element: "dark" } }],
        },
    },
    // Ranko Kanzaki (Summon)
    2040057000: {
        main: {
            0: [{ value: 30, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 50, statName: MODS.elem_atk, target: "all" }],
            4: [{ value: 66, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Raphael (Summon)
    2040202000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.dmg_cap, target: { element: "wind" } }],
            3: [{ value: 10, statName: MODS.dmg_cap, target: { element: "wind" } }],
            4: [{ value: 15, statName: MODS.dmg_cap, target: { element: "wind" } }],
        },
    },
    // Red Hare
    2040361000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: MODS.hp, target: { element: "fire" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "fire" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // Robomi Rocket
    2040081000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Rose Queen
    2040105000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Rose Queen (Summer)
    2040336000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Sagittarius
    2040031000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 60, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Sandalphon (Summon)
    2040195000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 70, statName: MODS.elem_atk, target: { element: "light" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.hp, target: { element: "light" } }],
            3: [{ value: 10, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Sanrio Characters
    2040419000: {
        main: {
            0: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.cb_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.cb_dmg, target: "all" }],
        },
    },
    // Sapphire Dance: Gentiana
    2040248000: {
        main: {
            0: [{ value: 25, statName: MODS.elem_atk, target: { element: ["fire", "water"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["fire", "water"] } }],
        },
    },
    // Sapphire Dance: Habotan
    2040341000: {
        main: {
            0: [{ value: 10, statName: MODS.def, target: "all" }, { value: 5, statName: MODS.da, target: "all" }],
            3: [{ value: 20, statName: MODS.def, target: "all" }, { value: 10, statName: MODS.da, target: "all" }],
        },
    },
    // Sariel (Holiday)
    2040388000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Sariel (Summon)
    2040327000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.dmg_cap, target: { element: "dark" } }],
            3: [{ value: 10, statName: MODS.dmg_cap, target: { element: "dark" } }],
            4: [{ value: 15, statName: MODS.dmg_cap, target: { element: "dark" } }],
        },
    },
    // Satan
    2040001000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["dark", "earth"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["dark", "earth"] } }],
        },
    },
    // Satoru Gojo
    2040421000: {
        main: {
            0: [{ value: 60, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 70, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 80, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Satyr (Summer)
    2040335000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Satyr (Summon)
    2040053000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "fire" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "fire" } }],
            4: [{ value: 50, statName: MODS.normal_might, target: { element: "fire" } }],
        },
    },
    // Setekh
    2040177000: {
        main: {
            4: [{ value: 10, statName: MODS.hp, target: { element: "wind" } }],
        },
    },
    // Sethlans
    2040171000: {
        main: {
            0: [{ value: summonTurnBoost(60, 4, 100), statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: summonTurnBoost(80, 4, 120), statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: summonTurnBoost(90, 4, 130), statName: MODS.elem_atk, target: { element: "fire" } }, { value: 10, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // Shantotto II
    2040410000: {
        main: {
            0: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 10, statName: MODS.cb_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 10, statName: MODS.cb_dmg, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }, { value: 20, statName: MODS.cb_dmg, target: "all" }],
        },
    },
    // Sharom
    2040232000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "dark" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "dark" } }],
        },
    },
    // Shiva (Summon)
    2040185000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 160, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Shizuka, Gian, and Suneo
    2040407000: {
        main: {
            0: [{ value: 60, statName: MODS.normal_might, target: { element: "light" } }],
            3: [{ value: 60, statName: MODS.normal_might, target: { element: "light" } }, { value: 10, statName: MODS.hp, target: { element: "light" } }],
            4: [{ value: 60, statName: MODS.normal_might, target: { element: "light" } }, { value: 20, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Silver Salvation
    2040362000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.hp, target: { element: "water" } }, { value: 10, statName: MODS.def, target: { element: "water" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.hp, target: { element: "water" } }, { value: 10, statName: MODS.def, target: { element: "water" } }],
        },
    },
    // Siren
    2040017000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["wind", "light"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["wind", "light"] } }],
        },
    },
    // Sky Carriage SS Pew Pew
    2040343000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Sleepyhead (Summer)
    2040412000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Snapshot of Divinity
    2040396000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "water" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: { element: "water" } }],
        },
    },
    // Soul Invoker
    2040436000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: MODS.dmg_supp, target: { element: "fire" }, mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: MODS.dmg_supp, target: { element: "fire" }, mutualHighest: "summon foe hp supp" }],
        },
    },
    // Stygian Qilin
    2040450000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
        sub: {
            5: [{ value: 20, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
    },
    // Super Cute Genius Alchemist
    2040211000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "dark" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "dark" } }],
        },
    },
    // Super Robo Gigantes
    2040159000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Surtr
    2040338000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 80, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Swinger of the Ebony Scythe
    2040349000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 20, statName: MODS.def, target: { element: "dark" } }],
        },
    },
    // Sylph (Summon)
    2040048000: {
        main: {
            0: [{ value: 20, statName: MODS.normal_might, target: { element: "fire" } }],
            3: [{ value: 25, statName: MODS.normal_might, target: { element: "fire" } }],
        },
    },
    // Sylph, Flutterspirit of Purity
    2040304000: {
        main: {
            0: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 140, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Team Chickadee
    2040339000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 20, statName: MODS.da, target: { element: "wind" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 30, statName: MODS.da, target: { element: "wind" } }],
        },
    },
    // Temperance (SSR)
    2040239000: {
        sub: {
            3: [{ value: 20, statName: MODS.hp, target: { element: "wind" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "wind" } }],
        },
    },
    // Tetragod
    2040435000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "water" } }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: MODS.dmg_supp, target: { element: "water" }, mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: MODS.dmg_supp, target: { element: "water" }, mutualHighest: "summon foe hp supp" }],
        },
    },
    // Tezcatlipoca
    2040173000: {
        main: {
            4: [{ value: 10, statName: MODS.def, target: { element: "earth" } }],
        },
    },
    // The Devil (SSR)
    2040240000: {
        main: {
            3: [{ value: 100, statName: MODS.normal_might, target: { element: "fire" } }, { value: 10, statName: MODS.def, target: "all" }],
            4: [{ value: 110, statName: MODS.normal_might, target: { element: "fire" } }, { value: 10, statName: MODS.def, target: "all" }],
            5: [{ value: 130, statName: MODS.normal_might, target: { element: "fire" } }, { value: 10, statName: MODS.def, target: "all" }],
        },
        sub: {
            3: [{ value: 20, statName: MODS.hp, target: { element: "fire" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // The Eternal Defenders
    2040351000: {
        main: {
            0: [{ value: 50, statName: MODS.elem_atk, target: { element: ["wind", "dark"] } }],
            3: [{ value: 70, statName: MODS.elem_atk, target: { element: ["wind", "dark"] } }],
        },
    },
    // The Hanged Man (SSR)
    2040237000: {
        main: {
            3: [{ value: 100, statName: MODS.normal_might, target: { element: "earth" } }, { value: 10, statName: MODS.def, target: "all" }],
            4: [{ value: 110, statName: MODS.normal_might, target: { element: "earth" } }, { value: 10, statName: MODS.def, target: "all" }],
            5: [{ value: 130, statName: MODS.normal_might, target: { element: "earth" } }, { value: 10, statName: MODS.def, target: "all" }],
        },
        sub: {
            3: [{ value: 7, statName: MODS.elem_dmg_amp, target: { element: "earth" } }],
            4: [{ value: 10, statName: MODS.elem_dmg_amp, target: { element: "earth" } }],
        },
    },
    // The Moon (SSR)
    2040243000: {
        main: {
            3: [{ value: summonTurnBoost(70, 4, 110), statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: summonTurnBoost(80, 4, 120), statName: MODS.elem_atk, target: { element: "water" } }],
            5: [{ value: summonTurnBoost(100, 4, 140), statName: MODS.elem_atk, target: { element: "water" } }],
        },
        sub: {
            3: [{ value: 7, statName: MODS.elem_dmg_amp, target: { element: "water" } }],
            4: [{ value: 10, statName: MODS.elem_dmg_amp, target: { element: "water" } }],
        },
    },
    // The Star (SSR)
    2040242000: {
        sub: {
            3: [{ value: 7, statName: MODS.elem_dmg_amp, target: { element: "light" } }],
            4: [{ value: 10, statName: MODS.elem_dmg_amp, target: { element: "light" } }],
        },
    },
    // The Sun (SSR)
    2040244000: {
        sub: {
            3: [{ value: 7, statName: MODS.elem_dmg_amp, target: { element: "fire" } }],
            4: [{ value: 10, statName: MODS.elem_dmg_amp, target: { element: "fire" } }],
        },
    },
    // The Supreme Conqueror
    2040458000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 90, statName: MODS.elem_atk, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // The Tower (SSR)
    2040241000: {
        sub: {
            3: [{ value: 20, statName: MODS.hp, target: { element: "earth" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Thor
    2040188000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "light" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "light" } }],
            4: [{ value: 50, statName: MODS.normal_might, target: { element: "light" } }],
        },
    },
    // Ti Icniuhtli Xolotl
    2040124000: {
        main: {
            3: [{ value: 10, statName: MODS.hp, target: "all" }],
        },
    },
    // Tiamat (Summer)
    2040402000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "wind" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "wind" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Tiamat Omega
    2040020000: {
        main: {
            0: [{ value: 50, aura: "Stormwyrm's" }],
            3: [{ value: 100, aura: "Stormwyrm's" }],
            4: [{ value: 120, aura: "Stormwyrm's" }],
            5: [{ value: 140, aura: "Stormwyrm's" }],
            t3: [{ value: 150, aura: "Stormwyrm's" }],
            t4: [{ value: 160, aura: "Stormwyrm's" }],
            t5: [{ value: 170, aura: "Stormwyrm's" }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.normal_might, target: { element: "wind" } }],
            t5: [{ value: 10, statName: MODS.normal_might, target: { element: "wind" } }, { value: 10, statName: MODS.def, target: { element: "wind" } }],
        },
    },
    // Titan
    2040084000: {
        main: {
            0: [{ value: 80, aura: "Earth's" }, { value: 80, aura: "Mountain's" }, { value: 80, aura: "Terra's" }],
            3: [{ value: 120, aura: "Earth's" }, { value: 120, aura: "Mountain's" }, { value: 120, aura: "Terra's" }],
            4: [{ value: 140, aura: "Earth's" }, { value: 140, aura: "Mountain's" }, { value: 140, aura: "Terra's" }],
            5: [{ value: 150, aura: "Earth's" }, { value: 150, aura: "Mountain's" }, { value: 150, aura: "Terra's" }],
            t3: [{ value: 160, aura: "Earth's" }, { value: 160, aura: "Mountain's" }, { value: 160, aura: "Terra's" }],
            t4: [{ value: 160, aura: "Earth's" }, { value: 160, aura: "Mountain's" }, { value: 160, aura: "Terra's" }, { value: 30, statName: MODS.elem_atk, target: { element: "earth" }, source: { slot: "s-main" } }],
            t5: [{ value: 170, aura: "Earth's" }, { value: 170, aura: "Mountain's" }, { value: 170, aura: "Terra's" }, { value: 30, statName: MODS.elem_atk, target: { element: "earth" }, source: { slot: "s-main" } }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 10, statName: MODS.hp, target: { element: "earth" } }],
            t5: [{ value: 20, statName: MODS.elem_atk, target: { element: "earth" } }, { value: 20, statName: MODS.hp, target: { element: "earth" } }],
        },
    },
    // Treant
    2040172000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "wind" } }],
        },
    },
    // Trigger of Awakening: Shinji and Rei
    2040444000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 90, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Triple Zero
    2040425000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 110, statName: MODS.elem_atk, target: "all" }],
            4: [{ value: 120, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Tsuchinoko
    2040392000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Tuna and Salmun
    2040427000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Twin Elements
    2040063000: {
        main: {
            0: [{ value: 40, statName: MODS.hp, target: { element: ["fire", "water"] } }, { value: 5, statName: MODS.counter_rate, target: "all" }],
            3: [{ value: 60, statName: MODS.hp, target: { element: ["fire", "water"] } }, { value: 5, statName: MODS.counter_rate, target: "all" }],
            4: [{ value: 60, statName: MODS.hp, target: { element: ["fire", "water"] } }, { value: 5, statName: MODS.counter_rate, target: "all" }, { value: 60, statName: MODS.normal_might, target: { element: ["fire", "water"] } }],
        },
    },
    // Typhon
    2040180000: {
        main: {
            0: [{ value: 30, statName: MODS.normal_might, target: { element: "dark" } }],
            3: [{ value: 40, statName: MODS.normal_might, target: { element: "dark" } }],
            4: [{ value: 50, statName: MODS.normal_might, target: { element: "dark" } }],
        },
    },
    // Tyrannosaurus (Summer)
    2040423000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 130, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Ultra Robo Grand God Kaiser
    2040391000: {
        main: {
            0: [{ value: 10, statName: MODS.def, target: { element: "light" } }],
            3: [{ value: 15, statName: MODS.def, target: { element: "light" } }],
        },
    },
    // Unrivaled Fighter
    2040282000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Uriel (Summon)
    2040203000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
        sub: {
            0: [{ value: 5, statName: MODS.dmg_cap, target: { element: "earth" } }],
            3: [{ value: 10, statName: MODS.dmg_cap, target: { element: "earth" } }],
            4: [{ value: 15, statName: MODS.dmg_cap, target: { element: "earth" } }],
        },
    },
    // Urkin
    2040224000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 10, statName: MODS.def, target: "all" }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 20, statName: MODS.def, target: "all" }],
        },
    },
    // Usopp, Chopper, Franky, Brook, and Jimbei
    2040414000: {
        main: {
            0: [{ value: 40, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
    },
    // Uta
    2040415000: {
        main: {
            0: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 10, statName: MODS.hp, target: "all" }, { value: 10, statName: MODS.def, target: "all" }],
            3: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.hp, target: "all" }, { value: 10, statName: MODS.def, target: "all" }],
            4: [{ value: 50, statName: MODS.normal_might, target: "all" }, { value: 20, statName: MODS.hp, target: "all" }, { value: 20, statName: MODS.def, target: "all" }],
        },
    },
    // Vane's Cooking
    2040300000: {
        main: {
            0: [{ value: 10, statName: MODS.def, target: "all" }],
            3: [{ value: 20, statName: MODS.def, target: "all" }],
        },
    },
    // Varuna
    2040100000: {
        main: {
            0: [{ value: 80, aura: "Water's" }, { value: 80, aura: "Tsunami's" }, { value: 80, aura: "Hoarfrost's" }],
            3: [{ value: 120, aura: "Water's" }, { value: 120, aura: "Tsunami's" }, { value: 120, aura: "Hoarfrost's" }],
            4: [{ value: 140, aura: "Water's" }, { value: 140, aura: "Tsunami's" }, { value: 140, aura: "Hoarfrost's" }],
            5: [{ value: 150, aura: "Water's" }, { value: 150, aura: "Tsunami's" }, { value: 150, aura: "Hoarfrost's" }],
            t3: [{ value: 160, aura: "Water's" }, { value: 160, aura: "Tsunami's" }, { value: 160, aura: "Hoarfrost's" }],
            t4: [{ value: 160, aura: "Water's" }, { value: 160, aura: "Tsunami's" }, { value: 160, aura: "Hoarfrost's" }, { value: 30, statName: MODS.elem_atk, target: { element: "water" }, source: { slot: "s-main" } }],
            t5: [{ value: 170, aura: "Water's" }, { value: 170, aura: "Tsunami's" }, { value: 170, aura: "Hoarfrost's" }, { value: 30, statName: MODS.elem_atk, target: { element: "water" }, source: { slot: "s-main" } }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.hp, target: { element: "water" } }],
            t5: [{ value: 20, statName: MODS.elem_atk, target: { element: "water" } }, { value: 20, statName: MODS.hp, target: { element: "water" } }],
        },
    },
    // Vepar
    2040441000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "dark" } }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: MODS.dmg_supp, target: { element: "dark" }, mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: MODS.dmg_supp, target: { element: "dark" }, mutualHighest: "summon foe hp supp" }],
        },
    },
    // Verona Heart
    2040175000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }, { value: 10, statName: MODS.def, target: { element: "water" } }],
        },
    },
    // Versusia
    2040448000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 150, statName: MODS.elem_atk, target: "all" }],
            4: [{ value: 200, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Veselago
    2040091000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }, { value: 10, statName: MODS.hit_to_def, target: "all" }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Virtuous Huanglong
    2040449000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "light" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "light" } }],
        },
        sub: {
            5: [{ value: 20, statName: MODS.elem_atk, target: { element: "light" } }],
        },
    },
    // Vohu Manah
    2040014000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 60, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Vortex Dragon
    2040004000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: ["light", "fire"] } }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: ["light", "fire"] } }],
            4: [{ value: 80, statName: MODS.elem_atk, target: { element: "light" } }, { value: 25, statName: MODS.weapon_ca_dmg, target: { element: "light" } }, { value: 10, statName: MODS.ca_dmg_cap, target: { element: "light" } }, { value: 60, statName: MODS.elem_atk, target: { element: "fire" } }, { value: 30, statName: MODS.hp, target: { element: "fire" } }],
        },
    },
    // Wamdus (Summon)
    2040413000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "water" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "water" } }],
        },
        sub: {
            0: [{ value: 10, aura: "Water's" }, { value: 10, aura: "Tsunami's" }, { value: 10, aura: "Hoarfrost's" }],
            3: [{ value: 20, aura: "Water's" }, { value: 20, aura: "Tsunami's" }, { value: 20, aura: "Hoarfrost's" }],
            4: [{ value: 40, aura: "Water's" }, { value: 40, aura: "Tsunami's" }, { value: 40, aura: "Hoarfrost's" }],
        },
    },
    // Wedges of the Sky
    2040430000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: "all" }, { value: 10000, statName: MODS.hp_flat, target: "all" }],
            3: [{ value: 120, statName: MODS.elem_atk, target: "all" }, { value: 20000, statName: MODS.hp_flat, target: "all" }],
            4: [{ value: 140, statName: MODS.elem_atk, target: "all" }, { value: 25000, statName: MODS.hp_flat, target: "all" }],
        },
        sub: {
            3: [{ value: 20, aura: "Ironflame's" }, { value: 20, aura: "Oceansoul's" }, { value: 20, aura: "Lifetree's" }, { value: 20, aura: "Stormwyrm's" }, { value: 20, aura: "Knightcode's" }, { value: 20, aura: "Mistfall's" }],
            4: [{ value: 30, aura: "Ironflame's" }, { value: 30, aura: "Oceansoul's" }, { value: 30, aura: "Lifetree's" }, { value: 30, aura: "Stormwyrm's" }, { value: 30, aura: "Knightcode's" }, { value: 30, aura: "Mistfall's" }],
        },
    },
    // Wilnas (Summon)
    2040398000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 120, statName: MODS.elem_atk, target: { element: "fire" } }],
            4: [{ value: 140, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
        sub: {
            0: [{ value: 10, aura: "Fire's" }, { value: 10, aura: "Hellfire's" }, { value: 10, aura: "Inferno's" }],
            3: [{ value: 20, aura: "Fire's" }, { value: 20, aura: "Hellfire's" }, { value: 20, aura: "Inferno's" }],
            4: [{ value: 40, aura: "Fire's" }, { value: 40, aura: "Hellfire's" }, { value: 40, aura: "Inferno's" }],
        },
    },
    // Wind God and Thunder God
    2040055000: {
        main: {
            0: [{ value: 25, statName: MODS.elem_atk, target: { element: ["wind", "light"] } }],
            3: [{ value: 40, statName: MODS.elem_atk, target: { element: ["wind", "light"] } }],
        },
    },
    // Xuanwu
    2040377000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "water" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "water" } }],
        },
        sub: {
            5: [{ value: 20, statName: MODS.elem_atk, target: { element: "water" } }],
        },
    },
    // Yatima (Summon)
    2040417000: {
        main: {
            0: [{ value: 100, statName: MODS.elem_atk, target: "all" }],
            3: [{ value: 120, statName: MODS.elem_atk, target: "all" }],
            4: [{ value: 140, statName: MODS.elem_atk, target: "all" }],
        },
    },
    // Yggdrasil (Summer)
    2040333000: {
        main: {
            0: [{ value: 80, statName: MODS.elem_atk, target: { element: "earth" } }],
            3: [{ value: 100, statName: MODS.elem_atk, target: { element: "earth" } }],
            4: [{ value: 110, statName: MODS.elem_atk, target: { element: "earth" } }],
        },
    },
    // Yggdrasil Omega
    2040027000: {
        main: {
            0: [{ value: 50, aura: "Lifetree's" }],
            3: [{ value: 100, aura: "Lifetree's" }],
            4: [{ value: 120, aura: "Lifetree's" }],
            5: [{ value: 140, aura: "Lifetree's" }],
            t3: [{ value: 150, aura: "Lifetree's" }],
            t4: [{ value: 160, aura: "Lifetree's" }],
            t5: [{ value: 170, aura: "Lifetree's" }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.normal_might, target: { element: "earth" } }],
            t5: [{ value: 10, statName: MODS.normal_might, target: { element: "earth" } }, { value: 10, statName: MODS.def, target: { element: "earth" } }],
        },
    },
    // Zamalvoch (Summon)
    2040454000: {
        main: {
            0: [odiousSummonAura("Taboo Netherfell's", 40, 5, 60)],
            3: [odiousSummonAura("Taboo Netherfell's", 80, 10, 120)],
            4: [odiousSummonAura("Taboo Netherfell's", 100, 12.5, 150)],
            5: [odiousSummonAura("Taboo Netherfell's", 120, 15, 180)],
        },
    },
    // Zaoshen
    2040229000: {
        main: {
            4: [{ value: 10, statName: MODS.def, target: { element: "fire" } }],
        },
    },
    // Zephyrus
    2040098000: {
        main: {
            0: [{ value: 80, aura: "Wind's" }, { value: 80, aura: "Whirlwind's" }, { value: 80, aura: "Ventosus's" }],
            3: [{ value: 120, aura: "Wind's" }, { value: 120, aura: "Whirlwind's" }, { value: 120, aura: "Ventosus's" }],
            4: [{ value: 140, aura: "Wind's" }, { value: 140, aura: "Whirlwind's" }, { value: 140, aura: "Ventosus's" }],
            5: [{ value: 150, aura: "Wind's" }, { value: 150, aura: "Whirlwind's" }, { value: 150, aura: "Ventosus's" }],
            t3: [{ value: 160, aura: "Wind's" }, { value: 160, aura: "Whirlwind's" }, { value: 160, aura: "Ventosus's" }],
            t4: [{ value: 160, aura: "Wind's" }, { value: 160, aura: "Whirlwind's" }, { value: 160, aura: "Ventosus's" }, { value: 30, statName: MODS.elem_atk, target: { element: "wind" }, source: { slot: "s-main" } }],
            t5: [{ value: 170, aura: "Wind's" }, { value: 170, aura: "Whirlwind's" }, { value: 170, aura: "Ventosus's" }, { value: 30, statName: MODS.elem_atk, target: { element: "wind" }, source: { slot: "s-main" } }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 10, statName: MODS.hp, target: { element: "wind" } }],
            t5: [{ value: 20, statName: MODS.elem_atk, target: { element: "wind" } }, { value: 20, statName: MODS.hp, target: { element: "wind" } }],
        },
    },
    // Zeus
    2040080000: {
        main: {
            0: [{ value: 80, aura: "Light's" }, { value: 80, aura: "Thunder's" }, { value: 80, aura: "Zion's" }],
            3: [{ value: 120, aura: "Light's" }, { value: 120, aura: "Thunder's" }, { value: 120, aura: "Zion's" }],
            4: [{ value: 140, aura: "Light's" }, { value: 140, aura: "Thunder's" }, { value: 140, aura: "Zion's" }],
            5: [{ value: 150, aura: "Light's" }, { value: 150, aura: "Thunder's" }, { value: 150, aura: "Zion's" }],
            t3: [{ value: 160, aura: "Light's" }, { value: 160, aura: "Thunder's" }, { value: 160, aura: "Zion's" }],
            t4: [{ value: 160, aura: "Light's" }, { value: 160, aura: "Thunder's" }, { value: 160, aura: "Zion's" }, { value: 30, statName: MODS.elem_atk, target: { element: "light" }, source: { slot: "s-main" } }],
            t5: [{ value: 170, aura: "Light's" }, { value: 170, aura: "Thunder's" }, { value: 170, aura: "Zion's" }, { value: 30, statName: MODS.elem_atk, target: { element: "light" }, source: { slot: "s-main" } }],
        },
        sub: {
            t1: [{ value: 10, statName: MODS.elem_atk, target: { element: "light" } }, { value: 10, statName: MODS.hp, target: { element: "light" } }],
            t5: [{ value: 20, statName: MODS.elem_atk, target: { element: "light" } }, { value: 20, statName: MODS.hp, target: { element: "light" } }],
        },
    },
    // Zhuque
    2040376000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "fire" } }],
            3: [{ value: 50, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
        sub: {
            5: [{ value: 20, statName: MODS.elem_atk, target: { element: "fire" } }],
        },
    },
    // Zirnitra
    2040385000: {
        main: {
            0: [{ value: 40, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 20, statName: MODS.weapon_ca_dmg, target: "all" }],
            3: [{ value: 60, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
            4: [{ value: 100, statName: MODS.elem_atk, target: { element: "dark" } }, { value: 30, statName: MODS.weapon_ca_dmg, target: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: MODS.hp, target: { element: "dark" } }],
            3: [{ value: 25, statName: MODS.hp, target: { element: "dark" } }],
            4: [{ value: 30, statName: MODS.hp, target: { element: "dark" } }],
        },
    },
};

// Aura boosts for every Omega and/or Optimus prefix of an element, e.g. elementAuraBoosts("Fire", 20, ["omega", "optimus"]).
function elementAuraBoosts(element, value, auraTypes) {
    return [
        ...(auraTypes.includes("omega") ? Object.keys(omegaMods).filter(prefix => omegaMods[prefix] === element) : []),
        ...(auraTypes.includes("optimus") ? Object.keys(optimusMods).filter(prefix => optimusMods[prefix].element === element) : [])
    ].map(aura => ({ value, aura }));
}

// Party bonuses from characters (calcData.js addCharacterPassiveCalc), keyed by character ID, then when they apply:
// "main" (main ally: char1–char3), "sub" (sub ally: char4 and up) or "any" (either), then uncap as in summonAuraData
// (0, 3, 4, 5 or t1–t5; only the levels where the bonus changes). Entries are aura boosts or stats in the weapon skill format.
const characterPassiveData = {
    // Primarchs: 20 Omega and Optimus aura boost for their element.
    "3040440000": { any: { 0: elementAuraBoosts("Fire", 20, ["omega", "optimus"]) } }, // Michael
    "3040492000": { any: { 0: elementAuraBoosts("Water", 20, ["omega", "optimus"]) } }, // Gabriel
    "3040501000": { any: { 0: elementAuraBoosts("Earth", 20, ["omega", "optimus"]) } }, // Uriel
    "3040568000": { any: { 0: elementAuraBoosts("Wind", 20, ["omega", "optimus"]) } }, // Raphael
    "3040515000": { any: { 0: elementAuraBoosts("Light", 20, ["omega", "optimus"]) } }, // Sandalphon (Grand)
    "3040611000": { any: { 0: elementAuraBoosts("Dark", 20, ["omega", "optimus"]) } }, // Sariel
    // Four Saints, Koku and Pijiu: 10 Omega aura boost for their element.
    "3040525000": { any: { 0: elementAuraBoosts("Fire", 10, ["omega"]) } }, // Chichiri (Fire)
    "3040526000": { any: { 0: elementAuraBoosts("Water", 10, ["omega"]) } }, // Uruki (Water)
    "3040527000": { any: { 0: elementAuraBoosts("Earth", 10, ["omega"]) } }, // Shushuku
    "3040528000": { any: { 0: elementAuraBoosts("Wind", 10, ["omega"]) } }, // Ami
    "3040571000": { any: { 0: elementAuraBoosts("Dark", 10, ["omega"]) } }, // Koku
    "3040587000": { any: { 0: elementAuraBoosts("Light", 10, ["omega"]) } }, // Pijiu
    // Niyon
    "3040038000": {
        main: {
            t2: [
                { value: 10, statName: MODS.perpetuity, target: { element: "wind" } },
                { value: 30, statName: MODS.def, target: { element: "wind" } },
                { value: 20, statName: MODS.da, target: { element: "wind" } },
                { value: 10, statName: MODS.ta, target: { element: "wind" } }
            ],
            t5: [
                { value: 10, statName: MODS.perpetuity, target: { element: "wind" } },
                { value: 30, statName: MODS.def, target: { element: "wind" } },
                { value: 20, statName: MODS.da, target: { element: "wind" } },
                { value: 10, statName: MODS.ta, target: { element: "wind" } },
                { value: 10, statName: MODS.dmg_cap, target: { element: "wind" } }
            ]
        }
    },
    "3020074000": { sub: { 0: [{ value: 5, statName: MODS.ta, target: { element: "earth" } }] } }, // Catura (Event)
    /// Passive enmity (coefficient 10, 30 at 0 HP) for all allies, based on own current and max HP (sourceHp).
    //Scathacha
    "3040122000": { main: { 0: [{ value: ({ sourceHp }) => EnmityFromHp(sourceHp.current, sourceHp.max, 10), statName: MODS.passive_enmity, target: "all" }] } },
    //Gawain (Light)
    "3040298000": { main: { 0: [{ value: ({ sourceHp }) => EnmityFromHp(sourceHp.current, sourceHp.max, 10), statName: MODS.passive_enmity, target: "all" }] } },
    //Yusis (Fire)
    "3040253000": { main: { 0: [{ value: ({ sourceHp }) => EnmityFromHp(sourceHp.current, sourceHp.max, 10), statName: MODS.passive_enmity, target: "all" }] } },
    // Ilsa (Formal): Gun- or Bow-specialty Water allies gain effects in order by how many of them are main allies.
    "3040599000": { main: { 0: alliesCountEffects({ element: "water", weapon: ["gun", "bow"] }, [
        { value: 30000, statName: MODS.na_dmg_supp },
        { value: 10, statName: MODS.superior_bonus_dmg },
        { value: 1, statName: MODS.flurry },
        { value: 10, statName: MODS.dmg_cap }
    ]) } },
};

// Passive effects that unlock in order by the number of main allies matching a target (e.g. { element, weapon }): the first
// with 1 such ally, the second with 2 and so on. Each effect goes to the matching allies.
function alliesCountEffects(target, effects) {
    return effects.map((effect, i) => ({ ...effect, target, when: { mainAllies: { target, count: i + 1 } } }));
}

function StaminaFormula(hp, size, sl, coef) {
    if (hp < 25) return 0;
    let res;
    if ((sl <= 15 && size != "small") || (sl <= 10 && size == "small")) res = Math.pow(hp / (coef - sl), 2.9) + 2.1;
    else if (sl <= 15 && size == "small") res = Math.pow(hp / (coef - (10 + (2 * (sl - 10)))), 2.9) + 2.1;
    else if (sl <= 20) res = Math.pow(hp / (coef - (15 + (0.4 * (sl-15)))), 2.9) + 2.1;
    else if (sl < 25) res = Math.pow(hp / coef - (17 + 0.34 * (sl-20)), 2.9) + 2.1;
    else res = Math.pow(hp / (coef - 18.7), 2.9) + 2.1;
    return res;
}

function EnmityFormula(hp, coef) {
    let invhp = (100 - hp) / 100;
    let res = coef * ((1 + 2 * invhp) * invhp);
    return res;
}

// Enmity from current and max HP rather than an HP %, for full precision: 14023 of 14607 HP gives exactly what the game does.
function EnmityFromHp(current, max, coef) {
    const h = 1 - current / max;
    return coef * ((1 + 2 * h) * h);
}

function GarrisonFormula(hp, coef) {
    let invhp = (100 - hp) / 100;
    let res = coef * (-Math.pow(invhp, 3) + 4 * invhp);
    return res;
}

function HPScalingFormula(hp, atFullHP, atZeroHP) {
    let value = atFullHP * (hp / 100) + atZeroHP * ((100 - hp) / 100);
    return value;
}

function ProgressionFormula(turn, value, limit) {
    return Math.min(value * turn, limit);
}

function HasElementalAuraBoost(info, element) {
    return (auraPrefixesByElement[element] ?? []).some(aura => (info.auraBoosts?.[aura] ?? 0) >= 280);
}