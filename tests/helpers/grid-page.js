// Grid maker helpers for browser tests. Opens the app and installs window.__grid in the page, which
// reads the grid's data and what each slot shows, and imports/exports through the app's own functions.
const { launchBrowser } = require("./browser.js");

// Runs in the page. Kept free of outside references: it is sent as source text.
function installGridHelpers() {
    const assetFile = value => {
        const url = value.match(/url\(["']?(.*?)["']?\)/)?.[1] ?? value;
        return url.replace(/^.*?\/assets\//, "").replace(/^\.\//, "");
    };
    const background = element => element?.style.backgroundImage ? assetFile(element.style.backgroundImage) : "";

    // What one grid input shows: its item, image and controls.
    function slotLook(element) {
        const look = { item: element.dataset.itemId || "" };
        if (element.dataset.options === "skills") {
            look.image = assetFile(element.querySelector("img").getAttribute("src"));
            look.text = element.querySelector("span").textContent;
            return look;
        }
        look.image = background(element);
        const uncap = element.querySelector(":scope > .uncap");
        if (uncap) {
            look.uncap = uncap.classList.contains("uncap-multi-button")
                ? [...uncap.children].map(star => star.classList.contains("trans-star") ? `trans:${star.dataset.trans}` : star.dataset.toggled).join(",")
                : uncap.classList.contains("uncap-toggle") ? `toggle:${uncap.dataset.toggled}` : `select:${uncap.dataset.trans}`;
        }
        const awakening = element.querySelector(":scope > .c-awakening, :scope > .w-awakening");
        if (awakening) look.awakening = `${awakening.dataset.awk ?? awakening.dataset.toggled}:${background(awakening)}`;
        const bf = element.querySelector(":scope > .w-bf");
        if (bf) look.bf = `${bf.dataset.bf}:${background(bf)}`;
        const quick = element.querySelector(":scope > .quick-summon-toggle");
        if (quick) look.quick = quick.dataset.toggled;
        if (element.dataset.options === "weapons") {
            look.skills = [...element.parentElement.querySelector(".w-skills").children]
                .map(skill => skill.tagName === "IMG" ? `${skill.alt}:${assetFile(skill.getAttribute("src"))}` : `${skill.id}=${skill.dataset.skillEnlabel ?? ""}:${background(skill)}`);
        }
        return look;
    }

    window.__grid = {
        // teamData with empty values dropped and every value as a string (imports give "5" where clicks give 5).
        // Each slot's Uncap and Trans become one "Level": the transcendence stage if there is one, else the
        // uncap. The app stores the same level in several ways (Uncap 6 and Trans "t3" after a click, Uncap
        // "t3" and Trans "t3" after an import, Trans "5" for a 5★ character from a URL) and reads them alike.
        data() {
            const entries = Object.entries(teamData).filter(([, value]) => value !== undefined && value !== null && value !== "");
            const values = Object.fromEntries(entries);
            const data = {};
            for (const [key, value] of entries) {
                const slot = key.match(/^(.*)(Uncap|Trans)$/)?.[1];
                if (!slot) data[key] = String(value);
                else if (!(`${slot}Level` in data)) {
                    const trans = String(values[`${slot}Trans`] ?? "");
                    data[`${slot}Level`] = /^t\d$/.test(trans) ? trans : String(values[`${slot}Uncap`] ?? trans);
                }
            }
            return Object.fromEntries(Object.entries(data).sort(([a], [b]) => a.localeCompare(b)));
        },
        // What every filled slot shows. The main summon appears twice: "s-main" (party) and "s-main@grid".
        look() {
            const looks = {};
            document.querySelectorAll("#team-spread .grid-input[id]").forEach(element => {
                if (element.id === "bullets") return;
                const key = element.id + (element.id === "s-main" && element.closest(".summon-grid") ? "@grid" : "");
                const look = slotLook(element);
                if (look.item || look.text || (look.image && !/empty|blank/i.test(look.image))) looks[key] = look;
            });
            return { unlimited, slots: looks };
        },
        snapshot() {
            return { data: this.data(), look: this.look() };
        },
        // Applies [slot, name, options] entries through the importer's setGridData, as URL and wiki imports do.
        build(entries, { clear = true } = {}) {
            window.__test.alerts = [];
            if (clear) clearGrid();
            for (const [slot, name, options] of entries) {
                if (slot === "quick") setImportedQuickSummon(name);
                else if (slot === "unlimited") document.querySelector(name ? "#unlimited-toggle-button" : "#standard-toggle-button").click();
                else setGridData(slot, name, options ?? {});
            }
            return window.__test.alerts.splice(0);
        },
        importWiki(text) {
            window.__test.alerts = [];
            importWikiTextV2(text);
            return window.__test.alerts.splice(0);
        },
        importURL(url) {
            window.__test.alerts = [];
            importURL(new URL(url).searchParams);
            return window.__test.alerts.splice(0);
        },
        exportWiki() {
            try {
                return exportWikiText();
            } catch (error) {
                return `export failed: ${error.message}`;
            }
        },
        exportURL: () => exportURL(),
        exportURLV1: () => exportURLV1()
    };
}

async function openGridMaker(browser, { query = "", localStorage } = {}) {
    const page = await browser.newPage({ localStorage });
    await page.openApp(query);
    await page.evaluate(installGridHelpers);
    return page;
}

module.exports = { launchBrowser, openGridMaker };
