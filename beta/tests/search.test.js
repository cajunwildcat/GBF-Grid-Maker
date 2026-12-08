const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createSearch() {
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
        offsetHeight: 100
    };
    const dropdown = { style: {}, offsetHeight: 120 };
    const document = {
        getElementById(id) { return { dropdown, searchInput, optionsList }[id]; },
        querySelectorAll() { return []; },
        addEventListener() {},
        createElement() {
            return {
                classList: { toggle() {} },
                setAttribute() {},
                addEventListener() {}
            };
        }
    };
    const context = vm.createContext({
        document,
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
        getBoundingClientRect() { return { top: 0, bottom: 20, left: 0 }; }
    };
    return {
        context,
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
        labels() { return optionsList.children.map(child => child.textContent); }
    };
}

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
