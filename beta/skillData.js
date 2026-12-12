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
            { value: exMight[i], statName: "ex might", affects: "<weapon type>" },
            { value: hp[i], statName: "hp", affects: "<weapon type>" },
            ...Object.entries(extra).map(([statName, values]) => ({ value: values[i], statName, affects: "<weapon type>" })),
            ...(extraFn ? [{ ...extraFn(sl), affects: "<weapon type>" }] : [])
        ];
    });
    return result;
}
// Seraphic first skills amplify their element's allies by 10% (SR), 20% (II) and 23% (III); only the highest elem amp applies.
function seraphicBlessings(names) {
    const result = {};
    for (const name of names) {
        for (const [suffix, value] of [["", 10], [" II", 20], [" III", 23]]) {
            result[name + suffix] = [{ value, statName: "elem dmg amp", affects: "<element>", mutualHighest: "elem amp" }];
        }
    }
    return result;
}
// Dark Opus Revelation tiers: the mutual-highest damage-type cap plus extra [statName, upgrade 1, upgrade 2] stats.
function opusRevelation(selection, capStat, capValue, extras) {
    const cap = { value: capValue, statName: capStat, affects: "all", mutualHighest: capStat };
    const tier = i => [cap, ...extras.map(([statName, ...values]) => ({ value: values[i], statName, affects: "all" }))];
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
        const affects = `element:${element.toLowerCase()}`;
        const arcarumCap = { value: inArcarum(20), statName: "dmg cap (arc)", affects, mutualHighest: "sephira maxi" };
        result[`Sephira Maxi-${element}`] = { 10: [arcarumCap], 15: [arcarumCap], 20: [arcarumCap, { value: 5, statName: "dmg cap", affects }] };
        result[`Sephira ${element}soul`] = { 10: [{ value: inArcarum(15), statName: "hp", affects }], 15: [{ value: inArcarum(18), statName: "hp", affects }] };
        result[`Sephira Manus ${latinNames[element]}`] = ["da", "ta"].map(statName => ({ value: ({ arcarum }) => arcarum ? 60 : 6, statName, affects }));
        result[`Sephira Salire ${latinNames[element]}`] = [
            { value: ({ arcarum }) => arcarum ? 10 : 3, statName: "na dmg cap", affects },
            { value: ({ hp, arcarum }) => EnmityFormula(hp, arcarum ? 40 : 15), statName: "enmity", affects },
            { value: inArcarum(40), statName: "hp dmg", affects }
        ];
        result[`Sephira ${element}-Tek`] = { 10: [{ value: inArcarum(20), statName: "crit", affects }], 15: [{ value: inArcarum(30), statName: "crit", affects }] };
    }
    return result;
}
// New World Foundation first skills are massive EX Might for the weapon's element. They upgrade at SL15 (4★) instead of having
// an upgraded name: before that they apply only as the mainhand. Their secondary effects are not added yet, except
// Emperor-Judgement's Awakening (Melody of Judgement), which also grants 30 earth DMG reduction.
function newWorldFirstSkills(names) {
    const stats = (name, value, mainhandOnly) => [
        { value, statName: "ex might", affects: "<element>" },
        ...(name === "Emperor-Judgement's Awakening" ? [{ value: 30, statName: "earth reduction", affects: "<element>" }] : [])
    ].map(stat => mainhandOnly ? { ...stat, requiresWeaponSlot: "mh" } : stat);
    return Object.fromEntries(names.map(name => [name, { 10: stats(name, 18, true), 15: stats(name, 23), 20: stats(name, 25.5) }]));
}
// Divine Ruination/Honing/Fathoms: 40 EX Might and 7 DMG cap plus their own stats, all requiring a 280% elemental aura.
function opusDivineSkill(extras) {
    return [["ex might", 40], ["dmg cap", 7], ...extras].map(([statName, value]) => ({ value, statName, affects: "all", requiresAura: true }));
}
// Boostable Dark Opus third skills by selection tag: [skill family, size]. Renunciation weapons get the Omega
// version (big: "<omega prefix> <family> III", medium: "... II") and Repudiation weapons the Optimus one.
const opusBoostableSkills = {
    stamina: ["Stamina", "big"], enmity: ["Enmity", "big"], progression: ["Progression", "big"], glory: ["Glory", "big"],
    strife: ["Trium", "medium"], celere: ["Celere", "medium"], majesty: ["Majesty", "medium"]
};
function mikillLas(multiattackPenalty) {
    return [
        { value: 100000, statName: "dmg supp", affects: "all", requiresWeaponSlot: "mh" },
        { value: 10, statName: "dmg cap", affects: "all", requiresWeaponSlot: "mh" },
        { value: multiattackPenalty, statName: "da", affects: "all", requiresWeaponSlot: "mh" },
        { value: multiattackPenalty, statName: "ta", affects: "all", requiresWeaponSlot: "mh" }
    ];
}

function awakeningStats(affects, entries, extra = {}) {
    return entries.map(([statName, value]) => ({ statName, value, affects, ...extra }));
}

