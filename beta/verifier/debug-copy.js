// "Copy debug" (next to Settings): the current verifier test as compact JSON on the clipboard, and importDebug() in the
// browser console to restore it. Only inputs are copied: anything that follows from another input and constant data (the
// team's stats, the Grid column, Base ATK, EMP and awakening values, the calculated damage) is left out, and so are values
// at their defaults. The Grid Maker's part comes with its grid data (gridDebugData, verifierLink.js), so copying doesn't
// wait for a reply, which the clipboard permission of a click wouldn't survive.
//
// { v, slot, grid, inputs, observed, statuses, mods: { mod: [Grid, Passive, Buff] }, cap, customCap, customMods,
//   emps, settings: { rank, unmastered, mcEmp: { class, levels: { <bonus id>: 1–3 } }, wonders } }
// emps is the active character's EMP import, which is listed above the mod table and not part of mods.

const debugVersion = 1;
// Set while an import reloads the page, and the settings an import replaced.
const debugImportKey = "debug-import";
const debugBackupKey = "debug-import-backup";

const wonderKey = input => input.id.replace("-input", "").replace("-check", "");
const wonderInputs = () => [...document.querySelectorAll(".wonder-input")].filter(input => !input.disabled);
const debugRound = value => Math.round(value * 1e6) / 1e6;

// Without empty objects, arrays, strings and nulls.
function compactDebug(object) {
    return Object.fromEntries(Object.entries(object).filter(([, value]) =>
        value !== null && value !== undefined && value !== "" && !(typeof value === "object" && !Object.keys(value).length)));
}

function changedFromDefault(element) {
    if (element.type === "checkbox") return element.checked !== element.defaultChecked;
    if (element.tagName === "SELECT") {
        const options = [...element.options];
        return element.value !== (options.find(option => option.defaultSelected) ?? options[0])?.value;
    }
    return element.value !== element.defaultValue;
}

const inputValue = element => element.type === "checkbox" ? element.checked : element.value;

// The listed EMPs' import, or null.
function activeDebugEmps() {
    const data = appliedEmps?.data.filter(([, value, source]) => source !== "flat" && parseFloat(value) !== 0);
    return data?.length ? data : null;
}

function debugModTable() {
    const rows = {};
    for (const row of document.querySelectorAll("#mods-input-table .mod-row")) {
        const linked = row.classList.contains("grid-linked");
        if (row.id === MODS.grid_critical) {
            if (!linked && row.querySelector("input[type='checkbox']").checked) rows[row.id] = true;
            continue;
        }
        const values = [...row.querySelectorAll(".mod-value-input")].map(input => input.value);
        // The Grid column of a linked row is calculated.
        if (linked) values[0] = "";
        while (values.length && values.at(-1) === "") values.pop();
        if (values.length) rows[row.id] = values;
    }
    return rows;
}

function debugSettings(mcClass) {
    const preset = empSettings().presets.find(p => p.classes.includes(mcClass));
    // Only EMPs that are calculated and above 0.
    const levels = preset && Object.fromEntries(mcEmpGroups.flatMap(group => group.bonus_list)
        .filter(({ id, effect, bonus }) => effect && bonus[preset.levels[id]])
        .map(({ id }) => [id, preset.levels[id]]));
    return compactDebug({
        rank: playerRank() === maxPlayerRank ? null : playerRank(),
        unmastered: [...unmasteredClasses()],
        mcEmp: levels && Object.keys(levels).length ? { class: mcClass, levels } : null,
        wonders: Object.fromEntries(wonderInputs().filter(changedFromDefault).map(input => [wonderKey(input), inputValue(input)]))
    });
}

