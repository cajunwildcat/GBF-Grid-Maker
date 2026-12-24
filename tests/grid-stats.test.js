const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createGrid() {
    class Element {
        constructor(tagName = "") {
            this.tagName = tagName;
            this.dataset = {};
            this.style = {};
            this.children = [];
            const classes = new Set();
            this.classList = {
                add(...names) { names.forEach(name => classes.add(name)); },
                contains(name) { return classes.has(name); },
                toggle: (name, hidden) => { this.hidden = hidden; }
            };
        }
        appendChild(child) { child.parentElement = this; this.children.push(child); return child; }
        remove() {
            this.parentElement.children = this.parentElement.children.filter(child => child !== this);
            this.parentElement = null;
        }
        replaceChildren() { this.children = []; }
        createTHead() { return this.appendChild(new Element()); }
        createTBody() { return this.appendChild(new Element()); }
        insertRow() { return this.appendChild(new Element()); }
        insertCell() { return this.appendChild(new Element()); }
        setAttribute(name, value) { this[name] = value; }
        addEventListener(name, handler) { this[`on${name}`] = handler; }
        querySelectorAll(selector) {
            return this.children.flatMap(child => [
                ...((selector.startsWith(".") && child.classList.contains(selector.slice(1))) ||
                    (selector.startsWith("#") && child.id === selector.slice(1)) ||
                    child.tagName === selector ? [child] : []),
                ...child.querySelectorAll(selector)
            ]);
        }
        querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    }
    const elements = {};
    for (const id of ["wiki-controls", "grid-stats", "grid-stats-turn", "grid-stats-arcarum", "grid-stats-buff-crit", "grid-stats-table", "mc", "char1", "char2", "char3", "mh",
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
        fetch: () => new Promise(() => {}), // main.js starts loading item data when it loads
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
            querySelectorAll: selector => Object.values(elements).flatMap(element => [
                ...(selector.startsWith("#") && element.id === selector.slice(1) ? [element] : []),
                ...element.querySelectorAll(selector)
            ]),
            createElement: tagName => new Element(tagName)
        },
        getSetLocalStorage(key, value = null) {
            if (value === null) return storage[key] ?? null;
            storage[key] = value;
        }
    });
    for (const file of ["mods.js", "skillData.js", "calcData.js", "searchOptions.js", "gridCode.js", "main.js", "v1urls.js", "sortable.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        gridStatsAvailable = enableCalcs = true;
        // These tests check weapon, summon and passive stats only: characters have no awakening stats.
        characterAwakening = () => ({ atk: 0, hp: 0, stats: [] });
        characters = {
            fire: { element: "Fire", weapon: ["Axe"], race: ["Human"] },
            water: { element: "Water", weapon: ["Spear"], race: ["Draph"] }
        };
        classes = { class: { name: "Fighter", weapons: ["Sabre", "Axe"] } };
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
    grid.run(`
        weaponSkillData["Test Display"] = [{ statName: "normal might", target: { element: "fire" }, value: 1.644 }];
        weapons.sword.skill1 = { name: "Test Display", lvl: 0 };
        weapons.sword.skill2 = null;
        setRightSideContent("stats");
        renderGridStats();
    `);
    const [head, body] = grid.elements["grid-stats-table"].children;
    assert.deepEqual(body.children.map(row => row.children[0].textContent), ["normal might"]);
    const icons = head.children[0].children.slice(1).map(cell => cell.children[0]);
    assert.match(icons[0].src, /classes\/square\/class\.webp$/);
    assert.match(icons[1].src, /characters\/square\/fire\.webp$/);
    assert.equal(icons[3].src, "assets/empty-char-s.webp");
    const row = body.children[0];
    assert.deepEqual(row.children.slice(1).map(cell => cell.textContent), ["1.64", "1.64", "0", undefined]);
    const actual = grid.run('calcCharStats("char1").find(s => s.statName === "normal might").value');
    assert.ok(Math.abs(actual - 1.644) < 1e-10);

    grid.elements.char1.dataset.itemId = "water";
    grid.run("renderGridStats()");
    const updated = grid.elements["grid-stats-table"].children[1].children[0];
    assert.equal(updated.children[2].textContent, "0");
});

