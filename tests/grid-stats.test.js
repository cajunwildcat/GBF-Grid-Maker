const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createGrid() {
    class Element {
        constructor() {
            this.dataset = {};
            this.style = {};
            this.children = [];
            const classes = new Set();
            this.classList = {
                add(name) { classes.add(name); },
                contains(name) { return classes.has(name); },
                toggle: (name, hidden) => { this.hidden = hidden; }
            };
        }
        appendChild(child) { this.children.push(child); return child; }
        replaceChildren() { this.children = []; }
        createTHead() { return this.appendChild(new Element()); }
        createTBody() { return this.appendChild(new Element()); }
        insertRow() { return this.appendChild(new Element()); }
        insertCell() { return this.appendChild(new Element()); }
        setAttribute(name, value) { this[name] = value; }
        addEventListener(name, handler) { this[`on${name}`] = handler; }
        querySelector() { return null; }
    }
    const elements = {};
    for (const id of ["wiki-controls", "grid-stats", "grid-stats-turn", "grid-stats-table", "mc", "char1", "char2", "char3", "mh",
        ...Array.from({ length: 12 }, (_, i) => `wp${i + 1}`),
        "s-main", "s-support", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2"]) {
        elements[id] = new Element();
        elements[id].id = id;
    }
    const storage = {};
    const timers = new Map();
    let timerId = 0;
    const context = vm.createContext({
        window: {},
        console,
        URL,
        setTimeout(callback, delay) {
            const id = ++timerId;
            timers.set(id, { callback, delay });
            return id;
        },
        clearTimeout(id) { timers.delete(id); },
        queueMicrotask() {},
        document: {
            querySelector: selector => elements[selector.slice(1)],
            createElement: () => new Element()
        },
        getSetLocalStorage(key, value = null) {
            if (value === null) return storage[key] ?? null;
            storage[key] = value;
        }
    });
    for (const file of ["skillData.js", "calcData.js", "searchOptions.js", "main.js", "sortable.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        characters = {
            fire: { element: "Fire", weapon: ["Axe"], race: ["Human"] },
            water: { element: "Water", weapon: ["Spear"], race: ["Draph"] }
        };
        weapons = {
            sword: {
                element: "fire", type: "sabre", maxUncap: 4,
                skill1: { name: "Inferno's Might", lvl: 0 },
                skill2: { name: "Inferno's Progression", lvl: 0 }
            }
        };
        summons = { aura: { pageName: "Aura", maxUncap: 4 } };
        summonAuraData.aura = { main: { 0: [{ value: 10, aura: "Inferno's" }], 4: [{ value: 37, aura: "Inferno's" }] } };
        teamData = { mc: "Fighter", char1: "Fire", char2: "Water", mhUncap: 4, "s-mainUncap": 4 };
    `, context);
    Object.assign(elements.mc.dataset, { itemId: "class" });
    Object.assign(elements.char1.dataset, { itemId: "fire" });
    Object.assign(elements.char2.dataset, { itemId: "water" });
    elements.char1.dataset.options = elements.char2.dataset.options = "characters";
    Object.assign(elements.mh.dataset, { itemId: "sword" });
    elements.wp1.dataset.options = elements.wp2.dataset.options = "weapons";
    Object.assign(elements["s-main"].dataset, { itemId: "aura" });
    elements.mc.style.backgroundImage = 'url("https://example.test/classes/tall/class.webp")';
    elements.char1.style.backgroundImage = 'url("https://example.test/characters/tall/fire.webp")';
    elements.char2.style.backgroundImage = 'url("https://example.test/characters/tall/water.webp")';
    return {
        elements, storage, context, timers,
        flushTimers() {
            const callbacks = [...timers.values()];
            timers.clear();
            callbacks.forEach(timer => timer.callback());
        },
        run: source => vm.runInContext(source, context)
    };
}

test("grid stats display party-specific results rounded without changing calculated values", () => {
    const grid = createGrid();
    grid.run('setRightSideContent("stats"); renderGridStats()');
    const [head, body] = grid.elements["grid-stats-table"].children;
    assert.deepEqual(body.children.map(row => row.children[0].textContent), ["might", "ele atk (prog)"]);
    const icons = head.children[0].children.slice(1).map(cell => cell.children[0]);
    assert.match(icons[0].src, /classes\/square\/class\.webp$/);
    assert.match(icons[1].src, /characters\/square\/fire\.webp$/);
    assert.equal(icons[3].src, "assets/empty-char-s.jpg");
    const row = body.children.find(row => row.children[0].textContent === "ele atk (prog)");
    assert.deepEqual(row.children.slice(1).map(cell => cell.textContent), ["1.64", "1.64", "0", undefined]);
    const actual = grid.run('calcCharStats("char1").find(s => s.statName === "ele atk (prog)").value');
    assert.ok(Math.abs(actual - 1.644) < 1e-10);

    grid.elements.char1.dataset.itemId = "water";
    grid.run("renderGridStats()");
    const updated = grid.elements["grid-stats-table"].children[1].children.find(row => row.children[0].textContent === "ele atk (prog)");
    assert.equal(updated.children[2].textContent, "0");
});

test("grid stats highlight capped values without rounding up to the cap", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test Caps"] = [
            { statName: "crit", affects: "element:fire", value: 110 },
            { statName: "crit", affects: "element:water", value: 99.999 },
            { statName: "might", affects: "element:fire", value: 1000 }
        ];
        weapons.sword.skill1 = { name: "Test Caps", lvl: 0 };
        weapons.sword.skill2 = null;
        renderGridStats();
    `);
    const rows = grid.elements["grid-stats-table"].children[1].children;
    const crit = rows.find(row => row.children[0].textContent === "crit");
    assert.equal(crit.children[2].textContent, "100");
    assert.equal(crit.children[2].classList.contains("capped-stat"), true);
    assert.equal(crit.children[3].textContent, "100");
    assert.equal(crit.children[3].classList.contains("capped-stat"), false);
    assert.equal(crit.children[4].classList.contains("capped-stat"), false);
    const might = rows.find(row => row.children[0].textContent === "might");
    assert.equal(might.children[2].classList.contains("capped-stat"), false);
});