const weaponAwakeningData = {
    celestial: {
        attack: awakeningStats("<weapon>", [["might", 10], ["ex might", 10], ["ta", 5], ["na dmg cap", 5]]),
        ca: awakeningStats("<weapon>", [["might", 10], ["ex might", 10], ["ca dmg cap", 10], ["ca dmg cap (sp)", 5]]),
        skill: awakeningStats("<weapon>", [["might", 10], ["ex might", 10], ["skill dmg cap", 10], ["skill dmg supp", 20000]])
    },
    ennead: {
        attack: awakeningStats("all", [["might", 25]]), // Flat ATK +500
        defense: awakeningStats("all", [["def", 10], ["hp", 25]]), // Flat HP +100
        special: awakeningStats("all", [["ca dmg cap", 5], ["dmg cap", 3]]) // Flat HP +50, ATK +200
    },
    exo: {
        // Weapon-specific attack bonus is unimplemented: CA supp +300000, DMG supp +30000,
        // NA cap +10%, or skill cap +15%; the saved wiki does not identify which weapons use each.
        attack: awakeningStats("all", [["ex might", 20], ["dmg cap", 10]], { requiresWeaponSlot: "mh" }),
        special: awakeningStats("all", [["might", 20], ["hp", 20]])
    },
    grand: {
        attack: awakeningStats("all", [["might", 40], ["dmg cap", 5]]),
        defense: awakeningStats("all", [["hp", 40], ["def", 20]]),
        ca: awakeningStats("all", [["ca dmg", 20], ["ca dmg cap", 10], ["ca dmg supp", 100000]]),
        skill: awakeningStats("all", [["skill dmg cap", 25], ["skill dmg", 20]]),
        healing: awakeningStats("all", [["heal cap", 30], ["debuff res", 10]]),
        multiattack: awakeningStats("all", [["da", 20], ["ta", 10]])
    },
    pg: {
        attack: awakeningStats("all", [["ex might", 15]]), // Flat ATK +500
        defense: awakeningStats("all", [["def", 20]]), // Flat HP +1000
        special: awakeningStats("all", [["skill dmg cap", 5], ["dmg cap", 3]]) // Flat HP +50, ATK +200
    },
    "10star": {
        attack: awakeningStats("<element>", [["might", 35]]), // Flat ATK +500
        defense: awakeningStats("<element>", [["def", 15], ["hp", 55]]),
        special: awakeningStats("<element>", [["ca dmg cap", 7], ["dmg cap", 5]]) // Flat HP +50, ATK +200
    },
    revansmkII: {
        attack: awakeningStats("<element>", [["might", 35], ["ex might", 10], ["ele atk", 15]]), // Flat ATK +500
        defense: awakeningStats("<element>", [["def", 15], ["hp", 55], ["debuff res", 5], ["heal cap", 5], ["<advantage> reduction", 5]]),
        special: awakeningStats("<element>", [["ca dmg cap", 10], ["skill dmg cap", 5], ["na dmg cap", 4], ["dmg cap", 5]]) // Flat HP +50, ATK +200
    },
    rowv: {
        attack: awakeningStats("all", [["might", 35]]),
        defense: awakeningStats("all", [["hp", 30], ["def", 10]])
    },
    leon: { attack: awakeningStats(["weapon:gun", "weapon:katana"], [["na dmg cap", 10], ["ex might", 10], ["hp", 10]]) },
    aetos: { skill: awakeningStats(["weapon:dagger", "weapon:spear"], [["skill dmg cap", 20], ["might", 10], ["hp", 10]]) },
    tauros: { skill: awakeningStats(["weapon:melee", "weapon:harp"], [["skill dmg cap", 20], ["might", 10], ["hp", 10]]) },
    angelos: { attack: awakeningStats(["weapon:axe", "weapon:staff"], [["na dmg cap", 10], ["ex might", 10], ["hp", 10]]) },
    moros: { ca: awakeningStats(["weapon:sabre", "weapon:bow"], [["ca dmg cap", 20], ["ex might", 10], ["hp", 10]]) }
};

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
    "might": { cap: Number.POSITIVE_INFINITY, sortOrder: 1 },
    "omega might": { cap: Number.POSITIVE_INFINITY, sortOrder: 2 },
    "odious might": { cap: Number.POSITIVE_INFINITY, sortOrder: 3 },
    "stamina": { cap: Number.POSITIVE_INFINITY, sortOrder: 4 },
    "omega stamina": { cap: Number.POSITIVE_INFINITY, sortOrder: 5 },
    "odious stamina": { cap: Number.POSITIVE_INFINITY, sortOrder: 6 },
    "enmity": { cap: 800, sortOrder: 7 },
    "omega enmity": { cap: 800, sortOrder: 8 },
    "odious enmity": { cap: 800, sortOrder: 9 },
    "ex might": { cap: Number.POSITIVE_INFINITY, sortOrder: 10 },
    "ex might (sp)": { cap: 80, sortOrder: 11 },
    "ele atk (prog)": { cap: 75, sortOrder: 13 },
    "da": { cap: 75, sortOrder: 14 },
    "ta": { cap: 75, sortOrder: 15 },
    "crit": { cap: 100, sortOrder: 16 },
    "crit (sp)": { cap: 100, sortOrder: 17 },
    "counter rate": { cap: 20, sortOrder: 18 },
    "counter dmg": { cap: Number.POSITIVE_INFINITY, sortOrder: 19 },
    "ele atk": { cap: 40, sortOrder: 20 },
    "fire optimus": { cap: 90, sortOrder: 21 },
    "water optimus": { cap: 90, sortOrder: 22 },
    "earth optimus": { cap: 90, sortOrder: 23 },
    "wind optimus": { cap: 90, sortOrder: 24 },
    "light optimus": { cap: 90, sortOrder: 25 },
    "dark optimus": { cap: 90, sortOrder: 26 },
    "fire omega": { cap: 100, sortOrder: 27 },
    "water omega": { cap: 100, sortOrder: 28 },
    "earth omega": { cap: 100, sortOrder: 29 },
    "wind omega": { cap: 100, sortOrder: 30 },
    "light omega": { cap: 100, sortOrder: 31 },
    "dark omega": { cap: 100, sortOrder: 32 },
    "fire odious": { cap: 100, sortOrder: 33 },
    "water odious": { cap: 100, sortOrder: 34 },
    "earth odious": { cap: 100, sortOrder: 35 },
    "wind odious": { cap: 100, sortOrder: 36 },
    "light odious": { cap: 100, sortOrder: 37 },
    "dark odious": { cap: 100, sortOrder: 38 },
    "bonus dmg": { cap: 50, sortOrder: 39 },
    "bonus des dmg": { cap: 50, sortOrder: 39 },
    "bonus dmg (ca)": { cap: 20, sortOrder: 40 },
    "bonus des dmg (ca)": { cap: 20, sortOrder: 40 },
    "rigor": { cap: 20, sortOrder: 41},
    //green
    "hp": { cap: 400, sortOrder: 101 },
    "hp (flat)": { cap: Number.POSITIVE_INFINITY, sortOrder: 101.5 },
    "hp cut": { cap: 70, sortOrder: 102 },
    "hp dmg": { cap: 40, sortOrder: 103 },
    "heal cap": { cap: 100, sortOrder: 104 },
    "turn dmg": { cap: Number.POSITIVE_INFINITY, sortOrder: 105 },
    //blue
    "def": { cap: 400, sortOrder: 201 },
    "hit to def": { cap: Number.POSITIVE_INFINITY, sortOrder: 202 },
    "debuff res": { cap: 30, sortOrder: 203 },
    "fire reduction": { cap: 30, sortOrder: 204 },
    "water reduction": { cap: 30, sortOrder: 205 },
    "earth reduction": { cap: 30, sortOrder: 206 },
    "wind reduction": { cap: 30, sortOrder: 207 },
    "light reduction": { cap: 30, sortOrder: 208 },
    "dark reduction": { cap: 30, sortOrder: 209 },
    "null amp": { cap: Number.POSITIVE_INFINITY, sortOrder: 310 },
    //yellow
    "dmg cap": { cap: 20, sortOrder: 301 },
    "dmg cap (sp)": { cap: 20, sortOrder: 302 },
    "na dmg cap": { cap: 20, sortOrder: 303 },
    "ca dmg": { cap: 120, sortOrder: 304 },
    "ca dmg cap": { cap: 100, sortOrder: 305 },
    "ca dmg supp": { cap: 1000000, sortOrder: 307 },
    "ca dmg supp (sp)": { cap: Number.POSITIVE_INFINITY, sortOrder: 307.5 },
    "cb dmg": { cap: 120, sortOrder: 308 },
    "cb dmg cap": { cap: 100, sortOrder: 309 },
    "elem dmg amp": { cap: Number.POSITIVE_INFINITY, sortOrder: 310},
    "dmg amp": { cap: 20, sortOrder: 310 },
    "omega dmg amp": { cap: 20, sortOrder: 310 },
    "odious dmg amp": { cap: 20, sortOrder: 310 },
    "cb dmg amp": { cap: 200, sortOrder: 311 },
    "fc dmg amp": { cap: 200, sortOrder: 312 },
    "fc dmg cap": { cap: Number.POSITIVE_INFINITY, sortOrder: 312.5 },
    "crit amp": { cap: 20, sortOrder: 313 },
    "skill dmg cap": { cap: 100, sortOrder: 314 },
    "skill dmg": { cap: Number.POSITIVE_INFINITY, sortOrder: 314 },
    "skill dmg supp": { cap: 200000, sortOrder: 315 },
    // "skill hit rate": { cap: Number.POSITIVE_INFINITY, sortOrder: 315.25 },
    "skill dmg supp (sp)": { cap: Number.POSITIVE_INFINITY, sortOrder: 315.5 },
    "dmg supp": { cap: 100000, sortOrder: 316 },
    "na dmg supp": { cap: 100000, sortOrder: 317 },
    "na dmg supp (sp)": { cap: Number.POSITIVE_INFINITY, sortOrder: 317.5 },
    "charge gain": { cap: 50, sortOrder: 318 },
    "na dmg amp": { cap: 30, sortOrder: 319 },
    "na dmg amp (sp)": { cap: 20, sortOrder: 320 },
    "ca dmg amp": { cap: 30, sortOrder: 320.5 },
    "ca dmg amp (sp)": { cap: 20, sortOrder: 321 },
    "ca dmg cap (sp)": { cap: 60, sortOrder: 322 },
    "skill dmg amp": { cap: 30, sortOrder: 322.5 },
    "skill dmg amp (sp)": { cap: 20, sortOrder: 323 },
    "def ignore": { cap: 30, sortOrder: 324 },
    "dmg cap (arc)": { cap: 20, sortOrder: 325 },
    "ca dmg amp (arc)": { cap: 20, sortOrder: 326 },
    "na dmg amp (arc)": { cap: 15, sortOrder: 327 },
    "skill dmg amp (arc)": { cap: 10, sortOrder: 328 },
    "skill dmg cap (sp)": { cap: 60, sortOrder: 329 },
    "charge bar gain": { cap: 100, sortOrder: 330 },
}
const weaponSkillData = {
    "aegis": {
        "small": {
            10: [{ value: 12, statName: "hp", affects: "<element>" }],
            15: [{ value: 14, statName: "hp", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 15, statName: "hp", affects: "<element>" }],
            15: [{ value: 17, statName: "hp", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 18, statName: "hp", affects: "<element>" }],
            15: [{ value: 21, statName: "hp", affects: "<element>" }]
        },
        "big ii": {
            10: [{ value: 19, statName: "hp", affects: "<element>" }],
            15: [{ value: 24, statName: "hp", affects: "<element>" }]
        },
        "small omega": {
            10: [{ value: 12, statName: "hp", affects: "<element>" }],
            15: [{ value: 14.5, statName: "hp", affects: "<element>" }]
        },
        "medium omega": {
            10: [{ value: 15, statName: "hp", affects: "<element>" }],
            15: [{ value: 18, statName: "hp", affects: "<element>" }],
            20: [{ value: 20, statName: "hp", affects: "<element>" }]
        }
    },

    "apotheosis": {
        "big ii": {
            10: [{ value: 17, statName: "might", affects: "<element>" }, { value: 17, statName: "hp", affects: "<element>" }, { value: 1, statName: "dmg amp", affects: "<element>" }],
            15: [{ value: 20, statName: "might", affects: "<element>" }, { value: 20, statName: "hp", affects: "<element>" }, { value: 1.5, statName: "dmg amp", affects: "<element>" }],
            20: [{ value: 22, statName: "might", affects: "<element>" }, { value: 22, statName: "hp", affects: "<element>" }, { value: 1.75, statName: "dmg amp", affects: "<element>" }],
            25: [{ value: 24, statName: "might", affects: "<element>" }, { value: 24, statName: "hp", affects: "<element>" }, { value: 2, statName: "dmg amp", affects: "<element>" }]
        }
    },

    "aramis": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 30 : 15, statName: "skill dmg cap (sp)", affects: "<element>" },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 10 : 5, statName: "skill dmg amp (sp)", affects: "<element>" }
        ]
    },

    "arts": {
        "unboosted": {
            10: [{ value: 10, statName: "skill dmg cap", affects: "<element>" }],
            15: [{ value: 15, statName: "skill dmg cap", affects: "<element>" }],
            20: [{ value: 20, statName: "skill dmg cap", affects: "<element>" }]
        }
    },

    "ascendancy": {
        "unboosted": [{ value: 10, statName: "ca dmg cap (sp)", affects: "<element>" }]
    },

    "athos": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 12.5 : 6.25, statName: "da", affects: "<element>" },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 12.5 : 6.25, statName: "ta", affects: "<element>" },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 10 : 5, statName: "na dmg amp (sp)", affects: "<element>" }
        ]
    },

    "auspice": {
        "small": {
            10: [{ value: 12, statName: "hp", affects: "<element>" }, { value: 5, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 14, statName: "hp", affects: "<element>" }, { value: 7.5, statName: "heal cap", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 15, statName: "hp", affects: "<element>" }, { value: 7.5, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 17, statName: "hp", affects: "<element>" }, { value: 10, statName: "heal cap", affects: "<element>" }]
        },
        "medium odious": {
            10: [{ value: 18, statName: "hp", affects: "<element>" }, { value: 9, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 20.4, statName: "hp", affects: "<element>" }, { value: 12, statName: "heal cap", affects: "<element>" }]
        },
    },

    "bastion": {
        "big odious": {
            10: [{ value: (i) => EnmityFormula(i.hp, 12), statName: "odious enmity", affects: "<element>" }, { value: (i) => GarrisonFormula(i.hp, 12), statName: "def", affects: "<element>" }],
            15: [{ value: (i) => EnmityFormula(i.hp, 15), statName: "odious enmity", affects: "<element>" }, { value: (i) => GarrisonFormula(i.hp, 15), statName: "def", affects: "<element>" }]
        },
    },

    "betrayal": {
        "medium": {
            10: [{ value: (i) => i.turn <= 8 ? 8 : 0, statName: "might", affects: "<element>" }],
            15: [{ value: (i) => i.turn <= 8 ? 10 : 0, statName: "might", affects: "<element>" }]
        }
    },

    "bladeshield": {
        "small": {
            10: [{ value: 12, statName: "hp", affects: "<element>" }, { value: 2, statName: "crit", affects: "<element>" }],
            15: [{ value: 14, statName: "hp", affects: "<element>" }, { value: 3, statName: "crit", affects: "<element>" }]
        },
    },

    "bloodrage": {
        "medium": {
            10: [{ value: 12, statName: "might", affects: "<element>" }, { value: 5, statName: "crit", affects: "<element>" }, { value: 10, statName: "hit to def", affects: "<element>" }],
            15: [{ value: 14.5, statName: "might", affects: "<element>" }, { value: 6.5, statName: "crit", affects: "<element>" }, { value: 10, statName: "hit to def", affects: "<element>" }]
        },
    },

    "bloodshed": {
        "big": {
            10: [{ value: 15, statName: "might", affects: "<element>" }, { value: 20, statName: "hp dmg", affects: "<element>" }],
            15: [{ value: 18, statName: "might", affects: "<element>" }, { value: 20, statName: "hp dmg", affects: "<element>" }]
        }
    },

    "celere": {
        "small": {
            10: [{ value: 10, statName: "might", affects: "<element>" }, { value: 2, statName: "crit", affects: "<element>" }],
            15: [{ value: 12, statName: "might", affects: "<element>" }, { value: 3, statName: "crit", affects: "<element>" }],
            20: [{ value: 13, statName: "might", affects: "<element>" }, { value: 4, statName: "crit", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 12, statName: "might", affects: "<element>" }, { value: 5, statName: "crit", affects: "<element>" }],
            15: [{ value: 14.5, statName: "might", affects: "<element>" }, { value: 6.5, statName: "crit", affects: "<element>" }],
            20: [{ value: 16, statName: "might", affects: "<element>" }, { value: 7.5, statName: "crit", affects: "<element>" }],
            25: [{ value: 17.5, statName: "might", affects: "<element>" }, { value: 8.5, statName: "crit", affects: "<element>" }]
        },
        "medium odious": {
            10: [{ value: 14.4, statName: "odious might", affects: "<element>" }, { value: 6, statName: "crit", affects: "<element>" }],
            15: [{ value: 17.4, statName: "odious might", affects: "<element>" }, { value: 7.8, statName: "crit", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 15, statName: "might", affects: "<element>" }, { value: 8, statName: "crit", affects: "<element>" }],
            15: [{ value: 18, statName: "might", affects: "<element>" }, { value: 10, statName: "crit", affects: "<element>" }],
            20: [{ value: 20, statName: "might", affects: "<element>" }, { value: 11, statName: "crit", affects: "<element>" }]
        },
        "big ii": {
            10: [{ value: 16, statName: "might", affects: "<element>" }, { value: 10, statName: "crit", affects: "<element>" }],
            15: [{ value: 20, statName: "might", affects: "<element>" }, { value: 12, statName: "crit", affects: "<element>" }]
        }
    },

    "clarity": {
        "small": {
            15: [{ value: 3, statName: "counter rate", affects: "<element>", unboosted: true }, { value: 20, statName: "counter dmg", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 3, statName: "counter rate", affects: "<element>", unboosted: true }, { value: 16, statName: "counter dmg", affects: "<element>" }],
            15: [{ value: 3, statName: "counter rate", affects: "<element>", unboosted: true }, { value: 23.5, statName: "counter dmg", affects: "<element>" }]
        }
    },

    "convergence": {
        "unboosted": [
            { value: convergenceValue(40), statName: "ex might", affects: "<element>" },
            { value: convergenceValue(25), statName: "def", affects: "<element>" },
            { value: convergenceValue(7), statName: "dmg cap (sp)", affects: "<element>" }
        ]
    },

    "crux": {
        "big": {
            10: [{ value: 80000, statName: "ca dmg supp", affects: "<element>" }],
            15: [{ value: 105000, statName: "ca dmg supp", affects: "<element>" }]
        },
        "big odious": {
            10: [{ value: 96000, statName: "ca dmg supp", affects: "<element>" }],
            15: [{ value: 126000, statName: "ca dmg supp", affects: "<element>" }]
        },
        "unboosted": [{ value: 400000, statName: "ca dmg supp", affects: "<element>" }]
    },


    // Deathstrike bonus DMG adds up across copies before competing with other passive A echoes (see deathstrikeBonusDmg).
    "deathstrike": {
        "medium": {
            10: [{ value: 2.35, statName: "bonus dmg", affects: "<element>", ...deathstrikeBonusDmg }],
            15: [{ value: 3, statName: "bonus dmg", affects: "<element>", ...deathstrikeBonusDmg }]
        },
        "big": {
            10: [{ value: 3.5, statName: "bonus dmg", affects: "<element>", ...deathstrikeBonusDmg }],
            15: [{ value: 4.5, statName: "bonus dmg", affects: "<element>", ...deathstrikeBonusDmg }]
        },
    },

    "demolishment": {
        "big": {
            10: [{ value: 2.5, statName: "na dmg amp", affects: "<element>" }],
            15: [{ value: 3, statName: "na dmg amp", affects: "<element>" }]
        }
    },

    "devastation": {
        "small": {
            10: [{ value: 1.75, statName: "ta", affects: "<element>" }],
            15: [{ value: 2.5, statName: "ta", affects: "<element>" }]
        },
    },

    "dual-edge": {
        "small": {
            10: [{ value: 2.2, statName: "da", affects: "<element>" }],
            15: [{ value: 3.5, statName: "da", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 3.5, statName: "da", affects: "<element>" }],
            15: [{ value: 5, statName: "da", affects: "<element>" }],
            20: [{ value: 6, statName: "da", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 5, statName: "da", affects: "<element>" }],
            15: [{ value: 7, statName: "da", affects: "<element>" }]
        },
    },

    "empowerment": {
        "big odious": {
            10: [{ value: 1.2, statName: "odious dmg amp", affects: "<element>" }],
            15: [{ value: 1.8, statName: "odious dmg amp", affects: "<element>" }]
        },
    },

    "encouragement": {
        "medium": {
            10: [{ value: 15, statName: "hp", affects: "<element>" }, { value: 2.15, statName: "ta", affects: "<element>" }],
            15: [{ value: 17, statName: "hp", affects: "<element>" }, { value: 2.9, statName: "ta", affects: "<element>" }]
        },
    },

    "enforcement": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 20 : 0, statName: "ex might", affects: "<element>" },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 15 : 0, statName: "def", affects: "<element>" }
        ]
    },

    "enmity": {
        "small": {
            10: [{value: (i) => EnmityFormula(i.hp, 6), statName: "enmity", affects: "<element>"}],
            15: [{value: (i) => EnmityFormula(i.hp, 7), statName: "enmity", affects: "<element>"}],
            20: [{value: (i) => EnmityFormula(i.hp, 7.5), statName: "enmity", affects: "<element>"}],
        },
        "small odious": {
            10: [{ value: (i) => EnmityFormula(i.hp, 7.2), statName: "odious enmity", affects: "<element>" }],
            15: [{ value: (i) => EnmityFormula(i.hp, 8.4), statName: "odious enmity", affects: "<element>" }]
        },
        "medium": {
            10: [{value: (i) => EnmityFormula(i.hp, 8), statName: "enmity", affects: "<element>"}],
            15: [{value: (i) => EnmityFormula(i.hp, 10), statName: "enmity", affects: "<element>"}],
        },
        "big": {
            10: [{value: (i) => EnmityFormula(i.hp, 10), statName: "enmity", affects: "<element>"}],
            15: [{value: (i) => EnmityFormula(i.hp, 12.5), statName: "enmity", affects: "<element>"}],
            20: [{value: (i) => EnmityFormula(i.hp, 13.5), statName: "enmity", affects: "<element>"}],
            25: [{value: (i) => EnmityFormula(i.hp, 14.5), statName: "enmity", affects: "<element>"}],
        },
        "massive": {
            15: [{value: (i) => EnmityFormula(i.hp, 18.75), statName: "enmity", affects: "<element>"}],
        },
    },

    "essence": {
        "medium": {
            10: [{ value: 12, statName: "might", affects: "<element>" }],
            15: [{ value: 14.5, statName: "might", affects: "<element>" }]
        },
    },

    "exertion": {
        "unboosted": [
            { value: (i) => HPScalingFormula(i.hp, 20, 5), statName: "da", affects: "<element>" },
            { value: (i) => HPScalingFormula(i.hp, 20, 5), statName: "ta", affects: "<element>" }
        ]
    },

    "fandango": {
        "small": {
            10: [{ value: 1.35, statName: "ta", affects: "<element>" }, { value: 10, statName: "might", affects: "<element>" }],
            15: [{ value: 2, statName: "ta", affects: "<element>" }, { value: 12, statName: "might", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 2.15, statName: "ta", affects: "<element>" }, { value: 12, statName: "might", affects: "<element>" }],
            15: [{ value: 2.9, statName: "ta", affects: "<element>" }, { value: 14.5, statName: "might", affects: "<element>" }],
            20: [{ value: 3.65, statName: "ta", affects: "<element>" }, { value: 16, statName: "might", affects: "<element>" }]
        },
        "medium odious": {
            10: [{ value: 14.4, statName: "odious might", affects: "<element>" }, { value: 2.58, statName: "ta", affects: "<element>" }],
            15: [{ value: 17.4, statName: "odious might", affects: "<element>" }, { value: 3.48, statName: "ta", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 3.45, statName: "ta", affects: "<element>" }, { value: 15, statName: "might", affects: "<element>" }],
            15: [{ value: 4.2, statName: "ta", affects: "<element>" }, { value: 18, statName: "might", affects: "<element>" }],
            20: [{ value: 4.95, statName: "ta", affects: "<element>" }, { value: 20, statName: "might", affects: "<element>" }],
            25: [{ value: 5.7, statName: "ta", affects: "<element>" }, { value: 22, statName: "might", affects: "<element>" }]
        },
        "big odious": {
            10: [{ value: 18, statName: "odious might", affects: "<element>" }, { value: 4.14, statName: "ta", affects: "<element>" }],
            15: [{ value: 21.6, statName: "odious might", affects: "<element>" }, { value: 5.04, statName: "ta", affects: "<element>" }]
        }
    },

    "fortitude": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 10000, 60000), statName: "dmg supp", affects: "<element>" }]
    },

    "garrison": {
        "small": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 6), statName: "def", affects: "<element>" }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 7), statName: "def", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 8), statName: "def", affects: "<element>" }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 10), statName: "def", affects: "<element>" }],
            20: [{ value: (i) => GarrisonFormula(i.hp, 11), statName: "def", affects: "<element>" }]
        },
        "big": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 10), statName: "def", affects: "<element>" }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 12.5), statName: "def", affects: "<element>" }],
            20: [{ value: (i) => GarrisonFormula(i.hp, 13.5), statName: "def", affects: "<element>" }]
        },
        "big odious": {
            10: [{ value: (i) => GarrisonFormula(i.hp, 12), statName: "def", affects: "<element>" }],
            15: [{ value: (i) => GarrisonFormula(i.hp, 15), statName: "def", affects: "<element>" }]
        }
    },

    "glory": {
        "medium odious": {
            10: [{ value: 8.4, statName: "ca dmg", affects: "<element>" }, { value: 4.2, statName: "ca dmg cap", affects: "<element>" }, { value: 10.8, statName: "cb dmg", affects: "<element>" }, { value: 4.2, statName: "cb dmg cap", affects: "<element>" }],
            15: [{ value: 11.4, statName: "ca dmg", affects: "<element>" }, { value: 6, statName: "ca dmg cap", affects: "<element>" }, { value: 13.2, statName: "cb dmg", affects: "<element>" }, { value: 6, statName: "cb dmg cap", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 7, statName: "ca dmg", affects: "<element>" }, { value: 3.5, statName: "ca dmg cap", affects: "<element>" }, { value: 9, statName: "cb dmg", affects: "<element>" }, { value: 3.5, statName: "cb dmg cap", affects: "<element>" }],
            15: [{ value: 9.5, statName: "ca dmg", affects: "<element>" }, { value: 5, statName: "ca dmg cap", affects: "<element>" }, { value: 11, statName: "cb dmg", affects: "<element>" }, { value: 5, statName: "cb dmg cap", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 10, statName: "ca dmg", affects: "<element>" }, { value: 4.8, statName: "ca dmg cap", affects: "<element>" }, { value: 12, statName: "cb dmg", affects: "<element>" }, { value: 4.8, statName: "cb dmg cap", affects: "<element>" }],
            15: [{ value: 12.5, statName: "ca dmg", affects: "<element>" }, { value: 6.8, statName: "ca dmg cap", affects: "<element>" }, { value: 14.5, statName: "cb dmg", affects: "<element>" }, { value: 6.8, statName: "cb dmg cap", affects: "<element>" }],
            20: [{ value: 14.5, statName: "ca dmg", affects: "<element>" }, { value: 7.8, statName: "ca dmg cap", affects: "<element>" }, { value: 16.5, statName: "cb dmg", affects: "<element>" }, { value: 7.8, statName: "cb dmg cap", affects: "<element>" }],
            25: [{ value: 16.5, statName: "ca dmg", affects: "<element>" }, { value: 8.8, statName: "ca dmg cap", affects: "<element>" }, { value: 18.5, statName: "cb dmg", affects: "<element>" }, { value: 8.8, statName: "cb dmg cap", affects: "<element>" }]
        },
    },

    "grace": {
        "small": {
            10: [{ value: 3, statName: "debuff res", affects: "<element>" }, { value: 12, statName: "hp", affects: "<element>" }],
            15: [{ value: 4, statName: "debuff res", affects: "<element>" }, { value: 14, statName: "hp", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 5, statName: "debuff res", affects: "<element>" }, { value: 15, statName: "hp", affects: "<element>" }],
            15: [{ value: 6.5, statName: "debuff res", affects: "<element>" }, { value: 17, statName: "hp", affects: "<element>" }]
        },
    },

    "haunt": {
        "medium": {
            10: [{ value: 12, statName: "might", affects: "<element>" }, { value: -10, statName: "da", affects: "<element>", unboosted: true }],
            15: [{ value: 14.5, statName: "might", affects: "<element>" }, { value: -10, statName: "da", affects: "<element>", unboosted: true }]
        },
    },

    "healing": {
        "small": {
            10: [{ value: 5, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 7.5, statName: "heal cap", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 7.5, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 10, statName: "heal cap", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 10, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 15, statName: "heal cap", affects: "<element>" }],
            20: [{ value: 17.5, statName: "heal cap", affects: "<element>" }]
        }
    },

    "heed": {
        "big": {
            10: [{ value: 2.5, statName: "da", affects: "<element>" }, { value: 3, statName: "counter rate", affects: "<element>", unboosted: true }, { value: 20, statName: "counter dmg", affects: "<element>" }],
            15: [{ value: 3.5, statName: "da", affects: "<element>" }, { value: 3, statName: "counter rate", affects: "<element>", unboosted: true }, { value: 30, statName: "counter dmg", affects: "<element>" }]
        }
    },

    "heroism": {
        "medium": {
            10: [{ value: 3.5, statName: "da", affects: "<element>" }, { value: 12, statName: "hp", affects: "<element>" }],
            15: [{ value: 5, statName: "da", affects: "<element>" }, { value: 14, statName: "hp", affects: "<element>" }]
        },
    },

    "impalement": {
        "big": {
            10: [{ value: 1.75, statName: "def ignore", affects: "<element>" }, { value: 10, statName: "might", affects: "<element>" }],
            15: [{ value: 2, statName: "def ignore", affects: "<element>" }, { value: 12, statName: "might", affects: "<element>" }]
        },
    },

    "initiation": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 100000, 600000), statName: "ca dmg supp", affects: "<element>" }]
    },

    "insignia": {
        // Insignia also deals 5% of max HP as damage every turn, which auras do not boost.
        "big": {
            10: [{ value: 15, statName: "might", affects: "<element>" }, { value: 5, statName: "turn dmg", affects: "<element>", unboosted: true }],
            15: [{ value: 18, statName: "might", affects: "<element>" }, { value: 5, statName: "turn dmg", affects: "<element>", unboosted: true }]
        },
    },

    "majesty": {
        "small": {
            10: [{ value: 10, statName: "hp", affects: "<element>" }, { value: 10, statName: "might", affects: "<element>" }],
            15: [{ value: 12, statName: "hp", affects: "<element>" }, { value: 12, statName: "might", affects: "<element>" }],
            20: [{ value: 12.5, statName: "hp", affects: "<element>" }, { value: 12.5, statName: "might", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 12, statName: "hp", affects: "<element>" }, { value: 12, statName: "might", affects: "<element>" }],
            15: [{ value: 14.5, statName: "hp", affects: "<element>" }, { value: 14.5, statName: "might", affects: "<element>" }],
            20: [{ value: 15.5, statName: "hp", affects: "<element>" }, { value: 15.5, statName: "might", affects: "<element>" }],
            25: [{ value: 16.5, statName: "hp", affects: "<element>" }, { value: 16.5, statName: "might", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 15, statName: "hp", affects: "<element>" }, { value: 15, statName: "might", affects: "<element>" }],
            15: [{ value: 18, statName: "hp", affects: "<element>" }, { value: 18, statName: "might", affects: "<element>" }],
            20: [{ value: 20, statName: "hp", affects: "<element>" }, { value: 20, statName: "might", affects: "<element>" }],
            25: [{ value: 22, statName: "hp", affects: "<element>" }, { value: 22, statName: "might", affects: "<element>" }]
        },
        "big ii": {
            20: [{ value: 22, statName: "hp", affects: "<element>" }, { value: 22, statName: "might", affects: "<element>" }],
        },
        "big ii odious": {
            10: [{ value: 20.4, statName: "odious might", affects: "<element>" }, { value: 20.4, statName: "hp", affects: "<element>" }],
            15: [{ value: 24, statName: "odious might", affects: "<element>" }, { value: 24, statName: "hp", affects: "<element>" }]
        },
    },

    "maneuver": {
        "unboosted": [{ value: 50000, statName: "na dmg supp", affects: "<element>" }]
    },

    "marvel": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 50000, 150000), statName: "skill dmg supp", affects: "<element>" }]
    },

    "might": {
        "small": {
            10: [{ value: 10, statName: "might", affects: "<element>" }],
            15: [{ value: 12, statName: "might", affects: "<element>" }],
            20: [{ value: 13, statName: "might", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 12, statName: "might", affects: "<element>" }],
            15: [{ value: 14.5, statName: "might", affects: "<element>" }],
            20: [{ value: 16, statName: "might", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 15, statName: "might", affects: "<element>" }],
            15: [{ value: 18, statName: "might", affects: "<element>" }],
            20: [{ value: 20, statName: "might", affects: "<element>" }]
        },
        "big ii": {
            10: [{ value: 16, statName: "might", affects: "<element>" }],
            15: [{ value: 20, statName: "might", affects: "<element>" }],
            20: [{ value: 22, statName: "might", affects: "<element>" }]
        },
        "massive": {
            10: [{ value: 17, statName: "might", affects: "<element>" }],
            15: [{ value: 22, statName: "might", affects: "<element>" }],
            20: [{ value: 25.5, statName: "might", affects: "<element>" }]
        },
    },
    "mystery": {
        "small": {
            10: [{ value: 5, statName: "ca dmg", affects: "<element>" }],
            15: [{ value: 7.5, statName: "ca dmg", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 7, statName: "ca dmg", affects: "<element>" }],
            15: [{ value: 9.5, statName: "ca dmg", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 10, statName: "ca dmg", affects: "<element>" }],
            15: [{ value: 12.5, statName: "ca dmg", affects: "<element>" }]
        },
        "massive": {
            10: [{ value: 20, statName: "ca dmg", affects: "<element>" }],
            15: [{ value: 25, statName: "ca dmg", affects: "<element>" }]
        },
    },

    "onslaught": {
        "big": {
            10: [{ value: 1.75, statName: "bonus dmg (ca)", affects: "<element>" }],
            15: [{ value: 2, statName: "bonus dmg (ca)", affects: "<element>" }]
        },
    },

    // Supplemental DMG on critical hits only (requiresCrit), sharing the general supplemental DMG cap.
    "craft": {
        "unboosted": [{ value: 20000, statName: "dmg supp", affects: "<element>", requiresCrit: true }]
    },
    "impulse": {
        "unboosted": [
            { value: 50000, statName: "dmg supp", affects: "<element>", requiresCrit: true },
            { value: 10, statName: "dmg cap (sp)", affects: "<element>", requiresCrit: true }
        ]
    },

    "pact": {
        "big odious": {
            10: [{ value: 6500, statName: "dmg supp", affects: "<element>" }],
            15: [{ value: 7000, statName: "dmg supp", affects: "<element>" }]
        },
        "unboosted": [{ value: 50000, statName: "dmg supp", affects: "<element>" }]
    },

    "persistence": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 30000, 10000), statName: "dmg supp", affects: "<element>" }]
    },

    "porthos": {
        "unboosted": [
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 50 : 25, statName: "cb dmg amp", affects: "<element>" },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 50 : 25, statName: "fc dmg amp", affects: "<element>" },
            { value: (i) => HasElementalAuraBoost(i, i.element) ? 10 : 5, statName: "ca dmg amp (sp)", affects: "<element>" }
        ]
    },

    "precocity": {
        "medium odious": {
            10: [{ value: 6, statName: "crit", affects: "<element>" }, { value: 9, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 7.8, statName: "crit", affects: "<element>" }, { value: 12, statName: "heal cap", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 5, statName: "crit", affects: "<element>" }, { value: 7.5, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 6.5, statName: "crit", affects: "<element>" }, { value: 10, statName: "heal cap", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 8, statName: "crit", affects: "<element>" }, { value: 10, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 10, statName: "crit", affects: "<element>" }, { value: 15, statName: "heal cap", affects: "<element>" }]
        },
    },

    "primacy": {
        "medium": {
            10: [{ value: 12, statName: "might", affects: "<element>" }, { value: 3.5, statName: "da", affects: "<element>" }],
            15: [{ value: 14.5, statName: "might", affects: "<element>" }, { value: 5, statName: "da", affects: "<element>" }],
            20: [{ value: 16, statName: "might", affects: "<element>" }, { value: 6, statName: "da", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 15, statName: "might", affects: "<element>" }, { value: 5, statName: "da", affects: "<element>" }],
            15: [{ value: 18, statName: "might", affects: "<element>" }, { value: 7, statName: "da", affects: "<element>" }]
        },
        "big ii": {
            10: [{ value: 16, statName: "might", affects: "<element>" }, { value: 7, statName: "da", affects: "<element>" }],
            15: [{ value: 20, statName: "might", affects: "<element>" }, { value: 9, statName: "da", affects: "<element>" }]
        },
    },

    "progression": {
        "medium": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 0.7, 10), statName: "ele atk (prog)", affects: "<element>" }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 0.8, 10), statName: "ele atk (prog)", affects: "<element>" }],
            20: [{ value: (i) => ProgressionFormula(i.turn, 1, 10), statName: "ele atk (prog)", affects: "<element>" }]
        },
        "big": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 1, 15), statName: "ele atk (prog)", affects: "<element>" }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 1.2, 15), statName: "ele atk (prog)", affects: "<element>" }],
            20: [{ value: (i) => ProgressionFormula(i.turn, 1.5, 15), statName: "ele atk (prog)", affects: "<element>" }],
            25: [{ value: (i) => ProgressionFormula(i.turn, 1.8, 15), statName: "ele atk (prog)", affects: "<element>" }]
        },
        "big odious": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 1.2, 15), statName: "ele atk (prog)", affects: "<element>" }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 1.44, 15), statName: "ele atk (prog)", affects: "<element>" }]
        },
    },

    "puncturing": {
        "small odious": {
            10: [{ value: 0.8, statName: "def ignore", affects: "<element>" }],
            15: [{ value: 1, statName: "def ignore", affects: "<element>" }]
        },
    },

    "quenching": {
        "unboosted": [{ value: (i) => HPScalingFormula(i.hp, 600000, 100000), statName: "ca dmg supp", affects: "<element>" }]
    },

    "quintessence": {
        "unboosted": {
            10: [{ value: 5.5, statName: "dmg cap", affects: "<element>" }],
            15: [{ value: 7, statName: "dmg cap", affects: "<element>" }]
        }
    },

    "refuge": {
        "small": {
            10: [{ value: 3, statName: "debuff res", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 5, statName: "debuff res", affects: "<element>" }]
        }
    },

    "resonator": {
        "unboosted": [
            { value: ({ weapons }) => hasTripleWeapon(weapons) ? 40 : 0, statName: "ex might", affects: "<element>" },
            { value: ({ weapons }) => hasTripleWeapon(weapons) ? 25 : 0, statName: "def", affects: "<element>" },
            { value: ({ weapons }) => hasTripleWeapon(weapons) ? 7 : 0, statName: "dmg cap (sp)", affects: "<element>" }
        ]
    },

    "restraint": {
        "small": {
            10: [{ value: 2.2, statName: "da", affects: "<element>" }, { value: 2, statName: "crit", affects: "<element>" }],
            15: [{ value: 3.5, statName: "da", affects: "<element>" }, { value: 3, statName: "crit", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 3.5, statName: "da", affects: "<element>" }, { value: 5, statName: "crit", affects: "<element>" }],
            15: [{ value: 5, statName: "da", affects: "<element>" }, { value: 6.5, statName: "crit", affects: "<element>" }],
            20: [{ value: 6, statName: "da", affects: "<element>" }, { value: 7.5, statName: "crit", affects: "<element>" }]
        },
    },

    "reticle": {
        "unboosted": [{ value: 20, statName: "crit", affects: "<element>" }]
    },

    "rigor": {
        "big": {
            10: [{ value: 1.75, statName: "rigor", affects: "<element>" }],
            15: [{ value: 2, statName: "rigor", affects: "<element>" }]
        }
    },

    "sapience": {
        "small odious": {
            10: [{ value: 1.62, statName: "ta", affects: "<element>" }, { value: 6, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 2.4, statName: "ta", affects: "<element>" }, { value: 9, statName: "heal cap", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 2.15, statName: "ta", affects: "<element>" }, { value: 7.5, statName: "heal cap", affects: "<element>" }],
            15: [{ value: 2.9, statName: "ta", affects: "<element>" }, { value: 10, statName: "heal cap", affects: "<element>" }]
        },
    },

    "sentence": {
        "medium odious": {
            10: [{ value: 8.4, statName: "ca dmg", affects: "<element>" }, { value: 4.2, statName: "ca dmg cap", affects: "<element>" }],
            15: [{ value: 11.4, statName: "ca dmg", affects: "<element>" }, { value: 6, statName: "ca dmg cap", affects: "<element>" }]
        },
        "small": {
            10: [{ value: 5, statName: "ca dmg", affects: "<element>" }, { value: 2, statName: "ca dmg cap", affects: "<element>" }],
            15: [{ value: 7.5, statName: "ca dmg", affects: "<element>" }, { value: 3, statName: "ca dmg cap", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 7, statName: "ca dmg", affects: "<element>" }, { value: 3.5, statName: "ca dmg cap", affects: "<element>" }],
            15: [{ value: 9.5, statName: "ca dmg", affects: "<element>" }, { value: 5, statName: "ca dmg cap", affects: "<element>" }]
        },
        "medium omega": {
            10: [{ value: 7, statName: "ca dmg", affects: "<element>" }, { value: 7, statName: "ca dmg cap", affects: "<element>" }],
            15: [{ value: 9.5, statName: "ca dmg", affects: "<element>" }, { value: 9.5, statName: "ca dmg cap", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 10, statName: "ca dmg", affects: "<element>" }, { value: 4.8, statName: "ca dmg cap", affects: "<element>" }],
            15: [{ value: 12.5, statName: "ca dmg", affects: "<element>" }, { value: 6.8, statName: "ca dmg cap", affects: "<element>" }]
        },
    },

    "spearhead": {
        "small": {
            10: [{ value: 1.35, statName: "ta", affects: "<element>" }, { value: 2, statName: "crit", affects: "<element>" }],
            15: [{ value: 2, statName: "ta", affects: "<element>" }, { value: 3, statName: "crit", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 2.15, statName: "ta", affects: "<element>" }, { value: 5, statName: "crit", affects: "<element>" }],
            15: [{ value: 2.9, statName: "ta", affects: "<element>" }, { value: 6.5, statName: "crit", affects: "<element>" }]
        },
    },
    "resolve": {
        "medium": {
            10: [{ value: 5, statName: "crit", affects: "<element>" }, { value: 3, statName: "counter rate", affects: "<element>", unboosted: true }, { value: 16, statName: "counter dmg", affects: "<element>" }],
            15: [{ value: 6.5, statName: "crit", affects: "<element>" }, { value: 3, statName: "counter rate", affects: "<element>", unboosted: true }, { value: 23.5, statName: "counter dmg", affects: "<element>" }]
        }
    },
    // Boost to DA and TA per turn, reaching its maximum after 10 turns
    "abandon": {
        "small": {
            10: [{ value: (i) => ProgressionFormula(i.turn, 0.175, 1.75), statName: "da", affects: "<element>" }, { value: (i) => ProgressionFormula(i.turn, 0.175, 1.75), statName: "ta", affects: "<element>" }],
            15: [{ value: (i) => ProgressionFormula(i.turn, 0.25, 2.5), statName: "da", affects: "<element>" }, { value: (i) => ProgressionFormula(i.turn, 0.25, 2.5), statName: "ta", affects: "<element>" }]
        }
    },
    // EX skills of Xeno and Exo weapons, e.g. "Dreadflame's Supremacy", "True Dreadflame's Supremacy", "Dreadflame's Supremacy: Decimation"
    "supremacy": {
        "unboosted": {
            10: [{ value: 18, statName: "ex might", affects: "<element>" }],
            15: [{ value: 23, statName: "ex might", affects: "<element>" }],
            20: [{ value: 25.5, statName: "ex might", affects: "<element>" }]
        }
    },
    "true supremacy": {
        "unboosted": {
            10: [{ value: 18, statName: "ex might", affects: "<element>" }, { value: 12, statName: "hp", affects: "<element>" }],
            15: [{ value: 23, statName: "ex might", affects: "<element>" }, { value: 14.5, statName: "hp", affects: "<element>" }],
            20: [{ value: 25.5, statName: "ex might", affects: "<element>" }, { value: 16, statName: "hp", affects: "<element>" }]
        }
    },
    "supremacy: decimation": {
        "unboosted": {
            10: [{ value: 18, statName: "ex might", affects: "<element>" }, { value: 5, statName: "dmg cap", affects: "<element>" }],
            15: [{ value: 23, statName: "ex might", affects: "<element>" }, { value: 5, statName: "dmg cap", affects: "<element>" }],
            20: [{ value: 25.5, statName: "ex might", affects: "<element>" }, { value: 5, statName: "dmg cap", affects: "<element>" }]
        }
    },
    // EX skill of Astral weapons, e.g. "Heliacal Sovereign"
    "sovereign": {
        "unboosted": {
            10: [{ value: 25, statName: "ex might", affects: "<element>" }],
            15: [{ value: 33, statName: "ex might", affects: "<element>" }],
            20: [{ value: 37, statName: "ex might", affects: "<element>" }]
        }
    },
    // Boosts chain bursts of any element
    "Chain Force": {
        10: [{ value: 40, statName: "cb dmg", affects: "all" }, { value: 20, statName: "cb dmg cap", affects: "all" }],
        15: [{ value: 50, statName: "cb dmg", affects: "all" }, { value: 30, statName: "cb dmg cap", affects: "all" }],
        20: [{ value: 60, statName: "cb dmg", affects: "all" }, { value: 40, statName: "cb dmg cap", affects: "all" }]
    },

    "spectacle": {
        "unboosted": [{ value: 100000, statName: "skill dmg supp", affects: "<element>" }]
    },

    "stamina": {
        "small": {
            10: [{ value: (i) => StaminaFormula(i.hp, "small", 10, 85), statName: "stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "small", 15, 85), statName: "stamina", affects: "<element>"}],
            20: [{ value: (i) => StaminaFormula(i.hp, "small", 20, 85), statName: "stamina", affects: "<element>"}],
            25: [{ value: (i) => StaminaFormula(i.hp, "small", 25, 85), statName: "stamina", affects: "<element>"}],
        },
        "medium": {
            10: [{ value: (i) => StaminaFormula(i.hp, "medium", 10, 65), statName: "stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "medium", 15, 65), statName: "stamina", affects: "<element>"}],
            20: [{ value: (i) => StaminaFormula(i.hp, "medium", 20, 65), statName: "stamina", affects: "<element>"}],
            25: [{ value: (i) => StaminaFormula(i.hp, "medium", 25, 65), statName: "stamina", affects: "<element>"}],
        },
        "big": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big", 10, 56.4), statName: "stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big", 15, 56.4), statName: "stamina", affects: "<element>"}],
            20: [{ value: (i) => StaminaFormula(i.hp, "big", 20, 56.4), statName: "stamina", affects: "<element>"}],
            25: [{ value: (i) => StaminaFormula(i.hp, "big", 25, 56.4), statName: "stamina", affects: "<element>"}],
        },
        "big ii": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big ii", 10, 53.7), statName: "stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big ii", 15, 53.7), statName: "stamina", affects: "<element>"}],
            20: [{ value: (i) => StaminaFormula(i.hp, "big ii", 20, 53.7), statName: "stamina", affects: "<element>"}],
            25: [{ value: (i) => StaminaFormula(i.hp, "big ii", 25, 53.7), statName: "stamina", affects: "<element>"}],
        },
        "medium omega": {
            10: [{ value: (i) => StaminaFormula(i.hp, "medium", 10, 60.4), statName: "omega stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "medium", 15, 60.4), statName: "omega stamina", affects: "<element>"}],
            20: [{ value: (i) => StaminaFormula(i.hp, "medium", 20, 60.4), statName: "omega stamina", affects: "<element>"}],
            25: [{ value: (i) => StaminaFormula(i.hp, "medium", 25, 60.4), statName: "omega stamina", affects: "<element>"}],
        },
        "big omega": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big", 10, 56.4), statName: "omega stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big", 15, 56.4), statName: "omega stamina", affects: "<element>"}],
            20: [{ value: (i) => StaminaFormula(i.hp, "big", 20, 56.4), statName: "omega stamina", affects: "<element>"}],
            25: [{ value: (i) => StaminaFormula(i.hp, "big", 25, 56.4), statName: "omega stamina", affects: "<element>"}],
        },
        "small odious": {
            10: [{ value: (i) => StaminaFormula(i.hp, "small", 10, 79.1), statName: "odious stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "small", 15, 79.1), statName: "odious stamina", affects: "<element>"}],
        },
        "big odious": {
            10: [{ value: (i) => StaminaFormula(i.hp, "big", 10, 53.0), statName: "odious stamina", affects: "<element>"}],
            15: [{ value: (i) => StaminaFormula(i.hp, "big", 15, 53.0), statName: "odious stamina", affects: "<element>"}],
        },
    },

    "stratagem": {
        "medium": {
            15: [{ value: 1.4, statName: "crit amp", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 1.4, statName: "crit amp", affects: "<element>" }],
            15: [{ value: 1.8, statName: "crit amp", affects: "<element>" }]
        },
    },

    "strike": {
        "elementSuffix": {
            10: [{ value: 5, statName: "na dmg cap", affects: "<element>" }],
            15: [{ value: 7.5, statName: "na dmg cap", affects: "<element>" }]
        }
    },

    "striking art": {
        "elementSuffix": [
            { value: 10, statName: "skill dmg cap", affects: "<element>" },
            { value: 5, statName: "na dmg cap", affects: "<element>" }
        ]
    },

    "surge": {
        "unboosted": [
            { value: (i) => HPScalingFormula(i.hp, 5, 35), statName: "da", affects: "<element>" },
            { value: (i) => HPScalingFormula(i.hp, 5, 35), statName: "ta", affects: "<element>" }
        ]
    },

    "sweep": {
        "big": {
            10: [{ value: 15, statName: "might", affects: "<element>", requires: ["weapon:staff"] }],
            15: [{ value: 18, statName: "might", affects: "<element>", requires: ["weapon:staff"] }]
        },
    },

    "tempering": {
        "medium odious": {
            10: [{ value: 3.84, statName: "skill dmg cap", affects: "<element>" }, { value: 18000, statName: "skill dmg supp", affects: "<element>" }],
            15: [{ value: 5.4, statName: "skill dmg cap", affects: "<element>" }, { value: 21600, statName: "skill dmg supp", affects: "<element>" }]
        },
        "small": {
            10: [{ value: 2.5, statName: "skill dmg cap", affects: "<element>" }, { value: 10000, statName: "skill dmg supp", affects: "<element>" }],
            15: [{ value: 3.5, statName: "skill dmg cap", affects: "<element>" }, { value: 12500, statName: "skill dmg supp", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 3.2, statName: "skill dmg cap", affects: "<element>" }, { value: 15000, statName: "skill dmg supp", affects: "<element>" }],
            15: [{ value: 4.5, statName: "skill dmg cap", affects: "<element>" }, { value: 18000, statName: "skill dmg supp", affects: "<element>" }]
        },
        "big": {
            10: [{ value: 4, statName: "skill dmg cap", affects: "<element>" }, { value: 20000, statName: "skill dmg supp", affects: "<element>" }],
            15: [{ value: 5.5, statName: "skill dmg cap", affects: "<element>" }, { value: 25000, statName: "skill dmg supp", affects: "<element>" }]
        },
    },

    "trium": {
        "small odious": {
            10: [{ value: 3, statName: "ta", affects: "<element>" }, { value: 3, statName: "da", affects: "<element>" }],
            15: [{ value: 4.2, statName: "ta", affects: "<element>" }, { value: 4.2, statName: "da", affects: "<element>" }]
        },
        "medium odious": {
            10: [{ value: 4.2, statName: "ta", affects: "<element>" }, { value: 4.2, statName: "da", affects: "<element>" }],
            15: [{ value: 6, statName: "ta", affects: "<element>" }, { value: 6, statName: "da", affects: "<element>" }]
        },
        "small": {
            10: [{ value: 2.5, statName: "ta", affects: "<element>" }, { value: 2.5, statName: "da", affects: "<element>" }],
            15: [{ value: 3.5, statName: "ta", affects: "<element>" }, { value: 3.5, statName: "da", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 3.5, statName: "ta", affects: "<element>" }, { value: 3.5, statName: "da", affects: "<element>" }],
            15: [{ value: 5, statName: "ta", affects: "<element>" }, { value: 5, statName: "da", affects: "<element>" }],
            20: [{ value: 6, statName: "ta", affects: "<element>" }, { value: 6, statName: "da", affects: "<element>" }],
            25: [{ value: 7, statName: "ta", affects: "<element>" }, { value: 7, statName: "da", affects: "<element>" }],
        },
        "big": {
            10: [{ value: 5, statName: "ta", affects: "<element>" }, { value: 5, statName: "da", affects: "<element>" }],
            15: [{ value: 7, statName: "ta", affects: "<element>" }, { value: 7, statName: "da", affects: "<element>" }],
        },
        "big ii": {
            10: [{ value: 7, statName: "ta", affects: "<element>" }, { value: 7, statName: "da", affects: "<element>" }],
            15: [{ value: 9, statName: "ta", affects: "<element>" }, { value: 9, statName: "da", affects: "<element>" }],
        },
        "massive": {
            10: [{ value: 10, statName: "ta", affects: "<element>" }, { value: 10, statName: "da", affects: "<element>" }],
            15: [{ value: 14, statName: "ta", affects: "<element>" }, { value: 14, statName: "da", affects: "<element>" }],
        },
    },

    "tyranny": {
        "big odious": {
            10: [{ value: 18, statName: "odious might", affects: "<element>" }, { value: 10, statName: "hp cut", affects: "<element>", unboosted: true }],
            15: [{ value: 21.6, statName: "odious might", affects: "<element>" }, { value: 10, statName: "hp cut", affects: "<element>", unboosted: true }]
        },
        "big": {
            10: [{ value: 15, statName: "might", affects: "<element>" }, { value: 10, statName: "hp cut", affects: "<element>", unboosted: true }],
            15: [{ value: 18, statName: "might", affects: "<element>" }, { value: 10, statName: "hp cut", affects: "<element>", unboosted: true }],
        },
        "massive": {
            10: [{ value: 18, statName: "might", affects: "<element>" }, { value: 10, statName: "hp cut", affects: "<element>", unboosted: true }],
            15: [{ value: 23, statName: "might", affects: "<element>" }, { value: 10, statName: "hp cut", affects: "<element>", unboosted: true }],
            20: [{ value: 25.5, statName: "might", affects: "<element>" }, { value: 10, statName: "hp cut", affects: "<element>", unboosted: true }],
        },
    },

    // Unboostable; first skills apply to the Ultima weapon's own weapon type, keyed by selection tag
    "ultima": {
        "1:atk": ultimaFirstSkill([25, 30, 35], [10, 15, 20]),
        "1:ma": ultimaFirstSkill([15, 20, 25], [10, 15, 20], { da: [20, 22.5, 25], ta: [20, 22.5, 25] }),
        "1:hp": ultimaFirstSkill([15, 20, 25], [20, 25, 30]),
        "1:stamina": ultimaFirstSkill([15, 20, 25], [15, 20, 25], {}, (sl) => ({ value: (i) => StaminaFormula(i.hp, "big ii", sl, 53.7), statName: "stamina" })),
        "1:enmity": ultimaFirstSkill([15, 20, 25], [10, 15, 20], {}, (sl) => ({ value: (i) => EnmityFormula(i.hp, { 10: 10, 15: 12.5, 20: 13.5 }[sl]), statName: "enmity" })),
        "1:crit": ultimaFirstSkill([15, 20, 25], [10, 15, 20], { crit: [15, 17.5, 20] }),
        "2:auto": [{ value: 10, statName: "na dmg cap", affects: "all", mutualHighest: "na dmg cap" }],
        "2:skill": [{ value: 50, statName: "skill dmg cap", affects: "all", mutualHighest: "skill dmg cap" }],
        "2:ca": [{ value: 50, statName: "ca dmg cap", affects: "all", mutualHighest: "ca dmg cap" }],
        "2:cb": [{ value: 50, statName: "cb dmg cap", affects: "all", mutualHighest: "cb dmg cap" }],
        "3:cap": [{ value: 10, statName: "dmg cap", affects: "all" }],
        "3:healing": [{ value: 50, statName: "heal cap", affects: "all" }],
        "3:seraphic": [{ value: 25, statName: "elem dmg amp", affects: "all", mutualHighest: "elem amp" }],
        "3:cbgain": [{ value: 10, statName: "charge bar gain", affects: "all" }],
    },

    // Selected Dark Opus second skills (Revelations), keyed by "2:<selection>[:<upgrade>]"; they affect every ally.
    // They upgrade at level 210 (Ruber/Albus/Ater/Pallidus) and 240 (II), adding stats to the base cap.
    "dark opus": {
        ...opusRevelation("auto", "na dmg cap", 10, [["da", 2.5, 5], ["ta", 2.5, 5]]),
        // TODO: skill hit rate has no grid stat yet
        ...opusRevelation("skill", "skill dmg cap", 50, [/* ["skill hit rate", 5, 10] */]),
        ...opusRevelation("ca", "ca dmg cap", 50, [["ca dmg cap (sp)", 2.5, 5]]),
        ...opusRevelation("cb", "cb dmg cap", 50, [["fc dmg cap", 10, 20]]),
        // Unboostable third skills (Pendulum keys) affect every ally; stats marked requiresAura apply only while the
        // weapon element's Omega, Taboo or Optimus boost is at least 280%. Boostable ones are listed in opusBoostableSkills.
        "3:apple": [{ value: 100, statName: "ca dmg", affects: "all" }, { value: 30, statName: "ca dmg cap", affects: "all" }],
        "3:conduct": [{ value: 5, statName: "turn dmg", affects: "all" }],
        "3:echo": [{ value: 20, statName: "bonus dmg", affects: "all", mutualHighest: "passive a echo" }, { value: -100, statName: "charge bar gain", affects: "all" }],
        "3:ruination": opusDivineSkill([["da", 25], ["ta", 25], ["na dmg amp (sp)", 10]]),
        "3:honing": opusDivineSkill([["skill dmg cap (sp)", 30], ["skill dmg amp (sp)", 10]]),
        "3:fathoms": opusDivineSkill([["cb dmg amp", 100], ["fc dmg amp", 100], ["ca dmg amp (sp)", 10]]),
    },

    "verity": {
        "small": {
            10: [{ value: 2.0, statName: "crit", affects: "<element>" }],
            15: [{ value: 3.0, statName: "crit", affects: "<element>" }],
            20: [{ value: 4.0, statName: "crit", affects: "<element>" }]
        },
        "medium": {
            10: [{ value: 5.0, statName: "crit", affects: "<element>" }],
            15: [{ value: 6.5, statName: "crit", affects: "<element>" }],
            20: [{ value: 7.5, statName: "crit", affects: "<element>" }],
        },
        "big": {
            10: [{ value: 8.0, statName: "crit", affects: "<element>" }],
            15: [{ value: 10.0, statName: "crit", affects: "<element>" }],
            20: [{ value: 11.0, statName: "crit", affects: "<element>" }],
        },
        "big ii": {
            10: [{ value: 10.0, statName: "crit", affects: "<element>" }],
            15: [{ value: 12.0, statName: "crit", affects: "<element>" }],
        },
        "massive": {
            10: [{ value: 16.0, statName: "crit", affects: "<element>" }],
            15: [{ value: 20.0, statName: "crit", affects: "<element>" }],
        },
    },
    "verve": {
        "medium": {
            10: [{ value: 15, statName: "hp", affects: "<element>" }, { value: (i) => StaminaFormula(i.hp, "medium", 10, 65), statName: "stamina", affects: "<element>" }],
            15: [{ value: 17, statName: "hp", affects: "<element>" }, { value: (i) => StaminaFormula(i.hp, "medium", 15, 65), statName: "stamina", affects: "<element>" }]
        },
    },

    // Odious count skills, named "<element prefix> <skill>" (e.g. "Doomfire's Vitiation"): per weapon with a matching
    // Taboo skill, for allies of that element. Vitiation and Execration are unboostable; Guile is boosted by the Taboo aura.
    "vitiation": [
        { value: tabooValue(4), statName: "ex might", affects: "<element>" },
        { value: tabooValue(2), statName: "dmg cap (sp)", affects: "<element>" }
    ],
    "execration": [
        { value: tabooValue(3), statName: "ca dmg amp", affects: "<element>" },
        { value: tabooValue(1.5), statName: "ca dmg cap (sp)", affects: "<element>" }
    ],
    "guile": [{ value: tabooValue(3), statName: "skill dmg amp", affects: "<element>" }],

    // Fortified <weapon group> (Militis weapons), any name: 4 DEF to every ally per equipped weapon of the source weapon's
    // type (the group name is not used, e.g. "Fortified Blade" is on a katana), of any element, up to 20 per copy.
    "fortified": [{ value: weaponTypeValue(4), statName: "def", affects: "all", maxValue: 20 }],

    // Standardized event weapon first skills, keyed by size word (see eventWeaponElements): Armed/Clawed are big/medium
    // EX Might and Resilient/Willed big/medium EX HP (wiki EX Might and EX Aegis tables; Big EX Aegis SL15 is unknown).
    "event weapon": {
        Armed: { 10: [{ value: 15, statName: "ex might", affects: "<element>" }], 15: [{ value: 18, statName: "ex might", affects: "<element>" }] },
        Clawed: { 10: [{ value: 12, statName: "ex might", affects: "<element>" }], 15: [{ value: 14.5, statName: "ex might", affects: "<element>" }] },
        Resilient: { 10: [{ value: 15, statName: "hp", affects: "<element>" }] },
        Willed: { 10: [{ value: 12, statName: "hp", affects: "<element>" }], 15: [{ value: 14.5, statName: "hp", affects: "<element>" }] },
    },

    // Omega Trituration (e.g. "Knightcode's Trituration") has no tier, so it parses as small; see triturationValue.
    "trituration": {
        "small omega": { 10: [{ value: triturationValue, statName: "might", affects: "<element>" }] }
    },

    "vivification": [
        { value: ({ weapons, omegaPrefix }) => 2 * countWeapons(weapons, hasSkillWithPrefix(omegaPrefix)), statName: "ex might", affects: "all" },
        { value: ({ weapons, omegaPrefix }) => countWeapons(weapons, hasSkillWithPrefix(omegaPrefix)), statName: "dmg cap", affects: "all" }
    ],

    "voltage": {
        "I": [{ value: voltageValue(4), statName: "ex might (sp)", affects: "all" }],
        "II": [{ value: voltageValue(8), statName: "ex might (sp)", affects: "all" }]
    },

    "wrath": {
        "unboosted": [
            { value: weaponTypeValue(2, 10), statName: "ex might (sp)", affects: "all" },
            { value: weaponTypeValue(1, 10), statName: "hp", affects: "all" },
            { value: weaponTypeValue(1, 10), statName: "da", affects: "all" },
            { value: weaponTypeValue(1, 10), statName: "ta", affects: "all" }
        ]
    },

    "zenith art": {
        "elementSuffix": [
            { value: 10, statName: "skill dmg cap", affects: "<element>" },
            { value: 10, statName: "ca dmg cap", affects: "<element>" }
        ]
    },

    "zenith strike": {
        "elementSuffix": [
            { value: 10, statName: "ca dmg cap", affects: "<element>" },
            { value: 5, statName: "na dmg cap", affects: "<element>" }
        ]
    },

    /// Uniques
    //draconic weapons and draconic weapons provenance
    "Wilnas's Firestorm": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: "ex might", affects: "element:fire" }],
    "Wamdus's Flood": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: "ex might", affects: "element:water" }],
    "Galleon's Landslide": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: "ex might", affects: "element:earth" }],
    "Ewiyar's Gale": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: "ex might", affects: "element:wind" }],
    "Lu Woh's Authority": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: "ex might", affects: "element:light" }],
    "Fediel's Eclipse": [{ value: (i) => ProgressionFormula(i.turn, 2, 25), statName: "ex might", affects: "element:dark" }],

    //exaltos
    "Odious Exalto Ardendi": [
        { value: 25, statName: "fire odious", aura: "Taboo Doomfire's" }
    ],
    "Odious Exalto Aquae": [
        { value: 25, statName: "water odious", aura: "Taboo Allowater's" }
    ],
    "Odious Exalto Caliginis": [
        { value: 25, statName: "dark odious", aura: "Taboo Netherfell's" }
    ],
    "Omega Exalto Ardendi": [
        { value: 20, statName: "fire omega", aura: "Ironflame's" }
    ],
    "Omega Exalto Aquae": [
        { value: 20, statName: "water omega", aura: "Oceansoul's" }
    ],
    "Omega Exalto Terrae": [
        { value: 20, statName: "earth omega", aura: "Lifetree's" }
    ],
    "Omega Exalto Aeros": [
        { value: 20, statName: "wind omega", aura: "Stormwyrm's" }
    ],
    "Omega Exalto Luminis": [
        { value: 20, statName: "light omega", aura: "Knightcode's" }
    ],
    "Omega Exalto Caliginis": [
        { value: 20, statName: "dark omega", aura: "Mistfall's" }
    ],

    "Optimus Exalto Ardendi": [
        { value: 30, statName: "fire optimus", aura: "Fire's" },
        { value: 30, statName: "fire optimus", aura: "Hellfire's" },
        { value: 30, statName: "fire optimus", aura: "Inferno's" },
    ],
    "Optimus Exalto Aquae": [
        { value: 30, statName: "water optimus", aura: "Water's" },
        { value: 30, statName: "water optimus", aura: "Tsunami's" },
        { value: 30, statName: "water optimus", aura: "Hoarfrost's" },
    ],
    "Optimus Exalto Terrae": [
        { value: 30, statName: "earth optimus", aura: "Earth's" },
        { value: 30, statName: "earth optimus", aura: "Mountain's" },
        { value: 30, statName: "earth optimus", aura: "Terra's" },
    ],
    "Optimus Exalto Aeros": [
        { value: 30, statName: "wind optimus", aura: "Wind's" },
        { value: 30, statName: "wind optimus", aura: "Whirlwind's" },
        { value: 30, statName: "wind optimus", aura: "Ventosus's" },
    ],
    "Optimus Exalto Luminis": [
        { value: 30, statName: "light optimus", aura: "Light's" },
        { value: 30, statName: "light optimus", aura: "Thunder's" },
        { value: 30, statName: "light optimus", aura: "Zion's" },
    ],
    "Optimus Exalto Caliginis": [
        { value: 30, statName: "dark optimus", aura: "Dark's" },
        { value: 30, statName: "dark optimus", aura: "Hatred's" },
        { value: 30, statName: "dark optimus", aura: "Oblivion's" },
    ],
    //nwf
    "Tidings of the New World": {
        10: [{ value: 18, statName: "ex might", affects: "all" }, { value: 12, statName: "hp", affects: "all" }],
        15: [{ value: 23, statName: "ex might", affects: "all" }, { value: 14.5, statName: "hp", affects: "all" }]
    },
    ...sephiraSkills(),
    // Beast Essence: second skills of the beast weapons ("Essence of the <direction>", and Qilin Bow's Culmination of
    // Nightfall), 5.5/7/10 DMG cap at SL10/15/20 for allies of the weapon's element.
    ...Object.fromEntries(["Essence of the East", "Essence of the West", "Essence of the North", "Essence of the South", "Culmination of Nightfall"]
        .map(name => [name, Object.fromEntries([[10, 5.5], [15, 7], [20, 10]].map(([sl, value]) => [sl, [{ value, statName: "dmg cap", affects: "<element>" }]]))])),
    ...newWorldFirstSkills(["Empress-Justice's Virtue", "Lovers-Death's Demise", "Fool-Hanged Man's Perseverance", "Magician-Tower's Calamity",
        "Hermit-Temperance's Accord", "Chariot-Star's Wish", "Strength-Devil's Seduction", "High Priestess-Moon's Bewitching",
        "Emperor-Judgement's Awakening", "Hierophant-Sun's Blessing"]),
    // Ancestral weapons (unboostable, SL10/SL15): first skills use the Ancestral (massive) size of their skill, second skills
    // are Covenants. All affect allies of the weapon's element. Lu Woh's Horn's White Covenant is not added.
    "Firestorm's Enmity": { 10: [{ value: (i) => EnmityFormula(i.hp, 15), statName: "enmity", affects: "<element>" }], 15: [{ value: (i) => EnmityFormula(i.hp, 18.75), statName: "enmity", affects: "<element>" }] },
    "Flood's Verity": { 10: [{ value: 16, statName: "crit", affects: "<element>" }], 15: [{ value: 20, statName: "crit", affects: "<element>" }] },
    "Landslide's Mystery": { 10: [{ value: 20, statName: "ca dmg", affects: "<element>" }], 15: [{ value: 25, statName: "ca dmg", affects: "<element>" }] },
    "Gale's Might": { 10: [{ value: 25, statName: "might", affects: "<element>" }], 15: [{ value: 33, statName: "might", affects: "<element>" }] },
    "Authority's Trium": {
        10: [{ value: 10, statName: "da", affects: "<element>" }, { value: 10, statName: "ta", affects: "<element>" }],
        15: [{ value: 14, statName: "da", affects: "<element>" }, { value: 14, statName: "ta", affects: "<element>" }]
    },
    "Eclipse's Stamina": {
        10: [{ value: (i) => StaminaFormula(i.hp, "ancestral", 10, 50.4), statName: "stamina", affects: "<element>" }],
        15: [{ value: (i) => StaminaFormula(i.hp, "ancestral", 15, 50.4), statName: "stamina", affects: "<element>" }]
    },
    "Vermillion Covenant": [{ value: (i) => HPScalingFormula(i.hp, 10000, 60000), statName: "dmg supp", affects: "<element>" }],
    "Gold Covenant": [{ value: 400000, statName: "ca dmg supp", affects: "<element>" }],
    "Emerald Covenant": [{ value: 100000, statName: "skill dmg supp", affects: "<element>" }],
    "Black Covenant": [{ value: (i) => HPScalingFormula(i.hp, 600000, 100000), statName: "ca dmg supp", affects: "<element>" }],
    // Critical-hit supplemental DMG (requiresCrit): Wamdus's Cnidocyte for water allies, Hollowsky Bow for bow and gun allies
    // Standardized event weapon second skills: only as the MC's mainhand.
    "Synchronized Artistry": [
        { value: 20, statName: "da", affects: "all", requiresWeaponSlot: "mh", requires: ["mc"] },
        { value: 10, statName: "ta", affects: "all", requiresWeaponSlot: "mh", requires: ["mc"] }
    ],
    "Technical Artistry": [{ value: 20, statName: "skill dmg", affects: "all", requiresWeaponSlot: "mh", requires: ["mc"] }],
    "Covert Artistry": [{ value: 20, statName: "ca dmg", affects: "all", requiresWeaponSlot: "mh", requires: ["mc"] }],
    // Memoria Azuria: big EX Might for every ally, and 10 C.A. DMG cap for allies of its element (light) as the mainhand.
    "Bonds of Blue": { 10: [{ value: 15, statName: "ex might", affects: "all" }], 15: [{ value: 18, statName: "ex might", affects: "all" }] },
    "Always and Forever": [{ value: 10, statName: "ca dmg cap", affects: "<element>", requiresWeaponSlot: "mh" }],
    "Azure Covenant": [{ value: 50000, statName: "dmg supp", affects: "element:water", requiresCrit: true }],
    "Deleterious Covenant": [{ value: 30000, statName: "dmg supp", affects: ["weapon:bow", "weapon:gun"], requiresCrit: true }],
    "Sephirath Haton": [
        { value: 8, statName: "na dmg amp", affects: "weapon:staff" }, { value: 8, statName: "na dmg amp", affects: "weapon:axe" }
    ],
    //celestials
    "Guiding Star's Splendor": [
        { value: 30, statName: "might", affects: "all" }, { value: 25, statName: "def", affects: "all" }, { value: 30, statName: "hp", affects: "all" }
    ],
    "Star-Sea Sovereign's Decree": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:sabre" }, { value: 5, statName: "da", affects: "weapon:sabre" }, { value: 5, statName: "ta", affects: "weapon:sabre" }, { value: 10, statName: "ca dmg", affects: "weapon:sabre" }, { value: 10, statName: "ca dmg cap", affects: "weapon:sabre" }, { value: 5, statName: "dmg cap", affects: "weapon:sabre" }
    ],
    "Dualblade Flash's Bond": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:dagger" }, { value: 5, statName: "da", affects: "weapon:dagger" }, { value: 5, statName: "ta", affects: "weapon:dagger" }, { value: 10, statName: "ca dmg", affects: "weapon:dagger" }, { value: 10, statName: "ca dmg cap", affects: "weapon:dagger" }, { value: 5, statName: "dmg cap", affects: "weapon:dagger" }
    ],
    "Dawnfinder's Calm": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:spear" }, { value: 5, statName: "da", affects: "weapon:spear" }, { value: 5, statName: "ta", affects: "weapon:spear" }, { value: 10, statName: "ca dmg", affects: "weapon:spear" }, { value: 10, statName: "ca dmg cap", affects: "weapon:spear" }, { value: 5, statName: "dmg cap", affects: "weapon:spear" }
    ],
    "Pillar-Smasher's Conviction": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:axe" }, { value: 5, statName: "da", affects: "weapon:axe" }, { value: 5, statName: "ta", affects: "weapon:axe" }, { value: 10, statName: "ca dmg", affects: "weapon:axe" }, { value: 10, statName: "ca dmg cap", affects: "weapon:axe" }, { value: 5, statName: "dmg cap", affects: "weapon:axe" }
    ],
    "Ultimate Wisdom's Shine": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:staff" }, { value: 5, statName: "da", affects: "weapon:staff" }, { value: 5, statName: "ta", affects: "weapon:staff" }, { value: 10, statName: "ca dmg", affects: "weapon:staff" }, { value: 10, statName: "ca dmg cap", affects: "weapon:staff" }, { value: 5, statName: "dmg cap", affects: "weapon:staff" }
    ],
    "Cloud of Howling Twilight": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:gun" }, { value: 5, statName: "da", affects: "weapon:gun" }, { value: 5, statName: "ta", affects: "weapon:gun" }, { value: 10, statName: "ca dmg", affects: "weapon:gun" }, { value: 10, statName: "ca dmg cap", affects: "weapon:gun" }, { value: 5, statName: "dmg cap", affects: "weapon:gun" }
    ],
    "Realm-Breaker's Animus": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:melee" }, { value: 5, statName: "da", affects: "weapon:melee" }, { value: 5, statName: "ta", affects: "weapon:melee" }, { value: 10, statName: "ca dmg", affects: "weapon:melee" }, { value: 10, statName: "ca dmg cap", affects: "weapon:melee" }, { value: 5, statName: "dmg cap", affects: "weapon:melee" }
    ],
    "Heaven-Eye's Light": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:bow" }, { value: 5, statName: "da", affects: "weapon:bow" }, { value: 5, statName: "ta", affects: "weapon:bow" }, { value: 10, statName: "ca dmg", affects: "weapon:bow" }, { value: 10, statName: "ca dmg cap", affects: "weapon:bow" }, { value: 5, statName: "dmg cap", affects: "weapon:bow" }
    ],
    "Mystic Musician's Melody": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:harp" }, { value: 5, statName: "da", affects: "weapon:harp" }, { value: 5, statName: "ta", affects: "weapon:harp" }, { value: 10, statName: "ca dmg", affects: "weapon:harp" }, { value: 10, statName: "ca dmg cap", affects: "weapon:harp" }, { value: 5, statName: "dmg cap", affects: "weapon:harp" }
    ],
    "Cyclic Rebirth's Reverie": [
        { value: 20, statName: "ex might", affects: "all" }, { value: 10, statName: "da", affects: "all" }, { value: 5, statName: "ta", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 5, statName: "ca dmg cap", affects: "all" }, { value: 5, statName: "dmg cap", affects: "all" },
        { value: 20, statName: "ex might", affects: "weapon:katana" }, { value: 5, statName: "da", affects: "weapon:katana" }, { value: 5, statName: "ta", affects: "weapon:katana" }, { value: 10, statName: "ca dmg", affects: "weapon:katana" }, { value: 10, statName: "ca dmg cap", affects: "weapon:katana" }, { value: 5, statName: "dmg cap", affects: "weapon:katana" }
    ],
    //destroyers; tier I only affects the MC, later tiers affect all allies of the weapon's element
    "Destruction's Godblade I": [
        { value: 25, statName: "ex might", affects: "<element>", requires: ["mc"] }, { value: 15, statName: "bonus des dmg", affects: "<element>", requires: ["mc"] }
    ],
    "Destruction's Godblade II": [
        { value: 25, statName: "ex might", affects: "<element>" }, { value: 15, statName: "bonus des dmg", affects: "<element>" }
    ],
    "Destruction's Godblade III": [
        { value: 35, statName: "ex might", affects: "<element>"}, { value: 20, statName: "bonus des dmg", affects: "<element>"}
    ],
    "Rebirth's Godshield I": [
        { value: 20, statName: "hp", affects: "<element>", requires: ["mc"] }, { value: 5, statName: "bonus des dmg (ca)", affects: "<element>", requires: ["mc"] }
    ],
    "Rebirth's Godshield II": [
        { value: 20, statName: "hp", affects: "<element>" }, { value: 5, statName: "bonus des dmg (ca)", affects: "<element>" }
    ],
    "Rebirth's Godshield III": [
        { value: 30, statName: "hp", affects: "<element>"}, { value: 10, statName: "bonus des dmg (ca)", affects: "<element>"}
    ],
    // Selected Destroyer third skills (Godstrike/Godflair/Godheart), named "Destroyer 3:<selection>:<element>[:II]".
    // Active only while the weapon element's Omega, Taboo or Optimus boost is at least 280%.
    // Entries are [statName, value, mutualHighest category].
    destroyer: {
        auto: [["na dmg cap", 10, "na dmg cap"], ["na dmg supp (sp)", 20000]],
        skill: [["skill dmg cap", 50, "skill dmg cap"], ["skill dmg supp (sp)", 30000]],
        ca: [["ca dmg cap", 50, "ca dmg cap"], ["ca dmg supp (sp)", 300000]],
        common: [["elem dmg amp", 30, "elem amp"], ["<advantage> reduction", 30]],
    },
    // Seraphic weapons' first skills: SR, SSR and upgraded SSR (e.g. Sword of Valorblaze) tiers.
    ...seraphicBlessings(["Michael's Blessing", "Gabriel's Blessing", "Uriel's Blessing", "Raphael's Blessing", "Teachers' Guidance", "Debauchery's Sway"]),
    //mainhand-only Hraesvelgr skills; Geisa Ari only affects the MC
    "Geisa Ari": [
        { value: 30, statName: "na dmg amp", affects: "all", requiresWeaponSlot: "mh", requires: ["mc"] }
    ],
    "Mikill Las": mikillLas(-100),
    "Mikill Las II": mikillLas(-50),
    "Mikill Las III": mikillLas(0),
}

