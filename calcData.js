let calcData = {
    chars: {},
    weaps: [],
    summs: [],
    cSkills: [],
    wSkills: [],
    sSkills: [],
};
let enableCalcs = true;

function getSkillLevelStats(levels, skillLevel) {
    return levels?.[skillLevel] ?? null;
}

function calcCharStats(charSlot, hp = 100, turn = 1, arcarum = false) {
    if (!enableCalcs) return;
    const partySlot = charSlot === "mc" ? 1 : /^char\d+$/.test(charSlot) ? Number(charSlot.slice(4)) + 1 : undefined;
    let skillInfo = {
        hp: hp,
        turn: turn,
        arcarum: arcarum,
        weapons: calcData.weaps
    }
    let char = calcData.chars[charSlot];
    let wSkills = calcData.wSkills.filter(s =>
        (char.tags.includes(s.affects) || s.affects == "all") &&
        (!s.requires || s.requires.every(tag => char.tags.includes(tag))) &&
        (!s.affectsSlot || s.affectsSlot === partySlot) &&
        (!s.requiresWeaponSlot || (s.sourceSlot ?? (s.addedBy?.endsWith("Awk") ? s.addedBy.slice(0, -3) : s.addedBy)) === s.requiresWeaponSlot)
    );
    wSkills = wSkills.map(s => { return { ...s } });
    let sSkills = calcData.sSkills;

    // Calc all total aura boosts
    let auraBoosts = {}
    calcData.wSkills.filter(m => m.aura !== undefined).forEach(a => {
        let aura = a.aura;
        if (auraBoosts[aura] !== undefined) return;
        let boost = Math.min(gridSkillCaps[a.statName].cap, calcData.wSkills.filter(m => m.aura == aura).reduce((sum, cur) => sum += cur.value, 0));
        auraBoosts[aura] = boost;
    });
    sSkills.filter(s => s.aura != undefined).forEach(s => {
        let aura = s.aura;
        if (auraBoosts[aura] === undefined) auraBoosts[aura] = 0;
        auraBoosts[aura] += s.value;
    });
    skillInfo.auraBoosts = auraBoosts;

    // Apply aura boosts to weapon skills
    wSkills = wSkills.map(s => {
        if (typeof (s.value) == "function") {
            const element = s.affects?.startsWith("element:") ? s.affects.slice(8) : undefined;
            s.value = s.value({ ...skillInfo, element, weaponSlot: s.addedBy, omegaPrefix: s.omegaPrefix });
        }
        if (s.boostedBy) s.value = s.value + (s.value * (auraBoosts[s.boostedBy] || 0)) / 100;
        if (s.maxValue !== undefined) s.value = Math.min(s.value, s.maxValue);
        return s;
    });

    // Sum each boost
    wSkills = Object.values(wSkills.reduce((acc, obj) => {
        const key = `${obj.frame || "noframe"}-${obj.statName}`;
        if (!acc[key]) acc[key] = { value: obj.value, statName: obj.statName, frame: obj.frame };
        else acc[key].value += obj.value;
        return acc;
    }, {}));

    // Apply Grid Stat Caps and Grid Overskills
    wSkills.forEach(s => {
        let overcap = s.value;
        //if (s.statName == "hp") console.log(s.value);
        s.value = Math.min(s.value, gridSkillCaps[s.statName].cap);
        overcap -= s.value;
        //TODO: handle overcap
    });

    wSkills.sort((a, b) => gridSkillCaps[a.statName].sortOrder - gridSkillCaps[b.statName].sortOrder)
    return wSkills;
}

function addSummonAuraCalc(summonSlot, summonID, uncap) {
    if (!enableCalcs) return;
    calcData.sSkills = calcData.sSkills.filter(s => s.addedBy != summonSlot);
    let summonAura = summonAuraData[summonID];
    if (!summonAura) return;
    let aura;
    if (summonSlot == "s-main" || summonSlot == "s-support") aura = "main";
    else aura = "sub"
    summonAura = summonAura[aura];
    if (!summonAura) { console.log(`There is no ${aura} aura data for ${summons[summonID].pageName}`); return; }
    if (uncap == 6) uncap = teamData[`${summonSlot}Trans`];
    if (Object.keys(summonAura).length === 0) return;
    let boosts = summonAura[uncap < 3 ? 0 : uncap];
    if (!boosts) {
        console.warn(`No ${aura} aura data for ${summons[summonID].pageName} at uncap ${uncap}.`);
        return;
    }
    boosts = boosts.map(b => {
        return { ...b, addedBy: summonSlot, frame: "summon" };
    });
    calcData.sSkills.push(...boosts);
}

