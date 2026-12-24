// Grid codes (gridCode.js), the packed grid in share URLs: every item ID in the item data, every uncap level,
// awakening, BF, quick summon, selectable skill option, gear and bullet survive encoding and decoding, and
// values the format doesn't know are kept through its escapes. format-continuity.test.js checks the same in
// the app, from teamData to a link and back.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { grandCypherDir } = require("./helpers/browser.js");

const root = path.join(__dirname, "..");
const context = vm.createContext({ TextEncoder, TextDecoder, Uint8Array });
for (const file of ["searchOptions.js", "gridCode.js"]) vm.runInContext(fs.readFileSync(path.join(root, file), "utf8"), context);
const run = code => vm.runInContext(code, context);
const encodeGridCode = run("encodeGridCode");
const decodeGridCode = run("decodeGridCode");
const keys = run("gridCodeSelectableKeys");

// The option sets' first metatags, as main.js passes them (gridCodeOptions).
const optionLists = run(`({
    opusSkill2: opusSkillOptions.skill2, opusSkill3: opusSkillOptions.skill3,
    ultimaSkill1: ultimaSkillOptions.skill1, ultimaSkill2: ultimaSkillOptions.skill2, ultimaSkill3: ultimaSkillOptions.skill3,
    draconicSkill2: draconicSkillOptions.skill2, draconicSkill3: draconicSkillOptions.skill3,
    destroyerSkill3: destroyerSkillOptions.skill3, ccwSkill2: ccwSkillOptions.skill2
})`);
const options = { selectableOptions: Object.fromEntries(Object.entries(optionLists).map(([key, list]) => [key, list.map(o => o.metatags[0])])) };

const itemData = grandCypherDir ? JSON.parse(fs.readFileSync(path.join(grandCypherDir, "grid-maker-mins.json"), "utf8")) : null;
const noItemData = itemData ? false : "needs a local The GrandCypher checkout (GRANDCYPHER_DIR)";

const levels = ["0", "1", "2", "3", "4", "5", "6", "t1", "t2", "t3", "t4", "t5"];
const characterAwakenings = ["balanced", "attack", "defense", "multiattack", "none"];
const weaponAwakenings = [null, "attack", "defense", "special", "ca", "skill", "healing", "multiattack", "empty"];
const bfs = [null, "atk", "skill", "ca", "ma", "dsr", "hp", "def", "dot"];
const quickSummons = [null, "main", "1", "2", "3", "4", "sub1", "sub2"];

// A grid in the form decodeGridCode returns: every slot present, empty ones null.
function grid(parts = {}) {
    const fill = (values, length) => Array.from({ length }, (_, i) => values?.[i] ?? null);
    return {
        mc: parts.mc ?? null,
        skills: fill(parts.skills, 3),
        characters: fill(parts.characters, 8),
        weapons: fill(parts.weapons, 13),
        summons: fill(parts.summons, 8),
        quickSummon: parts.quickSummon ?? null,
        selectable: parts.selectable ?? {},
        shield: parts.shield ?? null,
        mino: parts.mino ?? null,
        bullets: fill(parts.bullets, 6)
    };
}

function roundTrip(value, message) {
    const code = encodeGridCode(value, options);
    assert.match(code, /^[A-Za-z0-9_-]*$/, "URL-safe characters");
    assert.doesNotMatch(code, /A$/, "trailing zero characters are left out");
    // The first bit (the format version) is 0: the first character is one of the first 32.
    if (code) assert.ok("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdef".includes(code[0]), "version 0");
    // decodeGridCode builds its objects in another context, so compare plain copies.
    assert.deepEqual(JSON.parse(JSON.stringify(decodeGridCode(code, options))), value, message ?? code);
    return code;
}

const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
const cycle = (list, i) => list[i % list.length];

test("an empty grid is an empty code", () => {
    assert.equal(roundTrip(grid()), "");
});

test("every character ID with every level and awakening", { skip: noItemData }, () => {
    const ids = Object.keys(itemData.characters);
    assert.ok(ids.length > 1000);
    let n = 0;
    for (const slots of chunks(ids, 8)) {
        roundTrip(grid({ characters: slots.map(id => ({ id, level: cycle(levels, n), awk: cycle(characterAwakenings, n++) })) }));
    }
});

