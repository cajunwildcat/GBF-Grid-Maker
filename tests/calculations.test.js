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
        let weapons = {};
        let weaponIDs = {};
        enableCalcs = true;
    `, context);
    return {
        context,
        addSkill(name) {
            vm.runInContext(`addWeaponSkillCalcData({ name: ${JSON.stringify(name)} }, "wp1")`, context);
        },
        get skills() {
            return JSON.parse(vm.runInContext(`JSON.stringify(calcData.wSkills.map(skill => ({
                statName: skill.statName,
                affects: skill.affects,
                boostedBy: skill.boostedBy,
                addedBy: skill.addedBy,
                value: typeof skill.value === "function" ? skill.value({ hp: 100 }) : skill.value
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

test("Odious stamina reads its dedicated data and resolves the element", () => {
    const calculator = createCalculator();
    calculator.addSkill("Taboo Doomfire's Stamina III");

    assert.equal(calculator.warnings, 0);
    assert.equal(calculator.skills.length, 1);
    assert.equal(calculator.skills[0].statName, "odious stamina");
    assert.equal(calculator.skills[0].affects, "element:fire");
    assert.equal(calculator.skills[0].boostedBy, "Taboo Doomfire's");
    assert.equal(calculator.skills[0].addedBy, "wp1");
    assert.ok(Number.isFinite(calculator.skills[0].value));
});

test("Odious Tyranny uses its big tier and leaves unboosted effects unboosted", () => {
    const calculator = createCalculator();
    calculator.addSkill("Taboo Banelight's Tyranny");

    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills, [
        { value: 21.6, statName: "odious might", affects: "element:light", boostedBy: "Taboo Banelight's", addedBy: "wp1" },
        { value: 10, statName: "hp cut", affects: "element:light", addedBy: "wp1" }
    ]);
});

test("Odious skills without dedicated values warn instead of borrowing another mod's table", () => {
    const calculator = createCalculator();
    calculator.addSkill("Taboo Netherfell's Aegis");
    calculator.addSkill("Doomfire's Vitiation");

    assert.equal(calculator.warnings, 1);
    assert.equal(calculator.warning.title, "Missing skill data:\nTaboo Netherfell's Aegis\nDoomfire's Vitiation");
    assert.deepEqual(calculator.skills, []);
});

test("Odious skill tables use the supplied SL10 and SL15 values", () => {
    const cases = [
        ["Auspice II", [["hp", 18, 20.4], ["heal cap", 9, 12]]],
        ["Celere II", [["odious might", 14.4, 17.4], ["crit", 6, 7.8]]],
        ["Crux III", [["ca dmg supp", 96000, 126000]]],
        ["Empowerment III", [["odious dmg amp", 1.2, 1.8]]],
        ["Fandango II", [["odious might", 14.4, 17.4], ["ta", 2.58, 3.48]]],
        ["Fandango III", [["odious might", 18, 21.6], ["ta", 4.14, 5.04]]],
        ["Glory II", [["ca dmg", 8.4, 11.4], ["ca dmg cap", 4.2, 6], ["cb dmg", 10.8, 13.2], ["cb dmg cap", 4.2, 6]]],
        ["Majesty IV", [["odious might", 20.4, 24], ["hp", 20.4, 24]]],
        ["Pact III", [["dmg supp", 6500, 7000]]],
        ["Precocity II", [["crit", 6, 7.8], ["heal cap", 9, 12]]],
        ["Puncturing", [["def ignore", 0.8, 1]]],
        ["Sapience", [["ta", 1.62, 2.4], ["heal cap", 6, 9]]],
        ["Sentence II", [["ca dmg", 8.4, 11.4], ["ca dmg cap", 4.2, 6]]],
        ["Tempering II", [["skill dmg cap", 3.84, 5.4], ["skill dmg supp", 18000, 21600]]],
        ["Trium", [["ta", 3, 4.2], ["da", 3, 4.2]]],
        ["Trium II", [["ta", 4.2, 6], ["da", 4.2, 6]]],
        ["Tyranny", [["odious might", 18, 21.6], ["hp cut", 10, 10]]]
    ];
    for (const [name, expected] of cases) {
        for (const [uncap, index] of [["3", 1], ["4", 2]]) {
            const calculator = createCalculator();
            vm.runInContext(`teamData.wp1Uncap = "${uncap}"`, calculator.context);
            calculator.addSkill(`Taboo Doomfire's ${name}`);
            assert.equal(calculator.warnings, 0, name);
            assert.deepEqual(calculator.skills.map(s => [s.statName, s.value]), expected.map(e => [e[0], e[index]]), `${name} SL${uncap === "3" ? 10 : 15}`);
        }
    }
});

test("Odious enmity and garrison use HP-dependent formulas at both skill levels", () => {
    const calculator = createCalculator();
    const evaluate = expression => vm.runInContext(expression, calculator.context);
    for (const [uncap, enmity, garrison] of [["3", 7.2, 12], ["4", 8.4, 15]]) {
        evaluate(`teamData.wp1Uncap = "${uncap}"`);
        evaluate("calcData.wSkills = []");
        calculator.addSkill("Taboo Doomfire's Enmity");
        calculator.addSkill("Taboo Netherfell's Bastion III");
        calculator.addSkill("Taboo Doomfire's Garrison III");
        for (const hp of [100, 50, 0]) {
            const inv = (100 - hp) / 100;
            const values = JSON.parse(evaluate(`JSON.stringify(calcData.wSkills.map(s => s.value({hp: ${hp}})))`));
            const rounded = value => Math.round(value * 10000) / 10000;
            assert.deepEqual(values, [
                rounded(enmity * (1 + 2 * inv) * inv),
                rounded(garrison * (1 + 2 * inv) * inv),
                rounded(garrison * (-(inv ** 3) + 4 * inv)),
                rounded(garrison * (-(inv ** 3) + 4 * inv))
            ]);
        }
    }
    assert.equal(calculator.warnings, 0);
});

test("Omega and Optimus Garrison use their HP-dependent defense coefficients", () => {
    const cases = [
        ["Fire's Garrison", [6, 7]],
        ["Hellfire's Garrison", [8, 10, 11]],
        ["Inferno's Garrison", [10, 12.5, 13.5]],
        ["Ironflame's Garrison", [6, 7]],
        ["Ironflame's Garrison II", [8, 10, 11]],
        ["Ironflame's Garrison III", [10, 12.5, 13.5]]
    ];
    for (const [name, coefficients] of cases) {
        for (const [index, coefficient] of coefficients.entries()) {
            const calculator = createCalculator();
            vm.runInContext(`teamData.wp1Uncap = "${["3", "4", "5"][index]}"`, calculator.context);
            calculator.addSkill(name);
            assert.equal(calculator.warnings, 0, name);
            for (const hp of [100, 50, 0]) {
                const inverseHp = (100 - hp) / 100;
                const expected = Math.round(coefficient * (-(inverseHp ** 3) + 4 * inverseHp) * 10000) / 10000;
                const actual = vm.runInContext(`calcData.wSkills[0].value({ hp: ${hp} })`, calculator.context);
                assert.equal(actual, expected, `${name} SL${[10, 15, 20][index]} HP${hp}`);
            }
        }
    }
});

test("Odious Exalto boosts only its matching element and progression caps each weapon", () => {
    for (const [exalto, prefix, element] of [
        ["Odious Exalto Ardendi", "Doomfire", "fire"],
        ["Odious Exalto Aquae", "Allowater", "water"],
        ["Odious Exalto Caliginis", "Netherfell", "dark"]
    ]) {
        const calculator = createCalculator();
        const logs = [];
        calculator.context.console = { log(value) { logs.push(value); } };
        calculator.addSkill(exalto);
        assert.deepEqual(calculator.skills[0], { value: 25, statName: `${element} odious`, addedBy: "wp1" });
        calculator.addSkill(`Taboo ${prefix}'s Progression III`);
        vm.runInContext(`teamData.wp2Uncap = "4"; addWeaponSkillCalcData({ name: "Taboo ${prefix}'s Progression III" }, "wp2"); calcData.chars["1"] = { tags: ["element:${element}"] };`, calculator.context);
        logs.length = 0;
        vm.runInContext('calcCharStats("1", 100, 2)', calculator.context);
        assert.ok(Math.abs(logs[0][0].value - 3.6 * 2) < 1e-10);
        logs.length = 0;
        vm.runInContext('calcCharStats("1", 100, 20)', calculator.context);
        assert.equal(logs[0][0].value, 30);
        assert.equal(calculator.warnings, 0);
    }
});

test("Odious progression uses SL10 and SL15 rates without an unrelated Exalto boost", () => {
    const calculator = createCalculator();
    const logs = [];
    calculator.context.console = { log(value) { logs.push(value); } };
    calculator.addSkill("Odious Exalto Ardendi");
    vm.runInContext('teamData.wp1Uncap = "3"', calculator.context);
    calculator.addSkill("Taboo Allowater's Progression III");
    vm.runInContext('teamData.wp2Uncap = "4"; addWeaponSkillCalcData({ name: "Taboo Allowater\'s Progression III" }, "wp2"); calcData.chars["1"] = { tags: ["element:water"] };', calculator.context);
    logs.length = 0;
    vm.runInContext('calcCharStats("1", 100, 3)', calculator.context);
    assert.ok(Math.abs(logs[0][0].value - (1.2 + 1.44) * 3) < 1e-10);
    assert.equal(calculator.warnings, 0);
});

test("Odious stamina can be included in character stat calculations", () => {
    const calculator = createCalculator();
    calculator.addSkill("Taboo Allowater's Stamina");
    vm.runInContext(`
        calcData.chars["1"] = { tags: ["element:water"] };
        calcCharStats("1");
    `, calculator.context);
    assert.equal(calculator.warnings, 0);
    assert.equal(calculator.skills[0].statName, "odious stamina");
});

test("Omega and Optimus skill processing preserves skill values and boost sources", () => {
    const calculator = createCalculator();
    calculator.addSkill("Ironflame's Tyranny");
    calculator.addSkill("Inferno's Might");

    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills, [
        { value: 18, statName: "omega might", affects: "element:fire", boostedBy: "Ironflame's", addedBy: "wp1" },
        { value: 10, statName: "hp cut", affects: "element:fire", addedBy: "wp1" },
        { value: 18, statName: "might", affects: "element:fire", boostedBy: "Inferno's", addedBy: "wp1" }
    ]);
});

test("Dark Opus Apotheosis uses the big ii table for Omega and Optimus elements", () => {
    const prefixes = [
        ["Ironflame's", "Inferno's", "fire"],
        ["Oceansoul's", "Hoarfrost's", "water"],
        ["Lifetree's", "Terra's", "earth"],
        ["Stormwyrm's", "Ventosus's", "wind"],
        ["Knightcode's", "Zion's", "light"],
        ["Mistfall's", "Oblivion's", "dark"]
    ];
    for (const [omega, optimus, element] of prefixes) {
        for (const boost of [omega, optimus]) {
            for (const [uncap, mightHp, amp] of [["3", 17, 1], ["4", 20, 1.5], ["t3", 22, 1.75], ["t5", 24, 2]]) {
                const calculator = createCalculator();
                vm.runInContext(`teamData.wp1Trans = "${uncap}"`, calculator.context);
                calculator.addSkill(`${boost} Apotheosis`);
                assert.equal(calculator.warnings, 0, `${boost} ${uncap}`);
                assert.deepEqual(calculator.skills, [
                    { value: mightHp, statName: boost === omega ? "omega might" : "might", affects: `element:${element}`, boostedBy: boost, addedBy: "wp1" },
                    { value: mightHp, statName: "hp", affects: `element:${element}`, boostedBy: boost, addedBy: "wp1" },
                    { value: amp, statName: "dmg amp", affects: `element:${element}`, boostedBy: boost, addedBy: "wp1" }
                ]);
            }
        }
    }
});

test("Omega tiers use dedicated tables when available and shared tables otherwise", () => {
    const calculator = createCalculator();
    for (const suffix of ["", " II", " III", " IV"]) {
        calculator.addSkill(`Ironflame's Might${suffix}`);
    }
    calculator.addSkill("Ironflame's Sentence II");

    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills.map(s => [s.statName, s.value]), [
        ["omega might", 12], ["omega might", 14.5], ["omega might", 18], ["omega might", 20],
        ["ca dmg", 9.5], ["ca dmg cap", 9.5]
    ]);
    assert.ok(calculator.skills.every(s => s.affects === "element:fire" && s.boostedBy === "Ironflame's"));
});

test("Omega might and enmity remain separate from Optimus stats in character calculations", () => {
    const calculator = createCalculator();
    const logs = [];
    calculator.context.console = { log(value) { logs.push(value); } };
    for (const name of ["Ironflame's Celere II", "Ironflame's Enmity", "Inferno's Might", "Fire's Enmity"]) {
        calculator.addSkill(name);
    }
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills.map(s => s.statName), ["omega might", "crit", "omega enmity", "might", "enmity"]);
    vm.runInContext('calcData.chars["1"] = { tags: ["element:fire"] }; calcCharStats("1", 50)', calculator.context);
    assert.deepEqual(JSON.parse(JSON.stringify(logs.at(-1))).map(s => [s.statName, s.value]), [
        ["might", 18], ["omega might", 14.5], ["enmity", 7], ["omega enmity", 7], ["crit", 6.5]
    ]);
});