test("Voltage counts equipped weapons of the source type, stacks, and updates when the grid changes", () => {
    const grid = createGrid();
    grid.run(`
        weapons.sword.skill1 = { name: "Sword Voltage II" };
        weapons.sword.skill2 = null;
        weapons.otherSword = { element: "water", type: "sabre", skill1: { name: "Sword Voltage" } };
        weapons.dagger = { element: "fire", type: "dagger" };
    `);
    grid.elements.wp1.dataset.itemId = "otherSword";
    grid.elements.wp2.dataset.itemId = "dagger";
    grid.run("renderGridStats()");
    const stats = slot => JSON.parse(grid.run(`JSON.stringify(calcCharStats("${slot}"))`));
    assert.equal(stats("char1").find(s => s.statName === "ex might (sp)").value, 24);
    assert.equal(stats("char2").find(s => s.statName === "ex might (sp)").value, 24);
    grid.elements.wp2.dataset.itemId = "otherSword";
    grid.elements.wp10.dataset.itemId = "otherSword";
    grid.run("renderGridStats()");
    assert.equal(stats("char1").find(s => s.statName === "ex might (sp)").value, 80);
    grid.elements.wp1.dataset.itemId = "";
    grid.elements.wp2.dataset.itemId = "";
    grid.elements.wp10.dataset.itemId = "";
    grid.run("renderGridStats()");
    assert.equal(stats("char1").find(s => s.statName === "ex might (sp)").value, 8);
});