test("every weapon ID, including element-less entries, with every level, awakening and BF", { skip: noItemData }, () => {
    const ids = Object.keys(itemData.weapons);
    assert.ok(ids.some(id => id.endsWith("_note")));
    let n = 0;
    for (const slots of chunks(ids, 13)) {
        roundTrip(grid({ weapons: slots.map(id => ({ id, level: cycle(levels, n), awk: cycle(weaponAwakenings, n), bf: cycle(bfs, n++) })) }));
    }
});

test("every summon ID with every level", { skip: noItemData }, () => {
    let n = 0;
    for (const slots of chunks(Object.keys(itemData.summons), 8)) {
        roundTrip(grid({ summons: slots.map(id => ({ id, level: cycle(levels, n++) })) }));
    }
});

test("every class, ability, shield, mino and bullet ID", { skip: noItemData }, () => {
    const classes = Object.keys(itemData.classes);
    const abilities = Object.keys(itemData.abilities);
    const shields = Object.keys(itemData.shields);
    const minos = Object.keys(itemData.minos);
    const bullets = Object.keys(itemData.bullets);
    const rounds = Math.max(classes.length, Math.ceil(abilities.length / 3), shields.length, minos.length, Math.ceil(bullets.length / 6));
    for (let i = 0; i < rounds; i++) {
        roundTrip(grid({
            mc: cycle(classes, i),
            skills: [0, 1, 2].map(k => cycle(abilities, i * 3 + k)),
            shield: cycle(shields, i),
            mino: cycle(minos, i),
            bullets: [0, 1, 2, 3, 4, 5].map(k => cycle(bullets, i * 6 + k))
        }));
    }
});

test("every selectable weapon skill option and every quick summon", () => {
    for (const key of keys) assert.ok(options.selectableOptions[key]?.length, `${key} has options`);
    const rounds = Math.max(...keys.map(key => options.selectableOptions[key].length), quickSummons.length);
    for (let i = 0; i < rounds; i++) {
        const selectable = Object.fromEntries(keys.map(key => [key, cycle(options.selectableOptions[key], i)]));
        roundTrip(grid({ selectable, quickSummon: cycle(quickSummons, i) }));
        // One selection at a time too, so each key's code is checked on its own.
        for (const key of keys) roundTrip(grid({ selectable: { [key]: cycle(options.selectableOptions[key], i) } }));
    }
});

test("empty slots anywhere, and bullets with gaps", () => {
    const character = { id: "3040686000", level: "5", awk: "attack" };
    const weapon = { id: "1040910300", level: "t3", awk: null, bf: null };
    const summon = { id: "2040461000", level: "4" };
    roundTrip(grid({ characters: [null, character, null, null, null, null, null, character] }));
    roundTrip(grid({ weapons: [null, null, null, null, null, null, null, null, null, null, null, null, weapon] }));
    roundTrip(grid({ summons: [null, summon, null, null, null, null, null, summon] }));
    roundTrip(grid({ skills: [null, null, "440301_bw_umex3a"] }));
    roundTrip(grid({ bullets: [null, "30101", null, null, null, "41301"] }));
    roundTrip(grid({ mino: "18" }));
});

test("IDs and values outside the expected patterns are kept as strings", () => {
    const characters = ["3010686000", "3050686000", "3090686009", "3040686100", "4040686000", "30406860", "abc", "キャラ", "3040686000x"]
        .map(id => ({ id, level: "4", awk: "balanced" }));
    roundTrip(grid({ characters: characters.slice(0, 8) }));
    roundTrip(grid({ characters: characters.slice(8) }));
    const weapons = ["1000000000", "1090999900", "1040910301", "1040910300_note", "1040910300_other", "2040910300", "10409103", "x"]
        .map(id => ({ id, level: "5", awk: null, bf: null }));
    roundTrip(grid({ weapons }));
    roundTrip(grid({ summons: ["2000000000", "2090999000", "2040461001", "2140461000", "s"].map(id => ({ id, level: "0" })) }));
    roundTrip(grid({ mc: "100002", skills: ["solomonis_subhl_1", "zosimos_1", "440301_zz_ex1"] }));
    roundTrip(grid({ mc: "orologia", skills: ["440301_bw_ex1", "100001_sw_s1", "999901_kt_umex9a"] }));
    roundTrip(grid({ shield: "0042", mino: "mino", bullets: ["1e5", "-1", "99999999999999"] }));
    // An escaped string at the end of the code whose last bytes are zeros, which are left out of the code.
    roundTrip(grid({ bullets: [null, null, null, null, null, "b\u0000\u0000"] }));
    roundTrip(grid({ weapons: [{ id: "@", level: "5", awk: null, bf: null }] }));
    // Unknown enum values and levels.
    roundTrip(grid({
        characters: [{ id: "3040686000", level: "t6", awk: "spirit" }, { id: "3040686000", level: null, awk: null }],
        weapons: [{ id: "1040910300", level: "7", awk: "future", bf: "new bf" }],
        summons: [{ id: "2040461000", level: null }],
        quickSummon: "sub3",
        selectable: { opusSkill3: "a skill added later", ccwSkill2: "humanity" }
    }));
});

