// Links the verifier popout to the Grid Maker that opened it (verifierLink.js). The Grid Maker sends the calculated stats
// and base ATK/HP of each main ally; the active character's stats fill the Grid column of the mod table and set the
// element, class, awakening and Base ATK; its HP is shown, and HP, turn and bonus ATK are set in the Grid Maker. Rows with Grid values can't be removed and their Grid values can't be edited.

// Every mod the mod table can show, before any rows are added.
const gridLinkableMods = new Set(allowedMods);
// Grid stats that the damage calculator counts as another mod. Arcarum-only stats are 0 outside Arcarum.
const gridModAliases = {
    [MODS.dmg_cap_arc]: MODS.dmg_cap,
    [MODS.ca_dmg_amp_arc]: MODS.ca_dmg_amp,
    [MODS.na_dmg_amp_arc]: MODS.na_dmg_amp,
    [MODS.skill_dmg_amp_arc]: MODS.skill_dmg_amp
};
const gridSlotLabels = { mc: "MC", char1: "Char 1", char2: "Char 2", char3: "Char 3" };

// The Grid Maker window: the opener of this popup, or the page embedding it in a frame.
const gridMakerWindow = window.opener ?? (window.parent !== window ? window.parent : null);
let gridData = null;
let activeSlot = "mc";

// Mod table values from a character's calculated grid stats. Grid critical (100% crit, as a checkbox) applies when the
// crit rate stats, or separately the crit (sp) stats, reach 100.
function gridModValues(stats) {
    const mods = {};
    const sum = statName => stats.filter(stat => stat.statName === statName).reduce((total, stat) => total + stat.value, 0);
    for (const { statName, value } of stats) {
        const mod = gridModAliases[statName] ?? statName;
        if (!gridLinkableMods.has(mod) || mod === MODS.grid_critical) continue;
        mods[mod] = (mods[mod] ?? 0) + value;
    }
    for (const mod of Object.keys(mods)) {
        // Values keep every decimal (HP-based stats such as enmity need them); only floating point noise next to a whole
        // number, such as 19.99999999999, is snapped to it.
        if (Math.abs(mods[mod] - Math.round(mods[mod])) < 1e-9) mods[mod] = Math.round(mods[mod]);
        if (mods[mod] === 0) delete mods[mod];
    }
    return { mods, gridCritical: sum(MODS.crit_rate) >= 100 || sum(MODS.crit_rate_sp) >= 100 };
}

// A character's stats with the MC's EMP elemental ATK taken for the verifier's damage element instead of their own.
function statsForDmgElement(char) {
    if (!char.empElemAtk) return char.stats;
    const selected = document.querySelector("#ally-dmg-elem-select").value;
    const element = (selected === "Ally Elem" ? char.element ?? "" : selected).toLowerCase();
    const stats = char.stats.filter(stat => !(stat.frame === "emp" && stat.statName === MODS.elem_atk));
    const value = char.empElemAtk[element];
    return value ? [...stats, { statName: MODS.elem_atk, value, frame: "emp" }] : stats;
}

function modTableRow(mod) {
    return [...document.querySelectorAll("#mods-input-table .mod-row")].find(row => row.id === mod);
}

// A row whose mod the grid no longer has: its Grid value is cleared, and it is removed unless other columns have values.
function unlinkModRow(row) {
    row.classList.remove("grid-linked");
    const inputs = [...row.querySelectorAll(".mod-value-input")];
    if (inputs.length) {
        inputs[0].value = "";
        inputs[0].readOnly = false;
        inputs[0].removeAttribute("title");
    }
    if (inputs.every(input => input.value === "")) {
        row.remove();
        allowedMods.add(row.id);
    }
}

function linkModRow(mod, value) {
    let row = modTableRow(mod);
    if (!row) {
        addModsTableRow(mod, []);
        row = modTableRow(mod);
    }
    if (!row) return;
    row.classList.add("grid-linked");
    if (mod === MODS.grid_critical) {
        const checkbox = row.querySelector("input[type='checkbox']");
        checkbox.checked = true;
        checkbox.disabled = true;
        return;
    }
    const input = row.querySelector(".mod-value-input");
    input.value = value;
    input.readOnly = true;
    input.title = "Calculated by the Grid Maker";
}

function applyGridMods({ mods, gridCritical }) {
    const linked = new Set([...Object.keys(mods), ...(gridCritical ? [MODS.grid_critical] : [])]);
    document.querySelectorAll("#mods-input-table .mod-row.grid-linked").forEach(row => {
        if (linked.has(row.id)) return;
        if (row.id === MODS.grid_critical) {
            row.remove();
            allowedMods.add(row.id);
        }
        else unlinkModRow(row);
    });
    Object.entries(mods).forEach(([mod, value]) => linkModRow(mod, value));
    if (gridCritical) linkModRow(MODS.grid_critical);
    setupAddModRowSelect();
}

function activeGridCharacter() {
    return gridData?.chars?.[activeSlot] ?? null;
}

// Base ATK: the Grid Maker's base ATK, which includes its bonus ATK, the MC's rank and mastery and characters'
// awakenings.
function updateBaseAtk() {
    const char = activeGridCharacter();
    const input = document.querySelector("#base-atk-input");
    input.value = char?.base ? char.base.baseAtk : "";
    // Calculated, so locked like the Grid column; typed in only when no grid character provides it.
    input.readOnly = !!char?.base;
    input.title = input.readOnly ? "Calculated by the Grid Maker, with its bonus ATK" : "";
    input.classList.toggle("empty", input.value === "");
}

