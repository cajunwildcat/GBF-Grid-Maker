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
    for (const file of ["mods.js", "skillData.js", "calcData.js"]) {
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
                target: skill.target,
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
            { statName: "normal might", target: "all", value: info => info.hp * 0.1234567 }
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
            10: [{ statName: "normal might", target: "all", value: 1 }]
        };
    `, calculator.context);
    calculator.addSkill("Unknown Skill");
    calculator.addSkill("Unknown Skill");
    calculator.addSkill("Test Missing Level");

    assert.equal(calculator.warnings, 1);
    assert.equal(calculator.warning.title, "Missing skill data:\nUnknown Skill\nTest Missing Level");
    assert.deepEqual(calculator.skills, []);
});

test("optimus Tyranny II uses massive size while other II skills keep their size", () => {
    const calculator = createCalculator();
    vm.runInContext(`teamData.wp1Uncap = "5"; teamData.wp2Uncap = "5";`, calculator.context);
    calculator.addSkill("Zion's Tyranny II");
    calculator.addSkill("Zion's Tyranny", "wp2");
    assert.equal(calculator.warnings, 1);
    assert.deepEqual(calculator.skills.filter(s => s.addedBy === "wp1").map(s => [s.statName, s.value]), [["normal might", 25.5], ["hp cut", 10]]);

    const sl15 = createCalculator();
    vm.runInContext(`teamData.wp2Uncap = "4";`, sl15.context);
    sl15.addSkill("Zion's Tyranny II");
    sl15.addSkill("Zion's Aegis II", "wp2");
    assert.equal(sl15.warnings, 0);
    assert.deepEqual(sl15.skills.map(s => [s.addedBy, s.statName, s.value]), [
        ["wp1", "normal might", 23], ["wp1", "hp cut", 10], ["wp2", "hp", 24]
    ]);
});

test("optimus II and III skills use big ii and massive sizes", () => {
    const calculator = createCalculator();
    vm.runInContext(`teamData.wp1Uncap = "5"; teamData.wp2Uncap = "5"; teamData.wp3Uncap = "5";`, calculator.context);
    calculator.addSkill("Inferno's Might");
    calculator.addSkill("Inferno's Might II", "wp2");
    calculator.addSkill("Inferno's Might III", "wp3");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills.map(s => [s.addedBy, s.value]), [["wp1", 20], ["wp2", 22], ["wp3", 25.5]]);
});

test("Supremacy, True Supremacy, Decimation and Sovereign resolve their element prefixes", () => {
    const calculator = createCalculator();
    vm.runInContext(`teamData.wp1Uncap = "5"; teamData.wp2Uncap = "5"; teamData.wp3Uncap = "5"; teamData.wp4Uncap = "5";`, calculator.context);
    calculator.addSkill("Dreadflame's Supremacy");
    calculator.addSkill("True Glacial Supremacy", "wp2");
    calculator.addSkill("Horseman's Supremacy: Decimation", "wp3");
    calculator.addSkill("Verglas Sovereign", "wp4");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills.map(s => [s.addedBy, s.statName, s.target, s.boostedBy, s.value]), [
        ["wp1", "ex might", { element: "fire" }, undefined, 25.5],
        ["wp2", "ex might", { element: "water" }, undefined, 25.5],
        ["wp2", "hp", { element: "water" }, undefined, 16],
        ["wp3", "ex might", { element: "wind" }, undefined, 25.5],
        ["wp3", "dmg cap", { element: "wind" }, undefined, 5],
        ["wp4", "ex might", { element: "water" }, undefined, 37]
    ]);
});

test("Arts and Chain Force use their skill level values", () => {
    const calculator = createCalculator();
    vm.runInContext(`teamData.wp2Uncap = "5";`, calculator.context);
    calculator.addSkill("Scarlet Arts");
    calculator.addSkill("Chain Force", "wp2");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculator.skills.map(s => [s.addedBy, s.statName, s.target, s.value]), [
        ["wp1", "skill dmg cap", { element: "fire" }, 15],
        ["wp2", "cb dmg", "all", 60],
        ["wp2", "cb dmg cap", "all", 40]
    ]);
});

test("Abandon grows each turn and stops after 10 turns", () => {
    const calculator = createCalculator();
    calculator.addSkill("Stormwyrm's Abandon");
    const daAtTurn = turn => vm.runInContext(`
        calcData.chars.mc = { tags: ["element:wind"] };
        calcCharStats("mc", 100, ${turn}).find(s => s.statName === "da").value;
    `, calculator.context);
    assert.equal(calculator.warnings, 0);
    assert.equal(daAtTurn(4), 1);
    assert.equal(daAtTurn(10), 2.5);
    assert.equal(daAtTurn(15), 2.5);
});

test("mainhand-only and party-slot weapon skills target their intended characters", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weaponSkillData["Test Slot Restriction"] = [
            { value: 10, statName: "hp", target: { slot: 1 }, source: { slot: "mh" } }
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
            { value: 10, statName: "hp", target: "all", source: { slot: "mh" }, addedBy: "mhAwk", sourceSlot: "mh" },
            { value: 20, statName: "hp", target: "all", source: { slot: "mh" }, addedBy: "wp1Awk", sourceSlot: "wp1" },
            { value: 30, statName: "hp", target: "all", source: { slot: "mh" }, addedBy: "mhAwk" },
            { value: 40, statName: "hp", target: "all", source: { slot: "mh" }, addedBy: "mhAwk", sourceSlot: "wp1" }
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
    assert.deepEqual(result("char1"), [["normal might", 45], ["ex might", 20], ["ta", 5], ["elem atk", 15], ["na dmg cap", 5]]);
    assert.deepEqual(result("char2"), [["normal might", 10], ["ex might", 10], ["ta", 5], ["na dmg cap", 5]]);
    assert.deepEqual(result("char3"), [["normal might", 35], ["ex might", 10], ["elem atk", 15]]);
    run(`addAwakeningStats({ id: "wp1" }, { awakening: "celestial", type: "axe" }, "skill dmg")`);
    assert.deepEqual(result("char2"), []);
    assert.deepEqual(result("char3"), [["normal might", 45], ["ex might", 20], ["elem atk", 15], ["skill dmg cap", 10], ["skill dmg supp", 20000]]);
    run(`addAwakeningStats({ id: "wp1" }, { awakening: "celestial", type: "axe" }, "empty")`);
    assert.deepEqual(result("char3"), [["normal might", 35], ["ex might", 10], ["elem atk", 15]]);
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
    assert.deepEqual(result(), [["normal might", 20], ["ex might", 20], ["hp", 20], ["dmg cap", 10]]);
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
    assert.deepEqual(values, [[["normal might", 35], ["ex might", 15]], [["ex might", 15]]]);
});

test("each World awakening targets either listed proficiency without double counting", () => {
    const calculator = createCalculator();
    for (const [name, category, type, first, second, stat, value, might] of [
        ["Worldscathing Leon", "leon", "attack", "gun", "katana", "na dmg cap", 10, "ex might"],
        ["Worldstorming Aetos", "aetos", "skill", "dagger", "spear", "skill dmg cap", 20, "normal might"],
        ["Worldbreaking Tauros", "tauros", "skill", "melee", "harp", "skill dmg cap", 20, "normal might"],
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
        ["rowv", "attack", [["normal might", 35]]],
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
        calcData.wSkills = [{ statName: "wind reduction", value: 28, target: { element: "fire" }, frame: "grid" }];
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
        for (const [slot, value] of [[1, 10], [2, 20], [3, 30], [4, 40]]) {
            calcData.wSkills.push({ value, statName: "hp", target: { slot }, addedBy: "mh", frame: "grid" });
        }
    `, calculator.context);

    assert.deepEqual(calculate("mc"), [["hp", 10]]);
    assert.deepEqual(calculate("char1"), [["hp", 20]]);
    assert.deepEqual(calculate("char2"), [["hp", 30]]);
    assert.deepEqual(calculate("char3"), [["hp", 40]]);
});


