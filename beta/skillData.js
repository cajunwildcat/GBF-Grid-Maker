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
    "might": { cap: Number.POSITIVE_INFINITY },
    "omega might": { cap: Number.POSITIVE_INFINITY },
    "odious might": { cap: Number.POSITIVE_INFINITY },
    "stamina": { cap: Number.POSITIVE_INFINITY },
    "omega stamina": { cap: Number.POSITIVE_INFINITY },
    "odious stamina": { cap: Number.POSITIVE_INFINITY },
    "enmity": { cap: 800 },
    "omega enmity": { cap: 800 },
    "odious enmity": { cap: 800 },
    "ex might": { cap: Number.POSITIVE_INFINITY },
    "ex might (sp)": { cap: 80 },
    "perpetuity atk": { cap: Number.POSITIVE_INFINITY },
    "ele atk (prog)": { cap: 75 },
    "da": { cap: 75 },
    "ta": { cap: 75 },
    // Normal attack hit number. Hidden: calculated but not shown in the grid stats table yet.
    "flurry": { cap: Number.POSITIVE_INFINITY, hidden: true },
    "crit": { cap: 100 },
    "crit (sp)": { cap: 100 },
    "counter rate": { cap: 20 },
    "counter dmg": { cap: Number.POSITIVE_INFINITY },
    "ele atk": { cap: 40 },
    "fire optimus": { cap: 90 },
    "water optimus": { cap: 90 },
    "earth optimus": { cap: 90 },
    "wind optimus": { cap: 90 },
    "light optimus": { cap: 90 },
    "dark optimus": { cap: 90 },
    "fire omega": { cap: 100 },
    "water omega": { cap: 100 },
    "earth omega": { cap: 100 },
    "wind omega": { cap: 100 },
    "light omega": { cap: 100 },
    "dark omega": { cap: 100 },
    "fire odious": { cap: 100 },
    "water odious": { cap: 100 },
    "earth odious": { cap: 100 },
    "wind odious": { cap: 100 },
    "light odious": { cap: 100 },
    "dark odious": { cap: 100 },
    "bonus dmg": { cap: 50 },
    "bonus des dmg": { cap: 50 },
    "bonus dmg (ca)": { cap: 20 },
    "bonus des dmg (ca)": { cap: 20 },
    // Bonus Superior Elemental DMG. Hidden: calculated but not shown in the grid stats table yet.
    "superior bonus dmg": { cap: Number.POSITIVE_INFINITY, hidden: true },
    "rigor": { cap: 20 },
    //green
    "hp": { cap: 400 },
    "hp (flat)": { cap: Number.POSITIVE_INFINITY },
    "hp cut": { cap: 70 },
    "hp dmg": { cap: 40 },
    "heal cap": { cap: 100 },
    "turn dmg": { cap: Number.POSITIVE_INFINITY },
    //blue
    "def": { cap: 400 },
    "hit to def": { cap: Number.POSITIVE_INFINITY },
    "debuff res": { cap: 30 },
    "fire reduction": { cap: 30 },
    "water reduction": { cap: 30 },
    "earth reduction": { cap: 30 },
    "wind reduction": { cap: 30 },
    "light reduction": { cap: 30 },
    "dark reduction": { cap: 30 },
    "null amp": { cap: Number.POSITIVE_INFINITY },
    //yellow
    "dmg cap": { cap: 20 },
    "dmg cap (sp)": { cap: 20 },
    "na dmg cap": { cap: 20 },
    "ca dmg": { cap: 120 },
    "ca dmg cap": { cap: 100 },
    "ca dmg supp": { cap: 1000000 },
    "ca dmg supp (sp)": { cap: Number.POSITIVE_INFINITY },
    "cb dmg": { cap: 120 },
    "cb dmg cap": { cap: 100 },
    "elem dmg amp": { cap: Number.POSITIVE_INFINITY },
    "dmg amp": { cap: 20 },
    "omega dmg amp": { cap: 20 },
    "odious dmg amp": { cap: 20 },
    "cb dmg amp": { cap: 200 },
    "fc dmg amp": { cap: 200 },
    "fc dmg cap": { cap: Number.POSITIVE_INFINITY },
    "crit amp": { cap: 20 },
    "skill dmg cap": { cap: 100 },
    "skill dmg": { cap: Number.POSITIVE_INFINITY },
    "skill dmg supp": { cap: 200000 },
    // "skill hit rate": { cap: Number.POSITIVE_INFINITY },
    "skill dmg supp (sp)": { cap: Number.POSITIVE_INFINITY },
    "dmg supp": { cap: 100000 },
    "na dmg supp": { cap: 100000 },
    "na dmg supp (sp)": { cap: Number.POSITIVE_INFINITY },
    "charge gain": { cap: 50 },
    "na dmg amp": { cap: 30 },
    "na dmg amp (sp)": { cap: 20 },
    "ca dmg amp": { cap: 30 },
    "ca dmg amp (sp)": { cap: 20 },
    "ca dmg cap (sp)": { cap: 60 },
    "skill dmg amp": { cap: 30 },
    "skill dmg amp (sp)": { cap: 20 },
    "def ignore": { cap: 30 },
    "dmg cap (arc)": { cap: 20 },
    "ca dmg amp (arc)": { cap: 20 },
    "na dmg amp (arc)": { cap: 15 },
    "skill dmg amp (arc)": { cap: 10 },
    "skill dmg cap (sp)": { cap: 60 },
    "charge bar gain": { cap: 100 },
    //overskills (calcData.js gridOverskills)
    "crit dmg": { cap: 100 },
    "overskill hp": { cap: 20 },
    "dmg cap pen": { cap: 20 },
    "added hit": { cap: 100 },
}
// Grid stats display in the order of gridSkillCaps' keys.
const gridStatOrder = Object.fromEntries(Object.keys(gridSkillCaps).map((statName, index) => [statName, index]));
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