test("grid stats highlight capped values without rounding up to the cap", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test Caps"] = [
            { statName: "crit", target: { element: "fire" }, value: 110 },
            { statName: "crit", target: { element: "water" }, value: 99.999 },
            { statName: "normal might", target: { element: "fire" }, value: 1000 }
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
    const might = rows.find(row => row.children[0].textContent === "normal might");
    assert.equal(might.children[2].classList.contains("capped-stat"), false);
});

test("grid stats render and remove weapon-specific awakening effects", () => {
    const grid = createGrid();
    grid.run(`
        weapons.sword.skill1 = null;
        weapons.sword.skill2 = null;
        weapons.world = { pageName: "Worldvexing Angelos", awakening: "angelos", element: "earth", type: "harp" };
        teamData.wp1Awk = "attack";
    `);
    grid.elements.wp1.dataset.itemId = "world";
    grid.run("renderGridStats()");
    const row = name => grid.elements["grid-stats-table"].children[1].children.find(r => r.children[0].textContent === name);
    assert.deepEqual(row("ex might").children.slice(1).map(cell => cell.textContent), ["10", "10", "0", undefined]);
    assert.deepEqual(row("na dmg cap").children.slice(1).map(cell => cell.textContent), ["10", "10", "0", undefined]);
    grid.run('delete teamData.wp1Awk; renderGridStats()');
    assert.equal(row("ex might"), undefined);
});

test("MC awakening targeting uses both class proficiencies, not the mainhand type", () => {
    const grid = createGrid();
    grid.run(`
        weapons.sword.skill1 = null;
        weapons.sword.skill2 = null;
        weapons.celestial = { awakening: "celestial", element: "water", type: "axe" };
        weapons.world = { pageName: "Worldstorming Aetos", awakening: "aetos", element: "earth", type: "harp" };
        teamData.wp1Awk = "attack";
        teamData.wp2Awk = "skill";
    `);
    grid.elements.wp1.dataset.itemId = "celestial";
    grid.elements.wp2.dataset.itemId = "world";
    grid.run("renderGridStats()");
    const row = name => grid.elements["grid-stats-table"].children[1].children.find(r => r.children[0].textContent === name);
    assert.equal(row("ex might").children[1].textContent, "10");
    assert.equal(row("skill dmg cap").children[1].textContent, "0");
    grid.run('classes.class.weapons = ["Spear", "Dagger"]; renderGridStats()');
    assert.equal(row("ex might").children[1].textContent, "0");
    assert.equal(row("normal might").children[1].textContent, "10");
    assert.equal(row("skill dmg cap").children[1].textContent, "20");
    assert.equal(row("ta").children[1].textContent, "0");
});

test("missing class proficiency data does not warn or assume the mainhand type", () => {
    const grid = createGrid();
    const warnings = [];
    grid.context.console = { warn: message => warnings.push(message) };
    grid.run(`
        delete classes.class.weapons;
        weapons.sword.skill1 = null;
        weapons.sword.skill2 = null;
        weapons.sword.awakening = "celestial";
        teamData.mhAwk = "attack";
        renderGridStats();
    `);
    assert.deepEqual(warnings, []);
    assert.equal(grid.run('calcCharStats("mc").length'), 0);
});

test("HP inputs recalculate only their party slot and retain valid values on redraw", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test HP"] = [{ statName: "crit", target: "all", value: info => 100 - info.hp }];
        weapons.sword.skill1 = { name: "Test HP", lvl: 0 };
        weapons.sword.skill2 = null;
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const head = table.children[0];
    // Header rows: character squares, bonus HP, base HP, current HP, max HP, HP %, bonus ATK and base ATK.
    assert.equal(head.children[5].children[0].textContent, "HP %");
    const inputs = head.children[5].children.slice(1).map(cell => cell.children[0]);
    assert.deepEqual(inputs.map(input => input.value), [100, 100, 100, 100]);
    assert.equal(inputs[1].min, "0");
    assert.equal(inputs[1].max, "100");
    inputs[1].valueAsNumber = 25.5;
    inputs[1].oninput();
    grid.flushTimers();
    let row = table.children[1].children[0];
    assert.deepEqual(row.children.slice(1).map(cell => cell.textContent), ["0", "74.5", "0", undefined]);
    assert.equal(table.children[0].children[5].children[2].children[0], inputs[1]);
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
    assert.equal(table.children[0].children[5].children[2].children[0].value, 0);
    assert.equal(table.children[1].children[0].children[2].textContent, "100");
});

