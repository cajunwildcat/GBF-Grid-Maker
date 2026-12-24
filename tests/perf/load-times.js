// Performance test: how long the app takes to load, edit and generate an image of a team in real headless browsers,
// under a few network conditions, compared with the saved baseline (baseline.json). It takes several minutes and its times depend on the
// machine, so `node --test` does not run it; run it now and then, on an otherwise idle machine:
//
//   node tests/perf/load-times.js                 measure and compare with the baseline; exits with 1 if worse
//   node tests/perf/load-times.js --update        measure and save the results as the new baseline
//   options: --runs=3 --browser=chrome|firefox --profile=normal|cached|no-cache|throttled --scenario=empty|grid|…
//
// Every run is also appended to history.jsonl, to see how the times change.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { parseArgs } = require("node:util");
const { launchBrowser, repoRoot } = require("../helpers/browser.js");
const { startServers } = require("./server.js");

const baselineFile = path.join(__dirname, "baseline.json");
const historyFile = path.join(__dirname, "history.jsonl");

// latency is a round trip in milliseconds, mbps the download speed. warm: the page was visited before, so the
// browser's cache is filled. noStore: nothing may be cached, as with the browser's "disable cache".
const profiles = {
    // A first visit on broadband, and a return within the 10 minutes the files stay cached.
    normal: { latency: 40, mbps: 50, warm: false, noStore: false },
    cached: { latency: 40, mbps: 50, warm: true, noStore: false },
    "no-cache": { latency: 40, mbps: 50, warm: false, noStore: true },
    // A first visit on a slow mobile connection.
    throttled: { latency: 150, mbps: 4, warm: false, noStore: false }
};

// A full fire grid: MC, five characters, all 13 weapons and every summon slot but one. Share links keep their
// meaning, so the grid stays the same as item data is added.
const fullGrid = "?g=QfWKkiqZKqUqqSqtISOpJI65CR2hJHbqSO4JI7oEjwSSPGUkemSR6oJHyEkfMSR86k0bNIzV2bSzfE4DOTQ";

// optIn: grid stats and the verifier are turned on in the settings and their cost is accepted, so they are only
// measured when asked for with --scenario. profiles: the network conditions a scenario runs in (all without it).
const scenarios = {
    empty: { query: "" },
    grid: { query: fullGrid },
    image: { query: `${fullGrid}&image=1` },
    // Editing the full grid, then generating its image. Editing doesn't depend on the network.
    edit: { query: fullGrid, edit: true, profiles: ["normal"] },
    stats: { query: fullGrid, localStorage: { rightSideContent: "stats" }, optIn: true },
    // The stats scenario, then the time to open the verifier and link it.
    verifier: { query: fullGrid, localStorage: { rightSideContent: "stats" }, verifier: true, optIn: true }
};

// What the times measure, each from the start of navigation (verifier: from opening it).
//   ready     item data loaded and the grid set up; the app responds to input
//   image     an image=1 link's image is shown
//   settled   the last file has arrived, so every slot shows its art
//   verifier  the verifier has opened, linked and shows the grid's stats
// And in the edit scenario, the time of the actions themselves (see editGrid):
//   search    opening slots' searches and typing in them
//   edit      choosing items for slots and clearing slots
//   generate  generating the edited grid's image
const timeMetrics = ["ready", "image", "settled", "verifier", "search", "edit", "generate"];
// Allowed growth over the baseline: a fraction plus a fixed amount, since short times vary by more than a fraction.
// Searching and editing are short enough that a smaller fixed amount applies.
const limits = { time: [0.25, 150], search: [0.25, 30], edit: [0.25, 30], requests: [0.1, 3], kB: [0.1, 50] };

const { values: options } = parseArgs({
    options: {
        update: { type: "boolean", default: false },
        runs: { type: "string", default: "3" },
        browser: { type: "string" },
        profile: { type: "string" },
        scenario: { type: "string" }
    }
});

const chosen = (option, all) => {
    if (!options[option]) return all;
    // An opt-in scenario can be chosen too.
    if (option === "scenario" && Object.hasOwn(scenarios, options[option])) return [options[option]];
    if (!all.includes(options[option])) {
        throw new Error(`--${option} is one of ${(option === "scenario" ? Object.keys(scenarios) : all).join(", ")}`);
    }
    return [options[option]];
};

const median = values => {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = sorted.length >> 1;
    return Math.round(sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2);
};

// Waits until no file has been requested or sent for a while.
async function waitForNetwork(link) {
    const end = Date.now() + 120000;
    while (link.idleFor() < 750) {
        if (Date.now() > end) throw new Error("The page did not stop loading files");
        await new Promise(resolve => setTimeout(resolve, 50));
    }
}

async function loadPage(page, url, scenario) {
    await page.goto(url);
    await page.waitFor(image => window.__perf.marks.load && window.__perf.marks.ready && (!image || window.__perf.marks.image),
        { timeout: 120000, args: [url.includes("image=1")] });
}

