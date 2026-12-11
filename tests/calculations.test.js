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
        setWeapons(weapons) {
            vm.runInContext(`weapons = ${JSON.stringify(weapons)}`, context);
        },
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
            assert.deepEqual(values, [
                enmity * ((1 + 2 * inv) * inv),
                garrison * ((1 + 2 * inv) * inv),
                garrison * (-(inv ** 3) + 4 * inv),
                garrison * (-(inv ** 3) + 4 * inv)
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
                const expected = coefficient * (-(inverseHp ** 3) + 4 * inverseHp);
                const actual = vm.runInContext(`calcData.wSkills[0].value({ hp: ${hp} })`, calculator.context);
                assert.equal(actual, expected, `${name} SL${[10, 15, 20][index]} HP${hp}`);
            }
        }
    }
});

test("HP-dependent weapon skills retain full precision through character calculations", () => {
    const calculator = createCalculator();
    for (const name of ["Fire's Enmity", "Hellfire's Garrison", "Hellfire's Stamina", "Blaze's Exertion"]) {
        calculator.addSkill(name);
    }
    assert.equal(calculator.warnings, 0);

    const hp = 67.1234567;
    const inv = (100 - hp) / 100;
    const expected = {
        enmity: 7 * ((1 + 2 * inv) * inv),
        def: 10 * (-(inv ** 3) + 4 * inv),
        stamina: Math.pow(hp / 50, 2.9) + 2.1,
        da: 20 * (hp / 100) + 5 * ((100 - hp) / 100),
        ta: 20 * (hp / 100) + 5 * ((100 - hp) / 100)
    };
    const actual = JSON.parse(vm.runInContext(`
        calcData.chars["1"] = { tags: ["element:fire"] };
        JSON.stringify(Object.fromEntries(calcCharStats("1", ${hp}).map(s => [s.statName, s.value])));
    `, calculator.context));
    assert.deepEqual(actual, expected);
    for (const value of Object.values(actual)) {
        assert.notEqual(value, Math.round(value * 10000) / 10000);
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
        const early = vm.runInContext('calcCharStats("1", 100, 2)', calculator.context);
        assert.ok(Math.abs(early[0].value - 3.6 * 2) < 1e-10);
        const late = vm.runInContext('calcCharStats("1", 100, 20)', calculator.context);
        assert.equal(late[0].value, 37.5);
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
    const stats = vm.runInContext('calcCharStats("1", 100, 3)', calculator.context);
    assert.ok(Math.abs(stats[0].value - (1.2 + 1.44) * 3) < 1e-10);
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
    const stats = vm.runInContext('calcData.chars["1"] = { tags: ["element:fire"] }; calcCharStats("1", 50)', calculator.context);
    assert.deepEqual(JSON.parse(JSON.stringify(stats)).map(s => [s.statName, s.value]), [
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

test("Draconic first skills grant matching allies 2% EX Might per turn up to 25% per weapon", () => {
    const cases = [
        ["Wilnas's Firestorm", "fire"],
        ["Wamdus's Flood", "water"],
        ["Galleon's Landslide", "earth"],
        ["Ewiyar's Gale", "wind"],
        ["Lu Woh's Authority", "light"],
        ["Fediel's Eclipse", "dark"]
    ];
    for (const [name, element] of cases) {
        const calculator = createCalculator();
        calculator.addSkill(name);
        assert.equal(calculator.warnings, 0, name);
        vm.runInContext(`
            calcData.chars.matching = { tags: ["element:${element}"] };
            calcData.chars.other = { tags: ["element:${element === "fire" ? "water" : "fire"}"] };
            calcData.sSkills = [{ aura: "Inferno's", value: 300 }];
        `, calculator.context);
        for (const [turn, expected] of [[1, 2], [12, 24], [13, 25], [30, 25]]) {
            const value = vm.runInContext(`calcCharStats("matching", 100, ${turn})[0].value`, calculator.context);
            assert.equal(value, expected, `${name}, turn ${turn}`);
        }
        assert.equal(vm.runInContext('calcCharStats("other").length', calculator.context), 0, name);
        calculator.addSkill(name);
        assert.equal(vm.runInContext('calcCharStats("matching", 100, 30)[0].value', calculator.context), 50, name);
    }
});

test("unboosted elemental skills resolve their values and elements at every skill level", () => {
    const prefixes = [
        ["Blaze's", "fire"], ["Snowfall's", "water"], ["Ridge's", "earth"],
        ["Tranquility's", "wind"], ["Glimmer's", "light"], ["Purgatory's", "dark"],
        ["Scarlet", "fire"], ["Cobalt", "water"], ["Amber", "earth"],
        ["Jade", "wind"], ["Golden", "light"], ["Graphite", "dark"]
    ];
    const skills = [
        ["Crux", "ca dmg supp", 400000],
        ["Maneuver", "na dmg supp", 50000],
        ["Spectacle", "skill dmg supp", 100000],
        ["Pact", "dmg supp", 50000],
        ["Ascendancy", "ca dmg cap (sp)", 10],
        ["Arts", "skill dmg cap", 20]
    ];
    for (const [prefix, element] of prefixes) {
        for (const [name, statName, value] of skills) {
            for (const uncap of ["3", "4", "5", "t5"]) {
                const calculator = createCalculator();
                vm.runInContext(`teamData.wp1Trans = ${JSON.stringify(uncap)}`, calculator.context);
                calculator.addSkill(`${prefix} ${name}`);
                assert.equal(calculator.warnings, 0, `${prefix} ${name} ${uncap}`);
                assert.deepEqual(calculator.skills, [
                    { value, statName, affects: `element:${element}`, addedBy: "wp1" }
                ]);
            }
        }
    }
});

test("element-suffixed skill families use the named element and their own values", () => {
    const families = [
        ["Strike", [["na dmg cap", 7.5]]],
        ["Striking Art", [["skill dmg cap", 10], ["na dmg cap", 5]]],
        ["Zenith Art", [["skill dmg cap", 10], ["ca dmg cap", 10]]],
        ["Zenith Strike", [["ca dmg cap", 10], ["na dmg cap", 5]]]
    ];
    for (const [family, expected] of families) {
        for (const element of ["Fire", "Water", "Earth", "Wind", "Light", "Dark"]) {
            const calculator = createCalculator();
            const name = `${family}: ${element}`;
            calculator.addSkill(name);
            assert.equal(calculator.warnings, 0, name);
            assert.deepEqual(calculator.skills, expected.map(([statName, value]) => ({
                value, statName, affects: `element:${element.toLowerCase()}`, addedBy: "wp1"
            })), name);
            vm.runInContext(`
                calcData.chars.matching = { tags: ["element:${element.toLowerCase()}"] };
                calcData.chars.other = { tags: ["element:${element === "Fire" ? "water" : "fire"}"] };
                calcData.sSkills = [{ aura: "Inferno's", value: 300 }, { aura: "Ironflame's", value: 300 }];
            `, calculator.context);
            const stats = JSON.parse(vm.runInContext('JSON.stringify(calcCharStats("matching"))', calculator.context));
            assert.deepEqual(Object.fromEntries(stats.map(s => [s.statName, s.value])), Object.fromEntries(expected), name);
            assert.equal(vm.runInContext('calcCharStats("other").length', calculator.context), 0, name);
        }
    }
});

test("Strike uses supported skill levels while the other element-suffixed families are level-independent", () => {
    for (const [uncap, value] of [["3", 5], ["4", 7.5]]) {
        const calculator = createCalculator();
        vm.runInContext(`teamData.wp1Trans = "${uncap}"`, calculator.context);
        calculator.addSkill("Strike: Fire");
        assert.equal(calculator.skills[0].value, value);
        assert.equal(calculator.warnings, 0);
    }
    for (const uncap of ["5", "t5"]) {
        const calculator = createCalculator();
        vm.runInContext(`teamData.wp1Trans = "${uncap}"`, calculator.context);
        calculator.addSkill("Strike: Fire");
        assert.equal(calculator.warnings, 1);
        assert.deepEqual(calculator.skills, []);
        for (const family of ["Striking Art", "Zenith Art", "Zenith Strike"]) {
            calculator.addSkill(`${family}: Water`);
        }
        assert.equal(calculator.skills.length, 6);
        assert.equal(calculator.warning.title, "Missing skill data:\nStrike: Fire");
    }
});

test("element-suffixed skills stack within existing grid caps", () => {
    const calculator = createCalculator();
    for (const name of ["Strike: Fire", "Striking Art: Fire", "Zenith Strike: Fire", "Zenith Strike: Fire", "Zenith Art: Fire"]) {
        calculator.addSkill(name);
    }
    const stats = JSON.parse(vm.runInContext(`
        calcData.chars["1"] = { tags: ["element:fire"] };
        JSON.stringify(calcCharStats("1"));
    `, calculator.context));
    assert.deepEqual(Object.fromEntries(stats.map(s => [s.statName, s.value])), {
        "na dmg cap": 20, "ca dmg cap": 30, "skill dmg cap": 20
    });
});

test("element-suffixed parsing rejects unknown or malformed names and preserves unique-name precedence", () => {
    const calculator = createCalculator();
    for (const name of ["Unknown: Fire", "Strike: Void", "Strike: Fire extra", "Cyclonic Strike", "Strike: Fire: Water"]) {
        calculator.addSkill(name);
    }
    assert.deepEqual(calculator.skills, []);
    assert.equal(calculator.warning.title, "Missing skill data:\nUnknown: Fire\nStrike: Void\nStrike: Fire extra\nCyclonic Strike\nStrike: Fire: Water");
    vm.runInContext('weaponSkillData["Strike: Fire"] = [{ value: 42, statName: "def", affects: "all" }]', calculator.context);
    calculator.addSkill("Strike: Fire");
    assert.deepEqual(calculator.skills, [{ value: 42, statName: "def", affects: "all", addedBy: "wp1" }]);
});

test("unknown Voltage and Vivification names retain missing-data warnings", () => {
    const calculator = createCalculator();
    for (const name of ["Excess Voltage", "Sword Voltage III", "Unknown Voltage", "Unknown's Vivification"]) {
        calculator.addSkill(name);
    }
    assert.deepEqual(calculator.skills, []);
    assert.equal(calculator.warning.title, "Missing skill data:\nExcess Voltage\nSword Voltage III\nUnknown Voltage\nUnknown's Vivification");
});

test("Clarity, Heed, Reticle, and Rigor use their skill-specific stats", () => {
    const clarity = createCalculator();
    clarity.addSkill("Hatred's Clarity");
    assert.deepEqual(clarity.skills.map(({ statName, value }) => ({ statName, value })), [
        { statName: "counter rate", value: 3 },
        { statName: "counter dmg", value: 23.5 }
    ]);
    assert.equal(clarity.skills[0].boostedBy, undefined);
    assert.equal(clarity.skills[1].boostedBy, "Hatred's");

    const heed = createCalculator();
    heed.addSkill("Inferno's Heed");
    assert.deepEqual(heed.skills.map(({ statName, value }) => ({ statName, value })), [
        { statName: "da", value: 3.5 },
        { statName: "counter rate", value: 3 },
        { statName: "counter dmg", value: 30 }
    ]);
    assert.equal(heed.skills[1].boostedBy, undefined);

    const reticle = createCalculator();
    reticle.addSkill("Scarlet Reticle");
    assert.deepEqual(reticle.skills.map(({ statName, value }) => ({ statName, value })), [
        { statName: "crit", value: 20 }
    ]);

    const rigor = createCalculator();
    rigor.addSkill("Zion's Rigor");
    assert.deepEqual(rigor.skills.map(({ statName, value }) => ({ statName, value })), [
        { statName: "rigor", value: 2 }
    ]);
});

test("Wrath counts up to ten matching weapon types and Convergence activates at four", () => {
    const wrath = createCalculator();
    wrath.setWeapons(Array.from({ length: 11 }, (_, i) => ({ slot: i === 0 ? "wp1" : `wp${i + 1}`, type: "sword" })));
    wrath.addSkill("Sword's Wrath");
    assert.deepEqual(Object.fromEntries(wrath.skills.map(({ statName, value }) => [statName, value])), {
        "ex might (sp)": 20,
        hp: 10,
        da: 10,
        ta: 10
    });

    const convergence = createCalculator();
    convergence.setWeapons([
        { slot: "wp1", id: "a", type: "sword" },
        { slot: "wp2", id: "b", type: "sword" },
        { slot: "wp3", id: "c", type: "sword" }
    ]);
    convergence.addSkill("Golden Convergence");
    assert.deepEqual(convergence.skills.map(({ value }) => value), [0, 0, 0]);

    convergence.setWeapons([
        { slot: "wp1", id: "a", type: "sword" },
        { slot: "wp2", id: "b", type: "sword" },
        { slot: "wp3", id: "c", type: "sword" },
        { slot: "wp4", id: "d", type: "sword" }
    ]);
    assert.deepEqual(Object.fromEntries(convergence.skills.map(({ statName, value }) => [statName, value])), {
        "ex might": 40,
        def: 25,
        "dmg cap (sp)": 7
    });
});

test("Sweep only affects matching-element characters with staff proficiency", () => {
    const calculator = createCalculator();
    calculator.addSkill("Inferno's Sweep");

    const calculateFor = tags => JSON.parse(vm.runInContext(`
        calcData.chars["1"] = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats("1"));
    `, calculator.context));

    assert.deepEqual(calculateFor(["element:fire", "weapon:staff"]).map(({ statName, value }) => ({ statName, value })), [
        { statName: "might", value: 18 }
    ]);
    assert.deepEqual(calculateFor(["element:fire", "weapon:sword"]), []);
    assert.deepEqual(calculateFor(["element:water", "weapon:staff"]), []);
});

test("Ultima selected skills apply unboosted, with first skills limited to the weapon type", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        calcData.weaps = [{ slot: "wp1", id: "1", type: "sabre", skills: [] }];
        teamData.wp1Uncap = "5";
    `, calculator.context);
    calculator.addSkill("Ultima 1:ma");
    calculator.addSkill("Ultima 2:ca");
    calculator.addSkill("Ultima 3:seraphic");
    assert.equal(calculator.warnings, 0);

    const calculateFor = tags => JSON.parse(vm.runInContext(`
        calcData.chars["1"] = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats("1"));
    `, calculator.context)).map(({ statName, value }) => [statName, value]).sort((a, b) => a[0].localeCompare(b[0]));

    assert.deepEqual(calculateFor(["element:fire", "weapon:sabre"]), [
        ["ca dmg cap", 50], ["da", 25], ["elem dmg amp", 25], ["ex might", 25], ["hp", 20], ["ta", 25]
    ]);
    assert.deepEqual(calculateFor(["element:fire", "weapon:bow"]), [["ca dmg cap", 50], ["elem dmg amp", 25]]);
});

test("Celestial II skills add 10 ele atk for the matching weapon type", () => {
    const calculator = createCalculator();
    calculator.addSkill("Heaven-Eye's Light");
    calculator.addSkill("Heaven-Eye's Light II");
    const base = calculator.skills.slice(0, 12);
    const upgraded = calculator.skills.slice(12);
    assert.deepEqual(upgraded.slice(0, 12), base);
    assert.deepEqual(upgraded.slice(12).map(s => [s.statName, s.affects, s.value]), [["ele atk", "weapon:bow", 10]]);
    assert.equal(calculator.warnings, 0);
});

test("Draconic Teluma selections calculate their requested effects", () => {
    for (const [uncap, value] of [["3", 10], ["4", 15], ["t1", 20]]) {
        const calculator = createCalculator();
        vm.runInContext(`teamData.wp1Uncap = ${JSON.stringify(uncap)}`, calculator.context);
        calculator.addSkill("Draconic 2:def:fire");
        assert.deepEqual(calculator.skills.map(({ statName, affects, value }) => [statName, affects, value]), [
            ["def", "all", value]
        ]);
    }

    const salvation = createCalculator();
    salvation.addSkill("Draconic 2:hp:fire");
    assert.deepEqual(salvation.skills.map(({ statName, affects, value }) => [statName, affects, value]), [
        ["hp (flat)", "element:fire", 10000]
    ]);

    const oblivion = createCalculator();
    oblivion.addSkill("Draconic 2:amp:fire");
    assert.deepEqual(oblivion.skills.map(({ statName, affects, value }) => [statName, affects, value]), [
        ["null amp", "element:fire", 10]
    ]);

    const teluma = createCalculator();
    teluma.addSkill("Draconic 2:water:fire");
    assert.deepEqual(teluma.skills.map(({ statName, affects, value }) => [statName, affects, value]), [
        ["water reduction", "element:fire", 30]
    ]);
});

test("Draconic Majesty uses the weapon element and the matching aura family", () => {
    for (const [selection, aura] of [["primal", "Fire's"], ["magna", "Ironflame's"]]) {
        const calculator = createCalculator();
        calculator.addSkill(`Draconic 3:${selection}:fire`);
        assert.deepEqual(calculator.skills.map(({ statName, affects, value, boostedBy }) => [statName, affects, value, boostedBy]), [
            ["hp", "element:fire", 18, aura],
            ["might", "element:fire", 18, aura]
        ]);
        const boosted = JSON.parse(vm.runInContext(`
            calcData.chars["1"] = { tags: ["element:fire"] };
            calcData.sSkills = [{ value: 100, aura: ${JSON.stringify(aura)} }];
            JSON.stringify(calcCharStats("1").map(({ statName, value }) => [statName, value]));
        `, calculator.context));
        assert.deepEqual(boosted, [["might", 36], ["hp", 36]]);
    }
});

test("mainhand-only and party-slot weapon skills target their intended characters", () => {
    const calculate = (skillName, weaponSlot, charSlot) => {
        const calculator = createCalculator();
        calculator.addSkill(skillName, weaponSlot);
        vm.runInContext(`
            calcData.chars.mc = { tags: [] };
            calcData.chars.char1 = { tags: [] };
        `, calculator.context);
        return JSON.parse(vm.runInContext(
            `JSON.stringify(calcCharStats(${JSON.stringify(charSlot)}).map(({ statName, value }) => [statName, value]))`,
            calculator.context
        ));
    };

    assert.deepEqual(calculate("Mikill Las", "wp1", "mc"), []);
    for (const [skill, penalty] of [["Mikill Las", -100], ["Mikill Las II", -50], ["Mikill Las III", 0]]) {
        assert.deepEqual(calculate(skill, "mh", "mc"), [
            ["da", penalty], ["ta", penalty], ["dmg cap", 10], ["dmg supp", 100000]
        ]);
    }
    assert.deepEqual(calculate("Geisa Ari", "wp1", "mc"), []);
    assert.deepEqual(calculate("Geisa Ari", "mh", "char1"), []);
    assert.deepEqual(calculate("Geisa Ari", "mh", "mc"), [["na dmg amp", 30]]);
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

test("Fortitude supplemental damage scales with missing HP for every element", () => {
    const prefixes = [
        ["Blaze's", "fire"], ["Snowfall's", "water"], ["Ridge's", "earth"],
        ["Tranquility's", "wind"], ["Glimmer's", "light"], ["Purgatory's", "dark"]
    ];
    for (const [prefix, element] of prefixes) {
        const calculator = createCalculator();
        calculator.addSkill(`${prefix} Fortitude`);
        assert.equal(calculator.warnings, 0, prefix);
        assert.equal(calculator.skills[0].statName, "dmg supp");
        assert.equal(calculator.skills[0].affects, `element:${element}`);
        assert.equal(calculator.skills[0].boostedBy, undefined);
        for (const [hp, expected] of [[100, 10000], [50, 35000], [0, 60000]]) {
            const actual = vm.runInContext(`calcData.wSkills[0].value({ hp: ${hp} })`, calculator.context);
            assert.equal(actual, expected, `${prefix} Fortitude at ${hp}% HP`);
        }
    }
});

test("Refuge uses the wiki's published SL10 debuff resistance values", () => {
    for (const [name, element, expected] of [
        ["Light's Refuge", "light", 3],
        ["Mountain's Refuge", "earth", 5],
        ["Wind's Refuge", "wind", 3]
    ]) {
        const calculator = createCalculator();
        vm.runInContext('teamData.wp1Uncap = "3"', calculator.context);
        calculator.addSkill(name);

        assert.equal(calculator.warnings, 0, name);
        assert.deepEqual(calculator.skills.map(s => [s.statName, s.value, s.affects]), [
            ["debuff res", expected, `element:${element}`]
        ]);
    }
});

test("Enforcement activates its fixed ATK and DEF values at the matching 280% aura threshold", () => {
    const cases = [
        ["Scarlet Enforcement", "fire", "Ironflame's"],
        ["Cobalt Enforcement", "water", "Oceansoul's"],
        ["Amber Enforcement", "earth", "Lifetree's"],
        ["Jade Enforcement", "wind", "Stormwyrm's"],
        ["Golden Enforcement", "light", "Knightcode's"],
        ["Graphite Enforcement", "dark", "Mistfall's"]
    ];
    function calculate(name, element, aura, value) {
        const calculator = createCalculator();
        calculator.addSkill(name);
        const stats = vm.runInContext(`
            calcData.sSkills = [{ aura: ${JSON.stringify(aura)}, value: ${value} }];
            calcData.chars["1"] = { tags: ["element:${element}"] };
            JSON.stringify(Object.fromEntries(calcCharStats("1").map(s => [s.statName, s.value])));
        `, calculator.context);
        assert.equal(calculator.warnings, 0, name);
        return JSON.parse(stats);
    }

    for (const [name, element, aura] of cases) {
        const otherAura = element === "fire" ? "Oceansoul's" : "Ironflame's";
        assert.deepEqual(calculate(name, element, aura, 279), { "ex might": 0, def: 0 }, `${name} below threshold`);
        assert.deepEqual(calculate(name, element, aura, 280), { "ex might": 20, def: 15 }, `${name} at threshold`);
        assert.deepEqual(calculate(name, element, otherAura, 300), { "ex might": 0, def: 0 }, `${name} ignores another element's aura`);
    }
});

test("documented HP formulas resolve for exported Exertion, Surge, and supplemental skill names", () => {
    const exertion = [
        ["Blaze's Exertion", "fire"],
        ["Snowfall's Exertion", "water"],
        ["Ridge's Exertion", "earth"],
        ["Tranquility's Exertion", "wind"]
    ];
    const exertionValues = [[100, 20], [80, 17], [60, 14], [40, 11], [20, 8], [1, 5.15], [0, 5]];
    for (const [name, element] of exertion) {
        const calculator = createCalculator();
        calculator.addSkill(name);
        assert.equal(calculator.warnings, 0, name);
        assert.deepEqual(calculator.skills.map(s => [s.statName, s.affects]), [
            ["da", `element:${element}`],
            ["ta", `element:${element}`]
        ]);
        for (const [hp, expected] of exertionValues) {
            const values = JSON.parse(vm.runInContext(`JSON.stringify(calcData.wSkills.map(s => s.value({ hp: ${hp} })))`, calculator.context));
            for (const value of values) {
                assert.ok(Math.abs(value - expected) < 1e-10, `${name} at ${hp}% HP`);
            }
        }
    }

    const surge = createCalculator();
    surge.addSkill("Ridge's Surge");
    assert.equal(surge.warnings, 0);
    for (const [hp, expected] of [[100, 5], [80, 11], [60, 17], [40, 23], [20, 29], [1, 34.7], [0, 35]]) {
        const values = JSON.parse(vm.runInContext(`JSON.stringify(calcData.wSkills.map(s => s.value({ hp: ${hp} })))`, surge.context));
        for (const value of values) {
            assert.ok(Math.abs(value - expected) < 1e-10, `Ridge's Surge at ${hp}% HP`);
        }
    }

    const supplemental = [
        ["Blaze's Initiation", "ca dmg supp", 100000, 600000],
        ["Purgatory's Initiation", "ca dmg supp", 100000, 600000],
        ["Purgatory's Marvel", "skill dmg supp", 50000, 150000],
        ["Snowfall's Marvel", "skill dmg supp", 50000, 150000],
        ...["Blaze's", "Glimmer's", "Purgatory's", "Ridge's", "Tranquility's"].map(prefix => [`${prefix} Persistence`, "dmg supp", 30000, 10000]),
        ...["Blaze's", "Glimmer's", "Purgatory's", "Snowfall's", "Tranquility's"].map(prefix => [`${prefix} Quenching`, "ca dmg supp", 600000, 100000])
    ];
    for (const [name, statName, atFullHP, atZeroHP] of supplemental) {
        const calculator = createCalculator();
        calculator.addSkill(name);
        assert.equal(calculator.warnings, 0, name);
        assert.equal(calculator.skills[0].statName, statName);
        for (const hp of [100, 50, 0]) {
            const expected = atFullHP * (hp / 100) + atZeroHP * ((100 - hp) / 100);
            const actual = vm.runInContext(`calcData.wSkills[0].value({ hp: ${hp} })`, calculator.context);
            assert.equal(actual, expected, `${name} at ${hp}% HP`);
        }
    }
});

test("unboosted skills affect only matching allies, stack to their caps, and ignore auras", () => {
    const calculator = createCalculator();
    for (const name of ["Maneuver", "Spectacle", "Pact", "Ascendancy", "Crux", "Arts"]) {
        for (let i = 0; i < 3; i++) calculator.addSkill(`Blaze's ${name}`);
    }
    const stats = vm.runInContext(`
        calcData.sSkills = [{ aura: "Blaze's", value: 200 }];
        calcData.chars.fire = { tags: ["element:fire"] };
        calcData.chars.water = { tags: ["element:water"] };
        JSON.stringify([calcCharStats("fire"), calcCharStats("water")]);
    `, calculator.context);
    const [fire, water] = JSON.parse(stats);
    assert.deepEqual(Object.fromEntries(fire.map(s => [s.statName, s.value])), {
        "ca dmg cap (sp)": 30, "ca dmg supp": 1000000,
        "skill dmg cap": 60, "skill dmg supp": 200000, "dmg supp": 100000, "na dmg supp": 100000
    });
    assert.deepEqual(water, []);
});

test("unknown unboosted skills and tiers warn instead of adding stats", () => {
    const calculator = createCalculator();
    calculator.addSkill("Ridge's Unknown");
    calculator.addSkill("Blaze's Maneuver II");
    assert.equal(calculator.warnings, 1);
    assert.equal(calculator.warning.title, "Missing skill data:\nRidge's Unknown\nBlaze's Maneuver II");
    assert.deepEqual(calculator.skills, []);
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
        const stats = vm.runInContext('calcCharStats("1", 100, 2)', calculator.context);
        assert.ok(Math.abs(stats[0].value - expected) < 1e-10);
        assert.equal(calculator.warnings, 0);
    }
});

test("Progression weapon caps scale with matching auras before the grid cap", () => {
    const cases = [
        ["Hellfire's Progression", "Hellfire's", 10],
        ["Ironflame's Progression II", "Ironflame's", 10],
        ["Inferno's Progression", "Inferno's", 15],
        ["Ironflame's Progression III", "Ironflame's", 15],
        ["Taboo Doomfire's Progression III", "Taboo Doomfire's", 15]
    ];
    for (const [name, aura, cap] of cases) {
        const calculator = createCalculator();
        calculator.addSkill(name);
        vm.runInContext(`calcData.chars["1"] = { tags: ["element:fire"] }`, calculator.context);
        assert.equal(calculator.warnings, 0, name);
        assert.equal(vm.runInContext('calcCharStats("1", 100, 100)[0].value', calculator.context), cap, `${name} without aura`);
        vm.runInContext(`calcData.sSkills = [{ aura: ${JSON.stringify(aura)}, value: 100 }]`, calculator.context);
        assert.equal(vm.runInContext('calcCharStats("1", 100, 100)[0].value', calculator.context), cap * 2, `${name} with aura`);
        calculator.addSkill(name);
        assert.equal(vm.runInContext('calcCharStats("1", 100, 100)[0].value', calculator.context), cap * 4, `${name} stacks capped weapons`);
        vm.runInContext(`calcData.sSkills = [{ aura: ${JSON.stringify(aura)}, value: 400 }]`, calculator.context);
        assert.equal(vm.runInContext('calcCharStats("1", 100, 100)[0].value', calculator.context), 75, `${name} respects the grid cap`);
    }
});

test("Aegis uses wiki values for normal, Omega, and Optimus sizes", () => {
    const cases = [
        ["Fire's Aegis", "3", 12],
        ["Fire's Aegis", "4", 14],
        ["Ironflame's Aegis", "3", 12],
        ["Ironflame's Aegis", "4", 14.5],
        ["Ironflame's Aegis II", "5", 20],
        ["Inferno's Aegis", "4", 21],
        ["Terra's Aegis II", "4", 24],
        ["Light's  Aegis", "3", 12]
    ];
    for (const [name, uncap, expected] of cases) {
        const calculator = createCalculator();
        vm.runInContext(`teamData.wp1Uncap = ${JSON.stringify(uncap)}`, calculator.context);
        calculator.addSkill(name);
        assert.equal(calculator.warnings, 0, name);
        assert.deepEqual(calculator.skills.map(s => [s.statName, s.value]), [["hp", expected]], name);
    }
});

test("Betrayal ATK applies for the first eight turns", () => {
    for (const [uncap, value] of [["3", 8], ["4", 10]]) {
        const calculator = createCalculator();
        vm.runInContext(`teamData.wp1Uncap = "${uncap}"; calcData.chars["1"] = { tags: ["element:wind"] }`, calculator.context);
        calculator.addSkill("Whirlwind's Betrayal");
        for (const [turn, expected] of [[1, value], [8, value], [9, 0]]) {
            const stats = vm.runInContext(`calcCharStats("1", 100, ${turn})`, calculator.context);
            assert.equal(stats[0].value, expected, `SL${uncap === "3" ? 10 : 15}, turn ${turn}`);
        }
        assert.equal(calculator.warnings, 0);
    }
});

test("Quintessence uses its published skill-level values", () => {
    for (const [uncap, expected] of [["3", 5.5], ["4", 7]]) {
        const calculator = createCalculator();
        vm.runInContext(`teamData.wp1Uncap = "${uncap}"`, calculator.context);
        calculator.addSkill("Blaze's Quintessence");
        assert.equal(calculator.warnings, 0);
        assert.deepEqual(calculator.skills.map(s => [s.statName, s.value]), [["dmg cap", expected]]);
    }
});

test("Aramis, Athos, and Porthos upgrade at the matching 280% aura threshold", () => {
    const cases = [
        ["Scarlet Aramis", "fire", "Ironflame's", { "skill dmg cap (sp)": 15, "skill dmg amp (sp)": 5 }, { "skill dmg cap (sp)": 30, "skill dmg amp (sp)": 10 }],
        ["Jade Aramis", "wind", "Stormwyrm's", { "skill dmg cap (sp)": 15, "skill dmg amp (sp)": 5 }, { "skill dmg cap (sp)": 30, "skill dmg amp (sp)": 10 }],
        ["Amber Athos", "earth", "Terra's", { da: 6.25, ta: 6.25, "na dmg amp (sp)": 5 }, { da: 12.5, ta: 12.5, "na dmg amp (sp)": 10 }],
        ["Golden Athos", "light", "Knightcode's", { da: 6.25, ta: 6.25, "na dmg amp (sp)": 5 }, { da: 12.5, ta: 12.5, "na dmg amp (sp)": 10 }],
        ["Amber Porthos", "earth", "Taboo Famishgold's", { "cb dmg amp": 25, "fc dmg amp": 25, "ca dmg amp (sp)": 5 }, { "cb dmg amp": 50, "fc dmg amp": 50, "ca dmg amp (sp)": 10 }],
        ["Cobalt Porthos", "water", "Oceansoul's", { "cb dmg amp": 25, "fc dmg amp": 25, "ca dmg amp (sp)": 5 }, { "cb dmg amp": 50, "fc dmg amp": 50, "ca dmg amp (sp)": 10 }]
    ];

    function calculate(name, element, auras) {
        const calculator = createCalculator();
        calculator.addSkill(name);
        const auraData = JSON.stringify(auras);
        const result = vm.runInContext(`
            calcData.sSkills = ${auraData};
            calcData.chars["1"] = { tags: ["element:${element}"] };
            JSON.stringify(Object.fromEntries(calcCharStats("1").map(s => [s.statName, s.value])));
        `, calculator.context);
        assert.equal(calculator.warnings, 0, name);
        return JSON.parse(result);
    }

    for (const [name, element, aura, below, atThreshold] of cases) {
        const otherElementAura = element == "fire" ? "Terra's" : "Inferno's";
        assert.deepEqual(calculate(name, element, [{ aura, value: 279 }]), below, `${name} below threshold`);
        assert.deepEqual(calculate(name, element, [{ aura, value: 280 }]), atThreshold, `${name} at threshold`);
        assert.deepEqual(calculate(name, element, [{ aura: otherElementAura, value: 300 }]), below, `${name} ignores another element's aura`);
    }
    assert.deepEqual(calculate("Scarlet Aramis", "fire", [
        { aura: "Ironflame's", value: 140 },
        { aura: "Ironflame's", value: 140 }
    ]), cases[0][4], "same-aura sources combine to the threshold");
    assert.deepEqual(calculate("Scarlet Aramis", "fire", [
        { aura: "Ironflame's", value: 140 },
        { aura: "Taboo Doomfire's", value: 140 }
    ]), cases[0][3], "different aura types do not combine");
});
