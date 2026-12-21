const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ids = { michael: "3040440000", chichiri: "3040525000", koku: "3040571000", niyon: "3040038000", catura: "3020074000", ilsaFormal: "3040599000" };

function createCalculator(tags = ["element:fire"]) {
    const context = vm.createContext({ document: { querySelector: () => null, querySelectorAll: () => [] } });
    for (const file of ["mods.js", "skillData.js", "calcData.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        let teamData = {};
        enableCalcs = true;
        calcData.chars.char1 = { tags: ${JSON.stringify(tags)} };
    `, context);
    const run = source => vm.runInContext(source, context);
    return {
        run,
        add(slot, id, uncap = 4, trans) {
            run(`addCharacterPassiveCalc(${JSON.stringify(slot)}, ${JSON.stringify(id)}, ${JSON.stringify(uncap)}, ${JSON.stringify(trans)});`);
        },
        stats() {
            return Object.fromEntries(JSON.parse(run(`JSON.stringify(calcCharStats("char1").map(({ statName, value, frame }) => [statName + "|" + frame, value]))`)));
        }
    };
}

test("character passive data uses known ally types, levels, stats and aura prefixes", () => {
    const calculator = createCalculator();
    const problems = JSON.parse(calculator.run(`JSON.stringify(Object.entries(characterPassiveData).flatMap(([id, passives]) =>
        Object.entries(passives).flatMap(([type, levels]) => {
            const knownAuras = { ...omegaMods, ...optimusMods, ...odiousMods };
            return [
                ...(["main", "sub", "any"].includes(type) ? [] : [id + " has ally type " + type]),
                ...Object.keys(levels).filter(key => !summonUncapLevels.includes(key)).map(key => id + " has level " + key),
                ...Object.values(levels).flat().filter(effect => effect.aura ? !knownAuras[effect.aura] : !gridSkillCaps[effect.statName])
                    .map(effect => id + " has unknown " + (effect.aura ?? effect.statName))
            ];
        })))`));
    assert.deepEqual(problems, []);
});

test("character aura boosts apply as main or sub allies and are not capped", () => {
    const calculator = createCalculator();
    // 100 is the grid cap of fire omega; the 20 from Michael and 10 from Chichiri go past it.
    calculator.run(`calcData.wSkills = [
        { value: 100, statName: "fire omega", aura: "Ironflame's", target: "all", frame: "grid" },
        { value: 10, statName: "omega might", boostedBy: "Ironflame's", target: "all", frame: "grid" },
        { value: 10, statName: "normal might", boostedBy: "Inferno's", target: "all", frame: "grid" }
    ];`);
    calculator.add("char1", ids.michael);
    calculator.add("char4", ids.chichiri);
    // Koku boosts only the dark Omega aura.
    calculator.add("char2", ids.koku);
    const stats = calculator.stats();
    assert.equal(stats["omega might|grid"], 23); // 130% boost
    assert.equal(stats["normal might|grid"], 12); // 20% boost
    // Aura boosts are not listed as stats.
    assert.equal(Object.keys(stats).some(key => key.endsWith("|character")), false);
});

test("main-ally-only passives apply only from char1–char3 and at their uncap", () => {
    // Niyon's passives reach only wind allies.
    const fire = createCalculator();
    fire.add("char1", ids.niyon, 6, "t5");
    assert.deepEqual(fire.stats(), {});

    const calculator = createCalculator(["element:wind"]);
    calculator.add("char1", ids.niyon, 6, "t1");
    assert.deepEqual(calculator.stats(), {});
    calculator.add("char1", ids.niyon, 6, "t2");
    assert.deepEqual(calculator.stats(), { "perpetuity|character": 10, "da|character": 20, "ta|character": 10, "def|character": 30 });
    calculator.add("char1", ids.niyon, 6, "t5");
    assert.equal(calculator.stats()["dmg cap|character"], 10);
    calculator.run(`calcData.cSkills = [];`);
    calculator.add("char4", ids.niyon, 6, "t5");
    assert.deepEqual(calculator.stats(), {});
});

test("sub-ally-only passives apply only from sub slots and to their targets", () => {
    const earth = createCalculator(["element:earth"]);
    earth.add("char2", ids.catura, 3);
    assert.deepEqual(earth.stats(), {});
    earth.run(`calcData.cSkills = [];`);
    earth.add("char5", ids.catura, 3);
    assert.deepEqual(earth.stats(), { "ta|character": 5 });

    const fire = createCalculator();
    fire.add("char5", ids.catura, 3);
    assert.deepEqual(fire.stats(), {});
});

test("Ilsa (Formal) grants effects in order by the number of Gun- or Bow-specialty Water main allies", () => {
    const calculator = createCalculator(["element:water", "weapon:gun"]);
    calculator.add("char1", ids.ilsaFormal);
    const stats = others => calculator.run(`
        calcData.chars = { char1: { tags: ["element:water", "weapon:gun"] } };
        ${JSON.stringify(others)}.forEach((tags, i) => calcData.chars["char" + (i + 2)] = { tags });
        JSON.stringify(Object.fromEntries(calcCharStats("char1").map(({ statName, value }) => [statName, value])));
    `);
    assert.deepEqual(JSON.parse(stats([])), { "na dmg supp": 30000 });
    // Allies of another element or specialty don't count.
    assert.deepEqual(JSON.parse(stats([["element:water", "weapon:sabre"], ["element:fire", "weapon:bow"]])), { "na dmg supp": 30000 });
    assert.deepEqual(JSON.parse(stats([["element:water", "weapon:bow"]])), { "na dmg supp": 30000, "superior bonus dmg": 10 });
    assert.deepEqual(JSON.parse(stats([["element:water", "weapon:bow"], ["element:water", "weapon:gun", "weapon:dagger"]])),
        { "na dmg supp": 30000, "superior bonus dmg": 10, "flurry": 1 });
    calculator.run(`calcData.chars.mc = { tags: ["mc", "element:water", "weapon:gun"] };`);
    assert.deepEqual(JSON.parse(calculator.run(`JSON.stringify(Object.fromEntries(calcCharStats("char1").map(({ statName, value }) => [statName, value])))`)),
        { "na dmg supp": 30000, "superior bonus dmg": 10, "flurry": 1, "dmg cap": 10 });
    // A non-matching ally gets nothing, and Ilsa must be a main ally.
    calculator.run(`calcData.chars.char2 = { tags: ["element:water", "weapon:sabre"] };`);
    assert.equal(calculator.run(`calcCharStats("char2").length`), 0);
    calculator.run(`calcData.cSkills = [];`);
    calculator.add("char4", ids.ilsaFormal);
    assert.equal(calculator.run(`calcCharStats("char1").length`), 0);
});

test("character stats don't count toward grid caps or overskills", () => {
    const calculator = createCalculator(["element:wind"]);
    calculator.run(`calcData.wSkills = [{ value: 75, statName: "da", target: "all", frame: "grid" }];`);
    calculator.add("char1", ids.niyon, 6, "t2");
    const stats = calculator.stats();
    assert.equal(stats["da|grid"], 75);
    assert.equal(stats["da|character"], 20);
    assert.equal(stats["added hit|overskill"], undefined);
});