test("Destroyer skills target the MC until upgraded and skill 3 needs a 280% elemental aura", () => {
    const calculator = createCalculator();
    const calculate = charSlot => JSON.parse(vm.runInContext(`
        calcData.chars[${JSON.stringify(charSlot)}] = { tags: ${JSON.stringify([...(charSlot === "mc" ? ["mc"] : []), "element:water"])} };
        JSON.stringify(calcCharStats(${JSON.stringify(charSlot)}).map(({ statName, value }) => [statName, value]));
    `, calculator.context));

    vm.runInContext(`
        document.querySelector("#wp1").dataset = { itemId: "1" };
        weapons = { 1: { element: "water" } };
    `, calculator.context);
    calculator.addSkill("Destruction's Godblade I");
    calculator.addSkill("Rebirth's Godshield I");
    calculator.addSkill("Destroyer 3:ca:water");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculate("mc"), [
        ["ex might", 25], ["bonus des dmg", 15], ["bonus des dmg (ca)", 5], ["hp", 20],
        ["fire reduction", 0], ["ca dmg cap", 0], ["ca dmg supp (sp)", 0], ["elem dmg amp", 0]
    ]);
    assert.deepEqual(calculate("char1"), []);

    vm.runInContext(`
        calcData.wSkills = [];
        calcData.sSkills = [{ value: 280, aura: "Oceansoul's" }];
    `, calculator.context);
    calculator.addSkill("Destruction's Godblade II");
    calculator.addSkill("Destroyer 3:auto:water:II");
    assert.deepEqual(calculate("char1"), [
        ["ex might", 25], ["bonus des dmg", 15],
        ["fire reduction", 30], ["na dmg cap", 10], ["elem dmg amp", 30], ["na dmg supp (sp)", 20000]
    ]);
});

