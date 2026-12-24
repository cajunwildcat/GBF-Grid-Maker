// The "Char EMP" popup (next to Settings): every character with saved EMPs (mc-emps.js), each expanding to their bonuses by
// source, with a button that deletes their saved data. The listed EMPs stay until another character is chosen.

// Sources in the bookmarklet's entries, in the order listed. Older bookmarklets gave one total flat ATK and HP without one.
const charEmpCategories = [
    { label: "EMP", sources: ["emp"] },
    { label: "Ring", sources: ["ring"] },
    { label: "Earring", sources: ["earring"] },
    { label: "Domain / Radiance", sources: ["domain", "radiance"] },
    { label: "Total flat ATK / HP (older bookmarklet)", sources: ["total"] }
];

// The bonuses of an EMP import as text, grouped by category: [[label, [bonus, …]], …], without empty categories. Lists what
// an import applies. With current, Stamina and Enmity levels are followed by the percentage they give now.
function charEmpBonuses(data, current = false) {
    const bonuses = new Map(charEmpCategories.map(category => [category.label, []]));
    const add = (source, text) => {
        const category = charEmpCategories.find(c => c.sources.includes(source));
        if (category) bonuses.get(category.label).push(text);
    };
    for (const [name, value, source, flatSource] of data) {
        if (source === "perp-ring") {
            if (value === true) add("ring", "Perpetuity ring");
            continue;
        }
        const number = parseFloat(value);
        if (!number) continue;
        if (source === "flat") add(flatSource ?? "total", `${formatNum(number)} ${name}`);
        else if (EMPMap[name]) {
            // Stamina and Enmity are levels, not percentages.
            if (ringHpFormulas[EMPMap[name]]) {
                const value = current ? ` (${formatNum(empLevelValue(EMPMap[name], number, source))}%)` : "";
                add(source, `${name} Lv${formatNum(number)}${value}`);
            }
            else add(source, `${formatNum(number)}${flatModValues.includes(EMPMap[name]) ? "" : "%"} ${name}`);
        }
    }
    return [...bonuses].filter(([, list]) => list.length);
}

function renderCharEmps() {
    const list = document.querySelector("#char-emp-list");
    // Entries saved without a name take it from the grid, if the character is in it.
    const gridName = id => Object.values((typeof gridData !== "undefined" && gridData?.chars) || {}).find(char => char?.id === id)?.name;
    const characters = Object.keys(allCharEmps()).filter(savedCharEmps)
        .map(id => ({ id, name: savedCharEmpName(id) ?? gridName(id) ?? id }))
        .sort((a, b) => a.name.localeCompare(b.name));
    document.querySelector("#char-emp-empty").hidden = characters.length > 0;
    list.replaceChildren(...characters.map(({ id, name }) => {
        const item = document.createElement("li");
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = name;
        details.appendChild(summary);
        for (const [label, bonuses] of charEmpBonuses(savedCharEmps(id))) {
            const heading = document.createElement("h3");
            heading.textContent = label;
            const values = document.createElement("ul");
            values.append(...bonuses.map(bonus => {
                const value = document.createElement("li");
                value.textContent = bonus;
                return value;
            }));
            details.append(heading, values);
        }
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Delete";
        remove.setAttribute("aria-label", `Delete ${name}'s saved EMPs`);
        remove.onclick = () => {
            removeCharEmps(id);
            renderCharEmps();
        };
        item.append(details, remove);
        return item;
    }));
}

window.addEventListener("load", () => {
    const dialog = document.querySelector("#char-emp-dialog");
    document.querySelector("#open-char-emp-button").onclick = () => {
        renderCharEmps();
        dialog.showModal();
    };
    // A click on the backdrop (outside the dialog's box) closes it.
    dialog.addEventListener("click", event => {
        const box = dialog.getBoundingClientRect();
        const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        if (event.target === dialog && !inside) dialog.close();
    });
});
