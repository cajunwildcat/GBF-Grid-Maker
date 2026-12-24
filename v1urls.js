// Version 1 share URLs: ?c=…&w=…&s=…&mc=… (plus shield, mino, selectable skill, bullet and qs parameters).
// Links now use grid codes (?g=, gridCode.js), but links shared before them, and links made by other tools
// (e.g. The GrandCypher's bookmarklet), still load through importURLV1. importURL tells the formats apart by
// their parameters (isURLV1).
//
// IDs are base62 numbers: characters (ID - 3000000000) / 1000 with a "%<style>" suffix for the last digit,
// weapons (ID - 1000000000) / 100, summons (ID - 2000000000) / 1000, the class ID, and abilities with their
// class ID in base62. Modifiers: ".<uncap or t1–t5>", "$<awakening code>", "£<BF code>".

// Parameters only a version 1 URL has.
const urlV1Params = ["c", "w", "s", "mc", "shield", "mino", "qs", "bullet", ...selectableSkillGroups.map(group => group.url)];
const isURLV1 = params => urlV1Params.some(key => params.has(key));

// URL codes for awakenings and BF; unknown values are passed through unchanged.
const characterAwakeningCodes = { balanced: 0, attack: 1, defense: 2, multiattack: 3, none: 4 };
const weaponAwakeningCodes = { attack: 1, defense: 2, special: 3, ca: 4, skill: 5, healing: 6, multiattack: 7 };
const bfCodes = { atk: "73", skill: "74", ca: "75", ma: "77", dsr: "78", hp: "79", def: "80", dot: "81" };

function decodeURLCode(codes, value) {
    return Object.keys(codes).find(key => String(codes[key]) === value) ?? value;
}

// The grid as a version 1 URL. Element-less (_note) weapons are written as their first element version.
function exportURLV1() {
    let char = [], weap = [], summ = [], mc = [], wskill = [];
    //characters
    for (let i = 1; i <= 8; i++) {
        const key = `char${i}`;
        if (teamData[key]) {
            let id = characterIDs[teamData[key]], style = id.toString().slice(-1);
            if (style > 1) {
                id -= style;
            }
            id = (id - 3000000000) / 1000;
            char.push(decimalToBase62(id));
            if (teamData[`${key}Trans`]) char.push(`.${teamData[`${key}Trans`]}`);
            else if (teamData[`${key}Uncap`] > 4) char.push(`.${teamData[`${key}Uncap`]}`);
            if (teamData[`${key}Awk`]) {
                const awk = characterAwakeningCodes[teamData[`${key}Awk`]];
                if (awk > 0) char.push(`$${awk}`);
            }
            if (style != 0) char.push(`%${style}`);
        }
        if (i < 8) char.push(",")
    }
    while (char.length && char.at(-1) === ",") char.pop();
    //weapons
    for (let i = 0; i <= 12; i++) {
        let key = i == 0 ? `mh` : `wp${i}`;
        if (teamData[key]) {
            let id = (weaponIDs[teamData[key]].replace("_note", "") - 1000000000) / 100;
            weap.push(decimalToBase62(id));
            if (teamData[`${key}Trans`] && teamData[`${key}Trans`] != "t5") weap.push(`.${teamData[`${key}Trans`]}`);
            else if (teamData[`${key}Uncap`] !== weapons[weaponIDs[teamData[key]]].maxUncap) weap.push(`.${teamData[`${key}Uncap`]}`);
            const awk = teamData[`${key}Awk`];
            if (awk) weap.push(`$${weaponAwakeningCodes[awk] ?? awk}`);
            const bf = teamData[`${key}BF`];
            if (bf) weap.push(`£${bfCodes[bf] ?? bf}`);
        }
        if (i < 12) weap.push(",")
    }
    while (weap.length && weap.at(-1) === ",") weap.pop();
    //summons
    for (let i = 0; i <= 7; i++) {
        let key;
        if (i == 0) key = `s-main`;
        else if (i < 5) key = `s${i}`;
        else if (i < 7) key = `s-sub${i - 4}`;
        else if (i == 7) key = `s-support`;
        if (teamData[key]) {
            let id = (summonIDs[teamData[key]] - 2000000000) / 1000;
            summ.push(decimalToBase62(id));
            if (teamData[`${key}Trans`] && teamData[`${key}Trans`] != "t5") summ.push(`.${teamData[`${key}Trans`]}`);
            else if (!teamData[`${key}Trans`] && teamData[`${key}Uncap`] !== summons[summonIDs[teamData[key]]].maxUncap) summ.push(`.${teamData[`${key}Uncap`]}`);
        }
        if (i < 7) summ.push(",");
    }
    while (summ.length && summ.at(-1) === ",") summ.pop();
    //mc info
    if (teamData.mc) mc.push(decimalToBase62(Object.keys(classes).find(c => classes[c].name == teamData.mc || classes[c].jpname == teamData.mc)));
    for (let i = 1; i <= 3; i++) {
        let key = `skill${i}`;
        if (!teamData[key]) continue;
        mc.push(",");
        let id = Object.keys(abilities).find(k => abilities[k].name == teamData[key] || abilities[k].jpname == teamData[key]).split("_");
        id[0] = decimalToBase62(id[0]);
        mc.push(id.join("_"));
    }
    if (teamData.shield) {
        mc.push(`&shield=${Object.values(shieldOptions).find(v => v.metatags.includes(teamData.shield) || teamData.shield == v.label).metatags[0]}`);
    }
    if (teamData.mino) {
        mc.push(`&mino=${Object.values(minoOptions).find(v => v.metatags.includes(teamData.mino) || teamData.mino == v.label).metatags[0]}`);
    }
    //selectable weapon skills
    for (const group of selectableSkillGroups) {
        const skills = selectedSkillList(group);
        if (skills.some(Boolean)) wskill.push(`&${group.url}=${skills.join(",")}`);
    }
    if (Object.keys(teamData).some(k => k.includes("bullet"))) {
        let equippedBullets = [];
        for (let i = 1; i < 7; i++) {
            if (teamData[`bullet${i}`]) equippedBullets.push(Object.keys(bullets).find(k => bullets[k].name == teamData[`bullet${i}`]));
            else equippedBullets.push("");
        }
        while (equippedBullets.length && equippedBullets.at(-1) === "") equippedBullets.pop();
        if (equippedBullets.length > 0) wskill.push(`&bullet=${equippedBullets.join(",")}`)
    }

    return window.location.origin + window.location.pathname + `?c=${char.join("")}&w=${weap.join("")}&s=${summ.join("")}&mc=${mc.join("")}${teamData.quickSummon ? `&qs=${teamData.quickSummon}` : ""}${wskill.join("")}`;
}