test("mutual-highest stats apply only the highest value of each category", () => {
    const calculator = createCalculator();
    const calculate = () => JSON.parse(vm.runInContext(`
        calcData.chars.mc = { tags: ["mc", "element:fire"] };
        JSON.stringify(calcCharStats("mc").map(({ statName, value }) => [statName, value]));
    `, calculator.context));
    vm.runInContext(`
        document.querySelector("#wp1").dataset = { itemId: "1" };
        weapons = { 1: { element: "fire" } };
        calcData.sSkills = [{ value: 280, aura: "Ironflame's" }];
        calcData.weaps = [{ slot: "wp1", id: "1", type: "sabre", skills: [] }];
    `, calculator.context);

    calculator.addSkill("Michael's Blessing II");
    calculator.addSkill("Michael's Blessing III");
    calculator.addSkill("Ultima 3:seraphic");
    calculator.addSkill("Dark Opus 2:ca");
    calculator.addSkill("Destroyer 3:ca:fire:II");
    assert.equal(calculator.warnings, 0);
    const stats = Object.fromEntries(calculate());
    assert.equal(stats["elem dmg amp"], 30);
    assert.equal(stats["ca dmg cap"], 50);
    assert.equal(stats["ca dmg supp (sp)"], 300000);

    // Without the 280% aura the Destroyer values fall to 0 and the next highest applies.
    vm.runInContext(`calcData.sSkills = [];`, calculator.context);
    assert.equal(Object.fromEntries(calculate())["elem dmg amp"], 25);
});

test("Dark Opus Revelations add their upgrade stats at each tier", () => {
    const calculator = createCalculator();
    const calculate = () => JSON.parse(vm.runInContext(`
        calcData.chars.mc = { tags: [] };
        JSON.stringify(calcCharStats("mc").map(({ statName, value }) => [statName, value]));
    `, calculator.context));
    calculator.addSkill("Dark Opus 2:cb");
    assert.deepEqual(calculate(), [["cb dmg cap", 50]]);
    vm.runInContext(`calcData.wSkills = [];`, calculator.context);
    calculator.addSkill("Dark Opus 2:cb:2");
    assert.deepEqual(calculate(), [["cb dmg cap", 50], ["fc dmg cap", 20]]);
    vm.runInContext(`calcData.wSkills = [];`, calculator.context);
    calculator.addSkill("Dark Opus 2:auto:1");
    assert.deepEqual(calculate(), [["da", 2.5], ["ta", 2.5], ["na dmg cap", 10]]);
    assert.equal(calculator.warnings, 0);
});