test("Omega skills with missing data warn without adding stats", () => {
    const calculator = createCalculator();
    calculator.addSkill("Ironflame's Unknown");
    calculator.addSkill("Ironflame's Progression");

    assert.equal(calculator.warnings, 1);
    assert.deepEqual(calculator.skills, []);
});

test("unique weapon skill processing preserves its stats", () => {
    const calculator = createCalculator();
    calculator.addSkill("Omega Exalto Ardendi");

    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills, [
        { value: 20, statName: "fire omega", addedBy: "wp1" }
    ]);
});

test("Omega and Optimus Progression use the specified rates at each supported skill level", () => {
    const cases = [
        ["Hellfire's Progression", [0.7, 0.8, 1]],
        ["Ironflame's Progression II", [0.7, 0.8, 1]],
        ["Inferno's Progression", [1, 1.2, 1.5, 1.8]],
        ["Ironflame's Progression III", [1, 1.2, 1.5, 1.8]]
    ];
    const uncaps = ["3", "4", "5", "t5"];
    for (const [name, rates] of cases) {
        for (const [index, rate] of rates.entries()) {
            const calculator = createCalculator();
            vm.runInContext(`teamData.wp1Uncap = ${JSON.stringify(uncaps[index])}`, calculator.context);
            calculator.addSkill(name);
            const value = vm.runInContext("calcData.wSkills[0].value({turn: 3})", calculator.context);
            assert.ok(Math.abs(value - rate * 3) < 1e-10, `${name} SL${[10, 15, 20, 25][index]}`);
            assert.equal(calculator.warnings, 0);
            assert.equal(calculator.skills[0].statName, "ele atk (prog)");
        }
    }
});

