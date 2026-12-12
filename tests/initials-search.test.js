const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = vm.createContext({
    window: {},
    fetch: () => new Promise(() => {}) // main.js starts loading item data when it loads
});
for (const file of ["searchOptions.js", "main.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
}

function labels(options, query) {
    return Array.from(context.filterSearchOptions(options, query), option => option.label);
}

test("word initials match incrementally and ignore case and punctuation", () => {
    const options = [
        { label: "Partly Powerful Popgun", metatags: [] },
        { label: "Partly-Powerful (Popgun)", metatags: [] },
        { label: "Powerful Partly Popgun", metatags: [] },
        { label: "Other", metatags: [] }
    ];
    assert.deepEqual(labels(options, " PP "), options.slice(0, 3).map(option => option.label));
    assert.deepEqual(labels(options, "pPo"), []);
    assert.deepEqual(labels(options, "PPP"), options.slice(0, 3).map(option => option.label));
    assert.deepEqual(labels(options, "p"), options.slice(0, 3).map(option => option.label));
});

test("initials ignore element qualifiers but retain other parenthesized words", () => {
    const options = [
        ...["Fire", "Water", "Earth", "Wind", "Light", "Dark"].map(element => ({
            label: `Caduceus (${element})`, jplabel: "杖 (闇)", metatags: []
        })),
        { label: "Caduceus (Deluxe)", metatags: [] },
        { label: "Crimson Dagger (Dark)", metatags: [] },
        { label: "Partly (Fire) Powerful Popgun", metatags: [] }
    ];
    assert.deepEqual(labels(options, "cd"), ["Caduceus (Deluxe)", "Crimson Dagger (Dark)"]);
    assert.deepEqual(labels(options, "杖闇"), []);
    assert.deepEqual(labels(options, "ppp"), ["Partly (Fire) Powerful Popgun"]);
    assert.deepEqual(labels(options, "caduceus (dark)"), ["Caduceus (Dark)"]);
    assert.deepEqual(labels(options, "dark"), ["Caduceus (Dark)", "Crimson Dagger (Dark)"]);
});

test("exact names rank first, then initials, then configured weights", () => {
    const options = [
        { label: "Alias", metatags: ["ppp"], weight: 100 },
        { label: "Partly Powerful Popgun", metatags: [], weight: -10 },
        { label: "Pretty Purple Parasol", metatags: [], weight: 2 },
        { label: "PPP", metatags: [], weight: -100 }
    ];
    assert.deepEqual(labels(options, "ppp"), [
        "PPP", "Pretty Purple Parasol", "Partly Powerful Popgun", "Alias"
    ]);
});

test("Japanese names, aliases, and blank searches retain their behavior", () => {
    const options = [
        { label: "First", jplabel: "赤い 青い 杖", metatags: [], weight: -1 },
        { label: "Second", jplabel: "赤青", metatags: ["alias"], weight: 10 }
    ];
    assert.deepEqual(labels(options, "赤青"), ["Second", "First"]);
    assert.deepEqual(labels(options, "alias"), ["Second"]);
    assert.deepEqual(labels(options, " "), ["First", "Second"]);
});

test("weapon options generate unaccented aliases without changing names or existing aliases", async () => {
    const data = {
        characters: {}, summons: {}, abilities: {}, classes: {}, minos: {}, shields: {}, bullets: {},
        weapons: {
            1: { pageName: "Claíomh Solais", jpname: "光の剣" },
            2: { pageName: "Hatsoiiłhał" },
            3: { pageName: "Piña Bestiary" },
            4: { pageName: "Plain Sword" },
            5: { pageName: "CLAÍOMH Ł" }
        }
    };
    const app = vm.createContext({
        window: { location: { search: "" } },
        URLSearchParams,
        fetch: async () => ({ json: async () => data })
    });
    for (const file of ["searchOptions.js", "main.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), app);
    }
    vm.runInContext(`
        const aliases = { "Claíomh Solais": ["existing alias"] };
        const weights = {};
        setupStaticButtons = setupButtonSearch = InitTeamContainer = InitSummonsContainer =
            InitWeaponsContainer = importURL = () => {};
    `, app);
    await app.window.onload();
    const weapons = vm.runInContext("wOptions", app);
    const search = query => Array.from(app.filterSearchOptions(weapons, query), option => option.label);

    assert.deepEqual(search("claiomh solais"), ["Claíomh Solais"]);
    assert.deepEqual(search("claiomh"), ["Claíomh Solais", "CLAÍOMH Ł"]);
    assert.deepEqual(search("hatsoiilhal"), ["Hatsoiiłhał"]);
    assert.deepEqual(search("pina"), ["Piña Bestiary"]);
    assert.deepEqual(search("existing alias"), ["Claíomh Solais"]);
    assert.deepEqual(search("Claíomh Solais"), ["Claíomh Solais"]);
    assert.deepEqual(Array.from(weapons[3].metatags), ["4"]);
    assert.equal(weapons[0].metatags[0], "1");
});
