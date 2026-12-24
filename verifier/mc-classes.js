// Class mastery bonuses (the wiki's Class List): every class at max level gives the MC its bonus whatever their current
// class, as chosen in the verifier's settings (shared with the Grid Maker, which also loads this file). mastery holds:
//   - ATK, HP and mainhand ATK (MASTERY.atk, .hp, .mainhand_atk): modifiers to the MC's base ATK and HP (baseStats.js).
//     Mainhand ATK adds to the mainhand's proficiency bonus.
//   - mods (MODS), added to the MC's other sources of that mod by the grid stats (frame "mastery").
//   - other bonuses (MASTERY), which nothing calculates.
// masteryNonRowV bonuses apply only while the current class is not Row V, and masteryWeapon bonuses only while the mainhand
// is that weapon type. ex marks EX I and EX II classes, whose rows are their Row I/II equivalents.
const MASTERY = {
    atk: "mastery atk",
    hp: "mastery hp",
    mainhand_atk: "mastery mainhand atk",
    def_full_hp: "mastery def at full hp",
    healing: "mastery healing",
    debuff_success: "mastery debuff success",
    inhibit_od: "mastery inhibit overdrive",
    dodge: "mastery dodge",
    od_dmg_cut: "mastery overdrive dmg cut",
    charge_speed: "mastery charge speed"
};

// Display names of mastery bonuses, with a % unless noted.
const MASTERY_LABELS = {
    [MASTERY.atk]: "ATK",
    [MASTERY.hp]: "HP",
    [MASTERY.mainhand_atk]: "Mainhand ATK",
    [MASTERY.def_full_hp]: "DEF at full HP",
    [MASTERY.healing]: "Healing",
    [MASTERY.debuff_success]: "Debuff success rate",
    [MASTERY.inhibit_od]: "Inhibit overdrive",
    [MASTERY.dodge]: "Dodge",
    [MASTERY.od_dmg_cut]: "DMG cut from foes in overdrive",
    [MASTERY.charge_speed]: { label: "Charge bar speed (one-foe attacks)", unit: "" },
    [MODS.def]: "DEF",
    [MODS.heal_cap]: "Healing cap",
    [MODS.debuff_res]: "Debuff resistance",
    [MODS.da]: "DA",
    [MODS.ta]: "TA",
    [MODS.skill_dmg]: "Skill DMG",
    [MODS.skill_dmg_cap]: "Skill DMG cap",
    [MODS.dmg_cap]: "DMG cap",
    [MODS.na_dmg_amp]: "Normal attack DMG amplify"
};

