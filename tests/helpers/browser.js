// Drives a real headless Chrome or Edge through the DevTools protocol, with no npm dependencies:
// Node's built-in WebSocket talks to the browser, and a small HTTP server serves this repository.
// Requests for The GrandCypher's data and images are answered from a local checkout when one is found
// (GRANDCYPHER_DIR, or "The GrandCypher"/"The-GrandCypher" next to this repository), so the tests use
// the same data every run and work offline. Without a checkout they are fetched from GitHub Pages.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn } = require("node:child_process");

const repoRoot = path.resolve(__dirname, "..", "..");
const grandCypherURL = "https://cajunwildcat.github.io/The-GrandCypher/";

function findBrowser() {
    const candidates = [process.env.CHROME_PATH];
    if (process.platform === "win32") {
        for (const base of [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA]) {
            if (!base) continue;
            candidates.push(path.join(base, "Google", "Chrome", "Application", "chrome.exe"));
            candidates.push(path.join(base, "Microsoft", "Edge", "Application", "msedge.exe"));
        }
    } else if (process.platform === "darwin") {
        candidates.push("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge");
    } else {
        candidates.push("/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium",
            "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge", "/snap/bin/chromium");
    }
    return candidates.find(candidate => candidate && fs.existsSync(candidate)) ?? null;
}

function findGrandCypher() {
    const candidates = [process.env.GRANDCYPHER_DIR,
        path.join(repoRoot, "..", "The GrandCypher"), path.join(repoRoot, "..", "The-GrandCypher")];
    return candidates.find(dir => dir && fs.existsSync(path.join(dir, "grid-maker-mins.json"))) ?? null;
}

const browserPath = findBrowser();
const grandCypherDir = findGrandCypher();
// Pass as a test option: { skip: browserSkipReason } skips browser tests where no browser is installed.
const browserSkipReason = browserPath ? false : "No Chrome or Edge found; set CHROME_PATH to run browser tests.";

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
        close: () => new Promise(done => server.close(done))
    })));
}

class CDPConnection {
    constructor(socket) {
        this.socket = socket;
        this.nextId = 1;
        this.pending = new Map();
        this.listeners = new Set();
        socket.addEventListener("message", event => {
            const message = JSON.parse(event.data);
            if (message.id && this.pending.has(message.id)) {
                const { resolve, reject, method } = this.pending.get(message.id);
                this.pending.delete(message.id);
                if (message.error) reject(new Error(`${method}: ${message.error.message}`));
                else resolve(message.result);
            } else if (message.method) {
                this.listeners.forEach(listener => listener(message));
            }
        });
        socket.addEventListener("close", () => {
            this.pending.forEach(({ reject, method }) => reject(new Error(`${method}: browser connection closed`)));
            this.pending.clear();
        });
    }

    send(method, params = {}, sessionId) {
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject, method });
            this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
        });
    }
}

async function launchBrowser() {
    if (!browserPath) throw new Error(browserSkipReason);
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "grid-maker-browser-"));
    const child = spawn(browserPath, [
        "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${userDataDir}`,
        "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
        "--disable-component-update", "--disable-sync", "--mute-audio", "--hide-scrollbars",
        "--force-device-scale-factor=1", "--window-size=1600,1000", "about:blank"
    ], { stdio: ["ignore", "ignore", "pipe"] });

    const wsURL = await new Promise((resolve, reject) => {
        let output = "";
        const timer = setTimeout(() => reject(new Error(`Browser did not start:\n${output}`)), 30000);
        child.stderr.on("data", chunk => {
            output += chunk;
            const match = output.match(/DevTools listening on (ws:\/\/\S+)/);
            if (match) {
                clearTimeout(timer);
                resolve(match[1]);
            }
        });
        child.on("exit", code => reject(new Error(`Browser exited with code ${code}:\n${output}`)));
    });
    child.stderr.resume();

    const socket = new WebSocket(wsURL);
    await new Promise((resolve, reject) => {
        socket.addEventListener("open", resolve, { once: true });
        socket.addEventListener("error", () => reject(new Error("Could not connect to the browser")), { once: true });
    });
    const connection = new CDPConnection(socket);
    const server = await startServer();

    return {
        server,
        newPage: options => Page.open(connection, server, options),
        async close() {
            socket.close();
            await server.close();
            await new Promise(resolve => {
                if (child.exitCode !== null) return resolve();
                child.once("exit", resolve);
                child.kill();
            });
            fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        }
    };
}

