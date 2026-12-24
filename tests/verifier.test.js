// The skill cap verifier popout linked to the grid maker (verifierLink.js, verifier/grid-link.js) and saved teams
// (savedTeams.js), in a real headless browser. The test pages stub window.open, so the verifier is embedded in a frame,
// which links to its parent like a popup links to its opener.
const { it } = require("node:test");
const assert = require("node:assert/strict");
const { describeInBrowsers } = require("./helpers/browser.js");
const { openGridMaker } = require("./helpers/grid-page.js");

// Sets the MC's HP % in the Grid Maker and waits for the verifier to get it.
async function setMcHp(page, hp) {
    await page.evaluate(hp => {
        gridStatsHP.mc = hp;
        scheduleGridStatsUpdate();
    }, hp);
    await page.waitFor(hp => document.querySelector("#verifier-frame").contentWindow.activeGridCharacter()?.hpPercent === hp, { args: [hp] });
}

describeInBrowsers("verifier popout and saved teams", { timeout: 300000 }, browser => {

    async function withPage(fn) {
        const page = await openGridMaker(browser());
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

    const copyDebug = page => page.evaluate(async () => {
        const win = document.querySelector("#verifier-frame").contentWindow;
        let text = null;
        win.navigator.clipboard.writeText = async value => { text = value; };
        win.document.querySelector("#copy-debug-button").click();
        return text;
    });

    // What a debug code has to recreate: every mod, the calculated results and each main ally's stats.
    const testResults = page => page.evaluate(() => {
        const win = document.querySelector("#verifier-frame").contentWindow;
        const doc = win.document;
        return {
            modList: win.makeModList(),
            damage: [...doc.querySelectorAll("#rng-result-table .rng-number p")].map(p => p.dataset.value),
            baseAtk: doc.querySelector("#base-atk-input").value,
            chars: ["mc", "char1", "char2"].map(slot => ({ stats: calcCharStats(slot, gridStatsHP[slot], gridStatsTurn, gridStatsArcarum, gridStatsBuffCrit), base: gridCharacterBaseStats(slot) }))
        };
    });

    it("copies only a test's inputs, and importing them in another browser recreates it", async () => {
        let code, expected;
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            await page.evaluate(() => {
                const input = document.querySelector("#mh .plus-mark");
                input.value = "+99";
                input.dispatchEvent(new Event("input"));
                gridStatsBonusAtk.char1 = -100;
                gridStatsBonusHp.char2 = 50;
                gridStatsHP.char1 = 60;
                scheduleGridStatsUpdate();
            });
            await page.waitFor(() => document.querySelector("#verifier-frame").contentWindow.verifierDebugData().grid?.hpPercent?.char1 === 60);
            await page.evaluate(async () => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                const doc = win.document;
                win.localStorage.setItem("mc-emp-presets", JSON.stringify({ presets: [
                    { id: "a", name: "Mine", levels: { 5: 3, 36: 0, 8: 2 }, classes: ["Berserker"] },
                    { id: "b", name: "Other", levels: { 1: 3 }, classes: ["Cleric"] }] }));
                win.sendToGridMaker({ type: "mc-settings-changed" });
                const wonder = doc.querySelector("#amp-wonder-input");
                wonder.value = "2.1";
                wonder.dispatchEvent(new win.Event("input"));
                doc.querySelectorAll("#active-char-buttons button")[1].click();
                win.toggleEMPWarning(); // Skips the confirmation dialog.
                await win.importCharEMPS([["Fire ATK", "10", "emp"], ["Stamina", "3", "ring"], ["DMG Cap", "0", "emp"], ["ATK", "1500", "flat", "emp"]]);
            });
            await page.waitFor(() => gridStatsBonusAtk.char1 === 1500);
            await page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                const doc = win.document;
                // Passive values typed next to the EMPs, and a mod of its own.
                if (!doc.querySelector('tr[id="elem atk"]')) win.addModsTableRow("elem atk", []);
                doc.querySelector('tr[id="elem atk"] td:nth-child(3) input').value = "7";
                win.addModsTableRow("skill dmg", []);
                doc.querySelector('tr[id="skill dmg"] td:nth-child(4) input').value = "20";
                const set = (id, value) => {
                    doc.getElementById(id).value = value;
                    doc.getElementById(id).dispatchEvent(new win.Event("input"));
                };
                set("dmg-mod-input", "200");
                set("observed-input", "1,000\n2000 1000");
                const mode = doc.querySelector("#mode-select");
                mode.value = "verify";
                win.switchMode(false);
                const cap = doc.querySelector("#dmg-cap-select");
                cap.value = [...cap.options].find(option => option.dataset.cap === "500006").value;
                win.inputUpdated();
            });
            await page.waitFor(() => document.querySelector("#verifier-frame").contentWindow.verifierDebugData().cap === "500006");
            code = await copyDebug(page);
            expected = await testResults(page);
            assert.ok(await page.evaluate(() => document.querySelector("#verifier-frame").contentDocument
                .querySelector("#base-atk-input").readOnly), "Base ATK is read-only");
        });

        const data = JSON.parse(code);
        assert.equal(data.slot, "char1");
        assert.deepEqual(Object.keys(data.grid).sort(), ["bonusAtk", "bonusHp", "g", "hpPercent", "plus"]);
        assert.deepEqual(data.grid.bonusAtk, { char1: 1500 });
        assert.equal(data.observed, "1000 2000");
        assert.deepEqual(data.emps, [["Fire ATK", "10", "emp"], ["Stamina", "3", "ring"]]);
        assert.deepEqual(data.mods, { "elem atk": ["", "7"], "skill dmg": ["", "", "20"] });
        assert.deepEqual(data.settings, { mcEmp: { class: "Berserker", levels: { 5: 3 } }, wonders: { "amp-wonder": "2.1" } });
        assert.equal(data.inputs["dmg-mod-input"], "200");
        assert.ok(!("base-atk-input" in data.inputs || "grid-hp-input" in data.inputs), "calculated inputs are left out");

        await withPage(async page => {
            await embedVerifier(page);
            await page.evaluate(code => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                win.localStorage.setItem("player-rank", "100");
                win.importDebug(code);
            }, code);
            await page.waitFor(() => document.querySelector("#verifier-frame").contentDocument
                ?.querySelector("#observed-input")?.value === "1000 2000", { timeout: 30000 });
            assert.deepEqual(await testResults(page), expected);
            assert.deepEqual(JSON.parse(await copyDebug(page)), data);
            await page.evaluate(() => { document.querySelector("#verifier-frame").contentWindow.restoreDebugBackup(); });
            await page.waitFor(() => document.querySelector("#verifier-frame").contentWindow.localStorage.getItem("player-rank") === "100"
                && !document.querySelector("#mc").dataset.itemId, { timeout: 30000 });
        });
    });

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
            // Every class counts as mastered until unchecked, and the player rank defaults to 425.
            assert.ok(await page.evaluate(() => gridCharacterBaseStats("mc").masteryAtk) > 0);
            assert.equal(await page.evaluate(() => gridCharacterBaseStats("mc").rankAtk), 7825);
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

    it("applies the class mastery chosen in the settings dialog, which also holds the wonders", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            const verifier = () => page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                const mods = win.makeModList();
                return {
                    baseAtk: Number(win.document.querySelector("#base-atk-input").value),
                    skillDmg: mods[MODS.skill_dmg] ?? 0,
                    dmgCap: mods[MODS.dmg_cap] ?? 0
                };
            });
            const click = selector => page.evaluate(selector =>
                document.querySelector("#verifier-frame").contentDocument.querySelector(selector).click(), selector);
            const layout = await page.evaluate(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                doc.querySelector("#open-settings-button").click();
                return {
                    open: doc.querySelector("#settings-dialog").open,
                    wondersInDialog: !!doc.querySelector("#settings-dialog #amp-wonder-input") && !doc.querySelector("#mods-area-top .wonder-input"),
                    classes: [...doc.querySelectorAll("#mastery-list input[type=checkbox]")].map(c => c.dataset.className),
                    checked: [...doc.querySelectorAll("#mastery-list input[type=checkbox]")].every(c => c.checked),
                    classOptions: [...doc.querySelectorAll("#mc-class-select option")].map(o => o.textContent)
                };
            });
            assert.ok(layout.open);
            assert.ok(layout.wondersInDialog, "the wonder inputs moved into the settings dialog");
            assert.ok(layout.classes.includes("Mechanic") && layout.classes.includes("Fighter Origin") && !layout.classes.includes("Non MC"));
            assert.ok(layout.checked, "every class starts mastered");
            assert.ok(!layout.classOptions.includes("Class Completion") && !layout.classOptions.includes("Non-Row V"));

            // Mastery reaches the verifier through the Grid Maker, which recalculates when the settings change.
            const settled = () => page.waitFor(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                return !gridStatsUpdateQueued && Number(doc.querySelector("#base-atk-input").value) === gridCharacterBaseStats("mc").baseAtk;
            });
            const all = await verifier();
            await click("#master-none-button");
            await page.waitFor(() => gridCharacterBaseStats("mc").masteryAtk === 0);
            await settled();
            const none = await verifier();
            const base = await page.evaluate(() => gridCharacterBaseStats("mc"));
            assert.equal(none.baseAtk, base.baseAtk, "no mastery: the grid's base ATK");
            // Berserker is not Row V, so the Row V classes' bonuses for other rows apply: 28 + 3 skill DMG, 1 + 3 DMG cap.
            assert.equal(all.skillDmg - none.skillDmg, 31);
            assert.equal(all.dmgCap - none.dmgCap, 4);
            await click('#mastery-list input[data-class-name="Mechanic"]');
            await page.waitFor(() => (calcCharStats("mc").find(s => s.frame === "mastery")?.value ?? 0) === 1);
            await settled();
            assert.equal((await verifier()).dmgCap - none.dmgCap, 1);
            await click('#mastery-list input[data-class-name="Samurai"]');
            await page.waitFor(base => gridCharacterBaseStats("mc").baseAtk === Math.round(base * 1.05), { args: [base.baseAtk] });
            await settled();
            assert.equal((await verifier()).baseAtk, Math.round(base.baseAtk * 1.05));

            await page.evaluate(() => {
                const input = document.querySelector("#verifier-frame").contentDocument.querySelector("#player-rank-input");
                input.value = "100";
                input.dispatchEvent(new Event("input"));
            });
            await page.waitFor(() => gridCharacterBaseStats("mc").rankAtk === 5000);

            // The close button (top right) and a click outside the dialog close it.
            const closed = await page.evaluate(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                const dialog = doc.querySelector("#settings-dialog");
                const results = [];
                doc.querySelector("#close-settings-button").click();
                results.push(dialog.open);
                doc.querySelector("#open-settings-button").click();
                const box = dialog.getBoundingClientRect();
                dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.left - 5, clientY: box.top - 5 }));
                results.push(dialog.open);
                doc.querySelector("#open-settings-button").click();
                dialog.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: box.left + 5, clientY: box.top + 5 }));
                results.push(dialog.open);
                return results;
            });
            assert.deepEqual(closed, [false, false, true], "a click inside the dialog's box keeps it open");
            assert.deepEqual(await page.evaluate(() => JSON.parse(document.querySelector("#verifier-frame").contentWindow.localStorage
                .getItem("unmastered-classes")).includes("Samurai")), false);
        });
    });

    it("applies the wonders set in its settings to the grid", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await page.evaluate(() => setGridData("char3", "Vajra"));
            await embedVerifier(page);
            const wonderHp = slot => page.evaluate(slot => calcCharStats(slot).filter(s => s.statName === MODS.hp && s.frame === "wonder")
                .reduce((sum, s) => sum + s.value, 0), slot);
            assert.deepEqual([await wonderHp("mc"), await wonderHp("char3")], [0, 0]);
            await page.evaluate(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                ["#zodiac-wonder-check", "#fire-hp-ring-check"].forEach(selector => doc.querySelector(selector).click());
            });
            // The fire MC gets the fire HP ring; Vajra (a Zodiac) gets the Zodiac wonder's 10% HP and 10 Perpetuity.
            await page.waitFor(() => calcCharStats("char3").some(s => s.statName === MODS.perpetuity && s.frame === "wonder"));
            assert.deepEqual([await wonderHp("mc"), await wonderHp("char3")], [30, 10]);
            assert.equal(await page.evaluate(() => localStorage.getItem("zodiac-wonder")), "true");
        });
    });

    it("adds exo wonders to elem atk and applies only the higher of a DMG Arcarum ring and its summon", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await page.evaluate(() => ["Earth", "Wind"].forEach((element, i) =>
                setGridData(`char${i + 2}`, Object.values(characters).find(c => c.element === element && c.rarity === "SSR").pageName)));
            await embedVerifier(page);
            const mods = () => page.evaluate(() => {
                const list = document.querySelector("#verifier-frame").contentWindow.makeModList();
                return { atk: list[MODS.elem_atk] ?? 0, amp: list[MODS.elem_dmg_amp] ?? 0 };
            });
            const click = selector => page.evaluate(selector => document.querySelector("#verifier-frame").contentDocument.querySelector(selector).click(), selector);
            const activate = index => click(`#active-char-buttons button:nth-child(${index + 1})`);
            // Equips The Hanged Man at an uncap and waits for the verifier to get its amp.
            const hangedMan = async (uncap, amp) => {
                await page.evaluate(uncap => {
                    setGridData("s1", "The Hanged Man (SSR)");
                    teamData.s1Uncap = uncap;
                    addSummonAuraCalc("s1", "2040237000", uncap);
                    sendVerifierData();
                }, uncap);
                await page.waitFor(amp => document.querySelector("#verifier-frame").contentWindow.activeGridCharacter()?.arcarumSummonAmp === amp, { args: [amp] });
            };

            await activate(3);
            const wind = await mods();
            await click("#wind-exo-wonder-check");
            assert.deepEqual(await mods(), { atk: wind.atk + 5, amp: wind.amp });

            await activate(2);
            const earth = await mods();
            await click("#earth-arcarum-ring-check");
            assert.deepEqual(await mods(), { atk: earth.atk, amp: earth.amp + 10 }, "ring only; the wind exo wonder doesn't apply to earth");
            await hangedMan(3, 7);
            assert.equal((await mods()).amp, earth.amp + 10, "the ring is higher than the 3★ summon");
            await hangedMan(4, 10);
            assert.equal((await mods()).amp, earth.amp + 10, "the ring and the 4★ summon don't stack");
            await click("#earth-arcarum-ring-check");
            assert.equal((await mods()).amp, earth.amp + 10, "summon only");
        });
    });

    it("applies the MC's EMP preset, with elemental ATK by damage element", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            const verifierMods = () => page.evaluate(() => {
                const list = document.querySelector("#verifier-frame").contentWindow.makeModList();
                return { atk: list[MODS.elem_atk] ?? 0, cap: list[MODS.dmg_cap] ?? 0 };
            });
            const baseAtk = () => page.evaluate(() => gridCharacterBaseStats("mc").baseAtk);
            const before = await verifierMods();
            const atkBefore = await baseAtk();
            // There is a default preset from the start, with no classes.
            assert.deepEqual(await page.evaluate(() => empSettings().presets.map(p => [p.name, p.classes.length])), [["Default", 0]]);
            // Apply it to the Row IV classes (Berserker's row), then set ATK, Fire and Water ATK and DMG Cap.
            await page.evaluate(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                [...doc.querySelectorAll(".emp-row-toggle")].find(button => button.textContent === "Row IV").click();
                for (const [id, level] of [[1, 3], [9, 3], [10, 1], [36, 3], [27, 3]]) {
                    const select = doc.querySelector(`#emp-groups select[data-bonus-id="${id}"]`);
                    select.value = String(level);
                    select.dispatchEvent(new doc.defaultView.Event("change"));
                }
            });
            const dmgElement = value => page.evaluate(value => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                const select = doc.querySelector("#ally-dmg-elem-select");
                select.value = value;
                select.dispatchEvent(new doc.defaultView.Event("change"));
            }, value);
            await page.waitFor(cap => (document.querySelector("#verifier-frame").contentWindow.makeModList()[MODS.dmg_cap] ?? 0) === cap,
                { args: [before.cap + 10] });
            assert.ok(await baseAtk() >= atkBefore + 3000, "flat ATK");
            assert.equal((await verifierMods()).atk, before.atk + 5, "a fire MC's fire damage");
            // Elemental ATK from the grid (its row) follows the damage element, not the MC's: Water ATK 1 is below Fire ATK 5,
            // and earth has no EMP. Changing the damage element also changes superiority, so only the row is compared.
            const row = () => page.evaluate(() => Number(document.querySelector("#verifier-frame").contentDocument
                .getElementById(MODS.elem_atk)?.querySelector(".mod-value-input").value ?? 0));
            const fire = await row();
            await dmgElement("Water");
            const water = await row();
            await dmgElement("Earth");
            const earth = await row();
            assert.deepEqual([fire - earth, water - earth], [5, 1]);
            // Each group's buttons set all of its EMPs to their max level or to 0.
            const groupLevels = text => page.evaluate(text => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                const fieldset = doc.querySelector('#emp-groups select[data-bonus-id="36"]').closest("fieldset");
                [...fieldset.querySelectorAll("button")].find(button => button.textContent === text).click();
                return [[...fieldset.querySelectorAll("select")].map(select => select.value).join(""), Object.keys(empSettings().presets[0].levels).includes("39")];
            }, text);
            assert.deepEqual(await groupLevels("All max"), ["3333333", true]);
            assert.deepEqual(await groupLevels("All 0"), ["0000000", false]);
            // Critical Hit EMPs are not calculated.
            assert.equal(await page.evaluate(() => mcEmpMods("Berserker", "fire")[MODS.crit_rate] ?? 0), 0);
        });
    });

    it("keeps the verifier's Base ATK and the grid stats table's bonus ATK, base ATK and current HP in step", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            await page.evaluate(() => {
                gridStatsBonusAtk.mc = 1000;
                scheduleGridStatsUpdate();
            });
            await page.evaluate(() => setRightSideContent("stats"));
            await page.waitFor(() => !!document.querySelector("#grid-stats-table tr.grid-base-stats input.current-hp"));
            const cells = () => page.evaluate(() => {
                const rows = document.querySelectorAll("#grid-stats-table tr.grid-base-stats");
                return {
                    labels: [...rows].map(row => [row.querySelector("th img")?.getAttribute("src"), row.querySelector("th").textContent].filter(Boolean).join(" ")),
                    bonusHp: Number(rows[0].cells[1].querySelector("input").value),
                    baseHp: rows[1].cells[1].textContent,
                    currentHp: Number(rows[2].cells[1].querySelector("input").value),
                    maxHp: rows[3].cells[1].querySelector(".max-hp").textContent,
                    hpPercent: Number(rows[4].cells[1].querySelector("input").value),
                    bonus: Number(rows[5].cells[1].querySelector("input").value),
                    atk: rows[6].cells[1].textContent
                };
            });
            // The base ATK includes the bonus ATK (before the MC's mastery).
            const base = await page.evaluate(() => gridCharacterBaseStats("mc").baseAtk);
            assert.equal(await page.evaluate(() => gridCharacterBaseStats("mc").bonusAtk), 1000);
            const max = await page.evaluate(() => maxHp(gridCharacterBaseStats("mc").baseHp, calcCharStats("mc", 100, 1, false, false)));
            let state = await cells();
            assert.deepEqual(state.labels, ["Bonus HP", "assets/Hp-symbol.webp Base HP", "Current HP", "Max HP", "HP %", "Bonus ATK", "assets/Atk-symbol.webp Base ATK"]);
            assert.equal(state.bonus, 1000);
            assert.equal(state.bonusHp, 0);
            assert.equal(state.baseHp, new Intl.NumberFormat("en").format(await page.evaluate(() => gridCharacterBaseStats("mc").baseHp)));
            assert.equal(state.atk, new Intl.NumberFormat("en").format(base));
            assert.equal(state.maxHp, `/ ${new Intl.NumberFormat("en").format(max)}`);
            assert.equal(state.currentHp, max);

            await page.evaluate(() => {
                const input = document.querySelector("#grid-stats-table thead tr:nth-child(6) td input");
                input.value = "50";
                input.dispatchEvent(new Event("input"));
            });
            assert.equal((await cells()).currentHp, Math.ceil(max / 2), "HP % sets current HP");
            const quarter = Math.round(max / 4);
            await page.evaluate(current => {
                const input = document.querySelector("#grid-stats-table tr.grid-base-stats input.current-hp");
                input.focus();
                input.value = String(current);
                input.dispatchEvent(new Event("input"));
            }, quarter);
            state = await cells();
            assert.equal(state.currentHp, quarter, "the typed current HP stays");
            assert.ok(Math.abs(state.hpPercent - 25) < 0.1, "current HP sets HP %");
            assert.equal(await page.evaluate(() => currentHpAt(Number(document.querySelector("input.current-hp").max), gridStatsHP.mc)), quarter);
            // Scrolling the HP % updates the current HP even while it is focused.
            await page.evaluate(() => {
                const input = document.querySelector("#grid-stats-table thead tr:nth-child(6) td input");
                input.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, shiftKey: true, cancelable: true }));
            });
            assert.ok((await cells()).currentHp > quarter, "scrolling HP % updates the focused current HP");
            // Ctrl+scroll removes or adds a quarter of max HP (rounded down) from the current HP.
            const ctrlScroll = async deltaY => {
                await page.evaluate(delta => {
                    const input = document.querySelector("#grid-stats-table thead tr:nth-child(6) td input");
                    input.dispatchEvent(new WheelEvent("wheel", { deltaY: delta, ctrlKey: true, cancelable: true }));
                }, deltaY);
                return (await cells()).currentHp;
            };
            for (let i = 0; i < 4; i++) await ctrlScroll(-100);
            const cut = Math.floor(max / 4);
            assert.equal((await cells()).currentHp, max);
            assert.equal(await ctrlScroll(100), max - cut);
            assert.equal(await ctrlScroll(100), max - 2 * cut);
            assert.equal(await ctrlScroll(-100), max - cut);
            await page.evaluate(() => {
                const input = document.querySelector("#grid-stats-table thead tr:nth-child(6) td input");
                input.value = "25";
                input.dispatchEvent(new Event("input"));
            });

            await page.evaluate(() => {
                const input = document.querySelector("#grid-stats-table thead tr:nth-child(7) td input");
                input.value = "250";
                input.dispatchEvent(new Event("input"));
            });
            assert.equal((await cells()).atk, new Intl.NumberFormat("en").format(await page.evaluate(() => gridCharacterBaseStats("mc").baseAtk)));
            assert.equal(await page.evaluate(() => gridCharacterBaseStats("mc").bonusAtk), 250);
            await page.waitFor(() => Number(document.querySelector("#verifier-frame").contentDocument.querySelector("#base-atk-input").value) === gridCharacterBaseStats("mc").baseAtk);
        });
    });

    it("imports the EMP bookmarklet's flat ATK and HP as the active character's bonus ATK and HP", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            // The bookmarklet's output for a character with 3,000 ATK from EMPs and 1,500 ATK and 750 HP from a ring.
            await page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                win.eval("EMPwarning = false");
                return win.importCharEMPS([["perp-ring", false, "perp-ring"], ["Enmity", "1", "ring"], ["Earth ATK", "18", "ring"],
                    ["Earth ATK", "10", "emp"], ["ATK", 4500, "flat"], ["HP", 750, "flat"]]);
            });
            await page.waitFor(() => gridStatsBonusAtk.mc === 4500 && gridStatsBonusHp.mc === 750);
            assert.equal(await page.evaluate(() => gridCharacterBaseStats("mc").bonusAtk), 4500);
            const verifier = await page.evaluate(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                return {
                    elemAtk: doc.defaultView.empModValues()[MODS.elem_atk],
                    passive: [...doc.querySelectorAll("#mods-input-table td:nth-child(3) .mod-value-input")].filter(input => input.value !== "").length,
                    entries: [...doc.querySelectorAll("#imported-emp-list li")].map(entry => entry.textContent)
                };
            });
            assert.deepEqual(verifier, {
                elemAtk: 28, passive: 0,
                entries: ["10% Earth ATK", "Enmity Lv1 (1%)", "18% Earth ATK", "4,500 ATK", "750 HP"]
            });
            // Ring enmity (level 1) follows the character's HP: 1 above 75% HP, 2 at 75%, 40/11 at 25%, 31/11 at 40% and 2.25 at 50%.
            const enmityAt = async hp => {
                await setMcHp(page, hp);
                return page.evaluate(() => {
                    const doc = document.querySelector("#verifier-frame").contentDocument;
                    return {
                        enmity: Math.round(doc.defaultView.empModValues()[MODS.jammed] * 100) / 100,
                        ring: [...doc.querySelectorAll("#imported-emp-list li")].map(entry => entry.textContent)[1]
                    };
                });
            };
            assert.deepEqual(await enmityAt(25), { enmity: 3.64, ring: "Enmity Lv1 (3.636%)" });
            assert.equal((await enmityAt(40)).enmity, 2.82);
            assert.equal((await enmityAt(50)).enmity, 2.25);
            // Current HP is a whole number rounded up, so 75% of an odd max HP would already be above 75%.
            assert.equal((await enmityAt(74.99)).enmity, 2);
            assert.equal((await enmityAt(90)).enmity, 1);
            assert.equal((await enmityAt(100)).enmity, 1);
            // Level 11 (Poseidon's earring): A = 15.96, B = 6.
            assert.deepEqual(await page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                return [50, 25].map(hp => Math.round(win.ringEnmity(11, hp) * 1e6) / 1e6);
            }), [6.83, 11.432727]);
            // Ring stamina grows with HP up to level + 2: level 1 is 1 + 2 × HP, level 2 is 2 + 4 × HP up to 4.
            assert.deepEqual(await page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                return [[1, 0], [1, 50], [1, 100], [2, 25], [2, 50], [2, 100], [10, 100]].map(([level, hp]) => win.ringStamina(level, hp));
            }), [1, 2, 3, 3, 4, 4, 12]);
            await page.evaluate(() => document.querySelector("#verifier-frame").contentWindow
                .importCharEMPS([["Stamina", "3", "ring"], ["ATK", 4500, "flat"], ["HP", 750, "flat"]]));
            const staminaAt = async hp => {
                await setMcHp(page, hp);
                return page.evaluate(() => {
                    const doc = document.querySelector("#verifier-frame").contentDocument;
                    return {
                        stamina: Math.round(doc.defaultView.empModValues()[MODS.strength] * 100) / 100,
                        ring: doc.querySelector("#imported-emp-list li").textContent
                    };
                });
            };
            assert.deepEqual(await staminaAt(25), { stamina: 3, ring: "Stamina Lv3 (3%)" });
            assert.equal((await staminaAt(50)).stamina, 4);
            assert.equal((await staminaAt(100)).stamina, 5);
            // EMP stamina grows with HP from 1, 1.5 or 2 to three times that, up to 3, 4 or 6 by level.
            await page.evaluate(() => document.querySelector("#verifier-frame").contentWindow
                .importCharEMPS([["Stamina", "1", "emp"], ["Stamina", "2", "emp"], ["Stamina", "3", "emp"], ["ATK", 4500, "flat"], ["HP", 750, "flat"]]));
            assert.deepEqual(await staminaAt(50), { stamina: 9, ring: "Stamina Lv1 (2%)" });
            assert.equal((await staminaAt(100)).stamina, 13);
            assert.equal((await staminaAt(0)).stamina, 4.5);
            await staminaAt(100);
            // EMP enmity follows the ring curve: 1 above 75% HP, the level at 75% and three times it at 0%.
            assert.deepEqual(await page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                return [[3, 100], [1, 76], [3, 75], [3, 62.5], [3, 50], [3, 25], [1, 40], [2, 0], [1, 50]]
                    .map(([level, hp]) => Math.round(win.empEnmity(level, hp) * 1e6) / 1e6);
            }), [1, 1, 3, 3.25, 3.5, 6.272727, 1.545455, 6, 1.166667]);
            await page.evaluate(() => setRightSideContent("stats"));
            await page.waitFor(() => Number(document.querySelector("#grid-stats-table tr.grid-base-stats td input")?.value) === 750);
            // Another import without flat ATK and HP resets both.
            await page.evaluate(() => document.querySelector("#verifier-frame").contentWindow.importCharEMPS([["Earth ATK", "10", "emp"]]));
            await page.waitFor(() => gridStatsBonusAtk.mc === 0 && gridStatsBonusHp.mc === 0);
        });
    });

    it("saves a character's imported EMPs by ID and applies them again when they rejoin the party", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            const raziel = await page.evaluate(() => Object.values(characters).find(c => c.pageName === "Raziel (Event)").pageName);
            const data = [["perp-ring", false, "perp-ring"], ["Enmity", "7", "ring"], ["Light ATK", "10", "emp"], ["C.A. DMG", "10", "emp"],
                ["Skill DMG", "20", "emp"], ["Skill DMG Cap", "10", "emp"], ["ATK", 2500, "flat"], ["HP", 750, "flat"]];
            const select = index => page.evaluate(index => document.querySelector("#verifier-frame").contentDocument
                .querySelectorAll("#active-char-buttons button")[index].click(), index);
            const activeName = () => page.evaluate(() => document.querySelector("#verifier-frame").contentDocument
                .querySelector("#active-char-buttons button.active")?.textContent ?? "");
            const passive = () => page.evaluate(() => {
                const values = document.querySelector("#verifier-frame").contentWindow.empModValues();
                return Object.fromEntries([MODS.elem_atk, MODS.passive_ca_dmg, MODS.skill_dmg, MODS.skill_dmg_cap, MODS.jammed].map(mod =>
                    [mod, values[mod] ?? 0]));
            });
            const MODS = await page.evaluate(() => window.eval("MODS"));
            const imported = { [MODS.elem_atk]: 10, [MODS.passive_ca_dmg]: 10, [MODS.skill_dmg]: 20, [MODS.skill_dmg_cap]: 10, [MODS.jammed]: 1 };
            const none = Object.fromEntries(Object.keys(imported).map(mod => [mod, 0]));

            await page.evaluate(name => setGridData("char1", name), raziel);
            await page.waitFor(() => document.querySelector("#verifier-frame").contentDocument
                .querySelectorAll("#active-char-buttons button")[1].textContent.includes("Raziel"));
            await select(1);
            await page.evaluate(data => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                win.eval("EMPwarning = false");
                return win.importCharEMPS(data);
            }, data);
            await page.waitFor(() => gridStatsBonusAtk.char1 === 2500 && gridStatsBonusHp.char1 === 750);
            assert.deepEqual(await passive(), imported);
            // Another character doesn't get Raziel's values, and Raziel gets them back.
            await select(0);
            assert.deepEqual(await passive(), none);
            await select(1);
            assert.deepEqual(await passive(), imported);

            // Leaving the slot resets the bonuses; joining any slot again restores them.
            await page.evaluate(() => gridInputContextMenu(null, document.querySelector("#char1")));
            await page.waitFor(() => gridStatsBonusAtk.char1 === 0 && gridStatsBonusHp.char1 === 0);
            await page.evaluate(name => setGridData("char3", name), raziel);
            await page.waitFor(() => gridStatsBonusAtk.char3 === 2500 && gridStatsBonusHp.char3 === 750);
            await select(0);
            await select(3);
            assert.match(await activeName(), /Raziel/);
            assert.deepEqual(await passive(), imported);
        });
    });

    it("lists saved character EMPs by source and deletes them, keeping the listed ones", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            await page.evaluate(() => setGridData("char1", "Raziel (Event)"));
            await page.waitFor(() => document.querySelector("#verifier-frame").contentDocument
                .querySelectorAll("#active-char-buttons button")[1].textContent.includes("Raziel"));
            await page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                win.document.querySelectorAll("#active-char-buttons button")[1].click();
                win.eval("EMPwarning = false");
                return win.importCharEMPS([["perp-ring", false, "perp-ring"], ["Enmity", "7", "ring"], ["Light ATK", "10", "emp"],
                    ["Skill DMG", "20", "emp"], ["Light ATK", "3", "domain"], ["ATK", 1500, "flat", "ring"], ["HP", 650, "flat", "ring"],
                    ["ATK", 500, "flat", "emp"], ["ATK", 500, "flat", "emp"], ["HP", 100, "flat", "radiance"],
                    ["Enmity", "5", "earring"], ["HP", 200, "flat", "earring"]]);
            });
            // Flat bonuses from every source add up.
            await page.waitFor(() => gridStatsBonusAtk.char1 === 2500 && gridStatsBonusHp.char1 === 950);
            const popup = await page.evaluate(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                doc.querySelector("#open-char-emp-button").click();
                const details = doc.querySelector("#char-emp-list details");
                const closed = !details.open;
                details.querySelector("summary").click();
                return {
                    closed, open: details.open, name: details.querySelector("summary").textContent,
                    groups: [...details.querySelectorAll("h3")].map(heading =>
                        [heading.textContent, [...heading.nextElementSibling.children].map(item => item.textContent)])
                };
            });
            assert.deepEqual(popup, {
                closed: true, open: true, name: "Raziel (Event)", groups: [
                    ["EMP", ["10% Light ATK", "20% Skill DMG", "500 ATK", "500 ATK"]],
                    ["Ring", ["Enmity Lv7", "1,500 ATK", "650 HP"]],
                    ["Earring", ["Enmity Lv5", "200 HP"]],
                    ["Domain / Radiance", ["3% Light ATK", "100 HP"]]
                ]
            });
            const deleted = await page.evaluate(() => {
                const win = document.querySelector("#verifier-frame").contentWindow;
                const doc = win.document;
                doc.querySelector("#char-emp-list > li > button").click();
                return {
                    saved: win.localStorage.getItem("char-emps"),
                    entries: doc.querySelectorAll("#char-emp-list > li").length,
                    empty: !doc.querySelector("#char-emp-empty").hidden,
                    skillDmg: win.empModValues()[win.eval("MODS.skill_dmg")]
                };
            });
            assert.deepEqual(deleted, { saved: "{}", entries: 0, empty: true, skillDmg: 20 });
            // Leaving the party still takes the deleted character's bonuses with them.
            await page.evaluate(() => gridInputContextMenu(null, document.querySelector("#char1")));
            await page.waitFor(() => gridStatsBonusAtk.char1 === 0 && gridStatsBonusHp.char1 === 0);
        });
    });

    it("shows the active character's HP, which is set in the grid maker", async () => {
        await withPage(async page => {
            await buildGrid(page);
            await embedVerifier(page);
            await setMcHp(page, 50);
            const [shown, expected] = await page.evaluate(() => {
                const doc = document.querySelector("#verifier-frame").contentDocument;
                const max = doc.defaultView.activeGridCharacter().maxHp;
                const format = value => new Intl.NumberFormat("en").format(value);
                return [doc.querySelector("#active-char-hp").textContent,
                    `Current HP ${format(Math.ceil(max / 2))} · Max HP ${format(max)} · HP 50%`];
            });
            assert.equal(shown, expected);
            assert.equal(await page.evaluate(() => document.querySelector("#verifier-frame").contentDocument
                .querySelectorAll("#active-char-stats input").length), 0);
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

            // Plus marks are saved with the team (not in its URL), and loading restores them on both main summon buttons.
            const setPlus = (slot, marks) => page.evaluate(([slot, marks]) => {
                const input = document.querySelector(`#${slot} .plus-mark`);
                input.value = `+${marks}`;
                input.dispatchEvent(new Event("input"));
            }, [slot, marks]);
            await setPlus("mh", 50);
            await setPlus("s-main", 99);
            await page.waitFor(() => !document.querySelector("#save-team-button").disabled);
            await page.evaluate(() => document.querySelector("#save-team-button").click());
            assert.equal(await saveDisabled(), true);
            const savedPlus = await page.evaluate(() => JSON.parse(localStorage.getItem("grid-maker-saved-teams"))["Fire test"]);
            assert.deepEqual(savedPlus.plus, { mh: 50, "s-main": 99 });
            assert.equal(savedPlus.url, changedUrl);
            await page.evaluate(() => { clearGrid(); loadSavedTeam("Fire test"); });
            assert.deepEqual(await page.evaluate(() => [teamData.mhPlus, teamData["s-mainPlus"],
                ...[...document.querySelectorAll('[id="s-main"] .plus-mark')].map(input => input.value), document.querySelector("#mh .plus-mark").value]),
                [50, 99, "+99", "+99", "+50"]);
            await page.waitFor(() => document.querySelector("#save-team-button").disabled);
            // Changing or clearing a plus mark is a change to the team.
            await page.evaluate(() => document.querySelector("#mh .plus-mark").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })));
            assert.equal(await saveDisabled(), false);
            await setPlus("mh", 50);
            assert.equal(await saveDisabled(), true);

            // Older entries are bare URL strings and still load.
            await page.evaluate(u => localStorage.setItem("grid-maker-saved-teams", JSON.stringify({ Old: u })), changedUrl);
            await page.evaluate(() => { clearGrid(); loadSavedTeam("Old"); });
            assert.equal(await page.evaluate(() => exportURL()), changedUrl);

            // Teams saved before grid codes have version 1 URLs: they load, and Save Team stays disabled until the team changes.
            const v1Url = await page.evaluate(() => exportURLV1());
            assert.match(v1Url, /\?c=/);
            await page.evaluate(u => localStorage.setItem("grid-maker-saved-teams", JSON.stringify({ Old: { url: u, preview: {} } })), v1Url);
            await page.evaluate(() => { clearGrid(); loadSavedTeam("Old"); });
            assert.equal(await page.evaluate(() => exportURL()), changedUrl);
            await page.waitFor(() => document.querySelector("#save-team-button").disabled);
            await page.evaluate(() => gridInputContextMenu(null, document.querySelector("#wp2")));
            await page.waitFor(() => !document.querySelector("#save-team-button").disabled);
            await page.evaluate(() => { clearGrid(); loadSavedTeam("Old"); });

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
