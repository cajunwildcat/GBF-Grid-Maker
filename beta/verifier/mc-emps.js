// The MC's Extended Mastery Perks (EMPs), shared by the verifier's settings (emp-settings.js) and the Grid Maker, which
// also loads this file. mcEmpGroups follows the game's data: groups of bonuses with its ids, names, values by level (0–3),
// required player rank and element (attribute). The icons are assets/emp/emp <id>.webp. effect is what the Grid Maker does
// with a bonus:
//   "atk", "hp": flat MC ATK and HP. "partyHp": flat HP for every ally.
//   "elemAtk": the MC's elemental ATK for damage of that element, whatever the MC's own element. "reduction": their damage
//     reduction for that element.
//   "wpn1", "wpn2", "wpn12": added to the MC's specialty ATK modifier for their class's first, second or both weapon types.
//   a MODS key: added to the MC's sources of that mod.
// Bonuses without an effect aren't calculated. That includes Critical Hit: it is a random crit that doesn't add to grid
// crit rate, and the verifier doesn't calculate random crits. Overdrive Curbed (mode bar), Dodge Rate, EXP and RP,
// Debuff Success and Heal are also left out.
// Characters' imported EMPs (the bookmarklet's [name, value, source] entries; flat ATK and HP add where they are from), by character ID: the verifier saves them on
// import and applies them again whenever the character is in the party (grid-link.js), and the Grid Maker restores their flat
// ATK and HP (main.js).
const charEmpStorageKey = "char-emps";

function allCharEmps() {
    try {
        return JSON.parse(globalThis.localStorage?.getItem(charEmpStorageKey) ?? "null") ?? {};
    } catch {
        return {};
    }
}

// Each entry is { name, data } (the first version saved the data alone).
function savedCharEmps(id) {
    const entry = id ? allCharEmps()[id] : null;
    const data = Array.isArray(entry) ? entry : entry?.data;
    return Array.isArray(data) ? data : null;
}

function savedCharEmpName(id) {
    return allCharEmps()[id]?.name ?? null;
}

function saveCharEmps(id, data, name) {
    globalThis.localStorage?.setItem(charEmpStorageKey, JSON.stringify({ ...allCharEmps(), [id]: { name, data } }));
}

function removeCharEmps(id) {
    const emps = allCharEmps();
    delete emps[id];
    globalThis.localStorage?.setItem(charEmpStorageKey, JSON.stringify(emps));
}

// The flat ATK and HP of an EMP import (EMPs, rings, Domain and Radiance, listed separately); 0 when it has none.
function flatEmpBonuses(data) {
    const flat = { ATK: 0, HP: 0 };
    for (const [name, value, source] of data) {
        const number = parseFloat(value);
        if (source === "flat" && Object.hasOwn(flat, name) && Number.isFinite(number)) flat[name] += number;
    }
    return flat;
}

const empElements = ["", "fire", "water", "earth", "wind", "light", "dark"];

