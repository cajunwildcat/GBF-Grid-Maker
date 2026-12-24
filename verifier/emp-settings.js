// The settings dialog's tabs (MC EMP and Class mastery) and the MC EMP preset editor (mc-emps.js).

function setupSettingsTabs() {
    const tabs = [...document.querySelectorAll("#settings-tabs [role=tab]")];
    const select = tab => tabs.forEach(other => {
        const selected = other === tab;
        other.setAttribute("aria-selected", selected);
        other.tabIndex = selected ? 0 : -1;
        document.getElementById(other.getAttribute("aria-controls")).hidden = !selected;
    });
    tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(tab));
        tab.addEventListener("keydown", event => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (!step) return;
            event.preventDefault();
            const next = tabs[(i + step + tabs.length) % tabs.length];
            select(next);
            next.focus();
        });
    });
}

function makeElement(tag, properties = {}, ...children) {
    const element = Object.assign(document.createElement(tag), properties);
    element.append(...children);
    return element;
}

// The classes by row, in the order of the game's class list.
function empClassRows() {
    const rows = new Map();
    for (const [name, cls] of Object.entries(MCCLASS)) {
        if (!cls.row) continue;
        const group = masteryGroup(name, cls);
        if (!rows.has(group)) rows.set(group, []);
        rows.get(group).push(name);
    }
    const order = ["Row I", "Origin", "Row II", "Row III", "Row IV", "Row V", "EX I", "EX II"];
    return [...rows].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
}

// Rebuilds the preset controls, the selected preset's classes and its EMP levels.
function renderEmpSettings() {
    const { presets, selected } = empSettings();
    const preset = presets.find(p => p.id === selected);
    const select = document.querySelector("#emp-preset-select");
    select.replaceChildren(...presets.map(p => makeElement("option", { value: p.id, textContent: p.name })));
    select.value = selected ?? "";
    const nameInput = document.querySelector("#emp-preset-name");
    nameInput.value = preset?.name ?? "";
    select.disabled = nameInput.disabled = document.querySelector("#emp-remove-preset").disabled = !preset;
    document.querySelector("#emp-preset-editor").hidden = !preset;
    document.querySelector("#emp-no-preset").hidden = !!preset;
    renderEmpClasses();
    for (const input of document.querySelectorAll("#emp-groups select")) input.value = preset?.levels[input.dataset.bonusId] ?? 0;
}

function renderEmpClasses() {
    const { presets, selected } = empSettings();
    const preset = presets.find(p => p.id === selected);
    for (const checkbox of document.querySelectorAll("#emp-classes input[type=checkbox]")) {
        const name = checkbox.dataset.className;
        const owner = presets.find(p => p.classes.includes(name));
        checkbox.checked = !!preset && owner === preset;
        const other = owner && owner !== preset ? owner.name : "";
        checkbox.parentElement.classList.toggle("other-preset", !!other);
        checkbox.parentElement.title = other ? `Uses ${other}; checking it moves it to this preset` : "";
    }
}

function applyEmpClasses(classNames, applied) {
    setEmpPresetClasses(empSettings().selected, classNames, applied);
    renderEmpClasses();
    masteryChanged();
}

function setupEmpClasses() {
    const container = document.querySelector("#emp-classes");
    for (const [row, names] of empClassRows()) {
        const toggle = makeElement("button", { type: "button", className: "emp-row-toggle", textContent: row, title: `Check or uncheck all of ${row}` });
        toggle.addEventListener("click", () => {
            const { presets, selected } = empSettings();
            const classes = presets.find(p => p.id === selected)?.classes ?? [];
            applyEmpClasses(names, !names.every(name => classes.includes(name)));
        });
        const list = makeElement("div", {}, ...names.map(name => {
            const checkbox = makeElement("input", { type: "checkbox" });
            checkbox.dataset.className = name;
            checkbox.addEventListener("change", () => applyEmpClasses([name], checkbox.checked));
            return makeElement("label", { className: "emp-class" }, checkbox, ` ${name}`);
        }));
        container.append(toggle, list);
    }
}