// Summon auras, keyed by summon ID, then "main" (main and support summon) or "sub" (sub summon slots), then uncap.
// Uncap keys are 0, 3, 4, 5 (stars) and t1–t5 (transcendence stages); only the levels where the aura changes are listed,
// and a summon uses the highest listed level at or below its uncap (see summonAuraLevel in calcData.js).
// Entries are aura boosts ({ value, aura: <weapon skill prefix> }) or stats like weapon skill stats ({ value, statName, affects }).
// Summon stats do not count toward grid caps. Supplemental damage based on the foe's max HP (Robur summons and Belial) is
// mutual-highest ("summon foe hp supp"). Summons left out or partly calculated are listed in missing-skill-data.md.
// Effects marked mainSummonOnly don't apply from the support summon (e.g. Optimus summons' Elemental ATK from t4).
// Elemental ATK auras use "ele atk", Normal ATK (and "allies' ATK") auras use "might".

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
            t4: [{ value: 160, aura: "Fire's" }, { value: 160, aura: "Hellfire's" }, { value: 160, aura: "Inferno's" }, { value: 30, statName: "ele atk", affects: "element:fire", mainSummonOnly: true }],
            t5: [{ value: 170, aura: "Fire's" }, { value: 170, aura: "Hellfire's" }, { value: 170, aura: "Inferno's" }, { value: 30, statName: "ele atk", affects: "element:fire", mainSummonOnly: true }],
        },
        sub: {
            t1: [{ value: 10, statName: "ele atk", affects: "element:fire" }, { value: 10, statName: "hp", affects: "element:fire" }],
            t5: [{ value: 20, statName: "ele atk", affects: "element:fire" }, { value: 20, statName: "hp", affects: "element:fire" }],
        },
    },
    // Albacore
    2040024000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:dark" }, { value: 20, statName: "hp", affects: "element:dark" }],
            3: [{ value: 25, statName: "might", affects: "element:dark" }, { value: 25, statName: "hp", affects: "element:dark" }],
        },
    },
    // Alex Louis Armstrong
    2040456000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "def", affects: "element:water" }],
            3: [{ value: 90, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "def", affects: "element:water" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "def", affects: "element:water" }],
        },
    },
    // All Might
    2040426000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }, { value: 20, statName: "cb dmg", affects: "all" }],
        },
    },
    // Alphonse Elric
    2040455000: {
        main: {
            3: [{ value: 40, statName: "might", affects: "all" }, { value: 10, statName: "skill dmg", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "skill dmg", affects: "all" }],
        },
    },
    // Anat
    2040006000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Anat, for Love and War
    2040297000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Aoi Todo
    2040422000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
    },
    // Aphrodite
    2040216000: {
        main: {
            4: [{ value: 10, statName: "def", affects: "element:light" }],
        },
    },
    // Apollo
    2040023000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:light" }],
            4: [{ value: 80, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "hp", affects: "element:light" }],
        },
    },
    // Arbiter of Lies
    2040397000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "crit", affects: "element:light" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "crit", affects: "element:light" }],
        },
    },
    // Artemis
    2040381000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:light" }, { value: 30, statName: "ca dmg", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:light" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: "hp", affects: "element:light" }],
            3: [{ value: 25, statName: "hp", affects: "element:light" }],
            4: [{ value: 30, statName: "hp", affects: "element:light" }],
        },
    },
    // Asuna Kagurazaka
    2040434000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "all" }],
            3: [{ value: 40, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
    },
    // Athena (Summer)
    2040369000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Athena (Summon)
    2040021000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 80, statName: "ele atk", affects: "element:fire" }, { value: 20, statName: "hp", affects: "element:fire" }],
        },
    },
    // Audumbla
    2040045000: {
        main: {
            0: [{ value: 120, statName: "cb dmg", affects: "element:water" }],
            3: [{ value: 150, statName: "cb dmg", affects: "element:water" }],
        },
    },
    // Automagod Triumvirate
    2040394000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "element:dark" }, { value: 20, statName: "ca dmg", affects: "element:dark" }],
            3: [{ value: 50, statName: "might", affects: "element:dark" }, { value: 20, statName: "ca dmg", affects: "element:dark" }],
        },
    },
    // Avaritia
    2040072000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:earth" }],
            3: [{ value: 40, statName: "might", affects: "element:earth" }],
        },
    },
    // Baal (Summon)
    2040013000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:earth", "element:light"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:earth", "element:light"] }],
            4: [{ value: 70, statName: "ele atk", affects: ["element:earth", "element:light"] }, { value: 25, statName: "hp", affects: ["element:earth", "element:light"] }],
        },
    },
    // Bahamut
    2040003000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:dark" }],
            5: [{ value: 150, statName: "ele atk", affects: "element:dark" }],
            t1: [{ value: 150, statName: "ele atk", affects: "all" }],
        },
    },
    // Baihu
    2040378000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
        },
        sub: {
            5: [{ value: 20, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Bastet
    2040462000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:light" }],
        },
        sub: {
            0: [{ value: 5, statName: "na dmg cap", affects: "element:light" }, { value: 30000, statName: "na dmg supp", affects: "all" }],
            3: [{ value: 10, statName: "na dmg cap", affects: "element:light" }, { value: 50000, statName: "na dmg supp", affects: "all" }],
        },
    },
    // Bastet (Summer)
    2040437000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Beelzebub
    2040408000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "all" }],
            3: [{ value: 90, statName: "ele atk", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "all" }],
        },
    },
    // Beelzebub (Summer)
    2040429000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "all" }],
            3: [{ value: 90, statName: "ele atk", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "all" }],
        },
    },
    // Behemoth
    2040019000: {
        main: {
            0: [{ value: 120, statName: "cb dmg", affects: "element:dark" }],
            3: [{ value: 150, statName: "cb dmg", affects: "element:dark" }],
        },
    },
    // Belial
    2040347000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:dark" }],
        },
        sub: {
            0: [{ value: 15000, statName: "dmg supp", affects: "all", mutualHighest: "summon foe hp supp" }],
            3: [{ value: 20000, statName: "dmg supp", affects: "all", mutualHighest: "summon foe hp supp" }],
            4: [{ value: 30000, statName: "dmg supp", affects: "all", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Belial (Summer)
    2040411000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Bellringer Angel
    2040192000: {
        main: {
            0: [{ value: 20, statName: "hp", affects: "element:light" }],
            3: [{ value: 30, statName: "hp", affects: "element:light" }],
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
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "da", affects: "element:water" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:water" }, { value: 15, statName: "da", affects: "element:water" }],
        },
    },
    // Blue Orbit
    2040184000: {
        main: {
            0: [{ value: 100, statName: "cb dmg", affects: "all" }],
            3: [{ value: 150, statName: "cb dmg", affects: "all" }],
        },
    },
    // Bonito
    2040167000: {
        main: {
            4: [{ value: 10, statName: "def", affects: "element:water" }],
        },
    },
    // Branwen
    2040060000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:water" }],
            3: [{ value: 40, statName: "might", affects: "element:water" }],
        },
    },
    // Byakuya Kuchiki, Kenpachi Zaraki, and Mayuri Kurotsuchi
    2040459000: {
        main: {
            0: [{ value: 50, statName: "might", affects: "all" }, { value: 10, statName: "cb dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "cb dmg", affects: "all" }],
        },
    },
    // C.C.
    2040331000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "all" }, { value: 20, statName: "hp", affects: "all" }],
            5: [{ value: 30, statName: "might", affects: "all" }, { value: 30, statName: "hp", affects: "all" }],
        },
    },
    // Cassiopeia
    2040443000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:wind" }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: "dmg supp", affects: "element:wind", mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: "dmg supp", affects: "element:wind", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Cat Parade
    2040312000: {
        main: {
            0: [{ value: 60, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 70, statName: "ele atk", affects: "element:earth" }],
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
            t1: [{ value: 10, statName: "might", affects: "element:dark" }],
            t5: [{ value: 10, statName: "might", affects: "element:dark" }, { value: 10, statName: "def", affects: "element:dark" }],
        },
    },
    // Cerberus (Summer)
    2040420000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Cerberus (Summon)
    2040032000: {
        main: {
            0: [{ value: 25, statName: "ele atk", affects: ["element:dark", "element:fire"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:dark", "element:fire"] }],
            4: [{ value: 40, statName: "ele atk", affects: ["element:dark", "element:fire"] }, { value: 3, statName: "ta", affects: ["element:dark", "element:fire"] }],
        },
    },
    // Cerberus, Hellhound Trifecta
    2040305000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Charybdis
    2040363000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:water" }, { value: 30, statName: "ca dmg", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:water" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: "hp", affects: "element:water" }],
            3: [{ value: 25, statName: "hp", affects: "element:water" }],
            4: [{ value: 30, statName: "hp", affects: "element:water" }],
        },
    },
    // Cocytus
    2040010000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 60, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Colossal Hermit
    2040373000: {
        main: {
            0: [{ value: 20, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "hp", affects: "element:light" }, { value: 20, statName: "def", affects: "element:light" }],
            3: [{ value: 30, statName: "ele atk", affects: "element:light" }, { value: 30, statName: "hp", affects: "element:light" }, { value: 30, statName: "def", affects: "element:light" }],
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
            t1: [{ value: 10, statName: "might", affects: "element:fire" }],
            t5: [{ value: 10, statName: "might", affects: "element:fire" }, { value: 10, statName: "def", affects: "element:fire" }],
        },
    },
    // Commander of Destruction
    2040438000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:earth" }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: "dmg supp", affects: "element:earth", mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: "dmg supp", affects: "element:earth", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Corow
    2040044000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:light" }, { value: 10, statName: "hp", affects: "element:light" }],
            3: [{ value: 40, statName: "might", affects: "element:light" }, { value: 15, statName: "hp", affects: "element:light" }],
            4: [{ value: 50, statName: "might", affects: "element:light" }, { value: 20, statName: "hp", affects: "element:light" }],
        },
    },
    // Crimson Spear, Ebony Scythe
    2040259000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:fire", "element:dark"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:fire", "element:dark"] }, { value: 15, statName: "hp", affects: ["element:fire", "element:dark"] }],
        },
    },
    // Custos Citrullus
    2040168000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "element:earth" }],
            3: [{ value: 40, statName: "might", affects: "element:earth" }, { value: 15, statName: "hp", affects: "element:earth" }],
        },
    },
    // Cutest Golden Statue in the Skies
    2040386000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:earth" }, { value: 10, statName: "def", affects: "element:earth" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "def", affects: "element:earth" }],
        },
    },
    // Cybele
    2040036000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:earth" }],
            3: [{ value: 40, statName: "might", affects: "element:earth" }],
            4: [{ value: 60, statName: "might", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
        },
    },
    // Dancing Man
    2040337000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:fire" }, { value: 20, statName: "hp", affects: "element:fire" }],
        },
    },
    // Dark Angel Olivia
    2040005000: {
        main: {
            0: [{ value: 25, statName: "might", affects: "element:dark" }, { value: 25, statName: "hp", affects: "element:dark" }],
            3: [{ value: 40, statName: "might", affects: "element:dark" }, { value: 40, statName: "hp", affects: "element:dark" }],
            4: [{ value: 60, statName: "might", affects: "element:dark" }, { value: 40, statName: "hp", affects: "element:dark" }, { value: 25, statName: "cb dmg", affects: "all" }],
        },
    },
    // Dark Flame Scion
    2040198000: {
        main: {
            0: [{ value: 30, statName: "ele atk", affects: "all" }],
            3: [{ value: 40, statName: "ele atk", affects: "all" }],
        },
    },
    // Death (SSR)
    2040238000: {
        main: {
            3: [{ value: 120, statName: "might", affects: "element:dark" }],
            4: [{ value: 130, statName: "might", affects: "element:dark" }],
            5: [{ value: 140, statName: "might", affects: "element:dark" }],
        },
        sub: {
            3: [{ value: 7, statName: "elem dmg amp", affects: "element:dark" }],
            4: [{ value: 10, statName: "elem dmg amp", affects: "element:dark" }],
        },
    },
    // Deepflight Oyster
    2040371000: {
        main: {
            0: [{ value: 20, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "hp", affects: "element:water" }, { value: 20, statName: "def", affects: "element:water" }],
            3: [{ value: 30, statName: "ele atk", affects: "element:water" }, { value: 30, statName: "hp", affects: "element:water" }, { value: 30, statName: "def", affects: "element:water" }],
        },
    },
    // Deirdre
    2040095000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Delinquent Spirit
    2040325000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:wind" }],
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
            0: [{ value: 40, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "ca dmg", affects: "element:earth" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "ca dmg", affects: "element:earth" }],
        },
    },
    // Diablo
    2040062000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:dark" }, { value: 10, statName: "hp", affects: "element:dark" }],
            3: [{ value: 40, statName: "might", affects: "element:dark" }, { value: 15, statName: "hp", affects: "element:dark" }],
            4: [{ value: 50, statName: "might", affects: "element:dark" }, { value: 20, statName: "hp", affects: "element:dark" }],
        },
    },
    // Dogu
    2040342000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Dragon Knights
    2040181000: {
        main: {
            0: [{ value: 10, statName: "def", affects: "all" }],
            3: [{ value: 20, statName: "def", affects: "all" }],
            4: [{ value: 30, statName: "def", affects: "all" }],
        },
    },
    // Dragon's Rage
    2040324000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "all" }],
            3: [{ value: 50, statName: "ele atk", affects: "all" }, { value: 10, statName: "hp", affects: "all" }],
        },
    },
    // Druj
    2040133000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:light" }, { value: 10, statName: "hit to def", affects: "all" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Dynamic Merc Duo
    2040360000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Ebisu
    2040085000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Elil
    2040344000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Eren
    2040255000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:fire", "element:wind"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:fire", "element:wind"] }, { value: 15, statName: "hp", affects: ["element:fire", "element:wind"] }],
        },
    },
    // Europa (Summon)
    2040225000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 160, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Ewiyar (Summon)
    2040406000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:wind" }],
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
            0: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Fairy Princess
    2040442000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:light" }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: "dmg supp", affects: "element:light", mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: "dmg supp", affects: "element:light", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Fediel (Summon)
    2040418000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:dark" }],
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
            0: [{ value: 20, statName: "might", affects: "element:water" }],
            3: [{ value: 25, statName: "might", affects: "element:water" }],
            4: [{ value: 40, statName: "might", affects: "element:water" }],
        },
    },
    // Flamek Pact
    2040309000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }, { value: 30, statName: "crit", affects: "element:dark" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:dark" }, { value: 30, statName: "crit", affects: "element:dark" }],
        },
    },
    // Forest Ranger
    2040219000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:earth" }],
            3: [{ value: 40, statName: "might", affects: "element:earth" }],
        },
    },
    // Freyr (Summon)
    2040281000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 80, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Freyr (Yukata)
    2040374000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // From Ladiva with Love
    2040329000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "ca dmg", affects: "element:light" }],
        },
    },
    // Frost Lord's Army
    2040384000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "ca dmg", affects: "element:water" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "ca dmg", affects: "element:water" }],
        },
    },
    // Gabriel (Summon)
    2040311000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:water" }],
        },
        sub: {
            0: [{ value: 5, statName: "dmg cap", affects: "element:water" }],
            3: [{ value: 10, statName: "dmg cap", affects: "element:water" }],
            4: [{ value: 15, statName: "dmg cap", affects: "element:water" }],
        },
    },
    // Galleon (Summon)
    2040401000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:earth" }],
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
            0: [{ value: 25, statName: "might", affects: "element:wind" }, { value: 25, statName: "hp", affects: "element:wind" }],
            3: [{ value: 40, statName: "might", affects: "element:wind" }, { value: 40, statName: "hp", affects: "element:wind" }],
            4: [{ value: 60, statName: "might", affects: "element:wind" }, { value: 40, statName: "hp", affects: "element:wind" }, { value: 25, statName: "cb dmg", affects: "all" }],
        },
    },
    // Gearcycle
    2040295000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Gigante Blazer
    2040279000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }, { value: 10, statName: "ca dmg", affects: "element:light" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:light" }, { value: 15, statName: "ca dmg", affects: "element:light" }],
        },
    },
    // Giyu Tomioka
    2040389000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "all" }],
            3: [{ value: 40, statName: "might", affects: "all" }, { value: 10, statName: "hp", affects: "all" }],
        },
    },
    // God Albacore
    2040334000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "hp", affects: "element:water" }],
        },
    },
    // God Rabbit Gigamax
    2040432000: {
        main: {
            0: [{ value: 20, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Godsworn Alexiel
    2040205000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 160, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Gold Ship and Mejiro McQueen
    2040404000: {
        main: {
            0: [{ value: 60, statName: "might", affects: "element:earth" }, { value: 10, statName: "cb dmg", affects: "element:earth" }],
            3: [{ value: 60, statName: "might", affects: "element:earth" }, { value: 10, statName: "hp", affects: "element:earth" }, { value: 10, statName: "cb dmg", affects: "element:earth" }],
            4: [{ value: 60, statName: "might", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }, { value: 20, statName: "cb dmg", affects: "element:earth" }],
        },
    },
    // Golden Piña
    2040364000: {
        main: {
            0: [{ value: 30, statName: "ele atk", affects: ["element:wind", "element:light"] }, { value: 10, statName: "def", affects: ["element:wind", "element:light"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:wind", "element:light"] }, { value: 15, statName: "def", affects: ["element:wind", "element:light"] }],
            4: [{ value: 50, statName: "ele atk", affects: ["element:wind", "element:light"] }, { value: 20, statName: "def", affects: ["element:wind", "element:light"] }],
        },
    },
    // Goregrinders
    2040365000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "hit to def", affects: "all" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "hit to def", affects: "all" }],
        },
    },
    // Gorgon Sisters
    2040328000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Gorilla
    2040285000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Grani
    2040007000: {
        main: {
            0: [{ value: 150, statName: "cb dmg", affects: "all" }],
            3: [{ value: 180, statName: "cb dmg", affects: "all" }],
            4: [{ value: 200, statName: "cb dmg", affects: "all" }, { value: 100, statName: "cb dmg cap", affects: "all" }],
        },
    },
    // Grendel
    2040022000: {
        main: {
            0: [{ value: 20, statName: "hp", affects: "element:fire" }],
            3: [{ value: 25, statName: "hp", affects: "element:fire" }],
        },
    },
    // Grimnir (Summon)
    2040261000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 160, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Grueler
    2040178000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Guardian Ku-Keoloewa
    2040387000: {
        main: {
            0: [{ value: 20, statName: "ele atk", affects: "element:wind" }, { value: 20, statName: "hp", affects: "element:wind" }, { value: 20, statName: "def", affects: "element:wind" }],
            3: [{ value: 30, statName: "ele atk", affects: "element:wind" }, { value: 30, statName: "hp", affects: "element:wind" }, { value: 30, statName: "def", affects: "element:wind" }],
        },
    },
    // Gugalanna
    2040026000: {
        main: {
            0: [{ value: 120, statName: "cb dmg", affects: "element:wind" }],
            3: [{ value: 150, statName: "cb dmg", affects: "element:wind" }],
        },
    },
    // H.P.A.
    2040207000: {
        main: {
            0: [{ value: 10, statName: "might", affects: "all" }],
            3: [{ value: 20, statName: "might", affects: "all" }],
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
            t4: [{ value: 160, aura: "Dark's" }, { value: 160, aura: "Hatred's" }, { value: 160, aura: "Oblivion's" }, { value: 30, statName: "ele atk", affects: "element:dark", mainSummonOnly: true }],
            t5: [{ value: 170, aura: "Dark's" }, { value: 170, aura: "Hatred's" }, { value: 170, aura: "Oblivion's" }, { value: 30, statName: "ele atk", affects: "element:dark", mainSummonOnly: true }],
        },
        sub: {
            t1: [{ value: 10, statName: "ele atk", affects: "element:dark" }, { value: 10, statName: "hp", affects: "element:dark" }],
            t5: [{ value: 20, statName: "ele atk", affects: "element:dark" }, { value: 20, statName: "hp", affects: "element:dark" }],
        },
    },
    // Halluel and Malluel (Summon)
    2040275000: {
        main: {
            0: [{ value: 30, statName: "ele atk", affects: "all" }, { value: 20, statName: "da", affects: "all" }],
            3: [{ value: 40, statName: "ele atk", affects: "all" }, { value: 30, statName: "da", affects: "all" }],
            4: [{ value: 50, statName: "ele atk", affects: "all" }, { value: 50, statName: "da", affects: "all" }],
        },
        sub: {
            0: [{ value: 5, statName: "da", affects: "all" }],
            3: [{ value: 10, statName: "da", affects: "all" }],
            4: [{ value: 20, statName: "da", affects: "all" }, { value: 10, statName: "ta", affects: "all" }],
        },
    },
    // Hamsa
    2040296000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "hp", affects: "element:wind" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "hp", affects: "element:wind" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:wind" }, { value: 20, statName: "hp", affects: "element:wind" }],
        },
    },
    // Harvest Myconid
    2040097000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Heimdallr
    2040350000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:light" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Hekate (Summon)
    2040416000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Hekatonkheir
    2040030000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:light" }, { value: 20, statName: "hp", affects: "element:light" }],
            3: [{ value: 25, statName: "might", affects: "element:light" }, { value: 25, statName: "hp", affects: "element:light" }],
        },
    },
    // Hisoka
    2040440000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "all" }, { value: 10, statName: "skill dmg", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "skill dmg", affects: "all" }, { value: 10, statName: "skill dmg cap", affects: "all" }],
        },
    },
    // Huanglong
    2040157000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "all" }],
            3: [{ value: 50, statName: "ele atk", affects: "all" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
    },
    // Idle Sparkle
    2040393000: {
        main: {
            0: [{ value: 40, statName: "def", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
            3: [{ value: 50, statName: "def", affects: "element:earth" }, { value: 30, statName: "hp", affects: "element:earth" }],
        },
    },
    // Ifrit
    2040016000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 60, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Ignis Dragon
    2040383000: {
        main: {
            0: [{ value: 30, statName: "ele atk", affects: "element:fire" }, { value: 30, statName: "ca dmg", affects: "element:fire" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:fire" }, { value: 30, statName: "ca dmg", affects: "element:fire" }],
        },
    },
    // Ikelos
    2040142000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "element:water" }],
            3: [{ value: 40, statName: "might", affects: "element:water" }, { value: 15, statName: "hp", affects: "element:water" }],
        },
    },
    // Illuyanka
    2040109000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Jack-o'-Lantern
    2040041000: {
        main: {
            0: [{ value: 10, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 20, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // JEHUTY
    2040294000: {
        main: {
            3: [{ value: 40, statName: "ele atk", affects: "all" }, { value: 10, statName: "hp", affects: "all" }, { value: 10, statName: "da", affects: "all" }],
        },
    },
    // Joya
    2040115000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "def", affects: "all" }],
        },
    },
    // Judgement (SSR)
    2040245000: {
        main: {
            3: [{ value: 100, statName: "might", affects: "element:wind" }, { value: 10, statName: "def", affects: "all" }],
            4: [{ value: 110, statName: "might", affects: "element:wind" }, { value: 10, statName: "def", affects: "all" }],
            5: [{ value: 130, statName: "might", affects: "element:wind" }, { value: 10, statName: "def", affects: "all" }],
        },
        sub: {
            3: [{ value: 7, statName: "elem dmg amp", affects: "element:wind" }],
            4: [{ value: 10, statName: "elem dmg amp", affects: "element:wind" }],
        },
    },
    // Justice (SSR)
    2040236000: {
        main: {
            3: [{ value: 100, statName: "might", affects: "element:water" }, { value: 10, statName: "def", affects: "all" }],
            4: [{ value: 110, statName: "might", affects: "element:water" }, { value: 10, statName: "def", affects: "all" }],
            5: [{ value: 130, statName: "might", affects: "element:water" }, { value: 10, statName: "def", affects: "all" }],
        },
        sub: {
            3: [{ value: 20, statName: "hp", affects: "element:water" }],
            4: [{ value: 30, statName: "hp", affects: "element:water" }],
        },
    },
    // Kaguya (Summer)
    2040375000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Kaguya (Summon)
    2040114000: {
        main: {
            4: [{ value: 50, statName: "da", affects: "all" }, { value: 25, statName: "ta", affects: "all" }],
        },
    },
    // Kero-chan
    2040234000: {
        main: {
            0: [{ value: 10, statName: "might", affects: "all" }],
            3: [{ value: 20, statName: "might", affects: "all" }],
            4: [{ value: 60, statName: "might", affects: "all" }],
            5: [{ value: 60, statName: "might", affects: "all" }, { value: 30, statName: "hp", affects: "all" }],
        },
    },
    // King Krustacea
    2040123000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:dark" }, { value: 10, statName: "def", affects: "all" }],
        },
    },
    // Kirari
    2040073000: {
        main: {
            0: [{ value: 15, statName: "hp", affects: "all" }, { value: 10, statName: "def", affects: "all" }],
            3: [{ value: 20, statName: "hp", affects: "all" }, { value: 15, statName: "def", affects: "all" }],
        },
    },
    // Kirari Moroboshi
    2040058000: {
        main: {
            0: [{ value: 15, statName: "hp", affects: "all" }],
            3: [{ value: 20, statName: "hp", affects: "all" }],
        },
    },
    // Kisuke Urahara
    2040460000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Knight of Knights
    2040252000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "ca dmg", affects: "all" }],
        },
    },
    // Kotaro Katsura and Elizabeth
    2040405000: {
        main: {
            0: [{ value: 50, statName: "might", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 20, statName: "hp", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }, { value: 20, statName: "hp", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 30, statName: "ca dmg", affects: "all" }, { value: 20, statName: "hp", affects: "all" }],
        },
    },
    // Krelkulkil
    2040301000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Lady Katapillar
    2040129000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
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
            t1: [{ value: 10, statName: "might", affects: "element:water" }],
            t5: [{ value: 10, statName: "might", affects: "element:water" }, { value: 10, statName: "def", affects: "element:water" }],
        },
    },
    // Levin Sisters (Summon)
    2040189000: {
        main: {
            0: [{ value: 10, statName: "def", affects: "all" }],
            3: [{ value: 20, statName: "def", affects: "all" }],
        },
    },
    // Lich (Summon)
    2040012000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:dark", "element:water"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:dark", "element:water"] }],
            4: [{ value: 60, statName: "ele atk", affects: ["element:dark", "element:water"] }, { value: 20, statName: "hp", affects: ["element:dark", "element:water"] }],
        },
    },
    // Lodern
    2040457000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
        },
        sub: {
            0: [{ value: 20, statName: "skill dmg", affects: "element:fire" }, { value: 10, statName: "skill dmg cap", affects: "all" }, { value: 50000, statName: "skill dmg supp", affects: "all" }],
            3: [{ value: 20, statName: "skill dmg", affects: "element:fire" }, { value: 20, statName: "skill dmg cap", affects: "all" }, { value: 100000, statName: "skill dmg supp", affects: "all" }],
        },
    },
    // Lonesome Dragoness (Summon)
    2040228000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Lu Woh (Summon)
    2040409000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:light" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:light" }],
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
            0: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:light" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:light" }],
            5: [{ value: 150, statName: "ele atk", affects: "element:light" }],
            t1: [{ value: 150, statName: "ele atk", affects: "all" }],
            t5: [{ value: 150, statName: "ele atk", affects: "all" }, { value: 50, statName: "hp", affects: "all" }],
        },
    },
    // Lumiel Gourmet
    2040214000: {
        main: {
            0: [{ value: 10, statName: "def", affects: "all" }],
            3: [{ value: 20, statName: "def", affects: "all" }],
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
            t1: [{ value: 10, statName: "might", affects: "element:light" }],
            t5: [{ value: 10, statName: "might", affects: "element:light" }, { value: 10, statName: "def", affects: "element:light" }],
        },
    },
    // Lunalu (Summon)
    2040286000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Macula Marius (Summer)
    2040293000: {
        main: {
            0: [{ value: 60, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 90, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Macula Marius (Summon)
    2040002000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 80, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "hp", affects: "element:water" }],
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
            0: [{ value: 25, statName: "might", affects: "element:light" }],
            3: [{ value: 30, statName: "might", affects: "element:light" }, { value: 20, statName: "charge bar gain", affects: "all" }],
        },
    },
    // Magus, Triad of Wisdom
    2040310000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Mahisha
    2040050000: {
        main: {
            0: [{ value: 20, statName: "hp", affects: "element:light" }],
            3: [{ value: 25, statName: "hp", affects: "element:light" }],
        },
    },
    // Mammon
    2040067000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:wind" }, { value: 20, statName: "hp", affects: "element:wind" }],
            3: [{ value: 25, statName: "might", affects: "element:wind" }, { value: 25, statName: "hp", affects: "element:wind" }],
        },
    },
    // Mammoth
    2040368000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:earth" }, { value: 30, statName: "ca dmg", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:earth" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: "hp", affects: "element:earth" }],
            3: [{ value: 25, statName: "hp", affects: "element:earth" }],
            4: [{ value: 30, statName: "hp", affects: "element:earth" }],
        },
    },
    // Manawydan
    2040015000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:water" }, { value: 20, statName: "hp", affects: "element:water" }],
            3: [{ value: 25, statName: "might", affects: "element:water" }, { value: 25, statName: "hp", affects: "element:water" }],
        },
    },
    // Mandrake (Summer)
    2040403000: {
        main: {
            0: [{ value: 70, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
            3: [{ value: 90, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
        },
    },
    // Marduk
    2040043000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:earth" }, { value: 10, statName: "charge bar gain", affects: "all" }],
            3: [{ value: 25, statName: "might", affects: "element:earth" }, { value: 20, statName: "charge bar gain", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "element:earth" }, { value: 20, statName: "charge bar gain", affects: "all" }],
        },
    },
    // Marduk, Battlefield Reaper
    2040323000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Mari and Unit 08
    2040445000: {
        main: {
            0: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "skill dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 30, statName: "skill dmg", affects: "all" }],
        },
    },
    // Mars (Summer)
    2040428000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Medusa (Summon)
    2040059000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 80, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
        },
    },
    // Mepple and Mipple
    2040299000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:light" }, { value: 10, statName: "hp", affects: "element:light" }],
            4: [{ value: 50, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "hp", affects: "element:light" }],
        },
    },
    // Metatron (Summon)
    2040330000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:light" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:light" }],
        },
        sub: {
            0: [{ value: 5, statName: "dmg cap", affects: "element:light" }],
            3: [{ value: 10, statName: "dmg cap", affects: "element:light" }],
            4: [{ value: 15, statName: "dmg cap", affects: "element:light" }],
        },
    },
    // Michael (Summon)
    2040306000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:fire" }],
        },
        sub: {
            0: [{ value: 5, statName: "dmg cap", affects: "element:fire" }],
            3: [{ value: 10, statName: "dmg cap", affects: "element:fire" }],
            4: [{ value: 15, statName: "dmg cap", affects: "element:fire" }],
        },
    },
    // Midgardsormr
    2040018000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
            3: [{ value: 25, statName: "might", affects: "element:earth" }, { value: 25, statName: "hp", affects: "element:earth" }],
        },
    },
    // Milia
    2040170000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Milim Nava
    2040431000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "all" }, { value: 20, statName: "skill dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "skill dmg", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 30, statName: "skill dmg", affects: "all" }, { value: 15, statName: "skill dmg cap", affects: "all" }],
        },
    },
    // Mithra
    2040039000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:wind" }],
            3: [{ value: 25, statName: "might", affects: "element:wind" }],
        },
    },
    // Morgana Car
    2040288000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }, { value: 10, statName: "hp", affects: "element:dark" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:dark" }, { value: 10, statName: "hp", affects: "element:dark" }],
            4: [{ value: 60, statName: "ele atk", affects: "element:dark" }, { value: 10, statName: "hp", affects: "element:dark" }, { value: 10, statName: "ca dmg", affects: "all" }],
            5: [{ value: 100, statName: "ele atk", affects: "element:dark" }, { value: 10, statName: "hp", affects: "element:dark" }, { value: 10, statName: "ca dmg", affects: "all" }],
        },
    },
    // Ms. Tart Man (Summer)
    2040461000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:earth" }],
        },
        sub: {
            0: [{ value: 15, statName: "hp", affects: "element:earth" }],
            3: [{ value: 25, statName: "hp", affects: "element:earth" }],
            4: [{ value: 30, statName: "hp", affects: "element:earth" }],
        },
    },
    // Mukku
    2040345000: {
        main: {
            0: [{ value: 30, statName: "ele atk", affects: ["element:fire", "element:wind"] }, { value: 10, statName: "hp", affects: ["element:fire", "element:wind"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:fire", "element:wind"] }, { value: 15, statName: "hp", affects: ["element:fire", "element:wind"] }],
            4: [{ value: 50, statName: "ele atk", affects: ["element:fire", "element:wind"] }, { value: 20, statName: "hp", affects: ["element:fire", "element:wind"] }],
        },
    },
    // Nacht
    2040212000: {
        main: {
            4: [{ value: 10, statName: "hp", affects: "element:dark" }],
        },
    },
    // Narita
    2040291000: {
        main: {
            4: [{ value: 10, statName: "hp", affects: "element:dark" }],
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
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Neptune
    2040069000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:water" }],
            3: [{ value: 40, statName: "might", affects: "element:water" }],
        },
    },
    // Nezha (Summon)
    2040042000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:wind", "element:fire"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:wind", "element:fire"] }],
            4: [{ value: 70, statName: "ele atk", affects: ["element:wind", "element:fire"] }, { value: 25, statName: "hp", affects: ["element:wind", "element:fire"] }],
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
            3: [{ value: 20, statName: "might", affects: "all" }, { value: 20, statName: "hp", affects: "all" }],
        },
    },
    // Nobunaga, Feitan, Machi, and Uvogin
    2040439000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 90, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Noire (Summon)
    2040424000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Nyarlathotep
    2040352000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Oceanus
    2040033000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:water", "element:light"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:water", "element:light"] }],
            4: [{ value: 70, statName: "ele atk", affects: ["element:water", "element:light"] }, { value: 25, statName: "hp", affects: ["element:water", "element:light"] }],
        },
    },
    // Odajumoki Gang
    2040113000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Odin
    2040029000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: ["element:light", "element:dark"] }],
            3: [{ value: 75, statName: "ele atk", affects: ["element:light", "element:dark"] }],
            4: [{ value: 75, statName: "ele atk", affects: ["element:light", "element:dark"] }, { value: 15, statName: "hp", affects: ["element:light", "element:dark"] }],
        },
    },
    // Orologia (Summon)
    2040433000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }, { value: 20, statName: "hp", affects: "element:dark" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:dark" }, { value: 40, statName: "hp", affects: "element:dark" }],
        },
    },
    // Owlcat
    2040366000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:wind" }, { value: 30, statName: "ca dmg", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:wind" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: "hp", affects: "element:wind" }],
            3: [{ value: 25, statName: "hp", affects: "element:wind" }],
            4: [{ value: 30, statName: "hp", affects: "element:wind" }],
        },
    },
    // Oxymoron
    2040076000: {
        main: {
            0: [{ value: 25, statName: "ele atk", affects: ["element:fire", "element:water"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:fire", "element:water"] }],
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
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Poppet Hareloom
    2040463000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }],
        },
        sub: {
            0: [{ value: 5, statName: "na dmg cap", affects: "element:dark" }, { value: 30000, statName: "na dmg supp", affects: "all" }],
            3: [{ value: 10, statName: "na dmg cap", affects: "element:dark" }, { value: 50000, statName: "na dmg supp", affects: "all" }],
        },
    },
    // Poseidon (Summon)
    2040037000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:water" }],
            3: [{ value: 25, statName: "might", affects: "element:water" }],
            4: [{ value: 40, statName: "might", affects: "element:water" }],
        },
    },
    // Poseidon, the Tide Father
    2040302000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Princess Knight
    2040303000: {
        main: {
            0: [{ value: 30, statName: "ele atk", affects: ["element:light", "element:wind"] }, { value: 10, statName: "ca dmg", affects: ["element:light", "element:wind"] }],
            3: [{ value: 50, statName: "ele atk", affects: ["element:light", "element:wind"] }, { value: 20, statName: "ca dmg", affects: ["element:light", "element:wind"] }],
        },
    },
    // Princess Long Ji
    2040340000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Proto-Joya
    2040348000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "hp", affects: "element:wind" }],
        },
    },
    // Qilin
    2040158000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "all" }, { value: 50, statName: "skill dmg", affects: "all" }],
            3: [{ value: 50, statName: "ele atk", affects: "all" }, { value: 50, statName: "skill dmg", affects: "all" }, { value: 25, statName: "skill dmg cap", affects: "all" }],
        },
    },
    // Qinglong
    2040379000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
        },
        sub: {
            5: [{ value: 20, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Queen Bee
    2040141000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Quetzalcoatl
    2040009000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:wind", "element:earth"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:wind", "element:earth"] }],
        },
    },
    // Rainy Day
    2040332000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }, { value: 10, statName: "def", affects: "element:dark" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:dark" }, { value: 20, statName: "def", affects: "element:dark" }],
        },
    },
    // Ranko Kanzaki (Summon)
    2040057000: {
        main: {
            0: [{ value: 30, statName: "ele atk", affects: "all" }],
            3: [{ value: 50, statName: "ele atk", affects: "all" }],
            4: [{ value: 66, statName: "ele atk", affects: "all" }],
        },
    },
    // Raphael (Summon)
    2040202000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:wind" }],
        },
        sub: {
            0: [{ value: 5, statName: "dmg cap", affects: "element:wind" }],
            3: [{ value: 10, statName: "dmg cap", affects: "element:wind" }],
            4: [{ value: 15, statName: "dmg cap", affects: "element:wind" }],
        },
    },
    // Red Hare
    2040361000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:fire" }, { value: 30, statName: "ca dmg", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:fire" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: "hp", affects: "element:fire" }],
            3: [{ value: 25, statName: "hp", affects: "element:fire" }],
            4: [{ value: 30, statName: "hp", affects: "element:fire" }],
        },
    },
    // Robomi Rocket
    2040081000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Rose Queen
    2040105000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Rose Queen (Summer)
    2040336000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Sagittarius
    2040031000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 60, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Sandalphon (Summon)
    2040195000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 70, statName: "ele atk", affects: "element:light" }],
        },
        sub: {
            0: [{ value: 5, statName: "hp", affects: "element:light" }],
            3: [{ value: 10, statName: "hp", affects: "element:light" }],
        },
    },
    // Sanrio Characters
    2040419000: {
        main: {
            0: [{ value: 50, statName: "might", affects: "all" }, { value: 10, statName: "cb dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "cb dmg", affects: "all" }],
        },
    },
    // Sapphire Dance: Gentiana
    2040248000: {
        main: {
            0: [{ value: 25, statName: "ele atk", affects: ["element:fire", "element:water"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:fire", "element:water"] }],
        },
    },
    // Sapphire Dance: Habotan
    2040341000: {
        main: {
            0: [{ value: 10, statName: "def", affects: "all" }, { value: 5, statName: "da", affects: "all" }],
            3: [{ value: 20, statName: "def", affects: "all" }, { value: 10, statName: "da", affects: "all" }],
        },
    },
    // Sariel (Holiday)
    2040388000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Sariel (Summon)
    2040327000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:dark" }],
        },
        sub: {
            0: [{ value: 5, statName: "dmg cap", affects: "element:dark" }],
            3: [{ value: 10, statName: "dmg cap", affects: "element:dark" }],
            4: [{ value: 15, statName: "dmg cap", affects: "element:dark" }],
        },
    },
    // Satan
    2040001000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:dark", "element:earth"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:dark", "element:earth"] }],
        },
    },
    // Satoru Gojo
    2040421000: {
        main: {
            0: [{ value: 60, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 70, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 80, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Satyr (Summer)
    2040335000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Satyr (Summon)
    2040053000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:fire" }],
            3: [{ value: 40, statName: "might", affects: "element:fire" }],
            4: [{ value: 50, statName: "might", affects: "element:fire" }],
        },
    },
    // Setekh
    2040177000: {
        main: {
            4: [{ value: 10, statName: "hp", affects: "element:wind" }],
        },
    },
    // Sethlans
    2040171000: {
        main: {
            0: [{ value: summonTurnBoost(60, 4, 100), statName: "ele atk", affects: "element:fire" }],
            3: [{ value: summonTurnBoost(80, 4, 120), statName: "ele atk", affects: "element:fire" }],
            4: [{ value: summonTurnBoost(90, 4, 130), statName: "ele atk", affects: "element:fire" }, { value: 10, statName: "hp", affects: "element:fire" }],
        },
    },
    // Shantotto II
    2040410000: {
        main: {
            0: [{ value: 50, statName: "might", affects: "all" }, { value: 10, statName: "ca dmg", affects: "all" }, { value: 10, statName: "cb dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }, { value: 10, statName: "cb dmg", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }, { value: 20, statName: "cb dmg", affects: "all" }],
        },
    },
    // Sharom
    2040232000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:dark" }],
            3: [{ value: 40, statName: "might", affects: "element:dark" }],
        },
    },
    // Shiva (Summon)
    2040185000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 160, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Shizuka, Gian, and Suneo
    2040407000: {
        main: {
            0: [{ value: 60, statName: "might", affects: "element:light" }],
            3: [{ value: 60, statName: "might", affects: "element:light" }, { value: 10, statName: "hp", affects: "element:light" }],
            4: [{ value: 60, statName: "might", affects: "element:light" }, { value: 20, statName: "hp", affects: "element:light" }],
        },
    },
    // Silver Salvation
    2040362000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "hp", affects: "element:water" }, { value: 10, statName: "def", affects: "element:water" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "hp", affects: "element:water" }, { value: 10, statName: "def", affects: "element:water" }],
        },
    },
    // Siren
    2040017000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:wind", "element:light"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:wind", "element:light"] }],
        },
    },
    // Sky Carriage SS Pew Pew
    2040343000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Sleepyhead (Summer)
    2040412000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Snapshot of Divinity
    2040396000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "ca dmg", affects: "element:water" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "ca dmg", affects: "element:water" }],
        },
    },
    // Soul Invoker
    2040436000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: "dmg supp", affects: "element:fire", mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: "dmg supp", affects: "element:fire", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Stygian Qilin
    2040450000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:dark" }],
        },
        sub: {
            5: [{ value: 20, statName: "ele atk", affects: "element:dark" }],
        },
    },
    // Super Cute Genius Alchemist
    2040211000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:dark" }],
            3: [{ value: 25, statName: "might", affects: "element:dark" }],
        },
    },
    // Super Robo Gigantes
    2040159000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Surtr
    2040338000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 80, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Swinger of the Ebony Scythe
    2040349000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:dark" }, { value: 20, statName: "def", affects: "element:dark" }],
        },
    },
    // Sylph (Summon)
    2040048000: {
        main: {
            0: [{ value: 20, statName: "might", affects: "element:fire" }],
            3: [{ value: 25, statName: "might", affects: "element:fire" }],
        },
    },
    // Sylph, Flutterspirit of Purity
    2040304000: {
        main: {
            0: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 140, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Team Chickadee
    2040339000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }, { value: 20, statName: "da", affects: "element:wind" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:wind" }, { value: 30, statName: "da", affects: "element:wind" }],
        },
    },
    // Temperance (SSR)
    2040239000: {
        sub: {
            3: [{ value: 20, statName: "hp", affects: "element:wind" }],
            4: [{ value: 30, statName: "hp", affects: "element:wind" }],
        },
    },
    // Tetragod
    2040435000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:water" }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: "dmg supp", affects: "element:water", mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: "dmg supp", affects: "element:water", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Tezcatlipoca
    2040173000: {
        main: {
            4: [{ value: 10, statName: "def", affects: "element:earth" }],
        },
    },
    // The Devil (SSR)
    2040240000: {
        main: {
            3: [{ value: 100, statName: "might", affects: "element:fire" }, { value: 10, statName: "def", affects: "all" }],
            4: [{ value: 110, statName: "might", affects: "element:fire" }, { value: 10, statName: "def", affects: "all" }],
            5: [{ value: 130, statName: "might", affects: "element:fire" }, { value: 10, statName: "def", affects: "all" }],
        },
        sub: {
            3: [{ value: 20, statName: "hp", affects: "element:fire" }],
            4: [{ value: 30, statName: "hp", affects: "element:fire" }],
        },
    },
    // The Eternal Defenders
    2040351000: {
        main: {
            0: [{ value: 50, statName: "ele atk", affects: ["element:wind", "element:dark"] }],
            3: [{ value: 70, statName: "ele atk", affects: ["element:wind", "element:dark"] }],
        },
    },
    // The Hanged Man (SSR)
    2040237000: {
        main: {
            3: [{ value: 100, statName: "might", affects: "element:earth" }, { value: 10, statName: "def", affects: "all" }],
            4: [{ value: 110, statName: "might", affects: "element:earth" }, { value: 10, statName: "def", affects: "all" }],
            5: [{ value: 130, statName: "might", affects: "element:earth" }, { value: 10, statName: "def", affects: "all" }],
        },
        sub: {
            3: [{ value: 7, statName: "elem dmg amp", affects: "element:earth" }],
            4: [{ value: 10, statName: "elem dmg amp", affects: "element:earth" }],
        },
    },
    // The Moon (SSR)
    2040243000: {
        main: {
            3: [{ value: summonTurnBoost(70, 4, 110), statName: "ele atk", affects: "element:water" }],
            4: [{ value: summonTurnBoost(80, 4, 120), statName: "ele atk", affects: "element:water" }],
            5: [{ value: summonTurnBoost(100, 4, 140), statName: "ele atk", affects: "element:water" }],
        },
        sub: {
            3: [{ value: 7, statName: "elem dmg amp", affects: "element:water" }],
            4: [{ value: 10, statName: "elem dmg amp", affects: "element:water" }],
        },
    },
    // The Star (SSR)
    2040242000: {
        sub: {
            3: [{ value: 7, statName: "elem dmg amp", affects: "element:light" }],
            4: [{ value: 10, statName: "elem dmg amp", affects: "element:light" }],
        },
    },
    // The Sun (SSR)
    2040244000: {
        sub: {
            3: [{ value: 7, statName: "elem dmg amp", affects: "element:fire" }],
            4: [{ value: 10, statName: "elem dmg amp", affects: "element:fire" }],
        },
    },
    // The Supreme Conqueror
    2040458000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "all" }],
            3: [{ value: 90, statName: "ele atk", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "all" }],
        },
    },
    // The Tower (SSR)
    2040241000: {
        sub: {
            3: [{ value: 20, statName: "hp", affects: "element:earth" }],
            4: [{ value: 30, statName: "hp", affects: "element:earth" }],
        },
    },
    // Thor
    2040188000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:light" }],
            3: [{ value: 40, statName: "might", affects: "element:light" }],
            4: [{ value: 50, statName: "might", affects: "element:light" }],
        },
    },
    // Ti Icniuhtli Xolotl
    2040124000: {
        main: {
            3: [{ value: 10, statName: "hp", affects: "all" }],
        },
    },
    // Tiamat (Summer)
    2040402000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:wind" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:wind" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:wind" }],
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
            t1: [{ value: 10, statName: "might", affects: "element:wind" }],
            t5: [{ value: 10, statName: "might", affects: "element:wind" }, { value: 10, statName: "def", affects: "element:wind" }],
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
            t4: [{ value: 160, aura: "Earth's" }, { value: 160, aura: "Mountain's" }, { value: 160, aura: "Terra's" }, { value: 30, statName: "ele atk", affects: "element:earth", mainSummonOnly: true }],
            t5: [{ value: 170, aura: "Earth's" }, { value: 170, aura: "Mountain's" }, { value: 170, aura: "Terra's" }, { value: 30, statName: "ele atk", affects: "element:earth", mainSummonOnly: true }],
        },
        sub: {
            t1: [{ value: 10, statName: "ele atk", affects: "element:earth" }, { value: 10, statName: "hp", affects: "element:earth" }],
            t5: [{ value: 20, statName: "ele atk", affects: "element:earth" }, { value: 20, statName: "hp", affects: "element:earth" }],
        },
    },
    // Treant
    2040172000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:wind" }],
        },
    },
    // Trigger of Awakening: Shinji and Rei
    2040444000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 90, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Triple Zero
    2040425000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "all" }],
            3: [{ value: 110, statName: "ele atk", affects: "all" }],
            4: [{ value: 120, statName: "ele atk", affects: "all" }],
        },
    },
    // Tsuchinoko
    2040392000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Tuna and Salmun
    2040427000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Twin Elements
    2040063000: {
        main: {
            0: [{ value: 40, statName: "hp", affects: ["element:fire", "element:water"] }, { value: 5, statName: "counter rate", affects: "all" }],
            3: [{ value: 60, statName: "hp", affects: ["element:fire", "element:water"] }, { value: 5, statName: "counter rate", affects: "all" }],
            4: [{ value: 60, statName: "hp", affects: ["element:fire", "element:water"] }, { value: 5, statName: "counter rate", affects: "all" }, { value: 60, statName: "might", affects: ["element:fire", "element:water"] }],
        },
    },
    // Typhon
    2040180000: {
        main: {
            0: [{ value: 30, statName: "might", affects: "element:dark" }],
            3: [{ value: 40, statName: "might", affects: "element:dark" }],
            4: [{ value: 50, statName: "might", affects: "element:dark" }],
        },
    },
    // Tyrannosaurus (Summer)
    2040423000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 130, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Ultra Robo Grand God Kaiser
    2040391000: {
        main: {
            0: [{ value: 10, statName: "def", affects: "element:light" }],
            3: [{ value: 15, statName: "def", affects: "element:light" }],
        },
    },
    // Unrivaled Fighter
    2040282000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Uriel (Summon)
    2040203000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:earth" }],
        },
        sub: {
            0: [{ value: 5, statName: "dmg cap", affects: "element:earth" }],
            3: [{ value: 10, statName: "dmg cap", affects: "element:earth" }],
            4: [{ value: 15, statName: "dmg cap", affects: "element:earth" }],
        },
    },
    // Urkin
    2040224000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }, { value: 10, statName: "def", affects: "all" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:fire" }, { value: 20, statName: "def", affects: "all" }],
        },
    },
    // Usopp, Chopper, Franky, Brook, and Jimbei
    2040414000: {
        main: {
            0: [{ value: 40, statName: "might", affects: "all" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
    },
    // Uta
    2040415000: {
        main: {
            0: [{ value: 50, statName: "might", affects: "all" }, { value: 10, statName: "hp", affects: "all" }, { value: 10, statName: "def", affects: "all" }],
            3: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "hp", affects: "all" }, { value: 10, statName: "def", affects: "all" }],
            4: [{ value: 50, statName: "might", affects: "all" }, { value: 20, statName: "hp", affects: "all" }, { value: 20, statName: "def", affects: "all" }],
        },
    },
    // Vane's Cooking
    2040300000: {
        main: {
            0: [{ value: 10, statName: "def", affects: "all" }],
            3: [{ value: 20, statName: "def", affects: "all" }],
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
            t4: [{ value: 160, aura: "Water's" }, { value: 160, aura: "Tsunami's" }, { value: 160, aura: "Hoarfrost's" }, { value: 30, statName: "ele atk", affects: "element:water", mainSummonOnly: true }],
            t5: [{ value: 170, aura: "Water's" }, { value: 170, aura: "Tsunami's" }, { value: 170, aura: "Hoarfrost's" }, { value: 30, statName: "ele atk", affects: "element:water", mainSummonOnly: true }],
        },
        sub: {
            t1: [{ value: 10, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "hp", affects: "element:water" }],
            t5: [{ value: 20, statName: "ele atk", affects: "element:water" }, { value: 20, statName: "hp", affects: "element:water" }],
        },
    },
    // Vepar
    2040441000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:dark" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:dark" }],
        },
        sub: {
            0: [{ value: summonHPThreshold(80, 25000), statName: "dmg supp", affects: "element:dark", mutualHighest: "summon foe hp supp" }],
            3: [{ value: summonHPThreshold(80, 50000), statName: "dmg supp", affects: "element:dark", mutualHighest: "summon foe hp supp" }],
        },
    },
    // Verona Heart
    2040175000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:water" }, { value: 10, statName: "def", affects: "element:water" }],
        },
    },
    // Versusia
    2040448000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "all" }],
            3: [{ value: 150, statName: "ele atk", affects: "all" }],
            4: [{ value: 200, statName: "ele atk", affects: "all" }],
        },
    },
    // Veselago
    2040091000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }, { value: 10, statName: "hit to def", affects: "all" }],
            3: [{ value: 40, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Virtuous Huanglong
    2040449000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:light" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:light" }],
        },
        sub: {
            5: [{ value: 20, statName: "ele atk", affects: "element:light" }],
        },
    },
    // Vohu Manah
    2040014000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 60, statName: "ele atk", affects: "element:earth" }],
        },
    },
    // Vortex Dragon
    2040004000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: ["element:light", "element:fire"] }],
            3: [{ value: 60, statName: "ele atk", affects: ["element:light", "element:fire"] }],
            4: [{ value: 80, statName: "ele atk", affects: "element:light" }, { value: 25, statName: "ca dmg", affects: "element:light" }, { value: 10, statName: "ca dmg cap", affects: "element:light" }, { value: 60, statName: "ele atk", affects: "element:fire" }, { value: 30, statName: "hp", affects: "element:fire" }],
        },
    },
    // Wamdus (Summon)
    2040413000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:water" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:water" }],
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
            0: [{ value: 100, statName: "ele atk", affects: "all" }, { value: 10000, statName: "hp (flat)", affects: "all" }],
            3: [{ value: 120, statName: "ele atk", affects: "all" }, { value: 20000, statName: "hp (flat)", affects: "all" }],
            4: [{ value: 140, statName: "ele atk", affects: "all" }, { value: 25000, statName: "hp (flat)", affects: "all" }],
        },
        sub: {
            3: [{ value: 20, aura: "Ironflame's" }, { value: 20, aura: "Oceansoul's" }, { value: 20, aura: "Lifetree's" }, { value: 20, aura: "Stormwyrm's" }, { value: 20, aura: "Knightcode's" }, { value: 20, aura: "Mistfall's" }],
            4: [{ value: 30, aura: "Ironflame's" }, { value: 30, aura: "Oceansoul's" }, { value: 30, aura: "Lifetree's" }, { value: 30, aura: "Stormwyrm's" }, { value: 30, aura: "Knightcode's" }, { value: 30, aura: "Mistfall's" }],
        },
    },
    // Wilnas (Summon)
    2040398000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 120, statName: "ele atk", affects: "element:fire" }],
            4: [{ value: 140, statName: "ele atk", affects: "element:fire" }],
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
            0: [{ value: 25, statName: "ele atk", affects: ["element:wind", "element:light"] }],
            3: [{ value: 40, statName: "ele atk", affects: ["element:wind", "element:light"] }],
        },
    },
    // Xuanwu
    2040377000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:water" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:water" }],
        },
        sub: {
            5: [{ value: 20, statName: "ele atk", affects: "element:water" }],
        },
    },
    // Yatima (Summon)
    2040417000: {
        main: {
            0: [{ value: 100, statName: "ele atk", affects: "all" }],
            3: [{ value: 120, statName: "ele atk", affects: "all" }],
            4: [{ value: 140, statName: "ele atk", affects: "all" }],
        },
    },
    // Yggdrasil (Summer)
    2040333000: {
        main: {
            0: [{ value: 80, statName: "ele atk", affects: "element:earth" }],
            3: [{ value: 100, statName: "ele atk", affects: "element:earth" }],
            4: [{ value: 110, statName: "ele atk", affects: "element:earth" }],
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
            t1: [{ value: 10, statName: "might", affects: "element:earth" }],
            t5: [{ value: 10, statName: "might", affects: "element:earth" }, { value: 10, statName: "def", affects: "element:earth" }],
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
            4: [{ value: 10, statName: "def", affects: "element:fire" }],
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
            t4: [{ value: 160, aura: "Wind's" }, { value: 160, aura: "Whirlwind's" }, { value: 160, aura: "Ventosus's" }, { value: 30, statName: "ele atk", affects: "element:wind", mainSummonOnly: true }],
            t5: [{ value: 170, aura: "Wind's" }, { value: 170, aura: "Whirlwind's" }, { value: 170, aura: "Ventosus's" }, { value: 30, statName: "ele atk", affects: "element:wind", mainSummonOnly: true }],
        },
        sub: {
            t1: [{ value: 10, statName: "ele atk", affects: "element:wind" }, { value: 10, statName: "hp", affects: "element:wind" }],
            t5: [{ value: 20, statName: "ele atk", affects: "element:wind" }, { value: 20, statName: "hp", affects: "element:wind" }],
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
            t4: [{ value: 160, aura: "Light's" }, { value: 160, aura: "Thunder's" }, { value: 160, aura: "Zion's" }, { value: 30, statName: "ele atk", affects: "element:light", mainSummonOnly: true }],
            t5: [{ value: 170, aura: "Light's" }, { value: 170, aura: "Thunder's" }, { value: 170, aura: "Zion's" }, { value: 30, statName: "ele atk", affects: "element:light", mainSummonOnly: true }],
        },
        sub: {
            t1: [{ value: 10, statName: "ele atk", affects: "element:light" }, { value: 10, statName: "hp", affects: "element:light" }],
            t5: [{ value: 20, statName: "ele atk", affects: "element:light" }, { value: 20, statName: "hp", affects: "element:light" }],
        },
    },
    // Zhuque
    2040376000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:fire" }],
            3: [{ value: 50, statName: "ele atk", affects: "element:fire" }],
        },
        sub: {
            5: [{ value: 20, statName: "ele atk", affects: "element:fire" }],
        },
    },
    // Zirnitra
    2040385000: {
        main: {
            0: [{ value: 40, statName: "ele atk", affects: "element:dark" }, { value: 20, statName: "ca dmg", affects: "all" }],
            3: [{ value: 60, statName: "ele atk", affects: "element:dark" }, { value: 30, statName: "ca dmg", affects: "all" }],
            4: [{ value: 100, statName: "ele atk", affects: "element:dark" }, { value: 30, statName: "ca dmg", affects: "all" }],
        },
        sub: {
            0: [{ value: 15, statName: "hp", affects: "element:dark" }],
            3: [{ value: 25, statName: "hp", affects: "element:dark" }],
            4: [{ value: 30, statName: "hp", affects: "element:dark" }],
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
                { value: 10, statName: "perpetuity atk", affects: "element:wind" },
                { value: 30, statName: "def", affects: "element:wind" },
                { value: 20, statName: "da", affects: "element:wind" },
                { value: 10, statName: "ta", affects: "element:wind" }
            ],
            t5: [
                { value: 10, statName: "perpetuity atk", affects: "element:wind" },
                { value: 30, statName: "def", affects: "element:wind" },
                { value: 20, statName: "da", affects: "element:wind" },
                { value: 10, statName: "ta", affects: "element:wind" },
                { value: 10, statName: "dmg cap", affects: "element:wind" }
            ]
        }
    },
    "3020074000": { sub: { 0: [{ value: 5, statName: "ta", affects: "element:earth" }] } }, // Catura (Event)
    // Ilsa (Formal): Gun- or Bow-specialty Water allies gain effects in order by how many of them are main allies.
    "3040599000": { main: { 0: alliesCountEffects({ affects: ["weapon:gun", "weapon:bow"], requires: ["element:water"] }, [
        { value: 30000, statName: "na dmg supp" },
        { value: 10, statName: "superior bonus dmg" },
        { value: 1, statName: "flurry" },
        { value: 10, statName: "dmg cap" }
    ]) } },
};

// Passive effects that unlock in order by the number of main allies matching a target ({ affects, requires }): the first
// with 1 such ally, the second with 2 and so on. Each effect goes to the matching allies.
function alliesCountEffects(target, effects) {
    return effects.map((effect, i) => ({ ...effect, ...target, requiresMainAllies: { ...target, count: i + 1 } }));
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