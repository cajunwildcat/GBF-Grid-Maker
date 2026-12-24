// Saved teams: share URLs (exportURL) stored in the browser by team name. Loading one imports its URL.
// The key differs from the skill cap verifier's "saved-teams", which shares this origin's storage on GitHub Pages.
// Each team is { url, preview, plus }, where preview holds the hosted image URLs its slots showed when saved (no image data),
// so the team list can show a small preview on hover, and plus the plus marks by slot (teamData's <slot>Plus), which share
// URLs leave out. Older entries are a bare URL string and have no preview or plus marks.
const savedTeamsKey = "grid-maker-saved-teams";
// The team last saved or loaded, which Save Team overwrites. Without one, Save Team asks for a name.
let currentSavedTeam = null;

const savedTeamPreviewSlots = {
    party: ["mc", "char1", "char2", "char3", "char4", "char5", "char6", "char7", "char8"],
    weapons: ["mh", "wp1", "wp2", "wp3", "wp4", "wp5", "wp6", "wp7", "wp8", "wp9", "wp10", "wp11", "wp12"],
    summons: ["s-main", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2", "s-support"]
};

function readSavedTeams() {
    try {
        const teams = JSON.parse(localStorage.getItem(savedTeamsKey));
        return teams && typeof teams === "object" && !Array.isArray(teams) ? teams : {};
    } catch {
        return {};
    }
}

function writeSavedTeams(teams) {
    localStorage.setItem(savedTeamsKey, JSON.stringify(teams));
}

function savedTeamUrl(team) {
    return typeof team === "string" ? team : team?.url;
}

// Image URL of each preview slot (null when empty), read from the slots' backgrounds.
function savedTeamPreview() {
    const imageUrl = slot => {
        const button = document.querySelector(`#${slot}`);
        if (!button || (slot.startsWith("char") && button.closest(".hide, [hidden]"))) return null;
        return button.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1] ?? null;
    };
    const preview = Object.fromEntries(Object.entries(savedTeamPreviewSlots).map(([group, slots]) => [group, slots.map(imageUrl)]));
    // Drop trailing empty slots (unlimited party slots, extra weapons) so the preview matches the grid.
    for (const images of Object.values(preview)) {
        while (images.length && !images.at(-1)) images.pop();
    }
    preview.party.length = Math.max(preview.party.length, 6);
    preview.weapons.length = Math.max(preview.weapons.length, 10);
    return preview;
}

// The grid's plus marks by slot, e.g. { mh: 99, char1: 300 } (only slots with marks).
function savedTeamPlusMarks() {
    return Object.fromEntries(Object.entries(teamData)
        .filter(([key, value]) => key.endsWith("Plus") && value > 0)
        .map(([key, value]) => [key.slice(0, -"Plus".length), value]));
}

function savedPlusMarks(team) {
    const plus = typeof team === "object" ? team?.plus : null;
    return plus && typeof plus === "object" ? plus : {};
}

// Sets a loaded team's plus marks through their inputs, so they show and the main summon's mirror follows. Slots
// without an input (empty, or items that can't have marks) are skipped.
function applySavedPlusMarks(plus) {
    for (const [slot, marks] of Object.entries(plus)) {
        const input = document.querySelector(`[id="${slot}"] .plus-mark`);
        if (!input || !(Number(marks) > 0)) continue;
        input.value = `+${marks}`;
        input.dispatchEvent(new Event("input"));
    }
}

function saveTeam(name) {
    const teams = readSavedTeams();
    const plus = savedTeamPlusMarks();
    teams[name] = { url: exportURL(), preview: savedTeamPreview(), ...(Object.keys(plus).length ? { plus } : {}) };
    writeSavedTeams(teams);
    setCurrentSavedTeam(name);
}

function loadSavedTeam(name) {
    const team = readSavedTeams()[name];
    const url = savedTeamUrl(team);
    if (!url) return false;
    try {
        importURL(new URL(url).searchParams);
        applySavedPlusMarks(savedPlusMarks(team));
        setCurrentSavedTeam(name);
        return true;
    } catch (error) {
        console.error(`Could not load the saved team ${name}.`, error);
        alert(jp ? "保存した編成を読み込めませんでした。" : `Could not load the saved team "${name}".`);
        return false;
    }
}

function deleteSavedTeam(name) {
    const teams = readSavedTeams();
    delete teams[name];
    writeSavedTeams(teams);
    if (currentSavedTeam === name) setCurrentSavedTeam(null);
}

function setCurrentSavedTeam(name) {
    currentSavedTeam = name;
    updateSaveTeamButton();
}