test("Dark Opus third skills resolve boostable picks by weapon and gate Divine keys on a 280% aura", () => {
    const calculator = createCalculator();
    calculator.addSkill("Dark Opus 3:stamina:earth:omega");
    calculator.addSkill("Dark Opus 3:strife:earth:optimus");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual([...new Set(calculator.skills.map(s => s.boostedBy))], ["Lifetree's", "Mountain's"]);
    assert.ok(calculator.skills.every(s => s.target.element === "earth"));

    const calculate = (element = "earth") => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.mc = { tags: ["element:${element}"] };
        JSON.stringify(calcCharStats("mc").map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    vm.runInContext(`calcData.wSkills = [];`, calculator.context);
    calculator.addSkill("Dark Opus 3:fathoms:earth:optimus");
    calculator.addSkill("Dark Opus 3:conduct:earth:optimus");
    assert.equal(calculate()["ex might"], 0);
    assert.equal(calculate()["turn dmg"], 5);
    vm.runInContext(`calcData.sSkills = [{ value: 280, aura: "Terra's" }];`, calculator.context);
    const stats = calculate();
    assert.equal(stats["ex might"], 40);
    assert.equal(stats["dmg cap"], 7);
    assert.equal(stats["fc dmg amp"], 100);
    // Divine Ruination/Honing/Fathoms affect only allies of the weapon's element; Wicked Conduct affects every ally.
    const fireStats = calculate("fire");
    assert.equal(fireStats["ex might"] ?? 0, 0);
    assert.equal(fireStats["fc dmg amp"] ?? 0, 0);
    assert.equal(fireStats["turn dmg"], 5);
});

test("MC-only skills follow the mc tag rather than the first party slot", () => {
    const calculator = createCalculator();
    calculator.addSkill("Geisa Ari", "mh");
    const calculate = tags => JSON.parse(vm.runInContext(`
        calcData.chars.char2 = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats("char2").map(({ statName, value }) => [statName, value]));
    `, calculator.context));
    assert.deepEqual(calculate(["mc"]), [["na dmg amp", 30]]);
    assert.deepEqual(calculate([]), []);
});

test("weapon skill bonus DMG adds up before competing with Deceitful Fallacy", () => {
    const calculator = createCalculator();
    const bonusDmg = () => vm.runInContext(`
        calcData.chars.mc = { tags: ["element:fire"] };
        calcCharStats("mc").find(s => s.statName === "bonus dmg")?.value;
    `, calculator.context);
    vm.runInContext(`teamData.wp1Uncap = "4"; teamData.wp2Uncap = "4"; teamData.wp3Uncap = "4";`, calculator.context);
    calculator.addSkill("Dark Opus 3:echo:fire:optimus", "mh");
    calculator.addSkill("Inferno's Deathstrike", "wp1");
    assert.equal(calculator.warnings, 0);
    assert.equal(bonusDmg(), 20);

    calculator.addSkill("Inferno's Deathstrike", "wp2");
    calculator.addSkill("Inferno's Deathstrike", "wp3");
    vm.runInContext(`calcData.sSkills = [{ value: 200, aura: "Inferno's" }];`, calculator.context);
    assert.equal(bonusDmg(), 40.5);
});

test("Sephira skills apply in Arcarum and Maxi adds 5 DMG cap everywhere from SL20", () => {
    const calculator = createCalculator();
    const calculate = (arcarum, tags = ["element:fire"]) => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats("char1", 100, 1, ${arcarum}).map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    vm.runInContext(`teamData.wp1Uncap = "4"; teamData.wp2Uncap = "5"; teamData.wp3Uncap = "5";`, calculator.context);
    calculator.addSkill("Sephira Firesoul", "wp1");
    calculator.addSkill("Sephira Maxi-Fire", "wp2");
    calculator.addSkill("Sephira Maxi-Fire", "wp3");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculate(false), { hp: 0, "dmg cap": 10, "dmg cap (arc)": 0 });
    assert.deepEqual(calculate(true), { hp: 18, "dmg cap": 10, "dmg cap (arc)": 20 });
    assert.deepEqual(calculate(true, ["element:water"]), {});
});

test("Sephira Manus grants 6 DA and TA, or 60 in Arcarum, to its element", () => {
    const calculator = createCalculator();
    const calculate = arcarum => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ["element:earth"] };
        JSON.stringify(calcCharStats("char1", 100, 1, ${arcarum}).map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    calculator.addSkill("Sephira Manus Terra");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculate(false), { da: 6, ta: 6 });
    assert.deepEqual(calculate(true), { da: 60, ta: 60 });
});

test("Sephira Salire boosts N.A. cap and enmity, more in Arcarum with HP DMG", () => {
    const calculator = createCalculator();
    const calculate = arcarum => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ["element:dark"] };
        JSON.stringify(calcCharStats("char1", 50, 1, ${arcarum}).map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    calculator.addSkill("Sephira Salire Tenebris");
    assert.equal(calculator.warnings, 0);
    // Enmity at 50% HP is coefficient * (1 + 2 * 0.5) * 0.5.
    assert.deepEqual(calculate(false), { "normal enmity": 15, "hp dmg": 0, "na dmg cap": 3 });
    assert.deepEqual(calculate(true), { "normal enmity": 40, "hp dmg": 40, "na dmg cap": 10 });
});

