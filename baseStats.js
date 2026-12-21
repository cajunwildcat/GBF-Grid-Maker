// Displayed ATK and max HP of party members, from their base stats and the equipped weapons and summons.
// Formulas: the wiki's HP page (max HP) and the damage formula page (Displayed ATK).

// MC ATK and HP from player rank. TODO: fill in the values by rank.
const playerRankStats = { atk: 0, hp: 0 };
// Weapons of a class's specialties give the MC (ATK and HP) and other characters (ATK only) 20% more, rounded down.
const specialtyModifier = 1.2;
// Origin classes add 50% of a specialty weapon's ATK and HP (before the specialty modifier).
const originClassBonus = 0.5;

// Weapon and summon stat arrays hold the level 1, 3★ (max level), 4★, 5★ and 5th transcendence stage values; missing
// values are 0 or null. Stars 0–2 are interpolated between level 1 and 3★ (SSR levels 40, 60 and 80 of 100), and
// transcendence stages t1–t4 between 5★ and t5.
const belowMaxLevelFractions = { 0: 39 / 99, 1: 59 / 99, 2: 79 / 99 };
const transcendenceStage = trans => Number(String(trans ?? "").match(/^t([1-5])$/)?.[1] ?? 5);
const knownStat = value => typeof value === "number" && value > 0;

// The highest known value at or below an index of a stat array.
function statAtOrBelow(values, index) {
    for (let i = Math.min(index, values.length - 1); i >= 0; i--) {
        if (knownStat(values[i])) return values[i];
    }
    return 0;
}

// An equipment stat (weapon or summon ATK or HP) at an uncap: 0–5 stars, or 6 with a transcendence stage (t1–t5).
function equipmentStat(values, uncap, trans) {
    if (!Array.isArray(values)) return 0;
    const stars = Number(uncap ?? 5);
    if (stars >= 6 || trans) {
        const base = statAtOrBelow(values, 3);
        if (!knownStat(values[4])) return base;
        return Math.floor(base + (values[4] - base) * transcendenceStage(trans) / 5);
    }
    if (stars >= 3) return statAtOrBelow(values, Math.min(stars, 5) - 2);
    const low = statAtOrBelow(values, 0);
    if (!knownStat(values[1])) return low;
    return Math.floor(low + (values[1] - low) * belowMaxLevelFractions[Math.max(0, stars)]);
}

// A character stat: [max level, final uncap (5★), 5th transcendence stage]. Transcendence stages t1–t4 are interpolated
// between 5★ and t5.
function characterStat(values, uncap, trans) {
    if (!Array.isArray(values)) return 0;
    const stars = Number(uncap ?? 4);
    if (stars >= 6 || trans) {
        const base = statAtOrBelow(values, 1);
        if (!knownStat(values[2])) return base;
        return Math.floor(base + (values[2] - base) * transcendenceStage(trans) / 5);
    }
    return statAtOrBelow(values, stars >= 5 ? 1 : 0);
}

// Base ATK and HP: the character's own stats plus every equipped weapon and summon. equipment entries are
// { atk, hp, type } (weapon types lowercase, summons without a type).
//   specialties: the character's (or MC class's) weapon types, lowercase.
//   mc: the MC gets the specialty modifier on weapon HP too, player rank stats and, for Origin classes, their bonus.
function baseCharacterStats({ atk = 0, hp = 0, specialties = [], mc = false, origin = false, weapons = [], summons = [] }) {
    const result = { atk, hp, weaponAtk: 0, weaponHp: 0, summonAtk: 0, summonHp: 0, rankAtk: 0, rankHp: 0 };
    for (const weapon of weapons) {
        const specialty = specialties.includes(weapon.type);
        const bonus = specialty && origin ? originClassBonus : 0;
        result.weaponAtk += specialty ? Math.floor(weapon.atk * (specialtyModifier + bonus)) : weapon.atk;
        result.weaponHp += specialty && mc ? Math.floor(weapon.hp * (specialtyModifier + bonus)) : weapon.hp;
    }
    for (const summon of summons) {
        result.summonAtk += summon.atk;
        result.summonHp += summon.hp;
    }
    if (mc) {
        result.rankAtk = playerRankStats.atk;
        result.rankHp = playerRankStats.hp;
    }
    result.baseAtk = result.atk + result.weaponAtk + result.summonAtk + result.rankAtk;
    result.baseHp = result.hp + result.weaponHp + result.summonHp + result.rankHp;
    return result;
}

// Max HP from base HP and calculated stats (calcCharStats): grid HP is boosted by the HP overskill, summon and character
// HP boosts ("Other") add to it, grid HP cut (capped by gridSkillCaps) lowers it and flat HP boosts are added last.
//   Max(1, Max(1, Base HP × (1 - HP cut) × (1 + Grid HP × (1 + Overskill) + Other)) + Fixed HP)
function maxHp(baseHp, stats) {
    const sum = (statName, frames) => stats.filter(s => s.statName === statName && (!frames || frames(s.frame)))
        .reduce((total, s) => total + s.value, 0);
    const isGrid = frame => !uncappedFrames.has(frame);
    const gridHp = sum(MODS.hp, isGrid) / 100;
    const otherHp = sum(MODS.hp, frame => uncappedFrames.has(frame)) / 100;
    const overskill = sum(MODS.overskill_hp) / 100;
    const hpCut = Math.min(1, sum(MODS.hp_cut) / 100);
    const scaled = Math.max(1, Math.floor(baseHp * (1 - hpCut) * (1 + gridHp * (1 + overskill) + otherHp)));
    return Math.max(1, scaled + sum(MODS.hp_flat));
}

// Weapon and summon slots whose stats count toward the party's ATK and HP. The support summon does not.
const statWeaponSlots = ["mh", ...Array.from({ length: 12 }, (_, i) => `wp${i + 1}`)];
const statSummonSlots = ["s-main", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2"];

// The equipment of the current grid, for baseCharacterStats.
function gridEquipmentStats() {
    const itemId = slot => document.querySelector(`#${slot}`)?.dataset?.itemId;
    const equipped = (slots, data) => slots.flatMap(slot => {
        const item = data?.[itemId(slot)];
        if (!item) return [];
        const uncap = teamData[`${slot}Uncap`], trans = teamData[`${slot}Trans`];
        return [{ atk: equipmentStat(item.atk, uncap, trans), hp: equipmentStat(item.hp, uncap, trans), type: item.type?.toLowerCase() }];
    });
    return { weapons: equipped(statWeaponSlots, weapons), summons: equipped(statSummonSlots, summons) };
}

// Base ATK and HP of a party member (mc or char1–char8) in the current grid, or null when the slot is empty.
function gridCharacterBaseStats(charSlot) {
    const id = document.querySelector(`#${charSlot}`)?.dataset?.itemId;
    if (!id) return null;
    const equipment = gridEquipmentStats();
    if (charSlot === "mc") {
        const job = classes?.[id];
        return baseCharacterStats({
            specialties: (job?.weapons ?? []).map(type => String(type).toLowerCase()),
            mc: true,
            origin: / Origin$/.test(job?.name ?? ""),
            ...equipment
        });
    }
    const char = characters?.[id];
    if (!char) return null;
    const uncap = teamData[`${charSlot}Uncap`], trans = teamData[`${charSlot}Trans`];
    return baseCharacterStats({
        atk: characterStat(char.atk, uncap, trans),
        hp: characterStat(char.hp, uncap, trans),
        specialties: (char.weapon ?? []).map(type => String(type).toLowerCase()),
        ...equipment
    });
}
