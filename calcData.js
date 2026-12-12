const elementAdvantage = { fire: "wind", water: "fire", earth: "water", wind: "earth", light: "dark", dark: "light" };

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

function calcCharStats(charSlot, hp = 100, turn = 1, arcarum = false, buffCrit = false) {
    if (!enableCalcs) return;
    const partySlot = charSlot === "mc" ? 1 : /^char\d+$/.test(charSlot) ? Number(charSlot.slice(4)) + 1 : undefined;
    let skillInfo = {
        hp: hp,
        turn: turn,
        arcarum: arcarum,
        weapons: calcData.weaps,
        mc: calcData.mc
    }
    let char = calcData.chars[charSlot];
    let wSkills = calcData.wSkills.filter(s =>
        (s.affects === "all" || (Array.isArray(s.affects) ? s.affects.some(tag => char.tags.includes(tag)) : char.tags.includes(s.affects))) &&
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
            // affects may also be a list of tags (e.g. World awakenings)
            const element = typeof s.affects === "string" && s.affects.startsWith("element:") ? s.affects.slice(8) : undefined;
            s.value = s.value({ ...skillInfo, element, weaponSlot: s.addedBy, omegaPrefix: s.omegaPrefix, tabooPrefix: s.tabooPrefix });
        }
        if (s.boostedBy) s.value = s.value + (s.value * (auraBoosts[s.boostedBy] || 0)) / 100;
        if (s.maxValue !== undefined) s.value = Math.min(s.value, s.maxValue);
        return s;
    });

    // Stats marked requiresCrit apply only to guaranteed critical hits: 100% from the other grid "crit" stats or, separately,
    // from the "crit (sp)" stats (the two are not added together), or a crit buff.
    const critTotal = statName => wSkills.filter(s => !s.requiresCrit && s.statName === statName).reduce((sum, s) => sum + s.value, 0);
    if (!buffCrit && critTotal("crit") < 100 && critTotal("crit (sp)") < 100) wSkills = wSkills.filter(s => !s.requiresCrit);

    // Mutual-highest stats: of the sources sharing a mutualHighest category, only the highest applies. Stats with the same
    // mutualHighestGroup add together and compete as one source; any other stat is a source of its own.
    const sources = {};
    wSkills.forEach((s, index) => {
        if (!s.mutualHighest) return;
        const category = sources[s.mutualHighest] ??= {};
        const source = category[s.mutualHighestGroup ?? `#${index}`] ??= { total: 0, stats: [] };
        source.total += s.value;
        source.stats.push(s);
    });
    const applied = new Set(Object.values(sources).flatMap(category =>
        Object.values(category).reduce((best, source) => source.total > best.total ? source : best).stats));
    wSkills = wSkills.filter(s => !s.mutualHighest || applied.has(s));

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
    // The support summon is excluded while grid stats assume Arcarum (see supportSummonExcluded in main.js).
    if (summonSlot === "s-support" && typeof supportSummonExcluded === "function" && supportSummonExcluded()) return;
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

const skillLevelsByUncap = { "0": 10, "3": 10, "4": 15, "5": 20, t1: 20, t2: 20, t3: 20, t4: 20, t5: 25 };
const elementNames = ["fire", "water", "earth", "wind", "light", "dark"];

// Omega and odious skill size from the Roman-numeral tier after the skill type.
function boostedSkillSize(skillType, tier) {
    if (skillType === "tyranny" && !tier) return "big";
    return { "II": "medium", "III": "big", "IV": "big ii" }[tier] ?? "small";
}

// Stamps grid metadata on skill stats and resolves their "<element>" and "<weapon type>" targets.
function gridSkillStats(stats, weaponSlot, { element, weaponType, boost, statName } = {}) {
    return stats.map(stat => {
        const result = {
            ...stat,
            affects: stat.affects === "<element>" && element ? `element:${element}`
                : stat.affects === "<weapon type>" && weaponType ? `weapon:${weaponType}` : stat.affects,
            addedBy: weaponSlot,
            frame: "grid"
        };
        if (statName) result.statName = statName(stat.statName);
        if (boost && !result.unboosted) result.boostedBy = boost;
        return result;
    });
}

// Element of the weapon equipped in a grid slot, used to resolve "<element>" targets of exact-name skills.
function weaponSlotElement(weaponSlot) {
    const id = document.querySelector(`#${weaponSlot}`)?.dataset?.itemId;
    return typeof weapons === "undefined" ? undefined : weapons?.[id]?.element?.toLowerCase();
}