test("New World Foundation first skills are mainhand-only until SL15", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weapons = { 1: { element: "water" } };
        for (const slot of ["mh", "wp1", "wp2"]) document.querySelector("#" + slot).dataset = { itemId: "1" };
        teamData.mhUncap = "3"; teamData.wp1Uncap = "3"; teamData.wp2Uncap = "4";
        calcData.chars.char1 = { tags: ["element:water"] };
    `, calculator.context);
    for (const slot of ["mh", "wp1", "wp2"]) calculator.addSkill("Empress-Justice's Virtue", slot);
    assert.equal(calculator.warnings, 0);
    assert.equal(vm.runInContext(`calcCharStats("char1")[0].value`, calculator.context), 18 + 23);
});

test("crit-only stats need a 100% grid crit rate or a crit buff", () => {
    const calculator = createCalculator();
    const calculate = (buffCrit = false) => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ["element:dark"] };
        JSON.stringify(calcCharStats("char1", 100, 1, false, ${buffCrit}).map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    calculator.addSkill("Graphite Craft");
    calculator.addSkill("Graphite Impulse");
    assert.equal(calculator.warnings, 0);
    assert.deepEqual(calculate(), {});
    assert.deepEqual(calculate(true), { "dmg cap (sp)": 10, "dmg supp": 70000 });

    // crit and crit (sp) are not combined, but either reaching 100 activates crit-only stats.
    vm.runInContext(`
        calcData.wSkills.push({ value: 60, statName: "crit", target: "all", addedBy: "wp2", frame: "grid" });
        calcData.wSkills.push({ value: 70, statName: "crit (sp)", target: "all", addedBy: "wp3", frame: "grid" });
    `, calculator.context);
    assert.equal(calculate()["dmg supp"], undefined);
    vm.runInContext(`calcData.wSkills.push({ value: 30, statName: "crit (sp)", target: "all", addedBy: "wp4", frame: "grid" });`, calculator.context);
    assert.equal(calculate()["dmg supp"], 70000);
    vm.runInContext(`calcData.wSkills.pop(); calcData.wSkills.push({ value: 40, statName: "crit", target: "all", addedBy: "wp4", frame: "grid" });`, calculator.context);
    assert.equal(calculate()["dmg supp"], 70000);
});

test("grid stats above their caps become overskills", () => {
    const calculator = createCalculator();
    const calculate = stats => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ["element:dark"] };
        calcData.wSkills = ${JSON.stringify(stats)}.map(([statName, value, frame = "grid"]) => ({ statName, value, target: "all", frame }));
        JSON.stringify(calcCharStats("char1").map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

    // Crit counts whole points only: 103.9 crit is 3 points, 1.5 crit dmg.
    let stats = calculate([["crit", 103.9]]);
    assert.equal(stats.crit, 100);
    assert.equal(stats["crit dmg"], 1.5);
    // An overskill below 1 does not apply, and crit (sp) does not convert.
    assert.equal(calculate([["crit", 101.9], ["crit (sp)", 150]])["crit dmg"], undefined);
    assert.equal(calculate([["crit", 400]])["crit dmg"], 100);

    // HP uses fractional excess: 30.5 over is 1.525 HP.
    close(calculate([["hp", 430.5]])["overskill hp"], 1.525);
    assert.equal(calculate([["hp", 419]])["overskill hp"], undefined);
    assert.equal(calculate([["hp", 1000]])["overskill hp"], 20);
    // Summon HP does not count toward the excess.
    assert.equal(calculate([["hp", 390], ["hp", 100, "summon"]])["overskill hp"], undefined);

    // dmg cap and dmg cap (sp) convert separately.
    assert.equal(calculate([["dmg cap", 25], ["dmg cap (sp)", 7]])["dmg cap pen"], 2.5);
    assert.equal(calculate([["dmg cap", 25], ["dmg cap (sp)", 25]])["dmg cap pen"], 5);
    assert.equal(calculate([["dmg cap", 22.9], ["dmg cap (sp)", 21.9]])["dmg cap pen"], 1.5);
    assert.equal(calculate([["dmg cap", 100]])["dmg cap pen"], 20);

    // DA and TA use fractional excess.
    close(calculate([["da", 77.5], ["ta", 76]])["added hit"], 2.5 * 0.4 + 0.6);
    assert.equal(calculate([["da", 76]])["added hit"], undefined);
    assert.equal(calculate([["da", 500], ["ta", 500]])["added hit"], 100);
});

test("Covenant crit supplements target their allies", () => {
    const calculator = createCalculator();
    const supp = tags => vm.runInContext(`
        calcData.chars.char1 = { tags: ${JSON.stringify(tags)} };
        calcCharStats("char1", 100, 1, false, true).find(s => s.statName === "dmg supp")?.value;
    `, calculator.context);
    calculator.addSkill("Azure Covenant");
    calculator.addSkill("Deleterious Covenant");
    assert.equal(calculator.warnings, 0);
    assert.equal(supp(["element:water", "weapon:sabre"]), 50000);
    assert.equal(supp(["element:water", "weapon:gun"]), 80000);
    assert.equal(supp(["element:fire", "weapon:gun"]), 30000);
    assert.equal(supp(["element:fire", "weapon:sabre"]), undefined);
});

test("Ancestral weapon skills scale by skill level and HP for their element", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weapons = { fire: { element: "fire" }, dark: { element: "dark" } };
        document.querySelector("#wp1").dataset = { itemId: "fire" };
        document.querySelector("#wp2").dataset = { itemId: "dark" };
        teamData.wp1Uncap = "4"; teamData.wp2Uncap = "4";
    `, calculator.context);
    calculator.addSkill("Firestorm's Enmity", "wp1");
    calculator.addSkill("Vermillion Covenant", "wp1");
    calculator.addSkill("Black Covenant", "wp2");
    assert.equal(calculator.warnings, 0);
    const stats = (tags, hp) => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats("char1", ${hp}).map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    assert.deepEqual(stats(["element:fire"], 0), { "normal enmity": 56.25, "dmg supp": 60000 });
    assert.deepEqual(stats(["element:fire"], 100), { "normal enmity": 0, "dmg supp": 10000 });
    assert.deepEqual(stats(["element:dark"], 50), { "ca dmg supp": 350000 });
});

