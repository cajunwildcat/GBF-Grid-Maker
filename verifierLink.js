// The skill cap verifier popout (verifier/index.html). While it is open, grid stats are calculated even when the right
// side does not show them (gridStatsActive), and every recalculation sends the main allies' stats to it.
let verifierWindow = null;
const verifierSlots = ["mc", "char1", "char2", "char3"];

function verifierOpen() {
    return !!verifierWindow && !verifierWindow.closed;
}

function openVerifier() {
    if (!verifierOpen()) {
        verifierWindow = window.open("verifier/index.html", "gbf-grid-verifier", "popup=yes,width=1250,height=820");
        if (!verifierWindow) {
            alert(jp ? "ポップアップがブロックされました。このページのポップアップを許可してください。" : "The verifier popup was blocked. Allow popups for this page and try again.");
            return;
        }
    }
    verifierWindow.focus();
    updateGridStatsEnabled();
}

const capitalize = text => text ? text[0].toUpperCase() + text.slice(1).toLowerCase() : text;

// The verifier's data for one main ally, or null when the slot is empty.
function verifierCharacterData(slot) {
    const button = document.querySelector(`#${slot}`);
    const id = button?.dataset?.itemId;
    if (!id || !calcData.chars[slot]) return null;
    const stats = calcCharStats(slot, gridStatsHP[slot], gridStatsTurn, gridStatsArcarum, gridStatsBuffCrit) ?? [];
    const base = gridCharacterBaseStats(slot);
    const element = slot === "mc"
        ? weapons?.[document.querySelector("#mh")?.dataset?.itemId]?.element
        : characters?.[id]?.element;
    return {
        slot,
        id,
        name: teamData[slot],
        mc: slot === "mc",
        className: slot === "mc" ? classForId(id)?.name ?? teamData.mc : null,
        awakening: slot === "mc" ? null : capitalize(teamData[`${slot}Awk`] ?? "balanced"),
        element: capitalize(element),
        // Included in stats; the verifier's DMG Arcarum ring of the element doesn't stack with it.
        arcarumSummonAmp: arcarumSummonAmp(element?.toLowerCase()),
        // The MC's EMP elemental ATK by damage element; stats holds the one for their own element.
        empElemAtk: slot === "mc" ? mcEmpBonuses(classForId(id)?.name ?? teamData.mc).elemAtk : null,
        hpPercent: gridStatsHP[slot],
        currentHp: base ? currentHpAt(maxHp(base.baseHp, stats), gridStatsHP[slot]) : null,
        bonusAtk: gridStatsBonusAtk[slot] ?? 0,
        stats: stats.map(({ statName, value, frame }) => ({ statName, value, frame })),
        base,
        maxHp: base ? maxHp(base.baseHp, stats) : null
    };
}

// The grid and its inputs, for the verifier's Copy Debug button: the grid code (g) holds the team, and values at their
// defaults are left out.
function gridDebugData() {
    const changed = (values, normal) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== normal));
    return compactGridDebug({
        g: new URL(exportURL()).searchParams.get("g"),
        plus: savedTeamPlusMarks(),
        bonusAtk: changed(gridStatsBonusAtk, 0),
        bonusHp: changed(gridStatsBonusHp, 0),
        hpPercent: changed(gridStatsHP, 100),
        turn: gridStatsTurn === 1 ? null : gridStatsTurn,
        arcarum: gridStatsArcarum || null,
        buffCrit: gridStatsBuffCrit || null
    });
}

function compactGridDebug(data) {
    return Object.fromEntries(Object.entries(data).filter(([, value]) =>
        value !== null && !(typeof value === "object" && !Object.keys(value).length)));
}

// Restores a copied grid (importDebug in the verifier's console).
function importGridDebugData({ g, plus = {}, bonusAtk = {}, bonusHp = {}, hpPercent = {}, turn = 1, arcarum = false, buffCrit = false }) {
    if (g) importURL(new URLSearchParams({ g }));
    else clearGrid();
    applySavedPlusMarks(plus);
    gridStatsTurn = turn;
    gridStatsArcarum = arcarum;
    gridStatsBuffCrit = buffCrit;
    for (const slot of verifierSlots) gridStatsHP[slot] = hpPercent[slot] ?? 100;
    updateGridStatsEnabled();
    // Calculating the new team sets bonuses from saved character EMPs, so the copied bonuses are set after it.
    renderGridStats();
    for (const slot of verifierSlots) {
        gridStatsBonusAtk[slot] = bonusAtk[slot] ?? 0;
        gridStatsBonusHp[slot] = bonusHp[slot] ?? 0;
    }
    renderGridStats();
}

function verifierGridData() {
    return {
        turn: gridStatsTurn,
        arcarum: gridStatsArcarum,
        debug: gridDebugData(),
        chars: Object.fromEntries(verifierSlots.map(slot => [slot, verifierCharacterData(slot)]))
    };
}

// Sends the current grid stats to the verifier popout, if it is open.
function sendVerifierData() {
    if (!verifierOpen() || !enableCalcs) return;
    verifierWindow.postMessage({ type: "grid-data", data: verifierGridData() }, "*");
}

window.addEventListener("message", event => {
    if (!verifierWindow || event.source !== verifierWindow) return;
    switch (event.data?.type) {
        case "verifier-ready":
            updateGridStatsEnabled();
            sendVerifierData();
            break;
        // The popup also sends this when it reloads, so check whether it is still open once it has had time to.
        case "verifier-closed":
            setTimeout(updateGridStatsEnabled, 500);
            break;
        // Flat ATK from the verifier's EMP import.
        case "set-bonus-atk": {
            const { slot, atk } = event.data;
            if (!verifierSlots.includes(slot) || !Number.isFinite(atk)) return;
            gridStatsBonusAtk[slot] = atk;
            scheduleGridStatsUpdate();
            break;
        }
        // Flat HP from the verifier's EMP import.
        case "set-bonus-hp": {
            const { slot, hp } = event.data;
            if (!verifierSlots.includes(slot) || !Number.isFinite(hp)) return;
            gridStatsBonusHp[slot] = hp;
            scheduleGridStatsUpdate();
            break;
        }
        case "import-debug":
            importGridDebugData(event.data.grid ?? {});
            verifierWindow.postMessage({ type: "debug-imported" }, "*");
            break;
        // Player rank, class mastery or wonders changed in the verifier's settings (saved in localStorage).
        case "mc-settings-changed":
            scheduleGridStatsUpdate();
            break;
    }
});

// The verifier's settings are shared through localStorage, also with a verifier opened on its own.
window.addEventListener("storage", event => {
    if ([unmasteredStorageKey, playerRankStorageKey, mcEmpStorageKey, ...wonderStorageKeys].includes(event.key)) scheduleGridStatsUpdate();
});