function addWeaponSkillCalcData(wSkillInfo, weaponSlot) {
    if (!enableCalcs) return;
    const missingSkill = () => {
        let weap = document.querySelector(`#${weaponSlot}`);
        let warn = weap.querySelector(".missing-skill-warning");
        if (!warn) {
            warn = document.createElement("img");
            warn.className = "missing-skill-warning";
            warn.src = "./assets/warning.webp";
            warn.alt = "Missing skill data";
            warn._missingSkills = new Set();
            weap.appendChild(warn);
        }
        const alreadyWarned = warn._missingSkills.has(wSkillInfo.name);
        warn._missingSkills.add(wSkillInfo.name);
        warn.title = `Missing skill data:\n${[...warn._missingSkills].join("\n")}`;
        if (!alreadyWarned) console.log(`${wSkillInfo.name} does not have skill data.`);
    }
    const push = (stats, options) => {
        if (!stats?.length) { missingSkill(); return; }
        calcData.wSkills.push(...gridSkillStats(stats, weaponSlot, options));
    };
    // Skill tables are either a flat stat list or keyed by skill level.
    const statsAtLevel = table => Array.isArray(table) ? table : getSkillLevelStats(table, skillLevel);
    const rawSkillLevel = teamData[weaponSlot + "Trans"] ?? teamData[weaponSlot + "Uncap"] ?? "3";
    const skillLevel = skillLevelsByUncap[rawSkillLevel] ?? 10;
    const skillName = wSkillInfo.name;
    const skillNameParts = skillName.trim().split(/\s+/);
    const odiousBoost = Object.keys(odiousMods).find(prefix => skillName.startsWith(`${prefix} `));
    const elementSuffix = /^(Draconic|Destroyer|Dark Opus) /.test(skillName) ? null : skillName.trim().match(/^(.+?):\s*(fire|water|earth|wind|light|dark)$/i);
    const positional = skillName.match(/^(\S+'s) (First|Second|Third|Fourth) (\w+)$/);
    const opusThirdSelection = skillName.match(/^Dark Opus 3:(\w+):(fire|water|earth|wind|light|dark):(omega|optimus)$/);
    const destroyerSelection = skillName.match(/^Destroyer 3:(auto|skill|ca):(fire|water|earth|wind|light|dark)(:II)?$/);
    const draconicSelection = skillName.match(/^Draconic ([23]):([\w-]+):(fire|water|earth|wind|light|dark)$/);
    //unboostable unique mods e.g. celestial weapons, exalto
    if (Object.hasOwn(weaponSkillData, skillName)) {
        push(statsAtLevel(weaponSkillData[skillName]), { element: weaponSlotElement(weaponSlot) });
    }
    //unboosted skills named "<family>: <element>"
    else if (elementSuffix) {
        const family = elementSuffix[1].trim().replace(/\s+/g, " ").toLowerCase();
        push(statsAtLevel(weaponSkillData[family]?.elementSuffix), { element: elementSuffix[2].toLowerCase() });
    }
    //selected Ultima weapon skills, named "Ultima <skill number>:<selection>"
    //selected Dark Opus third skills, named "Dark Opus 3:<selection>:<element>:<omega|optimus>"; boostable ones resolve to
    //the matching Omega or Optimus skill name, e.g. "Lifetree's Stamina III" or "Terra's Stamina"
    else if (opusThirdSelection) {
        const [, selection, element, boostType] = opusThirdSelection;
        const boostable = opusBoostableSkills[selection];
        if (boostable) {
            const [family, size] = boostable;
            const prefix = boostType === "omega"
                ? Object.keys(omegaMods).find(p => omegaMods[p].toLowerCase() === element)
                : Object.keys(optimusMods).find(p => optimusMods[p].element.toLowerCase() === element && optimusMods[p].size === size);
            const name = boostType === "omega" ? `${prefix} ${family} ${size === "big" ? "III" : "II"}` : `${prefix} ${family}`;
            addWeaponSkillCalcData({ ...wSkillInfo, name }, weaponSlot);
            return;
        }
        push(weaponSkillData["dark opus"][`3:${selection}`]?.map(({ requiresAura, ...stat }) => requiresAura
            ? { ...stat, value: info => HasElementalAuraBoost(info, element) ? stat.value : 0 }
            : stat));
    }
    //selected Dark Opus second skills, named "Dark Opus 2:<selection>[:<upgrade 1 or 2>]"
    else if (/^Dark Opus 2:\w+(?::[12])?$/.test(skillName)) {
        push(statsAtLevel(weaponSkillData["dark opus"][skillName.slice(10)]));
    }
    else if (/^Ultima [123]:\w+$/.test(skillName)) {
        const type = calcData.weaps.find(w => w.slot === weaponSlot)?.type;
        if (!type) { missingSkill(); return; }
        push(statsAtLevel(weaponSkillData.ultima[skillName.slice(7)]), { weaponType: type });
    }
    //selected Draconic weapon skills, named "Draconic <skill number>:<selection>:<element>"
    else if (draconicSelection) {
        const [, skillNumber, selection, element] = draconicSelection;
        const skill = [];
        if (skillNumber === "2") {
            if (selection === "def") {
                const value = { 10: 10, 15: 15, 20: 20 }[skillLevel];
                if (value !== undefined) skill.push({ value, statName: "def", affects: "all" });
            } else if (selection === "hp") {
                skill.push({ value: 10000, statName: "hp (flat)", affects: "<element>" });
            } else if (selection === "amp") {
                skill.push({ value: 10, statName: "null amp", affects: "<element>" });
            } else if (elementNames.includes(selection)) {
                skill.push({ value: 30, statName: `${selection} reduction`, affects: "<element>" });
            }
        } else if (selection === "primal" || selection === "magna") {
            const aura = selection === "primal"
                ? Object.keys(optimusMods).find(prefix => optimusMods[prefix].element.toLowerCase() === element)
                : Object.keys(omegaMods).find(prefix => omegaMods[prefix].toLowerCase() === element);
            const majesty = getSkillLevelStats(weaponSkillData.majesty.big, skillLevel);
            if (aura && majesty) skill.push(...majesty.map(stat => ({ ...stat, boostedBy: aura })));
        }
        push(skill, { element });
    }
    //selected Destroyer third skills, named "Destroyer 3:<selection>:<element>[:II]"; the base tier only affects the MC
    else if (destroyerSelection) {
        const [, selection, element, upgraded] = destroyerSelection;
        const data = weaponSkillData.destroyer;
        push([...data[selection], ...data.common].map(([statName, value, mutualHighest]) => ({
            value: info => HasElementalAuraBoost(info, element) ? value : 0,
            statName: statName === "<advantage> reduction" ? `${elementAdvantage[element]} reduction` : statName,
            affects: "<element>",
            ...(mutualHighest ? { mutualHighest } : {}),
            ...(upgraded ? {} : { requires: ["mc"] })
        })), { element });
    }
    else if (/^(Sword|Dagger|Spear|Axe|Staff|Gun|Gauntlet|Bow|Harp|Katana) Voltage(?: II)?$/.test(skillName)) {
        push(weaponSkillData.voltage[skillName.endsWith(" II") ? "II" : "I"]);
    }
    else if (/^(Sword|Dagger|Spear|Axe|Staff|Gun|Gauntlet|Bow|Harp|Katana)(?:'s)? Wrath$/.test(skillName)) {
        push(weaponSkillData.wrath.unboosted);
    }
    //beast weapons' positional skills, e.g. "Inferno's Second Insignia", for the ally in that party position
    else if (positional && optimusMods[positional[1]] && Object.hasOwn(weaponSkillData.positional, `${positional[2]} ${positional[3]}`.toLowerCase())) {
        const [, boost, position, family] = positional;
        const affectsSlot = { First: 1, Second: 2, Third: 3, Fourth: 4 }[position];
        const stats = getSkillLevelStats(weaponSkillData.positional[`${position} ${family}`.toLowerCase()], skillLevel);
        push(stats?.map(stat => ({ ...stat, affectsSlot })), { element: optimusMods[boost].element.toLowerCase(), boost });
    }
    //standardized event weapon first skills, e.g. "Armed Blaze"
    else if (skillNameParts.length === 2 && Object.hasOwn(weaponSkillData["event weapon"], skillNameParts[0]) && Object.hasOwn(eventWeaponElements, skillNameParts[1])) {
        push(getSkillLevelStats(weaponSkillData["event weapon"][skillNameParts[0]], skillLevel), { element: eventWeaponElements[skillNameParts[1]] });
    }
    else if (skillNameParts.length === 2 && skillNameParts[0] === "Fortified") {
        push(weaponSkillData.fortified);
    }
    else if (skillNameParts.length === 2 && skillNameParts[1] === "Vivification" && Object.hasOwn(vivificationMods, skillNameParts[0])) {
        push(weaponSkillData.vivification.map(stat => ({ ...stat, omegaPrefix: vivificationMods[skillNameParts[0]] })));
    }
    //odious count skills, e.g. "Doomfire's Vitiation", counting weapons with "Taboo Doomfire's" skills
    else if (skillNameParts.length === 2 && ["Vitiation", "Execration", "Guile"].includes(skillNameParts[1]) && Object.hasOwn(odiousMods, `Taboo ${skillNameParts[0]}`)) {
        const tabooPrefix = `Taboo ${skillNameParts[0]}`;
        push(weaponSkillData[skillNameParts[1].toLowerCase()].map(stat => ({ ...stat, tabooPrefix })),
            { element: odiousMods[tabooPrefix].toLowerCase(), ...(skillNameParts[1] === "Guile" ? { boost: tabooPrefix } : {}) });
    }
    //odious skills
    else if (odiousBoost) {
        const [skillType, ...tierParts] = skillName.slice(odiousBoost.length).trim().split(/\s+/);
        const size = boostedSkillSize(skillType.toLowerCase(), tierParts.join(" ").toUpperCase());
        push(getSkillLevelStats(weaponSkillData[skillType.toLowerCase()]?.[`${size} odious`], skillLevel),
            { element: odiousMods[odiousBoost].toLowerCase(), boost: odiousBoost });
    }
    //omega boostable mods
    else if (omegaMods[skillNameParts[0]]) {
        const boost = skillNameParts[0];
        const skillType = skillNameParts[1]?.toLowerCase();
        const tier = skillNameParts.slice(2).join(" ").toUpperCase();
        const size = skillType === "apotheosis" && !tier ? "big ii" : boostedSkillSize(skillType, tier);
        const skillTable = weaponSkillData[skillType];
        push(getSkillLevelStats(skillTable?.[`${size} omega`], skillLevel) ?? getSkillLevelStats(skillTable?.[size], skillLevel), {
            element: omegaMods[boost].toLowerCase(),
            boost,
            statName: name => name === "might" || name === "enmity" ? `omega ${name}` : name
        });
    }
    //optimus boostable mods
    else if (optimusMods[skillNameParts[0]]) {
        const boost = skillNameParts[0];
        const skillType = skillNameParts[1]?.toLowerCase();
        let size = optimusMods[boost].size;
        const tier = skillNameParts[2]?.toUpperCase();
        // Tyranny II is massive; other skills are big ii at tier II and massive at tier III.
        if (skillType === "tyranny" && tier === "II") size = "massive";
        else if (tier === "II") size = "big ii";
        else if (tier === "III") size = "massive";
        else if (size === "big" && skillType === "apotheosis") size = "big ii";
        push(getSkillLevelStats(weaponSkillData[skillType]?.[size], skillLevel),
            { element: optimusMods[boost].element.toLowerCase(), boost });
    }
    //unboosted non-unique mod e.g. ancestral weapons, Crux, Supremacy; "True <prefix> Supremacy" looks up "true supremacy"
    else if (Object.hasOwn(unboostedMods, skillNameParts[0]) || (skillNameParts[0] === "True" && Object.hasOwn(unboostedMods, skillNameParts[1] ?? ""))) {
        const isTrue = skillNameParts[0] === "True";
        const [prefix, ...skillParts] = isTrue ? skillNameParts.slice(1) : skillNameParts;
        const family = (isTrue ? "true " : "") + skillParts.join(" ").toLowerCase();
        push(statsAtLevel(weaponSkillData[family]?.unboosted),
            { element: unboostedMods[prefix].toLowerCase() });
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
    awk = awk.toLowerCase().replaceAll(".", "");
    if (awk === "skill dmg") awk = "skill";
    if (awk === "empty") return;
    const stats = weaponAwakeningData[weapon.awakening]?.[awk];
    if (!stats) {
        console.warn(`No awakening data for ${weapon.pageName ?? weapon.awakening}: ${awk}.`);
        return;
    }
    const resistedElement = elementAdvantage[weapon.element?.toLowerCase()];
    if (stats.some(s => s.statName === "<advantage> reduction") && !resistedElement) {
        throw new Error(`Unknown weapon element: ${weapon.element}`);
    }
    calcData.wSkills.push(...stats.map(s => ({
        ...s,
        statName: s.statName === "<advantage> reduction" ? `${resistedElement} reduction` : s.statName,
        affects: s.affects === "<element>" ? `element:${weapon.element.toLowerCase()}`
            : s.affects === "<weapon>" ? `weapon:${weapon.type.toLowerCase()}` : s.affects,
        addedBy: `${button.id}Awk`,
        sourceSlot: button.id,
        frame: "grid"
    })));
}
