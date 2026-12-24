const elementAdvantage = { fire: "wind", water: "fire", earth: "water", wind: "earth", light: "dark", dark: "light" };

let calcData = {
    chars: {},
    weaps: [],
    summs: [],
    cSkills: [],
    wSkills: [],
    sSkills: [],
};
// Grid stats and the skill cap verifier are under development, so they are only available on the beta site, which GitHub Pages
// serves from the /beta/ folder, and in local development (localhost, 127.0.0.1 or a file:// page). The URL decides, so merging beta into main needs no change here. While false, the settings don't offer the Grid Stats panel (whose
// Verifier button is the only way to open the verifier), a saved choice of it falls back to none, and gridStatsShown (main.js)
// is false, so no grid stat calculations or warnings run. Tests turn it on.
let gridStatsAvailable = typeof location !== "undefined" && (/\/beta(\/|$)/.test(location.pathname)
    || location.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname));
// Grid stat calculations run only while set; updateGridStatsEnabled (main.js) keeps it equal to gridStatsActive().
let enableCalcs = gridStatsAvailable;
// Stat frames that are not capped and don't count toward grid caps or overskills: summon auras and character passives.
const uncappedFrames = new Set(["summon", "character", "mastery", "emp", "awakening", "wonder"]);

function getSkillLevelStats(levels, skillLevel) {
    return levels?.[skillLevel] ?? null;
}

// Who a stat applies to (its target): "all", or an object whose keys must all match and whose list values match any one
// value. Keys are character tag prefixes (element, weapon, race: { element: "water", weapon: ["gun", "bow"] } matches
// "element:water" and either "weapon:gun" or "weapon:bow"), mc (true: only the main character, tagged "mc") and slot (the
// 1-based party slot: MC is 1, char1 is 2, etc.). A stat without a target applies to no one.
function matchesTarget(target, tags, partySlot) {
    if (target === "all") return true;
    if (!target) return false;
    return Object.entries(target).every(([key, value]) => {
        if (key === "mc") return tags.includes("mc") === value;
        const values = [value].flat();
        if (key === "slot") return values.includes(partySlot);
        return values.some(v => tags.includes(`${key}:${v}`));
    });
}

// The 1-based party slot of a calcData.chars key: MC is 1, char1 is 2, etc.
function partySlotOf(charSlot) {
    return charSlot === "mc" ? 1 : /^char\d+$/.test(charSlot) ? Number(charSlot.slice(4)) + 1 : undefined;
}

// The grid slot a stat comes from: its weapon slot (awakenings record theirs as sourceSlot), summon slot or party slot.
function sourceSlotOf(stat) {
    return stat.sourceSlot ?? (stat.addedBy?.endsWith("Awk") ? stat.addedBy.slice(0, -3) : stat.addedBy);
}

// Where a stat's source must be equipped (source: { slot }, e.g. "mh" or "s-main").
function matchesSource(stat, slot = sourceSlotOf(stat)) {
    return !stat.source?.slot || stat.source.slot === slot;
}

// The number of main allies (calcData.chars: mc and char1–char3) that match a target.
function mainAllyCount(target) {
    return Object.entries(calcData.chars).filter(([slot, char]) => matchesTarget(target, char.tags, partySlotOf(slot))).length;
}

// Conditions on the party or the grid (when): mainAllies ({ target, count }: at least count main allies match target).
// when.crit is checked later, against the character's other crit stats.
function meetsPartyConditions({ when }) {
    return !when?.mainAllies || mainAllyCount(when.mainAllies.target) >= when.mainAllies.count;
}

// The HP % set in the grid stats table for a main ally's party slot (mc, char1–char3); 100 for any other slot.
function allyHp(slot) {
    return (typeof gridStatsHP !== "undefined" ? gridStatsHP[slot] : undefined) ?? 100;
}

// Current HP at an HP %: the game rounds the HP lost down, so current HP rounds up (14023 of 14607 at 96%). Cuts in steps
// can leave more (two 25% cuts of 15930 leave 7966), which the current HP input can set. The tolerance keeps floating point
// error from rounding a whole number up.
function currentHpAt(max, percent) {
    return Math.ceil(max * percent / 100 - 1e-6);
}

