// Runs the app in real headless browsers with no npm dependencies: Chrome or Edge (chrome.js) and Firefox
// (firefox.js), driven through Node's built-in WebSocket. A small HTTP server serves this repository.
// Requests for The GrandCypher's data and images are answered from a local checkout when one is found
// (GRANDCYPHER_DIR, or "The GrandCypher"/"The-GrandCypher" next to this repository), so the tests use
// the same data every run and work offline. Without a checkout they are fetched from GitHub Pages.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");
const { describe, before, after } = require("node:test");
const { Connection, grandCypherURL } = require("./page.js");

const repoRoot = path.resolve(__dirname, "..", "..");

// The browsers' executables, by platform. On Windows, relative to each program directory.
const browsers = {
    chrome: {
        driver: require("./chrome.js"), label: "Chrome or Edge", variable: "CHROME_PATH",
        win32: ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"],
        darwin: ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"],
        linux: ["/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium",
            "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge", "/snap/bin/chromium"]
    },
    firefox: {
        driver: require("./firefox.js"), label: "Firefox", variable: "FIREFOX_PATH",
        win32: ["Mozilla Firefox/firefox.exe"],
        darwin: ["/Applications/Firefox.app/Contents/MacOS/firefox"],
        linux: ["/usr/bin/firefox", "/usr/bin/firefox-esr", "/snap/bin/firefox"]
    }
};

function findBrowser({ variable, win32, darwin, linux }) {
    const programDirs = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
    const candidates = process.platform === "win32" ? programDirs.flatMap(dir => win32.map(file => path.join(dir, file)))
        : process.platform === "darwin" ? darwin : linux;
    return [process.env[variable], ...candidates].find(candidate => candidate && fs.existsSync(candidate)) ?? null;
}

function findGrandCypher() {
    const candidates = [process.env.GRANDCYPHER_DIR,
        path.join(repoRoot, "..", "The GrandCypher"), path.join(repoRoot, "..", "The-GrandCypher")];
    const found = candidates.find(dir => dir && fs.existsSync(path.join(dir, "grid-maker-mins.json")));
    // Resolved, since fileInside compares paths as text and GRANDCYPHER_DIR may be relative or use forward slashes.
    return found ? path.resolve(found) : null;
}

for (const browser of Object.values(browsers)) browser.path = findBrowser(browser);
const grandCypherDir = findGrandCypher();
const skipReason = ({ path, label, variable }) => path ? false : `No ${label} found; set ${variable} to run its browser tests.`;
// Pass as a test option: { skip: browserSkipReason } skips tests that use launchBrowser() where Chrome is not installed.
const browserSkipReason = skipReason(browsers.chrome);

const contentTypes = {
    ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webp": "image/webp",
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml",
    ".ico": "image/x-icon", ".ttf": "font/ttf", ".woff": "font/woff", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8"
};
const contentType = file => contentTypes[path.extname(file).toLowerCase()] ?? "application/octet-stream";

// Resolves a URL path inside root, refusing paths that leave it.
function fileInside(root, urlPath) {
    const file = path.resolve(root, "." + decodeURIComponent(urlPath));
    if (file !== root && !file.startsWith(root + path.sep)) return null;
    return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

// The local checkout's response to a request for a The GrandCypher URL, or null without a checkout.
function grandCypherResponse(url) {
    if (!grandCypherDir) return null;
    const file = fileInside(grandCypherDir, "/" + url.slice(grandCypherURL.length).split(/[?#]/)[0]);
    const headers = [{ name: "Access-Control-Allow-Origin", value: "*" }];
    if (!file) return { status: 404, headers, body: "" };
    return { status: 200, headers: [{ name: "Content-Type", value: contentType(file) }, ...headers], body: fs.readFileSync(file).toString("base64") };
}

function startServer(root = repoRoot) {
    const server = http.createServer((req, res) => {
        const urlPath = new URL(req.url, "http://localhost").pathname;
        const file = fileInside(root, urlPath === "/" ? "/index.html" : urlPath);
        if (!file) {
            res.writeHead(404).end();
            return;
        }
        res.writeHead(200, { "Content-Type": contentType(file), "Cache-Control": "no-store" });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({
        url: `http://127.0.0.1:${server.address().port}/`,
        // Without closeAllConnections, close waits for connections that a browser left open.
        close: () => new Promise(done => {
            server.close(done);
            server.closeAllConnections();
        })
    })));
}

const timeLimit = (promise, ms) => {
    let timer;
    return Promise.race([promise, new Promise(resolve => { timer = setTimeout(resolve, ms); })]).finally(() => clearTimeout(timer));
};

// Starts a browser ("chrome" or "firefox") with a temporary profile.
async function launchBrowser(name = "chrome") {
    const { driver, path: browserPath } = browsers[name];
    if (!browserPath) throw new Error(skipReason(browsers[name]));
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "grid-maker-browser-"));
    const child = spawn(browserPath, driver.args(userDataDir), { stdio: ["ignore", "ignore", "pipe"] });

    let output = ""; // The end of the browser's stderr.
    let exitReason = null;
    const exited = new Promise(resolve => {
        const onExit = reason => {
            exitReason = reason;
            resolve();
        };
        child.once("error", error => onExit(`${name} could not run: ${error.message}`));
        // Windows crash codes, such as 0xc0000005 (access violation), are only recognizable in hexadecimal.
        child.once("exit", (code, signal) => onExit(`${name} exited with ${signal ?? `code ${code > 255 ? `0x${code.toString(16)}` : code}`}`));
    });
    const describeExit = async () => {
        await timeLimit(exited, 2000); // The connection closes shortly before the process exits.
        return `${exitReason ?? `${name} is still running`}\n${output}`.trim();
    };

    let connection, server;
    async function close() {
        if (connection && !connection.closedError) await timeLimit(driver.quit(connection).catch(() => {}), 5000);
        if (connection) await timeLimit(exited, 5000);
        if (!exitReason) child.kill();
        await timeLimit(exited, 5000);
        connection?.socket.close();
        await server?.close();
        fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }

    try {
        const url = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`${name} did not start:\n${output}`)), 30000);
            child.stderr.on("data", chunk => {
                output = (output + chunk).slice(-4000);
                const match = output.match(driver.urlPattern);
                if (!match) return;
                clearTimeout(timer);
                resolve(match[1]);
            });
            exited.then(() => {
                clearTimeout(timer);
                reject(new Error(`${exitReason}\n${output}`));
            });
        });
        connection = await Connection.open(url + (driver.urlSuffix ?? ""), describeExit);
        await driver.connect(connection);
        server = await startServer();
    } catch (error) {
        await close();
        throw error;
    }
    return { name, server, close, newPage: options => driver.openPage(connection, server, grandCypherResponse, options) };
}

// Runs a suite once in each browser, skipping those that are not installed. define(browser) registers the
// tests; browser() is the running browser, once they run.
function describeInBrowsers(title, options, define) {
    for (const [name, browser] of Object.entries(browsers)) {
        describe(`${title} (${name})`, { ...options, skip: skipReason(browser) }, () => {
            let running;
            before(async () => { running = await launchBrowser(name); });
            after(async () => { await running?.close(); });
            define(() => running);
        });
    }
}

module.exports = { launchBrowser, describeInBrowsers, browserSkipReason, grandCypherDir, repoRoot };