// Whether the grid matches the current team as saved. Compares query strings, so it ignores which page saved the team,
// and plus marks. Teams saved before grid codes have version 1 URLs, so they are compared with the grid's version 1 URL.
function savedTeamUnchanged() {
    const team = currentSavedTeam && readSavedTeams()[currentSavedTeam];
    const saved = savedTeamUrl(team);
    if (!saved) return false;
    const plus = savedPlusMarks(team), current = savedTeamPlusMarks();
    const plusSlots = new Set([...Object.keys(plus), ...Object.keys(current)]);
    if ([...plusSlots].some(slot => Number(plus[slot] ?? 0) !== (current[slot] ?? 0))) return false;
    try {
        const savedParams = new URL(saved).searchParams;
        const current = savedParams.has("g") || !isURLV1(savedParams) ? exportURL() : exportURLV1();
        return new URL(saved).search === new URL(current).search;
    } catch {
        return false;
    }
}

// Save Team is disabled until the current team changes, and its tooltip names the team it overwrites.
// Also called when the language changes and, through setupSavedTeams' observer, whenever the grid changes.
function updateSaveTeamButton() {
    const button = document.querySelector("#save-team-button");
    if (!button) return;
    button.disabled = savedTeamUnchanged();
    if (currentSavedTeam) button.title = jp ? `「${currentSavedTeam}」に上書き保存` : `Save to "${currentSavedTeam}"`;
    else button.removeAttribute("title");
}

