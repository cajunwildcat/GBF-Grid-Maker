// Links the verifier popout to the Grid Maker that opened it (verifierLink.js). The Grid Maker sends the calculated stats
// and base ATK/HP of each main ally; the active character's stats fill the Grid column of the mod table and set the
// element, class, awakening and Base ATK. Rows with Grid values can't be removed and their Grid values can't be edited.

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
        // Rounding hides floating point noise such as 19.999999999.
        mods[mod] = Math.round(mods[mod] * 1e6) / 1e6;
        if (mods[mod] === 0) delete mods[mod];
    }
    return { mods, gridCritical: sum(MODS.crit_rate) >= 100 || sum(MODS.crit_rate_sp) >= 100 };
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

function updateBaseAtk() {
    const char = activeGridCharacter();
    const input = document.querySelector("#base-atk-input");
    const extra = Number.parseFloat(document.querySelector("#extra-atk-input").value) || 0;
    input.value = char?.base ? char.base.baseAtk + extra : "";
    input.classList.toggle("empty", input.value === "");
}

function renderActiveCharButtons() {
    const group = document.querySelector("#active-char-buttons");
    group.replaceChildren(...Object.keys(gridSlotLabels).map(slot => {
        const char = gridData?.chars?.[slot];
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = char ? `${gridSlotLabels[slot]}: ${char.name}` : gridSlotLabels[slot];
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

function renderActiveCharSummary(char) {
    const summary = document.querySelector("#active-char-summary");
    if (!char) {
        summary.textContent = gridData ? "Choose a character in the Grid Maker's party." : "";
        return;
    }
    const stat = statName => char.stats.filter(s => s.statName === statName).reduce((total, s) => total + s.value, 0);
    const base = char.base;
    const parts = [];
    if (base) {
        const atkSources = [
            !char.mc && `character ${formatNum(base.atk)}`,
            `weapons ${formatNum(base.weaponAtk)}`,
            `summons ${formatNum(base.summonAtk)}`,
            char.mc && `rank ${formatNum(base.rankAtk)}`
        ].filter(Boolean).join(" + ");
        parts.push(`Displayed ATK ${formatNum(base.baseAtk)} (${atkSources})`);
        parts.push(`Max HP ${formatNum(char.maxHp)} (base ${formatNum(base.baseHp)})`);
    }
    parts.push(`DA ${formatNum(stat(MODS.da))}% · TA ${formatNum(stat(MODS.ta))}% · Crit ${formatNum(stat(MODS.crit_rate))}%`);
    summary.textContent = parts.join(" | ");
}

// Sets an input's value unless the user is typing in it.
function setUnfocusedValue(selector, value) {
    const input = document.querySelector(selector);
    if (document.activeElement !== input) input.value = value;
}

function applyActiveCharacter() {
    if (!gridData?.chars?.[activeSlot]) activeSlot = Object.keys(gridSlotLabels).find(slot => gridData?.chars?.[slot]) ?? "mc";
    renderActiveCharButtons();
    const char = activeGridCharacter();
    renderActiveCharSummary(char);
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
        setUnfocusedValue("#grid-hp-input", char.hpPercent);
    }
    $(classSelect).trigger("chosen:updated");
    classChange(false);
    setUnfocusedValue("#grid-turn-input", gridData?.turn ?? 1);
    updateBaseAtk();
    applyGridMods(char ? gridModValues(char.stats) : { mods: {}, gridCritical: false });
    inputUpdated();
}

function sendToGridMaker(message) {
    if (gridMakerWindow && !gridMakerWindow.closed) gridMakerWindow.postMessage(message, "*");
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
    document.querySelector("#extra-atk-input").addEventListener("input", () => {
        updateBaseAtk();
        inputUpdated();
    });
    document.querySelector("#grid-hp-input").addEventListener("input", event => {
        const hp = event.target.valueAsNumber;
        if (Number.isFinite(hp) && hp >= 0 && hp <= 100) sendToGridMaker({ type: "set-hp", slot: activeSlot, hp });
    });
    document.querySelector("#grid-turn-input").addEventListener("input", event => {
        const turn = event.target.valueAsNumber;
        if (Number.isSafeInteger(turn) && turn >= 1) sendToGridMaker({ type: "set-turn", turn });
    });
    applyActiveCharacter();
    sendToGridMaker({ type: "verifier-ready" });
});

window.addEventListener("pagehide", () => sendToGridMaker({ type: "verifier-closed" }));
