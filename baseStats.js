// Displayed ATK and max HP of party members, from their base stats and the equipped weapons and summons.
// Formulas: the wiki's HP page (max HP) and the damage formula page (Displayed ATK).

// The MC's ATK and HP by player rank: 1000 ATK and 600 HP at rank 1, then each step is [last rank, ATK and HP per rank].
// Rank 301 gives no HP.
const playerRankBase = { atk: 1000, hp: 600 };
const playerRankSteps = [[2, 80, 16], [100, 40, 8], [175, 20, 4], [190, 10, 2], [425, 5, 1]];
function playerRankStats(rank) {
    const result = { ...playerRankBase };
    for (let r = 2; r <= Math.min(rank, 425); r++) {
        const [, atk, hp] = playerRankSteps.find(([last]) => r <= last);
        result.atk += atk;
        result.hp += r === 301 ? 0 : hp;
    }
    return result;
}
// Weapons of a class's specialties give the MC (ATK and HP) and other characters (ATK only) 20% more. The MC's mainhand
// mastery bonus adds to this modifier. For the MC, modified values and their totals after mastery are rounded to the
// nearest whole number (e.g. a 2895 ATK mainhand with 23% gives 3561); other characters' modified values round down.
const specialtyModifier = 1.2;
// Origin classes add 50% of the ATK and HP of weapons of their specialties to the weapons themselves (based on the value
// before the specialty modifier), so every character gets it.
const originClassBonus = 0.5;

// Plus marks add to an item's own ATK and HP, so a weapon's marks get the specialty modifier too. The MC has none.
const plusMarkStats = {
    characters: { max: 300, atk: 3, hp: 1 },
    weapons: { max: 99, atk: 5, hp: 1 },
    summons: { max: 99, atk: 5, hp: 1 }
};

// A plus mark count, clamped to its item type's maximum (0 when unset or invalid).
function clampPlusMarks(value, kind) {
    const marks = Math.floor(Number(value));
    return Number.isFinite(marks) ? Math.min(plusMarkStats[kind].max, Math.max(0, marks)) : 0;
}

// The ATK and HP that plus marks add to an item.
function plusMarkBonus(value, kind) {
    const marks = clampPlusMarks(value, kind);
    return { atk: marks * plusMarkStats[kind].atk, hp: marks * plusMarkStats[kind].hp };
}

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
// { atk, hp, type, mainhand, origin } (weapon types lowercase, summons without a type; origin: a weapon of an Origin MC's
// specialties, which gets originClassBonus).
//   specialties: the character's (or MC class's) weapon types, lowercase.
//   mc: the MC gets the specialty modifier on weapon HP too, rank (player rank stats) and mastery: { atk, hp, mainhand }
//   (percentages; mainhand adds to the specialty modifier of the mainhand's ATK, and atk and hp multiply the total).
//   bonusAtk, bonusHp: flat ATK and HP from elsewhere (EMPs, Over Mastery, …), before the MC's mastery.
//   specialtyEmp: the MC's Weapon Specialty EMP percentages by weapon type, added to the specialty modifier of their ATK.
//   empAtk, empHp: flat ATK and HP from the MC's EMPs (mc-emps.js), added like bonusAtk and bonusHp.
function baseCharacterStats({ atk = 0, hp = 0, specialties = [], mc = false, rank = null, mastery = {}, specialtyEmp = {}, bonusAtk = 0, bonusHp = 0, empAtk = 0, empHp = 0, weapons = [], summons = [] }) {
    const result = { atk, hp, weaponAtk: 0, weaponHp: 0, summonAtk: 0, summonHp: 0, rankAtk: 0, rankHp: 0, bonusAtk, bonusHp, masteryAtk: 0, masteryHp: 0 };
    for (const weapon of weapons) {
        const specialty = specialties.includes(weapon.type);
        const mainhandBonus = mc && weapon.mainhand ? (mastery.mainhand ?? 0) / 100 : 0;
        const empBonus = mc && specialty ? (specialtyEmp[weapon.type] ?? 0) / 100 : 0;
        const atkModifier = (specialty ? specialtyModifier : 1) + empBonus + mainhandBonus;
        const roundModified = mc ? Math.round : Math.floor;
        result.weaponAtk += roundModified(weapon.atk * atkModifier);
        result.weaponHp += specialty && mc ? Math.round(weapon.hp * specialtyModifier) : weapon.hp;
        if (weapon.origin) {
            result.weaponAtk += Math.round(weapon.atk * originClassBonus);
            result.weaponHp += Math.round(weapon.hp * originClassBonus);
        }
    }
    for (const summon of summons) {
        result.summonAtk += summon.atk;
        result.summonHp += summon.hp;
    }
    if (mc && rank != null) {
        const rankStats = playerRankStats(rank);
        result.rankAtk = rankStats.atk;
        result.rankHp = rankStats.hp;
    }
    const totalAtk = result.atk + result.weaponAtk + result.summonAtk + result.rankAtk + bonusAtk + empAtk;
    const totalHp = result.hp + result.weaponHp + result.summonHp + result.rankHp + bonusHp + empHp;
    result.baseAtk = mc ? Math.round(totalAtk * (1 + (mastery.atk ?? 0) / 100)) : totalAtk;
    result.baseHp = mc ? Math.round(totalHp * (1 + (mastery.hp ?? 0) / 100)) : totalHp;
    result.masteryAtk = result.baseAtk - totalAtk;
    result.masteryHp = result.baseHp - totalHp;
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
    // The game rounds up; the small tolerance keeps floating point error (e.g. 59000.000000001) from adding 1.
    const scaled = Math.max(1, Math.ceil(baseHp * (1 - hpCut) * (1 + gridHp * (1 + overskill) + otherHp) - 1e-6));
    return Math.max(1, scaled + sum(MODS.hp_flat));
}

