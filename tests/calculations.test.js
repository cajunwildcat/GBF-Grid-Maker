const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createCalculator() {
    const slots = {};
    const context = vm.createContext({
        document: {
            querySelector(selector) {
                return slots[selector] ??= {
                    warning: null,
                    querySelector() { return this.warning; },
                    appendChild(child) { this.warning = child; }
                };
            },
            createElement() {
                return { style: {} };
            }
        }
    });
    for (const file of ["skillData.js", "calcData.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        let teamData = { wp1: "weapon", wp1Uncap: "4" };
        let weapons = [];
        let weaponIDs = {};
        enableCalcs = true;
    `, context);
    return {
        context,
        addSkill(name, weaponSlot = "wp1") {
            vm.runInContext(`addWeaponSkillCalcData({ name: ${JSON.stringify(name)} }, ${JSON.stringify(weaponSlot)})`, context);
        },
        get skills() {
            return JSON.parse(vm.runInContext(`JSON.stringify(calcData.wSkills.map(skill => ({
                statName: skill.statName,
                affects: skill.affects,
                boostedBy: skill.boostedBy,
                addedBy: skill.addedBy,
                value: typeof skill.value === "function" ? skill.value({ hp: 100, weapons, weaponSlot: skill.addedBy }) : skill.value
            })))`, context));
        },
        get warnings() {
            return Object.values(slots).filter(slot => slot.warning).length;
        },
        get warning() {
            return slots["#wp1"]?.warning;
        }
    };
}

test("HP-dependent weapon skills retain full precision through character calculations", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weaponSkillData["Test Precision"] = [
            { statName: "might", affects: "all", value: info => info.hp * 0.1234567 }
        ];
    `, calculator.context);
    calculator.addSkill("Test Precision");
    assert.equal(calculator.warnings, 0);

    const hp = 67.1234567;
    const actual = vm.runInContext(`
        calcData.chars["1"] = { tags: [] };
        calcCharStats("1", ${hp})[0].value;
    `, calculator.context);
    assert.equal(actual, hp * 0.1234567);
    assert.notEqual(actual, Math.round(actual * 10000) / 10000);
});

test("unknown skills and missing skill levels warn without adding stats", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weaponSkillData["Test Missing Level"] = {
            10: [{ statName: "might", affects: "all", value: 1 }]
        };
    `, calculator.context);
    calculator.addSkill("Unknown Skill");
    calculator.addSkill("Unknown Skill");
    calculator.addSkill("Test Missing Level");

    assert.equal(calculator.warnings, 1);
    assert.equal(calculator.warning.title, "Missing skill data:\nUnknown Skill\nTest Missing Level");
    assert.deepEqual(calculator.skills, []);
});

test("mainhand-only and party-slot weapon skills target their intended characters", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weaponSkillData["Test Slot Restriction"] = [
            { value: 10, statName: "hp", affects: "all", requiresWeaponSlot: "mh", affectsSlot: 1 }
        ];
        calcData.chars.mc = { tags: [] };
        calcData.chars.char1 = { tags: [] };
    `, calculator.context);
    const calculate = charSlot => JSON.parse(vm.runInContext(
        `JSON.stringify(calcCharStats(${JSON.stringify(charSlot)}).map(({ statName, value }) => [statName, value]))`,
        calculator.context
    ));

    calculator.addSkill("Test Slot Restriction", "wp1");
    assert.deepEqual(calculate("mc"), []);
    calculator.addSkill("Test Slot Restriction", "mh");
    assert.deepEqual(calculate("mc"), [["hp", 10]]);
    assert.deepEqual(calculate("char1"), []);
});