// Sets the grid from a version 1 URL's parameters. importURL clears the grid first.
function importURLV1(params) {
    const charData = (params.get("c") ?? "").split(",");
    if (charData != "") {
        for (let i = 0; i < charData.length; i++) {
            if (charData[i] == "") continue;
            let id = charData[i].match("\\w[^\\W]+")[0];
            let uncap = charData[i].match("\\.t?\\d");
            if (uncap) uncap = uncap[0].slice(1);
            let awk = charData[i].match("\\$\\d");
            if (awk) awk = awk[0][1];
            let style = charData[i].match("\\%\\d");
            id = base62ToDecimal(id) * 1000 + 3000000000;
            if (style) id = id.toString().slice(0, -1) + style[0][1];
            if (awk) awk = decodeURLCode(characterAwakeningCodes, awk);
            setGridData(`char${i + 1}`, characters[id].pageName, { uncap: uncap, awk: awk, trans: uncap });
        }
    }

    // Weapons are set before the class, which decides whether wp1 shows an Ultima or CCW weapon's element.
    const mcClass = params.get("mc") ? classes[base62ToDecimal(params.get("mc").split(",")[0])]?.name : undefined;
    const weapData = (params.get("w") ?? "").split(",");
    if (weapData != "") {
        for (let i = 0; i < weapData.length; i++) {
            let weap, awk, id, uncap, bf;
            if (weapData[i] == "") continue;
            [weap, bf] = weapData[i].split("£");
            [weap, awk] = weap.split("$");
            [id, uncap] = weap.split(".");
            id = base62ToDecimal(id) * 100 + 1000000000;
            if (awk) awk = decodeURLCode(weaponAwakeningCodes, awk);
            if (bf) bf = decodeURLCode(bfCodes, bf);
            setGridData(i == 0 ? `mh` : `wp${i}`, weapons[id].pageName, { uncap: uncap, awk: awk, trans: uncap, bf: bf, mc: mcClass });
        }
    }

    const summData = (params.get("s") ?? "").split(",");
    const summonSlots = ["s-main", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2", "s-support"];
    for (let i = 0; i < summData.length && i < summonSlots.length; i++) {
        if (summData[i] == "") continue;
        let [id, uncap] = summData[i].split(".");
        id = base62ToDecimal(id) * 1000 + 2000000000;

        setGridData(summonSlots[i], summons[id].pageName, { uncap: uncap, trans: uncap });
    }

    let mcData = params.get("mc");
    if (mcData) {
        mcData = mcData.split(",");
        let clID = base62ToDecimal(mcData[0]);
        setGridData("mc", clID.toString());
        for (let i = 1; i < mcData.length; i++) {
            let skill = mcData[i].split("_");
            skill[0] = base62ToDecimal(skill[0]);

            setGridData(`skill${i}`, skill.join("_"));
        }
    }
    const shield = params.get("shield");
    if (shield) setGridData("shield", shield);
    const mino = params.get("mino");
    if (mino) setGridData("mino", mino);

    // Selectable weapon skills
    importSelectableSkills(group => params.get(group.url));

    params.get("bullet")?.split(",").forEach((bullet, i) => {
        if (bullet) setGridData(`bullet${i + 1}`, bullet);
    });

    const quick = params.get("qs");
    if (quick) setImportedQuickSummon(quick);
}