function renderActiveCharButtons() {
    const group = document.querySelector("#active-char-buttons");
    group.replaceChildren(...Object.keys(gridSlotLabels).map(slot => {
        const char = gridData?.chars?.[slot];
        const button = document.createElement("button");
        button.type = "button";
        // " (…)" names a seasonal or other version, which is left off.
        button.textContent = char ? `${gridSlotLabels[slot]}: ${char.name.split(" (")[0]}` : gridSlotLabels[slot];
        button.disabled = !char;
        button.classList.toggle("active", slot === activeSlot);
        button.setAttribute("aria-pressed", slot === activeSlot);
        button.onclick = () => {
            activeSlot = slot;
            applyActiveCharacter();
        };
        return button;
    }));
}

// The active character's current and max HP and HP %, from the Grid Maker's grid stats table.
function renderActiveCharHp(char) {
    const line = document.querySelector("#active-char-hp");
    line.textContent = char?.maxHp == null ? ""
        : `Current HP ${formatNum(char.currentHp)} · Max HP ${formatNum(char.maxHp)} · HP ${formatNum(Math.round(char.currentHp / char.maxHp * 10000) / 100)}%`;
}

function renderActiveCharSummary(char) {
    const summary = document.querySelector("#active-char-summary");
    if (!char) {
        summary.textContent = gridData ? "Choose a character in the Grid Maker's party." : "";
        return;
    }
    // ATK and HP are in the Grid Maker's grid stats table.
    const stat = statName => char.stats.filter(s => s.statName === statName).reduce((total, s) => total + s.value, 0);
    summary.textContent = `DA ${formatNum(stat(MODS.da))}% · TA ${formatNum(stat(MODS.ta))}% · Crit ${formatNum(stat(MODS.crit_rate))}%`;
}

// EMPs are saved for, and applied to, grid characters other than the MC (whose EMPs are presets in the settings).
function empCharacter() {
    const char = activeGridCharacter();
    return char && !char.mc && char.id ? char : null;
}

// The slot is part of the key: ring stamina and enmity follow the HP of the slot it was applied for.
const empKey = char => `${char.slot}:${char.id}`;

// Saves an import for the active grid character, if there is one to save it for.
function rememberCharEmps(data) {
    const char = empCharacter();
    if (!char) return false;
    saveCharEmps(char.id, data, char.name);
    appliedEmps.key = empKey(char);
    return true;
}

// Swaps in the EMPs of the character who became active.
function syncSavedEmps() {
    const char = empCharacter();
    const key = char ? empKey(char) : activeSlot;
    if (appliedEmps?.key === key) return;
    removeAppliedEmps();
    const data = char ? savedCharEmps(char.id) : unsavedEmps[activeSlot];
    if (data) applyEmpData(data, key);
}

function applyActiveCharacter() {
    if (!gridData?.chars?.[activeSlot]) activeSlot = Object.keys(gridSlotLabels).find(slot => gridData?.chars?.[slot]) ?? "mc";
    renderActiveCharButtons();
    const char = activeGridCharacter();
    renderActiveCharSummary(char);
    renderActiveCharHp(char);
    const elemSelect = document.querySelector("#ally-elem-select");
    const classSelect = document.querySelector("#mc-class-select");
    const awkSelect = document.querySelector("#char-awk-select");
    elemSelect.disabled = classSelect.disabled = awkSelect.disabled = !!char;
    if (char) {
        if ([...elemSelect.options].some(option => option.value === char.element)) elemSelect.value = char.element;
        else elemSelect.disabled = false;
        if (!char.mc) classSelect.value = "Non MC";
        else if (MCCLASS[char.className]) classSelect.value = char.className;
        else classSelect.disabled = false;
        if (!char.mc && [...awkSelect.options].some(option => option.value === char.awakening)) awkSelect.value = char.awakening;
    }
    $(classSelect).trigger("chosen:updated");
    classChange(false);
    updateBaseAtk();
    applyGridMods(char ? gridModValues(statsForDmgElement(char)) : { mods: {}, gridCritical: false });
    syncSavedEmps();
    renderImportedEmps();
    inputUpdated();
}

function sendToGridMaker(message) {
    if (gridMakerWindow && !gridMakerWindow.closed) gridMakerWindow.postMessage(message, "*");
}

// Flat ATK and HP from an EMP import ({ ATK, HP }, a missing one resets to 0) replace the active grid character's bonus ATK
// and HP in the Grid Maker's stats table.
function applyImportedBonusStats({ ATK: atk = 0, HP: hp = 0 }) {
    if (activeGridCharacter()) {
        sendToGridMaker({ type: "set-bonus-atk", slot: activeSlot, atk });
        sendToGridMaker({ type: "set-bonus-hp", slot: activeSlot, hp });
    }
    updateBaseAtk();
}

window.addEventListener("message", event => {
    if (!gridMakerWindow || event.source !== gridMakerWindow || event.data?.type !== "grid-data") return;
    gridData = event.data.data;
    document.querySelector("#grid-link-status").textContent = "Linked to the Grid Maker. Its calculated stats fill the Grid column.";
    applyActiveCharacter();
});

window.addEventListener("load", () => {
    const status = document.querySelector("#grid-link-status");
    if (!gridMakerWindow) status.textContent = "Open this page with the Grid Maker's Verifier button to link it to a grid.";
    document.querySelector("#ally-dmg-elem-select").addEventListener("change", applyActiveCharacter);
    applyActiveCharacter();
    sendToGridMaker({ type: "verifier-ready" });
});

window.addEventListener("pagehide", () => sendToGridMaker({ type: "verifier-closed" }));
