const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createSearch(gridButtons = []) {
    const listeners = {};
    const searchInput = {
        value: "",
        addEventListener(type, handler) { listeners[type] = handler; },
        focus() {}
    };
    const optionsList = {
        style: {},
        children: [],
        set innerHTML(value) { this.children = []; },
        appendChild(child) { this.children.push(child); },
        querySelectorAll() { return this.children; },
        getBoundingClientRect() { return { top: 100 }; },
        clientTop: 0,
        clientHeight: 60,
        scrollTop: 0,
        offsetHeight: 100
    };
    const dropdown = { style: {}, offsetHeight: 120 };
    const document = {
        getElementById(id) { return { dropdown, searchInput, optionsList }[id]; },
        querySelectorAll(selector) { return selector === ".grid-input" ? gridButtons : []; },
        addEventListener() {},
        createElement() {
            const handlers = {};
            return {
                classList: {
                    active: false,
                    toggle(name, enabled) { if (name === "active") this.active = enabled; }
                },
                getBoundingClientRect() {
                    const top = 100 + optionsList.children.indexOf(this) * 20 - optionsList.scrollTop;
                    return { top, bottom: top + 20 };
                },
                setAttribute() {},
                addEventListener(type, handler) { handlers[type] = handler; },
                click() { handlers.click?.(); }
            };
        }
    };
    const context = vm.createContext({
        document,
        fetch: () => new Promise(() => {}), // main.js starts loading item data when it loads
        window: {
            addEventListener() {},
            innerHeight: 1000,
            scrollY: 0,
            scrollX: 0,
            getComputedStyle() { return { maxHeight: "300px" }; }
        }
    });
    for (const file of ["searchOptions.js", "main.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    context.setupButtonSearch();
    const button = {
        dataset: { options: "classes" },
        nodeName: "DIV",
        classList: { contains() { return false; } },
        getBoundingClientRect() { return { top: 0, bottom: 20, left: 0 }; }
    };
    return {
        context,
        optionsList,
        open(options, sort = true) {
            context.testOptions = options;
            vm.runInContext("clOptions.splice(0, clOptions.length, ...testOptions)", context);
            context.gridInputClick({
                target: button,
                currentTarget: button,
                preventDefault() {},
                stopPropagation() {}
            }, sort);
        },
        search(value) {
            searchInput.value = value;
            listeners.input();
        },
        escape() { listeners.keydown({ key: "Escape" }); },
        key(key) {
            let prevented = false;
            listeners.keydown({ key, preventDefault() { prevented = true; } });
            return prevented;
        },
        labels() { return optionsList.children.map(child => child.textContent); },
        activeLabel() { return optionsList.children.find(child => child.classList.active)?.textContent; },
        scrollTop() { return optionsList.scrollTop; }
    };
}

test("middle-clicking populated wiki-linked slots suppresses auto-scroll and opens the correct page", () => {
    const buttons = ["classes", "characters", "weapons", "summons", "skills"].map(type => ({
        dataset: { options: type, itemId: "1" },
        classList: { contains() { return false; } },
        handlers: {},
        addEventListener(type, handler) { this.handlers[type] = handler; }
    }));
    const { context } = createSearch(buttons);
    const opened = [];
    context.window.open = (...args) => opened.push(args);
    vm.runInContext(`
        teamData.mc = "Test Class";
        characters = { 1: { pageName: "Test Character" } };
        weapons = { 1: { pageName: "Test Weapon" } };
        summons = { 1: { pageName: "Test Summon" } };
    `, context);

    function mouse(button, type, mouseButton) {
        let prevented = false;
        button.handlers[type]({ button: mouseButton, preventDefault() { prevented = true; } });
        return prevented;
    }

    for (const [index, page] of ["Test Class", "Test Character", "Test Weapon", "Test Summon"].entries()) {
        const button = buttons[index];
        assert.equal(mouse(button, "mousedown", 0), false);
        assert.equal(mouse(button, "mousedown", 2), false);
        assert.equal(mouse(button, "mousedown", 1), true);
        mouse(button, "auxclick", 1);
        assert.deepEqual(opened.pop(), [`https://gbf.wiki/${page}`, "_blank"]);
    }
    assert.equal(mouse(buttons[4], "mousedown", 1), false);
    buttons[0].dataset.itemId = "";
    assert.equal(mouse(buttons[0], "mousedown", 1), false);
    mouse(buttons[0], "auxclick", 1);
    assert.equal(opened.length, 0);
});

test("selecting a weapon skill restores focus without opening its tooltip", () => {
    const search = createSearch();
    const { context } = search;
    let tooltip;
    context.tippy = (element, options) => {
        tooltip = {
            enabled: true,
            visible: false,
            content: options.content,
            hide() { this.visible = false; },
            disable() { this.enabled = false; this.hide(); },
            enable() { this.enabled = true; },
            setContent(content) { this.content = content; },
            onShow: options.onShow
        };
        element._tippy = tooltip;
        return tooltip;
    };
    context.skill = {
        dataset: { options: "opusSkill2" },
        classList: { contains: name => name === "weapon-skill" },
        getBoundingClientRect() { return { top: 0, bottom: 20, left: 0 }; },
        focus() {
            this.focused = true;
            if (tooltip?.enabled && tooltip.onShow() !== false) tooltip.visible = true;
        }
    };
    context.setButtonToItem = (button, type, option) => context.setWeaponSkillTooltip(button, option.label);
    vm.runInContext('showDropdown({ currentTarget: skill }, [{ label: "Auto" }])', context);
    search.optionsList.children[0].click();
    assert.equal(context.skill.focused, true);
    assert.equal(tooltip.enabled, true);
    assert.equal(tooltip.visible, false);

    context.skill.focus();
    assert.equal(tooltip.visible, true);
    vm.runInContext('showDropdown({ currentTarget: skill }, [{ label: "Skill" }])', context);
    assert.equal(tooltip.visible, false);
    assert.equal(tooltip.onShow(), false);
    search.optionsList.children[0].click();
    assert.equal(tooltip.content, "Skill");
    assert.equal(tooltip.visible, false);
});

test("blank searches use default order and nonblank searches apply weights", () => {
    const search = createSearch();
    search.open([
        { label: "Zeta", metatags: ["match"], weight: 10 },
        { label: "Alpha", metatags: ["match"], weight: -1 }
    ]);
    assert.deepEqual(search.labels(), ["Alpha", "Zeta"]);
    search.search("match");
    assert.deepEqual(search.labels(), ["Zeta", "Alpha"]);
    search.search(" ");
    assert.deepEqual(search.labels(), ["Alpha", "Zeta"]);
    search.search("match");
    search.escape();
    assert.deepEqual(search.labels(), ["Alpha", "Zeta"]);
});

test("arrow navigation keeps the active option in view, including when wrapping", () => {
    const search = createSearch();
    search.open(["A", "B", "C", "D", "E"].map(label => ({ label, metatags: [] })));

    assert.equal(search.key("ArrowDown"), true);
    assert.equal(search.activeLabel(), "A");
    assert.equal(search.scrollTop(), 0);
    search.key("ArrowUp");
    assert.equal(search.activeLabel(), "E");
    assert.equal(search.scrollTop(), 40);
    search.key("ArrowDown");
    assert.equal(search.activeLabel(), "A");
    assert.equal(search.scrollTop(), 0);

    search.key("ArrowDown");
    search.key("ArrowDown");
    assert.equal(search.scrollTop(), 0);
    search.key("ArrowDown");
    assert.equal(search.activeLabel(), "D");
    assert.equal(search.scrollTop(), 20);
    search.key("ArrowDown");
    assert.equal(search.scrollTop(), 40);
    search.key("ArrowUp");
    search.key("ArrowUp");
    search.key("ArrowUp");
    assert.equal(search.activeLabel(), "B");
    assert.equal(search.scrollTop(), 20);

    search.search("no matches");
    assert.equal(search.activeLabel(), undefined);
    assert.equal(search.key("ArrowDown"), false);
});

test("exact English and Japanese labels outrank weighted partial matches", () => {
    const search = createSearch();
    search.open([
        { label: "Cidala", jplabel: "イドラ", metatags: [], weight: 100 },
        { label: "Id", jplabel: "イド", metatags: [], weight: -10 },
        { label: "Reinhardtzar", jplabel: "ラインハルザ", metatags: [], weight: 100 },
        { label: "Rei", jplabel: "レイ", metatags: [], weight: -10 }
    ]);
    search.search(" ID ");
    assert.deepEqual(search.labels(), ["Id", "Cidala"]);
    search.search("rei");
    assert.deepEqual(search.labels(), ["Rei", "Reinhardtzar"]);
    search.search("イド");
    assert.deepEqual(search.labels(), ["Id", "Cidala"]);
});

test("unsorted dropdowns retain their original order for blank and tied searches", () => {
    const search = createSearch();
    search.open([
        { label: "Zeta", metatags: ["alias"] },
        { label: "Alpha", metatags: ["alias"] }
    ], false);
    assert.deepEqual(search.labels(), ["Zeta", "Alpha"]);
    search.search("alias");
    assert.deepEqual(search.labels(), ["Zeta", "Alpha"]);
    search.search("");
    assert.deepEqual(search.labels(), ["Zeta", "Alpha"]);
});