test("codes that are invalid or from a newer format version are rejected", () => {
    assert.throws(() => decodeGridCode("g", options), /version 1/, "first bit 1");
    assert.throws(() => decodeGridCode("Fk!3", options), /character/);
    assert.throws(() => decodeGridCode("Fk3/", options), /character/);
    // Data after the end of the grid.
    const code = encodeGridCode(grid({ mc: "440301" }), options);
    assert.throws(() => decodeGridCode(`${code}AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA_`, options), /end/);
});

test("random grids survive a round trip", { skip: noItemData }, () => {
    let seed = 12345;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const pick = list => list[Math.floor(random() * list.length)];
    const maybe = (value, chance = 0.7) => random() < chance ? value() : null;
    const ids = Object.fromEntries(["characters", "weapons", "summons", "classes", "abilities", "shields", "minos", "bullets"]
        .map(type => [type, Object.keys(itemData[type])]));
    for (let n = 0; n < 2000; n++) {
        roundTrip(grid({
            mc: maybe(() => pick(ids.classes)),
            skills: [0, 1, 2].map(() => maybe(() => pick(ids.abilities))),
            characters: Array.from({ length: 8 }, () => maybe(() => ({ id: pick(ids.characters), level: pick(levels), awk: pick(characterAwakenings) }), 0.5)),
            weapons: Array.from({ length: 13 }, () => maybe(() => ({ id: pick(ids.weapons), level: pick(levels), awk: pick(weaponAwakenings), bf: pick(bfs) }))),
            summons: Array.from({ length: 8 }, () => maybe(() => ({ id: pick(ids.summons), level: pick(levels) }))),
            quickSummon: pick(quickSummons),
            selectable: Object.fromEntries(keys.filter(() => random() < 0.3).map(key => [key, pick(options.selectableOptions[key])])),
            shield: maybe(() => pick(ids.shields), 0.2),
            mino: maybe(() => pick(ids.minos), 0.2),
            bullets: Array.from({ length: 6 }, () => maybe(() => pick(ids.bullets), 0.2))
        }));
    }
});

test("a full grid fits in about a hundred characters", { skip: noItemData }, () => {
    const ssr = type => Object.keys(itemData[type]).filter(id => id[2] === "4" && !id.includes("_"));
    const [characters, weapons, summons] = [ssr("characters"), ssr("weapons"), ssr("summons")];
    const code = roundTrip(grid({
        mc: "440301",
        skills: ["440301_bw_ex1", "100301_sw_ex1", "120401_wa_ex1"],
        characters: [0, 1, 2, 3, 4].map(i => ({ id: characters[i * 50], level: cycle(["5", "4", "t5"], i), awk: cycle(characterAwakenings, i) })),
        weapons: Array.from({ length: 13 }, (_, i) => ({ id: weapons[i * 100], level: cycle(["5", "t5", "4", "t2"], i), awk: cycle([null, "attack"], i), bf: null })),
        summons: Array.from({ length: 8 }, (_, i) => ({ id: summons[i * 30], level: cycle(["5", "t5", "4"], i) })),
        quickSummon: "1",
        selectable: { opusSkill2: "ca", opusSkill3: "stamina" }
    }));
    assert.ok(code.length <= 110, `${code.length} characters: ${code}`);
});