test("Vitiation, Execration and Guile count weapons with matching Taboo skills", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        calcData.weaps = [
            { slot: "wp1", skills: [{ name: "Taboo Doomfire's Pact III" }, { name: "Doomfire's Vitiation" }] },
            { slot: "wp2", skills: [{ name: "Taboo Doomfire's Majesty IV" }, { name: "Taboo Doomfire's Empowerment III" }] },
            { slot: "wp3", skills: [{ name: "Taboo Allowater's Majesty IV" }] },
            { slot: "wp4", skills: [{ name: "Doomfire's Execration" }] }
        ];
        calcData.sSkills = [{ value: 100, aura: "Taboo Doomfire's" }];
        calcData.chars.char1 = { tags: ["element:fire"] };
    `, calculator.context);
    calculator.addSkill("Doomfire's Vitiation", "wp1");
    calculator.addSkill("Doomfire's Execration", "wp4");
    calculator.addSkill("Allowater's Guile", "wp3");
    assert.equal(calculator.warnings, 0);
    const stats = charSlot => Object.fromEntries(JSON.parse(vm.runInContext(
        `JSON.stringify(calcCharStats("${charSlot}").map(({ statName, value }) => [statName, value]))`, calculator.context)));
    // Two fire weapons have Taboo Doomfire's skills; the Doomfire's aura does not boost Vitiation or Execration.
    assert.deepEqual(stats("char1"), { "ex might": 8, "dmg cap (sp)": 4, "ca dmg amp": 6, "sp ca dmg cap": 3 });
    // Guile counts the one Allowater's Taboo weapon and is boosted by the Allowater's aura.
    vm.runInContext(`
        calcData.chars.char2 = { tags: ["element:water"] };
        calcData.sSkills.push({ value: 100, aura: "Taboo Allowater's" });
    `, calculator.context);
    assert.deepEqual(stats("char2"), { "skill dmg amp": 6 });
});

test("Fortified grants DEF per weapon of its source weapon's type, up to 20 per copy", () => {
    const calculator = createCalculator();
    const def = count => {
        vm.runInContext(`calcData.weaps = Array.from({ length: ${count} }, (_, i) => ({ slot: "wp" + (i + 1), id: String(i), type: i % 2 ? "Katana" : "katana", skills: [] }));
            calcData.weaps.push({ slot: "mh", id: "x", type: "sabre", skills: [] });
            calcData.chars.char1 = { tags: [] };`, calculator.context);
        return vm.runInContext(`calcCharStats("char1").find(s => s.statName === "def")?.value`, calculator.context);
    };
    // The skill names "Blade" but counts the source weapon's type (katana).
    calculator.addSkill("Fortified Blade");
    assert.equal(calculator.warnings, 0);
    assert.equal(def(3), 12);
    assert.equal(def(7), 20);
});

test("standardized event weapon skills resolve their element and MC mainhand restriction", () => {
    const calculator = createCalculator();
    vm.runInContext(`teamData.mhUncap = "3"; teamData.wp1Uncap = "3";`, calculator.context);
    calculator.addSkill("Armed Blaze", "wp1");
    calculator.addSkill("Willed Blaze", "wp1");
    calculator.addSkill("Synchronized Artistry", "mh");
    calculator.addSkill("Technical Artistry", "wp1");
    calculator.addSkill("Covert Artistry", "mh");
    assert.equal(calculator.warnings, 0);
    const stats = tags => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats("char1").map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    assert.deepEqual(stats(["mc", "element:fire"]), { "ex might": 15, da: 20, ta: 10, hp: 12, "weapon ca dmg": 20 });
    assert.deepEqual(stats(["element:fire"]), { "ex might": 15, hp: 12 });
    assert.deepEqual(stats(["mc", "element:water"]), { da: 20, ta: 10, "weapon ca dmg": 20 });
});

test("Memoria Azuria boosts every ally and light allies as the mainhand", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weapons = { memoria: { element: "light" } };
        document.querySelector("#mh").dataset = { itemId: "memoria" };
        document.querySelector("#wp1").dataset = { itemId: "memoria" };
        teamData.mhUncap = "4";
    `, calculator.context);
    calculator.addSkill("Bonds of Blue", "mh");
    calculator.addSkill("Always and Forever", "mh");
    calculator.addSkill("Always and Forever", "wp1");
    assert.equal(calculator.warnings, 0);
    const stats = tags => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars.char1 = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats("char1").map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    assert.deepEqual(stats(["element:light"]), { "ex might": 18, "ca dmg cap": 10 });
    assert.deepEqual(stats(["element:dark"]), { "ex might": 18 });
});