test("HP wheel adjusts by one or ten, clamps, and debounces recalculation", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test HP"] = [{ statName: "crit", target: "all", value: info => 100 - info.hp }];
        weapons.sword.skill1 = { name: "Test HP", lvl: 0 };
        weapons.sword.skill2 = null;
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const input = table.children[0].children[5].children[2].children[0];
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

test("Ctrl-wheel moves HP by 25% from its current value", () => {
    const grid = createGrid();
    grid.run("renderGridStats()");
    const input = grid.elements["grid-stats-table"].children[0].children[5].children[2].children[0];
    const scroll = (deltaY, shiftKey = false) => {
        let prevented = false;
        input.onwheel({ deltaY, ctrlKey: true, shiftKey, preventDefault() { prevented = true; } });
        assert.equal(prevented, true);
    };
    input.valueAsNumber = 40;
    input.oninput();
    scroll(1);
    assert.equal(input.value, 15);
    scroll(-1);
    assert.equal(input.value, 40);
    scroll(-1, true);
    assert.equal(input.value, 65);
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
        weaponSkillData["Test HP"] = [{ statName: "crit", target: "all", value: info => 100 - info.hp }];
        weaponSkillData["Test Turn"] = [{ statName: "normal might", target: "all", value: info => info.turn * 1.644 }];
        weapons.sword.skill1 = { name: "Test HP", lvl: 0 };
        weapons.sword.skill2 = { name: "Test Turn", lvl: 0 };
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const turn = grid.elements["grid-stats-turn"];
    const hp = table.children[0].children[5].children[2].children[0];
    const row = name => table.children[1].children.find(entry => entry.children[0].textContent === name);
    assert.equal(turn.value, 1);
    assert.deepEqual(row("normal might").children.slice(1).map(cell => cell.textContent), ["1.64", "1.64", "1.64", undefined]);
    hp.valueAsNumber = 50;
    hp.oninput();
    turn.valueAsNumber = 3;
    turn.oninput();
    assert.equal(grid.timers.size, 1);
    assert.equal([...grid.timers.values()][0].delay, 150);
    assert.equal(row("crit").children[2].textContent, "0");
    assert.equal(row("normal might").children[2].textContent, "1.64");
    grid.flushTimers();
    assert.equal(row("crit").children[2].textContent, "50");
    assert.deepEqual(row("normal might").children.slice(1).map(cell => cell.textContent), ["4.93", "4.93", "4.93", undefined]);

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
    assert.equal(row("normal might").children[2].textContent, "3.29");
});

test("the Arcarum checkbox recalculates every party member with the arcarum input", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test Arcarum"] = [{ statName: "crit", target: "all", value: info => info.arcarum ? 30 : 10 }];
        weapons.sword.skill1 = { name: "Test Arcarum", lvl: 0 };
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const arcarum = grid.elements["grid-stats-arcarum"];
    const row = () => table.children[1].children.find(entry => entry.children[0].textContent === "crit");
    assert.equal(arcarum.checked, false);
    assert.deepEqual(row().children.slice(1).map(cell => cell.textContent), ["10", "10", "10", undefined]);
    arcarum.checked = true;
    arcarum.onchange();
    grid.flushTimers();
    assert.deepEqual(row().children.slice(1).map(cell => cell.textContent), ["30", "30", "30", undefined]);
    grid.run("renderGridStats()");
    assert.equal(arcarum.checked, true);
    assert.equal(row().children[1].textContent, "30");
});

test("the Buff Crit checkbox enables crit-only stats for every party member", () => {
    const grid = createGrid();
    grid.run(`
        weaponSkillData["Test Crit"] = [{ statName: "dmg supp", target: "all", value: 20000, when: { crit: true } }];
        weapons.sword.skill1 = { name: "Test Crit", lvl: 0 };
        renderGridStats();
    `);
    const table = grid.elements["grid-stats-table"];
    const buffCrit = grid.elements["grid-stats-buff-crit"];
    const row = () => table.children[1].children.find(entry => entry.children[0].textContent === "dmg supp");
    assert.equal(row(), undefined);
    buffCrit.checked = true;
    buffCrit.onchange();
    grid.flushTimers();
    assert.deepEqual(row().children.slice(1).map(cell => cell.textContent), ["20,000", "20,000", "20,000", undefined]);
});