const MCCLASS = {
    "Non MC": {},
    "Fighter Origin": {
        row: 1,
        mastery: { [MASTERY.atk]: 3, [MASTERY.hp]: 2 },
        mods: {
            [MODS.dmg_cap]: 25,
            [MODS.passive_ca_dmg]: 10,
        },
    },
    "Lancer Origin": {
        row: 1,
        mastery: { [MODS.da]: 3, [MODS.ta]: 2 },
        mods: {
            [MODS.skill_dmg]: 40,
            [MODS.skill_dmg_cap]: 20,
        },
    },
    "Wizard Origin": {
        row: 1,
        mastery: { [MASTERY.atk]: 2, [MODS.skill_dmg]: 3 },
        mods: {
            [MODS.skill_dmg]: 50,
            [MODS.skill_dmg_cap]: 30,
        },
    },
    "Ranger Origin": {
        row: 1,
        mastery: { [MODS.skill_dmg]: 2, [MASTERY.debuff_success]: 1 },
        mods: {
            [MODS.skill_dmg]: 40,
            [MODS.skill_dmg_cap]: 30,
        },
    },
    Fighter: {
        row: 1,
        mastery: { [MASTERY.atk]: 1 },
        mods: {},
    },
    Knight: {
        row: 1,
        mastery: { [MODS.def]: 1 },
        mods: {},
    },
    Priest: {
        row: 1,
        mastery: { [MASTERY.healing]: 1 },
        mods: {},
    },
    Wizard: {
        row: 1,
        mastery: { [MODS.skill_dmg]: 3 },
        mods: {
            [MODS.skill_dmg]: 30,
        },
    },
    Thief: {
        row: 1,
        mastery: { [MASTERY.inhibit_od]: 1 },
        mods: {},
    },
    Enhancer: {
        row: 1,
        mastery: { [MODS.debuff_res]: 3 },
        mods: {},
    },
    Grappler: {
        row: 1,
        mastery: { [MASTERY.hp]: 1 },
        mods: {
            [MODS.normal_might]: 5,
        },
    },
    Ranger: {
        row: 1,
        mastery: { [MASTERY.debuff_success]: 1 },
        mods: {
            [MODS.skill_dmg]: 5,
        },
    },
    Harpist: {
        row: 1,
        mastery: { [MODS.def]: 1 },
        mods: {},
    },
    Lancer: {
        row: 1,
        mastery: { [MASTERY.hp]: 1 },
        mods: {},
    },
    Warrior: {
        row: 2,
        mastery: { [MASTERY.atk]: 2 },
        mods: {},
    },
    Sentinel: {
        row: 2,
        mastery: { [MODS.def]: 2 },
        mods: {},
    },
    Cleric: {
        row: 2,
        mastery: { [MASTERY.healing]: 2 },
        mods: {},
    },
    Sorcerer: {
        row: 2,
        mastery: { [MODS.skill_dmg]: 5 },
        mods: {
            [MODS.skill_dmg]: 35,
        },
    },
    Raider: {
        row: 2,
        mastery: { [MASTERY.inhibit_od]: 2 },
        mods: {},
    },
    "Arcana Dueler": {
        row: 2,
        mastery: { [MODS.debuff_res]: 5 },
        mods: {},
    },
    "Kung Fu Artist": {
        row: 2,
        mastery: { [MASTERY.hp]: 2 },
        mods: {
            [MODS.normal_might]: 5,
        },
    },
    Archer: {
        row: 2,
        mastery: { [MASTERY.debuff_success]: 2 },
        mods: {
            [MODS.skill_dmg]: 10,
        },
    },
    Bard: {
        row: 2,
        mastery: { [MODS.def]: 2 },
        mods: {},
    },
    Dragoon: {
        row: 2,
        mastery: { [MASTERY.hp]: 2 },
        mods: {},
    },
    "Weapon Master": {
        row: 3,
        mastery: { [MASTERY.atk]: 3 },
        mods: {},
    },
    "Holy Saber": {
        row: 3,
        mastery: { [MODS.def]: 3 },
        mods: {},
    },
    Bishop: {
        row: 3,
        mastery: { [MASTERY.healing]: 3 },
        mods: {},
    },
    Hermit: {
        row: 3,
        mastery: { [MODS.skill_dmg]: 7 },
        mods: {
            [MODS.skill_dmg]: 40,
        },
    },
    Hawkeye: {
        row: 3,
        mastery: { [MASTERY.inhibit_od]: 3 },
        mods: {},
    },
    "Dark Fencer": {
        row: 3,
        mastery: { [MODS.debuff_res]: 7 },
        mods: {},
    },
    Ogre: {
        row: 3,
        mastery: { [MASTERY.hp]: 3 },
        mods: {
            [MODS.normal_might]: 5,
        },
    },
    Sidewinder: {
        row: 3,
        mastery: { [MASTERY.debuff_success]: 3 },
        mods: {
            [MODS.skill_dmg]: 15,
        },
    },
    Superstar: {
        row: 3,
        mastery: { [MODS.def]: 3 },
        mods: {},
    },
    Valkyrie: {
        row: 3,
        mastery: { [MASTERY.hp]: 3 },
        mods: {},
    },
    Gladiator: {
        row: 3,
        mastery: { [MODS.da]: 2 },
        mods: {},
    },
    Berserker: {
        row: 4,
        mastery: { [MASTERY.atk]: 2, [MASTERY.hp]: 1 },
        mods: {
            [MODS.dmg_cap]: 22,
            [MODS.passive_ca_dmg]: 7,
        },
    },
    Spartan: {
        row: 4,
        mastery: { [MODS.def]: 1, [MASTERY.hp]: 1 },
        mods: {
            [MODS.dmg_cap]: 12,
        },
    },
    Sage: {
        row: 4,
        mastery: { [MASTERY.healing]: 2, [MODS.debuff_res]: 1 },
        mods: {
            [MODS.dmg_cap]: 12,
        },
    },
    Warlock: {
        row: 4,
        mastery: { [MASTERY.atk]: 1, [MODS.skill_dmg]: 2 },
        mods: {
            [MODS.skill_dmg]: 68,
            [MODS.skill_dmg_cap]: 55,
        },
    },
    "Bandit Tycoon": {
        row: 4,
        mastery: { [MASTERY.atk]: 1, [MASTERY.inhibit_od]: 1 },
        mods: {
            [MODS.na_dmg_cap]: 5,
            [MODS.passive_ca_dmg]: 12,
        },
    },
    "Chaos Ruler": {
        row: 4,
        mastery: { [MODS.debuff_res]: 1, [MASTERY.debuff_success]: 1 },
        mods: {
            [MODS.skill_dmg_cap]: 5,
        },
    },
    Luchador: {
        row: 4,
        mastery: { [MASTERY.atk]: 1, [MASTERY.hp]: 1 },
        mods: {
            [MODS.normal_might]: 5,
            [MODS.passive_ca_dmg]: 7,
            [MODS.ca_dmg_cap]: 5,
        },
    },
    Nighthound: {
        row: 4,
        mastery: { [MODS.skill_dmg]: 1, [MASTERY.dodge]: 1 },
        mods: {
            [MODS.dmg_cap]: 12,
            [MODS.skill_dmg]: 32,
            [MODS.skill_dmg_cap]: 20,
        },
    },
    Elysian: {
        row: 4,
        mastery: { [MASTERY.od_dmg_cut]: 1, [MASTERY.healing]: 1 },
        mods: {
            [MODS.dmg_cap]: 12,
        },
    },
    Apsaras: {
        row: 4,
        mastery: { [MASTERY.inhibit_od]: 1, [MODS.da]: 1 },
        mods: {
            [MODS.skill_dmg]: 32,
            [MODS.skill_dmg_cap]: 15,
        },
    },
    Chrysaor: {
        row: 4,
        mastery: { [MODS.ta]: 1 },
        mods: {
            [MODS.passive_ca_dmg]: 12,
            [MODS.ca_dmg_cap]: 15,
        },
    },
    Lumberjack: {
        row: 4,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "axe",
        mods: {
            [MODS.dmg_cap]: 12,
            [MODS.skill_dmg_cap]: 40,
            [MODS.passive_ca_dmg]: 10,
        },
    },
    Cavalier: {
        row: 4,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "spear",
        mods: {
            [MODS.dmg_cap]: 12,
        },
    },
    Monk: {
        row: 4,
        mastery: { [MODS.skill_dmg_cap]: 3 },
        mods: {
            [MODS.skill_dmg_cap]: 42,
            [MODS.passive_ca_dmg]: 15,
        },
    },
    "Robin Hood": {
        row: 4,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "bow",
        mods: {
            [MODS.skill_dmg_cap]: 32,
            [MODS.passive_ca_dmg]: 15,
        },
    },
    "Relic Buster": {
        row: 4,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "sabre",
        mods: {
            [MODS.na_dmg_amp]: 30,
            [MODS.passive_ca_dmg]: 12,
            [MODS.ca_dmg_cap]: 5,
        },
    },
    Yamato: {
        row: 4,
        mastery: { [MASTERY.atk]: 1, [MODS.skill_dmg_cap]: 2 },
        mods: {
            [MODS.skill_dmg]: 30,
            [MODS.skill_dmg_cap]: 8,
            [MODS.passive_ca_dmg]: 12,
            [MODS.ca_dmg_cap]: 5,
        },
    },
    Shieldsworn: {
        row: 4,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "axe",
        mods: {
            [MODS.na_dmg_cap]: 5,
        },
    },
    Viking: {
        row: 5,
        mastery: { [MODS.dmg_cap]: 3 },
        masteryNonRowV: true,
        mods: {
            [MODS.na_dmg_supp]: 30000,
        },
    },
    Paladin: {
        row: 5,
        mastery: { [MODS.def]: 5 },
        masteryNonRowV: true,
        mods: {},
    },
    Iatromantis: {
        row: 5,
        mastery: { [MODS.heal_cap]: 3 },
        masteryNonRowV: true,
        mods: {},
    },
    Manadiver: {
        row: 5,
        mastery: { [MODS.skill_dmg]: 3 },
        masteryNonRowV: true,
        mods: {
            [MODS.skill_dmg]: 50,
            [MODS.skill_dmg_cap]: 20,
        },
    },
    "Street King": {
        row: 5,
        mastery: { [MODS.na_dmg_amp]: 3 },
        masteryNonRowV: true,
        mods: {
            [MODS.skill_dmg]: 25,
        },
    },
    Onmyoji: {
        row: 5,
        mastery: { [MASTERY.debuff_success]: 3 },
        masteryNonRowV: true,
        mods: {
            [MODS.skill_dmg]: 20,
        },
    },
    Sumaibito: {
        row: 5,
        mastery: { [MODS.debuff_res]: 3 },
        mods: {
            [MODS.dmg_cap]: 10,
            [MODS.na_dmg_amp]: 10,
        },
    },
    Boogeyman: {
        row: 5,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "gun",
        mods: {
            [MODS.skill_dmg]: 10,
        },
    },
    Mariachi: {
        row: 5,
        mastery: { [MASTERY.hp]: 3 },
        mods: {},
    },
    Alchemist: {
        row: 1,
        ex: 1,
        mastery: { [MASTERY.healing]: 5 },
        mods: {},
    },
    Ninja: {
        row: 1,
        ex: 1,
        mastery: { [MODS.skill_dmg]: 5 },
        mods: {},
    },
    Samurai: {
        row: 1,
        ex: 1,
        mastery: { [MASTERY.atk]: 5 },
        mods: {},
    },
    "Sword Master": {
        row: 1,
        ex: 1,
        mastery: { [MASTERY.atk]: 2 },
        mods: {},
    },
    Gunslinger: {
        row: 1,
        ex: 1,
        mastery: { [MASTERY.dodge]: 1 },
        mods: {},
    },
    Mystic: {
        row: 1,
        ex: 1,
        mastery: { [MASTERY.charge_speed]: 1 },
        mods: {},
    },
    Assassin: {
        row: 1,
        ex: 1,
        mastery: { [MODS.da]: 1 },
        mods: {},
    },
    "Drum Master": {
        row: 1,
        ex: 1,
        mastery: { [MODS.ta]: 1 },
        mods: {},
    },
    Dancer: {
        row: 1,
        ex: 1,
        mastery: { [MASTERY.dodge]: 1 },
        mods: {},
    },
    Mechanic: {
        row: 1,
        ex: 1,
        mastery: { [MODS.dmg_cap]: 1 },
        mods: {},
    },
    Doctor: {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.def_full_hp]: 3 },
        mods: {
            [MODS.passive_ca_dmg]: 12,
            [MODS.ca_dmg_cap]: 5,
        },
    },
    Runeslayer: {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "melee",
        mods: {
            [MODS.skill_dmg]: 12,
            [MODS.skill_dmg_cap]: 5,
        },
    },
    Kengo: {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "katana",
        mods: {
            [MODS.passive_ca_dmg]: 19,
            [MODS.ca_dmg_cap]: 5,
        },
    },
    Glorybringer: {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "sabre",
        mods: {
            [MODS.na_dmg_cap]: 5,
            [MODS.passive_ca_dmg]: 12,
        },
    },
    Soldier: {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "gun",
        mods: {
            [MODS.na_dmg_cap]: 25,
            [MODS.skill_dmg]: 12,
            [MODS.skill_dmg_cap]: 10,
        },
    },
    Nekomancer: {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "staff",
        mods: {
            [MODS.dmg_cap]: 12,
            [MODS.passive_ca_dmg]: 7,
        },
    },
    Tormentor: {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "dagger",
        mods: {
            [MODS.dmg_cap]: 12,
        },
    },
    "Rising Force": {
        row: 2,
        ex: 2,
        mastery: { [MASTERY.mainhand_atk]: 3 },
        masteryWeapon: "harp",
        mods: {
            [MODS.passive_ca_dmg]: 12,
            [MODS.ca_dmg_cap]: 15,
            [MODS.perpetuity]: 10,
        },
    },
    Masquerade: {
        row: 2,
        ex: 2,
        mastery: { [MODS.ta]: 1 },
        mods: {
            [MODS.na_dmg_cap]: 5,
            [MODS.skill_dmg]: 32,
            [MODS.skill_dmg_cap]: 10,
        },
    },
};

