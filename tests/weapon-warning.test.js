const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

class Element {
    constructor() {
        this.children = [];
        this.parentElement = null;
        this.className = "";
        this.dataset = {};
        this.style = {};
        this.classList = {
            contains: name => this.className.split(" ").includes(name),
            toggle: () => {}
        };
    }

    appendChild(child) {
        child.parentElement = this;
        this.children.push(child);
        return child;
    }

    remove() {
        if (this.parentElement) {
            this.parentElement.children = this.parentElement.children.filter(child => child !== this);
            this.parentElement = null;
        }
    }

    querySelectorAll(selector) {
        const name = selector.slice(1);
        return this.children.flatMap(child => [
            ...(child.classList.contains(name) ? [child] : []),
            ...child.querySelectorAll(selector)
        ]);
    }

    querySelector(selector) {
        return this.querySelectorAll(selector)[0] ?? null;
    }

    get firstChild() {
        return this.children[0] ?? null;
    }

    get childElementCount() {
        return this.children.length;
    }
}

function createGrid() {
    const parent = new Element();
    const button = parent.appendChild(new Element());
    button.id = "wp1";
    button.dataset.options = "weapons";
    const skills = parent.appendChild(new Element());
    skills.className = "w-skills";
    const context = vm.createContext({
        button,
        document: {
            querySelector(selector) {
                return selector === "#wp1" ? button : null;
            },
            createElement() {
                return new Element();
            }
        },
        window: {}
    });
    for (const file of ["skillData.js", "calcData.js", "searchOptions.js", "main.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        enableCalcs = true;
        hideDropdown = () => {};
        teamData.wp1Uncap = "4";
        weapons = {
            missing: {
                skill1: { name: "Ironflame's Unknown", icon: "a" },
                skill2: { name: "Ironflame's Progression", icon: "b" },
                skill3: { name: "Ironflame's Unknown", icon: "c" }
            },
            partial: {
                skill1: { name: "Ironflame's Might", icon: "a" },
                skill2: { name: "Ironflame's Progression", icon: "b" }
            },
            complete: { skill1: { name: "Ironflame's Might", icon: "a" } }
        };
    `, context);
    return {
        button,
        context,
        refresh(weapon) {
            vm.runInContext(`addWeaponSkills(button, ${JSON.stringify(weapon)}, 4)`, context);
        }
    };
}

test("weapon warnings are deduplicated and refreshed with the current missing skills", () => {
    const grid = createGrid();
    grid.refresh("missing");
    let warnings = grid.button.querySelectorAll(".missing-skill-warning");
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].title, "Missing skill data:\nIronflame's Unknown\nIronflame's Progression");

    grid.refresh("partial");
    warnings = grid.button.querySelectorAll(".missing-skill-warning");
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].title, "Missing skill data:\nIronflame's Progression");

    grid.refresh("complete");
    assert.equal(grid.button.querySelectorAll(".missing-skill-warning").length, 0);
});

test("right-clicking the warning removes the weapon and its warning", () => {
    const grid = createGrid();
    grid.refresh("missing");
    const warning = grid.button.querySelector(".missing-skill-warning");
    grid.context.event = { target: warning, preventDefault() {} };
    vm.runInContext("gridInputContextMenu(event)", grid.context);

    assert.equal(grid.button.querySelector(".missing-skill-warning"), null);
    assert.equal(grid.button.parentElement.querySelector(".w-skills").childElementCount, 0);
});

test("weapon skill tooltips follow resolved skills and are destroyed when replaced or cleared", () => {
    const grid = createGrid();
    const tooltips = [];
    grid.context.tippy = (element, options) => {
        const tooltip = {
            content: options.content,
            theme: options.theme,
            placement: options.placement,
            modifiers: options.popperOptions.modifiers,
            destroy() { this.destroyed = true; delete element._tippy; }
        };
        element._tippy = tooltip;
        tooltips.push(tooltip);
        return tooltip;
    };
    vm.runInContext(`
        weapons.upgraded = {
            skill1: { name: "Original", icon: "a", upgrades: [{ name: "Upgraded", icon: "b", lvl: 230 }] },
            skill2: { name: "Second", icon: "b" },
            skill3: { name: "Third", icon: "c" },
            skill4: { name: "Fourth", icon: "d" }
        };
        addWeaponSkills(button, "upgraded", 4);
    `, grid.context);
    assert.deepEqual(tooltips.map(tooltip => tooltip.content), ["Original", "Second", "Third", "Fourth"]);
    assert.ok(tooltips.every(tooltip => tooltip.theme === "grid"));
    assert.ok(tooltips.every(tooltip => tooltip.placement === "bottom" &&
        tooltip.modifiers.some(modifier => modifier.name === "flip" && modifier.enabled === false)));
    assert.equal(grid.button.parentElement.querySelector(".w-skills").firstChild.alt, "Original");

    vm.runInContext('teamData.wp1Trans = "t3"; addWeaponSkills(button, "upgraded", 6)', grid.context);
    assert.ok(tooltips.slice(0, 4).every(tooltip => tooltip.destroyed));
    assert.equal(tooltips[4].content, "Upgraded");

    grid.context.event = { target: grid.button, preventDefault() {} };
    vm.runInContext("gridInputContextMenu(event)", grid.context);
    assert.ok(tooltips.slice(4).every(tooltip => tooltip.destroyed));
});

test("transcending Dark Opus skills refreshes Apotheosis without missing-data warnings", () => {
    for (const [initial, upgrade] of [
        ["Ironflame's Majesty III", "Ironflame's Apotheosis"],
        ["Inferno's Majesty", "Inferno's Apotheosis"]
    ]) {
        const grid = createGrid();
        grid.context.initial = initial;
        grid.context.upgrade = upgrade;
        vm.runInContext(`
            weapons.opus = { skill1: { name: initial, icon: "a", upgrades: [{ name: upgrade, icon: "b", lvl: 230 }] } };
            teamData.wp1Trans = "t2";
            addWeaponSkills(button, "opus", 6);
        `, grid.context);
        assert.equal(vm.runInContext("calcData.wSkills.length", grid.context), 2);
        vm.runInContext('teamData.wp1Trans = "t3"; addWeaponSkills(button, "opus", 6)', grid.context);
        assert.equal(grid.button.querySelector(".missing-skill-warning"), null);
        assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(calcData.wSkills.map(s => [s.statName, s.value]))", grid.context)), [
            [initial.startsWith("Ironflame") ? "omega might" : "might", 22], ["hp", 22], ["dmg amp", 1.75]
        ]);
    }
});