// Runs in the page: opens the verifier in a frame (the test pages stub window.open) and times it.
function openVerifierFrame() {
    return new Promise((resolve, reject) => {
        const start = performance.now();
        const frame = document.createElement("iframe");
        frame.style.cssText = "width: 1250px; height: 820px";
        frame.src = "verifier/index.html";
        document.body.prepend(frame);
        verifierWindow = frame.contentWindow;
        (function poll() {
            const doc = frame.contentDocument;
            if (doc?.querySelector("#grid-link-status")?.textContent.startsWith("Linked") && doc.querySelector(".mod-row.grid-linked")) {
                resolve(performance.now() - start);
            } else if (performance.now() - start > 120000) reject(new Error("The verifier did not link"));
            else setTimeout(poll, 10);
        })();
    });
}

// Runs in the page: edits the full grid as a user does, through the slots' click, search and right-click handlers,
// and times it. Each time includes laying out the page.
function editGrid() {
    const slots = [...Array.from({ length: 12 }, (_, i) => `wp${i + 1}`), "char1", "char2", "char3", "char4", "char5", "s1", "s2", "s3", "s4"];
    const names = Object.fromEntries(slots.map(slot => [slot, teamData[slot]]));
    const times = { search: 0, edit: 0 };
    const timed = (metric, action) => {
        const start = performance.now();
        action();
        document.body.offsetHeight;
        times[metric] += performance.now() - start;
    };
    const button = slot => document.querySelector(`#${slot}`);
    slots.forEach((slot, i) => {
        // Another slot's item of the same kind, so that every choice changes the slot.
        const kind = slot.replace(/\d+$/, "");
        const same = slots.filter(other => other.replace(/\d+$/, "") === kind);
        const name = names[same[(same.indexOf(slot) + 1) % same.length]];
        if (!name) throw new Error(`The full grid has no item to choose for ${slot}`);
        timed("search", () => {
            button(slot).click();
            for (let length = 1; length <= name.length; length++) {
                searchInput.value = name.slice(0, length);
                searchInput.dispatchEvent(new Event("input"));
            }
        });
        timed("edit", () => {
            searchInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            hideDropdown();
        });
        if (!teamData[slot]) throw new Error(`Choosing ${name} did not fill ${slot}`);
        // Every third slot is also cleared and filled again.
        if (i % 3 === 0) timed("edit", () => {
            button(slot).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
            button(slot).click();
            searchInput.value = name;
            searchInput.dispatchEvent(new Event("input"));
            searchInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            hideDropdown();
        });
    });
    return times;
}

// Runs in the page: generates the grid's image, as the Generate Image button does, and times it.
async function generateEditedImage() {
    const start = performance.now();
    await generateImage();
    if (!document.querySelector("#image-popup")) throw new Error("No image was generated");
    return performance.now() - start;
}

// Headless Firefox now and then discards a tab while opening it, mostly just after starting.
async function openPage(browser, options) {
    for (let attempt = 1; ; attempt++) {
        try {
            return await browser.newPage(options);
        } catch (error) {
            if (attempt === 5) throw error;
            await new Promise(resolve => setTimeout(resolve, 500));
        }
    }
}

async function measure(browser, servers, profile, scenario) {
    const { link } = servers;
    const page = await openPage(browser, { localStorage: scenario.localStorage });
    try {
        const url = servers.url + scenario.query;
        if (profile.warm) {
            // The earlier visit, at full speed.
            link.configure({ latency: 0, mbps: 10000, noStore: false });
            await loadPage(page, url, scenario);
            if (scenario.verifier) await page.evaluate(openVerifierFrame);
            await waitForNetwork(link);
            await page.goto("about:blank");
        }
        link.configure(profile);
        link.resetCounts();
        await loadPage(page, url, scenario);
        await waitForNetwork(link);
        const result = await page.evaluate(() => ({
            ...window.__perf.marks,
            settled: Math.max(window.__perf.marks.ready, window.__perf.marks.image ?? 0,
                ...performance.getEntriesByType("resource").map(entry => entry.responseEnd))
        }));
        if (scenario.edit) {
            Object.assign(result, await page.evaluate(editGrid));
            await waitForNetwork(link);
            result.generate = await page.evaluate(generateEditedImage);
            await waitForNetwork(link);
        }
        if (scenario.verifier) {
            result.verifier = await page.evaluate(openVerifierFrame);
            await waitForNetwork(link);
        }
        Object.assign(result, { requests: link.requests, kB: link.bytes / 1000 });

        // A time would not be comparable if the page failed to do its work, or loaded files from elsewhere.
        const problems = await page.evaluate(assetOrigin => [
            ...window.__test.errors, ...window.__test.alerts,
            ...[...document.querySelectorAll("#image-popup > div")].map(div => div.textContent).filter(text => /missing/i.test(text)),
            ...performance.getEntriesByType("resource").map(entry => entry.name)
                .filter(name => /^https?:/.test(name) && !name.startsWith(assetOrigin) && !name.startsWith(location.origin))
                .map(name => `loaded from the network: ${name}`)
        ], servers.assetOrigin);
        if (problems.length) throw new Error(problems.join("\n"));
        return result;
    } finally {
        await page.close();
    }
}