// Sets every EMP of a group in the selected preset to 0 or to its max level.
function setEmpGroupLevels(group, max) {
    updateEmpPreset(empSettings().selected, preset => {
        for (const bonus of group.bonus_list) {
            if (max) preset.levels[bonus.id] = bonus.bonus.length - 1;
            else delete preset.levels[bonus.id];
        }
    });
    renderEmpSettings();
    masteryChanged();
}

// The groups in the left column (ATK, DEF, HP and healing); the rest are in the right, which keeps the two about as tall.
const empLeftGroups = new Set([1, 7, 8, 9]);

function setupEmpGroups() {
    const container = document.querySelector("#emp-groups");
    const columns = [makeElement("div", { className: "emp-column" }), makeElement("div", { className: "emp-column" })];
    container.append(...columns);
    for (const [index, group] of mcEmpGroups.entries()) {
        const fieldset = makeElement("fieldset");
        fieldset.setAttribute("aria-label", group.group_name);
        const actions = makeElement("span", { className: "emp-group-actions" }, ...[["All 0", false], ["All max", true]].map(([text, max]) => {
            const button = makeElement("button", { type: "button", textContent: text });
            button.setAttribute("aria-label", `${group.group_name}: set all to ${max ? "max" : "0"}`);
            button.addEventListener("click", () => setEmpGroupLevels(group, max));
            return button;
        }));
        fieldset.append(makeElement("legend", {},
            makeElement("span", { textContent: group.group_name }),
            makeElement("span", { className: "emp-legend-line" }),
            actions));
        for (const bonus of group.bonus_list) {
            const rank = bonus.need_user_rank ? ` (rank ${bonus.need_user_rank})` : "";
            const input = makeElement("select", {}, ...bonus.bonus.map((value, level) => makeElement("option", { value: level, textContent: level })));
            input.dataset.bonusId = bonus.id;
            input.setAttribute("aria-label", `${bonus.name} level`);
            input.addEventListener("change", () => {
                updateEmpPreset(empSettings().selected, preset => {
                    if (input.value === "0") delete preset.levels[bonus.id];
                    else preset.levels[bonus.id] = Number(input.value);
                });
                masteryChanged();
            });
            fieldset.append(makeElement("label", { className: "emp-bonus", title: `${bonus.name}${rank}` },
                makeElement("img", { src: `./assets/emp/emp ${bonus.id}.webp`, alt: bonus.name, loading: "lazy" }), input));
        }
        // The game's order, for when the two columns merge into one (style.css).
        fieldset.style.order = index;
        columns[empLeftGroups.has(group.group_id) ? 0 : 1].appendChild(fieldset);
    }
}

function setupEmpSettings() {
    setupSettingsTabs();
    setupEmpClasses();
    setupEmpGroups();
    const changed = () => {
        renderEmpSettings();
        masteryChanged();
    };
    document.querySelector("#emp-add-preset").addEventListener("click", () => {
        addEmpPreset();
        changed();
    });
    document.querySelector("#emp-remove-preset").addEventListener("click", () => {
        const { presets, selected } = empSettings();
        const preset = presets.find(p => p.id === selected);
        if (!preset || !confirm(`Delete the EMP preset "${preset.name}"?`)) return;
        removeEmpPreset(selected);
        changed();
    });
    document.querySelector("#emp-preset-select").addEventListener("change", event => {
        saveEmpSettings({ ...empSettings(), selected: event.target.value });
        renderEmpSettings();
    });
    document.querySelector("#emp-preset-name").addEventListener("input", event => {
        const { selected } = empSettings();
        updateEmpPreset(selected, preset => preset.name = event.target.value);
        document.querySelector("#emp-preset-select").selectedOptions[0].textContent = event.target.value;
    });
    renderEmpSettings();
}