// Trash icon drawn in currentColor (an emoji would ignore the button's color).
const savedTeamDeleteIcon = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>`;

// The art each summon preview slot uses in the summon grid: the main summon's tall art, wide art for the callable
// summons and icons for the sub summons. Saved images may come from the party's summon buttons, which use icons.
const savedTeamSummonArt = ["party_main", "party_sub", "party_sub", "party_sub", "party_sub", "icon", "icon"];

function savedTeamPreviewElement(team) {
    const preview = typeof team === "object" ? team?.preview : null;
    const element = document.createElement("div");
    element.className = "saved-team-preview";
    if (!preview) {
        element.classList.add("empty");
        element.textContent = jp ? "プレビューなし（もう一度保存すると追加されます）" : "No preview. Save the team again to add one.";
        return element;
    }
    for (const group of Object.keys(savedTeamPreviewSlots)) {
        const row = document.createElement("div");
        row.className = `saved-team-preview-${group}`;
        // The support summon is not part of the summon grid.
        const images = group === "summons" ? (preview.summons ?? []).slice(0, savedTeamSummonArt.length) : preview[group] ?? [];
        if (group === "summons") images.length = savedTeamSummonArt.length;
        for (let [i, src] of [...images].entries()) {
            if (src && group === "summons") src = src.replace(/\/summons\/(icon|party_main|party_sub)\//, `/summons/${savedTeamSummonArt[i]}/`);
            const slot = document.createElement("div");
            if (src) {
                const image = document.createElement("img");
                image.src = src;
                image.alt = "";
                image.loading = "lazy";
                slot.append(image);
            }
            row.append(slot);
        }
        element.append(row);
    }
    return element;
}

// mode "load": click a team to load it; each team has a delete button. mode "save": name a new team or pick one to overwrite.
function showSavedTeamsPopup(mode) {
    hideDropdown();
    document.querySelector("#saved-teams-popup")?.remove();
    const saving = mode === "save";
    const popup = document.createElement("div");
    popup.classList.add("popup");
    popup.id = "saved-teams-popup";
    popup.innerHTML = `
    <div id="saved-teams-dialog" role="dialog" aria-modal="true" aria-labelledby="saved-teams-title">
        <button class='ui-button' id='close-popup-button' aria-label='Close'>X</button>
        <h2 id="saved-teams-title">${saving ? (jp ? "編成を保存" : "Save Team") : (jp ? "編成を読み込む" : "Load Team")}</h2>
        ${saving ? `<form id="save-team-form">
            <input id="save-team-name" type="text" maxlength="100" required autocomplete="off"
                placeholder="${jp ? "編成名" : "Team name"}" aria-label="${jp ? "編成名" : "Team name"}">
            <button class="ui-button" type="submit">${jp ? "保存" : "Save"}</button>
        </form>` : ""}
        <div id="saved-teams-body">
            <ul id="saved-teams-list"></ul>
            <div id="saved-teams-preview"></div>
        </div>
    </div>`;
    document.body.append(popup);

    const list = popup.querySelector("#saved-teams-list");
    const previewArea = popup.querySelector("#saved-teams-preview");
    const nameInput = popup.querySelector("#save-team-name");
    const close = () => popup.remove();
    // Without a hovered team, show the current team (the one last saved or loaded), else a hint.
    const showPreview = name => {
        if (name == null && currentSavedTeam && Object.hasOwn(readSavedTeams(), currentSavedTeam)) name = currentSavedTeam;
        previewArea.replaceChildren(name == null
            ? Object.assign(document.createElement("p"), { className: "saved-teams-hint", textContent: jp ? "編成にカーソルを合わせるとプレビューを表示します" : "Hover over a team to preview it." })
            : savedTeamPreviewElement(readSavedTeams()[name]));
    };
    const render = () => {
        const names = Object.keys(readSavedTeams()).sort((a, b) => a.localeCompare(b));
        list.replaceChildren(...names.map(name => {
            const item = document.createElement("li");
            item.classList.toggle("current", name === currentSavedTeam);
            const pick = document.createElement("button");
            pick.type = "button";
            pick.className = "saved-team-name";
            pick.textContent = name;
            pick.onclick = () => {
                if (!saving) {
                    if (loadSavedTeam(name)) close();
                    return;
                }
                nameInput.value = name;
                nameInput.focus();
            };
            item.onmouseenter = pick.onfocus = () => showPreview(name);
            item.append(pick);
            if (!saving) {
                const remove = document.createElement("button");
                remove.type = "button";
                remove.className = "delete-team-button";
                remove.innerHTML = savedTeamDeleteIcon;
                remove.title = remove.ariaLabel = jp ? `「${name}」を削除` : `Delete "${name}"`;
                remove.onclick = () => {
                    if (!confirm(jp ? `「${name}」を削除しますか？この操作は元に戻せません。` : `Delete the saved team "${name}"? This cannot be undone.`)) return;
                    deleteSavedTeam(name);
                    render();
                    showPreview(null);
                };
                item.append(remove);
            }
            return item;
        }));
        if (!names.length) {
            const empty = document.createElement("li");
            empty.className = "saved-teams-empty";
            empty.textContent = jp ? "保存した編成はありません" : "No saved teams yet.";
            list.append(empty);
        }
    };
    render();
    showPreview(null);
    list.onmouseleave = () => showPreview(null);

    popup.querySelector("#close-popup-button").onclick = close;
    popup.onclick = event => {
        if (event.target === popup) close();
    };
    if (saving) {
        nameInput.value = currentSavedTeam ?? "";
        popup.querySelector("#save-team-form").onsubmit = event => {
            event.preventDefault();
            const name = nameInput.value.trim();
            if (!name) return;
            if (Object.hasOwn(readSavedTeams(), name)
                && !confirm(jp ? `「${name}」は既にあります。上書きしますか？` : `There is already a team named "${name}". Overwrite it?`)) return;
            saveTeam(name);
            close();
        };
        nameInput.focus();
        nameInput.select();
    } else {
        // Focus the current team, whose preview is already shown; focusing another would preview it instead.
        list.querySelector("li.current .saved-team-name")?.focus();
    }
    return popup;
}

function setupSavedTeams() {
    const saveButton = document.querySelector("#save-team-button");
    if (!saveButton) return;
    let savedFlash;
    saveButton.onclick = () => {
        // Overwrite the current team, or ask for a name when there is none (or it was deleted).
        if (currentSavedTeam && Object.hasOwn(readSavedTeams(), currentSavedTeam)) {
            saveTeam(currentSavedTeam);
            // Both labels are always in the button (see index.html), so swapping them keeps its width.
            saveButton.classList.add("saved");
            clearTimeout(savedFlash);
            savedFlash = setTimeout(() => saveButton.classList.remove("saved"), 1200);
        } else {
            showSavedTeamsPopup("save");
        }
    };
    document.querySelector("#save-new-team-button").onclick = () => showSavedTeamsPopup("save");
    document.querySelector("#load-team-button").onclick = () => showSavedTeamsPopup("load");

    // Every grid change shows in #team-spread (items, uncaps, awakenings, selectable skills, reordering), so re-check
    // there rather than in each change handler. Batched, since one change can touch many elements.
    const grid = document.querySelector("#team-spread");
    let queued = false;
    if (grid && typeof MutationObserver === "function") {
        new MutationObserver(() => {
            if (queued) return;
            queued = true;
            setTimeout(() => {
                queued = false;
                updateSaveTeamButton();
            }, 50);
        }).observe(grid, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class", "data-item-id", "src"] });
    }
    updateSaveTeamButton();
}