let computingAllyHp = false;
// A main ally's current and max HP as the grid stats table shows them at an HP %: max HP from their base HP and stats, and
// current HP from the HP % (currentHpAt). Null without base stats, or while calculating them, which needs the ally's stats.
function characterHpValues(slot, percent, turn, arcarum, buffCrit) {
    if (computingAllyHp || !calcData.chars[slot] || typeof gridCharacterBaseStats !== "function" || typeof maxHp !== "function") return null;
    computingAllyHp = true;
    try {
        const base = gridCharacterBaseStats(slot);
        if (!base) return null;
        const max = maxHp(base.baseHp, calcCharStats(slot, percent, turn, arcarum, buffCrit) ?? []);
        return { current: currentHpAt(max, percent), max };
    } finally {
        computingAllyHp = false;
    }
}

// Passives based on their own HP (sourceHp, e.g. Scathacha) use these, as the game does; without them the HP % is used as
// current HP out of 100.
function allyHpValues(slot, turn, arcarum, buffCrit) {
    const percent = allyHp(slot);
    return characterHpValues(slot, percent, turn, arcarum, buffCrit) ?? { current: percent, max: 100 };
}

// The HP % that stats use: current HP out of max HP, as in game, which can differ from the set HP % since current HP is a
// whole number. At 100% they are the same.
function effectiveHpPercent(slot, percent, turn, arcarum, buffCrit) {
    const own = percent < 100 ? characterHpValues(slot, percent, turn, arcarum, buffCrit) : null;
    return own?.max > 0 ? own.current / own.max * 100 : percent;
}

function calcCharStats(charSlot, hp = 100, turn = 1, arcarum = false, buffCrit = false) {
    if (!enableCalcs) return;
    const partySlot = partySlotOf(charSlot);
    let skillInfo = {
        hp: effectiveHpPercent(charSlot, hp, turn, arcarum, buffCrit),
        turn: turn,
        arcarum: arcarum,
        weapons: calcData.weaps,
        mc: calcData.mc
    }
    let char = calcData.chars[charSlot];
    // Summon auras and character passives: their aura boosts are not capped and their stats don't count toward grid caps.
    let passives = [...withHpRingWonders(activeSummonSkills(calcData.sSkills)), ...calcData.cSkills];
    // Weapon skill stats, summon aura stats (frame "summon") and character passive stats (frame "character") that apply to this character.
    let wSkills = [...calcData.wSkills, ...passives.filter(s => s.statName)].filter(s =>
        matchesTarget(s.target, char.tags, partySlot) && matchesSource(s) && meetsPartyConditions(s)
    );
    wSkills = wSkills.map(s => { return { ...s } });

    // Calc all total aura boosts
    let auraBoosts = {}
    calcData.wSkills.filter(m => m.aura !== undefined).forEach(a => {
        let aura = a.aura;
        if (auraBoosts[aura] !== undefined) return;
        let boost = Math.min(gridSkillCaps[a.statName].cap, calcData.wSkills.filter(m => m.aura == aura).reduce((sum, cur) => sum += cur.value, 0));
        auraBoosts[aura] = boost;
    });
    // Summon and character aura boosts are not capped.
    passives.filter(s => s.aura != undefined).forEach(s => {
        let aura = s.aura;
        if (auraBoosts[aura] === undefined) auraBoosts[aura] = 0;
        // Some summon aura boosts depend on the grid (e.g. Odious summons count equipped Odious weapons).
        auraBoosts[aura] += typeof s.value === "function" ? s.value(skillInfo) : s.value;
    });
    skillInfo.auraBoosts = auraBoosts;

    // Apply aura boosts to weapon skills
    wSkills = wSkills.map(s => {
        if (typeof (s.value) == "function") {
            // the target's element, when it names exactly one
            const element = typeof s.target?.element === "string" ? s.target.element : undefined;
            s.value = s.value({
                ...skillInfo, element, weaponSlot: s.addedBy, omegaPrefix: s.omegaPrefix, tabooPrefix: s.tabooPrefix,
                // { current, max } HP of the party slot that added the stat; calculated only for stats that read it.
                get sourceHp() { return allyHpValues(s.addedBy, turn, arcarum, buffCrit); }
            });
        }
        if (s.boostedBy) s.value = s.value + (s.value * (auraBoosts[s.boostedBy] || 0)) / 100;
        if (s.maxValue !== undefined) s.value = Math.min(s.value, s.maxValue);
        return s;
    });

    // Stats with when: { crit: true } apply only to guaranteed critical hits: 100% from the other grid crit rate stats or, separately,
    // from the crit rate (sp) stats (the two are not added together), or a crit buff.
    const critTotal = statName => wSkills.filter(s => !s.when?.crit && s.statName === statName).reduce((sum, s) => sum + s.value, 0);
    if (!buffCrit && critTotal(MODS.crit_rate) < 100 && critTotal(MODS.crit_rate_sp) < 100) wSkills = wSkills.filter(s => !s.when?.crit);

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

    // Apply Grid Stat Caps. Summon and character stats don't count toward grid caps.
    const overcaps = {};
    wSkills.forEach(s => {
        if (uncappedFrames.has(s.frame)) return;
        const cap = gridSkillCaps[s.statName].cap;
        if (s.value > cap) overcaps[s.statName] = s.value - cap;
        s.value = Math.min(s.value, cap);
    });
    wSkills.push(...gridOverskills(overcaps));

    wSkills.sort((a, b) => gridStatOrder[a.statName] - gridStatOrder[b.statName])
    return wSkills;
}