test("Resonator requires any three identical weapon IDs and applies to its element", () => {
    const grid = createGrid();
    grid.run(`
        weapons.sword.skill1 = { name: "Amber Resonator" };
        weapons.sword.skill2 = null;
        weapons.sword.element = "earth";
        weapons.copy = { element: "water", type: "dagger" };
        weapons.other = { element: "water", type: "dagger" };
        characters.earth = { element: "Earth", weapon: [], race: [] };
    `);
    grid.elements.char1.dataset.itemId = "earth";
    grid.elements.wp1.dataset.itemId = "copy";
    grid.elements.wp2.dataset.itemId = "copy";
    grid.elements.wp3.dataset.itemId = "other";
    grid.run("renderGridStats()");
    const stats = slot => Object.fromEntries(JSON.parse(grid.run(`JSON.stringify(calcCharStats("${slot}"))`)).map(s => [s.statName, s.value]));
    assert.deepEqual(stats("char1"), { "ex might": 0, def: 0, "dmg cap (sp)": 0 });
    grid.elements.wp3.dataset.itemId = "copy";
    grid.run("renderGridStats()");
    assert.deepEqual(stats("char1"), { "ex might": 40, def: 25, "dmg cap (sp)": 7 });
    assert.deepEqual(stats("char2"), {});
    grid.elements.wp3.dataset.itemId = "";
    grid.run("renderGridStats()");
    assert.equal(stats("char1")["ex might"], 0);
    for (const slot of ["wp1", "wp2", "wp3"]) grid.elements[slot].dataset.itemId = "sword";
    grid.run("renderGridStats()");
    assert.deepEqual(stats("char1"), { "ex might": 160, def: 100, "dmg cap (sp)": 20 });
});

test("Vivification counts each weapon once by unlocked matching Omega skills, even when their data is missing", () => {
    const grid = createGrid();
    grid.context.console = { log() {}, warn() {}, error: console.error };
    grid.run(`
        weapons.sword.skill1 = { name: "Iron's Vivification" };
        weapons.sword.skill2 = { name: "Ironflame's Might" };
        weapons.sword.skill3 = { name: "Ironflame's Garrison" };
        weapons.match = { element: "water", type: "spear", skill1: { name: "Ironflame's Progression", lvl: 150 } };
        weapons.other = { element: "fire", type: "sabre", skill1: { name: "Oceansoul's Might" } };
        summonAuraData.aura.main[4] = [{ value: 300, aura: "Ironflame's" }];
        teamData.wp1Uncap = "3";
    `);
    grid.elements.wp1.dataset.itemId = "match";
    grid.elements.wp2.dataset.itemId = "other";
    const values = () => Object.fromEntries(JSON.parse(grid.run('JSON.stringify(calcCharStats("char2"))')).map(s => [s.statName, s.value]));
    grid.run("renderGridStats()");
    assert.equal(values()["ex might"], 2);
    assert.equal(values()["dmg cap"], 1);
    grid.run('teamData.wp1Uncap = "4"; renderGridStats()');
    assert.equal(values()["ex might"], 4);
    assert.equal(values()["dmg cap"], 2);
    grid.elements.wp1.dataset.itemId = "";
    grid.run("renderGridStats()");
    assert.equal(values()["ex might"], 2);
    assert.equal(values()["dmg cap"], 1);
    grid.run(`
        weapons.match.skill1 = { name: "Ironflame's Might", upgrades: [{ name: "Inferno's Might", lvl: 150 }] };
        teamData.wp1Uncap = "3";
    `);
    grid.elements.wp1.dataset.itemId = "match";
    grid.run("renderGridStats()");
    assert.equal(values()["ex might"], 4);
    grid.run('teamData.wp1Uncap = "4"; renderGridStats()');
    assert.equal(values()["ex might"], 2);
    grid.run('weapons.match.skill1 = { name: "Ironflame\\\'s Might" }');
    for (let i = 1; i <= 12; i++) grid.elements[`wp${i}`].dataset.itemId = i <= 2 ? "sword" : "match";
    grid.run("renderGridStats()");
    assert.equal(values()["ex might"], 78);
    assert.equal(values()["dmg cap"], 20);
});

test("all Vivification names count only their corresponding Omega prefix", () => {
    const cases = [
        ["Iron's", "Ironflame's"], ["Ocean's", "Oceansoul's"], ["Life's", "Lifetree's"],
        ["Storm's", "Stormwyrm's"], ["Knight's", "Knightcode's"], ["Mist's", "Mistfall's"]
    ];
    for (const [prefix, omega] of cases) {
        const grid = createGrid();
        grid.run(`
            weapons.sword.skill1 = { name: ${JSON.stringify(`${prefix} Vivification`)} };
            weapons.sword.skill2 = null;
            weapons.match = { element: "water", type: "spear", skill1: { name: ${JSON.stringify(`${omega} Might`)} } };
        `);
        grid.elements.wp1.dataset.itemId = "match";
        grid.run("renderGridStats()");
        const stats = JSON.parse(grid.run('JSON.stringify(calcCharStats("char2"))'));
        assert.equal(stats.find(s => s.statName === "ex might").value, 2, prefix);
        assert.equal(stats.find(s => s.statName === "dmg cap").value, 1, prefix);
    }
});