function addWeaponSkillCalcData(wSkillInfo, weaponSlot) {
    if (!enableCalcs) return;
    const missingSkill = () => {
        let weap = document.querySelector(`#${weaponSlot}`);
        let warn = weap.querySelector(".missing-skill-warning");
        if (!warn) {
            warn = document.createElement("img");
            warn.className = "missing-skill-warning";
            warn.src = "./assets/warning.png";
            warn.alt = "Missing skill data";
            warn._missingSkills = new Set();
            weap.appendChild(warn);
        }
        const alreadyWarned = warn._missingSkills.has(wSkillInfo.name);
        warn._missingSkills.add(wSkillInfo.name);
        warn.title = `Missing skill data:\n${[...warn._missingSkills].join("\n")}`;
        if (!alreadyWarned) console.log(`${wSkillInfo.name} does not have skill data.`);
    }
    let rawSkillLevel = teamData[weaponSlot + "Trans"] ?? teamData[weaponSlot + "Uncap"] ?? "3";
    let skillLevel = {
        "0": 10,
        "3": 10,
        "4": 15,
        "t1": 20,
        "t2": 20,
        "t3": 20,
        "t4": 20,
        "5": 20,
        "t5": 25
    }[rawSkillLevel] ?? 10;
    let skillName = wSkillInfo.name;
    let skillNameParts = skillName.trim().split(/\s+/);
    let odiousBoost = Object.keys(odiousMods).find(prefix => skillName.startsWith(`${prefix} `));
    let elementSuffix = skillName.startsWith("Draconic ") ? null : skillName.trim().match(/^(.+?):\s*(fire|water|earth|wind|light|dark)$/i);
    //unboostable unique mods e.g. celestial weapons, exalto
    if (Object.hasOwn(weaponSkillData, skillName)) {
        let skillData = weaponSkillData[skillName];
        let skill = Array.isArray(skillData) ? skillData : getSkillLevelStats(skillData, skillLevel);
        if (!skill) { missingSkill(); return; }
        skill = skill.map(stat => { return { ...stat, addedBy: weaponSlot, frame: "grid" }; })
        calcData.wSkills.push(...skill);
    }
    //unboosted skills named "<family>: <element>"
    else if (elementSuffix) {
        const family = elementSuffix[1].trim().replace(/\s+/g, " ").toLowerCase();
        const element = elementSuffix[2].toLowerCase();
        const skillData = weaponSkillData[family]?.elementSuffix;
        const skill = Array.isArray(skillData) ? skillData : getSkillLevelStats(skillData, skillLevel);
        if (!skill) { missingSkill(); return; }
        calcData.wSkills.push(...skill.map(stat => ({
            ...stat,
            affects: stat.affects == "<element>" ? `element:${element}` : stat.affects,
            addedBy: weaponSlot,
            frame: "grid"
        })));
    }
    //selected Ultima weapon skills, named "Ultima <skill number>:<selection>"
    else if (/^Ultima [123]:\w+$/.test(skillName)) {
        const skillData = weaponSkillData.ultima[skillName.slice(7)];
        const skill = getSkillLevelStats(skillData, skillLevel) ?? (Array.isArray(skillData) ? skillData : null);
        const type = calcData.weaps.find(w => w.slot === weaponSlot)?.type;
        if (!skill || !type) { missingSkill(); return; }
        calcData.wSkills.push(...skill.map(stat => ({
            ...stat,
            affects: stat.affects == "<weapon type>" ? `weapon:${type}` : stat.affects,
            addedBy: weaponSlot,
            frame: "grid"
        })));
    }
    //selected Draconic weapon skills, named "Draconic <skill number>:<selection>:<element>"
    else if (/^Draconic [23]:[\w-]+:(fire|water|earth|wind|light|dark)$/.test(skillName)) {
        const [, skillNumber, selection, element] = skillName.match(/^Draconic ([23]):([\w-]+):(fire|water|earth|wind|light|dark)$/);
        const skill = [];
        if (skillNumber === "2") {
            if (selection === "def") {
                const value = { 10: 10, 15: 15, 20: 20 }[skillLevel];
                if (value !== undefined) skill.push({ value, statName: "def", affects: "all" });
            } else if (selection === "hp") {
                skill.push({ value: 10000, statName: "hp (flat)", affects: `<element>` });
            } else if (selection === "amp") {
                skill.push({ value: 10, statName: "null amp", affects: `<element>` });
            } else if (["fire", "water", "earth", "wind", "light", "dark"].includes(selection)) {
                skill.push({ value: 30, statName: `${selection} reduction`, affects: `<element>` });
            }
        } else if (selection === "primal" || selection === "magna") {
            const aura = selection === "primal"
                ? Object.keys(optimusMods).find(prefix => optimusMods[prefix].element.toLowerCase() === element)
                : Object.keys(omegaMods).find(prefix => omegaMods[prefix].toLowerCase() === element);
            const majesty = getSkillLevelStats(weaponSkillData.majesty.big, skillLevel);
            if (aura && majesty) skill.push(...majesty.map(stat => ({ ...stat, boostedBy: aura })));
        }
        if (!skill.length) { missingSkill(); return; }
        calcData.wSkills.push(...skill.map(stat => ({
            ...stat,
            affects: stat.affects === "<element>" ? `element:${element}` : stat.affects,
            addedBy: weaponSlot,
            frame: "grid"
        })));
    }
    else if (/^(Sword|Dagger|Spear|Axe|Staff|Gun|Gauntlet|Bow|Harp|Katana) Voltage(?: II)?$/.test(skillName)) {
        const tier = skillName.endsWith(" II") ? "II" : "I";
        calcData.wSkills.push(...weaponSkillData.voltage[tier].map(stat => ({
            ...stat, addedBy: weaponSlot, frame: "grid"
        })));
    }
    else if (/^(Sword|Dagger|Spear|Axe|Staff|Gun|Gauntlet|Bow|Harp|Katana)(?:'s)? Wrath$/.test(skillName)) {
        calcData.wSkills.push(...weaponSkillData.wrath.unboosted.map(stat => ({
            ...stat, addedBy: weaponSlot, frame: "grid"
        })));
    }
    else if (skillNameParts.length === 2 && skillNameParts[1] === "Vivification" && Object.hasOwn(vivificationMods, skillNameParts[0])) {
        calcData.wSkills.push(...weaponSkillData.vivification.map(stat => ({
            ...stat, omegaPrefix: vivificationMods[skillNameParts[0]], addedBy: weaponSlot, frame: "grid"
        })));
    }
    //odious skills
    else if (odiousBoost) {
        let boost = odiousBoost;
        let element = odiousMods[boost].toLowerCase();
        let skillParts = skillName.slice(boost.length).trim().split(/\s+/);
        let skillType = skillParts[0].toLowerCase();
        let tier = skillParts.slice(1).join(" ").toUpperCase();
        let size = skillType == "tyranny" && !tier ? "big" : { "II": "medium", "III": "big", "IV": "big ii" }[tier] ?? "small";
        let skillTable = weaponSkillData[skillType];
        let skill = getSkillLevelStats(skillTable?.[`${size} odious`], skillLevel);
        if (!skill) { missingSkill(); return; }
        skill = skill.map(stat => {
            let affects;
            switch (stat.affects) {
                case "<element>": affects = `element:${element}`; break;
                default: affects = stat.affects;
            }
            let res = { ...stat, affects, addedBy: weaponSlot, frame: "grid" };
            if (!res.unboosted) res.boostedBy = boost;
            return res;
        });
        calcData.wSkills.push(...skill);
    }
    //omega boostable mods
    else if (omegaMods[skillNameParts[0]]) {
        let boost = skillNameParts[0];
        let element = omegaMods[boost].toLowerCase();
        let skillParts = skillName.slice(boost.length).trim().split(/\s+/);
        let skillType = skillParts[0].toLowerCase();
        let tier = skillParts.slice(1).join(" ").toUpperCase();
        let size = skillType == "tyranny" && !tier ? "big" : { "II": "medium", "III": "big", "IV": "big ii" }[tier] ?? "small";
        if (skillType == "apotheosis" && !tier) size = "big ii";
        let skillTable = weaponSkillData[skillType];
        let skill = getSkillLevelStats(skillTable?.[`${size} omega`], skillLevel) ?? getSkillLevelStats(skillTable?.[size], skillLevel);
        if (!skill) { missingSkill(); return; }
        skill = skill.map(stat => {
            let statName = stat.statName;
            if (statName == "might" || statName == "enmity") statName = `omega ${statName}`;
            let affects;
            switch (stat.affects) {
                case "<element>": affects = `element:${element}`; break;
                default: affects = stat.affects;
            }
            let res = { ...stat, statName, affects, addedBy: weaponSlot, frame: "grid" };
            if (!res.unboosted) res.boostedBy = boost;
            return res;
        });
        calcData.wSkills.push(...skill);
    }
    //optimus boostable mods
    else if (optimusMods[skillNameParts[0]]) {
        let boost = skillNameParts[0];
        let element = optimusMods[boost].element.toLowerCase();
        let size = optimusMods[boost].size;
        let skillParts = skillNameParts.slice(1);
        let skillType = skillParts[0].toLowerCase();
        if (skillType == "aegis" && skillParts[1]?.toUpperCase() == "II" && size == "big") size = "big ii";
        if (skillType == "apotheosis" && size == "big") size = "big ii";
        let skillTable = weaponSkillData[skillType];
        if (!skillTable) { missingSkill(); return; }
        let skill = getSkillLevelStats(skillTable[size], skillLevel);
        if (!skill) { missingSkill(); return; }
        skill = skill.map(stat => {
            let affects;
            switch (stat.affects) {
                case "<element>": affects = `element:${element}`; break;
                default: affects = stat.affects;
            }
            const result = { ...stat, affects, addedBy: weaponSlot, frame: "grid" };
            if (!result.unboosted) result.boostedBy = boost;
            return result;
        });
        calcData.wSkills.push(...skill);
    }
    //unboosted non-unique mod e.g. ancestral weapons, Crux
    else if (Object.hasOwn(unboostedMods, skillNameParts[0])) {
        let [prefix, ...skillParts] = skillNameParts;
        let skillType = skillParts.join(" ").toLowerCase();
        let unboostedSkill = weaponSkillData[skillType]?.unboosted;
        let skill = Array.isArray(unboostedSkill) ? unboostedSkill : getSkillLevelStats(unboostedSkill, skillLevel);
        if (!skill) { missingSkill(); return; }
        let element = unboostedMods[prefix].toLowerCase();
        calcData.wSkills.push(...skill.map(stat => ({
            ...stat,
            affects: stat.affects == "<element>" ? `element:${element}` : stat.affects,
            addedBy: weaponSlot,
            frame: "grid"
        })));
    }
    else {
        missingSkill();
    }
}

function addAwakeningStats(button, weapon, awk) {
    if (!enableCalcs) return;
    //TODO: handle character awakening
    if (!weapon) return;
    calcData.wSkills = calcData.wSkills.filter(s => s.addedBy != `${button.id}Awk`);
    let stats;
    awk = awk.replaceAll(".", "");
    switch (awk) {
        case "attack":
            switch (weapon.awakening) {
                case "revansmkII": stats = [{ value: 35, statName: "might", affects: "<element>" }, { value: 15, statName: "ele atk", affects: "<element>" }, { value: 10, statName: "ex might", affects: "<element>" }]; break;
                case "celestial": stats = [{ value: 10, statName: "might", affects: "<weapon>" }, { value: 10, statName: "ex might", affects: "<weapon>" }, { value: 5, statName: "ta", affects: "<weapon>" }, { value: 5, statName: "na dmg cap", affects: "<weapon>" }]; break;
                default: break;
            }
            break;
        case "defense": break;
        case "special": break;
        case "skill dmg":
        case "skill": break;
        case "ca": break;
        case "healing": break;
        case "multiattack": break;
    }
    if (!stats) return;
    stats.forEach(s => {
        s.addedBy = `${button.id}Awk`;
        s.sourceSlot = button.id;
        s.frame = "grid";
        switch (s.affects) {
            case "<element>": s.affects = `element:${weapon.element}`; break;
            case "<weapon>": s.affects = `weapon:${weapon.type}`; break;
        }
    });
    calcData.wSkills.push(...stats);
}
