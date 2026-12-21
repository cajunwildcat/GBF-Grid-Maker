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
        fetch: () => new Promise(() => {}), // main.js starts loading item data when it loads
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
    for (const file of ["mods.js", "skillData.js", "calcData.js", "searchOptions.js", "main.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context);
    }
    vm.runInContext(`
        enableCalcs = true;
        hideDropdown = () => {};
        teamData.wp1Uncap = "4";
        weaponSkillData["Known Skill"] = [{ statName: "normal might", target: "all", value: 1 }];
        weapons = {
            missing: {
                skill1: { name: "Missing Skill A", icon: "a" },
                skill2: { name: "Known Skill", icon: "b" },
                skill3: { name: "Missing Skill A", icon: "c" }
            },
            partial: {
                skill1: { name: "Known Skill", icon: "a" },
                skill2: { name: "Missing Skill B", icon: "b" }
            },
            complete: { skill1: { name: "Known Skill", icon: "a" } }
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
    assert.equal(warnings[0].title, "Missing skill data:\nMissing Skill A");

    grid.refresh("partial");
    warnings = grid.button.querySelectorAll(".missing-skill-warning");
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0].title, "Missing skill data:\nMissing Skill B");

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