// Overskills convert the grid (not summon) part of a stat above its grid cap into another stat. Sources that use only
// whole points of the excess are floored first (101.3 crit counts as 101). An overskill applies only from a value of 1.
const overskillData = {
    [MODS.crit_dmg]: { sources: { [MODS.crit_rate]: 0.5 }, wholePoints: true },
    [MODS.overskill_hp]: { sources: { [MODS.hp]: 0.05 } },
    // dmg cap and dmg cap (sp) are converted separately: 25 and 7 give 5 points, 25 and 25 give 10.
    [MODS.dmg_cap_pen]: { sources: { [MODS.dmg_cap]: 0.5, [MODS.dmg_cap_sp]: 0.5 }, wholePoints: true },
    [MODS.added_hit]: { sources: { [MODS.da]: 0.4, [MODS.ta]: 0.6 } }
};

// overcaps: the grid value above the cap of each stat. Returns overskill stats (frame "overskill"), capped.
function gridOverskills(overcaps) {
    return Object.entries(overskillData).flatMap(([statName, { sources, wholePoints }]) => {
        const total = Object.entries(sources).reduce((sum, [source, ratio]) => {
            const excess = overcaps[source] ?? 0;
            // The small tolerance keeps floating point sums such as 120.99999999 from losing a whole point.
            return sum + (wholePoints ? Math.floor(excess + 1e-9) : excess) * ratio;
        }, 0);
        if (total < 1) return [];
        return [{ statName, value: Math.min(total, gridSkillCaps[statName].cap), frame: "overskill" }];
    });
}

// Summon uncaps in order: stars, then transcendence stages.
const summonUncapLevels = ["0", "1", "2", "3", "4", "5", "t1", "t2", "t3", "t4", "t5"];
// The main and support summons apply main auras; every other summon applies its sub aura.
const summonAuraTypes = { "s-main": "main", "s-support": "main", s1: "sub", s2: "sub", s3: "sub", s4: "sub", "s-sub1": "sub", "s-sub2": "sub" };

// The level of a summon aura table (keyed by the uncaps where the aura changes) that applies at an uncap:
// the highest listed level at or below it. Returns undefined below the lowest level.
function summonAuraLevel(levels, uncap) {
    const rank = summonUncapLevels.indexOf(String(uncap));
    return Object.keys(levels)
        .filter(level => summonUncapLevels.indexOf(level) <= rank)
        .sort((a, b) => summonUncapLevels.indexOf(b) - summonUncapLevels.indexOf(a))[0];
}

// Sub auras of a summon equipped more than once don't stack: only the copy with the highest uncap applies.
function activeSummonSkills(sSkills) {
    const best = {};
    sSkills.forEach(s => {
        if (s.auraType === "sub" && !(best[s.summonId]?.rank >= s.uncapRank)) best[s.summonId] = { rank: s.uncapRank, slot: s.addedBy };
    });
    return sSkills.filter(s => s.auraType !== "sub" || best[s.summonId].slot === s.addedBy);
}