test("weapon slot restrictions recognize awakening source slots", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        calcData.chars.mc = { tags: [] };
        calcData.wSkills = [
            { value: 10, statName: "hp", affects: "all", requiresWeaponSlot: "mh", addedBy: "mhAwk", sourceSlot: "mh" },
            { value: 20, statName: "hp", affects: "all", requiresWeaponSlot: "mh", addedBy: "wp1Awk", sourceSlot: "wp1" },
            { value: 30, statName: "hp", affects: "all", requiresWeaponSlot: "mh", addedBy: "mhAwk" },
            { value: 40, statName: "hp", affects: "all", requiresWeaponSlot: "mh", addedBy: "mhAwk", sourceSlot: "wp1" }
        ];
    `, calculator.context);
    assert.equal(vm.runInContext('calcCharStats("mc")[0].value', calculator.context), 40);
});

test("awakening totals apply to the intended elements and weapon types without modifying definitions", () => {
    const calculator = createCalculator();
    const run = source => vm.runInContext(source, calculator.context);
    const result = slot => JSON.parse(run(`JSON.stringify(calcCharStats("${slot}").map(s => [s.statName, s.value]))`));
    run(`
        calcData.chars.char1 = { tags: ["element:fire", "weapon:sabre"] };
        calcData.chars.char2 = { tags: ["element:water", "weapon:sabre"] };
        calcData.chars.char3 = { tags: ["element:fire", "weapon:axe"] };
        addAwakeningStats({ id: "wp1" }, { awakening: "celestial", element: "fire", type: "sabre" }, "attack");
        addAwakeningStats({ id: "wp2" }, { awakening: "revansmkII", element: "Fire", type: "axe" }, "attack");
    `);
    assert.deepEqual(result("char1"), [["might", 45], ["ex might", 20], ["ta", 5], ["ele atk", 15], ["na dmg cap", 5]]);
    assert.deepEqual(result("char2"), [["might", 10], ["ex might", 10], ["ta", 5], ["na dmg cap", 5]]);
    assert.deepEqual(result("char3"), [["might", 35], ["ex might", 10], ["ele atk", 15]]);
    run(`addAwakeningStats({ id: "wp1" }, { awakening: "celestial", type: "axe" }, "skill dmg")`);
    assert.deepEqual(result("char2"), []);
    assert.deepEqual(result("char3"), [["might", 45], ["ex might", 20], ["ele atk", 15], ["skill dmg cap", 10], ["skill dmg supp", 20000]]);
    run(`addAwakeningStats({ id: "wp1" }, { awakening: "celestial", type: "axe" }, "empty")`);
    assert.deepEqual(result("char3"), [["might", 35], ["ex might", 10], ["ele atk", 15]]);
});

test("Exo attack is mainhand-only while special affects every ally in any slot", () => {
    const calculator = createCalculator();
    const run = source => vm.runInContext(source, calculator.context);
    const result = () => JSON.parse(run('JSON.stringify(calcCharStats("char1").map(s => [s.statName, s.value]))'));
    run(`
        calcData.chars.char1 = { tags: ["element:water"] };
        addAwakeningStats({ id: "wp1" }, { awakening: "exo", element: "fire" }, "attack");
    `);
    assert.deepEqual(result(), []);
    run(`addAwakeningStats({ id: "mh" }, { awakening: "exo" }, "attack")`);
    assert.deepEqual(result(), [["ex might", 20], ["dmg cap", 10]]);
    run(`addAwakeningStats({ id: "wp1" }, { awakening: "exo" }, "special")`);
    assert.deepEqual(result(), [["might", 20], ["ex might", 20], ["hp", 20], ["dmg cap", 10]]);
});

test("Proving Grounds and Revans metadata keys preserve their different element targeting", () => {
    const calculator = createCalculator();
    const values = JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ["element:fire"] };
        calcData.chars.char2 = { tags: ["element:water"] };
        addAwakeningStats({ id: "wp1" }, { pageName: "Ushumgal", awakening: "pg", element: "fire" }, "attack");
        addAwakeningStats({ id: "wp2" }, { pageName: "Extinction Blade", awakening: "10star", element: "fire" }, "attack");
        JSON.stringify(["char1", "char2"].map(slot => calcCharStats(slot).map(s => [s.statName, s.value])));
    `, calculator.context));
    assert.deepEqual(values, [[["might", 35], ["ex might", 15]], [["ex might", 15]]]);
});