// Celestial weapon-type skills have a "II" upgrade adding 10 ele atk for the matching weapon type
for (const name of ["Star-Sea Sovereign's Decree", "Dualblade Flash's Bond", "Dawnfinder's Calm", "Pillar-Smasher's Conviction", "Ultimate Wisdom's Shine", "Cloud of Howling Twilight", "Realm-Breaker's Animus", "Heaven-Eye's Light", "Mystic Musician's Melody", "Cyclic Rebirth's Reverie"]) {
    const base = weaponSkillData[name];
    const weaponType = base.find(stat => stat.affects !== "all").affects;
    weaponSkillData[`${name} II`] = [...base, { value: 10, statName: "ele atk", affects: weaponType }];
}

// Beast weapons' positional first skills, named "<Optimus prefix> <First|Second|Third|Fourth> <skill>": boostable, for the
// matching-element ally in that 1-based party position (affectsSlot), keyed by lowercase "<position> <skill>".
weaponSkillData.positional = {
    "first dash": {
        // First Dash also lowers ATK by 15%, a separate modifier from the grid stats:
        // { value: -15, statName: "atk", affects: "<element>", unboosted: true }
        10: [{ value: 5, statName: "ta", affects: "<element>" }],
        15: [{ value: 7, statName: "ta", affects: "<element>" }]
    },
    "second insignia": weaponSkillData.insignia.big,
    // Third Spur's SL10 value is unknown.
    "third spur": { 15: [{ value: 18, statName: "ca dmg", affects: "<element>" }] },
    "fourth pursuit": {
        10: [{ value: 10, statName: "bonus dmg", affects: "<element>", ...pursuitBonusDmg }, { value: -30, statName: "charge bar gain", affects: "<element>", unboosted: true }],
        15: [{ value: 12, statName: "bonus dmg", affects: "<element>", ...pursuitBonusDmg }, { value: -30, statName: "charge bar gain", affects: "<element>", unboosted: true }]
    },
};

