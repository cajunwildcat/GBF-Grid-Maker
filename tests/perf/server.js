// The load time test's web servers. They serve the app, The GrandCypher's data and images, and the CDN
// libraries from this machine over a simulated network connection, so that every browser is throttled the
// same way and no run depends on the real network. Text files are rewritten to load everything from here.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const zlib = require("node:zlib");
const { grandCypherDir, repoRoot } = require("../helpers/browser.js");
const { grandCypherURL } = require("../helpers/page.js");

const cdnHosts = ["cdn.jsdelivr.net", "unpkg.com", "code.jquery.com", "cdnjs.cloudflare.com"];
const cdnPattern = new RegExp(`https://(${cdnHosts.map(host => host.replaceAll(".", "\\.")).join("|")})/`, "g");
// The CDN libraries are downloaded once and kept here. Delete the folder to download them again.
const cdnCacheDir = path.join(os.tmpdir(), "grid-maker-perf-cdn");

const textTypes = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml"
};
const binaryTypes = {
    ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".ico": "image/x-icon",
    ".ttf": "font/ttf", ".woff": "font/woff", ".woff2": "font/woff2"
};

// Runs in the page before the app's scripts. Times are in milliseconds since navigation started.
const startProbe = `<script>
window.__perf = { marks: {} };
window.__perf.mark = name => { window.__perf.marks[name] ??= performance.now(); };
addEventListener("DOMContentLoaded", () => __perf.mark("domContentLoaded"));
addEventListener("load", () => __perf.mark("load"));
// Item data is loaded and the grid is set up: window.onload (main.js) has run to its end.
(function poll() {
    if (typeof dropdown !== "undefined" && dropdown) __perf.mark("ready");
    else setTimeout(poll, 5);
})();
</script>`;
// Runs right after main.js, to time the image that an image=1 link generates.
const imageProbe = `<script>
{
    const generate = generateImage;
    generateImage = async function (...args) {
        await generate.apply(this, args);
        if (document.querySelector("#image-popup")) __perf.mark("image");
    };
}
</script>`;

function insertAfter(text, marker, addition) {
    if (!text.includes(marker)) throw new Error(`The load time test expects "${marker}" in index.html`);
    return text.replace(marker, () => marker + addition);
}

function rewrite(text, file, assetOrigin) {
    text = text.replaceAll(grandCypherURL, `${assetOrigin}/gc/`).replace(cdnPattern, `${assetOrigin}/cdn/$1/`);
    if (path.extname(file) === ".html") {
        // Web fonts are left out: they are not the app's to speed up, and their many files add noise.
        text = text.replace(/<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g, "");
    }
    if (path.resolve(file) === path.join(repoRoot, "index.html")) {
        text = insertAfter(text, "<head>", startProbe);
        text = insertAfter(text, `<script src="main.js"></script>`, imageProbe);
    }
    return text;
}

async function cdnFile(urlPath) {
    const file = path.join(cdnCacheDir, encodeURIComponent(urlPath));
    if (!fs.existsSync(file)) {
        const response = await fetch(`https://${urlPath}`);
        if (!response.ok) throw new Error(`Could not download https://${urlPath}: HTTP ${response.status}`);
        fs.mkdirSync(cdnCacheDir, { recursive: true });
        fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
    }
    return fs.readFileSync(file);
}

// Downloads the libraries the pages load, so no measured load waits for a CDN.
async function downloadLibraries() {
    for (const page of ["index.html", "verifier/index.html"]) {
        const html = fs.readFileSync(path.join(repoRoot, page), "utf8");
        for (const match of html.matchAll(/(?:src|href)="\s*https:\/\/([^"]+?)\s*"/g)) {
            if (cdnHosts.includes(match[1].split("/")[0])) await cdnFile(match[1]);
        }
    }
}