// Classes are mastered unless unchecked in the verifier's settings; the unchecked ones are saved in localStorage.
const unmasteredStorageKey = "unmastered-classes";
const masteryStorage = typeof localStorage === "undefined" ? null : localStorage;

function unmasteredClasses() {
    try {
        return new Set(JSON.parse(masteryStorage?.getItem(unmasteredStorageKey) ?? "[]"));
    } catch {
        return new Set();
    }
}

function classMastered(name) {
    return !unmasteredClasses().has(name);
}

function setClassMastered(name, mastered) {
    const unmastered = unmasteredClasses();
    if (mastered) unmastered.delete(name);
    else unmastered.add(name);
    masteryStorage?.setItem(unmasteredStorageKey, JSON.stringify([...unmastered]));
}

// The summed mastery bonuses of every mastered class for an MC of mcClass whose mainhand is mainhandType (lowercase).
function masteryBonuses(mcClass, mainhandType = null) {
    const row = MCCLASS[mcClass]?.row;
    const unmastered = unmasteredClasses();
    const totals = {};
    for (const [name, cls] of Object.entries(MCCLASS)) {
        if (!cls.mastery || unmastered.has(name)) continue;
        if (cls.masteryNonRowV && row >= 5) continue;
        if (cls.masteryWeapon && cls.masteryWeapon !== mainhandType) continue;
        for (const [stat, value] of Object.entries(cls.mastery)) totals[stat] = (totals[stat] ?? 0) + value;
    }
    return totals;
}

