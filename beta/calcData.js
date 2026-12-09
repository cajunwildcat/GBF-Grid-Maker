let calcData = {
    chars: {},
    weaps: [],
    summs: [],
    cSkills: [],
    wSkills: [],
    sSkills: [],
};
let enableCalcs = false;

function getSkillLevelStats(levels, skillLevel) {
    return levels?.[skillLevel] ?? null;
}

function calcCharStats(charSlot, hp = 100, turn = 1, arcarum = false) {
    if (!enableCalcs) return;
    let skillInfo = {
        hp: hp,
        turn: turn,
        arcarum: arcarum
    }
    let char = calcData.chars[charSlot];
    let wSkills = calcData.wSkills.filter(s => char.tags.includes(s.affects) || s.affects == "all");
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

    // Apply aura boosts to weapon skills
    wSkills = wSkills.map(s => {
        if (typeof (s.value) == "function") s.value = s.value(skillInfo);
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
    console.log(wSkills);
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
    let boosts = summonAura[uncap];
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
        warn._missingSkills.add(wSkillInfo.name);
        warn.title = `Missing skill data:\n${[...warn._missingSkills].join("\n")}`;
        console.log(`${wSkillInfo.name} does not have skill data.`);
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
    let odiousBoost = Object.keys(odiousMods).find(prefix => skillName.startsWith(`${prefix} `));
    //unboostable unique mods e.g. celestial weapons, exalto
    if (Object.hasOwn(weaponSkillData, skillName)) {
        let skillData = weaponSkillData[skillName];
        let skill = Array.isArray(skillData) ? skillData : getSkillLevelStats(skillData, skillLevel);
        if (!skill) { missingSkill(); return; }
        skill = skill.map(stat => { return { ...stat, addedBy: weaponSlot, frame: "grid" }; })
        calcData.wSkills.push(...skill);
    }
    else if (skillName.startsWith("Odious Exalto ")) {
        missingSkill();
        return;
    }
    //odious skills
    else if (odiousBoost) {
        let boost = odiousBoost;
        let element = odiousMods[boost].toLowerCase();
        let skillParts = skillName.slice(boost.length).trim().split(" ");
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
    else if (omegaMods[skillName.split(" ")[0]]) {
        let boost = skillName.split(" ")[0];
        let element = omegaMods[boost].toLowerCase();
        let skillParts = skillName.slice(boost.length).trim().split(" ");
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
    else if (optimusMods[skillName.split(" ")[0]]) {
        let boost = skillName.split(" ")[0];
        let element = optimusMods[boost].element.toLowerCase();
        let size = optimusMods[boost].size;
        let skillType = skillName.split(" ")[1].toLowerCase();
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
            return { ...stat, affects, addedBy: weaponSlot, boostedBy: boost, frame: "grid" };
        });
        calcData.wSkills.push(...skill);
    }
    //unboosted non-unique mod e.g. ancestral weapons, Crux
    else {
        missingSkill();
    }
    console.log(calcData)
}

function addAwakeningStats(button, weapon, awk) {
    if (!enableCalcs) return;
    //TODO: handle character awakening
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
        s.frame = "grid";
        switch (s.affects) {
            case "<element>": s.affects = `element:${weapon.element}`; break;
            case "<weapon>": s.affects = `weapon:${weapon.type}`; break;
        }
    });
    calcData.wSkills.push(...stats);
}
