// Displayed ATK and max HP (baseStats.js), and the MODS names used by the grid stats.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createContext() {
    const context = vm.createContext({ console, document: { querySelector: () => null } });
    for (const file of ["mods.js", "skillData.js", "calcData.js", "baseStats.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    // main.js's class lookup, by key only.
    vm.runInContext("var classForId = id => typeof classes === 'undefined' ? undefined : classes[id];", context);
    return { run: source => vm.runInContext(source, context), context };
}

test("weapon and summon stats follow the uncap, interpolating levels below 3★ and transcendence stages", () => {
    const { run } = createContext();
    const atk = "[380, 2160, 3050, 3495, 3940]";
    assert.equal(run(`equipmentStat(${atk}, 3)`), 2160);
    assert.equal(run(`equipmentStat(${atk}, 4)`), 3050);
    assert.equal(run(`equipmentStat(${atk}, 5)`), 3495);
    assert.equal(run(`equipmentStat(${atk}, 6, "t5")`), 3940);
    assert.equal(run(`equipmentStat(${atk}, 6, "t2")`), Math.floor(3495 + (3940 - 3495) * 2 / 5));
    assert.equal(run(`equipmentStat(${atk}, 0)`), Math.floor(380 + (2160 - 380) * 39 / 99));
    // Missing values (0 or null) fall back to the highest known lower uncap.
    assert.equal(run("equipmentStat([290, 1750, 0, 0, 0], 5)"), 1750);
    assert.equal(run("equipmentStat([55, 385, null, null, null], 6, 't5')"), 385);
});

test("character stats use max level, final uncap and transcendence values", () => {
    const { run } = createContext();
    const atk = "[8911, 10411, 11911]";
    assert.equal(run(`characterStat(${atk}, 4)`), 8911);
    assert.equal(run(`characterStat(${atk}, 5)`), 10411);
    assert.equal(run(`characterStat(${atk}, 6, "t5")`), 11911);
    assert.equal(run(`characterStat(${atk}, 6, "t1")`), 10411 + 300);
    assert.equal(run("characterStat([3920, null, null], 5)"), 3920);
});

test("specialty weapons give 1.2× ATK to everyone but 1.2× HP only to the MC", () => {
    const { run } = createContext();
    const equipment = `weapons: [{ atk: 1001, hp: 101, type: "sabre" }, { atk: 500, hp: 50, type: "gun" }], summons: [{ atk: 300, hp: 30 }]`;
    const char = JSON.parse(run(`JSON.stringify(baseCharacterStats({ atk: 7000, hp: 1500, specialties: ["sabre"], ${equipment} }))`));
    assert.equal(char.weaponAtk, Math.floor(1001 * 1.2) + 500);
    assert.equal(char.weaponHp, 101 + 50);
    assert.equal(char.baseAtk, 7000 + 1201 + 500 + 300);
    assert.equal(char.baseHp, 1500 + 151 + 30);
    const mc = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["sabre"], mc: true, ${equipment} }))`));
    assert.equal(mc.weaponHp, Math.floor(101 * 1.2) + 50);
    assert.equal(mc.baseAtk, 1201 + 500 + 300);
});

test("Origin classes add 50% of their specialty weapons' ATK and HP to the weapons, for every character", () => {
    const { run } = createContext();
    const weapons = `weapons: [{ atk: 1000, hp: 100, type: "sabre", origin: true }]`;
    const mc = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["sabre"], mc: true, ${weapons} }))`));
    assert.equal(mc.weaponAtk, 1000 + 200 + 500);
    assert.equal(mc.weaponHp, 100 + 20 + 50);
    const ally = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["gun"], ${weapons} }))`));
    assert.equal(ally.weaponAtk, 1000 + 500);
    assert.equal(ally.weaponHp, 100 + 50);
});

test("the MC gains ATK and HP by player rank, and mastery modifies their mainhand ATK and base ATK and HP", () => {
    const { run } = createContext();
    const rank = r => JSON.parse(run(`JSON.stringify(playerRankStats(${r}))`));
    assert.deepEqual(rank(1), { atk: 1000, hp: 600 });
    assert.deepEqual(rank(2), { atk: 1080, hp: 616 });
    assert.deepEqual(rank(100), { atk: 5000, hp: 1400 });
    assert.deepEqual(rank(175), { atk: 6500, hp: 1700 });
    assert.deepEqual(rank(190), { atk: 6650, hp: 1730 });
    assert.deepEqual(rank(301), { atk: 7205, hp: 1840 }, "rank 301 gives no HP");
    assert.deepEqual(rank(425), { atk: 7825, hp: 1964 });
    const mc = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["harp"], mc: true, rank: 100,
        mastery: { atk: 24, hp: 20, mainhand: 3 },
        weapons: [{ atk: 1000, hp: 100, type: "harp", mainhand: true }, { atk: 1000, hp: 100, type: "harp" }], summons: [{ atk: 500, hp: 50 }] }))`));
    // The mainhand bonus adds to the specialty modifier: 1000 × 1.23.
    assert.equal(mc.weaponAtk, 1230 + 1200);
    assert.equal(mc.baseAtk, Math.round((2430 + 500 + 5000) * 1.24));
    assert.equal(mc.baseHp, Math.round((240 + 50 + 1400) * 1.2));
    assert.equal(mc.masteryAtk, mc.baseAtk - (2430 + 500 + 5000));
    // Modified values round to the nearest whole number: 2895 × 1.23 = 3560.85.
    const rounded = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["harp"], mc: true, mastery: { mainhand: 3 },
        weapons: [{ atk: 2895, hp: 359, type: "harp", mainhand: true }] }))`));
    assert.equal(rounded.weaponAtk, 3561);
    assert.equal(rounded.weaponHp, 431);
    // Weapon Specialty EMPs add to the MC's specialty ATK modifier, not to HP.
    const emp = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["staff"], mc: true, specialtyEmp: { staff: 25 },
        weapons: [{ atk: 2877, hp: 370, type: "staff" }, { atk: 1000, hp: 100, type: "gun" }] }))`));
    assert.equal(emp.weaponAtk, Math.round(2877 * 1.45) + 1000);
    assert.equal(emp.weaponHp, Math.round(370 * 1.2) + 100);
    // Other characters round down after their specialty modifier.
    const ally = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["harp"], weapons: [{ atk: 2896, hp: 359, type: "harp" }] }))`));
    assert.equal(ally.weaponAtk, Math.floor(2896 * 1.2));
});

test("plus marks add to item ATK and HP before the specialty modifier, within each type's limit", () => {
    const { run } = createContext();
    assert.deepEqual(JSON.parse(run(`JSON.stringify(plusMarkBonus(99, "weapons"))`)), { atk: 495, hp: 99 });
    assert.deepEqual(JSON.parse(run(`JSON.stringify(plusMarkBonus(300, "characters"))`)), { atk: 900, hp: 300 });
    assert.equal(run(`clampPlusMarks(150, "summons")`), 99);
    assert.equal(run(`clampPlusMarks(500, "characters")`), 300);
    assert.equal(run(`clampPlusMarks(undefined, "weapons")`), 0);
    assert.equal(run(`clampPlusMarks(-4, "weapons")`), 0);
    const base = JSON.parse(run(`
        var teamData = { char1: "A", char1Uncap: 5, char1Plus: 100, mh: "B", mhUncap: 5, mhPlus: 99, "s-main": "C", "s-mainUncap": 5, "s-mainPlus": 50 };
        var characters = { c1: { atk: [8000, 9000, 10000], hp: [1000, 1200, 1400], weapon: ["Sabre"] } };
        var weapons = { w1: { atk: [0, 0, 0, 3000, 0], hp: [0, 0, 0, 300, 0], type: "Sabre" } };
        var summons = { s1: { atk: [0, 0, 0, 1000, 0], hp: [0, 0, 0, 100, 0] } };
        var classes = {};
        const ids = { char1: "c1", mh: "w1", "s-main": "s1" };
        document.querySelector = selector => ({ dataset: { itemId: ids[selector.slice(1)] } });
        JSON.stringify(gridCharacterBaseStats("char1"));
    `));
    // Characters have a max Balanced awakening unless set: 4000 ATK and 2000 HP.
    assert.equal(base.atk, 9000 + 300 + 4000);
    assert.equal(base.hp, 1200 + 100 + 2000);
    assert.equal(base.weaponAtk, Math.floor((3000 + 495) * 1.2));
    assert.equal(base.weaponHp, 300 + 99);
    assert.equal(base.summonAtk, 1000 + 250);
    assert.equal(base.summonHp, 100 + 50);
});

test("weapon awakenings add their flat ATK and HP to the weapon before the specialty modifier", () => {
    const { run } = createContext();
    assert.deepEqual(JSON.parse(run(`JSON.stringify(weaponAwakeningBaseStats({ awakening: "ennead" }, "special"))`)), { atk: 200, hp: 50 });
    assert.deepEqual(JSON.parse(run(`JSON.stringify(weaponAwakeningBaseStats({ awakening: "pg" }, "defense"))`)), { atk: 0, hp: 1000 });
    assert.deepEqual(JSON.parse(run(`JSON.stringify(weaponAwakeningBaseStats({ awakening: "grand" }, "attack"))`)), { atk: 0, hp: 0 });
    assert.deepEqual(JSON.parse(run(`JSON.stringify(weaponAwakeningBaseStats({ awakening: "ennead" }, "empty"))`)), { atk: 0, hp: 0 });
    const base = JSON.parse(run(`
        var teamData = { mh: "B", mhUncap: 5, mhAwk: "attack", wp1: "C", wp1Uncap: 5, wp1Awk: "special" };
        var weapons = {
            w1: { atk: [0, 0, 0, 3000, 0], hp: [0, 0, 0, 300, 0], type: "Sabre", awakening: "10star" },
            w2: { atk: [0, 0, 0, 2000, 0], hp: [0, 0, 0, 200, 0], type: "Gun", awakening: "revansmkII" }
        };
        var summons = {}, characters = {}, classes = { 1: { name: "Berserker", weapons: ["Sabre"] } };
        const ids = { mc: "1", mh: "w1", wp1: "w2" };
        document.querySelector = selector => ({ dataset: { itemId: ids[selector.slice(1)] } });
        JSON.stringify(gridCharacterBaseStats("mc"));
    `));
    assert.equal(base.weaponAtk, Math.floor((3000 + 500) * 1.2) + 2000 + 200);
    assert.equal(base.weaponHp, Math.floor(300 * 1.2) + 200 + 50);
});

test("max HP applies grid HP with its overskill, other HP boosts, HP cut and flat HP", () => {
    const { run } = createContext();
    const hp = stats => run(`maxHp(10000, ${JSON.stringify(stats)})`);
    assert.equal(hp([]), 10000);
    assert.equal(hp([{ statName: "hp", value: 100, frame: "grid" }]), 20000);
    // Overskill boosts the grid part only; summon HP is added separately.
    assert.equal(hp([
        { statName: "hp", value: 400, frame: "grid" }, { statName: "overskill hp", value: 10, frame: "overskill" },
        { statName: "hp", value: 50, frame: "summon" }
    ]), 59000);
    // Rounded up: 13,905 � 1.24 = 17,242.2.
    assert.equal(run(`maxHp(13905, ${JSON.stringify([{ statName: "hp", value: 24, frame: "grid" }])})`), 17243);
    assert.equal(hp([{ statName: "hp cut", value: 30, frame: "grid" }, { statName: "hp (flat)", value: 25000, frame: "summon" }]), 7000 + 25000);
    assert.equal(hp([{ statName: "hp cut", value: 100, frame: "grid" }]), 1);
});

test("every grid stat name is a MODS name", () => {
    const { run } = createContext();
    const unknown = JSON.parse(run(`
        const names = new Set(Object.values(MODS));
        const found = new Set(Object.keys(gridSkillCaps));
        const visit = value => {
            if (Array.isArray(value)) return value.forEach(visit);
            if (!value || typeof value !== "object") return;
            if (typeof value.statName === "string" && !value.statName.includes("<")) found.add(value.statName);
            Object.values(value).forEach(visit);
        };
        [weaponSkillData, weaponAwakeningData, summonAuraData, characterPassiveData].forEach(visit);
        JSON.stringify([...found].filter(name => !names.has(name)));
    `));
    assert.deepEqual(unknown, []);
});