test("Arcarum hides the support summon and excludes its aura until turned off", () => {
    const grid = createGrid();
    grid.run(`
        rightSideContent = "stats";
        renderGridStats();
        document.querySelector("#s-support").dataset.itemId = "aura";
        teamData["s-supportUncap"] = 4;
        addSummonAuraCalc("s-support", "aura", 4);
    `);
    const arcarum = grid.elements["grid-stats-arcarum"];
    const support = grid.elements["s-support"];
    const supportAuras = () => grid.run(`calcData.sSkills.filter(s => s.addedBy === "s-support").length`);
    assert.equal(supportAuras(), 1);

    arcarum.checked = true;
    arcarum.onchange();
    assert.equal(support.hidden, true);
    assert.equal(supportAuras(), 0);
    grid.run(`addSummonAuraCalc("s-support", "aura", 4)`);
    assert.equal(supportAuras(), 0);

    arcarum.checked = false;
    arcarum.onchange();
    assert.equal(support.hidden, false);
    assert.equal(support.dataset.itemId, "aura");
    assert.equal(supportAuras(), 1);

    arcarum.checked = true;
    arcarum.onchange();
    grid.run(`setRightSideContent("none")`);
    assert.equal(support.hidden, false);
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
    assert.equal(grid.run("enableCalcs"), false);
});

test("grid stat calculations stop and clear while another right side panel is shown", () => {
    const grid = createGrid();
    grid.run('setRightSideContent("stats")');
    assert.equal(grid.run("enableCalcs"), true);
    const warning = grid.context.document.createElement("img");
    warning.classList.add("missing-skill-warning");
    grid.elements.wp1.appendChild(warning);
    grid.run('calcData.wSkills.push({ statName: "normal might", addedBy: "mh" })');

    grid.run('setRightSideContent("wiki")');
    assert.equal(grid.run("enableCalcs"), false);
    assert.equal(grid.run("calcData.wSkills.length"), 0);
    assert.equal(grid.elements.wp1.children.length, 0);
    grid.run(`
        addWeaponSkillCalcData({ name: "Inferno's Might" }, "mh");
        addWeaponSkillCalcData({ name: "Unknown Skill" }, "wp1");
        gridStatsUpdateQueued = false;
        scheduleGridStatsUpdate();
    `);
    assert.equal(grid.run("calcData.wSkills.length"), 0);
    assert.equal(grid.elements.wp1.children.length, 0);
    assert.equal(grid.run("gridStatsUpdateQueued"), false);
});