// The metrics of results that grew by more than their limit allows.
function regressions(result, baseline = {}) {
    return Object.keys(result).filter(metric => {
        const [fraction, amount] = limits[metric] ?? limits.time;
        return metric in baseline && result[metric] > baseline[metric] * (1 + fraction) + amount;
    });
}

function format(result, baseline = {}) {
    const worse = regressions(result, baseline);
    return Object.entries(result).map(([metric, value]) => {
        const unit = timeMetrics.includes(metric) ? " ms" : metric === "kB" ? " kB" : "";
        const name = metric === "requests" || metric === "kB" ? "" : `${metric} `;
        const change = baseline[metric] ? ` (${value >= baseline[metric] ? "+" : ""}${Math.round((value / baseline[metric] - 1) * 100)}%)` : "";
        return `${name}${value}${unit}${metric === "requests" ? " requests" : ""}${change}${worse.includes(metric) ? " SLOWER" : ""}`;
    }).join(", ");
}

async function main() {
    const runs = Number(options.runs);
    if (!Number.isInteger(runs) || runs < 1) throw new Error("--runs is a positive whole number");
    const browserNames = chosen("browser", ["chrome", "firefox"]);
    const profileNames = chosen("profile", Object.keys(profiles));
    const scenarioNames = chosen("scenario", Object.keys(scenarios).filter(name => !scenarios[name].optIn));

    const saved = fs.existsSync(baselineFile) ? JSON.parse(fs.readFileSync(baselineFile, "utf8")) : null;
    const machine = `${os.cpus()[0].model.trim()}, ${os.platform()}`;
    if (saved && saved.machine !== machine && !options.update) {
        console.log(`The baseline is from another machine (${saved.machine}): its times are only a rough guide.`);
    }

    const results = {};
    const failures = [];
    const servers = await startServers();
    try {
        for (const browserName of browserNames) {
            let browser;
            try {
                browser = await launchBrowser(browserName);
            } catch (error) {
                console.log(`Skipping ${browserName}: ${error.message}`);
                continue;
            }
            try {
                for (const profileName of profileNames) {
                    for (const scenarioName of scenarioNames) {
                        if (scenarios[scenarioName].profiles?.includes(profileName) === false) continue;
                        const key = `${browserName}/${profileName}/${scenarioName}`;
                        try {
                            const samples = [];
                            for (let run = 0; run < runs; run++) {
                                samples.push(await measure(browser, servers, profiles[profileName], scenarios[scenarioName]));
                            }
                            results[key] = Object.fromEntries([...timeMetrics, "requests", "kB"]
                                .filter(metric => metric in samples[0]).map(metric => [metric, median(samples.map(s => s[metric]))]));
                            const baseline = saved?.results[key];
                            console.log(`${key.padEnd(28)} ${format(results[key], baseline)}`);
                            const worse = regressions(results[key], baseline);
                            if (worse.length) failures.push(`${key}: ${worse.join(", ")}`);
                        } catch (error) {
                            console.log(`${key.padEnd(28)} failed: ${error.message}`);
                            failures.push(`${key}: failed`);
                        }
                    }
                }
            } finally {
                await browser.close();
            }
        }
    } finally {
        await servers.close();
    }
    if (!Object.keys(results).length) throw new Error("Nothing was measured");

    let commit = null;
    try {
        const git = args => execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
        commit = git(["rev-parse", "--short", "HEAD"]) + (git(["status", "--porcelain", "--untracked-files=no"]) ? "+changes" : "");
    } catch {
        // Not a git checkout.
    }
    const record = { date: new Date().toISOString(), commit, machine, runs, results };
    fs.appendFileSync(historyFile, JSON.stringify(record) + "\n");

    if (options.update) {
        if (failures.some(failure => failure.endsWith(": failed"))) throw new Error("Baseline not saved: some measurements failed");
        // Keeps the saved results of what this run did not measure, unless they are another machine's.
        const kept = saved?.machine === machine ? saved.results : {};
        fs.writeFileSync(baselineFile, JSON.stringify({ ...record, results: { ...kept, ...results } }, null, 2) + "\n");
        console.log(`Saved the baseline to ${path.relative(repoRoot, baselineFile)}.`);
        return;
    }
    if (!saved) console.log("There is no baseline yet: save one with --update.");
    if (failures.length) {
        console.log(`\nWorse than the baseline or failed:\n  ${failures.join("\n  ")}`);
        process.exitCode = 1;
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