// Weapon and summon slots whose stats count toward the party's ATK and HP. The support and sub summons do not.
const statWeaponSlots = ["mh", ...Array.from({ length: 12 }, (_, i) => `wp${i + 1}`)];
const statSummonSlots = ["s-main", "s1", "s2", "s3", "s4"];

// The flat ATK and HP a weapon's awakening adds to its own stats (the base option of weaponAwakeningData entries).
function weaponAwakeningBaseStats(weapon, awk) {
    const base = weaponAwakeningData[weapon?.awakening]?.[weaponAwakeningKey(awk)]?.base;
    return { atk: base?.atk ?? 0, hp: base?.hp ?? 0 };
}

// The equipment of the current grid, for baseCharacterStats. Plus marks (teamData's <slot>Plus) and the flat stats of
// weapon awakenings are included, before the specialty modifier.
function gridEquipmentStats() {
    const itemId = slot => document.querySelector(`#${slot}`)?.dataset?.itemId;
    const equipped = (slots, data, kind) => slots.flatMap(slot => {
        const item = data?.[itemId(slot)];
        if (!item) return [];
        const uncap = teamData[`${slot}Uncap`], trans = teamData[`${slot}Trans`];
        const plus = plusMarkBonus(teamData[`${slot}Plus`], kind);
        const awakening = kind === "weapons" ? weaponAwakeningBaseStats(item, teamData[`${slot}Awk`]) : { atk: 0, hp: 0 };
        const type = item.type?.toLowerCase();
        return [{
            atk: equipmentStat(item.atk, uncap, trans) + plus.atk + awakening.atk,
            hp: equipmentStat(item.hp, uncap, trans) + plus.hp + awakening.hp,
            type,
            mainhand: slot === "mh",
            origin: kind === "weapons" && originTypes.includes(type)
        }];
    });
    // An Origin MC class's specialties.
    const job = classForId(itemId("mc"));
    const originTypes = / Origin$/.test(job?.name ?? "") ? (job.weapons ?? []).map(type => String(type).toLowerCase()) : [];
    return { weapons: equipped(statWeaponSlots, weapons, "weapons"), summons: equipped(statSummonSlots, summons, "summons") };
}

// The MC's mastery modifiers to base ATK and HP (masteryBonuses, verifier/mc-classes.js) for their class and mainhand.
function mcMasteryModifiers(className, mainhandType) {
    if (typeof masteryBonuses !== "function") return {};
    const bonuses = masteryBonuses(className, mainhandType);
    return { atk: bonuses[MASTERY.atk] ?? 0, hp: bonuses[MASTERY.hp] ?? 0, mainhand: bonuses[MASTERY.mainhand_atk] ?? 0 };
}

// Bonus ATK and HP of a main ally (gridStatsBonusAtk and gridStatsBonusHp, main.js).
function gridBonusStats(charSlot) {
    return {
        bonusAtk: typeof gridStatsBonusAtk === "undefined" ? 0 : gridStatsBonusAtk[charSlot] ?? 0,
        bonusHp: typeof gridStatsBonusHp === "undefined" ? 0 : gridStatsBonusHp[charSlot] ?? 0
    };
}

// Base ATK and HP of a party member (mc or char1–char8) in the current grid, or null when the slot is empty. Characters
// add their awakening's flat ATK and HP (characterAwakening, skillData.js).
function gridCharacterBaseStats(charSlot) {
    const id = document.querySelector(`#${charSlot}`)?.dataset?.itemId;
    if (!id) return null;
    const equipment = gridEquipmentStats();
    const bonus = gridBonusStats(charSlot);
    // The MC's EMPs (mc-emps.js) for their class; Total Party HP also reaches every ally.
    const mcId = document.querySelector("#mc")?.dataset?.itemId;
    const mcName = mcId ? classForId(mcId)?.name ?? teamData.mc : null;
    const emps = mcName && typeof mcEmpBonuses === "function" ? mcEmpBonuses(mcName) : { atk: 0, hp: 0, partyHp: 0 };
    if (charSlot === "mc") {
        const job = classForId(id);
        const mainhandType = equipment.weapons.find(weapon => weapon.mainhand)?.type ?? null;
        return baseCharacterStats({
            specialties: (job?.weapons ?? []).map(type => String(type).toLowerCase()),
            mc: true,
            rank: typeof playerRank === "function" ? playerRank() : null,
            mastery: mcMasteryModifiers(job?.name ?? teamData.mc, mainhandType),
            specialtyEmp: typeof mcEmpSpecialty === "function" ? mcEmpSpecialty(mcName, job?.weapons ?? []) : {},
            empAtk: emps.atk,
            empHp: emps.hp + emps.partyHp,
            ...bonus,
            ...equipment
        });
    }
    const char = characters?.[id];
    if (!char) return null;
    const uncap = teamData[`${charSlot}Uncap`], trans = teamData[`${charSlot}Trans`];
    const plus = plusMarkBonus(teamData[`${charSlot}Plus`], "characters");
    const awakening = characterAwakening(teamData[`${charSlot}Awk`]);
    const result = baseCharacterStats({
        atk: characterStat(char.atk, uncap, trans) + plus.atk + awakening.atk,
        hp: characterStat(char.hp, uncap, trans) + plus.hp + awakening.hp,
        specialties: (char.weapon ?? []).map(type => String(type).toLowerCase()),
        empHp: emps.partyHp,
        ...bonus,
        ...equipment
    });
    result.awakeningAtk = awakening.atk;
    result.awakeningHp = awakening.hp;
    return result;
}
