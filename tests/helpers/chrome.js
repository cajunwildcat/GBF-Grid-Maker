// Drives Chrome or Edge through the DevTools protocol.
const { Page, grandCypherURL, startScript } = require("./page.js");

const keyCodes = { Enter: 13, Escape: 27, Tab: 9, ArrowDown: 40, ArrowUp: 38, Backspace: 8, Shift: 16, Control: 17 };

class ChromePage extends Page {
    // Each page has its own browser context, so it starts without another page's saved settings.
    static async open(connection, server, grandCypherResponse, { width = 1600, height = 1000, localStorage = {} } = {}) {
        const { browserContextId } = await connection.send("Target.createBrowserContext");
        const { targetId } = await connection.send("Target.createTarget", { url: "about:blank", browserContextId });
        const { sessionId } = await connection.send("Target.attachToTarget", { targetId, flatten: true });
        const page = new ChromePage(connection, server);
        Object.assign(page, { browserContextId, sessionId, grandCypherResponse });
        page.listener = message => page.onEvent(message);
        connection.listeners.add(page.listener);
        await page.send("Page.enable");
        await page.send("Runtime.enable");
        await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
        await page.send("Page.addScriptToEvaluateOnNewDocument", { source: startScript(localStorage) });
        await page.send("Fetch.enable", { patterns: [{ urlPattern: `${grandCypherURL}*` }] });
        return page;
    }

    onEvent({ sessionId, method, params }) {
        if (sessionId !== this.sessionId) return;
        if (method === "Fetch.requestPaused") this.serveGrandCypher(params).catch(() => {});
        if (method === "Runtime.consoleAPICalled" && params.type === "error") {
            this.consoleErrors.push(params.args.map(arg => arg.value ?? arg.description).join(" "));
        }
    }

    send(method, params) {
        return this.connection.send(method, params, this.sessionId);
    }

    async serveGrandCypher({ requestId, request }) {
        const response = this.grandCypherResponse(request.url);
        if (!response) return this.send("Fetch.continueRequest", { requestId });
        return this.send("Fetch.fulfillRequest", {
            requestId, responseCode: response.status, responseHeaders: response.headers, body: response.body
        });
    }

    async goto(url) {
        const loaded = this.connection.waitForEvent(message => message.sessionId === this.sessionId && message.method === "Page.loadEventFired");
        const result = await this.send("Page.navigate", { url });
        if (result.errorText) throw new Error(`Could not open ${url}: ${result.errorText}`);
        await loaded;
    }

    async evaluateExpression(expression) {
        const { result, exceptionDetails } = await this.send("Runtime.evaluate", {
            expression, awaitPromise: true, returnByValue: true, userGesture: true
        });
        if (exceptionDetails) {
            throw new Error(`Page error: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
        }
        return result.value;
    }

    mouse(type, x, y, params = {}) {
        return this.send("Input.dispatchMouseEvent", { type, x, y, ...params });
    }

    async clickAt(x, y, button, modifiers) {
        const buttons = { left: 1, right: 2, middle: 4 }[button];
        await this.mouse("mouseMoved", x, y, { modifiers });
        await this.mouse("mousePressed", x, y, { button, buttons, clickCount: 1, modifiers });
        await this.mouse("mouseReleased", x, y, { button, buttons: 0, clickCount: 1, modifiers });
    }

    async hoverAt(x, y) {
        await this.mouse("mouseMoved", x, y);
    }

    async wheelAt(x, y, deltaY, modifiers) {
        await this.mouse("mouseWheel", x, y, { deltaX: 0, deltaY, modifiers });
    }

    async dragBetween(from, to) {
        await this.send("Input.setInterceptDrags", { enabled: true });
        const intercepted = this.connection.waitForEvent(message => message.sessionId === this.sessionId && message.method === "Input.dragIntercepted");
        await this.mouse("mouseMoved", from.x, from.y);
        await this.mouse("mousePressed", from.x, from.y, { button: "left", buttons: 1, clickCount: 1 });
        for (let step = 1; step <= 5; step++) {
            await this.mouse("mouseMoved", from.x + (to.x - from.x) * step / 5, from.y + (to.y - from.y) * step / 5, { button: "left", buttons: 1 });
        }
        const event = await Promise.race([intercepted, new Promise(resolve => setTimeout(() => resolve(null), 3000))]);
        await this.send("Input.setInterceptDrags", { enabled: false });
        if (event) {
            for (const type of ["dragEnter", "dragOver", "drop"]) {
                await this.send("Input.dispatchDragEvent", { type, x: to.x, y: to.y, data: event.params.data });
            }
        }
        await this.mouse("mouseReleased", to.x, to.y, { button: "left", buttons: 0, clickCount: 1 });
        return !!event;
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

    async screenshotData() {
        return (await this.send("Page.captureScreenshot", { format: "png" })).data;
    }

    async close() {
        this.connection.listeners.delete(this.listener);
        await this.connection.send("Target.disposeBrowserContext", { browserContextId: this.browserContextId }).catch(() => {});
    }
}

module.exports = {
    ChromePage,
    // --no-startup-window: with a startup window, Chrome on Windows first uses the shell about 2.5 seconds after
    // launch, in the middle of a test. That loads installed shell extensions into Chrome, and ExplorerPatcher often
    // crashes it then (0xc0000005): two threads patch ExplorerFrame.dll at once. Without the window, Chrome loads
    // them right after launch, where this has not been seen.
    args: userDataDir => [
        "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${userDataDir}`,
        "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking",
        "--disable-component-update", "--disable-sync", "--mute-audio", "--hide-scrollbars",
        "--force-device-scale-factor=1", "--window-size=1600,1000", "--no-startup-window"
    ],
    urlPattern: /DevTools listening on (ws:\/\/\S+)/,
    connect: async () => {},
    openPage: ChromePage.open,
    quit: connection => connection.send("Browser.close")
};
