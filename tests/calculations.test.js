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

