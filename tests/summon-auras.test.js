const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ids = {
    colossusOmega: 2040034000, agni: 2040094000, wilnas: 2040398000, redHare: 2040361000, theDevil: 2040240000,
    belialSummer: 2040411000, sethlans: 2040171000, cassiopeia: 2040443000
};

function createCalculator() {
    const context = vm.createContext({ document: { querySelector: () => null, querySelectorAll: () => [] } });
    for (const file of ["mods.js", "skillData.js", "calcData.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        let teamData = {};
        enableCalcs = true;
        calcData.chars.char1 = { tags: ["element:fire"] };
    `, context);
    const run = source => vm.runInContext(source, context);
    return {
        run,
        equip(slot, id, uncap, trans) {
            run(`teamData[${JSON.stringify(slot + "Trans")}] = ${JSON.stringify(trans)}; addSummonAuraCalc(${JSON.stringify(slot)}, ${id}, ${JSON.stringify(uncap)});`);
        },
        // Applied aura boost per weapon skill prefix.
        auras() {
            return JSON.parse(run(`JSON.stringify(activeSummonSkills(calcData.sSkills).filter(s => s.aura).reduce((boosts, s) => ({ ...boosts, [s.aura]: (boosts[s.aura] ?? 0) + (typeof s.value === "function" ? s.value({ weapons: calcData.weaps }) : s.value) }), {}))`));
        },
        stats(hp = 100, turn = 1) {
            return JSON.parse(run(`JSON.stringify(calcCharStats("char1", ${hp}, ${turn}).map(({ statName, value, frame }) => [statName, value, frame]))`));
        }
    };
}

test("summon aura data lists only changed levels with known stats and aura prefixes", () => {
    const calculator = createCalculator();
    const problems = JSON.parse(calculator.run(`JSON.stringify(Object.entries(summonAuraData).flatMap(([id, auras]) =>
        Object.entries(auras).flatMap(([type, levels]) => {
            const knownAuras = { ...omegaMods, ...optimusMods, ...odiousMods };
            const keys = Object.keys(levels);
            return [
                ...(["main", "sub"].includes(type) ? [] : [id + " has aura type " + type]),
                ...keys.filter(key => !summonUncapLevels.includes(key)).map(key => id + " has level " + key),
                ...keys.slice(1).filter((key, i) => JSON.stringify(levels[key], (k, v) => typeof v === "function" ? [v({ hp: 100, turn: 1 }), v({ hp: 0, turn: 50 })] : v) ===
                    JSON.stringify(levels[keys[i]], (k, v) => typeof v === "function" ? [v({ hp: 100, turn: 1 }), v({ hp: 0, turn: 50 })] : v)).map(key => id + " repeats level " + key),
                ...Object.values(levels).flat().filter(effect => effect.aura ? !knownAuras[effect.aura] : !gridSkillCaps[effect.statName])
                    .map(effect => id + " has unknown " + (effect.aura ?? effect.statName))
            ];
        })))`));
    assert.deepEqual(problems, []);
});

test("summon auras use the highest listed level at or below the summon's uncap", () => {
    const calculator = createCalculator();
    const omega = (uncap, trans) => { calculator.equip("s-main", ids.colossusOmega, uncap, trans); return calculator.auras()["Ironflame's"]; };
    assert.equal(omega(0), 50);
    assert.equal(omega(2), 50);
    assert.equal(omega(3), 100);
    assert.equal(omega(5), 140);
    assert.equal(omega(6, "t2"), 140);
    assert.equal(omega(6, "t3"), 150);
    assert.equal(omega(6, "t5"), 170);

    // Agni's sub aura starts at the first transcendence stage.
    calculator.equip("s-main", ids.agni, 0);
    calculator.equip("s-sub1", ids.agni, 5);
    assert.deepEqual(calculator.stats(), []);
    calculator.equip("s-sub1", ids.agni, 6, "t1");
    assert.deepEqual(calculator.stats(), [["elem atk", 10, "summon"], ["hp", 10, "summon"]]);
});

test("sub auras apply from every non-main summon slot and once per summon", () => {
    const calculator = createCalculator();
    calculator.equip("s1", ids.wilnas, 3);
    assert.deepEqual(calculator.auras(), { "Fire's": 20, "Hellfire's": 20, "Inferno's": 20 });

    calculator.equip("s-sub1", ids.wilnas, 0);
    calculator.equip("s-sub2", ids.wilnas, 4);
    assert.deepEqual(calculator.auras(), { "Fire's": 40, "Hellfire's": 40, "Inferno's": 40 });
    calculator.equip("s-sub2", ids.wilnas, 0);
    assert.deepEqual(calculator.auras(), { "Fire's": 20, "Hellfire's": 20, "Inferno's": 20 });
    calculator.equip("s1", ids.wilnas, 0);
    assert.deepEqual(calculator.auras(), { "Fire's": 10, "Hellfire's": 10, "Inferno's": 10 });

    // A main aura and a sub aura of the same summon both apply.
    calculator.equip("s-main", ids.wilnas, 4);
    assert.deepEqual(calculator.stats(), [["elem atk", 140, "summon"]]);
    assert.equal(calculator.auras()["Fire's"], 10);
});

test("only the highest HP boost from sub auras applies", () => {
    const calculator = createCalculator();
    calculator.equip("s-sub1", ids.redHare, 3);
    calculator.equip("s-sub2", ids.theDevil, 4);
    assert.deepEqual(calculator.stats(), [["hp", 30, "summon"]]);
    calculator.equip("s-sub2", ids.theDevil, 3);
    assert.deepEqual(calculator.stats(), [["hp", 25, "summon"]]);
});

test("summon stats are listed apart from grid stats and do not count toward grid caps", () => {
    const calculator = createCalculator();
    calculator.run(`
        weaponSkillData["Test Elemental ATK"] = [{ statName: "elem atk", target: "all", value: 50 }];
        addWeaponSkillCalcData({ name: "Test Elemental ATK" }, "wp1");
    `);
    calculator.equip("s-main", ids.belialSummer, 4);
    assert.deepEqual(calculator.stats(), [["elem atk", 40, "grid"], ["elem atk", 130, "summon"]]);
});

test("summon auras that scale with turns or need an HP threshold use the grid stats inputs", () => {
    const calculator = createCalculator();
    calculator.equip("s-main", ids.sethlans, 0);
    assert.deepEqual(calculator.stats(100, 1), [["elem atk", 60, "summon"]]);
    assert.deepEqual(calculator.stats(100, 3), [["elem atk", 68, "summon"]]);
    assert.deepEqual(calculator.stats(100, 50), [["elem atk", 100, "summon"]]);

    calculator.run(`calcData.chars.char1 = { tags: ["element:wind"] };`);
    calculator.equip("s-main", ids.agni, 0);
    calculator.equip("s-sub1", ids.cassiopeia, 3);
    assert.deepEqual(calculator.stats(80), [["dmg supp", 50000, "summon"]]);
    assert.deepEqual(calculator.stats(79), [["dmg supp", 0, "summon"]]);
});

test("Odious summon main auras grow with each equipped Odious weapon of their element", () => {
    const calculator = createCalculator();
    const belmervolk = 2040446000;
    const boost = uncap => { calculator.equip("s-main", belmervolk, uncap); return calculator.auras()["Taboo Doomfire's"]; };
    calculator.run(`calcData.weaps = [
        { series: "odious", element: "fire" }, { series: "odious", element: "fire" },
        { series: "odious", element: "water" }, { series: "optimus", element: "fire" }
    ];`);
    assert.equal(boost(0), 40 + 2 * 5);
    assert.equal(boost(3), 80 + 2 * 10);
    assert.equal(boost(4), 100 + 2 * 12.5);
    assert.equal(boost(5), 120 + 2 * 15);

    // The listed maximum includes the base boost, so four weapons reach it.
    calculator.run(`calcData.weaps = Array.from({ length: 4 }, () => ({ series: "odious", element: "fire" }));`);
    assert.equal(boost(0), 60);
    assert.equal(boost(5), 180);
    calculator.run(`calcData.weaps = Array.from({ length: 13 }, () => ({ series: "odious", element: "fire" }));`);
    assert.equal(boost(3), 120);
    assert.equal(boost(5), 180);
    // The boosted aura applies to Odious weapon skills.
    calculator.run(`calcData.wSkills = [{ value: 10, statName: "od might", target: "all", boostedBy: "Taboo Doomfire's", frame: "grid" }];`);
    assert.deepEqual(calculator.stats(), [["od might", 10 * (1 + 180 / 100), "grid"]]);
});

test("supplemental damage from Robur summons and Belial is mutual-highest", () => {
    const calculator = createCalculator();
    const belial = 2040347000;
    const soulInvoker = 2040436000;
    const vepar = 2040441000;
    calculator.run(`calcData.chars.char1 = { tags: ["element:fire", "element:dark"] };`);
    calculator.equip("s1", belial, 4);
    calculator.equip("s2", soulInvoker, 3);
    calculator.equip("s3", vepar, 0);
    assert.deepEqual(calculator.stats(100), [["dmg supp", 50000, "summon"]]);
    // Below the Robur summons' HP threshold, Belial's applies.
    assert.deepEqual(calculator.stats(50), [["dmg supp", 30000, "summon"]]);
});

test("Optimus summons' transcended Elemental ATK applies only as the main summon", () => {
    const calculator = createCalculator();
    calculator.equip("s-support", ids.agni, 6, "t5");
    assert.deepEqual(calculator.stats(), []);
    assert.equal(calculator.auras()["Inferno's"], 170);
    calculator.equip("s-main", ids.agni, 6, "t4");
    assert.deepEqual(calculator.stats(), [["elem atk", 30, "summon"]]);
});