test("image URL imports calculate grid stats only after the image is generated", async () => {
    const grid = createGrid();
    let finishImage;
    Object.assign(grid.context, {
        URLSearchParams,
        queueMicrotask: callback => callback(),
        imageDone: new Promise(resolve => { finishImage = resolve; }),
        renders: 0
    });
    grid.run(`
        renderGridStats = () => { renders++; };
        clearGrid = () => {};
        generateImage = () => imageDone;
        setRightSideContent("stats");
        renders = 0;
        importURL(new URLSearchParams("image=1"));
        scheduleGridStatsUpdate();
        addWeaponSkillCalcData({ name: "Inferno's Might" }, "mh");
    `);
    assert.equal(grid.context.renders, 0);
    assert.equal(grid.run("enableCalcs"), false);
    assert.equal(grid.run("calcData.wSkills.length"), 0);

    finishImage();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(grid.context.renders, 1);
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

    grid.context.navigator.clipboard.readText = async () => "https://example.test/beta/?g=Fk3";
    await icons[0].onclick();
    assert.equal(grid.context.imported, "g=Fk3");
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

test("weapon uncaps cycle through the available range and refresh level-dependent skills", () => {
    for (const [min, max, expected] of [
        [0, 3, [0, 3]], [3, 3, [3, 3]], [0, 4, [0, 3, 4]],
        [3, 4, [3, 4]], [0, 5, [0, 3, 4, 5]], [3, 5, [3, 4, 5]],
        [4, 5, [4, 5]], [5, 5, [5, 5]]
    ]) {
        const grid = createGrid();
        grid.run(`
            weapons.sword.minUncap = ${min};
            weapons.sword.maxUncap = ${max};
            weapons.sword.skill1 = { name: "Base", upgrades: [{ name: "Level 150", lvl: 150 }] };
            addWeaponSkills = (button, id, uncap) => {
                globalThis.lastSkill = resolveSkillAtLevel(weapons[id].skill1, uncapLevels[uncap]).name;
            };
            setButtonBackground = () => {};
            addUncapButton(document.querySelector("#mh"), "weapons", {}, null, "sword");
        `);
        const star = grid.elements.mh.children[0];
        for (const uncap of expected) {
            star.onclick({ stopPropagation() {} });
            assert.equal(grid.run("teamData.mhUncap"), uncap, `${min}-${max}`);
            assert.equal(Number(star.dataset.trans), uncap);
            if (min !== max) assert.equal(grid.context.lastSkill, uncap >= 4 ? "Level 150" : "Base");
        }
    }
});

test("weapon uncap imports preserve zero and normalize transcendent and out-of-range values", () => {
    const grid = createGrid();
    grid.run(`
        setButtonBackground = () => {};
        addWeaponSkills = () => {};
        weapons.sword.minUncap = 0;
        weapons.sword.maxUncap = 5;
        wOptions.push({ label: "Sword", jplabel: "Sword", metatags: ["sword"] });
        document.querySelector("#mh").dataset.options = "weapons";
        setButtonToItem = (button, type, option, uncap, options) => addUncapButton(button, type, option, uncap, "sword", options.trans);
        setGridData("mh", "Sword", { uncap: 0 });
    `);
    assert.equal(grid.run("teamData.mhUncap"), 0);
    grid.run('weapons.sword.minUncap = 3; setGridData("mh", "Sword", { uncap: "0" })');
    assert.equal(grid.run("teamData.mhUncap"), 3);
    grid.run('weapons.sword.maxUncap = 6; setGridData("mh", "Sword", { uncap: "t3", trans: "t3" })');
    assert.equal(grid.run("teamData.mhUncap"), 6);
    assert.equal(grid.run("teamData.mhTrans"), "t3");
    grid.run('setGridData("mh", "Sword", { uncap: "4", trans: "4" })');
    assert.equal(grid.run("teamData.mhUncap"), 4);
    assert.equal(grid.run("teamData.mhTrans"), undefined);
});

test("importing a transcendent weapon retains the selected art stage", () => {
    const grid = createGrid();
    grid.run(`
        weapons.sword.minUncap = 3;
        weapons.sword.maxUncap = 6;
        setButtonBackground = (button, option, type, uncap) => { globalThis.artUncap = uncap; };
        addWeaponSkills = () => {};
        removeBulletDiv = () => {};
        setButtonToItem(document.querySelector("#mh"), "weapons", { label: "Sword", metatags: ["sword"] }, "t3", { trans: "t3" });
    `);
    assert.equal(grid.context.artUncap, "t3");
    assert.equal(grid.run("teamData.mhUncap"), 6);
});

test("transcendable weapon menu respects the minimum and updates uncap state", () => {
    const grid = createGrid();
    grid.run(`
        weapons.sword.minUncap = 3;
        weapons.sword.maxUncap = 6;
        hideDropdown = () => {};
        setButtonBackground = () => {};
        addWeaponSkills = () => {};
        addUncapButton(document.querySelector("#mh"), "weapons", {}, 6, "sword");
    `);
    const star = grid.elements.mh.children[0];
    star.onclick({ stopPropagation() {} });
    const options = star.querySelectorAll("li");
    assert.deepEqual(options.map(option => option.dataset.trans), ["t5", "t4", "t3", "t2", "t1", "5", "4", "3"]);
    assert.match(options.find(option => option.dataset.trans === "4").style.backgroundImage, /Icon_Blue_Star_Half\.webp/);
    options.at(-1).onclick({ preventDefault() {}, stopPropagation() {} });
    assert.equal(grid.run("teamData.mhUncap"), 3);
    assert.equal(grid.run("teamData.mhTrans"), undefined);
    assert.equal(star.dataset.trans, "3");
});

test("wiki text omits uncap 5 for transcendable weapons but specifies their other uncaps", () => {
    const grid = createGrid();
    grid.run(`
        weapons = {
            opus: { series: "dark opus", minUncap: 3, maxUncap: 6 },
            illustrious: { series: "illustrious", minUncap: 3, maxUncap: 6 },
            ordinary: { maxUncap: 5 }
        };
        weaponIDs = { Opus: "opus", Illustrious: "illustrious", Ordinary: "ordinary" };
        teamData = { mh: "Opus", mhUncap: 5, wp1: "Illustrious", wp1Uncap: 5, wp2: "Ordinary", wp2Uncap: 5 };
    `);
    let text = grid.run("exportWikiText()");
    assert.match(text, /\|mh=Opus\n/);
    assert.match(text, /\|wp1=Illustrious\n/);
    assert.match(text, /\|wp2=Ordinary\n/);
    grid.run('teamData.mhUncap = 4; teamData.wp1Uncap = 6; teamData.wp1Trans = "t5"; teamData.wp2Uncap = 4');
    text = grid.run("exportWikiText()");
    assert.match(text, /\|mh=Opus\|umh=4\n/);
    assert.match(text, /\|wp1=Illustrious\|u1=t5\n/);
    assert.match(text, /\|wp2=Ordinary\|u2=4\n/);
    grid.run('teamData.mhUncap = 6; teamData.mhTrans = "t1"');
    assert.match(grid.run("exportWikiText()"), /\|mh=Opus\|umh=t1\n/);
});

test("wiki imports default transcendable weapons to uncap 5 without changing other defaults", () => {
    const grid = createGrid();
    vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "v1imports.js"), "utf8"), grid.context);
    grid.context.document.querySelectorAll = () => [];
    grid.run(`
        weapons = {
            opus: { series: "dark opus", minUncap: 3, maxUncap: 6 },
            ordinary: { minUncap: 0, maxUncap: 4 }
        };
        weaponIDs = { Opus: "opus", Ordinary: "ordinary" };
        wOptions.push(
            { label: "Opus", jplabel: "Opus", metatags: ["opus"] },
            { label: "Ordinary", jplabel: "Ordinary", metatags: ["ordinary"] }
        );
        document.querySelector("#mh").dataset.options = "weapons";
        setButtonToItem = (button, type, option, uncap, options) => {
            addUncapButton(button, type, option, uncap, option.metatags[0], options.trans);
            teamData[button.id] = option.label;
        };
        importWikiTextV2("{{TeamSpread|mh=Opus|wp1=Ordinary}}");
    `);
    assert.equal(grid.run("teamData.mhUncap"), 5);
    assert.equal(grid.run("teamData.mhTrans"), undefined);
    assert.equal(grid.run("teamData.wp1Uncap"), 4);
    grid.context.wikiText = grid.run("exportWikiText()");
    grid.run("importWikiTextV2(wikiText)");
    assert.equal(grid.run("teamData.mhUncap"), 5);
    assert.equal(grid.run("teamData.wp1Uncap"), 4);
    grid.run('importWikiTextV2("{{TeamSpread|mh=Opus|umh=t5}}")');
    assert.equal(grid.run("teamData.mhUncap"), 6);
    assert.equal(grid.run("teamData.mhTrans"), "t5");
    grid.context.wikiText = grid.run("exportWikiText()");
    grid.run("importWikiTextV2(wikiText)");
    assert.equal(grid.run("teamData.mhTrans"), "t5");
    grid.run('importWikiTextV2("{{TeamSpread|mh=Opus|umh=}}")');
    assert.equal(grid.run("teamData.mhUncap"), 5);
    grid.run('importDataV1("{{TeamSpread|team={{Team}}|weapons={{WeaponGridSkills|mh=Opus}}|summons={{SummonGrid}}}}")');
    assert.equal(grid.run("teamData.mhUncap"), 5);
    grid.run('importDataV1("{{TeamSpread|team={{Team}}|weapons={{WeaponGridSkills|mh=Opus|umh=t1}}|summons={{SummonGrid}}}}")');
    assert.equal(grid.run("teamData.mhTrans"), "t1");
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

test("swapping weapons keeps calculation data assigned to their slots", () => {
    const grid = createGrid();
    grid.run(`
        calcData.wSkills = [{ addedBy: "wp1" }, { addedBy: "wp1Awk" }];
        teamData.wp1 = "Sword";
    `);
    grid.run('swapItems({ item: document.querySelector("#wp1"), swapItem: document.querySelector("#wp2") })');
    assert.deepEqual(JSON.parse(grid.run("JSON.stringify(calcData.wSkills.map(s => s.addedBy))")), ["wp2", "wp2Awk"]);
});

test("wiki text keeps selectable weapon skill positions through export and import", () => {
    const grid = createGrid();
    grid.run('teamData = { opusSkill3: "Stamina", ultimaSkill1: "Will", ultimaSkill3: "Seraphic", draconicSkill2: "def" }');
    const text = grid.run("exportWikiText()");
    assert.match(text, /\|opus=,Stamina\n/);
    assert.match(text, /\|ultima=Will,,Seraphic\n/);
    assert.match(text, /\|draconic=def\n/);
    grid.run(`
        imported = [];
        setImportedWeaponSkill = (key, value) => imported.push([key, value]);
        importSelectableSkills(group => ({ opus: ",Stamina", ultima: "Will,,Seraphic" })[group.wiki]);
    `);
    assert.deepEqual(JSON.parse(grid.run("JSON.stringify(imported)")),
        [["opusSkill3", "Stamina"], ["ultimaSkill1", "Will"], ["ultimaSkill3", "Seraphic"]]);
});

test("wiki imports apply main and support summon uncaps without replacing bullet data", () => {
    const grid = createGrid();
    grid.context.document.querySelectorAll = () => [];
    grid.run(`
        bullets = { 1001: { name: "Bullet" } };
        aliases = {};
        calls = [];
        setGridData = (key, value, options = {}) => calls.push([key, value, options.uncap]);
        importWikiTextV2("{{TeamSpread|class=Soldier|bullets=a,,b|main=Aura|umain=3|support=Aura|usupport=4}}");
    `);
    assert.equal(grid.run("bullets[1001].name"), "Bullet");
    assert.deepEqual(JSON.parse(grid.run("JSON.stringify(calls)")), [
        ["mc", "Soldier", null], ["bullet1", "a", null], ["bullet3", "b", null],
        ["s-main", "Aura", "3"], ["s-support", "Aura", "4"]
    ]);
});

test("URL imports tolerate missing grid parameters", () => {
    const grid = createGrid();
    grid.context.document.querySelectorAll = () => [];
    grid.context.URLSearchParams = URLSearchParams;
    grid.run("setGridData = () => {}");
    assert.doesNotThrow(() => grid.run('importURL(new URLSearchParams("foo=1"))'));
});

test("an unreadable grid code leaves the current grid as it is", () => {
    const grid = createGrid();
    grid.context.URLSearchParams = URLSearchParams;
    grid.run(`
        globalThis.alerts = 0;
        globalThis.cleared = 0;
        alert = () => alerts++;
        console = { error: () => {} };
        clearGrid = () => cleared++;
        decodeGridCode = () => { throw new Error("bad code"); };
        importURL(new URLSearchParams("g=bad&image=1"));
    `);
    assert.equal(grid.run("alerts"), 1);
    assert.equal(grid.run("cleared"), 0);
    assert.equal(grid.run("gridStatsPausedForImage"), false);
});

test("grid stats add summon stats to grid stats but color only grid values that reach the cap", () => {
    const grid = createGrid();
    const daCell = () => grid.elements["grid-stats-table"].children[1].children
        .find(row => row.children[0].textContent === "da").children[2];
    grid.run(`
        weaponSkillData["Test DA"] = [{ statName: "da", target: "all", value: 70 }];
        weapons.sword.skill1 = { name: "Test DA", lvl: 0 };
        weapons.sword.skill2 = null;
        summonAuraData.aura = { main: { 0: [{ value: 10, statName: "da", target: "all" }] } };
        setRightSideContent("stats");
        renderGridStats();
    `);
    assert.equal(daCell().textContent, "80");
    assert.equal(daCell().classList.contains("capped-stat"), false);

    grid.run(`weaponSkillData["Test DA"][0].value = 80; renderGridStats();`);
    assert.equal(daCell().textContent, "85");
    assert.equal(daCell().classList.contains("capped-stat"), true);
});

test("main and support summons without main aura data show a warning while grid stats are shown", () => {
    const grid = createGrid();
    const warning = slot => grid.elements[slot].querySelector(".summon-aura-warning");
    grid.run(`
        summons.unknown = { pageName: "Unknown", maxUncap: 4 };
        teamData["s-supportUncap"] = 4;
        teamData["s1Uncap"] = 4;
    `);
    Object.assign(grid.elements["s-support"].dataset, { itemId: "unknown", options: "summons" });
    Object.assign(grid.elements.s1.dataset, { itemId: "unknown", options: "summons" });
    grid.run(`setRightSideContent("stats"); renderGridStats();`);
    assert.equal(warning("s-main"), null);
    assert.ok(warning("s-support"));
    assert.equal(warning("s-support").title, "Missing summon aura data");
    // Other summons apply sub auras and get no warning.
    assert.equal(warning("s1"), null);

    grid.run(`gridInputContextMenu(null, document.querySelector("#s-support"), true)`);
    assert.equal(warning("s-support"), null);
});

test("grid stats are available only on the beta site and in local development", () => {
    const available = location => {
        const context = vm.createContext({ location });
        for (const file of ["mods.js", "skillData.js", "calcData.js"]) {
            vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
        }
        return vm.runInContext("gridStatsAvailable", context);
    };
    const site = { protocol: "https:", hostname: "cajunwildcat.github.io" };
    assert.equal(available({ ...site, pathname: "/GBF-Grid-Maker/" }), false);
    assert.equal(available({ ...site, pathname: "/GBF-Grid-Maker/index.html" }), false);
    assert.equal(available({ ...site, pathname: "/GBF-Grid-Maker/beta/" }), true);
    assert.equal(available({ ...site, pathname: "/GBF-Grid-Maker/beta/index.html" }), true);
    assert.equal(available({ protocol: "http:", hostname: "127.0.0.1", pathname: "/index.html" }), true);
    assert.equal(available({ protocol: "http:", hostname: "localhost", pathname: "/" }), true);
    assert.equal(available({ protocol: "file:", hostname: "", pathname: "/E:/GBF%20Grid%20Maker/index.html" }), true);
});

test("verifier wonders: Perpetuity wonders by character group, HP rings against Arcarum and other HP summons", () => {
    const storage = {};
    const context = vm.createContext({
        localStorage: { getItem: key => storage[key] ?? null, setItem: (key, value) => { storage[key] = String(value); } }
    });
    for (const file of ["mods.js", "verifier/mc-classes.js", "skillData.js", "calcData.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    const run = code => vm.runInContext(code, context);
    const vajra = { name: "Vajra", series: "12generals,summer" };
    const seox = { name: "Seox", series: "eternals" };
    const io = { name: "Io", series: "grand" };
    const applies = () => [vajra, seox, io].map(character => run(`perpWonderApplies(${JSON.stringify(character)})`));
    assert.deepEqual(applies(), [false, false, false]);
    storage["zodiac-wonder"] = "true";
    assert.deepEqual(applies(), [true, false, false]);
    storage["eternal-wonder"] = "true";
    storage["letters-wonder"] = "true";
    assert.deepEqual(applies(), [true, true, true]);

    // Sub aura HP of The Devil (2040240000) at 3★ and Red Hare (2040361000): only the highest of the two applies.
    const devil = { value: 20, statName: "hp", target: { element: "fire" }, summonId: "2040240000", auraType: "sub", frame: "summon", mutualHighest: "summon sub hp", mutualHighestGroup: "s1" };
    const hare = { value: 30, statName: "hp", target: { element: "fire" }, summonId: "2040361000", auraType: "sub", frame: "summon", mutualHighest: "summon sub hp", mutualHighestGroup: "s2" };
    const rings = skills => JSON.parse(run(`JSON.stringify(withHpRingWonders(${JSON.stringify(skills)}))`)).map(s => [s.summonId ?? s.addedBy, s.value, s.mutualHighest ?? null]);
    assert.deepEqual(rings([devil, hare]), [["2040240000", 20, "summon sub hp"], ["2040361000", 30, "summon sub hp"]], "no rings enabled");
    storage["fire-hp-ring"] = "true";
    // The ring stacks with Red Hare when The Devil isn't equipped.
    assert.deepEqual(rings([hare]), [["2040361000", 30, "summon sub hp"], ["fire-hp-ring", 30, null]]);
    // With The Devil equipped, the ring replaces its HP and still stacks with Red Hare: 30 + 30.
    assert.deepEqual(rings([devil, hare]), [["2040361000", 30, "summon sub hp"], ["fire-hp-ring", 30, null]]);
    assert.deepEqual(rings([devil]), [["fire-hp-ring", 30, null]]);
    // Rings that are disabled in the settings (earth and light) are ignored even if saved as enabled.
    storage["light-hp-ring"] = "true";
    assert.deepEqual(rings([devil]), [["fire-hp-ring", 30, null]]);
    // The dark ring has no HP Arcarum summon to replace.
    storage["dark-hp-ring"] = "true";
    assert.deepEqual(rings([devil, hare]), [["2040361000", 30, "summon sub hp"], ["fire-hp-ring", 30, null], ["dark-hp-ring", 30, null]]);
    // Other elements' rings use their HP Arcarum summon at max uncap; light and dark have none and use 30.
    assert.deepEqual(["water", "earth", "wind", "light", "dark"].map(element => run(`hpRingWonderValue("${element}")`)), [30, 30, 30, 30, 30]);
});