// Records alerts, clipboard writes and uncaught errors on the page, since a test cannot answer dialogs
// or read the system clipboard. Runs before any page script.
const pageInstrumentation = `
    window.__test = { alerts: [], clipboard: [], errors: [], opened: [] };
    window.alert = message => { window.__test.alerts.push(String(message)); };
    window.open = url => { window.__test.opened.push(String(url)); return null; };
    window.addEventListener("error", event => window.__test.errors.push(String(event.error?.stack ?? event.message)));
    window.addEventListener("unhandledrejection", event => window.__test.errors.push(String(event.reason?.stack ?? event.reason)));
    const clipboard = {
        writeText: async text => { window.__test.clipboard.push(String(text)); },
        readText: async () => window.__test.clipboard.at(-1) ?? "",
        write: async items => { window.__test.clipboard.push(items); }
    };
    Object.defineProperty(navigator, "clipboard", { configurable: true, get: () => clipboard });
`;

const keyCodes = { Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, Backspace: 8, Shift: 16, Control: 17 };

class Page {
    static async open(connection, server, { width = 1600, height = 1000, localStorage = {} } = {}) {
        const { targetId } = await connection.send("Target.createTarget", { url: "about:blank" });
        const { sessionId } = await connection.send("Target.attachToTarget", { targetId, flatten: true });
        const page = new Page(connection, server, targetId, sessionId);
        // Pages share the browser profile, so start each one without the previous page's saved settings.
        await page.send("Storage.clearDataForOrigin", { origin: server.url.replace(/\/$/, ""), storageTypes: "all" });
        await page.send("Page.enable");
        await page.send("Runtime.enable");
        await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
        await page.send("Page.addScriptToEvaluateOnNewDocument", {
            source: pageInstrumentation + Object.entries(localStorage)
                .map(([key, value]) => `localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(JSON.stringify(value))});`).join("")
        });
        await page.send("Fetch.enable", { patterns: [{ urlPattern: `${grandCypherURL}*` }] });
        return page;
    }