const mcEmpGroups = (() => {
    const bonus = (id, name, effect = null, rank = 0, values = [0, 1, 3, 5], attribute = 0) =>
        ({ id, name, effect, need_user_rank: rank, bonus: values, attribute });
    // Three tiers of one bonus per element, in the game's order (all tiers of an element together).
    const elemental = (ids, label, effect, ranks) => ids.flatMap((tiers, i) => tiers.map((id, tier) => {
        const element = empElements[i + 1];
        const name = `${element[0].toUpperCase()}${element.slice(1)} ${label}${["", " II", " III"][tier]}`;
        return bonus(id, name, effect, ranks[tier], [0, 1, 3, 5], i + 1);
    }));
    const hp = [0, 300, 600, 1000];
    return [
        [1, "ATK / Elemental ATK", [
            bonus(1, "ATK", "atk", 0, [0, 500, 1500, 3000]),
            ...elemental([[9, 67, 106], [10, 68, 107], [11, 69, 108], [12, 70, 109], [13, 71, 110], [14, 72, 111]], "ATK", "elemAtk", [0, 205, 405])
        ]],
        [2, "Skills / C.A. / Chain Burst", [
            bonus(5, "Skill DMG", "skill_dmg"),
            bonus(32, "Skill DMG II", "skill_dmg", 160),
            bonus(21, "C.A. DMG", "passive_ca_dmg"),
            bonus(35, "C.A. DMG II", "passive_ca_dmg", 170),
            bonus(41, "C.A. DMG III", "passive_ca_dmg", 190),
            bonus(91, "C.A. DMG IV", "passive_ca_dmg", 290, [0, 2, 4, 8]),
            bonus(37, "Chain Burst DMG", "cb_dmg", 175),
            bonus(74, "Chain Burst DMG II", "cb_dmg", 215)
        ]],
        [3, "DMG Cap", [
            bonus(36, "DMG Cap", "dmg_cap", 170, [0, 3, 6, 10]),
            bonus(39, "DMG Cap II", "dmg_cap", 195),
            bonus(118, "Normal Attack DMG Cap", "na_dmg_cap", 425, [0, 1, 2, 3]),
            bonus(84, "Skill DMG Cap", "skill_dmg_cap", 230, [0, 3, 5, 10]),
            bonus(89, "Skill DMG Cap II", "skill_dmg_cap", 275),
            bonus(85, "Chain Burst DMG Cap", "cb_dmg_cap", 240),
            bonus(105, "Chain Burst DMG Cap II", "cb_dmg_cap", 375)
        ]],
        [4, "Specialty Wpn ATK", [
            bonus(22, "Specialty WPN 1 DMG", "wpn1"),
            bonus(30, "Specialty WPN 1 DMG II", "wpn1", 160),
            bonus(64, "Specialty WPN 1 DMG III", "wpn1", 200),
            bonus(23, "Specialty WPN 2 DMG", "wpn2"),
            bonus(31, "Specialty WPN 2 DMG II", "wpn2", 160),
            bonus(65, "Specialty WPN 2 DMG III", "wpn2", 200),
            bonus(83, "Specialty WPN 1 DMG and WPN 2 DMG", "wpn12", 250),
            bonus(97, "Specialty WPN 1 DMG and WPN 2 DMG II", "wpn12", 305)
        ]],
        [5, "Multiattack Rate / Debuff Success Rate", [
            bonus(24, "Double Attack", "da"),
            bonus(33, "Double Attack II", "da", 165),
            bonus(102, "Double Attack III", "da", 350),
            bonus(34, "Triple Attack", "ta", 165),
            bonus(88, "Triple Attack II", "ta", 265),
            bonus(8, "Debuff Success"),
            bonus(92, "Debuff Success II", null, 300, [0, 2, 4, 8])
        ]],
        [6, "Critical Hit Rate", [
            bonus(27, "Critical Hit", null, 151),
            bonus(38, "Critical Hit II", null, 180),
            bonus(99, "Critical Hit III", null, 325)
        ]],
        [7, "DEF / Elemental Reduction", [
            bonus(2, "DEF", "def"),
            bonus(29, "DEF II", "def", 155),
            bonus(81, "DEF III", "def", 225),
            bonus(98, "DEF IV", "def", 315),
            ...elemental([[15, 75, 112], [16, 76, 113], [17, 77, 114], [18, 78, 115], [19, 79, 116], [20, 80, 117]], "Resistance", "reduction", [0, 220, 415])
        ]],
        [8, "HP", [
            bonus(3, "HP", "hp", 0, hp),
            bonus(103, "HP II", "hp", 355, hp),
            bonus(28, "Total Party HP", "partyHp", 155, hp),
            bonus(40, "Total Party HP II", "partyHp", 185, hp),
            bonus(73, "Total Party HP III", "partyHp", 210, hp)
        ]],
        [9, "Healing Specs / Debuff Resistance", [
            bonus(4, "Heal"),
            bonus(90, "Heal II", null, 280, [0, 5, 10, 15]),
            bonus(101, "Heal III", null, 340, [0, 5, 10, 15]),
            bonus(7, "Debuff Resistance", "debuff_res"),
            bonus(104, "Debuff Resistance II", "debuff_res", 365)
        ]],
        [11, "Miscellaneous", [
            bonus(6, "Overdrive Curbed"),
            bonus(59, "Dodge Rate", null, 176, [0, 1, 2, 3]),
            bonus(87, "EXP and RP", null, 255),
            bonus(100, "EXP and RP II", null, 330)
        ]]
    ].map(([group_id, group_name, bonus_list]) => ({ group_id, group_name, bonus_list }));
})();

// EMP presets are saved in localStorage: { presets: [{ id, name, levels: { <bonus id>: 1–3 }, classes: [name] }], selected }.
// A class belongs to at most one preset; selected is the preset the settings dialog shows. Before anything is saved there
// is one empty default preset, which applies to no class; once every preset is deleted there are none.
const mcEmpStorageKey = "mc-emp-presets";
const empStorage = typeof localStorage === "undefined" ? null : localStorage;