test("each World awakening targets either listed proficiency without double counting", () => {
    const calculator = createCalculator();
    for (const [name, category, type, first, second, stat, value, might] of [
        ["Worldscathing Leon", "leon", "attack", "gun", "katana", "na dmg cap", 10, "ex might"],
        ["Worldstorming Aetos", "aetos", "skill", "dagger", "spear", "skill dmg cap", 20, "might"],
        ["Worldbreaking Tauros", "tauros", "skill", "melee", "harp", "skill dmg cap", 20, "might"],
        ["Worldvexing Angelos", "angelos", "attack", "axe", "staff", "na dmg cap", 10, "ex might"],
        ["Worldforging Moros", "moros", "ca", "sabre", "bow", "ca dmg cap", 20, "ex might"]
    ]) {
        const values = JSON.parse(vm.runInContext(`
            calcData.chars.char1 = { tags: ["weapon:${first}"] };
            calcData.chars.char2 = { tags: ["weapon:${second}", "weapon:${first}"] };
            calcData.chars.char3 = { tags: ["element:fire"] };
            addAwakeningStats({ id: "wp1" }, { pageName: ${JSON.stringify(name)}, awakening: "${category}" }, "${type}");
            JSON.stringify(["char1", "char2", "char3"].map(slot => calcCharStats(slot).map(s => [s.statName, s.value])));
        `, calculator.context));
        assert.deepEqual(values[0], [[might, 10], ["hp", 10], [stat, value]], name);
        assert.deepEqual(values[1], values[0], name);
        assert.deepEqual(values[2], [], name);
    }
});

test("remaining awakening types use their full totals and exclude flat HP and ATK", () => {
    const calculator = createCalculator();
    for (const [category, type, expected] of [
        ["ennead", "special", [["dmg cap", 3], ["ca dmg cap", 5]]],
        ["pg", "defense", [["def", 20]]],
        ["10star", "defense", [["hp", 55], ["def", 15]]],
        ["revansmkII", "defense", [["hp", 55], ["heal cap", 5], ["def", 15], ["debuff res", 5], ["wind reduction", 5]]],
        ["rowv", "attack", [["might", 35]]],
        ["grand", "skill", [["skill dmg cap", 25], ["skill dmg", 20]]],
        ["grand", "healing", [["heal cap", 30], ["debuff res", 10]]]
    ]) {
        const actual = JSON.parse(vm.runInContext(`
            calcData.chars.char1 = { tags: ["element:fire"] };
            addAwakeningStats({ id: "wp1" }, { awakening: "${category}", element: "fire" }, "${type}");
            JSON.stringify(calcCharStats("char1").map(s => [s.statName, s.value]));
        `, calculator.context));
        assert.deepEqual(actual, expected, `${category} ${type}`);
    }
});

test("Revans Mk II defense reduces damage from the element each weapon has advantage over", () => {
    const calculator = createCalculator();
    for (const [element, resisted] of [
        ["fire", "wind"], ["water", "fire"], ["earth", "water"],
        ["wind", "earth"], ["light", "dark"], ["dark", "light"]
    ]) {
        const values = JSON.parse(vm.runInContext(`
            calcData.chars.char1 = { tags: ["element:${element}"] };
            calcData.chars.char2 = { tags: ["element:other"] };
            addAwakeningStats({ id: "wp1" }, { awakening: "revansmkII", element: "${element.toUpperCase()}" }, "defense");
            JSON.stringify(["char1", "char2"].map(slot => calcCharStats(slot).filter(s => s.statName.endsWith(" reduction")).map(s => [s.statName, s.value])));
        `, calculator.context));
        assert.deepEqual(values, [[[`${resisted} reduction`, 5]], []], element);
    }
    const combined = JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ["element:fire"] };
        calcData.wSkills = [{ statName: "wind reduction", value: 28, affects: "element:fire", frame: "grid" }];
        addAwakeningStats({ id: "wp1" }, { awakening: "revansmkII", element: "fire" }, "defense");
        JSON.stringify(calcCharStats("char1").find(s => s.statName === "wind reduction").value);
    `, calculator.context));
    assert.equal(combined, 30);
});

test("party slot targeting maps MC and character IDs to 1-based party positions", () => {
    const calculator = createCalculator();
    const calculate = charSlot => JSON.parse(vm.runInContext(`
        calcData.chars[${JSON.stringify(charSlot)}] = { tags: [] };
        JSON.stringify(calcCharStats(${JSON.stringify(charSlot)}).map(({ statName, value }) => [statName, value]));
    `, calculator.context));
    vm.runInContext(`
        for (const [affectsSlot, value] of [[1, 10], [2, 20], [3, 30], [4, 40]]) {
            calcData.wSkills.push({ value, statName: "hp", affects: "all", affectsSlot, addedBy: "mh", frame: "grid" });
        }
    `, calculator.context);

    assert.deepEqual(calculate("mc"), [["hp", 10]]);
    assert.deepEqual(calculate("char1"), [["hp", 20]]);
    assert.deepEqual(calculate("char2"), [["hp", 30]]);
    assert.deepEqual(calculate("char3"), [["hp", 40]]);
});