test("HP inputs recalculate only their party slot and retain valid values on redraw", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test HP"] = [{ statName: "crit", affects: "all", value: info => 100 - info.hp }];
        weapons.sword.skill1 = { name: "Test HP", lvl: 0 };
        weapons.sword.skill2 = null;
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const head = table.children[0];
    assert.equal(head.children[1].children[0].textContent, "HP %");
    const inputs = head.children[1].children.slice(1).map(cell => cell.children[0]);
    assert.deepEqual(inputs.map(input => input.value), [100, 100, 100, 100]);
    assert.equal(inputs[1].min, "0");
    assert.equal(inputs[1].max, "100");
    inputs[1].valueAsNumber = 25.5;
    inputs[1].oninput();
    grid.flushTimers();
    let row = table.children[1].children[0];
    assert.deepEqual(row.children.slice(1).map(cell => cell.textContent), ["0", "74.5", "0", undefined]);
    assert.equal(table.children[0].children[1].children[2].children[0], inputs[1]);
    inputs[1].valueAsNumber = 0;
    inputs[1].oninput();
    grid.flushTimers();
    row = table.children[1].children[0];
    assert.equal(row.children[2].textContent, "100");
    assert.equal(row.children[2].classList.contains("capped-stat"), true);
    for (const invalid of [-1, 101, NaN]) {
        inputs[1].valueAsNumber = invalid;
        inputs[1].oninput();
        assert.equal(grid.run("gridStatsHP.char1"), 0);
    }
    grid.run("renderGridStats()");
    assert.equal(table.children[0].children[1].children[2].children[0].value, 0);
    assert.equal(table.children[1].children[0].children[2].textContent, "100");
});

test("HP wheel adjusts by one or ten, clamps, and debounces recalculation", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test HP"] = [{ statName: "crit", affects: "all", value: info => 100 - info.hp }];
        weapons.sword.skill1 = { name: "Test HP", lvl: 0 };
        weapons.sword.skill2 = null;
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const input = table.children[0].children[1].children[2].children[0];
    const scroll = (deltaY, shiftKey = false) => {
        let prevented = false;
        input.onwheel({ deltaY, shiftKey, preventDefault() { prevented = true; } });
        assert.equal(prevented, true);
    };
    scroll(1);
    scroll(1, true);
    assert.equal(input.value, 89);
    assert.equal(table.children[1].children[0].children[2].textContent, "0");
    assert.equal(grid.timers.size, 1);
    assert.equal([...grid.timers.values()][0].delay, 150);
    grid.flushTimers();
    assert.equal(table.children[1].children[0].children[2].textContent, "11");
    scroll(-1, true);
    scroll(-1, true);
    assert.equal(input.value, 100);
    grid.flushTimers();
    assert.equal(table.children[1].children[0].children[2].textContent, "0");
    grid.run("gridStatsHP.char1 = 1");
    scroll(1, true);
    assert.equal(input.value, 0);
    grid.run("renderGridStats()");
    assert.equal(grid.timers.size, 0);
    assert.equal(table.children[1].children[0].children[2].textContent, "100");
});

test("Ctrl-wheel moves HP to the next 25% boundary in the scroll direction", () => {
    const grid = createGrid();
    grid.run("renderGridStats()");
    const input = grid.elements["grid-stats-table"].children[0].children[1].children[2].children[0];
    const scroll = (deltaY, shiftKey = false) => {
        let prevented = false;
        input.onwheel({ deltaY, ctrlKey: true, shiftKey, preventDefault() { prevented = true; } });
        assert.equal(prevented, true);
    };
    input.valueAsNumber = 40;
    input.oninput();
    scroll(1);
    assert.equal(input.value, 25);
    scroll(-1);
    assert.equal(input.value, 50);
    input.valueAsNumber = 40;
    input.oninput();
    scroll(-1, true);
    assert.equal(input.value, 50);
    scroll(-1);
    scroll(-1);
    scroll(-1);
    assert.equal(input.value, 100);
    for (let i = 0; i < 5; i++) scroll(1);
    assert.equal(input.value, 0);
    assert.equal(grid.timers.size, 1);
    grid.flushTimers();
});