function empSettings() {
    let saved = null;
    try {
        saved = JSON.parse(empStorage?.getItem(mcEmpStorageKey) ?? "null");
    } catch { }
    const presets = (Array.isArray(saved?.presets) ? saved.presets : [{ id: "default", name: "Default" }]).filter(p => p && typeof p.id === "string")
        .map(p => ({ id: p.id, name: String(p.name ?? ""), levels: { ...p.levels }, classes: Array.isArray(p.classes) ? p.classes : [] }));
    const selected = presets.some(p => p.id === saved?.selected) ? saved.selected : presets[0]?.id ?? null;
    return { presets, selected };
}

function saveEmpSettings(settings) {
    empStorage?.setItem(mcEmpStorageKey, JSON.stringify(settings));
}

// Adds a preset with every EMP at 0 and no classes, and selects it.
function addEmpPreset() {
    const settings = empSettings();
    let number = settings.presets.length + 1;
    while (settings.presets.some(p => p.name === `Preset ${number}`)) number++;
    const preset = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, name: `Preset ${number}`, levels: {}, classes: [] };
    settings.presets.push(preset);
    settings.selected = preset.id;
    saveEmpSettings(settings);
    return preset;
}

function removeEmpPreset(id) {
    const settings = empSettings();
    const index = settings.presets.findIndex(p => p.id === id);
    if (index < 0) return;
    settings.presets.splice(index, 1);
    if (settings.selected === id) settings.selected = settings.presets[Math.max(0, index - 1)]?.id ?? null;
    saveEmpSettings(settings);
}

// Changes one preset with update(preset).
function updateEmpPreset(id, update) {
    const settings = empSettings();
    const preset = settings.presets.find(p => p.id === id);
    if (!preset) return;
    update(preset);
    saveEmpSettings(settings);
}

// Applies a preset to classes (moving them from any other preset) or removes it from them.
function setEmpPresetClasses(id, classNames, applied) {
    const settings = empSettings();
    for (const preset of settings.presets) {
        const own = preset.id === id;
        if (!own && !applied) continue;
        preset.classes = preset.classes.filter(name => !classNames.includes(name));
        if (own && applied) preset.classes.push(...classNames);
    }
    saveEmpSettings(settings);
}

// The summed EMPs of the preset applied to an MC class; without one, every EMP counts as 0.
//   atk, hp, partyHp: flat. wpn1, wpn2: specialty ATK percentages for the class's first and second weapon types.
//   elemAtk, reduction: percentages by element. mods: percentages by MODS key.
function mcEmpBonuses(mcClass) {
    const totals = { atk: 0, hp: 0, partyHp: 0, wpn1: 0, wpn2: 0, elemAtk: {}, reduction: {}, mods: {} };
    const preset = empSettings().presets.find(p => p.classes.includes(mcClass));
    if (!preset) return totals;
    for (const { id, effect, bonus, attribute } of mcEmpGroups.flatMap(group => group.bonus_list)) {
        const value = bonus[preset.levels[id]] ?? 0;
        if (!value || !effect) continue;
        if (effect === "elemAtk" || effect === "reduction") {
            const element = empElements[attribute];
            totals[effect][element] = (totals[effect][element] ?? 0) + value;
        }
        else if (effect === "wpn12") {
            totals.wpn1 += value;
            totals.wpn2 += value;
        }
        else if (effect in totals) totals[effect] += value;
        else totals.mods[MODS[effect]] = (totals.mods[MODS[effect]] ?? 0) + value;
    }
    return totals;
}

// The mods an MC of mcClass gets from their EMPs, with the elemental ATK for damage of element (lowercase).
function mcEmpMods(mcClass, element = null) {
    const { mods, elemAtk, reduction } = mcEmpBonuses(mcClass);
    const result = { ...mods };
    if (elemAtk[element]) result[MODS.elem_atk] = elemAtk[element];
    for (const [type, value] of Object.entries(reduction)) result[MODS[`${type}_reduction`]] = value;
    return result;
}

// The MC's specialty ATK percentages by weapon type (lowercase), for a class with these specialties.
function mcEmpSpecialty(mcClass, specialties) {
    const { wpn1, wpn2 } = mcEmpBonuses(mcClass);
    const result = {};
    [wpn1, wpn2].forEach((value, i) => {
        const type = specialties[i]?.toLowerCase();
        if (type && value) result[type] = (result[type] ?? 0) + value;
    });
    return result;
}
