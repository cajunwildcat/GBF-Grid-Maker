// Transcendence is set as the URL importer sets it ({ uncap: "t3", trans: "t3" }); browser-ui.slow.js
// covers setting it by clicking.
//
// Builds grids covering every uncap, transcendence, awakening, BF and selectable-skill option of
// representative characters, weapons and summons from the full item data (not only those used on the
// wiki), then checks in a real browser that each grid survives URL (grid code), version 1 URL and wiki text
// export and import unchanged: the same teamData and the same look in every slot. The URL and wiki text
// from a re-import must also match the first export. grid-code.test.js covers every item ID.
const test = require("node:test");
const assert = require("node:assert/strict");
const { browserSkipReason } = require("./helpers/browser.js");
const { launchBrowser, openGridMaker } = require("./helpers/grid-page.js");
const { differences } = require("./helpers/diff.js");
const { knownGaps, linesBySlot, gapRecorder } = require("./helpers/known-gaps.js");

// Known gaps that make a round trip change a slot. Each takes the slot, its differences and the format.
const roundTripGaps = {
};

// Runs in the page: returns [{ name, entries, expect }] where entries are [slot, item name, options] for
// __grid.build, and expect maps slots to the art suffix each should show.
function configurationGrids() {
    const all = (data, predicate) => Object.entries(data).filter(([id, item]) => predicate(item, id));
    const ssrFirst = list => [...list].sort(([, a], [, b]) => Number(b.rarity === "SSR") - Number(a.rarity === "SSR"));
    // The first matching item, preferring SSRs.
    const first = (data, predicate) => ssrFirst(all(data, predicate))[0] ?? (() => { throw new Error(`No item matches ${predicate}`); })();
    const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
    const transcendence = ["t1", "t2", "t3", "t4", "t5"];
    const grids = [];

    // Characters: every uncap and transcendence their max uncap allows, with every awakening.
    const characterAwakenings = ["balanced", "attack", "defense", "multiattack"];
    const characterCases = [];
    for (const maxUncap of [0, 3, 4, 5, 6]) {
        const [id, character] = first(characters, (c, id) => c.maxUncap === maxUncap && (maxUncap === 0 || id.endsWith("000")));
        const uncaps = maxUncap === 6 ? [4, 5, ...transcendence] : maxUncap === 5 ? [4, 5] : [null];
        for (const uncap of uncaps) {
            for (const awk of characterAwakenings) {
                const art = id.slice(-1) !== "0" ? "01" : uncap == 5 ? "03" : String(uncap).startsWith("t") ? "04" : "01";
                // Transcendence is stored as the UI stores it: uncap 6 plus the stage.
                const options = String(uncap).startsWith("t") ? { uncap, trans: uncap, awk } : { uncap, awk };
                characterCases.push({ name: character.pageName, options, art });
            }
        }
    }
    chunks(characterCases, 8).forEach((cases, i) => grids.push({
        name: `characters ${i + 1}: ${[...new Set(cases.map(c => c.name))].join(", ")}`,
        entries: [["unlimited", true], ["mc", "Fighter"], ...cases.map((c, slot) => [`char${slot + 1}`, c.name, c.options])],
        expect: Object.fromEntries(cases.map((c, slot) => [`char${slot + 1}`, c.art]))
    }));

    // Weapons: every uncap of each max uncap, min uncap weapons, and transcendence.
    const weaponCases = [];
    const plainWeapon = (w, id) => !w.awakening && !w.series && w.element !== "any" && !id.includes("_note");
    for (const maxUncap of [3, 4, 5, 6]) {
        const [, weapon] = first(weapons, (w, id) => w.maxUncap === maxUncap && (maxUncap === 6 || !w.minUncap) &&
            (maxUncap >= 5 ? !w.awakening && w.element !== "any" && !id.includes("_note") : plainWeapon(w, id)));
        const uncaps = [0, 3, 4, 5].filter(u => u <= maxUncap && u >= (weapon.minUncap ?? 0));
        uncaps.forEach(uncap => weaponCases.push({ name: weapon.pageName, options: { uncap } }));
        if (maxUncap === 6) transcendence.forEach(trans => weaponCases.push({ name: weapon.pageName, options: { uncap: trans, trans } }));
    }
    for (const [, weapon] of all(weapons, w => w.minUncap && w.minUncap < w.maxUncap).slice(0, 1)) {
        [weapon.minUncap, weapon.maxUncap].forEach(uncap => weaponCases.push({ name: weapon.pageName, options: { uncap } }));
    }
    chunks(weaponCases, 13).forEach((cases, i) => grids.push({
        name: `weapon uncaps ${i + 1}: ${[...new Set(cases.map(c => c.name))].join(", ")}`,
        entries: cases.map((c, slot) => [slot === 0 ? "mh" : `wp${slot}`, c.name, c.options])
    }));

    // Awakenings: every awakening of one weapon of each awakening family. Imported World weapons start with
    // their awakening off, and one is switched on.
    const awakeningCases = [];
    const families = [...new Set(Object.values(weapons).map(w => w.awakening).filter(Boolean))];
    for (const family of families) {
        const [id, weapon] = first(weapons, w => w.awakening === family);
        if (worldHarps.includes(Number(id))) {
            awakeningCases.push({ name: weapon.pageName, options: {} });
            awakeningCases.push({ name: weapon.pageName, options: {}, toggle: true });
            continue;
        }
        const options = family === "grand" ? [weapon.awakeningType1, weapon.awakeningType2].map(a => a.replaceAll(".", ""))
            : family === "rowv" ? ["attack", "defense"] : family === "exo" ? ["attack", "special"]
            : family === "celestial" ? ["attack", "skill", "ca"] : ["attack", "defense", "special"];
        [...options, null].forEach(awk => awakeningCases.push({ name: weapon.pageName, options: { awk } }));
    }
    chunks(awakeningCases, 13).forEach((cases, i) => {
        const slots = cases.map((_, slot) => slot === 0 ? "mh" : `wp${slot}`);
        grids.push({
            name: `weapon awakenings ${i + 1}: ${[...new Set(cases.map(c => c.name))].join(", ")}`,
            entries: [
                ...cases.map((c, n) => [slots[n], c.name, c.options]),
                ...cases.flatMap((c, n) => c.toggle ? [["click", `#${slots[n]} > .w-awakening`]] : [])
            ]
        });
    });

    // Odious weapons: every BF, at several uncaps.
    const [, odious] = first(weapons, w => w.series === "odious");
    const bfOptions = Object.keys(bfCodes);
    grids.push({
        name: `odious BF: ${odious.pageName}`,
        entries: [...bfOptions, null].map((bf, n) => [n === 0 ? "mh" : `wp${n}`, odious.pageName,
            { bf, uncap: [0, 3, 4, 5][n % 4] }])
    });

    // Selectable weapon skills: every option of every selectable skill, in the mainhand and the sub grid.
    const selectable = [
        { series: "dark opus", keys: ["opusSkill2", "opusSkill3"], filter: w => /Renunciation/.test(w.pageName) },
        { series: "dark opus", keys: ["opusSkill2", "opusSkill3"], filter: w => /Repudiation/.test(w.pageName) },
        { series: "ultima", keys: ["ultimaSkill1", "ultimaSkill2", "ultimaSkill3"], filter: w => w.element !== "any" && w.skill3?.name },
        { series: "draconic", keys: ["draconicSkill2", "draconicSkill3"], filter: () => true },
        { series: "destroyer", keys: ["destroyerSkill3"], filter: () => true },
        // Only CCW weapons with a blank second skill have a selectable skill.
        { series: "ccw", keys: ["ccwSkill2"], filter: w => w.skill2?.icon?.includes("blank") }
    ];
    for (const { series, keys, filter } of selectable) {
        const [, weapon] = first(weapons, w => w.series === series && filter(w));
        const optionLists = keys.map(key => optionSets[key]);
        const rounds = Math.max(...optionLists.map(list => list.length));
        for (let round = 0; round < rounds; round++) {
            const slot = round % 2 ? "wp1" : "mh";
            const uncap = weapon.maxUncap === 6 ? ["t1", "t3", "t5", 5][round % 4] : undefined;
            grids.push({
                name: `${series} skills ${round + 1}: ${weapon.pageName}`,
                entries: [
                    [slot, weapon.pageName, uncap ? (String(uncap).startsWith("t") ? { uncap, trans: uncap } : { uncap }) : {}],
                    ...keys.map((key, k) => [key, optionLists[k][round % optionLists[k].length].metatags[0]])
                ],
                expect: series === "dark opus" && uncap ? { [slot]: uncap === "t5" ? "03" : String(uncap).startsWith("t") ? "02" : null } : {}
            });
        }
    }

    // Ultima weapons of every element (and the element-less entry) in each position, with an auxiliary
    // class: wiki text names sub-grid Ultima weapons without their element, except an aux class's wp1.
    const ultimas = all(weapons, w => w.series === "ultima" && w.type === "sabre" && w.skill3?.name).map(([, w]) => w.pageName);
    grids.push({
        name: "ultima weapons with an auxiliary class",
        entries: [["mc", "Gladiator"], ...ultimas.slice(0, 13).map((name, n) => [n === 0 ? "mh" : `wp${n}`, name, {}])]
    });

    // Summons: every uncap and transcendence of each max uncap, in every slot, with each quick summon.
    const summonSlots = ["s-main", "s-support", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2"];
    const quickSlots = ["main", "1", "2", "3", "4", "sub1", "sub2"];
    const summonCases = [];
    for (const maxUncap of [1, 3, 4, 5, 6]) {
        const [id, summon] = first(summons, s => s.maxUncap === maxUncap);
        const uncaps = [...Array(Math.min(maxUncap, 5) + 1).keys()];
        if (maxUncap === 6) uncaps.push(...transcendence);
        for (const uncap of uncaps) {
            const art = uncap === "t5" ? "04" : String(uncap).startsWith("t") ? "03"
                : uncap === 5 && !summon.pageName.includes("SSR") && !beastSummons.includes(Number(id)) ? "02" : null;
            summonCases.push({ name: summon.pageName, options: String(uncap).startsWith("t") ? { uncap, trans: uncap } : { uncap }, art });
        }
    }
    for (const [id, summon] of ssrFirst(all(summons, (s, id) => s.maxUncap === 5 && (s.pageName.includes("(SSR)") || beastSummons.includes(Number(id))))).slice(0, 2)) {
        summonCases.push({ name: summon.pageName, options: { uncap: 5 }, art: null });
    }
    chunks(summonCases, summonSlots.length).forEach((cases, i) => grids.push({
        name: `summons ${i + 1}: ${[...new Set(cases.map(c => c.name))].join(", ")}`,
        entries: [
            ...cases.map((c, n) => [summonSlots[n], c.name, c.options]),
            ["quick", quickSlots[i % quickSlots.length]]
        ],
        expect: Object.fromEntries(cases.map((c, n) => [summonSlots[n] === "s-main" ? "s-main@grid" : summonSlots[n], c.art]))
    }));

    // Class gear: every mino and shield, and Soldier bullets with a gun mainhand.
    for (const [className, gear, options] of [["Manadiver", "mino", minoOptions], ["Wizard Origin", "mino", minoOptions],
        ["Paladin", "shield", shieldOptions], ["Shieldsworn", "shield", shieldOptions]]) {
        options.forEach((option, n) => {
            if (className === "Wizard Origin" && n % 3) return;
            if (className === "Shieldsworn" && n % 3) return;
            grids.push({ name: `${className} ${gear}: ${option.label}`, entries: [["mc", className], [gear, option.metatags[0]]] });
        });
    }
    const guns = all(weapons, w => w.bullets?.filter(Boolean).length > 1).sort(([, a], [, b]) => b.bullets.filter(Boolean).length - a.bullets.filter(Boolean).length);
    const bulletTypes = new Set(Object.values(bullets).map(b => b.type));
    const [, gun] = guns.find(([, w]) => [...bulletTypes].every(type => w.bullets.includes(type))) ?? guns[0];
    // Wiki text keeps one bullet of each family (the highest level), so every family is covered by that bullet.
    const bulletFamilies = {};
    for (const id of Object.keys(bullets)) {
        const { type, name } = bullets[id];
        bulletFamilies[type] ??= new Set();
        bulletFamilies[type].add(bulletFromWiki(bulletFamily(name), type));
    }
    const queues = Object.fromEntries(Object.entries(bulletFamilies).map(([type, ids]) => [type, [...ids]]));
    const bulletGrids = [];
    while (gun.bullets.some(type => queues[type]?.length)) {
        bulletGrids.push(gun.bullets.map((type, n) => type && queues[type]?.length ? [`bullet${n + 1}`, queues[type].shift()] : null).filter(Boolean));
    }
    bulletGrids.forEach((bulletEntries, i) => grids.push({
        name: `Soldier bullets ${i + 1}: ${bulletEntries.map(([, id]) => bullets[id].name).join(", ")}`,
        entries: [["mc", "Soldier"], ["mh", gun.pageName, {}], ...bulletEntries]
    }));
    grids.push({ name: `Soldier bullets with gaps: ${gun.pageName}`, entries: [["mc", "Soldier"], ["mh", gun.pageName, {}], ...bulletGrids[0].filter((_, n) => n % 2)] });

    // MC skills of a class row, including long names that shrink.
    const skills = abilityOptions.filter(o => o.label.length > 18).slice(0, 2).concat(abilityOptions.slice(0, 1));
    grids.push({ name: "mc skills", entries: [["mc", "Fighter"], ...skills.map((o, n) => [`skill${n + 1}`, o.metatags[0]])] });
    return grids;
}

test("grids survive URL and wiki text round trips in every configuration", { skip: browserSkipReason, timeout: 600000 }, async t => {
    const browser = await launchBrowser();
    const page = await openGridMaker(browser);
    t.after(async () => {
        await page.close();
        await browser.close();
    });
    await page.evaluate(() => {
        const build = __grid.build;
        // Adds ["click", selector] entries for UI-only changes (e.g. switching an awakening off).
        __grid.build = function (entries, options) {
            const alerts = build.call(this, entries.filter(e => e[0] !== "click"), options);
            entries.filter(e => e[0] === "click").forEach(([, selector]) => document.querySelector(selector).click());
            return alerts;
        };
    });
    const grids = await page.evaluate(configurationGrids);
    assert.ok(grids.length > 30, `only ${grids.length} configuration grids were built`);

    const gaps = gapRecorder();
    for (const grid of grids) {
        await t.test(grid.name, async () => {
            const result = await page.evaluate(grid => {
                const buildAlerts = __grid.build(grid.entries);
                const original = __grid.snapshot();
                const url = __grid.exportURL();
                const wiki = __grid.exportWiki();
                const urlAlerts = __grid.importURL(url);
                const fromURL = __grid.snapshot();
                const urlAgain = __grid.exportURL();
                const wikiFailed = wiki.startsWith("export failed");
                const wikiAlerts = wikiFailed ? [] : __grid.importWiki(wiki);
                const fromWiki = wikiFailed ? null : __grid.snapshot();
                const wikiAgain = wikiFailed ? null : __grid.exportWiki();
                const urlFromWiki = wikiFailed ? null : __grid.exportURL();
                __grid.build(grid.entries);
                const urlV1 = __grid.exportURLV1();
                const urlV1Alerts = __grid.importURL(urlV1);
                const fromURLV1 = __grid.snapshot();
                const urlV1Again = __grid.exportURLV1();
                return { buildAlerts, original, url, wiki, urlAlerts, fromURL, urlAgain, wikiFailed, wikiAlerts, fromWiki, wikiAgain, urlFromWiki,
                    urlV1, urlV1Alerts, fromURLV1, urlV1Again };
            }, grid);

            assert.deepEqual(result.buildAlerts, [], "building the grid");
            const filled = grid.entries.filter(([slot]) => !["click", "quick", "unlimited"].includes(slot));
            for (const [slot] of filled) assert.ok(result.original.data[slot], `${slot} was not filled`);
            for (const [slot, art] of Object.entries(grid.expect ?? {})) {
                const image = result.original.look.slots[slot]?.image ?? "";
                assert.equal(image.match(/_(0\d)\.webp$/)?.[1] ?? null, art, `${slot} art (${image})`);
            }

            assert.ok(!result.wikiFailed, result.wiki);
            assert.match(result.url, /\?g=[A-Za-z0-9_-]*$/, "URL is a grid code");
            const formats = [["URL", result.fromURL, result.url], ["version 1 URL", result.fromURLV1, result.urlV1]];
            if (!result.wikiFailed) formats.push(["wiki text", result.fromWiki, result.wiki]);
            const gapFormats = new Set();
            for (const [format, after, exported] of formats) {
                const unexplained = [];
                for (const [slot, lines] of Object.entries(linesBySlot(differences(result.original, after)))) {
                    const gap = Object.keys(roundTripGaps).find(gap => roundTripGaps[gap](slot, lines, format));
                    if (gap) {
                        gaps.add(gap, `${grid.name} (${format}) ${slot}: ${lines.join("; ")}`);
                        gapFormats.add(format);
                    } else unexplained.push(...lines);
                }
                assert.deepEqual(unexplained, [], `${format} round trip of\n${exported}`);
            }
            // A known gap changes the re-imported grid, so its exports are only compared without one.
            assert.deepEqual(result.urlAlerts, [], "URL import alerts");
            if (!gapFormats.has("URL")) assert.equal(result.urlAgain, result.url, "URL export is stable");
            assert.deepEqual(result.urlV1Alerts, [], "version 1 URL import alerts");
            if (!gapFormats.has("version 1 URL")) assert.equal(result.urlV1Again, result.urlV1, "version 1 URL export is stable");
            if (result.wikiFailed) return;
            assert.deepEqual(result.wikiAlerts, [], "wiki text import alerts");
            if (gapFormats.size) return;
            assert.equal(result.wikiAgain, result.wiki, "wiki text export is stable");
            assert.equal(result.urlFromWiki, result.url, "wiki text and URL describe the same grid");
        });
    }
    await gaps.finish(t);
});

test("imports put Ultima and CCW weapons outside the mainhand and an auxiliary wp1 in their element-less version", { skip: browserSkipReason, timeout: 120000 }, async t => {
    const browser = await launchBrowser();
    const page = await openGridMaker(browser);
    t.after(async () => {
        await page.close();
        await browser.close();
    });
    const weaponsAfter = (page, fn, ...args) => page.evaluate((fn, args) => {
        eval(`(${fn})`)(...args);
        return ["mh", "wp1", "wp2", "wp3", "wp4", "wp5", "wp6"].map(slot => teamData[slot] ?? null);
    }, fn.toString(), args);
    const wiki = mc => `{{TeamSpread\n|class=${mc}\n|mh=Ultima Staff (Light)\n|wp1=Ultima Staff (Light)\n|wp2=Skofnung Incendo\n|wp3=Royal Deliverance (Water)\n|wp4=Murakumo Nyx\n|wp5=Excalibur (Light)\n|wp6=Ultima Staff\n}}`;
    // CCW and Superlative weapons keep their element in every slot.
    const elementless = ["Ultima Staff (Light)", "Ultima Staff", "Skofnung Incendo", "Royal Deliverance (Water)", "Murakumo Nyx", "Excalibur (Light)", "Ultima Staff"];

    assert.deepEqual(await weaponsAfter(page, text => __grid.importWiki(text), wiki("Fighter")), elementless, "wiki text");
    assert.deepEqual(await weaponsAfter(page, text => __grid.importWiki(text), wiki("Gladiator")),
        ["Ultima Staff (Light)", "Ultima Staff (Light)", ...elementless.slice(2)], "wiki text with an auxiliary class keeps wp1's element");
    const exported = await page.evaluate(() => __grid.exportWiki());
    assert.match(exported, /\|wp1=Ultima Staff \(Light\)\n\|wp2=Skofnung Incendo\n\|wp3=Royal Deliverance \(Water\)\n\|wp4=Murakumo Nyx\n\|wp5=Excalibur \(Light\)\n\|wp6=Ultima Staff\n/);

    // A version 1 link made in game (e.g. by the URL bookmarklet) has each weapon's element version ID.
    const url = (mcId, names) => page.evaluate((mcId, names) => {
        const weaponCodes = names.map(name => decimalToBase62((Number(weaponIDs[name]) - 1000000000) / 100));
        return `${location.origin}/?w=${weaponCodes.join(",")}&mc=${decimalToBase62(Number(mcId))}`;
    }, mcId, names);
    const elemental = ["Ultima Staff (Light)", "Ultima Staff (Light)", "Skofnung Incendo", "Royal Deliverance (Water)", "Murakumo Nyx", "Excalibur (Light)", "Ultima Staff (Fire)"];
    const classId = name => page.evaluate(name => Object.keys(classes).find(id => classes[id].name === name), name);
    assert.deepEqual(await weaponsAfter(page, link => __grid.importURL(link), await url(await classId("Fighter"), elemental)), elementless, "URL");
    assert.deepEqual(await weaponsAfter(page, link => __grid.importURL(link), await url(await classId("Gladiator"), elemental)),
        ["Ultima Staff (Light)", "Ultima Staff (Light)", ...elementless.slice(2)], "URL with an auxiliary class keeps wp1's element");

    // Grid codes can hold element-less IDs, but a link with element versions loads the same way.
    const gridCodeUrl = (mcId, names) => page.evaluate((mcId, names) =>
        `${location.origin}/?g=${encodeGridCode({ mc: mcId, weapons: names.map(name => ({ id: weaponIDs[name], level: null })) }, gridCodeOptions())}`, mcId, names);
    assert.deepEqual(await weaponsAfter(page, link => __grid.importURL(link), await gridCodeUrl(await classId("Fighter"), elemental)), elementless, "grid code");
    assert.deepEqual(await weaponsAfter(page, link => __grid.importURL(link), await gridCodeUrl(await classId("Gladiator"), elemental)),
        ["Ultima Staff (Light)", "Ultima Staff (Light)", ...elementless.slice(2)], "grid code with an auxiliary class keeps wp1's element");
});

test("imports read summon uncaps and transcendence, and trim wiki text values", { skip: browserSkipReason, timeout: 120000 }, async t => {
    const browser = await launchBrowser();
    const page = await openGridMaker(browser);
    t.after(async () => {
        await page.close();
        await browser.close();
    });
    // Bahamut can be transcended; each slot gives its uncap and transcendence level.
    const summonsAfter = (fn, ...args) => page.evaluate((fn, args) => {
        eval(`(${fn})`)(...args);
        return ["s-main", "s1", "s2", "s3", "s4", "s-sub1"].map(slot => teamData[slot] ? `${teamData[slot]} ${teamData[`${slot}Uncap`]}${teamData[`${slot}Trans`] ? ` ${teamData[`${slot}Trans`]}` : ""}` : null);
    }, fn.toString(), args);
    const expected = ["Bahamut 3", "Bahamut 4", "Bahamut 5", "Bahamut 6 t2", "Bahamut 6 t5", "Bahamut 6 t1"];

    const wiki = "{{TeamSpread\n|main= Bahamut \n|umain=3\n|s1=Bahamut\n|us1= 4\n|s2=Bahamut\n|us2=5\n|s3=Bahamut\n|us3=t2\n|s4=Bahamut\n|sub1=Bahamut\n|usub1=t1 \n}}";
    assert.deepEqual(await summonsAfter(text => __grid.importWiki(text), wiki), expected, "wiki text");


    const url = await page.evaluate(() => {
        const code = decimalToBase62((Number(summonIDs["Bahamut"]) - 2000000000) / 1000);
        return `${location.origin}/?s=${[`${code}.3`, `${code}.4`, `${code}.5`, `${code}.t2`, code, `${code}.t1`].join(",")}`;
    });
    assert.deepEqual(await summonsAfter(link => __grid.importURL(link), url), expected, "version 1 URL");

    // Grid code summon slots: s-main, s-support, s1–s4, s-sub1, s-sub2. A level left out is the summon's highest.
    const gridCode = await page.evaluate(() => {
        const summon = level => ({ id: summonIDs["Bahamut"], level });
        return `${location.origin}/?g=${encodeGridCode({ summons: [summon("3"), null, summon("4"), summon("5"), summon("t2"), summon(null), summon("t1")] }, gridCodeOptions())}`;
    });
    assert.deepEqual(await summonsAfter(link => __grid.importURL(link), gridCode), expected, "grid code");
});

test("no awakening survives both URL versions and is left out of wiki text", { skip: browserSkipReason, timeout: 120000 }, async t => {
    const browser = await launchBrowser();
    const page = await openGridMaker(browser);
    t.after(async () => {
        await page.close();
        await browser.close();
    });
    const result = await page.evaluate(() => {
        const name = Object.values(characters).find(c => c.maxUncap === 5).pageName;
        __grid.build([["char1", name, { awk: "none" }]]);
        const url = __grid.exportURL();
        const urlV1 = __grid.exportURLV1();
        const wiki = __grid.exportWiki();
        __grid.importURL(url);
        const fromURL = teamData.char1Awk;
        __grid.importURL(urlV1);
        const fromURLV1 = teamData.char1Awk;
        __grid.importWiki(wiki);
        return { url, urlV1, wiki, fromURL, fromURLV1, fromWiki: teamData.char1Awk ?? "balanced" };
    });
    assert.equal(result.fromURL, "none", "URL round trip");
    assert.match(result.urlV1, /c=[^&,]*\$4/, "version 1 URL code");
    assert.equal(result.fromURLV1, "none", "version 1 URL round trip");
    assert.doesNotMatch(result.wiki, /awkchar/, "wiki text");
    assert.equal(result.fromWiki, "balanced", "wiki text loads it as Balanced");
});

test("wiki text names a bullet's family and loads its highest level", { skip: browserSkipReason, timeout: 120000 }, async t => {
    const browser = await launchBrowser();
    const page = await openGridMaker(browser);
    t.after(async () => {
        await page.close();
        await browser.close();
    });
    const result = await page.evaluate(() => {
        const gun = Object.values(weapons).find(w => ["parabellum", "rifle", "cartridge", "aetherial"].every(type => w.bullets?.includes(type)));
        const slot = type => `bullet${gun.bullets.indexOf(type) + 1}`;
        const id = name => Object.keys(bullets).find(id => bullets[id].name === name);
        // Lower levels, an element Point and a bullet sharing its alias ("faa0") with a bullet of another type.
        __grid.build([["mc", "Soldier"], ["mh", gun.pageName, {}],
            [slot("parabellum"), id("Iron Bullet II")], [slot("rifle"), id("Exploder II")],
            [slot("cartridge"), id("Expert Model: Apocalypse")], [slot("aetherial"), id("Neptune Point II")]]);
        const wiki = __grid.exportWiki();
        __grid.importWiki(wiki);
        const after = Object.fromEntries(["parabellum", "rifle", "cartridge", "aetherial"].map(type => [type, teamData[slot(type)]]));
        return { wiki: wiki.match(/\|bullets=[^\n|]*/)?.[0], after, slots: ["parabellum", "rifle", "cartridge", "aetherial"].map(slot) };
    });
    const expectedCodes = { parabellum: "iron", rifle: "Exploder", cartridge: "faa0cartridge", aetherial: "primal" };
    const codes = result.wiki.replace("|bullets=", "").split(",");
    for (const [type, code] of Object.entries(expectedCodes)) {
        assert.equal(codes[Number(result.slots[Object.keys(expectedCodes).indexOf(type)].replace("bullet", "")) - 1], code, `${type} wiki code`);
    }
    assert.deepEqual(result.after, { parabellum: "Iron Bullet V", rifle: "Exploder III", cartridge: "Expert Model: Apocalypse", aetherial: "Agni Point IV" });
});
