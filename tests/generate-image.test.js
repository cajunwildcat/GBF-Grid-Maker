const { it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Firefox keeps currentSrc (and decode()) on the previous image until a new src has loaded.
class FirefoxImage extends EventTarget {
    constructor(src) {
        super();
        this.src = src;
        this.currentSrc = src;
    }
    decode() { return Promise.resolve(); }
}

it("waits for a replaced image to become the current one before it is captured", async () => {
    const context = vm.createContext({ fetch: () => new Promise(() => { }), window: {}, document: {} });
    for (const file of ["mods.js", "skillData.js", "calcData.js", "baseStats.js", "aliases.js", "weights.js", "searchOptions.js", "main.js"]) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, "..", file), "utf8"), context, { filename: file });
    }
    const img = new FirefoxImage("https://example.com/old.webp");
    let settled = false;
    const done = context.setImageSource(img, "data:image/webp;base64,AA==").then(() => { settled = true; });
    const tick = () => new Promise(resolve => setImmediate(resolve));

    await tick();
    assert.equal(settled, false, "decode() of the previous image is not enough");
    img.dispatchEvent(new Event("load"));
    await tick();
    assert.equal(settled, false, "a late load event of the previous image is ignored");
    img.currentSrc = img.src;
    img.dispatchEvent(new Event("load"));
    await done;

    const broken = new FirefoxImage("https://example.com/old.webp");
    const failed = context.setImageSource(broken, "data:,");
    broken.dispatchEvent(new Event("error"));
    await failed;
});
