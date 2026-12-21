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
    assert.equal(mc.baseAtk, 1201 + 500 + 300 + run("playerRankStats.atk"));
    // Origin classes add 50% of a specialty weapon's stats.
    const origin = JSON.parse(run(`JSON.stringify(baseCharacterStats({ specialties: ["sabre"], mc: true, origin: true, ${equipment} }))`));
    assert.equal(origin.weaponAtk, Math.floor(1001 * 1.7) + 500);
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
    ]), Math.floor(10000 * (1 + 4 * 1.1 + 0.5)));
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