// HP ring wonders (verifier settings, hpRingWonders in verifier/mc-classes.js) give the HP of their element's HP Arcarum
// summon at max uncap (frame "wonder"; light and dark have no HP Arcarum summon and use the same value). A ring doesn't
// stack with that summon, and is never lower than it, so it replaces the summon's sub aura HP. It does stack with other
// summons' sub aura HP: The Devil's ring, The Devil and Red Hare give 30 + 30 (The Devil and Red Hare alone don't stack).
const hpArcarumSummons = { fire: "2040240000", water: "2040236000", earth: "2040241000", wind: "2040239000" };
const defaultHpRingWonder = 30;

function hpRingWonderValue(element) {
    const values = Object.values(summonAuraData[hpArcarumSummons[element]]?.sub ?? {}).flat()
        .filter(effect => effect.statName === MODS.hp && typeof effect.value === "number").map(effect => effect.value);
    return values.length ? Math.max(...values) : defaultHpRingWonder;
}

// The Arcarum summons whose sub aura gives elem amp, by element. The verifier's DMG Arcarum rings are mutual-highest with them.
const ampArcarumSummons = { fire: "2040244000", water: "2040243000", earth: "2040237000", wind: "2040245000", light: "2040242000", dark: "2040238000" };

// The elem amp that the equipped DMG Arcarum summon of an element gives its allies as a sub summon (0 if there is none).
function arcarumSummonAmp(element) {
    return activeSummonSkills(calcData.sSkills)
        .filter(s => s.summonId === ampArcarumSummons[element] && s.auraType === "sub" && s.statName === MODS.elem_dmg_amp)
        .reduce((sum, s) => sum + s.value, 0);
}

// Active summon skills with the enabled HP ring wonders: each ring is a stat of its own and replaces its HP Arcarum
// summon's sub aura HP.
function withHpRingWonders(sSkills) {
    const rings = typeof hpRingWonders === "function" ? hpRingWonders() : [];
    if (!rings.length) return sSkills;
    const replaced = new Set(rings.map(element => hpArcarumSummons[element]).filter(Boolean));
    return [
        ...sSkills.filter(s => !(replaced.has(s.summonId) && s.auraType === "sub" && s.statName === MODS.hp)),
        ...rings.map(element => ({ value: hpRingWonderValue(element), statName: MODS.hp, target: { element }, addedBy: `${element}-hp-ring`, frame: "wonder" }))
    ];
}

// While grid stats are shown, main and support summons without main aura data show a warning icon (on both s-main buttons).
// It sits in the top right, clear of the quick summon toggle (top left) and the uncap toggle (bottom right).
function updateSummonAuraWarning(summonSlot, summonID) {
    if (summonAuraTypes[summonSlot] !== "main") return;
    const missing = enableCalcs && !!summonID && !summonAuraData[summonID]?.main;
    document.querySelectorAll(`#${summonSlot}`).forEach(button => {
        let warn = button.querySelector(".summon-aura-warning");
        if (!missing) { warn?.remove(); return; }
        if (warn) return;
        warn = document.createElement("img");
        warn.classList.add("missing-skill-warning", "summon-aura-warning");
        warn.src = "./assets/warning.webp";
        warn.alt = warn.title = "Missing summon aura data";
        button.appendChild(warn);
    });
}

function addSummonAuraCalc(summonSlot, summonID, uncap) {
    if (!enableCalcs) return;
    updateSummonAuraWarning(summonSlot, summonID);
    calcData.sSkills = calcData.sSkills.filter(s => s.addedBy != summonSlot);
    // The support summon is excluded while grid stats assume Arcarum (see supportSummonExcluded in main.js).
    if (summonSlot === "s-support" && typeof supportSummonExcluded === "function" && supportSummonExcluded()) return;
    const auraType = summonAuraTypes[summonSlot];
    const levels = summonAuraData[summonID]?.[auraType];
    if (!levels) return;
    if (uncap == 6) uncap = teamData[`${summonSlot}Trans`] ?? "t5";
    const level = summonAuraLevel(levels, uncap ?? 0);
    if (level === undefined) return;
    const uncapRank = summonUncapLevels.indexOf(level);
    calcData.sSkills.push(...levels[level].filter(effect => matchesSource(effect, summonSlot)).map(effect => ({
        ...effect,
        // Only the highest HP boost from sub auras applies (e.g. Red Hare and The Devil).
        ...(auraType === "sub" && effect.statName === MODS.hp ? { mutualHighest: "summon sub hp", mutualHighestGroup: summonSlot } : {}),
        addedBy: summonSlot,
        summonId: String(summonID),
        auraType,
        uncapRank,
        frame: "summon"
    })));
}