    constructor(connection, server, targetId, sessionId) {
        this.connection = connection;
        this.server = server;
        this.targetId = targetId;
        this.sessionId = sessionId;
        this.consoleErrors = [];
        this.listener = message => {
            if (message.sessionId !== sessionId) return;
            if (message.method === "Fetch.requestPaused") this.serveGrandCypher(message.params).catch(() => {});
            if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
                this.consoleErrors.push(message.params.args.map(arg => arg.value ?? arg.description).join(" "));
            }
        };
        connection.listeners.add(this.listener);
    }

    send(method, params) {
        return this.connection.send(method, params, this.sessionId);
    }

    async serveGrandCypher({ requestId, request }) {
        if (!grandCypherDir) return this.send("Fetch.continueRequest", { requestId });
        const file = fileInside(grandCypherDir, "/" + request.url.slice(grandCypherURL.length).split(/[?#]/)[0]);
        if (!file) return this.send("Fetch.fulfillRequest", { requestId, responseCode: 404, body: "" });
        return this.send("Fetch.fulfillRequest", {
            requestId, responseCode: 200,
            responseHeaders: [{ name: "Content-Type", value: contentType(file) }, { name: "Access-Control-Allow-Origin", value: "*" }],
            body: fs.readFileSync(file).toString("base64")
        });
    }

    // Opens the app (with an optional query string such as "?c=...") and waits for its item data to load.
    async openApp(query = "") {
        await this.goto(this.server.url + query);
        await this.waitFor(() => document.readyState === "complete" && typeof dropdown !== "undefined" && dropdown !== undefined, { timeout: 30000 });
        const errors = await this.evaluate(() => window.__test.errors);
        if (errors.length) throw new Error(`The app reported errors while loading:\n${errors.join("\n")}`);
    }

    async goto(url) {
        const loaded = new Promise(resolve => {
            const listener = message => {
                if (message.sessionId === this.sessionId && message.method === "Page.loadEventFired") {
                    this.connection.listeners.delete(listener);
                    resolve();
                }
            };
            this.connection.listeners.add(listener);
        });
        const result = await this.send("Page.navigate", { url });
        if (result.errorText) throw new Error(`Could not open ${url}: ${result.errorText}`);
        await loaded;
    }

    // Runs fn in the page with JSON-serializable args and returns its JSON-serializable result.
    async evaluate(fn, ...args) {
        const expression = typeof fn === "function" ? `(${fn})(...${JSON.stringify(args)})` : fn;
        const { result, exceptionDetails } = await this.send("Runtime.evaluate", {
            expression, awaitPromise: true, returnByValue: true, userGesture: true
        });
        if (exceptionDetails) {
            throw new Error(`Page error: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
        }
        return result.value;
    }

    async waitFor(fn, { timeout = 10000, interval = 50, args = [] } = {}) {
        const end = Date.now() + timeout;
        let last;
        while (Date.now() < end) {
            try {
                last = await this.evaluate(fn, ...args);
                if (last) return last;
            } catch (error) {
                last = error;
            }
            await new Promise(resolve => setTimeout(resolve, interval));
        }
        throw new Error(`Timed out waiting for ${fn}${last instanceof Error ? `: ${last.message}` : ""}`);
    }

    // Center of the first visible element matching selector, scrolled into view.
    async center(selector, index = 0) {
        const box = await this.evaluate((selector, index) => {
            const element = [...document.querySelectorAll(selector)][index];
            if (!element) return null;
            element.scrollIntoView({ block: "center", inline: "center" });
            const rect = element.getBoundingClientRect();
            return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, width: rect.width, height: rect.height };
        }, selector, index);
        if (!box) throw new Error(`No element matches ${selector}`);
        if (!box.width || !box.height) throw new Error(`${selector} is not visible`);
        return box;
    }

    // A real mouse click at the element's center: button is "left", "right" or "middle".
    async click(selector, { button = "left", index = 0, modifiers = 0, offset } = {}) {
        const { x: cx, y: cy } = await this.center(selector, index);
        const x = offset ? cx + offset.x : cx, y = offset ? cy + offset.y : cy;
        const buttons = { left: 1, right: 2, middle: 4 }[button];
        await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, modifiers });
        await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button, buttons, clickCount: 1, modifiers });
        await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button, buttons: 0, clickCount: 1, modifiers });
    }

    async hover(selector, index = 0) {
        const { x, y } = await this.center(selector, index);
        await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    }

    async mouseWheel(selector, deltaY, modifiers = 0) {
        const { x, y } = await this.center(selector);
        await this.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY, modifiers });
    }

    // Drags with the mouse from one element's center to another's, through the browser's own drag and drop.
    async drag(fromSelector, toSelector, { fromIndex = 0, toIndex = 0 } = {}) {
        const from = await this.center(fromSelector, fromIndex);
        const to = await this.center(toSelector, toIndex);
        await this.send("Input.setInterceptDrags", { enabled: true });
        const intercepted = new Promise(resolve => {
            const listener = message => {
                if (message.sessionId === this.sessionId && message.method === "Input.dragIntercepted") {
                    this.connection.listeners.delete(listener);
                    resolve(message.params.data);
                }
            };
            this.connection.listeners.add(listener);
        });
        await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x, y: from.y });
        await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x: from.x, y: from.y, button: "left", buttons: 1, clickCount: 1 });
        for (let step = 1; step <= 5; step++) {
            await this.send("Input.dispatchMouseEvent", {
                type: "mouseMoved", button: "left", buttons: 1,
                x: from.x + (to.x - from.x) * step / 5, y: from.y + (to.y - from.y) * step / 5
            });
        }
        const data = await Promise.race([intercepted, new Promise(resolve => setTimeout(() => resolve(null), 3000))]);
        await this.send("Input.setInterceptDrags", { enabled: false });
        if (!data) {
            await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: to.x, y: to.y, button: "left", buttons: 0, clickCount: 1 });
            throw new Error(`Dragging ${fromSelector} did not start a drag`);
        }
        for (const type of ["dragEnter", "dragOver", "drop"]) {
            await this.send("Input.dispatchDragEvent", { type, x: to.x, y: to.y, data });
        }
        await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: to.x, y: to.y, button: "left", buttons: 0, clickCount: 1 });
    }

    async type(text) {
        for (const char of text) {
            await this.send("Input.dispatchKeyEvent", { type: "keyDown", key: char, text: char, unmodifiedText: char });
            await this.send("Input.dispatchKeyEvent", { type: "keyUp", key: char });
        }
    }

    async press(key) {
        const code = keyCodes[key];
        const text = key === "Enter" ? "\r" : undefined;
        await this.send("Input.dispatchKeyEvent", { type: "keyDown", key, code: key, windowsVirtualKeyCode: code, text });
        await this.send("Input.dispatchKeyEvent", { type: "keyUp", key, code: key, windowsVirtualKeyCode: code });
    }

    async screenshot(file) {
        const { data } = await this.send("Page.captureScreenshot", { format: "png" });
        fs.writeFileSync(file, Buffer.from(data, "base64"));
    }

    async close() {
        this.connection.listeners.delete(this.listener);
        await this.connection.send("Target.closeTarget", { targetId: this.targetId }).catch(() => {});
    }
}

module.exports = { launchBrowser, browserSkipReason, grandCypherDir, repoRoot };