test("Optimus Verve uses medium Optimus stamina values", () => {
    for (const [uncap, level, hpValue] of [["3", 10, 15], ["4", 15, 17]]) {
        const calculator = createCalculator();
        vm.runInContext(`teamData.wp1Uncap = "${uncap}"`, calculator.context);
        calculator.addSkill("Hellfire's Verve");
        assert.equal(calculator.warnings, 0);
        assert.equal(calculator.skills[0].value, hpValue);
        assert.equal(calculator.skills[1].statName, "stamina");
        assert.equal(calculator.skills[1].boostedBy, "Hellfire's");
        for (const hp of [24, 50, 100]) {
            const actual = vm.runInContext(`calcData.wSkills[1].value({ hp: ${hp} })`, calculator.context);
            const expected = vm.runInContext(`weaponSkillData.stamina.medium[${level}][0].value({ hp: ${hp} })`, calculator.context);
            assert.equal(actual, expected);
        }
    }
});

test("Progression values are boosted by the matching aura in character calculations", () => {
    for (const [exalto, name, expected] of [
        ["Omega Exalto Ardendi", "Ironflame's Progression II", 1.92],
        ["Optimus Exalto Ardendi", "Hellfire's Progression", 2.08]
    ]) {
        const calculator = createCalculator();
        const logs = [];
        calculator.context.console = { log(value) { logs.push(value); } };
        calculator.addSkill(exalto);
        calculator.addSkill(name);
        vm.runInContext('calcData.chars["1"] = { tags: ["element:fire"] }', calculator.context);
        logs.length = 0;
        vm.runInContext('calcCharStats("1", 100, 2)', calculator.context);
        assert.ok(Math.abs(logs[0][0].value - expected) < 1e-10);
        assert.equal(calculator.warnings, 0);
    }
});