function fileInside(root, urlPath) {
    const file = path.resolve(root, "." + decodeURIComponent(urlPath));
    if (!file.startsWith(path.resolve(root) + path.sep)) return null;
    return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// One connection shared by every response: each waits for the latency (a round trip), then its bytes take
// turns with the others at the bandwidth.
class Link {
    constructor() {
        this.configure({ latency: 0, mbps: Infinity, noStore: false });
        this.freeAt = 0;
        this.active = 0;
        this.lastActivity = performance.now();
        this.requests = 0;
        this.bytes = 0;
    }

    configure({ latency, mbps, noStore }) {
        Object.assign(this, { latency, bytesPerMs: mbps * 1e6 / 8 / 1000, noStore });
    }

    resetCounts() {
        this.requests = 0;
        this.bytes = 0;
    }

    // Milliseconds since the last response finished, or 0 while one is being sent.
    idleFor() {
        return this.active ? 0 : performance.now() - this.lastActivity;
    }

    async send(res, status, headers, body) {
        this.active++;
        this.requests++;
        try {
            await sleep(this.latency);
            if (res.destroyed) return;
            res.writeHead(status, { ...headers, "Content-Length": body.length });
            const chunkSize = Math.max(16384, Math.min(Math.round(this.bytesPerMs * 20), 1 << 20));
            for (let start = 0; start < body.length && !res.destroyed; start += chunkSize) {
                const chunk = body.subarray(start, start + chunkSize);
                this.freeAt = Math.max(this.freeAt, performance.now()) + chunk.length / this.bytesPerMs;
                const wait = this.freeAt - performance.now();
                if (wait > 1) await sleep(wait);
                res.write(chunk);
                this.bytes += chunk.length;
            }
            res.end();
        } finally {
            this.active--;
            this.lastActivity = performance.now();
        }
    }
}

// The app and its data are on two origins, as they are on the live site's CDNs, so browsers open their
// connections separately. (The live hosts use HTTP/2; these use HTTP/1.1, six connections per origin.)
async function startServers() {
    if (!grandCypherDir) throw new Error("The load time test needs a The GrandCypher checkout; set GRANDCYPHER_DIR.");
    await downloadLibraries();
    const link = new Link();
    const cache = new Map();
    let assetOrigin;

    async function responseFor(urlPath, fromApp) {
        let file, content;
        if (fromApp) file = fileInside(repoRoot, urlPath === "/" ? "/index.html" : urlPath);
        else if (urlPath.startsWith("/gc/")) file = fileInside(grandCypherDir, urlPath.slice(3));
        else if (urlPath.startsWith("/cdn/")) {
            const cdnPath = urlPath.slice(5);
            if (cdnHosts.includes(cdnPath.split("/")[0])) {
                content = await cdnFile(cdnPath);
                // Some CDN URLs have no file extension.
                file = path.extname(cdnPath) ? cdnPath : `${cdnPath}.js`;
            }
        }
        if (!file) return null;
        const extension = path.extname(file).toLowerCase();
        const type = textTypes[extension] ?? binaryTypes[extension] ?? "application/octet-stream";
        content ??= fs.readFileSync(file);
        if (!textTypes[extension]) return { type, body: content };
        return { type, body: zlib.gzipSync(rewrite(content.toString("utf8"), file, assetOrigin)), encoding: "gzip" };
    }

    async function handle(req, res, fromApp) {
        const urlPath = new URL(req.url, "http://localhost").pathname;
        const key = `${fromApp}${urlPath}`;
        if (!cache.has(key)) cache.set(key, responseFor(urlPath, fromApp));
        const found = await cache.get(key);
        if (!found) return link.send(res, 404, { "Access-Control-Allow-Origin": "*" }, Buffer.alloc(0));
        await link.send(res, 200, {
            "Content-Type": found.type, "Access-Control-Allow-Origin": "*",
            // GitHub Pages caches for 10 minutes.
            "Cache-Control": link.noStore ? "no-store" : "max-age=600",
            ...(found.encoding ? { "Content-Encoding": found.encoding } : {})
        }, found.body);
    }

    const listen = fromApp => new Promise(resolve => {
        const server = http.createServer((req, res) => handle(req, res, fromApp).catch(error => {
            console.error(`Could not serve ${req.url}:`, error.message);
            res.destroy();
        }));
        server.listen(0, "127.0.0.1", () => resolve(server));
    });
    const app = await listen(true);
    const assets = await listen(false);
    assetOrigin = `http://127.0.0.1:${assets.address().port}`;

    return {
        url: `http://127.0.0.1:${app.address().port}/`,
        assetOrigin,
        link,
        close: () => Promise.all([app, assets].map(server => new Promise(done => {
            server.close(done);
            server.closeAllConnections();
        })))
    };
}

module.exports = { startServers };
