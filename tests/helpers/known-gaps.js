// Known import/export gaps found by the browser tests. Tests that hit one record it under its name and
// report it as a `todo` test instead of failing. Once a gap is fixed, delete its entry here and the checks
// that use it in the tests, so that the behavior is tested again.
const knownGaps = {
};

// Groups "path: before -> after" lines from differences() by the grid slot they belong to.
function linesBySlot(lines) {
    const groups = {};
    for (const line of lines) {
        const path = line.split(":")[0].split(".");
        const slot = path[0] === "data" ? path[1].replace(/(Level|Awk|BF)$/, "") : path[2]?.replace("@grid", "") ?? path.join(".");
        (groups[slot] ??= []).push(line);
    }
    return groups;
}

// Collects explained mismatches per gap; finish(t) adds a `todo` test per gap that was hit.
function gapRecorder() {
    const hits = Object.fromEntries(Object.values(knownGaps).map(gap => [gap, []]));
    return {
        add: (gap, detail) => hits[gap].push(detail),
        async finish(t) {
            for (const [gap, details] of Object.entries(hits)) {
                if (!details.length) continue;
                await t.test(`known gap: ${gap}`, { todo: `${details.length} case(s)` }, () => {
                    throw new Error(details.join("\n"));
                });
            }
        }
    };
}

module.exports = { knownGaps, linesBySlot, gapRecorder };
