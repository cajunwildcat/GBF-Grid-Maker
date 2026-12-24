// Drives the grid maker in a real headless browser with real mouse and keyboard input: searching and
// choosing items, the uncap, transcendence, awakening, BF and selectable skill controls, quick summons,
// toggles, drag and drop, the wiki panel, settings, Copy URL and Generate Image.
const { it } = require("node:test");
const assert = require("node:assert/strict");
const { describeInBrowsers } = require("./helpers/browser.js");
const { openGridMaker } = require("./helpers/grid-page.js");
const { differences } = require("./helpers/diff.js");

describeInBrowsers("browser UI", { timeout: 300000 }, browser => {

    // Opens a fresh page for one test and closes it afterwards.
    async function withPage(options, fn) {
        if (typeof options === "function") [options, fn] = [{}, options];
        const page = await openGridMaker(browser(), options);
        try {
            await fn(page);
            assert.deepEqual(await page.evaluate(() => window.__test.errors), [], "page errors");
        } finally {
            await page.close();
        }
    }

    const dropdownOpen = page => page.evaluate(() => dropdown.style.display === "flex");
    const optionLabels = page => page.evaluate(() => [...document.querySelectorAll("#optionsList li")].map(li => li.textContent));
    const data = (page, key) => page.evaluate(key => teamData[key], key);
    const art = (page, selector, index = 0) => page.evaluate((selector, index) =>
        document.querySelectorAll(selector)[index].style.backgroundImage.match(/_(0\d)\.webp/)?.[1] ?? null, selector, index);

    // Chooses an item for a slot by clicking it, typing a search and pressing Enter.
    async function choose(page, selector, search, { index = 0 } = {}) {
        await page.click(selector, { index });
        await page.waitFor(() => dropdown.style.display === "flex");
        await page.type(search);
        await page.press("Enter");
    }

    // The name of a data item that matches a predicate, found in the page. predicate is source text.
    const findName = (page, data, predicate) => page.evaluate((data, predicate) => {
        const match = Object.values(window[data] ?? eval(data)).find(eval(predicate));
        return match.pageName ?? match.name;
    }, data, predicate);

    it("searches by alias and fills slots in tab order with the keyboard", () => withPage(async page => {
        await page.click("#char1");
        assert.ok(await dropdownOpen(page), "clicking a slot opens the search");
        assert.equal(await page.evaluate(() => document.activeElement.id), "searchInput");
        await page.type("rat");
        assert.ok((await optionLabels(page)).includes("Vikala"), "aliases are searched");
        await page.press("Escape");
        await page.type("vikala");
        await page.press("Enter");
        assert.equal(await data(page, "char1"), "Vikala");
        assert.equal(await dropdownOpen(page), false);
        assert.equal(await page.evaluate(() => document.activeElement.id), "char2", "Enter moves to the next slot");
        assert.match(await page.evaluate(() => char1.style.backgroundImage), /characters\/tall\/\d+_01\.webp/);

        // Typing on a focused slot opens its search.
        await page.press("ArrowDown");
        assert.ok(await dropdownOpen(page));
        assert.equal(await page.evaluate(() => document.activeElement.id), "searchInput");
        await page.type("zzzz-no-such-character");
        assert.deepEqual(await optionLabels(page), []);
        await page.press("Escape");
        assert.equal(await page.evaluate(() => searchInput.value), "", "Escape clears the search");
        assert.ok((await optionLabels(page)).length > 100, "Escape shows every option again");
        await page.type("Percival");
        const labels = await optionLabels(page);
        await page.press("ArrowDown");
        await page.press("Enter");
        assert.equal(await data(page, "char2"), labels[1], "ArrowDown then Enter chooses the second option");
    }));

    it("chooses an option by clicking it, and clicking outside closes the search", () => withPage(async page => {
        await page.click("#s1");
        await page.type("Bahamut");
        const label = (await optionLabels(page))[0];
        await page.click("#optionsList li");
        assert.equal(await data(page, "s1"), label);
        await page.click("#mh");
        assert.ok(await dropdownOpen(page));
        await page.click("#help-button", { offset: { x: 0, y: -60 } });
        assert.equal(await dropdownOpen(page), false);
    }));

    it("right-clicking a slot clears it and its controls", () => withPage(async page => {
        const odious = await findName(page, "weapons", "w => w.series === 'odious'");
        await choose(page, "#mh", odious);
        assert.equal(await data(page, "mh"), odious);
        assert.ok(await page.evaluate(() => document.querySelector("#mh .w-bf") && document.querySelector(".w-grid-main .w-skills").children.length > 0));
        await page.click("#mh", { button: "right" });
        assert.deepEqual(await page.evaluate(() => Object.keys(teamData).filter(key => key.startsWith("mh"))), []);
        assert.equal(await page.evaluate(() => document.querySelector("#mh").children.length + document.querySelector(".w-grid-main .w-skills").children.length), 0);
        assert.equal(await page.evaluate(() => mh.style.backgroundImage), "");
    }));

    it("cycles and toggles uncaps", () => withPage(async page => {
        // A 5★ character toggles between 4★ and 5★ art.
        const character = await findName(page, "characters", "c => c.maxUncap === 5 && c.rarity === 'SSR'");
        await choose(page, "#char1", character);
        assert.equal(await data(page, "char1Uncap"), 4);
        await page.click("#char1 > .uncap");
        assert.equal(await data(page, "char1Uncap"), 5);
        assert.equal(await art(page, "#char1"), "03");
        await page.click("#char1 > .uncap");
        assert.equal(await data(page, "char1Uncap"), 4);

        // A 4★ weapon cycles through its uncaps and keeps its skills in step.
        const weapon = await findName(page, "weapons", "w => w.maxUncap === 4 && !w.minUncap && w.rarity === 'SSR' && !w.series && w.skill2?.name");
        await choose(page, "#wp1", weapon);
        const seen = [];
        for (let i = 0; i < 4; i++) {
            seen.push(await data(page, "wp1Uncap"));
            await page.click("#wp1 > .uncap");
        }
        assert.deepEqual(seen, [4, 0, 3, 4]);

        // Summon stars set the uncap; clicking the current star lowers it, right-click clears every star.
        const summon = await findName(page, "summons", "s => s.maxUncap === 5 && s.rarity === 'SSR'");
        await choose(page, "#s2", summon);
        assert.equal(await data(page, "s2Uncap"), 5);
        await page.click("#s2 .uncap-button", { index: 2 });
        assert.equal(await data(page, "s2Uncap"), 3);
        await page.click("#s2 .uncap-button", { index: 2 });
        assert.equal(await data(page, "s2Uncap"), 2);
        await page.click("#s2 .uncap-multi-button", { button: "right" });
        assert.equal(await data(page, "s2Uncap"), 0);
        assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#s2 .uncap-button")].map(star => star.dataset.toggled)),
            ["false", "false", "false", "false", "false"]);
    }));

    it("sets transcendence from the menus, and a copied link keeps it", () => withPage(async page => {
        const summon = await findName(page, "summons", "s => s.maxUncap === 6");
        const opus = await findName(page, "weapons", "w => w.series === 'dark opus' && /Repudiation/.test(w.pageName)");
        const character = await findName(page, "characters", "c => c.maxUncap === 6");

        await choose(page, "#s1", summon);
        await page.click("#s1 .trans-star");
        await page.click("#s1 #uncap-dropdown li[data-trans='t3']");
        assert.deepEqual([await data(page, "s1Uncap"), await data(page, "s1Trans")], [6, "t3"]);
        assert.equal(await art(page, "#s1"), "03");

        await choose(page, "#wp2", opus);
        await page.click("#wp2 > .uncap");
        await page.click("#wp2 #uncap-dropdown li[data-trans='t2']");
        assert.deepEqual([await data(page, "wp2Uncap"), await data(page, "wp2Trans")], [6, "t2"]);
        assert.equal(await art(page, "#wp2"), "02");

        await choose(page, "#char3", character);
        await page.click("#char3 > .uncap");
        await page.click("#char3 #uncap-dropdown li[data-trans='t4']");
        assert.equal(await data(page, "char3Trans"), "t4");
        assert.equal(await art(page, "#char3"), "04");

        const before = await page.evaluate(() => __grid.snapshot());
        await page.click("#export-url-button");
        const url = await page.evaluate(() => window.__test.clipboard.at(-1));
        const levels = await page.evaluate(url => {
            const grid = decodeGridCode(new URL(url).searchParams.get("g"), gridCodeOptions());
            return [grid.summons[gridCodeSummonSlots.indexOf("s1")].level, grid.weapons[2].level, grid.characters[2].level];
        }, url);
        assert.deepEqual(levels, ["t3", "t2", "t4"]);
        assert.equal(await page.evaluate(() => document.querySelector("#export-url-button").textContent), "Copied!");

        const reopened = await openGridMaker(browser(), { query: new URL(url).search });
        try {
            assert.deepEqual(differences(before, await reopened.evaluate(() => __grid.snapshot())), [], "opening the copied link");
        } finally {
            await reopened.close();
        }
    }));

    it("chooses awakenings and BFs from their menus", () => withPage(async page => {
        const character = await findName(page, "characters", "c => c.rarity === 'SSR' && c.maxUncap === 4");
        await choose(page, "#char1", character);
        assert.equal(await data(page, "char1Awk"), "balanced");
        await page.click("#char1 > .c-awakening");
        await page.click("#char1 #awakening-dropdown li[data-awk='multiattack']");
        assert.equal(await data(page, "char1Awk"), "multiattack");
        assert.match(await page.evaluate(() => document.querySelector("#char1 > .c-awakening").style.backgroundImage), /Awakening_multiattack/);

        const grand = await findName(page, "weapons", "w => w.awakening === 'grand'");
        await choose(page, "#wp1", grand);
        await page.click("#wp1 > .w-awakening");
        const choices = await page.evaluate(() => [...document.querySelectorAll("#wp1 #awakening-dropdown li")].map(li => li.dataset.awk));
        assert.equal(choices[0], "empty");
        assert.equal(choices.length, 3);
        await page.click("#wp1 #awakening-dropdown li", { index: 2 });
        assert.equal(await data(page, "wp1Awk"), choices[2]);

        const odious = await findName(page, "weapons", "w => w.series === 'odious'");
        await choose(page, "#wp2", odious);
        await page.click("#wp2 > .w-bf");
        assert.equal(await page.evaluate(() => document.querySelectorAll("#wp2 #bf-dropdown li").length), 8);
        await page.click("#wp2 #bf-dropdown li[data-bf='dsr']");
        assert.equal(await data(page, "wp2BF"), "dsr");

        const world = await findName(page, "weapons", "w => w.awakening === 'moros'");
        await choose(page, "#wp3", world);
        assert.equal(await data(page, "wp3Awk"), "ca", "World weapons start awakened");
        await page.click("#wp3 > .w-awakening");
        assert.equal(await data(page, "wp3Awk"), undefined);
    }));

    it("chooses selectable weapon skills and resets them with a right-click", () => withPage(async page => {
        const ultima = await findName(page, "weapons", "w => w.series === 'ultima' && w.element === 'fire' && w.skill3?.name");
        await choose(page, "#mh", ultima);
        assert.equal(await page.evaluate(() => document.querySelectorAll(".w-grid-main .weapon-skill").length), 3);
        await page.click("#ultimaSkill1");
        assert.deepEqual(await optionLabels(page), optionSetLabels("ultimaSkill1"), "options keep their defined order");
        await page.click("#optionsList li", { index: 1 });
        assert.equal(await data(page, "ultimaSkill1"), "ma");
        assert.match(await page.evaluate(() => ultimaSkill1.style.backgroundImage), /ws_skill_weapon_da_1\.webp/);
        await page.click("#ultimaSkill1", { button: "right" });
        assert.equal(await data(page, "ultimaSkill1"), undefined);
        assert.match(await page.evaluate(() => ultimaSkill1.style.backgroundImage), /Ws_skill_blank/);

        function optionSetLabels(set) {
            return { ultimaSkill1: ["Will", "Strife", "Vitality", "Strength", "Zeal", "Courage"] }[set];
        }
    }));

    it("toggles one quick summon at a time", () => withPage(async page => {
        await choose(page, "#s1", "Bahamut");
        await choose(page, "#s4", "Lucifer");
        await page.click("#s1 .quick-summon-toggle");
        assert.equal(await data(page, "quickSummon"), "1");
        await page.click("#s4 .quick-summon-toggle");
        assert.equal(await data(page, "quickSummon"), "4");
        assert.equal(await page.evaluate(() => document.querySelector("#s1 .quick-summon-toggle").dataset.toggled), "false");
        await page.click("#s4 .quick-summon-toggle");
        assert.equal(await data(page, "quickSummon"), undefined);
    }));

    it("mirrors the main summon between the party and the summon grid", () => withPage(async page => {
        await choose(page, "#s-main", "Colossus Omega");
        const images = () => page.evaluate(() => [...document.querySelectorAll("#s-main")].map(e => e.style.backgroundImage));
        const [party, grid] = await images();
        assert.match(party, /summons\/icon\/2040034000/);
        assert.match(grid, /summons\/party_main\/2040034000/);
        await page.click(".summon-grid #s-main .trans-star");
        await page.click(".summon-grid #uncap-dropdown li[data-trans='t2']");
        assert.match((await images())[0], /_03\.webp/, "transcendence is mirrored");
        await page.click("#s-main", { index: 1, button: "right" });
        assert.deepEqual(await images(), ["", ""]);
        assert.equal(await data(page, "s-main"), undefined);
    }));

    it("swaps characters, weapons and summons by dragging", () => withPage(async page => {
        await choose(page, "#char1", "Vikala");
        await choose(page, "#char2", "Percival (Grand)");
        await page.click("#char2 > .c-awakening");
        await page.click("#char2 #awakening-dropdown li[data-awk='attack']");
        await page.drag("#char1", "#char2");
        await page.waitFor(() => teamData.char1 === "Percival (Grand)");
        assert.deepEqual(await page.evaluate(() => [teamData.char1, teamData.char1Awk, teamData.char2, teamData.char2Awk]),
            ["Percival (Grand)", "attack", "Vikala", "balanced"]);

        await choose(page, "#s1", "Bahamut");
        await page.click("#s1 .quick-summon-toggle");
        await page.drag("#s1", "#s3");
        await page.waitFor(() => teamData.s3 === "Bahamut");
        assert.equal(await data(page, "quickSummon"), "3", "the quick summon follows its summon");
    }));

    it("shows the unlimited party and the extra weapon grid, and remembers the extra grid", () => withPage(async page => {
        const visible = selector => page.evaluate(selector => document.querySelector(selector).getBoundingClientRect().width > 0, selector);
        assert.equal(await visible("#char6"), false);
        await page.click("#unlimited-toggle-button");
        assert.ok(await visible("#char6"));
        await choose(page, "#char6", "Vikala");
        assert.match(await page.evaluate(() => exportWikiText()), /\|char6=Vikala/);
        await page.click("#standard-toggle-button");
        assert.equal(await visible("#char6"), false);
        assert.doesNotMatch(await page.evaluate(() => exportWikiText()), /\|char6=/);

        assert.equal(await page.evaluate(() => document.querySelector("#weapon-grid-extra").classList.contains("collapsed")), false);
        await page.click("#collapse-extra-grid-button");
        assert.ok(await page.evaluate(() => document.querySelector("#weapon-grid-extra").classList.contains("collapsed")));
        await page.openApp();
        assert.ok(await page.evaluate(() => document.querySelector("#weapon-grid-extra").classList.contains("collapsed")), "the collapsed extra grid is remembered");
    }));

    it("switches the party mode buttons to unlimited when an import fills char6", () => withPage(async page => {
        const toggled = () => page.evaluate(() => ["#standard-toggle-button", "#unlimited-toggle-button"]
            .map(selector => document.querySelector(selector).classList.contains("toggled")));
        assert.deepEqual(await toggled(), [true, false]);
        const url = await page.evaluate(() => {
            setGridData("char6", "Vikala");
            const link = exportURL();
            document.querySelector("#standard-toggle-button").click();
            clearGrid();
            return link;
        });
        assert.deepEqual(await toggled(), [true, false]);
        await page.evaluate(link => importURL(new URL(link).searchParams), url);
        assert.equal(await page.evaluate(() => teamData.char6), "Vikala");
        assert.deepEqual(await toggled(), [false, true], "the unlimited button is selected");
        await page.click("#standard-toggle-button");
        assert.deepEqual(await toggled(), [true, false], "the standard button still switches back");
    }));

    it("imports and exports wiki text from the wiki panel", () => withPage({ localStorage: { rightSideContent: "wiki" } }, async page => {
        assert.equal(await page.evaluate(() => document.querySelector("#wiki-controls").classList.contains("hide")), false);
        const wikitext = "{{TeamSpread\n|class=Manadiver|mino=hexa\n|char1=Vikala|uchar1=5|awkchar1=attack\n|mh=Exo Maitrah Karuna|awkmh=Attack\n|wp1=Colossus Cane Ira|u1=3\n|main=Colossus Omega|umain=t1\n|s1=Bahamut\n|quick=1\n}}";
        await page.click("#import-export-text");
        await page.evaluate(text => { document.querySelector("#import-export-text").value = text; }, wikitext);
        await page.click("#import-wikitext-button");
        assert.deepEqual(await page.evaluate(() => [teamData.mc, teamData.mino, teamData.char1, teamData.char1Uncap, teamData.char1Awk, teamData.wp1Uncap, teamData.quickSummon].map(String)),
            ["Manadiver", "hexa", "Vikala", "5", "attack", "3", "1"]);
        await page.click("#export-wikitext-button");
        const exported = await page.evaluate(() => document.querySelector("#import-export-text").value);
        assert.equal(exported, await page.evaluate(() => exportWikiText()));
        assert.match(exported, /\|class=Manadiver\|mino=hexa/);
        await page.click("#import-export-text");
        await page.press("Escape");
        assert.equal(await page.evaluate(() => document.querySelector("#import-export-text").value), "");
    }));

    it("changes settings in the settings popup and remembers them", () => withPage(async page => {
        await choose(page, "#mc", "Fighter");
        assert.match(await page.evaluate(() => mc.style.backgroundImage), /_1\.webp/);
        await page.click("#help-button");
        assert.ok(await page.evaluate(() => !!document.querySelector("#help-popup")));
        await page.evaluate(() => {
            const select = document.querySelector("#mc-gender-select");
            select.value = "gran";
            select.dispatchEvent(new Event("change"));
            const side = document.querySelector("#right-side-select");
            side.value = "wiki";
            side.dispatchEvent(new Event("change"));
        });
        assert.match(await page.evaluate(() => mc.style.backgroundImage), /_0\.webp/, "switching to Gran changes the class art");
        assert.equal(await page.evaluate(() => document.querySelector("#wiki-controls").classList.contains("hide")), false);
        assert.equal(await page.evaluate(() => !!document.querySelector('#right-side-select option[value="stats"]') === gridStatsAvailable), true,
            "Grid Stats is offered only while it is available");
        await page.press("Escape");
        assert.equal(await page.evaluate(() => !!document.querySelector("#help-popup")), false, "Escape closes the popup");

        await page.openApp();
        assert.deepEqual(await page.evaluate(() => [djeeta, rightSideContent]), [false, "wiki"]);
    }));

    it("edits plus marks while grid stats are shown, except for the MC, support and sub summons", () => withPage(async page => {
        await page.evaluate(() => {
            gridStatsAvailable = true;
            const summon = Object.values(summons).find(s => s.name === "Agni").pageName;
            const weapon = Object.values(weapons).find(w => w.rarity === "SSR").pageName;
            setGridData("mc", "Berserker");
            setGridData("char1", "Vikala");
            setGridData("mh", weapon);
            ["s-main", "s-support", "s1", "s-sub1"].forEach(slot => setGridData(slot, summon));
        });
        const visible = selector => page.evaluate(selector => {
            const element = document.querySelector(selector);
            return !!element && getComputedStyle(element).display !== "none";
        }, selector);
        assert.equal(await visible("#char1 .plus-mark"), false, "hidden until grid stats are shown");
        await page.evaluate(() => setRightSideContent("stats"));
        assert.equal(await visible("#char1 .plus-mark"), true);
        assert.equal(await visible("#mh .plus-mark"), true);
        assert.equal(await visible("#s1 .plus-mark"), true);
        assert.deepEqual(await page.evaluate(() => ["#mc", "#s-support", "#s-sub1"].map(s => !!document.querySelector(`${s} .plus-mark`))),
            [false, false, false]);
        assert.equal(await page.evaluate(() => document.querySelectorAll("#s-main .plus-mark").length), 2, "both main summon buttons");

        await page.click("#char1 .plus-mark");
        assert.equal(await dropdownOpen(page), false, "clicking the input does not open the search");
        await page.type("450");
        assert.equal(await data(page, "char1Plus"), 300, "characters stop at +300");
        await page.press("Enter");
        assert.equal(await page.evaluate(() => document.querySelector("#char1 .plus-mark").value), "+300");

        await page.click("#max-gear-plus-marks-button");
        assert.deepEqual(await page.evaluate(() => ["mh", "s-main", "s1", "char1"].map(slot => teamData[`${slot}Plus`] ?? null)),
            [99, 99, 99, 300], "characters keep their marks");
        await page.evaluate(() => {
            const input = document.querySelector("#char1 .plus-mark");
            input.value = "";
            input.dispatchEvent(new Event("input"));
        });
        await page.click("#max-gear-plus-marks-button");
        assert.equal(await page.evaluate(() => teamData.char1Plus ?? null), null, "Max Gear + skips characters");
        await page.click("#max-plus-marks-button");
        assert.equal(await data(page, "char1Plus"), 300);
        assert.deepEqual(await page.evaluate(() => ["mh", "s-main", "s1", "s-support", "s-sub1"].map(slot => teamData[`${slot}Plus`] ?? null)),
            [99, 99, 99, null, null]);
        assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#s-main .plus-mark")].map(input => input.value)), ["+99", "+99"]);
        const base = await page.evaluate(() => gridCharacterBaseStats("char1"));
        const plain = await page.evaluate(() => {
            const saved = { ...teamData };
            Object.keys(teamData).filter(key => key.endsWith("Plus")).forEach(key => delete teamData[key]);
            const result = gridCharacterBaseStats("char1");
            teamData = saved;
            return result;
        });
        assert.equal(base.atk - plain.atk, 900);
        assert.equal(base.summonAtk - plain.summonAtk, 2 * 495, "s-main and s1, not the support or sub summon");

        // A right click clears the marks, keeps the item, and clears the main summon's mirror too.
        await page.click("#s-main .plus-mark", { button: "right" });
        assert.equal(await data(page, "s-mainPlus"), undefined);
        assert.ok(await data(page, "s-main"), "the summon stays");
        assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#s-main .plus-mark")].map(input => input.value)), ["", ""]);
        await page.click("#char1 .plus-mark", { button: "right" });
        assert.equal(await data(page, "char1Plus"), undefined);
        assert.equal(await page.evaluate(() => document.querySelector("#char1 .plus-mark").value), "");
        assert.equal(await page.evaluate(() => gridCharacterBaseStats("char1").atk), plain.atk);

        // The scroll wheel changes the marks by 1, by 10 with Shift, or to the max or 0 with Ctrl, and stays in range.
        const wheel = (selector, deltaY, keys = {}) => page.evaluate(({ selector, deltaY, keys }) => {
            const event = new WheelEvent("wheel", { deltaY, cancelable: true, bubbles: true, ...keys });
            document.querySelector(selector).dispatchEvent(event);
            return event.defaultPrevented;
        }, { selector, deltaY, keys });
        assert.equal(await wheel("#char1 .plus-mark", -100), true, "the page does not scroll");
        assert.equal(await data(page, "char1Plus"), 1);
        await wheel("#char1 .plus-mark", -100, { shiftKey: true });
        assert.equal(await data(page, "char1Plus"), 11);
        await wheel("#char1 .plus-mark", 100);
        assert.equal(await page.evaluate(() => document.querySelector("#char1 .plus-mark").value), "+10");
        await wheel("#char1 .plus-mark", -100, { ctrlKey: true });
        assert.equal(await data(page, "char1Plus"), 300);
        await wheel("#char1 .plus-mark", -100);
        assert.equal(await data(page, "char1Plus"), 300);
        await wheel("#char1 .plus-mark", 100, { ctrlKey: true });
        assert.equal(await data(page, "char1Plus"), undefined);
        await wheel("#s-main .plus-mark", -100);
        assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#s-main .plus-mark")].map(input => input.value)), ["+1", "+1"]);

        await page.evaluate(() => setRightSideContent("wiki"));
        assert.equal(await visible("#char1 .plus-mark"), false);
    }));

    it("calculates base ATK and HP with plus marks, player rank and class mastery", () => withPage({
        query: "?c=AW9$4&w=1i9z,1hOy,1hOy,1g7x$1,1hOy,1hOy,1gdF£75,1i9z,1i9z,1i9z&s=AWO,AR0,AST,ATb,AVt,AW6,APU,APU&mc=kqr"
    }, async page => {
        // A Bard MC at rank 425 (the default) with every class mastered and no EMPs, Therese without awakening levels
        // ($4 in the URL), and +99 on every weapon and summon.
        const stats = await page.evaluate(() => {
            gridStatsAvailable = true;
            setRightSideContent("stats");
            applyMaxPlusMarks();
            delete teamData.char1Plus;
            return ["mc", "char1"].map(slot => {
                const base = gridCharacterBaseStats(slot);
                return [base.baseAtk, base.baseHp];
            });
        });
        assert.deepEqual(stats, [[74629, 14417], [60194, 11067]]);
    }));

    it("calculates base ATK and HP with awakenings, bonus ATK and HP, and Perpetuity wonders", () => withPage({
        // The Zodiac wonder (verifier settings) applies to Vajra and Payila.
        localStorage: { "zodiac-wonder": true },
        query: "?c=AZ7$3,AZv$3,Aa0$3,ARm,AXT&w=1hA3.5$1,1hOz.4,1hOz.4,1hOz.4,1g6M.t1,1iRY.4,1iRY.4,1hut.5,1hfO.5$1,1iAz.4&s=AWO,AT4,AW6,AW4,AUU,AWc.0,AWI.0,APv&mc=Xwr,Xwr_wa_ex2,Xtd_wa_umex3,Xwr_wa_ex1&qs=3&opus=skill,echo&dest=auto&mino=17"
    }, async page => {
        // A Wizard Origin MC at rank 425 with every class mastered and 25% Staff and Harp Specialty EMPs, and Vajra, Yoruichi
        // and Payila with Multiattack awakenings. No plus marks; bonus ATK and HP from other sources.
        const result = await page.evaluate(() => {
            gridStatsAvailable = true;
            // Every specialty EMP of the Wizard Origin MC's preset at level 3: 25% for each of its weapon types.
            const preset = addEmpPreset();
            updateEmpPreset(preset.id, p => [22, 30, 64, 23, 31, 65, 83, 97].forEach(id => p.levels[id] = 3));
            setEmpPresetClasses(preset.id, ["Wizard Origin"], true);
            Object.assign(gridStatsBonusAtk, { mc: 13000, char1: 5400, char2: 4800, char3: 4100 });
            Object.assign(gridStatsBonusHp, { mc: 8000, char1: 4950, char2: 4750, char3: 4050 });
            setRightSideContent("stats");
            renderGridStats();
            const slots = ["mc", "char1", "char2", "char3"];
            const hp = slot => calcCharStats(slot).filter(s => s.statName === MODS.hp);
            return {
                base: slots.map(slot => [gridCharacterBaseStats(slot).baseHp, gridCharacterBaseStats(slot).baseAtk]),
                gridHp: slots.map(slot => hp(slot).filter(s => s.frame === "grid").reduce((sum, s) => sum + s.value, 0)),
                wonderHp: slots.map(slot => hp(slot).filter(s => s.frame === "wonder").reduce((sum, s) => sum + s.value, 0))
            };
        });
        assert.deepEqual(result.base, [[22318, 90250], [14559, 68580], [14344, 66655], [13925, 66724]]);
        result.gridHp.forEach(value => assert.ok(Math.abs(value - 84) < 1, `grid HP ${value}`));
        assert.deepEqual(result.wonderHp, [0, 10, 0, 10]);
    }));

    it("rounds max HP up", () => withPage({
        query: "?c=AU2$1,AR8.5&w=1iAB.t5,1g7r.4,1g7r.4,1gd9.5,1g7r.4,1g7r.4,1gsh.4$1,1h9j.4$1,1h9j.4$1,1h9j.4$1&s=AWO,AR0,AW5,ATb,AVt,AW6,APb,APb&mc=kqr,ksT_mc_ex1&opus=skill,Honing&dest=auto"
    }, async page => {
        // Mireille and Risette with 750 bonus HP and +99 on every weapon and summon: 12,432 base HP × 2.212 = 27,499.58.
        const max = await page.evaluate(() => {
            gridStatsAvailable = true;
            setRightSideContent("stats");
            applyMaxPlusMarks();
            ["char1", "char2"].forEach(slot => delete teamData[`${slot}Plus`]);
            gridStatsBonusHp.char1 = 750;
            renderGridStats();
            return maxHp(gridCharacterBaseStats("char1").baseHp, calcCharStats("char1"));
        });
        assert.equal(max, 27500);
    }));

    it("rounds max HP up for every character", () => withPage({
        query: "?c=AWU,AR8.5&w=1gcK,1hOz,1hOz,1hOz,1hOz,1hOz,1hA3$1,1gcK,1gcK,1hPK£73&s=AWO,AR0,AW5,ATb,AVt,AW6,APv,APv&mc=VF7,1G5x_sw_s3"
    }, async page => {
        // Monika (Summer) with 600 bonus HP and +99 on every weapon and summon: 13,905 base HP × 1.24 = 17,242.2.
        const [base, max] = await page.evaluate(() => {
            gridStatsAvailable = true;
            setRightSideContent("stats");
            applyMaxPlusMarks();
            ["char1", "char2"].forEach(slot => delete teamData[`${slot}Plus`]);
            gridStatsBonusHp.char1 = 600;
            renderGridStats();
            const baseHp = gridCharacterBaseStats("char1").baseHp;
            return [baseHp, maxHp(baseHp, calcCharStats("char1"))];
        });
        assert.deepEqual([base, max], [13905, 17243]);
    }));

    it("opens an item's wiki page with a middle click", () => withPage(async page => {
        await choose(page, "#char1", "Vikala");
        await page.click("#char1", { button: "middle" });
        assert.deepEqual(await page.evaluate(() => window.__test.opened), ["https://gbf.wiki/Vikala"]);
    }));

    it("limits searches with the filters", () => withPage(async page => {
        await page.click("#show-filters-button");
        await page.waitFor(() => document.getAnimations().length === 0);
        await page.click("#characters-filters .filter-button[data-filter='water']", { modifiers: 2 });
        await page.click("#char1");
        // The options shown, by ID: several characters share a name.
        const elements = await page.evaluate(() => [...new Set(filteredOptions.map(option => characters[option.metatags[0]].element.toLowerCase()))]);
        assert.equal(await page.evaluate(() => document.querySelectorAll("#optionsList li").length), await page.evaluate(() => filteredOptions.length));
        // Characters without an element have no filter button and are always offered.
        assert.deepEqual(elements.filter(element => element !== "any"), ["water"], "Ctrl+click keeps only the clicked element");
    }));

    it("generates an image of the grid with every image loaded", () => withPage(async page => {
        await choose(page, "#char1", "Vikala");
        await choose(page, "#mh", "Exo Maitrah Karuna");
        await choose(page, "#s1", "Bahamut");
        await page.click("#copy-image-button");
        await page.waitFor(() => document.querySelector("#image-popup img")?.complete, { timeout: 60000 });
        const popup = await page.evaluate(() => {
            const popup = document.querySelector("#image-popup");
            const img = popup.querySelector("img");
            return { width: img.naturalWidth, height: img.naturalHeight, text: popup.textContent };
        });
        assert.ok(popup.width > 500 && popup.height > 300, `image is ${popup.width}x${popup.height}`);
        assert.doesNotMatch(popup.text, /missing/i, "no image was left out");
        assert.equal(await page.evaluate(() => document.querySelector(".quick-summon-toggle").style.opacity), "0", "controls are hidden for the image");
        await page.click("#close-popup-button");
        assert.equal(await page.evaluate(() => !!document.querySelector("#image-popup")), false);
        assert.equal(await page.evaluate(() => document.querySelector(".quick-summon-toggle").style.opacity), "");
    }));
});