test("turn input debounces all party calculations and preserves concurrent HP changes", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test HP"] = [{ statName: "crit", affects: "all", value: info => 100 - info.hp }];
        weapons.sword.skill1 = { name: "Test HP", lvl: 0 };
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const turn = grid.elements["grid-stats-turn"];
    const hp = table.children[0].children[1].children[2].children[0];
    const row = name => table.children[1].children.find(entry => entry.children[0].textContent === name);
    assert.equal(turn.value, 1);
    assert.deepEqual(row("ele atk (prog)").children.slice(1).map(cell => cell.textContent), ["1.64", "1.64", "0", undefined]);
    hp.valueAsNumber = 50;
    hp.oninput();
    turn.valueAsNumber = 3;
    turn.oninput();
    assert.equal(grid.timers.size, 1);
    assert.equal([...grid.timers.values()][0].delay, 150);
    assert.equal(row("crit").children[2].textContent, "0");
    assert.equal(row("ele atk (prog)").children[2].textContent, "1.64");
    grid.flushTimers();
    assert.equal(row("crit").children[2].textContent, "50");
    assert.deepEqual(row("ele atk (prog)").children.slice(1).map(cell => cell.textContent), ["4.93", "4.93", "0", undefined]);

    for (const invalid of [0, -1, 2.5, NaN, Number.MAX_SAFE_INTEGER + 1]) {
        turn.valueAsNumber = invalid;
        turn.oninput();
        assert.equal(grid.run("gridStatsTurn"), 3);
        assert.equal(grid.timers.size, 0);
    }
    let prevented = false;
    turn.onwheel({ deltaY: 1, shiftKey: true, preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(turn.value, 1);
    turn.onwheel({ deltaY: -1, shiftKey: false, preventDefault() {} });
    assert.equal(turn.value, 2);
    grid.run("renderGridStats()");
    assert.equal(grid.timers.size, 0);
    assert.equal(turn.value, 2);
    assert.equal(row("ele atk (prog)").children[2].textContent, "3.29");
});

test("Draconic and provenance first skills follow the turn input in grid stats", () => {
    for (const series of ["draconic", "draconicprovenance"]) {
        const grid = createGrid();
        grid.run(`
            weapons.sword.series = "${series}";
            weapons.sword.skill1 = { name: "Wilnas's Firestorm", lvl: 0 };
            weapons.sword.skill2 = null;
            renderGridStats();
        `);
        const table = grid.elements["grid-stats-table"];
        const turn = grid.elements["grid-stats-turn"];
        const row = () => table.children[1].children.find(entry => entry.children[0].textContent === "ex might");
        assert.deepEqual(row().children.slice(1).map(cell => cell.textContent), ["2", "2", "0", undefined]);
        turn.valueAsNumber = 13;
        turn.oninput();
        grid.flushTimers();
        assert.deepEqual(row().children.slice(1).map(cell => cell.textContent), ["25", "25", "0", undefined]);
    }
});

test("selected Draconic Teluma skills calculate from their selection and weapon element", () => {
    const grid = createGrid();
    grid.elements.mh.dataset.itemId = "";
    grid.elements.wp1.dataset.itemId = "draconic";
    grid.run(`
        weapons.draconic = {
            series: "draconic", element: "fire", type: "spear", maxUncap: 4,
            skill1: null,
            skill2: { name: "Base Teluma" },
            skill3: { name: "Base Majesty" }
        };
        teamData.wp1Uncap = "3";
        teamData.draconicSkill2 = "fire";
        teamData.draconicSkill3 = "primal";
        summonAuraData.aura.main[4] = [{ value: 100, aura: "Fire's" }];
        renderGridStats();
    `);
    const stats = slot => Object.fromEntries(JSON.parse(grid.run(`JSON.stringify(calcCharStats("${slot}"))`)).map(({ statName, value }) => [statName, value]));
    assert.deepEqual(stats("char1"), { hp: 30, might: 30, "fire reduction": 30 });
    assert.deepEqual(stats("char2"), {});
});

test("right side selection is exclusive and saved", () => {
    const grid = createGrid();
    assert.equal(grid.run("rightSideContent"), "none");
    grid.run('setRightSideContent("wiki")');
    assert.equal(grid.storage.rightSideContent, "wiki");
    assert.equal(grid.elements["wiki-controls"].hidden, false);
    assert.equal(grid.elements["grid-stats"].hidden, true);
    grid.run('setRightSideContent("stats")');
    assert.equal(grid.storage.rightSideContent, "stats");
    assert.equal(grid.elements["wiki-controls"].hidden, true);
    assert.equal(grid.elements["grid-stats"].hidden, false);
    grid.run('setRightSideContent("none")');
    assert.equal(grid.elements["wiki-controls"].hidden, true);
    assert.equal(grid.elements["grid-stats"].hidden, true);
    assert.equal(grid.run("enableCalcs"), true);
});

test("clicking the MC icon imports the clipboard grid URL", async () => {
    const grid = createGrid();
    grid.context.navigator = { clipboard: { readText: async () => " https://example.test/beta/?c=abc&w=def&s=&mc=123 " } };
    grid.run('importURL = params => { globalThis.imported = params.toString(); }; renderGridStats()');
    const icons = grid.elements["grid-stats-table"].children[0].children[0].children.slice(1).map(cell => cell.children[0]);
    assert.equal(icons[1].onclick, undefined);
    await icons[0].onclick();
    assert.equal(grid.context.imported, "c=abc&w=def&s=&mc=123");
});

test("clipboard failures and invalid URLs do not invoke the grid importer", async () => {
    const grid = createGrid();
    const alerts = [];
    grid.context.alert = message => alerts.push(message);
    grid.context.console = { error() {} };
    grid.context.navigator = { clipboard: { readText: async () => { throw new Error("denied"); } } };
    grid.run('importURL = () => { globalThis.imported = true; }; renderGridStats()');
    const icon = grid.elements["grid-stats-table"].children[0].children[0].children[1].children[0];
    await icon.onclick();
    grid.context.navigator.clipboard.readText = async () => "not a URL";
    await icon.onclick();
    grid.context.navigator.clipboard.readText = async () => "https://example.test/?c=test";
    await icon.onclick();
    assert.equal(alerts.length, 3);
    assert.equal(grid.context.imported, undefined);
});

test("changing a weapon uncap queues a stats refresh even when the click stops propagation", () => {
    const grid = createGrid();
    grid.run(`
        setRightSideContent("stats");
        gridStatsUpdateQueued = false;
        addWeaponSkills = () => {};
        setButtonBackground = () => {};
        addUncapButton(document.querySelector("#mh"), "weapons", {}, 4, "sword");
    `);
    grid.elements.mh.children[0].onclick({ stopPropagation() {} });
    assert.equal(grid.run("gridStatsUpdateQueued"), true);
});

test("changing a summon uncap updates its aura while the stats panel is hidden", () => {
    const grid = createGrid();
    grid.run(`
        setButtonBackground = () => {};
        addSummonAuraCalc("s-support", "aura", 4);
        addUncapButton(document.querySelector("#s-support"), "summons", {}, 4, "aura");
    `);
    grid.elements["s-support"].children[0].dataset.toggled = "true";
    grid.elements["s-support"].children[0].onclick({ stopPropagation() {} });
    assert.equal(grid.run("calcData.sSkills[0].value"), 10);
});

test("swapping party members and weapons keeps calculation data assigned to their slots", () => {
    const grid = createGrid();
    grid.run(`
        calcData.chars = { 1: { tags: ["fire"] }, 2: { tags: ["water"] } };
        calcData.wSkills = [{ addedBy: "wp1" }, { addedBy: "wp1Awk" }];
        teamData.wp1 = "Sword";
    `);
    grid.run('swapItems({ item: document.querySelector("#char1"), swapItem: document.querySelector("#char2") })');
    assert.equal(grid.run('calcData.chars["1"].tags[0]'), "water");
    grid.run('swapItems({ item: document.querySelector("#wp1"), swapItem: document.querySelector("#wp2") })');
    assert.deepEqual(JSON.parse(grid.run("JSON.stringify(calcData.wSkills.map(s => s.addedBy))")), ["wp2", "wp2Awk"]);
});