function verifierDebugData() {
    const grid = typeof gridData !== "undefined" ? gridData : null;
    const emps = activeDebugEmps();
    const classSelect = document.querySelector("#mc-class-select");
    const inputs = {};
    for (const element of document.querySelectorAll("input[id], select[id]")) {
        if (element.closest("#app-dialog, #settings-dialog, #char-emp-dialog") || element.id.startsWith("add-")) continue;
        if (element.disabled || element.readOnly) continue;
        if (element.id === "dmg-cap-select") continue;
        // EMPs can check the perpetuity ring, so with them unchecked has to be copied too.
        if (changedFromDefault(element) || (emps && element.id === "perp-ring-check")) inputs[element.id] = inputValue(element);
    }
    const mcClass = grid?.chars?.mc?.className ?? (classSelect.value !== "Non MC" ? classSelect.value : null);
    return compactDebug({
        v: debugVersion,
        slot: grid && activeSlot !== "mc" ? activeSlot : null,
        grid: grid?.debug,
        inputs,
        observed: document.querySelector("#observed-input").value.trim().replace(/\s+/g, " "),
        statuses: [...activeStatuses],
        mods: debugModTable(),
        // Found by the calculator in the other modes.
        cap: MODE === "verify" ? document.querySelector("#dmg-cap-select").selectedOptions[0]?.dataset.cap : null,
        customCap: MODE === "new" ? [...document.querySelectorAll(".custom-cap-info:is(input)")].map(input => input.value) : null,
        customMods: inputs["sub-table-select"] === "Custom" ? customModList : null,
        emps,
        settings: debugSettings(mcClass)
    });
}

// The stored settings an import replaces. Saved character EMPs are cleared, so none are applied on top of the imported ones.
function debugStorage({ rank, unmastered, mcEmp, wonders = {} } = {}) {
    const preset = mcEmp && { id: "debug", name: "Debug", levels: mcEmp.levels, classes: [mcEmp.class] };
    return {
        [playerRankStorageKey]: rank ? String(rank) : null,
        [unmasteredStorageKey]: unmastered ? JSON.stringify(unmastered) : null,
        [mcEmpStorageKey]: preset ? JSON.stringify({ presets: [preset], selected: preset.id }) : null,
        [charEmpStorageKey]: null,
        ...Object.fromEntries(wonderInputs().map(wonderKey)
            .map(key => [key, Object.hasOwn(wonders, key) ? JSON.stringify(wonders[key]) : null]))
    };
}

function writeDebugStorage(storage) {
    for (const [key, value] of Object.entries(storage)) {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    }
}

// Reloading starts from a clean verifier with the new settings; the rest is applied once the grid is in place.
function startDebugImport(data, storage) {
    writeDebugStorage(storage);
    sessionStorage.setItem(debugImportKey, JSON.stringify(data));
    location.reload();
}

// Run from the console with a copied debug code (the object itself or its text).
function importDebug(code) {
    const data = typeof code === "string" ? JSON.parse(code) : code;
    if (data?.v !== debugVersion) throw new Error(`Not a version ${debugVersion} debug code.`);
    const storage = debugStorage(data.settings);
    // The first backup is kept, so that importing again doesn't replace it with imported settings.
    if (localStorage.getItem(debugBackupKey) === null) {
        localStorage.setItem(debugBackupKey, JSON.stringify({
            data: verifierDebugData(),
            storage: Object.fromEntries(Object.keys(storage).map(key => [key, localStorage.getItem(key)]))
        }));
    }
    startDebugImport(data, storage);
    return "Importing… restoreDebugBackup() brings back your own team and settings.";
}

function restoreDebugBackup() {
    const backup = JSON.parse(localStorage.getItem(debugBackupKey) ?? "null");
    if (!backup) return "There is no imported debug code to undo.";
    localStorage.removeItem(debugBackupKey);
    startDebugImport(backup.data, backup.storage);
    return "Restoring…";
}

function applyDebugInput(id, value) {
    const element = document.getElementById(id);
    if (!element) return;
    if (element.type === "checkbox") element.checked = value;
    else element.value = value;
}

