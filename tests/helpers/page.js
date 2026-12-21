// The parts of a browser test page that do not depend on the browser's protocol, and the protocol connection.
// chrome.js and firefox.js extend Page with real input, navigation and script evaluation.
const fs = require("node:fs");

const grandCypherURL = "https://cajunwildcat.github.io/The-GrandCypher/";

// A WebSocket connection for the DevTools protocol or WebDriver BiDi: both match replies to commands by ID.
// Once the browser is gone, pending and later commands fail with closedError, which describeExit() supplies.
class Connection {
    constructor(socket, describeExit) {
        this.socket = socket;
        this.nextId = 1;
        this.pending = new Map();
        this.listeners = new Set();
        this.closedError = null;
        socket.addEventListener("message", event => {
            const message = JSON.parse(event.data);
            if (message.id && this.pending.has(message.id)) {
                const { resolve, reject, method } = this.pending.get(message.id);
                this.pending.delete(message.id);
                if (message.error) reject(new Error(`${method}: ${message.error.message ?? `${message.error}: ${message.message}`}`));
                else resolve(message.result);
            } else if (message.method) {
                this.listeners.forEach(listener => listener(message));
            }
        });
        this.closed = new Promise(resolve => socket.addEventListener("close", async () => {
            const reason = await describeExit();
            this.closedError = new Error(`browser connection closed: ${reason}`);
            this.pending.forEach(({ reject, method }) => reject(new Error(`${method}: ${this.closedError.message}`)));
            this.pending.clear();
            resolve(this.closedError);
        }));
    }

    static async open(url, describeExit) {
        const socket = new WebSocket(url);
        await new Promise((resolve, reject) => {
            socket.addEventListener("open", resolve, { once: true });
            socket.addEventListener("error", () => reject(new Error("Could not connect to the browser")), { once: true });
        });
        return new Connection(socket, describeExit);
    }

    send(method, params = {}, sessionId) {
        // A closed WebSocket ignores send(), which would leave the command pending forever.
        if (this.closedError) return Promise.reject(new Error(`${method}: ${this.closedError.message}`));
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject, method });
            this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
        });
    }

    // The next event that matches the predicate. Rejects if the browser goes away first.
    waitForEvent(predicate) {
        let listener;
        const event = new Promise(resolve => {
            listener = message => { if (predicate(message)) resolve(message); };
            this.listeners.add(listener);
        });
        const result = Promise.race([event, this.closed.then(error => { throw error; })])
            .finally(() => this.listeners.delete(listener));
        result.catch(() => {}); // The caller may fail before awaiting it.
        return result;
    }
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

// The script to run before any page script: the instrumentation and the page's initial saved settings.
const startScript = localStorage => pageInstrumentation + Object.entries(localStorage)
    .map(([key, value]) => `localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(JSON.stringify(value))});`).join("");

// Subclasses provide goto, evaluateExpression, clickAt, hoverAt, wheelAt, dragBetween, type, press,
// screenshotData and close.
class Page {
    constructor(connection, server) {
        this.connection = connection;
        this.server = server;
        this.consoleErrors = [];
    }

    // Opens the app (with an optional query string such as "?c=...") and waits for its item data to load.
    async openApp(query = "") {
        await this.goto(this.server.url + query);
        await this.waitFor(() => document.readyState === "complete" && typeof dropdown !== "undefined" && dropdown !== undefined, { timeout: 30000 });
        const errors = await this.evaluate(() => window.__test.errors);
        if (errors.length) throw new Error(`The app reported errors while loading:\n${errors.join("\n")}`);
    }

    // Runs fn in the page with JSON-serializable args and returns its JSON-serializable result.
    evaluate(fn, ...args) {
        return this.evaluateExpression(typeof fn === "function" ? `(${fn})(...${JSON.stringify(args)})` : fn);
    }

    async waitFor(fn, { timeout = 10000, interval = 50, args = [] } = {}) {
        const end = Date.now() + timeout;
        let last;
        while (Date.now() < end) {
            try {
                last = await this.evaluate(fn, ...args);
                if (last) return last;
            } catch (error) {
                if (this.connection.closedError) throw error;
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

    // A real mouse click at the element's center: button is "left", "right" or "middle". modifiers: 2 holds Ctrl.
    async click(selector, { button = "left", index = 0, modifiers = 0, offset = { x: 0, y: 0 } } = {}) {
        const { x, y } = await this.center(selector, index);
        await this.clickAt(x + offset.x, y + offset.y, button, modifiers);
    }

    async hover(selector, index = 0) {
        const { x, y } = await this.center(selector, index);
        await this.hoverAt(x, y);
    }

    async mouseWheel(selector, deltaY, modifiers = 0) {
        const { x, y } = await this.center(selector);
        await this.wheelAt(x, y, deltaY, modifiers);
    }

    // Drags with the mouse from one element's center to another's, through the browser's own drag and drop.
    async drag(fromSelector, toSelector, { fromIndex = 0, toIndex = 0 } = {}) {
        const from = await this.center(fromSelector, fromIndex);
        const to = await this.center(toSelector, toIndex);
        if (!await this.dragBetween(from, to)) throw new Error(`Dragging ${fromSelector} did not start a drag`);
    }

    async screenshot(file) {
        fs.writeFileSync(file, Buffer.from(await this.screenshotData(), "base64"));
    }
}

module.exports = { Connection, Page, grandCypherURL, startScript };