const summonAuraData = {
    2040034000: {
        "main": {
            0: [{ value: 50, aura: "Ironflame's" }],
            3: [{ value: 100, aura: "Ironflame's" }],
            4: [{ value: 120, aura: "Ironflame's" }],
            5: [{ value: 140, aura: "Ironflame's" }],
            "t1": [{ value: 150, aura: "Ironflame's" }],
            "t2": [{ value: 150, aura: "Ironflame's" }],
            "t3": [{ value: 150, aura: "Ironflame's" }],
            "t4": [{ value: 160, aura: "Ironflame's" }],
            "t5": [{ value: 170, aura: "Ironflame's" }],
        },
        "sub": {

        }
    },

    2040028000: {
        "main": {
            0: [{ value: 50, aura: "Oceansoul's" }],
            3: [{ value: 10, aura: "Oceansoul's" }],
            4: [{ value: 1.20, aura: "Oceansoul's" }],
            5: [{ value: 1.40, aura: "Oceansoul's" }],
            "t1": [{ value: 1.50, aura: "Oceansoul's" }],
            "t2": [{ value: 1.50, aura: "Oceansoul's" }],
            "t3": [{ value: 1.50, aura: "Oceansoul's" }],
            "t4": [{ value: 1.60, aura: "Oceansoul's" }],
            "t5": [{ value: 1.70, aura: "Oceansoul's" }],
        },
        "sub": {

        }
    },
    2040027000: {
        "main": {
            0: [{ value: 50, aura: "Lifetree's" }],
            3: [{ value: 10, aura: "Lifetree's" }],
            4: [{ value: 120, aura: "Lifetree's" }],
            5: [{ value: 140, aura: "Lifetree's" }],
            "t1": [{ value: 150, aura: "Lifetree's" }],
            "t2": [{ value: 150, aura: "Lifetree's" }],
            "t3": [{ value: 150, aura: "Lifetree's" }],
            "t4": [{ value: 160, aura: "Lifetree's" }],
            "t5": [{ value: 170, aura: "Lifetree's" }],
        },
        "sub": {

        }
    },
    2040020000: {
        "main": {
            0: [{ value: 50, aura: "Stormwyrm's" }],
            3: [{ value: 10, aura: "Stormwyrm's" }],
            4: [{ value: 120, aura: "Stormwyrm's" }],
            5: [{ value: 140, aura: "Stormwyrm's" }],
            "t1": [{ value: 150, aura: "Stormwyrm's" }],
            "t2": [{ value: 150, aura: "Stormwyrm's" }],
            "t3": [{ value: 150, aura: "Stormwyrm's" }],
            "t4": [{ value: 160, aura: "Stormwyrm's" }],
            "t5": [{ value: 170, aura: "Stormwyrm's" }],
        },
        "sub": {

        }
    },
    2040047000: {
        "main": {
            0: [{ value: 50, aura: "Knightcode's" }],
            3: [{ value: 10, aura: "Knightcode's" }],
            4: [{ value: 120, aura: "Knightcode's" }],
            5: [{ value: 140, aura: "Knightcode's" }],
            "t1": [{ value: 150, aura: "Knightcode's" }],
            "t2": [{ value: 150, aura: "Knightcode's" }],
            "t3": [{ value: 150, aura: "Knightcode's" }],
            "t4": [{ value: 160, aura: "Knightcode's" }],
            "t5": [{ value: 170, aura: "Knightcode's" }],
        },
        "sub": {

        }
    },
    2040046000: {
        "main": {
            0: [{ value: 50, aura: "Mistfall's" }],
            3: [{ value: 10, aura: "Mistfall's" }],
            4: [{ value: 120, aura: "Mistfall's" }],
            5: [{ value: 140, aura: "Mistfall's" }],
            "t1": [{ value: 150, aura: "Mistfall's" }],
            "t2": [{ value: 150, aura: "Mistfall's" }],
            "t3": [{ value: 150, aura: "Mistfall's" }],
            "t4": [{ value: 160, aura: "Mistfall's" }],
            "t5": [{ value: 170, aura: "Mistfall's" }],
        },
        "sub": {

        }
    },

    2040094000: {
        "main": {
            0: [{ value: 80, aura: "Fire's" },{ value: 80, aura: "Hellfire's" },{ value: 80, aura: "Inferno's" }],
            3: [{ value: 120, aura: "Fire's" },{ value: 120, aura: "Hellfire's" },{ value: 120, aura: "Inferno's" }],
            4: [{ value: 140, aura: "Fire's" },{ value: 140, aura: "Hellfire's" },{ value: 140, aura: "Inferno's" }],
            5: [{ value: 150, aura: "Fire's" },{ value: 150, aura: "Hellfire's" },{ value: 150, aura: "Inferno's" }],
            "t1": [{ value: 150, aura: "Fire's" },{ value: 150, aura: "Hellfire's" },{ value: 150, aura: "Inferno's" }],
            "t2": [{ value: 150, aura: "Fire's" },{ value: 150, aura: "Hellfire's" },{ value: 150, aura: "Inferno's" }],
            "t3": [{ value: 160, aura: "Fire's" },{ value: 160, aura: "Hellfire's" },{ value: 160, aura: "Inferno's" }],
            "t4": [{ value: 160, aura: "Fire's" },{ value: 160, aura: "Hellfire's" },{ value: 160, aura: "Inferno's" }],
            "t5": [{ value: 170, aura: "Fire's" },{ value: 170, aura: "Hellfire's" },{ value: 170, aura: "Inferno's" }],
        }
    },
    2040100000: {
        "main": {
            0: [{ value: 80, aura: "Water's" }, { value: 80, aura: "Tsunami's" }, { value: 80, aura: "Hoarfrost's" }],
            3: [{ value: 120, aura: "Water's" }, { value: 120, aura: "Tsunami's" }, { value: 120, aura: "Hoarfrost's" }],
            4: [{ value: 140, aura: "Water's" }, { value: 140, aura: "Tsunami's" }, { value: 140, aura: "Hoarfrost's" }],
            5: [{ value: 150, aura: "Water's" }, { value: 150, aura: "Tsunami's" }, { value: 150, aura: "Hoarfrost's" }],
            "t1": [{ value: 150, aura: "Water's" }, { value: 150, aura: "Tsunami's" }, { value: 150, aura: "Hoarfrost's" }],
            "t2": [{ value: 150, aura: "Water's" }, { value: 150, aura: "Tsunami's" }, { value: 150, aura: "Hoarfrost's" }],
            "t3": [{ value: 160, aura: "Water's" }, { value: 160, aura: "Tsunami's" }, { value: 160, aura: "Hoarfrost's" }],
            "t4": [{ value: 160, aura: "Water's" }, { value: 160, aura: "Tsunami's" }, { value: 160, aura: "Hoarfrost's" }],
            "t5": [{ value: 170, aura: "Water's" }, { value: 170, aura: "Tsunami's" }, { value: 170, aura: "Hoarfrost's" }],
        }
    },
    2040084000: {
        "main": {
            0: [{ value: 80, aura: "Earth's" }, { value: 80, aura: "Mountain's" }, { value: 80, aura: "Terra's" }],
            3: [{ value: 120, aura: "Earth's" }, { value: 120, aura: "Mountain's" }, { value: 120, aura: "Terra's" }],
            4: [{ value: 140, aura: "Earth's" }, { value: 140, aura: "Mountain's" }, { value: 140, aura: "Terra's" }],
            5: [{ value: 150, aura: "Earth's" }, { value: 150, aura: "Mountain's" }, { value: 150, aura: "Terra's" }],
            "t1": [{ value: 150, aura: "Earth's" }, { value: 150, aura: "Mountain's" }, { value: 150, aura: "Terra's" }],
            "t2": [{ value: 150, aura: "Earth's" }, { value: 150, aura: "Mountain's" }, { value: 150, aura: "Terra's" }],
            "t3": [{ value: 160, aura: "Earth's" }, { value: 160, aura: "Mountain's" }, { value: 160, aura: "Terra's" }],
            "t4": [{ value: 160, aura: "Earth's" }, { value: 160, aura: "Mountain's" }, { value: 160, aura: "Terra's" }],
            "t5": [{ value: 170, aura: "Earth's" }, { value: 170, aura: "Mountain's" }, { value: 170, aura: "Terra's" }],
        }
    },
    2040098000: {
        "main": {
            0: [{ value: 80, aura: "Wind's" }, { value: 80, aura: "Whirlwind's" }, { value: 80, aura: "Ventosus's" }],
            3: [{ value: 120, aura: "Wind's" }, { value: 120, aura: "Whirlwind's" }, { value: 120, aura: "Ventosus's" }],
            4: [{ value: 140, aura: "Wind's" }, { value: 140, aura: "Whirlwind's" }, { value: 140, aura: "Ventosus's" }],
            5: [{ value: 150, aura: "Wind's" }, { value: 150, aura: "Whirlwind's" }, { value: 150, aura: "Ventosus's" }],
            "t1": [{ value: 150, aura: "Wind's" }, { value: 150, aura: "Whirlwind's" }, { value: 150, aura: "Ventosus's" }],
            "t2": [{ value: 150, aura: "Wind's" }, { value: 150, aura: "Whirlwind's" }, { value: 150, aura: "Ventosus's" }],
            "t3": [{ value: 160, aura: "Wind's" }, { value: 160, aura: "Whirlwind's" }, { value: 160, aura: "Ventosus's" }],
            "t4": [{ value: 160, aura: "Wind's" }, { value: 160, aura: "Whirlwind's" }, { value: 160, aura: "Ventosus's" }],
            "t5": [{ value: 170, aura: "Wind's" }, { value: 170, aura: "Whirlwind's" }, { value: 170, aura: "Ventosus's" }],
        }
    },
    2040080000: {
        "main": {
            0: [{ value: 80, aura: "Light's" }, { value: 80, aura: "Thunder's" }, { value: 80, aura: "Zion's" }],
            3: [{ value: 120, aura: "Light's" }, { value: 120, aura: "Thunder's" }, { value: 120, aura: "Zion's" }],
            4: [{ value: 140, aura: "Light's" }, { value: 140, aura: "Thunder's" }, { value: 140, aura: "Zion's" }],
            5: [{ value: 150, aura: "Light's" }, { value: 150, aura: "Thunder's" }, { value: 150, aura: "Zion's" }],
            "t1": [{ value: 150, aura: "Light's" }, { value: 150, aura: "Thunder's" }, { value: 150, aura: "Zion's" }],
            "t2": [{ value: 150, aura: "Light's" }, { value: 150, aura: "Thunder's" }, { value: 150, aura: "Zion's" }],
            "t3": [{ value: 160, aura: "Light's" }, { value: 160, aura: "Thunder's" }, { value: 160, aura: "Zion's" }],
            "t4": [{ value: 160, aura: "Light's" }, { value: 160, aura: "Thunder's" }, { value: 160, aura: "Zion's" }],
            "t5": [{ value: 170, aura: "Light's" }, { value: 170, aura: "Thunder's" }, { value: 170, aura: "Zion's" }],
        }
    },
    2040090000: {
        "main": {
            0: [{ value: 80, aura: "Dark's" }, { value: 80, aura: "Hatred's" }, { value: 80, aura: "Oblivion's" }],
            3: [{ value: 120, aura: "Dark's" }, { value: 120, aura: "Hatred's" }, { value: 120, aura: "Oblivion's" }],
            4: [{ value: 140, aura: "Dark's" }, { value: 140, aura: "Hatred's" }, { value: 140, aura: "Oblivion's" }],
            5: [{ value: 150, aura: "Dark's" }, { value: 150, aura: "Hatred's" }, { value: 150, aura: "Oblivion's" }],
            "t1": [{ value: 150, aura: "Dark's" }, { value: 150, aura: "Hatred's" }, { value: 150, aura: "Oblivion's" }],
            "t2": [{ value: 150, aura: "Dark's" }, { value: 150, aura: "Hatred's" }, { value: 150, aura: "Oblivion's" }],
            "t3": [{ value: 160, aura: "Dark's" }, { value: 160, aura: "Hatred's" }, { value: 160, aura: "Oblivion's" }],
            "t4": [{ value: 160, aura: "Dark's" }, { value: 160, aura: "Hatred's" }, { value: 160, aura: "Oblivion's" }],
            "t5": [{ value: 170, aura: "Dark's" }, { value: 170, aura: "Hatred's" }, { value: 170, aura: "Oblivion's" }],
        }
    },

    2040430000: {
        "sub": {
            3: [{value: 20, aura: "Ironflame's"}, {value: 20, aura: "Oceansoul's"}, {value: 20, aura: "Stormwyrm's"}, {value: 20, aura: "Lifetree's"}, {value: 20, aura: "Knightcode's"}, {value: 20, aura: "Mistfall's"}],
            4: [{value: 30, aura: "Ironflame's"}, {value: 30, aura: "Oceansoul's"}, {value: 30, aura: "Stormwyrm's"}, {value: 30, aura: "Lifetree's"}, {value: 30, aura: "Knightcode's"}, {value: 30, aura: "Mistfall's"}]
        }
    }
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