// The verifier's own state, on a freshly loaded page (with the grid already imported).
function applyDebugData(data) {
    const inputs = data.inputs ?? {};
    if (typeof activeSlot !== "undefined") activeSlot = data.slot ?? "mc";
    if (typeof applyActiveCharacter === "function") applyActiveCharacter();
    const char = typeof activeGridCharacter === "function" ? activeGridCharacter() : null;

    // These reset other inputs when they change, so they come first.
    applyDebugInput("mode-select", inputs["mode-select"] ?? document.querySelector("#mode-select").value);
    switchMode(false);
    if (inputs["dmg-type-select"] !== undefined) applyDebugInput("dmg-type-select", inputs["dmg-type-select"]);
    dmgTypeChange(false);
    if (inputs["mc-class-select"] !== undefined) applyDebugInput("mc-class-select", inputs["mc-class-select"]);
    classChange(false);

    if (data.emps) {
        removeAppliedEmps();
        if (char && !char.mc) {
            saveCharEmps(char.id, data.emps, char.name);
            applyEmpData(data.emps, empKey(char));
        }
        else {
            unsavedEmps[empSlot()] = data.emps;
            applyEmpData(data.emps);
        }
    }
    for (const [id, value] of Object.entries(inputs)) applyDebugInput(id, value);
    subTableChange(false);
    for (const [id, value] of Object.entries(inputs)) applyDebugInput(id, value);
    if (data.customMods) customModList = data.customMods;
    const elemSelect = document.querySelector("#ally-elem-select");
    elemSelect.dataset.value = elemSelect.value;

    for (const status of data.statuses ?? []) {
        applyDebugInput("add-status-col-select", status);
        statusSelectChanged();
    }
    for (const [mod, values] of Object.entries(data.mods ?? {})) {
        if (!modTableRow(mod)) addModsTableRow(mod, []);
        const row = modTableRow(mod);
        if (!row) continue;
        if (mod === MODS.grid_critical) {
            row.querySelector("input[type='checkbox']").checked = true;
            continue;
        }
        row.querySelectorAll(".mod-value-input").forEach((input, column) => {
            const value = values[column];
            if (value === undefined || value === "") return;
            // Passive values come on top of the ones the EMPs added.
            input.value = column === 1 && input.value !== "" ? debugRound(parseFloat(input.value) + parseFloat(value)) || "" : value;
        });
    }
    setupAddModRowSelect();

    document.querySelector("#observed-input").value = data.observed ?? "";
    document.querySelectorAll(".custom-cap-info:is(input)").forEach((input, i) => input.value = data.customCap?.[i] ?? "");
    const capSelect = document.querySelector("#dmg-cap-select");
    const cap = [...capSelect.options].find(option => option.dataset.cap === data.cap);
    if (cap) capSelect.value = cap.value;
    for (const id of ["base-atk-input", "dmg-mod-input"]) {
        const input = document.getElementById(id);
        input.classList.toggle("empty", input.value === "");
    }
    $(".chosen-select").trigger("chosen:updated");
    inputUpdated();
}

window.addEventListener("load", () => {
    const pending = JSON.parse(sessionStorage.getItem(debugImportKey) ?? "null");
    sessionStorage.removeItem(debugImportKey);
    if (pending && !gridMakerWindow) applyDebugData(pending);
    else if (pending) {
        // The Grid Maker's first grid data shows it is listening; it then imports the team and answers once its stats are sent.
        let requested = false;
        window.addEventListener("message", function listen(event) {
            if (event.source !== gridMakerWindow) return;
            if (event.data?.type === "grid-data" && !requested) {
                requested = true;
                sendToGridMaker({ type: "import-debug", grid: pending.grid ?? {} });
            }
            else if (event.data?.type === "debug-imported") {
                window.removeEventListener("message", listen);
                applyDebugData(pending);
                console.log("Debug code imported.");
            }
        });
    }

    const button = document.querySelector("#copy-debug-button");
    const label = button.textContent;
    let reset = null;
    button.addEventListener("click", async () => {
        // Drops repeated observed values from the box before copying. It splits on punctuation, so thousands separators go first.
        const observed = document.querySelector("#observed-input");
        observed.value = observed.value.replaceAll(",", "").trim();
        cleanObservedInputs();
        const text = JSON.stringify(verifierDebugData());
        try {
            await navigator.clipboard.writeText(text);
            button.textContent = "Copied!";
            clearTimeout(reset);
            reset = setTimeout(() => button.textContent = label, 1500);
        } catch (error) {
            console.error("Could not copy the debug data.", error, text);
            await showAppDialog({ title: "Copy Debug", message: "Could not write to the clipboard. The data is in the browser console.", cancel: false });
        }
    });
});
