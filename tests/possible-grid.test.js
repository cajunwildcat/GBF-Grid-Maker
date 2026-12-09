const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

class Element {
    constructor(id = "", type = "", classes = "") {
        this.id = id;
        this.dataset = { options: type };
        this.className = classes;
        this.children = [];
        this.style = {};
        this.parentElement = null;
        this.classList = {
            contains: name => this.className.split(" ").includes(name),
            add: name => { this.className += ` ${name}`; },
            toggle: () => {}
        };
    }
    appendChild(child) {
        child.parentElement = this;
        this.children.push(child);
        return child;
    }
    remove() {
        this.parentElement.children = this.parentElement.children.filter(child => child !== this);
        this.parentElement = null;
    }
    querySelectorAll(selector) {
        const name = selector.slice(1);
        return this.children.flatMap(child => [
            ...(child.classList.contains(name) ? [child] : []),
            ...child.querySelectorAll(selector)
        ]);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    get firstChild() { return this.children[0] ?? null; }
    get firstElementChild() { return this.firstChild; }
    get childElementCount() { return this.children.length; }
}

function createGrid() {
    const buttons = [];
    function slot(id, type, parentClass = "") {
        const parent = new Element("", "", parentClass);
        const button = parent.appendChild(new Element(id, type, "grid-input"));
        if (type === "weapons") parent.appendChild(new Element("", "", "w-skills"));
        buttons.push(button);
        return button;
    }
    const document = {
        querySelectorAll(selector) {
            if (selector === "#s-main") return buttons.filter(b => b.id === "s-main");
            if (selector === ".weapon-skill") return buttons.flatMap(b => b.dataset.options === "weapons" ? b.parentElement.querySelectorAll(selector) : []);
            const types = [...selector.matchAll(/data-options="([^"]+)"/g)].map(m => m[1]);
            return buttons.filter(b => types.includes(b.dataset.options));
        },
        querySelector(selector) { return buttons.find(b => `#${b.id}` === selector) ?? null; },
        getElementById(id) { return buttons.find(b => b.id === id) ?? null; }
    };
    const context = vm.createContext({ window: {}, document, console });
    for (const file of ["searchOptions.js", "main.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        let calcData = { wSkills: [], sSkills: [], chars: {} };
        const realAddWeaponSkills = addWeaponSkills;
        const realSetButtonBackground = setButtonBackground;
        hideDropdown = () => {};
        toggleUnlimited = () => { unlimited = true; };
        addUncapButton = addSummonUncapButtons = () => 4;
        addAwakeningButton = addBFButton = addQuickSummonButton = () => {};
        addSummonAuraCalc = (slot, id) => {
            calcData.sSkills = calcData.sSkills.filter(s => s.addedBy !== slot);
            calcData.sSkills.push({ addedBy: slot, id });
        };
        setButtonBackground = (button, option) => { button.style.backgroundImage = option.label; };
        addWeaponSkills = (button, id) => {
            const parent = button.parentElement.querySelector(".w-skills");
            while (parent.firstChild) parent.firstChild.remove();
            const series = weapons[id].series;
            const type = series === "dark opus" ? "opusSkill2" : series === "ultima" ? "ultimaSkill1" :
                ["draconic", "draconicprovenance"].includes(series) ? "draconicSkill2" : null;
            if (type) {
                const skill = new Element(type, type, "weapon-skill grid-input");
                parent.appendChild(skill);
            }
            calcData.wSkills.push({ addedBy: button.id });
        };
        getSetLocalStorage = () => false;
        weapons = {
            b1: { series: "bahamut" }, b2: { series: "bahamut" },
            u1: { series: "ultima" }, u2: { series: "ultima" },
            o1: { series: "dark opus" }, o2: { series: "dark opus" },
            d1: { series: "draconic" }, p1: { series: "draconicprovenance" },
            x1: { series: "destroyer" }, x2: { series: "destroyer" },
            celestial1: { series: "celestial" }, celestial2: { series: "celestial" },
            normal: { series: "omega" }
        };
        characters = {
            c1: { charid: 42, element: "fire", weapon: [], race: [] },
            c2: { charid: 42, element: "water", weapon: [], race: [] },
            c3: { charid: 43, element: "fire", weapon: [], race: [] }
        };
        summons = {
            bee: { pageName: "Beelzebub", series: "providence" },
            commander: { pageName: "The Supreme Commander", series: "providence" },
            yatima: { pageName: "Yatima (Summon)", series: "providence" },
            zero: { pageName: "Triple Zero", series: "providence" },
            baha: { pageName: "Bahamut", series: "providence" },
            luci: { pageName: "Lucifer", series: "providence" },
            belial: { pageName: "Belial", series: "providence" },
            huang: { pageName: "Huanglong" },
            qilin: { pageName: "Qilin" }
        };
    `, Object.assign(context, { Element }));
    return {
        context, slot,
        set(button, id, label = id) {
            context.button = button;
            context.option = { label, metatags: [id] };
            vm.runInContext("setButtonToItem(button, button.dataset.options, option)", context);
        },
        run(code) { return vm.runInContext(code, context); }
    };
}

test("restricted weapons replace conflicts in all slots while provenance remains independent", () => {
    for (const [first, second] of [["b1", "b2"], ["u1", "u2"], ["o1", "d1"], ["d1", "o1"], ["x1", "x2"], ["celestial1", "celestial2"]]) {
        const grid = createGrid();
        const a = grid.slot("mh", "weapons");
        const b = grid.slot("wp12", "weapons");
        grid.run("enforcePossibleGrid = true");
        grid.set(a, first);
        grid.set(b, second);
        assert.equal(a.dataset.itemId, "");
        assert.equal(b.dataset.itemId, second);
        assert.equal(grid.run("teamData.mh"), undefined);
        assert.equal(grid.run("calcData.wSkills.some(s => s.addedBy === 'mh')"), false);
    }
    const grid = createGrid();
    const a = grid.slot("wp1", "weapons");
    const b = grid.slot("wp2", "weapons");
    grid.run("enforcePossibleGrid = true");
    grid.set(a, "p1");
    grid.set(b, "o1");
    assert.equal(a.dataset.itemId, "p1");
});

test("enabling enforcement removes existing celestial duplicates but preserves other series", () => {
    const grid = createGrid();
    const first = grid.slot("mh", "weapons");
    const second = grid.slot("wp1", "weapons");
    const other = grid.slot("wp2", "weapons");
    grid.set(first, "celestial1");
    grid.set(second, "celestial2");
    grid.set(other, "b1");
    assert.equal(second.dataset.itemId, "celestial2");
    grid.run("enforcePossibleGrid = true; removeExistingGridConflicts()");
    assert.equal(first.dataset.itemId, "celestial1");
    assert.equal(second.dataset.itemId, "");
    assert.equal(other.dataset.itemId, "b1");
});

test("removing a draconic conflict keeps the provenance weapon's selectable skills", () => {
    const grid = createGrid();
    const provenance = grid.slot("wp1", "weapons");
    const draconic = grid.slot("wp2", "weapons");
    const opus = grid.slot("wp3", "weapons");
    grid.run("enforcePossibleGrid = true");
    grid.set(provenance, "p1");
    grid.set(provenance.parentElement.querySelector(".weapon-skill"), "fire", "Inferno Teluma");
    grid.set(draconic, "d1");
    grid.set(draconic.parentElement.querySelector(".weapon-skill"), "water", "Abyss Teluma");
    grid.set(opus, "o1");
    assert.equal(draconic.dataset.itemId, "");
    assert.equal(provenance.dataset.itemId, "p1");
    assert.equal(grid.run("teamData.draconicSkill2"), "fire");
});

test("replacement retains selected compatible skills in another slot and in the same slot", () => {
    const grid = createGrid();
    const a = grid.slot("wp1", "weapons");
    const b = grid.slot("wp2", "weapons");
    grid.run("enforcePossibleGrid = true");
    grid.set(a, "o1");
    grid.set(a.parentElement.querySelector(".weapon-skill"), "auto", "Auto");
    grid.set(b, "o2");
    let skill = b.parentElement.querySelector(".weapon-skill");
    assert.equal(skill.dataset.itemId, "auto");
    assert.equal(grid.run("teamData.opusSkill2"), "auto");
    grid.set(b, "o1");
    skill = b.parentElement.querySelector(".weapon-skill");
    assert.equal(skill.dataset.itemId, "auto");
    assert.equal(grid.run("teamData.opusSkill2"), "auto");
});

test("real weapon skill controls preserve selected icons and update element-specific art", () => {
    const grid = createGrid();
    grid.context.document.createElement = () => new Element();
    const a = grid.slot("wp1", "weapons");
    const b = grid.slot("wp2", "weapons");
    grid.run(`
        enforcePossibleGrid = true;
        addWeaponSkills = realAddWeaponSkills;
        addWeaponSkillCalcData = () => {};
        setButtonBackground = (button, option, type, uncap, id) => {
            if (type.includes("Skill")) realSetButtonBackground(button, option, type, uncap, id);
        };
        for (const [id, element] of [["o1", "fire"], ["o2", "water"]]) {
            Object.assign(weapons[id], {
                element, skill1: { name: "One", icon: "one" },
                skill2: { name: "Two", icon: "two" }, skill3: { name: "Three", icon: "three" }
            });
        }
    `);
    grid.set(a, "o1", "Opus");
    const oldSkills = a.parentElement.querySelectorAll(".weapon-skill");
    grid.set(oldSkills[0], "auto", "Auto");
    grid.set(oldSkills[1], "stamina", "Stamina");
    grid.set(b, "o2", "Opus");
    const newSkills = b.parentElement.querySelectorAll(".weapon-skill");
    assert.deepEqual(newSkills.map(skill => skill.dataset.itemId), ["auto", "stamina"]);
    assert.match(newSkills[1].style.backgroundImage, /whole_m_2_3/);
    assert.equal(grid.run("teamData.opusSkill3"), "stamina");
});

test("characters use charid and clearing conflicts removes their calculation data", () => {
    const grid = createGrid();
    const a = grid.slot("char1", "characters");
    const b = grid.slot("char8", "characters");
    grid.run("enforcePossibleGrid = true");
    grid.set(a, "c1");
    grid.set(b, "c2");
    assert.equal(a.dataset.itemId, "");
    assert.equal(grid.run("calcData.chars['1']"), undefined);
    grid.set(a, "c3");
    assert.equal(b.dataset.itemId, "c2");
});

test("summon restrictions exclude support and handle main mirror, exceptions and distinct providence summons", () => {
    const grid = createGrid();
    const main = grid.slot("s-main", "summons", "main-summon");
    const mirror = grid.slot("s-main", "summons", "team-summon");
    const support = grid.slot("s-support", "summons", "team-summon");
    const a = grid.slot("s1", "summons");
    const b = grid.slot("s2", "summons");
    grid.run("enforcePossibleGrid = true");
    grid.set(main, "bee", "Beelzebub");
    grid.set(support, "bee", "Beelzebub");
    grid.set(a, "commander", "The Supreme Commander");
    assert.equal(main.dataset.itemId, "");
    assert.equal(mirror.dataset.itemId, "");
    assert.equal(support.dataset.itemId, "bee");
    assert.equal(grid.run("calcData.sSkills.some(s => s.addedBy === 's-main')"), false);
    for (const id of ["yatima", "huang", "qilin"]) {
        grid.set(a, id);
        grid.set(b, id);
        assert.equal(a.dataset.itemId, "");
        assert.equal(b.dataset.itemId, id);
    }
    grid.set(a, "yatima");
    grid.set(b, "zero");
    assert.equal(a.dataset.itemId, "yatima");
    for (const id of ["baha", "luci", "belial"]) {
        grid.set(a, id);
        grid.set(b, id);
        assert.equal(a.dataset.itemId, id);
    }
});

test("clearing a main summon through either mirror removes its quick summon icon and state", () => {
    for (const mode of ["replacement", "party-clear", "grid-clear"]) {
        for (const toggled of [true, false]) {
            const grid = createGrid();
            const party = grid.slot("s-main", "summons", "team-summon");
            const main = grid.slot("s-main", "summons", "main-summon");
            const other = grid.slot("s1", "summons");
            grid.run("enforcePossibleGrid = true");
            grid.set(main, "yatima");
            const quick = main.appendChild(new Element("", "", "quick-summon-toggle"));
            quick.dataset.toggled = String(toggled);
            grid.run(`teamData.quickSummon = ${JSON.stringify(toggled ? "main" : "2")}`);
            if (mode === "replacement") grid.set(other, "yatima");
            else {
                grid.context.button = mode === "party-clear" ? party : main;
                grid.run("gridInputContextMenu(null, button)");
            }
            assert.equal(main.querySelector(".quick-summon-toggle"), null, mode);
            assert.equal(main.dataset.itemId, "", mode);
            assert.equal(party.dataset.itemId, "", mode);
            assert.equal(grid.run("teamData.quickSummon"), toggled ? undefined : "2", mode);
        }
    }
});

test("replacing a quick summon clears its state and restricted weapons remain searchable", () => {
    const grid = createGrid();
    const a = grid.slot("s1", "summons");
    const b = grid.slot("s2", "summons");
    const weapon = grid.slot("wp1", "weapons");
    grid.run("enforcePossibleGrid = true");
    grid.set(a, "yatima");
    const quick = a.appendChild(new Element("", "", "quick-summon-toggle"));
    quick.dataset.toggled = "true";
    grid.run("teamData.quickSummon = '1'");
    grid.set(b, "yatima");
    assert.equal(grid.run("teamData.quickSummon"), undefined);
    assert.equal(a.querySelector(".quick-summon-toggle"), null);

    grid.set(weapon, "o1");
    grid.context.button = weapon;
    grid.run(`
        weapons.o1.rarity = weapons.o2.rarity = "SSR";
        weapons.o1.element = weapons.o2.element = "fire";
        filters.weapons = ["ssr", "fire"];
        wOptions.push({ label: "First Opus", metatags: ["o1"] }, { label: "Second Opus", metatags: ["o2"] });
        dropdown = { style: { display: "none" } };
        showDropdown = (event, options) => { currentOptions = options; };
        gridInputClick({ target: button, preventDefault() {}, stopPropagation() {} });
    `);
    assert.deepEqual(Array.from(grid.run("currentOptions"), option => option.label), ["First Opus", "Second Opus"]);
});

test("enabling enforcement cleans existing conflicts and retains the first weapon's skills", () => {
    const grid = createGrid();
    const a = grid.slot("wp1", "weapons");
    const b = grid.slot("wp2", "weapons");
    grid.set(a, "o1");
    grid.set(a.parentElement.querySelector(".weapon-skill"), "auto", "Auto");
    grid.set(b, "o2");
    grid.set(b.parentElement.querySelector(".weapon-skill"), "skill", "Skill");
    assert.equal(a.dataset.itemId, "o1");
    grid.run("enforcePossibleGrid = true; removeExistingGridConflicts()");
    assert.equal(a.dataset.itemId, "o1");
    assert.equal(b.dataset.itemId, "");
    assert.equal(grid.run("teamData.opusSkill2"), "auto");
    assert.equal(a.parentElement.querySelector(".weapon-skill").dataset.itemId, "auto");
});

test("settings toggle persists, restores, and defaults to disabled", () => {
    const grid = createGrid();
    const controls = new Map();
    const storage = {};
    let popup;
    grid.context.document.querySelector = selector => {
        if (!controls.has(selector)) controls.set(selector, { classList: { toggle() {} }, click() {} });
        return controls.get(selector);
    };
    grid.context.document.createElement = () => {
        popup = {
            classList: { add() {} },
            querySelectorAll: () => [],
            querySelector: selector => {
                if (!controls.has(selector)) controls.set(selector, {});
                return controls.get(selector);
            }
        };
        return popup;
    };
    grid.context.document.body = { append() {} };
    grid.context.storage = storage;
    grid.run(`
        getSetLocalStorage = (key, value = null) => value === null ? storage[key] : (storage[key] = value);
        setupStaticButtons();
        showHelpPopup();
    `);
    assert.equal(grid.run("enforcePossibleGrid"), false);
    assert.match(popup.innerHTML, /Enforce Possible Grid/);
    controls.get("#possible-grid-toggle").onchange({ target: { checked: true } });
    assert.equal(storage.enforcePossibleGrid, true);
    grid.run("enforcePossibleGrid = false; setupStaticButtons(); showHelpPopup()");
    assert.equal(grid.run("enforcePossibleGrid"), true);
    assert.match(popup.innerHTML, /id="possible-grid-toggle" checked/);
    controls.get("#possible-grid-toggle").onchange({ target: { checked: false } });
    assert.equal(storage.enforcePossibleGrid, false);
});
