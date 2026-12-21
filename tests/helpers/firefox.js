// Drives Firefox through WebDriver BiDi, which it has built in (it no longer supports the DevTools protocol).
const { Page, grandCypherURL, startScript } = require("./page.js");

// WebDriver's code points for keys that do not type a character.
const keyValues = {
    Enter: "\uE007", Escape: "\uE00C", Tab: "\uE004", ArrowDown: "\uE015", ArrowUp: "\uE013", Backspace: "\uE003",
    Shift: "\uE008", Control: "\uE009"
};
const move = (x, y, duration = 0) => ({ type: "pointerMove", x: Math.round(x), y: Math.round(y), duration });

class FirefoxPage extends Page {
    // Each page has its own user context, so it starts without another page's saved settings.
    static async open(connection, server, grandCypherResponse, { width = 1600, height = 1000, localStorage = {} } = {}) {
        const { userContext } = await connection.send("browser.createUserContext");
        const { context } = await connection.send("browsingContext.create", { type: "tab", userContext });
        const page = new FirefoxPage(connection, server);
        Object.assign(page, { userContext, context, grandCypherResponse });
        page.listener = message => page.onEvent(message);
        connection.listeners.add(page.listener);
        await connection.send("browsingContext.setViewport", { context, viewport: { width, height }, devicePixelRatio: 1 });
        await connection.send("script.addPreloadScript", { functionDeclaration: `() => {${startScript(localStorage)}}`, contexts: [context] });
        await connection.send("session.subscribe", { events: ["network.beforeRequestSent", "log.entryAdded"], contexts: [context] });
        const { intercept } = await connection.send("network.addIntercept", {
            phases: ["beforeRequestSent"], contexts: [context],
            urlPatterns: [{ type: "pattern", protocol: "https", hostname: new URL(grandCypherURL).hostname }]
        });
        page.intercept = intercept;
        return page;
    }

    onEvent({ method, params }) {
        // Requests of the page's frames have the frame's context, but the page's intercept.
        if (method === "network.beforeRequestSent" && params.isBlocked && params.intercepts.includes(this.intercept)) {
            this.serveGrandCypher(params.request).catch(() => {});
        }
        if (method === "log.entryAdded" && params.source.context === this.context && params.type === "console" && params.level === "error") {
            this.consoleErrors.push(params.text);
        }
    }

    async serveGrandCypher({ request, url }) {
        const response = url.startsWith(grandCypherURL) ? this.grandCypherResponse(url) : null;
        if (!response) return this.connection.send("network.continueRequest", { request });
        return this.connection.send("network.provideResponse", {
            request, statusCode: response.status, reasonPhrase: response.status === 200 ? "OK" : "Not Found",
            headers: response.headers.map(({ name, value }) => ({ name, value: { type: "string", value } })),
            body: { type: "base64", value: response.body }
        });
    }

    async goto(url) {
        await this.connection.send("browsingContext.navigate", { context: this.context, url, wait: "complete" });
    }

    async evaluateExpression(expression) {
        // As JSON, since BiDi describes objects and arrays in its own format.
        const { result, exceptionDetails } = await this.connection.send("script.evaluate", {
            expression: `(async () => JSON.stringify(await (${expression})))()`,
            target: { context: this.context }, awaitPromise: true, userActivation: true
        });
        if (exceptionDetails) throw new Error(`Page error: ${exceptionDetails.text}`);
        return result.type === "undefined" ? undefined : JSON.parse(result.value);
    }

    mouse(actions) {
        return this.perform([{ type: "pointer", id: "mouse", parameters: { pointerType: "mouse" }, actions }]);
    }

    keys(actions) {
        return this.perform([{ type: "key", id: "keyboard", actions }]);
    }

    perform(actions) {
        return this.connection.send("input.performActions", { context: this.context, actions });
    }

    async withModifiers(modifiers, action) {
        if (modifiers & ~2) throw new Error("Only the Ctrl modifier (2) is supported");
        if (modifiers) await this.keys([{ type: "keyDown", value: keyValues.Control }]);
        await action();
        if (modifiers) await this.keys([{ type: "keyUp", value: keyValues.Control }]);
    }

    async clickAt(x, y, button, modifiers) {
        const number = { left: 0, middle: 1, right: 2 }[button];
        await this.withModifiers(modifiers, () => this.mouse([
            move(x, y), { type: "pointerDown", button: number }, { type: "pointerUp", button: number }
        ]));
    }

    async hoverAt(x, y) {
        await this.mouse([move(x, y)]);
    }

    async wheelAt(x, y, deltaY, modifiers) {
        await this.withModifiers(modifiers, () => this.perform([{
            type: "wheel", id: "wheel", actions: [{ type: "scroll", x: Math.round(x), y: Math.round(y), deltaX: 0, deltaY }]
        }]));
    }

    // Firefox starts the drag and fires its dragenter and dragover events, but a pointerUp does not end a drag
    // in headless mode. The drop is dispatched instead, if the last dragover accepted it as a real drop needs.
    async dragBetween(from, to) {
        await this.evaluate(() => {
            const drag = window.__test.drag = { source: null, target: null };
            addEventListener("dragstart", event => {
                drag.source = event.target;
                drag.data = new DataTransfer();
                for (const type of event.dataTransfer.types) drag.data.setData(type, event.dataTransfer.getData(type));
            }, { once: true });
            addEventListener("dragover", drag.onDragOver = event => { drag.target = event.defaultPrevented ? event.target : null; });
        });
        const steps = Array.from({ length: 5 }, (_, n) => move(from.x + (to.x - from.x) * (n + 1) / 5, from.y + (to.y - from.y) * (n + 1) / 5, 20));
        await this.mouse([move(from.x, from.y), { type: "pointerDown", button: 0 }, ...steps, { type: "pause", duration: 100 }, { type: "pointerUp", button: 0 }]);
        return this.evaluate((clientX, clientY) => {
            const { source, target, data, onDragOver } = window.__test.drag;
            removeEventListener("dragover", onDragOver);
            const options = { bubbles: true, cancelable: true, composed: true, clientX, clientY, dataTransfer: data };
            target?.dispatchEvent(new DragEvent("drop", options));
            source?.dispatchEvent(new DragEvent("dragend", options));
            return !!source;
        }, to.x, to.y);
    }

    async type(text) {
        await this.keys([...text].flatMap(value => [{ type: "keyDown", value }, { type: "keyUp", value }]));
    }

    async press(key) {
        await this.type(keyValues[key]);
    }

    async screenshotData() {
        return (await this.connection.send("browsingContext.captureScreenshot", { context: this.context })).data;
    }

    async close() {
        this.connection.listeners.delete(this.listener);
        await this.connection.send("browser.removeUserContext", { userContext: this.userContext }).catch(() => {});
    }
}

module.exports = {
    FirefoxPage,
    args: profileDir => ["--headless", "--no-remote", "--profile", profileDir, "--remote-debugging-port=0", "about:blank"],
    urlPattern: /WebDriver BiDi listening on (ws:\/\/\S+)/,
    urlSuffix: "/session",
    connect: connection => connection.send("session.new", { capabilities: {} }),
    openPage: FirefoxPage.open,
    quit: connection => connection.send("browser.close")
};