test("Trituration counts Militis weapons as the mainhand or a valid auxiliary weapon", () => {
    const calculator = createCalculator();
    const might = (slot, mc, mainhandElement = "light", militis = 1) => {
        vm.runInContext(`
            calcData.wSkills = [];
            teamData[${JSON.stringify(slot + "Uncap")}] = "3"; // Militis weapons stop at 3★ (SL10)
            calcData.sSkills = [{ value: 100, aura: "Knightcode's" }];
            calcData.mc = ${JSON.stringify(mc)};
            calcData.weaps = [
                { slot: "mh", id: "a", type: "sabre", element: ${JSON.stringify(mainhandElement)}, series: ${militis > 1 ? '"militis"' : '"omega"'}, skills: [] },
                { slot: "wp1", id: "b", type: "sabre", element: "light", series: "militis", skills: [] },
                ...Array.from({ length: ${Math.max(0, militis - 2)} }, (_, i) => ({ slot: "wp" + (i + 2), id: "c" + i, type: "axe", element: "fire", series: "militis", skills: [] }))
            ];
            calcData.chars.char1 = { tags: ["element:light"] };
        `, calculator.context);
        calculator.addSkill("Knightcode's Trituration", slot);
        return vm.runInContext(`calcCharStats("char1").find(s => s.statName === "omega might")?.value`, calculator.context);
    };
    const aux = { auxiliary: true, weaponTypes: ["sabre", "axe"] };
    // One Militis weapon, boosted 100% by the Omega aura.
    assert.equal(might("mh", { auxiliary: false, weaponTypes: [] }), 46);
    assert.equal(might("wp1", aux), 46);
    assert.equal(might("wp1", { auxiliary: false, weaponTypes: ["sabre"] }), 0);
    assert.equal(might("wp1", { auxiliary: true, weaponTypes: ["axe"] }), 0);
    assert.equal(might("wp1", aux, "dark"), 0);
    assert.equal(might("wp2", aux, "light", 3), 0);
    // Three Militis weapons reach the 46 per-copy cap before the aura doubles it.
    assert.equal(might("mh", aux, "light", 3), 92);
    assert.equal(calculator.warnings, 0);
});