// Main allies (char1–char3) apply "main" character passives and sub allies "sub" ones; both apply "any" ones.
const characterAllyTypes = { char1: "main", char2: "main", char3: "main", char4: "sub", char5: "sub", char6: "sub", char7: "sub", char8: "sub" };

// Adds the party bonuses of the character in a party slot (characterPassiveData) to calcData.cSkills, frame "character".
// Character uncaps use the summon uncap levels: 6★ is a transcendence stage (t1–t5).
function addCharacterPassiveCalc(charSlot, characterID, uncap, trans) {
    if (!enableCalcs) return;
    calcData.cSkills = calcData.cSkills.filter(s => s.addedBy !== charSlot);
    const passives = characterPassiveData[characterID];
    if (!passives) return;
    if (uncap == 6) uncap = trans ?? "t5";
    for (const allyType of [characterAllyTypes[charSlot], "any"]) {
        const levels = passives[allyType];
        if (!levels) continue;
        const level = summonAuraLevel(levels, uncap ?? 0);
        if (level === undefined) continue;
        calcData.cSkills.push(...levels[level].map(effect => ({ ...effect, addedBy: charSlot, frame: "character" })));
    }
}

const skillLevelsByUncap = { "0": 10, "3": 10, "4": 15, "5": 20, t1: 20, t2: 20, t3: 20, t4: 20, t5: 25 };
const elementNames = ["fire", "water", "earth", "wind", "light", "dark"];

// Omega and odious skill size from the Roman-numeral tier after the skill type.
function boostedSkillSize(skillType, tier) {
    if (skillType === "tyranny" && !tier) return "big";
    return { "II": "medium", "III": "big", "IV": "big ii" }[tier] ?? "small";
}

// Resolves the "<element>" and "<weapon type>" placeholders of a target from its source weapon; a placeholder without a
// value is kept.
function resolveTarget(target, { element, weaponType }) {
    if (!target || target === "all") return target;
    const resolved = { ...target };
    if (resolved.element === "<element>" && element) resolved.element = element;
    if (resolved.weapon === "<weapon type>" && weaponType) resolved.weapon = weaponType;
    return resolved;
}

// Stamps grid metadata on skill stats and resolves their "<element>" and "<weapon type>" targets.
function gridSkillStats(stats, weaponSlot, { element, weaponType, boost, statName } = {}) {
    return stats.map(stat => {
        const result = {
            ...stat,
            target: resolveTarget(stat.target, { element, weaponType }),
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
        push(weaponSkillData["dark opus"][`3:${selection}`]?.map(({ when, ...stat }) => when?.elementAura
            ? { ...stat, value: info => HasElementalAuraBoost(info, element) ? stat.value : 0 }
            : stat), { element });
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
                if (value !== undefined) skill.push({ value, statName: MODS.def, target: "all" });
            } else if (selection === "hp") {
                skill.push({ value: 10000, statName: MODS.hp_flat, target: { element: "<element>" } });
            } else if (selection === "amp") {
                skill.push({ value: 10, statName: MODS.null_amp, target: { element: "<element>" } });
            } else if (elementNames.includes(selection)) {
                skill.push({ value: 30, statName: `${selection} reduction`, target: { element: "<element>" } });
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
            target: upgraded ? { element: "<element>" } : { element: "<element>", mc: true },
            ...(mutualHighest ? { mutualHighest } : {})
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
        const slot = { First: 1, Second: 2, Third: 3, Fourth: 4 }[position];
        const stats = getSkillLevelStats(weaponSkillData.positional[`${position} ${family}`.toLowerCase()], skillLevel);
        push(stats?.map(stat => ({ ...stat, target: stat.target === "all" ? { slot } : { ...stat.target, slot } })), { element: optimusMods[boost].element.toLowerCase(), boost });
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
            statName: name => ({ [MODS.normal_might]: MODS.omega_might, [MODS.normal_enmity]: MODS.omega_enmity })[name] ?? name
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
    awk = weaponAwakeningKey(awk);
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
        target: resolveTarget(s.target, { element: weapon.element?.toLowerCase(), weaponType: weapon.type?.toLowerCase() }),
        addedBy: `${button.id}Awk`,
        sourceSlot: button.id,
        frame: "grid"
    })));
}
