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
        name: teamData[slot],
        mc: slot === "mc",
        className: slot === "mc" ? classes?.[id]?.name ?? teamData.mc : null,
        awakening: slot === "mc" ? null : capitalize(teamData[`${slot}Awk`] ?? "balanced"),
        element: capitalize(element),
        hpPercent: gridStatsHP[slot],
        stats: stats.map(({ statName, value, frame }) => ({ statName, value, frame })),
        base,
        maxHp: base ? maxHp(base.baseHp, stats) : null
    };
}

function verifierGridData() {
    return {
        turn: gridStatsTurn,
        arcarum: gridStatsArcarum,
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
        // HP and turn inputs of the popup, for the grid stats that depend on them.
        case "set-hp": {
            const { slot, hp } = event.data;
            if (!verifierSlots.includes(slot) || !Number.isFinite(hp) || hp < 0 || hp > 100) return;
            gridStatsHP[slot] = hp;
            scheduleGridStatsUpdate();
            break;
        }
        case "set-turn": {
            const { turn } = event.data;
            if (!Number.isSafeInteger(turn) || turn < 1) return;
            gridStatsTurn = turn;
            scheduleGridStatsUpdate();
            break;
        }
    }
});