test("Beast Essence grants DMG cap by skill level to its element", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        weapons = { qilin: { element: "dark" } };
        for (const slot of ["wp1", "wp2"]) document.querySelector("#" + slot).dataset = { itemId: "qilin" };
        teamData.wp1Uncap = "4"; teamData.wp2Uncap = "5";
        calcData.chars.char1 = { tags: ["element:dark"] };
        calcData.chars.char2 = { tags: ["element:fire"] };
    `, calculator.context);
    calculator.addSkill("Culmination of Nightfall", "wp1");
    calculator.addSkill("Essence of the West", "wp2");
    assert.equal(calculator.warnings, 0);
    assert.equal(vm.runInContext(`calcCharStats("char1")[0].value`, calculator.context), 17);
    assert.equal(vm.runInContext(`calcCharStats("char2").length`, calculator.context), 0);
});

test("beast positional skills target only the matching-element ally in their party position", () => {
    const calculator = createCalculator();
    vm.runInContext(`
        teamData.wp1Uncap = "4"; teamData.wp2Uncap = "4"; teamData.wp3Uncap = "3";
        calcData.sSkills = [{ value: 100, aura: "Inferno's" }, { value: 100, aura: "Hoarfrost's" }];
    `, calculator.context);
    calculator.addSkill("Inferno's Second Insignia", "wp1");
    calculator.addSkill("Hoarfrost's Fourth Pursuit", "wp2");
    calculator.addSkill("Ventosus's First Dash", "wp3");
    assert.equal(calculator.warnings, 0);
    const stats = (charSlot, tags) => Object.fromEntries(JSON.parse(vm.runInContext(`
        calcData.chars[${JSON.stringify(charSlot)}] = { tags: ${JSON.stringify(tags)} };
        JSON.stringify(calcCharStats(${JSON.stringify(charSlot)}).map(({ statName, value }) => [statName, value]));
    `, calculator.context)));
    // char1 is party slot 2; Insignia's turn damage is not boosted.
    assert.deepEqual(stats("char1", ["element:fire"]), { "normal might": 36, "turn dmg": 5 });
    assert.deepEqual(stats("char2", ["element:fire"]), {});
    // char3 is party slot 4; the charge bar penalty is not boosted.
    assert.deepEqual(stats("char3", ["element:water"]), { "bonus dmg": 24, "charge bar gain": -30 });
    assert.deepEqual(stats("char1", ["element:water"]), {});
    assert.deepEqual(stats("mc", ["mc", "element:wind"]), { ta: 5 });

    // Terra's Third Spur has no SL10 data.
    calculator.addSkill("Terra's Third Spur", "wp3");
    assert.equal(calculator.warnings, 1);
});

test("Deathstrike, Fourth Pursuit and Deceitful Fallacy are mutually exclusive", () => {
    const calculator = createCalculator();
    const bonusDmg = () => vm.runInContext(`
        calcData.chars.char3 = { tags: ["element:water"] };
        calcCharStats("char3").find(s => s.statName === "bonus dmg").value;
    `, calculator.context);
    vm.runInContext(`teamData.wp1Uncap = "4"; teamData.wp2Uncap = "4"; teamData.wp3Uncap = "4";`, calculator.context);
    calculator.addSkill("Dark Opus 3:echo:water:optimus", "mh");
    calculator.addSkill("Hoarfrost's Fourth Pursuit", "wp1");
    calculator.addSkill("Hoarfrost's Deathstrike", "wp2");
    calculator.addSkill("Hoarfrost's Deathstrike", "wp3");
    assert.equal(calculator.warnings, 0);
    // Fallacy (20) beats Pursuit (12) and two Deathstrikes (9); they never add together.
    assert.equal(bonusDmg(), 20);
    // A 100% aura makes Pursuit 24 and the Deathstrikes 18: Pursuit alone applies.
    vm.runInContext(`calcData.sSkills = [{ value: 100, aura: "Hoarfrost's" }];`, calculator.context);
    assert.equal(bonusDmg(), 24);
});

test("targets match every key, any value in a list, the MC flag and the party slot", () => {
    const { context } = createCalculator();
    const matches = (target, tags, slot = 2) => vm.runInContext(
        `matchesTarget(${JSON.stringify(target)}, ${JSON.stringify(tags)}, ${slot})`, context);
    const waterGunner = ["element:water", "weapon:gun", "weapon:sabre"];
    assert.equal(matches("all", []), true);
    assert.equal(matches(undefined, waterGunner), false);
    assert.equal(matches({ element: "water" }, waterGunner), true);
    assert.equal(matches({ element: ["fire", "water"] }, waterGunner), true);
    assert.equal(matches({ element: "water", weapon: ["bow", "gun"] }, waterGunner), true);
    assert.equal(matches({ element: "fire", weapon: ["bow", "gun"] }, waterGunner), false);
    assert.equal(matches({ element: "water", weapon: "bow" }, waterGunner), false);
    assert.equal(matches({ mc: true }, waterGunner), false);
    assert.equal(matches({ mc: true }, ["mc", ...waterGunner], 3), true);
    assert.equal(matches({ element: "water", slot: 2 }, waterGunner, 2), true);
    assert.equal(matches({ element: "water", slot: [1, 3] }, waterGunner, 2), false);
});

test("skill data stats use target, source and when with known keys", () => {
    const { context } = createCalculator();
    const problems = JSON.parse(vm.runInContext(`(() => {
        const targetKeys = new Set(["element", "weapon", "race", "mc", "slot"]);
        const sourceKeys = new Set(["slot"]);
        const whenKeys = new Set(["crit", "mainAllies", "elementAura"]);
        const oldKeys = ["affects", "requires", "affectsSlot", "requiresWeaponSlot", "requiresCrit", "requiresMainAllies", "mainSummonOnly", "requiresAura"];
        const problems = [];
        const checkTarget = (target, where) => {
            if (target === "all") return;
            if (!target || typeof target !== "object" || Array.isArray(target)) problems.push(where + ": target must be \\"all\\" or an object");
            else for (const key of Object.keys(target)) if (!targetKeys.has(key)) problems.push(where + ": unknown target key " + key);
        };
        const visit = (value, where) => {
            if (Array.isArray(value)) return value.forEach((v, i) => visit(v, where + "[" + i + "]"));
            if (!value || typeof value !== "object") return;
            if (typeof value.statName === "string") {
                // aura boosts apply grid-wide through their aura, not to a target
                if (value.aura === undefined) checkTarget(value.target, where);
                for (const key of oldKeys) if (key in value) problems.push(where + ": old key " + key);
                for (const key of Object.keys(value.source ?? {})) if (!sourceKeys.has(key)) problems.push(where + ": unknown source key " + key);
                for (const key of Object.keys(value.when ?? {})) if (!whenKeys.has(key)) problems.push(where + ": unknown when key " + key);
                if (value.when?.mainAllies) checkTarget(value.when.mainAllies.target, where + ".when.mainAllies");
                return;
            }
            for (const [key, v] of Object.entries(value)) visit(v, where + "." + key);
        };
        visit(weaponSkillData, "weaponSkillData");
        visit(weaponAwakeningData, "weaponAwakeningData");
        visit(summonAuraData, "summonAuraData");
        visit(characterPassiveData, "characterPassiveData");
        return JSON.stringify(problems);
    })()`, context));
    assert.deepEqual(problems, []);
});
