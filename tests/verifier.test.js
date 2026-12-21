// The skill cap verifier popout linked to the grid maker (verifierLink.js, verifier/grid-link.js) and saved teams
// (savedTeams.js), in a real headless browser. The test pages stub window.open, so the verifier is embedded in a frame,
// which links to its parent like a popup links to its opener.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { browserSkipReason } = require("./helpers/browser.js");
const { launchBrowser, openGridMaker } = require("./helpers/grid-page.js");

describe("verifier popout and saved teams", { skip: browserSkipReason, timeout: 300000 }, () => {
    let browser;
    before(async () => { browser = await launchBrowser(); });
    after(async () => { await browser?.close(); });

    async function withPage(fn) {
        const page = await openGridMaker(browser);
        // Grid stats, which the verifier needs, are turned off in the app until they are finished.
        await page.evaluate(() => { gridStatsAvailable = true; });
        try {
            await fn(page);
            assert.deepEqual(await page.evaluate(() => window.__test.errors), [], "page errors");
        } finally {
            await page.close();
        }
    }

    // A fire grid: an Omega Might weapon, fire characters and Agni.
    const buildGrid = page => page.evaluate(() => {
        const might = Object.values(weapons).find(w => w.skill1?.name?.startsWith("Ironflame's Might") && w.rarity === "SSR");
        setGridData("mc", "Berserker");
        setGridData("mh", might.pageName);
        setGridData("wp1", might.pageName);
        Object.values(characters).filter(c => c.element === "Fire" && c.rarity === "SSR" && c.weapon.includes("Sabre")).slice(0, 2)
            .forEach((c, i) => setGridData(`char${i + 1}`, c.pageName));
        setGridData("s-main", Object.values(summons).find(s => s.name === "Agni").pageName);
    });

    async function embedVerifier(page) {
        await page.evaluate(() => {
            const frame = document.createElement("iframe");
            frame.id = "verifier-frame";
            frame.src = "verifier/index.html";
            document.body.prepend(frame);
            verifierWindow = frame.contentWindow;
        });
        await page.waitFor(() => document.querySelector("#verifier-frame").contentDocument
            ?.querySelector("#grid-link-status")?.textContent.startsWith("Linked"), { timeout: 30000 });
    }

    const verifierState = page => page.evaluate(() => {
        const doc = document.querySelector("#verifier-frame").contentDocument;
        return {
            rows: Object.fromEntries([...doc.querySelectorAll(".mod-row.grid-linked")].map(row => {
                const input = row.querySelector(".mod-value-input");
                return [row.id, { value: Number(input?.value), readOnly: input?.readOnly, removable: getComputedStyle(row.querySelector(".remove-mod-row-button")).visibility !== "hidden" }];
            })),
            baseAtk: Number(doc.querySelector("#base-atk-input").value),
            element: doc.querySelector("#ally-elem-select").value,
            className: doc.querySelector("#mc-class-select").value,
            active: doc.querySelector("#active-char-buttons button.active")?.textContent
        };
    });

    // The grid maker's stats for a slot, summed by stat name.
    const gridStats = (page, slot) => page.evaluate(slot => {
        const totals = {};
        calcCharStats(slot, gridStatsHP[slot], gridStatsTurn, gridStatsArcarum, gridStatsBuffCrit)
            .forEach(stat => totals[stat.statName] = (totals[stat.statName] ?? 0) + stat.value);
        return { totals, baseAtk: gridCharacterBaseStats(slot).baseAtk };
    }, slot);

    it("fills the Grid column from the active character's stats and keeps those rows", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            const state = await verifierState(page);
            const mc = await gridStats(page, "mc");
            assert.equal(state.active, "MC: Berserker");
            assert.equal(state.className, "Berserker");
            assert.equal(state.element, "Fire");
            assert.equal(state.baseAtk, mc.baseAtk);
            assert.ok(mc.baseAtk > 0);
            assert.equal(state.rows["omega might"].value, mc.totals["omega might"]);
            assert.ok(Object.values(state.rows).every(row => row.readOnly && !row.removable), "grid rows are locked");
            // The table has no default rows: only the grid's mods.
            assert.equal(await page.evaluate(() => document.querySelector("#verifier-frame").contentDocument
                .querySelectorAll(".mod-row:not(.grid-linked)").length), 0);

            // Choosing another character uses their stats, as a non-MC.
            await page.evaluate(() => document.querySelector("#verifier-frame").contentDocument.querySelectorAll("#active-char-buttons button")[1].click());
            const char1 = await verifierState(page);
            assert.equal(char1.className, "Non MC");
            assert.equal(char1.baseAtk, (await gridStats(page, "char1")).baseAtk);
        });
    });

    it("loads every image, including the label of every mod and the favicon", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            const result = await page.evaluate(async () => {
                const frame = document.querySelector("#verifier-frame").contentWindow;
                const doc = frame.document;
                frame.eval("[...allowedMods].forEach(mod => addModsTableRow(mod))");
                // Status icons come from the wiki; only the verifier's own images are checked.
                const urls = [...doc.querySelectorAll("img")].map(img => img.src).filter(src => src.includes("/verifier/assets/"));
                urls.push(doc.querySelector('link[rel="icon"]').href);
                const broken = [];
                await Promise.all([...new Set(urls)].map(async url => {
                    const img = new Image();
                    img.src = url;
                    await img.decode().catch(() => broken.push(decodeURIComponent(url.split("/assets/")[1])));
                }));
                return { count: new Set(urls).size, labels: doc.querySelectorAll(".mod-row .mods-label img").length, broken };
            });
            // These mods have no label image in The GrandCypher either: the table shows their name instead.
            const withoutLabel = ["od atk", "break atk", "na dmg", "stackable atk up (sp)", "primarch summon", "passive enmity", "sex atk",
                "debuff atk", "moon prog", "bounty atk", "unique na supp", "wide open 1", "wide open 2", "wide open 3", "wide open 4",
                "wide open 5", "wide open 6"].map(mod => `mod labels/${mod}.webp`);
            assert.deepEqual(result.broken.filter(file => !withoutLabel.includes(file)), []);
            assert.ok(result.labels > 50 && result.count > result.labels, JSON.stringify(result));
        });
    });

    it("sends HP changes back to the grid maker and updates the grid values", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            await page.evaluate(() => {
                const input = document.querySelector("#verifier-frame").contentDocument.querySelector("#grid-hp-input");
                input.value = "50";
                input.dispatchEvent(new Event("input"));
            });
            await page.waitFor(() => gridStatsHP.mc === 50);
        });
    });

    it("removes grid rows when the grid no longer has their mod", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            assert.ok((await verifierState(page)).rows["omega might"]);
            await page.evaluate(() => { clearGrid(); setGridData("mc", "Berserker"); });
            await page.waitFor(() => !document.querySelector("#verifier-frame").contentDocument.querySelector('.mod-row[id="omega might"]'));
        });
    });

    it("saves teams as share URLs by name and loads them", async () => {
        await withPage(async page => {
            await buildGrid(page);
            // Save Team without a current team asks for a name.
            const url = await page.evaluate(() => {
                window.confirm = () => true;
                document.querySelector("#save-team-button").click();
                document.querySelector("#save-team-name").value = "Fire test";
                document.querySelector("#save-team-form").requestSubmit();
                return exportURL();
            });
            const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("grid-maker-saved-teams")));
            assert.deepEqual(Object.keys(saved), ["Fire test"]);
            assert.equal(saved["Fire test"].url, url);
            assert.ok(saved["Fire test"].preview.weapons[0], "the preview holds the mainhand image");
            assert.equal(await page.evaluate(() => !!document.querySelector("#saved-teams-popup")), false);

            // Load Team lists teams; hovering shows the preview and clicking loads the team.
            await page.evaluate(() => {
                clearGrid();
                document.querySelector("#load-team-button").click();
                document.querySelector("#saved-teams-list li").dispatchEvent(new MouseEvent("mouseenter"));
            });
            assert.ok(await page.evaluate(() => document.querySelectorAll("#saved-teams-preview .saved-team-preview img").length > 0));
            await page.evaluate(() => document.querySelector("#saved-teams-list .saved-team-name").click());
            assert.equal(await page.evaluate(() => exportURL()), url);
            assert.equal(await page.evaluate(() => !!document.querySelector("#saved-teams-popup")), false);

            // Save Team stays disabled until the team changes, and again once it matches the saved team.
            const saveDisabled = () => page.evaluate(() => document.querySelector("#save-team-button").disabled);
            await page.waitFor(() => document.querySelector("#save-team-button").disabled);
            await page.evaluate(() => setGridData("wp2", teamData.mh));
            await page.waitFor(() => !document.querySelector("#save-team-button").disabled);
            await page.evaluate(() => document.querySelector("#save-team-button").click());
            assert.equal(await saveDisabled(), true);
            assert.ok(await page.evaluate(() => document.querySelector("#save-team-button").classList.contains("saved")));
            const changedUrl = await page.evaluate(() => exportURL());
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("grid-maker-saved-teams"))["Fire test"].url), changedUrl);
            await page.evaluate(() => { clearGrid(); loadSavedTeam("Fire test"); });

            // Older entries are bare URL strings and still load.
            await page.evaluate(u => localStorage.setItem("grid-maker-saved-teams", JSON.stringify({ Old: u })), changedUrl);
            await page.evaluate(() => { clearGrid(); loadSavedTeam("Old"); });
            assert.equal(await page.evaluate(() => exportURL()), changedUrl);

            // Deleting asks first; declining keeps the team.
            await page.evaluate(() => {
                window.confirm = () => false;
                document.querySelector("#load-team-button").click();
                document.querySelector("#saved-teams-list .delete-team-button").click();
            });
            assert.deepEqual(Object.keys(await page.evaluate(() => JSON.parse(localStorage.getItem("grid-maker-saved-teams")))), ["Old"]);
            await page.evaluate(() => {
                window.confirm = () => true;
                document.querySelector("#saved-teams-list .delete-team-button").click();
            });
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("grid-maker-saved-teams"))), {});
            assert.ok(await page.evaluate(() => document.querySelector(".saved-teams-empty")));
        });
    });
});