// The player rank (1–425), set in the verifier's settings and saved in localStorage. The MC gains ATK and HP by rank
// (playerRankStats, baseStats.js).
const playerRankStorageKey = "player-rank";
const maxPlayerRank = 425;

function playerRank() {
    const rank = Number(masteryStorage?.getItem(playerRankStorageKey));
    return Number.isInteger(rank) && rank >= 1 && rank <= maxPlayerRank ? rank : maxPlayerRank;
}

function setPlayerRank(rank) {
    masteryStorage?.setItem(playerRankStorageKey, String(rank));
}

// Wonders set in the verifier's settings. Its wonder inputs save their state in localStorage as JSON under these keys.
// Perpetuity wonders (10% HP and 10 Perpetuity) each apply to a group of characters: the Eternal wonder to the Eternals,
// the Zodiac wonder to the Zodiacs (12generals) and the Letters wonder to Lyria and the original crew (any version).
const perpWonders = {
    eternal: { key: "eternal-wonder", applies: character => characterSeries(character).includes("eternals") },
    zodiac: { key: "zodiac-wonder", applies: character => characterSeries(character).includes("12generals") },
    letters: { key: "letters-wonder", applies: character => ["Lyria", "Katalina", "Rackam", "Io", "Eugen", "Rosetta"].includes(character?.name) }
};
// HP ring wonders by element: the HP of that element's HP Arcarum summon at max uncap (hpRingWonderStats, calcData.js).
// Only the available rings are listed; the others are disabled in the settings.
const hpRingWonderElements = ["fire", "water", "wind", "dark"];
const hpRingWonderKey = element => `${element}-hp-ring`;
const wonderStorageKeys = [...Object.values(perpWonders).map(wonder => wonder.key), ...hpRingWonderElements.map(hpRingWonderKey)];

function characterSeries(character) {
    return String(character?.series ?? "").split(",").map(series => series.trim().toLowerCase());
}

function wonderEnabled(key) {
    try {
        return JSON.parse(masteryStorage?.getItem(key) ?? "false") === true;
    } catch {
        return false;
    }
}

// Whether an enabled Perpetuity wonder applies to the character (an entry of the item data's characters).
function perpWonderApplies(character) {
    return Object.values(perpWonders).some(wonder => wonderEnabled(wonder.key) && wonder.applies(character));
}

// The elements whose HP ring wonder is enabled.
function hpRingWonders() {
    return hpRingWonderElements.filter(element => wonderEnabled(hpRingWonderKey(element)));
}

// Mastery bonuses that are modifiers to the MC's base ATK and HP rather than mods.
const masteryBaseStats = new Set([MASTERY.atk, MASTERY.hp, MASTERY.mainhand_atk]);
