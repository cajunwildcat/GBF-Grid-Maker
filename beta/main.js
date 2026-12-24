let cOptions = [];
let wOptions = [];
let sOptions = [];
let abilityOptions = [];
let clOptions = [];
let minoOptions = [];
let shieldOptions = [];
let bulletOptions = [];
const elements = { "fire": 1, "water": 2, "earth": 3, "wind": 4, "light": 5, "dark": 6 };
const weaponTypes = { "sabre": 1, "dagger": 2, "spear": 3, "axe": 4, "staff": 5, "gun": 6, "melee": 7, "bow": 8, "harp": 9, "katana": 10 };
const worldHarps = [1040815000, 1040815100, 1040815200, 1040815300, 1040815400];
const beastSummons = [2040376000, 2040377000, 2040378000, 2040379000, 2040449000, 2040450000];
const cipherBeastWeapons = ["Baihu Claw", "Qinglong Spear", "Ray of Zhuque", "Xuanwu Mace"];
const auxClasses = ["Gladiator", "Chrysaor", "Iatromantis", "Street King", "Viking"];
let teamData = {};
let characters, summons, weapons, abilities, classes, minos, shields, bullets;
let characterIDs = {}, summonIDs = {}, weaponIDs = {};
let filters = {
    characters: ["any"],
    weapons: ["any"],
    summons: ["any"]
}
let unlimited = false;
let jp = false;
let rightSideContent = "none";
// Set while a URL import with image=1 generates its image; grid stats wait until it finishes.
let gridStatsPausedForImage = false;
let gridStatsUpdateQueued = false;
let gridStatsHP = { mc: 100, char1: 100, char2: 100, char3: 100 };
// Flat ATK and HP the grid stats don't calculate (EMPs, Over Mastery, …), added to each main ally's base ATK and HP. Set by
// the grid stats table's Bonus inputs, the verifier's EMP import and saved character EMPs.
let gridStatsBonusAtk = { mc: 0, char1: 0, char2: 0, char3: 0 };
let gridStatsBonusHp = { mc: 0, char1: 0, char2: 0, char3: 0 };
// The character each main ally slot's bonus ATK and HP were last checked against (applySavedCharEmps).
const bonusCharIds = {};
// Slots whose character has had saved EMPs, so their bonuses leave with them even if the saved data is deleted.
const bonusFromEmps = {};
let gridStatsTurn = 1;
// Whether grid stats assume an Arcarum battle (enables Arcarum-only skills such as Sephira).
let gridStatsArcarum = false;
// Whether a crit buff guarantees critical hits, enabling crit-only stats regardless of the grid's crit rate.
let gridStatsBuffCrit = false;
let gridStatsInputTimer = null;
let djeeta = true;
let enforcePossibleGrid = false;

// Seasonal series: search tag prefix (e.g. "S.Vira") and Japanese summon name suffix.
const seasonalSeries = [
    { match: "grand", tag: "G", jp: "リミテッド" },
    { match: "summer", tag: "S", jp: "水着" },
    { match: "halloween", tag: "H", jp: "ハロウィン" },
    { match: "holiday", tag: "C", jp: "クリスマス" },
    { match: "yukata", tag: "Y", jp: "浴衣" },
    { match: "valentine", tag: "V", jp: "バレンタイン" },
    { match: "formal", tag: "F", jp: "ドレスアップ" }
];

function matchingSeries(series) {
    const lower = series?.toLowerCase() ?? "";
    return seasonalSeries.filter(s => lower.includes(s.match));
}

// The first configured alias list for an item's full name, base name, ID, or extra keys.
function findAliases(name, id, ...extraKeys) {
    return [name, name.split(" (")[0], id, ...extraKeys].map(key => aliases[key]).find(Boolean) ?? [];
}

// Start downloading item data as soon as this script runs, so it loads alongside the page's images
// instead of after them; window.onload waits for it.
const minDataPromise = fetch("https://cajunwildcat.github.io/The-GrandCypher/grid-maker-mins.json")
    .then(response => response.json());

window.onload = async (e) => {
    // importURL resumes grid stats once the requested image is generated.
    const pageParams = new URLSearchParams(window.location.search);
    if (pageParams.get("image")) gridStatsPausedForImage = true;
    setupStaticButtons();

    const minData = await minDataPromise;
    characters = minData.characters;
    for (let id in characters) {
        let c = characters[id];
        let name = c.pageName;
        characterIDs[name] = id;

        let metas = [id.toString()];
        let jpname = c.jpPageName ? c.jpPageName : name;
        for (const series of matchingSeries(c.series)) metas.push(`${series.tag}.${name.split(" (")[0]}`);
        metas.push(...findAliases(name, id));

        let weight = 0;
        if (weights[name]) weight = weights[name];

        cOptions.push({
            label: name,
            jplabel: jpname,
            metatags: metas,
            weight: weight
        });
    }

    summons = minData.summons;
    for (let id in summons) {
        let s = summons[id];
        let name = s.pageName;
        summonIDs[name] = id;

        let weight = 0;
        if (weights[name]) weight = weights[name];
        else if (s.series == "omega") weight = 1;
        else if (s.series == "optimus") weight = 1;
        else if (s.series == "odious") weight = 1;
        else if (s.series == "collab") weight = -1;

        let metas = [id.toString(), ...findAliases(name, id, name.split(' Omega')[0])];
        let jpname = s.jpname;
        for (const series of matchingSeries(s.series)) {
            metas.push(`${series.tag}.${name.split(" (")[0]}`);
            jpname += ` (${series.jp})`;
        }
        if (name.includes("(SSR)")) jpname += " (SSR)";
        if (name.includes("(SR)")) jpname += " (SR)";

        sOptions.push({
            label: name,
            jplabel: jpname,
            metatags: metas,
            weight: weight
        });
    }

    weapons = minData.weapons;
    for (let id in weapons) {
        let w = weapons[id];
        let name = w.pageName;
        weaponIDs[name] = id;

        let weight = 0;
        if (weights[name]) weight = weights[name];
        else if (w.series == "dark opus") weight = 10;
        else if (w.series == "collab") weight = -1;

        let jpname = w.jpname;
        if (jpname) {
            if (name.includes("(Fire)")) jpname += " (火)";
            if (name.includes("(Water)")) jpname += " (水)";
            if (name.includes("(Earth)")) jpname += " (土)";
            if (name.includes("(Wind)")) jpname += " (風)";
            if (name.includes("(Light)")) jpname += " (光)";
            if (name.includes("(Dark)")) jpname += " (闇)";
            if (name.includes("(Promo)")) jpname += " (特典)";
            if (name.includes("(SSR)")) jpname += " (SSR)";
            if (name.includes("(SR)")) jpname += " (SR)";
            if (name.includes("(R)")) jpname += " (R)";
        }
        else jpname = name;

        let metas = [id.toString()];
        const unaccentedName = name.normalize("NFD")
            .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
            .replace(/[łŁ]/g, letter => letter === "ł" ? "l" : "L");
        if (unaccentedName !== name) metas.push(unaccentedName);
        if (w.character) metas.push(`${w.character.split(" (")[0]} ${w.type}`);
        metas.push(...findAliases(name, id));

        wOptions.push({
            label: name,
            jplabel: jpname,
            metatags: metas,
            weight: weight
        });
    }

    abilities = minData.abilities;
    //Abilities that are sub options from a selectable ability or otherwise not settable
    let abilityExclusions = ["Affliction Arrow", "Sweeping Arrow", "Deepshot Arrow", "Ensemble of Heroes", "Ensemble of Warriors", "Sky Splitter", "Salt of Cleansing Spirits", "Combat Spirit Infusion", "Spirit Suppression"]
    for (let id in abilities) {
        let abil = abilities[id];
        if (abil.ix == "s1" || abilityExclusions.includes(abil.name)) continue;

        let metas = [id, ...(aliases[id] ?? [])];

        abilityOptions.push({
            label: abil.name,
            jplabel: abil.jpname ? abil.jpname : abil.name,
            metatags: metas,
            weight: weights[id] ? weights[id] : 0
        });
    }

    classes = minData.classes;
    for (let id in classes) {
        const cl = classes[id];
        let metas = [cl.imgid, cl.jpname, id.toString(), ...(aliases[cl.name] ?? [])];

        clOptions.push({
            label: cl.name,
            jplabel: cl.jpname ? cl.jpname : cl.name,
            metatags: metas,
            weight: weights[id] ? weights[id] : 0
        });
    }

    minos = minData.minos;
    for (let id in minos) {
        let m = minos[id];
        let metas = [id, ...(aliases[m.name] ?? [])];

        minoOptions.push({
            label: m.name,
            jplabel: m.jpname,
            metatags: metas,
            weight: weights[m.name] ? weights[m.name] : 0
        });
    }

    shields = minData.shields;
    for (let id in shields) {
        let s = shields[id];
        let metas = [id, ...(aliases[s.name] ?? [])];

        shieldOptions.push({
            label: s.name,
            jplabel: s.jpname,
            metatags: metas,
            weight: weights[s.name] ? weights[s.name] : 0
        });
    }

    bullets = minData.bullets;
    for (let id in bullets) {
        let b = bullets[id];
        let type = ["", "parabellum", "rifle", "cartridge", "aetherial"][id.toString()[0]];
        b.type = type;
        let metas = [id, ...(aliases[b.name] ?? [])];

        bulletOptions.push({
            label: b.name,
            jplabel: b.jpname,
            metatags: metas,
            // The commonly used bullets have aliases; they come first, highest level first.
            weight: weights[b.name] ?? (aliases[b.name] ? 1 + bulletLevel(id) / 100 : 0)
        });
    }

    setupButtonSearch();

    // Make character grid elements draggable
    InitTeamContainer()

    // Make summon grid elements draggable
    InitSummonsContainer();

    // Make weapon grid elements draggable
    InitWeaponsContainer();

    importURL(pageParams);
    scheduleGridStatsUpdate();
};

const optionSets = {
    classes: clOptions,
    characters: cOptions,
    weapons: wOptions,
    summons: sOptions,
    skills: abilityOptions,
    opusSkill2: opusSkillOptions.skill2,
    opusSkill3: opusSkillOptions.skill3,
    ccwSkill2: ccwSkillOptions.skill2,
    draconicSkill2: draconicSkillOptions.skill2,
    draconicSkill3: draconicSkillOptions.skill3,
    ultimaSkill1: ultimaSkillOptions.skill1,
    ultimaSkill2: ultimaSkillOptions.skill2,
    ultimaSkill3: ultimaSkillOptions.skill3,
    destroyerSkill3: destroyerSkillOptions.skill3,
    mino: minoOptions,
    shield: shieldOptions,
    bullet: bulletOptions
};
let currentOptions = [];
let filteredOptions = [];
let activeButton = null;
let activeIndex = -1;
let dropdown;
let searchInput;
let optionsList;

function filterSearchOptions(options, search) {
    const searchTerm = search.trim().toLowerCase();
    if (!searchTerm) return options;

    const canMatchInitials = searchTerm.length >= 2 && /^[\p{L}\p{N}]+$/u.test(searchTerm);
    const matchesInitials = label => canMatchInitials && !!label &&
        (label.toLowerCase()
            .replace(/\(\s*(?:fire|water|earth|wind|light|dark|火|水|土|風|光|闇)\s*\)/gu, " ")
            .match(/[\p{L}\p{N}]+/gu) || [])
            .map(word => Array.from(word)[0]).join("").startsWith(searchTerm);

    return options.map(option => {
        const label = option.label.toLowerCase();
        const jplabel = option.jplabel?.toLowerCase();
        return {
            option,
            exact: label === searchTerm || jplabel === searchTerm,
            initials: matchesInitials(option.label) || matchesInitials(option.jplabel),
            matches: label.includes(searchTerm) || jplabel?.includes(searchTerm) ||
                option.metatags.some(tag => tag.toLowerCase().includes(searchTerm))
        };
    }).filter(result => result.matches || result.initials)
        .sort((a, b) =>
            Number(b.exact) - Number(a.exact) ||
            Number(b.initials) - Number(a.initials) ||
            (b.option.weight ?? 0) - (a.option.weight ?? 0)
        ).map(result => result.option);
}

function setupButtonSearch() {
    dropdown = document.getElementById('dropdown');
    searchInput = document.getElementById('searchInput');
    optionsList = document.getElementById('optionsList');
    // Handle keyboard navigation
    searchInput.addEventListener('keydown', (e) => {
        const items = optionsList.querySelectorAll('li');
        if (e.key === 'Escape') {
            searchInput.value = '';
            filteredOptions = currentOptions;
            renderOptions(filteredOptions);
            positionDropdown();
            activeIndex = -1; // Reset active index
        } else if (items.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            activeIndex = (activeIndex + 1) % items.length;
            updateActiveOption(true);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            activeIndex = (activeIndex - 1 + items.length) % items.length;
            updateActiveOption(true);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (activeIndex === -1 && items.length > 0) {
                activeIndex = 0; // Default to the top option if none is selected
                updateActiveOption();
            }
            if (activeIndex >= 0) {
                const selectedOption = currentOptions[currentOptions.indexOf(filteredOptions[activeIndex])];
                setButtonToItem(activeButton, activeButton.dataset.options, selectedOption);
                let nextButton = document.querySelector(`[tabIndex='${activeButton.tabIndex + 1}']`);
                hideDropdown();
                nextButton?.focus();
            }
        }
    });

    // Filter options on input
    searchInput.addEventListener('input', () => {
        filteredOptions = filterSearchOptions(currentOptions, searchInput.value);
        renderOptions(filteredOptions);
        positionDropdown();
        activeIndex = 0; // Reset active index
    });

    window.addEventListener('resize', () => positionDropdown(true));
    window.addEventListener('scroll', () => positionDropdown(true));

    // Attach event listeners to grid input buttons
    document.querySelectorAll('.grid-input').forEach(button => {
        button.addEventListener('click', (event) => gridInputClick(event));

        // middle clicks - opens wiki page
        button.addEventListener("mousedown", (event) => {
            if (event.button === 1 && button.dataset.itemId &&
                ["classes", "characters", "weapons", "summons"].includes(button.dataset.options)) {
                // Chrome's auto-scroll otherwise consumes the middle click.
                event.preventDefault();
            }
        });
        button.addEventListener("auxclick", (event) => {
            event.preventDefault();

            const itemId = button.dataset.itemId;
            if (!itemId) return;
            const option = button.dataset.options;
            let url = "https://gbf.wiki/";

            // 1 represents the middle mouse button
            if (event.button === 1) {
                switch (option) {
                    case "classes":
                        url += teamData.mc;
                        break;

                    case "characters":
                        url += characters[itemId].pageName;
                        break;

                    case "weapons":
                        url += weapons[itemId].pageName;
                        break;

                    case "summons":
                        url += summons[itemId].pageName;
                        break;

                    default:
                        break;
                }
                if (!url) return;
                window.open(url, "_blank");
            }
        });

        //right click - clears content
        button.oncontextmenu = (e) => gridInputContextMenu(e);
        if (button.classList.contains("skill")) [...button.children].forEach(e => e.oncontextmenu = (e) => gridInputContextMenu(e, button));

        //janky workaround for searching on any key press
        button.onkeydown = (e) => {
            if (e.key === "Tab" || e.key === "Shift" || e.key === "Control" || e.key === "Alt") return;
            button.click();
            searchInput.focus();
        }
    });
    // Hide dropdown when clicking outside
    document.addEventListener('click', (event) => {
        if (document.querySelector("#uncap-dropdown") && !document.querySelector("#uncap-dropdown").contains(event.target)) {
            document.querySelector("#uncap-dropdown")?.parentElement.click();
        }
        if (!dropdown.contains(event.target) && (event.target.nodeName !== 'BUTTON' && event.target.parentElement?.nodeName !== 'BUTTON')) {
            hideDropdown();
        }
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === "Escape" && document.querySelector(".popup")) {
            document.querySelector("#close-popup-button").click();
        }
    });

    document.querySelectorAll(".filter-button").forEach(button => {
        let cat = button.parentElement.id.replace("-filters", "");
        if (button.dataset.filterEnabled == "true") {
            filters[cat].push(button.dataset.filter);
        }
        button.onclick = (e) => {
            if (e.ctrlKey) {
                button.dataset.filterEnabled = "true";
                filters[cat].push(button.dataset.filter);
                document.querySelectorAll(`#${cat}-filters .filter-button[data-filter-type="${button.dataset.filterType}"]`).forEach(b => {
                    if (b !== button && b.dataset.filterEnabled === button.dataset.filterEnabled) b.click();
                });
                if (e.shiftKey) {
                    document.querySelectorAll(`.filter-button[data-filter="${button.dataset.filter}"]`).forEach(b => {
                        if (b !== button) b.dispatchEvent(new MouseEvent("click", { ctrlKey: true }));
                    });
                }
                return;
            }
            if (button.dataset.filterEnabled == "true") {
                button.dataset.filterEnabled = "false";
                filters[cat].splice(filters[cat].indexOf(button.dataset.filter), 1);
            } else {
                button.dataset.filterEnabled = "true";
                filters[cat].push(button.dataset.filter);
            }

            if (e.shiftKey) {
                document.querySelectorAll(`.filter-button[data-filter="${button.dataset.filter}"]`).forEach(b => {
                    if (b.dataset.filterEnabled !== button.dataset.filterEnabled) b.click();
                });
            }
        };
    });
}

function setupStaticButtons() {
    //wikitext import/export
    document.querySelector("#export-wikitext-button").onclick = () => {
        document.querySelector("#import-export-text").value = exportWikiText();
    }

    document.querySelector("#import-wikitext-button").onclick = () => {
        importWikiTextV2(document.querySelector("#import-export-text").value);
    }

    document.querySelector("#import-export-text").onkeydown = (e) => {
        if (e.key == "Escape") {
            document.querySelector("#import-export-text").value = "";
        }
    }

    if (typeof setupSavedTeams === "function") setupSavedTeams();
    const verifierButton = document.querySelector("#open-verifier-button");
    if (verifierButton) verifierButton.onclick = () => openVerifier();
    const maxPlusMarksButton = document.querySelector("#max-plus-marks-button");
    if (maxPlusMarksButton) maxPlusMarksButton.onclick = () => applyMaxPlusMarks();
    const maxGearPlusMarksButton = document.querySelector("#max-gear-plus-marks-button");
    if (maxGearPlusMarksButton) maxGearPlusMarksButton.onclick = () => applyMaxPlusMarks(["weapons", "summons"]);

    //url exports
    document.querySelector("#export-url-button").onclick = (e) => {
        navigator.clipboard.writeText(exportURL());
        e.target.textContent = jp ? "コピーしました" : "Copied!";
        setTimeout(() => {
            e.target.textContent = e.target.dataset[`${jp ? "jp" : "en"}label`];
        }, 2500)
    }

    //drawer buttons
    document.querySelector("#show-filters-button").onclick = e => {
        let collapsed = document.querySelector("#filters").classList.toggle("filter-transition");
        if (collapsed) {
            e.target.dataset.enlabel = "↓ Hide Filters ↓";
            e.target.dataset.jplabel = "↓ 検索フィルターを非表示にする ↓";
        }
        else {
            e.target.dataset.enlabel = "↑ Show Filters ↑";
            e.target.dataset.jplabel = "↑ 検索フィルターを表示 ↑";
        }
        e.target.textContent = jp ? e.target.dataset.jplabel : e.target.dataset.enlabel;

    }

    document.querySelector("#collapse-extra-grid-button").onclick = e => {
        let collapsed = e.target.parentElement.classList.toggle("collapsed");
        if (collapsed) {
            e.target.dataset.enlabel = "↓ Show Extra Grid ↓";
            e.target.dataset.jplabel = "↓ その他の武器を表示 ↓";
        }
        else {
            e.target.dataset.enlabel = "↑ Hide Extra Grid ↑";
            e.target.dataset.jplabel = "↑ 追加の武器を非表示にする ↑";
        }
        e.target.textContent = jp ? e.target.dataset.jplabel : e.target.dataset.enlabel;
        getSetLocalStorage("extra-collapsed", collapsed);
    }
    if (!getSetLocalStorage("extra-collapsed")) {
        document.querySelector("#collapse-extra-grid-button").click();
    }

    document.querySelector("#unlimited-toggle-button").onclick = () => {
        if (!unlimited) toggleUnlimited();
    }
    document.querySelector("#standard-toggle-button").onclick = () => {
        if (unlimited) toggleUnlimited();
    }

    document.querySelector("#copy-image-button").onclick = generateImage;

    document.querySelector("#help-button").onclick = showHelpPopup;

    const savedRightSideContent = getSetLocalStorage("rightSideContent");
    const rightSideOptions = gridStatsOffered() ? ["none", "wiki", "stats"] : ["none", "wiki"];
    setRightSideContent(rightSideOptions.includes(savedRightSideContent)
        ? savedRightSideContent : getSetLocalStorage("showWiki") === true ? "wiki" : "none");
    if (getSetLocalStorage("lang") == "jp") toggleLang("jp");
    enforcePossibleGrid = getSetLocalStorage("enforcePossibleGrid") === true;
    djeeta = getSetLocalStorage("djeeta") !== false;
}

// Switches between the standard and unlimited party, also when an import fills char6–char8.
function toggleUnlimited() {
    document.querySelector("#unlimited-toggle-button").classList.toggle("toggled", !unlimited);
    document.querySelector("#standard-toggle-button").classList.toggle("toggled", unlimited);
    document.querySelector("#team-spread").classList.toggle("unlimited");
    [...document.querySelectorAll(".team-members")].forEach(e => e.classList.toggle("unlimited"));
    if (unlimited) {
        [...document.querySelectorAll(".sub-members .grid-input")].forEach(e => e.style.backgroundImage = e.style.backgroundImage.replace("/square/", "/tall/"))
    }
    else {
        [...document.querySelectorAll(".sub-members .grid-input")].forEach(e => e.style.backgroundImage = e.style.backgroundImage.replace("/tall/", "/square/"))
    }
    unlimited = !unlimited;
    // char6–char8 sub ally passives apply only while unlimited.
    scheduleGridStatsUpdate();
}

function toggleLang(lang) {
    lang = lang.toLowerCase();
    switch (lang) {
        case "en": jp = false; break;
        case "jp": jp = true; break;
    }
    getSetLocalStorage("lang", lang);
    [...document.querySelectorAll("*[data-jplabel]")].forEach(e => {
        e.innerHTML = e.dataset[`${lang}label`];
    });
    // update mc skills to show correct language
    [...document.querySelectorAll(`.skill[id*="skill"]`)].forEach(e => {
        if (e.dataset.itemId) { setGridData(e.id, e.dataset.itemId) }
    });
    document.querySelectorAll(".weapon-skill[data-skill-enlabel]").forEach(skill => {
        setWeaponSkillTooltip(skill, jp ? skill.dataset.skillJplabel : skill.dataset.skillEnlabel);
    });
    if (typeof updateSaveTeamButton === "function") updateSaveTeamButton();
}

function setRightSideContent(content) {
    rightSideContent = content;
    getSetLocalStorage("rightSideContent", content);
    document.querySelector("#wiki-controls").classList.toggle("hide", content !== "wiki");
    document.querySelector("#grid-stats").classList.toggle("hide", content !== "stats" || !gridStatsOffered());
    updateGridStatsEnabled();
}

// Whether grid stats and the verifier can be used (gridStatsAvailable, calcData.js).
function gridStatsOffered() {
    return typeof gridStatsAvailable !== "undefined" && gridStatsAvailable;
}

// Grid stats are shown on the right side, or sent to the verifier popout (verifierLink.js). Never while they are not offered.
function gridStatsShown() {
    if (!gridStatsOffered()) return false;
    return rightSideContent === "stats" || (typeof verifierOpen === "function" && verifierOpen());
}

function gridStatsActive() {
    return gridStatsShown() && !gridStatsPausedForImage;
}

// Grid stat calculations, and the missing-skill warnings they produce, run only while the stats panel or the verifier popout
// is shown and no URL-requested image is being generated. renderGridStats rebuilds both when they resume.
// Arcarum battles have no support summon: while grid stats assume Arcarum, the support summon is hidden (but kept, so it
// returns when Arcarum is turned off) and its aura is left out of the calculations.
function supportSummonExcluded() {
    return gridStatsArcarum && gridStatsShown();
}

function updateSupportSummonVisibility() {
    document.querySelector("#s-support")?.classList.toggle("arcarum-hidden", supportSummonExcluded());
}

function updateGridStatsEnabled() {
    updateSupportSummonVisibility();
    updatePlusMarkVisibility();
    enableCalcs = gridStatsActive();
    if (enableCalcs) {
        scheduleGridStatsUpdate();
        return;
    }
    calcData.wSkills = [];
    calcData.sSkills = [];
    calcData.cSkills = [];
    calcData.chars = {};
    calcData.weaps = [];
    document.querySelectorAll(".missing-skill-warning").forEach(warn => warn.remove());
}

function scheduleGridStatsUpdate() {
    if (!gridStatsActive() || gridStatsUpdateQueued) return;
    gridStatsUpdateQueued = true;
    queueMicrotask(() => {
        gridStatsUpdateQueued = false;
        if (gridStatsActive()) renderGridStats();
    });
}

async function importClipboardURL() {
    let text;
    try {
        text = await navigator.clipboard.readText();
    } catch (error) {
        console.error("Could not read the clipboard.", error);
        alert(jp ? "クリップボードを読み取れませんでした。" : "Could not read the clipboard.");
        return;
    }

    let url;
    try {
        url = new URL(text.trim());
    } catch (error) {
        console.error("Clipboard does not contain a valid URL.", error);
        alert(jp ? "クリップボードに有効なURLがありません。" : "The clipboard does not contain a valid URL.");
        return;
    }
    if (!["http:", "https:"].includes(url.protocol) || !isGridURL(url.searchParams)) {
        alert(jp ? "クリップボードに有効な編成URLがありません。" : "The clipboard does not contain a valid grid URL.");
        return;
    }
    try {
        importURL(url.searchParams);
    } catch (error) {
        console.error("Could not import the grid URL.", error);
        alert(jp ? "編成URLをインポートできませんでした。" : "Could not import the grid URL.");
    }
}

// Option sets for weapon skills chosen by the user, by series and 1-based skill number.
const selectableWeaponSkills = {
    "dark opus": { 2: "opusSkill2", 3: "opusSkill3" },
    draconic: { 2: "draconicSkill2", 3: "draconicSkill3" },
    draconicprovenance: { 2: "draconicSkill2", 3: "draconicSkill3" },
    ultima: { 1: "ultimaSkill1", 2: "ultimaSkill2", 3: "ultimaSkill3" },
    destroyer: { 3: "destroyerSkill3" },
    ccw: { 2: "ccwSkill2" }
};
// Selectable skill numbers, by series, whose selected options have calculation data (see addWeaponSkillCalcData).
const calculatedSelectableSkills = { ultima: [1, 2, 3], draconic: [2, 3], draconicprovenance: [2, 3], destroyer: [3], "dark opus": [2, 3] };
const isCalculatedSelectableSkill = (weapon, skillNumber) => calculatedSelectableSkills[weapon.series]?.includes(skillNumber) ?? false;

function selectableWeaponSkill(weapon, skillNumber, skill) {
    const optionSet = selectableWeaponSkills[weapon.series]?.[skillNumber];
    // Only CCW weapons with a blank second skill have a selectable skill.
    if (weapon.series === "ccw" && !skill?.icon?.includes("blank")) return null;
    return optionSet ?? null;
}

function getCalcSkills(weapon, level) {
    return ["skill1", "skill2", "skill3", "skill4"].map((key, i) => {
        const skill = resolveSkillAtLevel(weapon[key], level);
        if (!skill?.name) return null;
        const optionSet = selectableWeaponSkill(weapon, i + 1, skill);
        if (!optionSet || !isCalculatedSelectableSkill(weapon, i + 1)) return skill;
        const selection = teamData[optionSet];
        if (!selection) return null;
        if (weapon.series === "ultima") return { ...skill, name: `Ultima ${i + 1}:${selection}` };
        // Dark Opus Revelations upgrade at levels 210 and 240; boostable third skills are Omega on Renunciation weapons, Optimus on Repudiation ones.
        if (weapon.series === "dark opus" && i === 1) return { ...skill, name: `Dark Opus 2:${selection}${level >= 240 ? ":2" : level >= 210 ? ":1" : ""}` };
        if (weapon.series === "dark opus") return { ...skill, name: `Dark Opus 3:${selection}:${weapon.element}:${weapon.pageName.includes("Renunciation") ? "omega" : "optimus"}` };
        // The Destroyer third skill upgrades at 5★, extending it from the MC to all allies of its element.
        if (weapon.series === "destroyer") return { ...skill, name: `Destroyer ${i + 1}:${selection}:${weapon.element}${level >= 200 ? ":II" : ""}` };
        return { ...skill, name: `Draconic ${i + 1}:${selection}:${weapon.element}` };
    }).filter(Boolean);
}

// Gives a character new to a main ally slot the flat ATK and HP of their saved EMP import. Without one, the bonuses of a
// previous character who had one are reset, and other bonuses stay. Checked when grid stats are calculated, so it covers
// every way of changing the party.
function applySavedCharEmps() {
    if (typeof savedCharEmps === "undefined") return;
    for (const slot of ["char1", "char2", "char3"]) {
        const id = document.querySelector(`#${slot}`)?.dataset.itemId || null;
        const previous = bonusCharIds[slot] ?? null;
        const data = savedCharEmps(id);
        if (id === previous) {
            if (data) bonusFromEmps[slot] = true;
            continue;
        }
        const reset = bonusFromEmps[slot] || savedCharEmps(previous);
        bonusCharIds[slot] = id;
        bonusFromEmps[slot] = !!data;
        if (!data && !reset) continue;
        const { ATK, HP } = flatEmpBonuses(data ?? []);
        gridStatsBonusAtk[slot] = ATK;
        gridStatsBonusHp[slot] = HP;
    }
}

function renderGridStats() {
    applySavedCharEmps();
    clearTimeout(gridStatsInputTimer);
    gridStatsInputTimer = null;
    calcData.wSkills = [];
    calcData.sSkills = [];
    calcData.chars = {};
    calcData.weaps = [];
    // The MC's class, for skills that depend on it (e.g. Trituration as an auxiliary weapon).
    const mcClass = classForId(document.querySelector("#mc")?.dataset?.itemId);
    calcData.mc = {
        auxiliary: auxClasses.includes(teamData.mc),
        weaponTypes: Array.isArray(mcClass?.weapons) ? mcClass.weapons.map(type => String(type).toLowerCase()) : []
    };
    for (const slot of ["mh", ...Array.from({ length: 12 }, (_, i) => `wp${i + 1}`)]) {
        const button = document.querySelector(`#${slot}`);
        const weapon = weapons?.[button.dataset.itemId];
        if (!weapon) continue;
        const level = uncapLevels[teamData[`${slot}Trans`] ?? teamData[`${slot}Uncap`]] ?? 250;
        const skills = getCalcSkills(weapon, level);
        calcData.weaps.push({ slot, id: button.dataset.itemId, type: weapon.type, element: weapon.element, series: weapon.series, skills });
        for (const skill of skills) {
            addWeaponSkillCalcData(skill, slot);
        }
        if (teamData[`${slot}Awk`]) addAwakeningStats(button, weapon, teamData[`${slot}Awk`]);
    }
    for (const slot of ["s-main", "s-support", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2"]) {
        const button = document.querySelector(`#${slot}`);
        if (button.dataset.itemId) addSummonAuraCalc(slot, button.dataset.itemId, teamData[`${slot}Uncap`]);
    }
    calcData.cSkills = [];
    // char6–char8 are sub allies only while the party shows them (unlimited).
    for (const slot of Object.keys(characterAllyTypes).filter(slot => unlimited || Number(slot.slice(4)) <= 5)) {
        const id = document.querySelector(`#${slot}`)?.dataset.itemId;
        if (id) addCharacterPassiveCalc(slot, id, teamData[`${slot}Uncap`], teamData[`${slot}Trans`]);
    }
    addMcMasteryCalc(mcClass);
    addMcEmpCalc(mcClass);
    addMainAllyBonusCalc();

    const slots = ["mc", "char1", "char2", "char3"];
    // Every main ally's tags are set before any stats are calculated: some passives count main allies (when.mainAllies).
    const buttons = slots.map(slot => {
        const button = document.querySelector(`#${slot}`);
        if (!button.dataset.itemId) return null;
        if (slot === "mc") {
            const mainhand = weapons?.[document.querySelector("#mh").dataset.itemId];
            const job = classForId(button.dataset.itemId);
            const proficiencies = job?.weapons;
            calcData.chars[slot] = {
                // "mc" marks the main character wherever they sit in the party, for MC-only skills (target: { mc: true }).
                tags: [
                    "mc",
                    ...(mainhand ? [`element:${mainhand.element}`] : []),
                    ...(Array.isArray(proficiencies) ? proficiencies.filter(type => typeof type === "string").map(type => `weapon:${type}`) : [])
                ].map(tag => tag.toLowerCase())
            };
        } else {
            const char = characters[button.dataset.itemId];
            calcData.chars[slot] = {
                tags: [`element:${char.element}`, ...char.weapon.map(w => `weapon:${w}`), ...char.race.map(r => `race:${r}`)].map(tag => tag.toLowerCase())
            };
        }
        return button;
    });
    const columns = buttons.map((button, i) => button &&
        { button, stats: calcCharStats(slots[i], gridStatsHP[slots[i]], gridStatsTurn, gridStatsArcarum, gridStatsBuffCrit) });

    const table = document.querySelector("#grid-stats-table");
    table.replaceChildren();
    const header = table.createTHead();
    const head = header.insertRow();
    head.appendChild(document.createElement("th"));
    const dirtySlots = new Set();
    const scheduleInputUpdate = () => {
        clearTimeout(gridStatsInputTimer);
        gridStatsInputTimer = setTimeout(() => {
            dirtySlots.forEach(index => {
                if (!columns[index]) return;
                columns[index].stats = calcCharStats(slots[index], gridStatsHP[slots[index]], gridStatsTurn, gridStatsArcarum, gridStatsBuffCrit);
                refreshBaseStats[index]?.();
            });
            dirtySlots.clear();
            gridStatsInputTimer = null;
            renderRows();
            if (typeof sendVerifierData === "function") sendVerifierData();
        }, 150);
    };
    // Each main ally's HP and ATK, in the header under the character squares: bonus HP, base HP (before multiplicative
    // modifiers from the grid, summons, etc.), current HP over max HP, and HP %; then bonus ATK and base ATK. Current HP and
    // HP % follow each other.
    const baseStatRow = (groupStart = false) => {
        const row = header.insertRow();
        row.classList.add("grid-base-stats");
        if (groupStart) row.classList.add("grid-stats-group-start");
        return row;
    };
    const textLabel = (row, text, title, symbol) => {
        const label = document.createElement("th");
        label.scope = "row";
        label.title = title;
        if (symbol) {
            const icon = document.createElement("img");
            icon.src = symbol;
            icon.alt = "";
            icon.classList.add("stat-symbol");
            const name = document.createElement("span");
            name.textContent = text;
            label.appendChild(icon);
            label.appendChild(name);
        } else label.textContent = text;
        row.appendChild(label);
    };
    const bonusHpRow = baseStatRow(true);
    textLabel(bonusHpRow, "Bonus HP", "Flat HP the grid stats don't calculate, e.g. EMPs and Over Mastery");
    const baseHpRow = baseStatRow();
    textLabel(baseHpRow, "Base HP", "HP before multiplicative modifiers from the grid, summons, etc.", "assets/Hp-symbol.webp");
    const currentHpRow = baseStatRow();
    textLabel(currentHpRow, "Current HP", "Current HP: follows HP %");
    const maxHpRow = baseStatRow();
    textLabel(maxHpRow, "Max HP", "Max HP: base HP with HP modifiers from the grid, summons, characters and wonders");
    const hpRow = baseStatRow();
    textLabel(hpRow, "HP %", "HP: 0–100%");
    const bonusRow = baseStatRow(true);
    textLabel(bonusRow, "Bonus ATK", "Flat ATK the grid stats don't calculate, e.g. EMPs and Over Mastery");
    const atkRow = baseStatRow();
    textLabel(atkRow, "Base ATK", "ATK before multiplicative modifiers from the grid, summons, etc.", "assets/Atk-symbol.webp");
    const refreshBaseStats = [];
    const hpPercentInputs = [];
    // The HP % after Ctrl+scroll removes or adds a quarter of max HP, by party column.
    const quarterHpSteps = [];
    const formatStat = new Intl.NumberFormat("en", { maximumFractionDigits: 0 });
    const turnInput = document.querySelector("#grid-stats-turn");
    turnInput.value = gridStatsTurn;
    const updateTurn = turn => {
        if (!Number.isSafeInteger(turn) || turn < 1) return;
        gridStatsTurn = turn;
        columns.forEach((column, i) => { if (column) dirtySlots.add(i); });
        scheduleInputUpdate();
    };
    turnInput.oninput = () => updateTurn(turnInput.valueAsNumber);
    const buffCritInput = document.querySelector("#grid-stats-buff-crit");
    buffCritInput.checked = gridStatsBuffCrit;
    buffCritInput.onchange = () => {
        gridStatsBuffCrit = buffCritInput.checked;
        columns.forEach((column, i) => { if (column) dirtySlots.add(i); });
        scheduleInputUpdate();
    };
    const arcarumInput = document.querySelector("#grid-stats-arcarum");
    arcarumInput.checked = gridStatsArcarum;
    arcarumInput.onchange = () => {
        gridStatsArcarum = arcarumInput.checked;
        updateSupportSummonVisibility();
        const support = document.querySelector("#s-support");
        if (support?.dataset.itemId) addSummonAuraCalc("s-support", support.dataset.itemId, teamData["s-supportUncap"]);
        else calcData.sSkills = calcData.sSkills.filter(s => s.addedBy !== "s-support");
        columns.forEach((column, i) => { if (column) dirtySlots.add(i); });
        scheduleInputUpdate();
    };
    turnInput.onwheel = event => {
        if (event.deltaY === 0) return;
        event.preventDefault();
        const turn = Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, gridStatsTurn + (event.deltaY < 0 ? 1 : -1) * (event.shiftKey ? 10 : 1)));
        turnInput.value = turn;
        updateTurn(turn);
    };
    columns.forEach((column, i) => {
        const cell = document.createElement("th");
        cell.scope = "col";
        const image = document.createElement("img");
        image.alt = column ? teamData[slots[i]] : (slots[i] === "mc" ? "MC" : `Character ${i}`);
        image.src = column ? column.button.style.backgroundImage.slice(4, -1).replace(/^["']|["']$/g, "").replace(/\/(characters|classes)\/tall\//, "/$1/square/") : "assets/empty-char-s.webp";
        if (slots[i] === "mc") image.onclick = importClipboardURL;
        cell.appendChild(image);
        head.appendChild(cell);
        const hpCell = document.createElement("td");
        const hpInput = document.createElement("input");
        hpPercentInputs[i] = hpInput;
        hpInput.type = "number";
        hpInput.min = "0";
        hpInput.max = "100";
        hpInput.step = "any";
        hpInput.required = true;
        hpInput.value = gridStatsHP[slots[i]];
        hpInput.setAttribute("aria-label", `${image.alt} HP %`);
        hpInput.title = "HP: 0–100%";
        const updateHP = hp => {
            if (!Number.isFinite(hp) || hp < 0 || hp > 100) return;
            gridStatsHP[slots[i]] = hp;
            refreshBaseStats[i]?.();
            // Character passives can depend on their own HP and give stats to every ally (Scathacha), so recalculate all.
            columns.forEach((_, index) => dirtySlots.add(index));
            scheduleInputUpdate();
        };
        hpInput.oninput = () => updateHP(hpInput.valueAsNumber);
        hpInput.addEventListener("wheel", event => {
            if (event.deltaY === 0) return;
            event.preventDefault();
            const current = gridStatsHP[slots[i]];
            const direction = event.deltaY < 0 ? 1 : -1;
            // Without base stats there is no max HP, so Ctrl+scroll moves 25%.
            const next = event.ctrlKey
                ? quarterHpSteps[i]?.(current, direction) ?? current + direction * 25
                : current + direction * (event.shiftKey ? 10 : 1);
            const hp = Math.min(100, Math.max(0, next));
            hpInput.value = Math.round(hp * 100) / 100;
            updateHP(hp);
        }, { passive: false });
        hpCell.appendChild(hpInput);
        hpRow.appendChild(hpCell);
        addBaseStatCells(i, updateHP);
    });
    function addBaseStatCells(i, updateHP) {
        const slot = slots[i];
        const bonusCell = bonusRow.insertCell();
        const bonusHpCell = bonusHpRow.insertCell();
        const atkCell = atkRow.insertCell();
        const baseHpCell = baseHpRow.insertCell();
        const currentHpCell = currentHpRow.insertCell();
        const maxHpCell = maxHpRow.insertCell();
        const column = columns[i];
        let base = column && typeof gridCharacterBaseStats === "function" ? gridCharacterBaseStats(slot) : null;
        if (!column || !base) return;
        const name = teamData[slot] ?? slot;
        const bonusInput = (values, label) => {
            const input = document.createElement("input");
            input.type = "number";
            input.step = "1";
            input.value = values[slot] ?? 0;
            input.setAttribute("aria-label", `${name} ${label}`);
            input.oninput = () => {
                const bonus = input.value === "" ? 0 : input.valueAsNumber;
                if (!Number.isFinite(bonus)) return;
                values[slot] = bonus;
                base = gridCharacterBaseStats(slot);
                refreshBaseStats[i]();
                scheduleInputUpdate();
            };
            return input;
        };
        bonusCell.appendChild(bonusInput(gridStatsBonusAtk, "bonus ATK"));
        bonusHpCell.appendChild(bonusInput(gridStatsBonusHp, "bonus HP"));
        const currentHpInput = document.createElement("input");
        currentHpInput.type = "number";
        currentHpInput.min = "0";
        currentHpInput.step = "1";
        currentHpInput.classList.add("current-hp");
        currentHpInput.setAttribute("aria-label", `${name} current HP`);
        const maxHpText = document.createElement("div");
        maxHpText.classList.add("max-hp");
        currentHpCell.appendChild(currentHpInput);
        maxHpCell.appendChild(maxHpText);
        const currentMaxHp = () => maxHp(base.baseHp, column.stats);
        // As in game, each quarter is rounded down, so two cuts from full HP can leave 1 more than a single 50% cut.
        quarterHpSteps[i] = (percent, direction) => {
            const max = currentMaxHp();
            if (max <= 0) return null;
            const current = currentHpAt(max, percent) + direction * Math.floor(max / 4);
            return Math.min(max, Math.max(0, current)) / max * 100;
        };
        // The HP % set by typing here, so a refresh doesn't rewrite what is being typed.
        let typedHp = null;
        currentHpInput.oninput = () => {
            const current = currentHpInput.valueAsNumber;
            const max = currentMaxHp();
            if (!Number.isFinite(current) || current < 0 || current > max || max <= 0) return;
            const hp = current / max * 100;
            typedHp = hp;
            hpPercentInputs[i].value = Math.round(hp * 100) / 100;
            updateHP(hp);
        };
        refreshBaseStats[i] = () => {
            atkCell.textContent = formatStat.format(base.baseAtk);
            baseHpCell.textContent = formatStat.format(base.baseHp);
            const max = currentMaxHp();
            maxHpText.textContent = `/ ${formatStat.format(max)}`;
            currentHpInput.max = max;
            if (document.activeElement !== currentHpInput || gridStatsHP[slot] !== typedHp) {
                currentHpInput.value = currentHpAt(max, gridStatsHP[slot]);
            }
        };
        refreshBaseStats[i]();
    }
    const body = table.createTBody();
    const formatter = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
    function renderRows() {
        body.replaceChildren();
        // Stats marked hidden in gridSkillCaps are calculated but not shown yet.
        const statNames = new Set(columns.flatMap(column => column ? column.stats.map(stat => stat.statName) : []).filter(name => !gridSkillCaps[name].hidden));
        [...statNames].sort((a, b) => gridStatOrder[a] - gridStatOrder[b]).forEach(name => {
            const row = body.insertRow();
            const label = document.createElement("th");
            label.scope = "row";
            label.textContent = name;
            row.appendChild(label);
            columns.forEach(column => {
                const cell = row.insertCell();
                if (column) {
                    // Grid, summon and character stats show as one value, but only the grid's part counts toward the cap.
                    const stats = column.stats.filter(stat => stat.statName === name);
                    const value = stats.reduce((sum, stat) => sum + stat.value, 0);
                    const gridValue = stats.filter(stat => !uncappedFrames.has(stat.frame)).reduce((sum, stat) => sum + stat.value, 0);
                    cell.textContent = formatter.format(value);
                    if (Number.isFinite(gridSkillCaps[name].cap) && gridValue >= gridSkillCaps[name].cap) {
                        cell.classList.add("capped-stat");
                    }
                }
            });
        });
    }
    renderRows();
    if (typeof sendVerifierData === "function") sendVerifierData();
}

function showHelpPopup() {
    hideDropdown();
    const popup = document.createElement("div");
    popup.classList.add("popup")
    popup.id = "help-popup";
    popup.innerHTML = `
    <div id=help-settings>
        <button class='ui-button' id='close-popup-button' aria-label='Close'>X</button>
        <h2 data-enlabel="Settings" data-jplabel="設定"></h2>
        <div id="settings-grid">
        <span data-enlabel="Display Language" data-jplabel="表示言語"></span><select id=lang-select>
            <option value="en">English</option>
            <option value="jp" ${jp ? "selected" : ""}>日本語</option>
        </select>
        <div class="setting-label"><label for="right-side-select" data-enlabel="Right Side Content" data-jplabel="右側の表示"></label><button type="button" class="setting-help" id="grid-stats-help" ${rightSideContent === "stats" ? "" : "hidden"}>i</button></div>
        <select id="right-side-select">
            <option value="none" data-enlabel="None" data-jplabel="なし" ${rightSideContent === "none" ? "selected" : ""}></option>
            <option value="wiki" data-enlabel="Wiki Import/Export" data-jplabel="Wiki インポート・エクスポート" ${rightSideContent === "wiki" ? "selected" : ""}></option>
            ${gridStatsOffered() ? `<option value="stats" data-enlabel="Grid Stats" data-jplabel="編成ステータス" ${rightSideContent === "stats" ? "selected" : ""}></option>` : ""}
        </select>
        <div class="setting-label"><span data-enlabel="Enforce Possible Grid" data-jplabel="編成制限を適用"></span><button type="button" class="setting-help" id="possible-grid-help">?</button></div><input type=checkbox id="possible-grid-toggle" ${enforcePossibleGrid ? "checked" : ""}/>
        <label for="mc-gender-select" data-enlabel="MC" data-jplabel="主人公"></label>
        <select id="mc-gender-select">
            <option value="djeeta" data-enlabel="Djeeta" data-jplabel="ジータ" ${djeeta ? "selected" : ""}></option>
            <option value="gran" data-enlabel="Gran" data-jplabel="グラン" ${djeeta ? "" : "selected"}></option>
        </select>
        </div>
        <div id="links">
            <a href="https://github.com/cajunwildcat/GBF-Party-Parser#url-version" data-enlabel="Import Bookmarklets" data-jplabel="ブックマークレット"></a>
            <a href="https://github.com/cajunwildcat/GBF-Grid-Maker" data-enlabel="Source Code" data-jplabel="ソースコード"></a>
            <a href="https://github.com/cajunwildcat/GBF-Grid-Maker#feature-requests--bug-reports" data-enlabel="Report a Bug" data-jplabel="バグ報告"></a>
            <a href='https://ko-fi.com/H2H210AHNN' target='_blank'><img id="kofi-button" height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi6.png?v=6' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a>
        </div>
    </div>
`;
    [...popup.querySelectorAll("*[data-jplabel]")].forEach(e => {
        e.innerHTML = e.dataset[`${jp ? "jp" : "en"}label`];
    });
    const helpButton = popup.querySelector("#possible-grid-help");
    // A help text is a string or a list of points, shown as a bulleted list.
    const helpText = {
        en: [
            "Bahamut, Ultima, Destroyer, and Celestial weapons: one each",
            "Dark Opus and Draconic weapons: one in total",
            "New World Foundation weapons: one copy of each",
            "Cipher beast weapons (e.g. Baihu Claw and its Regus, Pontus, and Malus versions): one of each",
            "Mainhand: only weapon types the MC's class can use",
            "Characters: one version of each",
            "Restricted summons: no duplicates; the support summon is exempt"
        ],
        jp: [
            "バハムート・オメガ・Destroyer・Celestial武器：各1本",
            "終末の神器・ドラゴニックウェポン：合わせて1本",
            "新世界の礎の武器：同じ武器は1本",
            "四象の武器（例：白虎咆拳と白虎咆拳・王／・覇／・邪）：各系統1本",
            "メイン武器：主人公のジョブの得意武器のみ",
            "キャラ：同じキャラの別バージョンは1人",
            "制限のある召喚石：重複不可（サポート召喚石は対象外）"
        ]
    };
    const helpHTML = text => Array.isArray(text) ? `<ul class="setting-help-list">${text.map(item => `<li>${item}</li>`).join("")}</ul>` : text;
    const helpTitle = text => Array.isArray(text) ? text.map(item => `• ${item}`).join("\n") : text;
    const statsHelpButton = popup.querySelector("#grid-stats-help");
    const statsHelpText = {
        en: "Grid stats are recalculated whenever the grid changes, which may affect performance.",
        jp: "編成ステータスは編成を変更するたびに再計算されるため、動作が重くなる場合があります。"
    };
    document.body.append(popup);
    const helps = [
        { button: helpButton, text: helpText, label: { en: "About Enforce Possible Grid", jp: "編成制限について" } },
        { button: statsHelpButton, text: statsHelpText, label: { en: "About Grid Stats", jp: "編成ステータスについて" } }
    ];
    for (const help of helps) {
        if (typeof tippy === "function") help.tooltip = tippy(help.button, { theme: "grid", maxWidth: 320, allowHTML: true });
        help.button.onkeydown = (e) => {
            if (e.key === "Escape" && help.tooltip) help.tooltip.hide();
        };
    }
    const updateHelp = () => {
        for (const { button, text, label, tooltip } of helps) {
            button.setAttribute("aria-label", label[jp ? "jp" : "en"]);
            if (tooltip) tooltip.setContent(helpHTML(text[jp ? "jp" : "en"]));
            else button.title = helpTitle(text[jp ? "jp" : "en"]);
        }
    };
    updateHelp();
    popup.querySelector("#lang-select").onchange = (e) => {
        toggleLang(e.target.value);
        updateHelp();
    }
    popup.querySelector("#right-side-select").onchange = (e) => {
        setRightSideContent(e.target.value);
        statsHelpButton.hidden = e.target.value !== "stats";
    }
    popup.querySelector("#possible-grid-toggle").onchange = (e) => {
        enforcePossibleGrid = e.target.checked;
        getSetLocalStorage("enforcePossibleGrid", enforcePossibleGrid);
        if (enforcePossibleGrid) removeExistingGridConflicts();
    }
    popup.querySelector("#mc-gender-select").onchange = (e) => {
        djeeta = e.target.value === "djeeta";
        getSetLocalStorage("djeeta", djeeta);
        const mc = document.querySelector("#mc");
        if (mc.dataset.itemId) setButtonBackground(mc, null, "classes", null, mc.dataset.itemId);
        scheduleGridStatsUpdate();
    }
    popup.querySelector("#close-popup-button").onclick = () => {
        helps.forEach(help => help.tooltip?.destroy());
        popup.remove();
    }
}

///
/// Input Handling
///

function gridInputClick(event, sort = true, button = null) {
    if (!button) button = event.target;
    if (button.classList?.contains("missing-skill-warning")) button = button.parentElement;
    event.preventDefault();
    event.stopPropagation();
    let cat = button.dataset.options;
    if (!cat) cat = button.parentElement.dataset.options;
    let options = optionSets[cat].filter(option => {
        switch (cat) {
            case 'weapons': {
                const weapon = weapons[option.metatags[0]];
                return filters.weapons.includes(weapon.rarity.toLowerCase())
                    && filters.weapons.includes(weapon.element.toLowerCase())
                    // Non-elemental base entries are hidden except for Ultima weapons; imports can still use them.
                    && (weapon.element.toLowerCase() !== "any" || weapon.series === "ultima")
                    && (!enforcePossibleGrid || button.id !== "mh" || isAllowedMainhand(option.metatags[0]));
            }
            case 'characters':
                return filters.characters.includes(characters[option.metatags[0]].rarity.toLowerCase())
                    && filters.characters.includes(characters[option.metatags[0]].element.toLowerCase());
            case 'summons':
                return filters.summons.includes(summons[option.metatags[0]].rarity.toLowerCase())
                    && filters.summons.includes(summons[option.metatags[0]].element.toLowerCase());
            case 'bullet':
                return button.dataset.bulletType == bullets[option.metatags[0]].type;
            default: return true;
        }
    });
    if (sort) {
        options = options.sort((a, b) => a.label.localeCompare(b.label));
    }
    if (dropdown.style.display === 'flex' && (activeButton === button || (button.nodeName !== "BUTTON" && activeButton === button.parentElement))) {
        hideDropdown();
    } else {
        showDropdown(event, options);
    }
}

function gridInputContextMenu(event, button = null, keepDropdown = false) {
    if (!button) button = event.target;
    if (button.classList.contains("missing-skill-warning")) button = button.parentElement;
    event?.preventDefault();
    if (button.classList.contains("c-awakening") || button.classList.contains("w-awakening")) {
        button.click();
        button.querySelector("li").click();
        return;
    }
    else if (button.dataset.awk != null) return;
    button.style.backgroundImage = null;
    //TODO: rewrite all .grid-input items to have their default images controlled by CSS instead
    if (button.dataset.options == "skills") {
        button.querySelector("img").src = "./assets/empty-skill.webp";
        setSkillName(button.querySelector("span"), "");
    }
    else if (button.dataset.options == "weapons") {
        let skills = button.parentElement.querySelector(".w-skills");
        button.querySelector(".missing-skill-warning")?.remove();

        const removedSkills = [];
        while (skills.firstChild) {
            if (skills.firstChild.id) removedSkills.push(skills.firstChild.id);
            delete teamData[skills.firstChild.id];
            skills.firstChild._tippy?.destroy();
            skills.firstChild.remove();
        }
        if (removedSkills.length) {
            document.querySelectorAll(".weapon-skill").forEach(skill => {
                if (removedSkills.includes(skill.id) && skill.dataset.itemId) teamData[skill.id] = skill.dataset.itemId;
            });
        }
    }
    if (button.id == "mc" || button.id == "mh") {
        removeBulletDiv();
    }
    else if (button.id == "s-main") {
        const otherButton = otherMainSummon(button);
        if (otherButton) {
            otherButton.style.backgroundImage = null;
            otherButton.querySelector(".uncap")?.remove();
            otherButton.querySelector(".plus-mark")?.remove();
            removeQuickSummonButton(otherButton);
            otherButton.dataset.itemId = "";
        }
    }
    else if (button.classList.contains("weapon-skill")) {
        button.style.backgroundImage = "url(./assets/Ws_skill_blank.webp)";
        button._tippy?.destroy();
        button.title = "";
        delete button.dataset.skillEnlabel;
        delete button.dataset.skillJplabel;
    }

    button.querySelector(".uncap")?.remove();
    button.querySelector(".plus-mark")?.remove();
    button.querySelector(".w-awakening")?.remove();
    button.querySelector(".w-bf")?.remove();
    button.querySelector(".c-awakening")?.remove();
    removeQuickSummonButton(button);
    //possibly re-write to call contextmenu on each child ".grid-input" item so they auto handle teamData deletion
    if (button.querySelector(".class-gear")) {
        delete teamData.mino;
        delete teamData.shield;
        button.querySelector(".class-gear").remove();
    }

    calcData.wSkills = calcData.wSkills.filter(s => s.addedBy !== button.id && s.addedBy !== `${button.id}Awk`);
    if (button.dataset.options === "summons") {
        calcData.sSkills = calcData.sSkills.filter(s => s.addedBy != button.id);
        if (typeof updateSummonAuraWarning === "function") updateSummonAuraWarning(button.id, null);
    }
    delete teamData[button.id];
    delete teamData[button.id + "Uncap"];
    delete teamData[button.id + "Trans"];
    delete teamData[button.id + "Awk"];
    delete teamData[button.id + "BF"];
    delete teamData[button.id + "Plus"];

    if (button.dataset.itemId) button.dataset.itemId = "";
    if (!keepDropdown) hideDropdown();
    scheduleGridStatsUpdate();
}

// The main summon appears twice (party and summon grid); both buttons share the "s-main" ID.
function otherMainSummon(button) {
    return [...document.querySelectorAll("#s-main")].find(e => e !== button);
}

function removeQuickSummonButton(button) {
    const quickSummon = button.querySelector(".quick-summon-toggle");
    if (!quickSummon) return;
    if (quickSummon.dataset.toggled == "true") delete teamData.quickSummon;
    quickSummon.remove();
}

function removeBulletDiv() {
    const bulletDiv = document.querySelector("#bullets");
    if (bulletDiv) {
        while (bulletDiv.firstChild) {
            delete teamData[bulletDiv.firstChild.id];
            bulletDiv.firstChild.remove();
        }
        bulletDiv.remove();
    }
}

// Position and show dropdown
function showDropdown(event, options) {
    const button = event.currentTarget;
    if (button.classList.contains("weapon-skill")) button._tippy?.hide();
    dropdown.style.display = 'flex';

    currentOptions = options;
    filteredOptions = options;
    activeButton = button;
    renderOptions(currentOptions);
    positionDropdown(true);
    searchInput.value = ''; // Reset search input
    searchInput.focus();
    activeIndex = -1; // Reset active index
}

function positionDropdown(chooseDirection = false) {
    if (!activeButton || dropdown.style.display !== 'flex') return;

    const { top, bottom, left } = activeButton.getBoundingClientRect();
    const spaceBelow = Math.max(0, window.innerHeight - bottom);
    const spaceAbove = Math.max(0, top);
    optionsList.style.maxHeight = '';
    const maxListHeight = parseFloat(window.getComputedStyle(optionsList).maxHeight);

    if (chooseDirection) {
        dropdown.style.flexDirection = 'column';
        const opensAbove = dropdown.offsetHeight > spaceBelow && spaceAbove > spaceBelow;
        dropdown.style.flexDirection = opensAbove ? 'column-reverse' : 'column';
    }

    const opensAbove = dropdown.style.flexDirection === 'column-reverse';
    const availableSpace = opensAbove ? spaceAbove : spaceBelow;
    const chromeHeight = dropdown.offsetHeight - optionsList.offsetHeight;
    optionsList.style.maxHeight = `${Math.min(maxListHeight, Math.max(0, availableSpace - chromeHeight))}px`;
    dropdown.style.top = `${(opensAbove ? top - dropdown.offsetHeight : bottom) + window.scrollY}px`;
    dropdown.style.left = `${left + window.scrollX}px`;
}

// Hide dropdown
function hideDropdown() {
    dropdown.style.display = 'none';
    // Restoring focus should not open a weapon skill tooltip.
    const tooltip = activeButton?.classList.contains("weapon-skill") ? activeButton._tippy : null;
    tooltip?.disable();
    activeButton?.focus();
    tooltip?.enable();
    activeButton = null;
    activeIndex = -1;
}

// Render options in the dropdown
function renderOptions(options) {
    optionsList.innerHTML = '';
    options.forEach((option, index) => {
        const li = document.createElement('li');
        li.textContent = jp ? option.jplabel : option.label;
        li.setAttribute('data-index', index);
        li.addEventListener('click', () => {
            setButtonToItem(activeButton, activeButton.dataset.options, option); // Update background image
            hideDropdown();
        });
        optionsList.appendChild(li);
    });

    activeIndex = options.length > 0 ? 0 : -1; // Set the first option as active, or reset if no options
    updateActiveOption(); // Highlight the active option
}

// Update active option
function updateActiveOption(scrollActive = false) {
    const items = optionsList.querySelectorAll('li');
    items.forEach((item, index) => {
        item.classList.toggle('active', index === activeIndex);
    });

    const activeItem = items[activeIndex];
    if (scrollActive && activeItem) {
        const listTop = optionsList.getBoundingClientRect().top + optionsList.clientTop;
        const listBottom = listTop + optionsList.clientHeight;
        const itemRect = activeItem.getBoundingClientRect();
        if (itemRect.top < listTop) {
            optionsList.scrollTop += itemRect.top - listTop;
        } else if (itemRect.bottom > listBottom) {
            optionsList.scrollTop += itemRect.bottom - listBottom;
        }
    }
}

/// 
/// Button info parent methods
/// 

function possibleGridKey(optionSet, id) {
    if (optionSet === "weapons") {
        const series = weapons[id]?.series;
        if (series === "dark opus" || series === "draconic") return "opus-draconic";
        if (["bahamut", "ultima", "destroyer", "celestial"].includes(series)) return series;
        // Each New World Foundation weapon is limited to one copy.
        if (series === "newworld") return `newworld:${weapons[id].pageName}`;
        // Cipher beast weapons: a base weapon and its Regus, Pontus and Malus versions are limited to one in total.
        const cipherBase = weapons[id]?.pageName?.replace(/ (Regus|Pontus|Malus)$/, "");
        if (series === "beast" && cipherBeastWeapons.includes(cipherBase)) return `cipher:${cipherBase}`;
    }
    if (optionSet === "characters") {
        const charid = characters[id]?.charid;
        if (charid != null && charid !== "") return String(charid);
    }
    if (optionSet === "summons") {
        const summon = summons[id];
        if (!summon) return null;
        const name = summon.pageName;
        if (["Beelzebub", "The Supreme Commander", "The Supreme Conqueror"].includes(name)) return "beelzebub";
        if (["Huanglong", "Qilin"].includes(name)) return name;
        if (summon.series?.toLowerCase() === "providence" && !["Bahamut", "Lucifer", "Belial"].includes(name)) return String(id);
    }
    return null;
}

function selectedWeaponSkills(button) {
    return [...button.parentElement.querySelectorAll(".weapon-skill")]
        .filter(skill => skill.dataset.itemId)
        .map(skill => ({ type: skill.dataset.options, id: skill.dataset.itemId }));
}

function restoreWeaponSkills(button, selections) {
    for (const skill of button.parentElement.querySelectorAll(".weapon-skill")) {
        const selection = selections.find(s => s.type === skill.dataset.options);
        const option = selection && optionSets[selection.type].find(o => o.metatags[0] == selection.id);
        if (option) setButtonToItem(skill, selection.type, option);
    }
}

function removeGridConflicts(button, optionSet, id) {
    if (optionSet === "summons" && button.id === "s-support") return [];
    const key = possibleGridKey(optionSet, id);
    if (key == null) return [];
    const selections = [];
    for (const other of document.querySelectorAll(`.grid-input[data-options="${optionSet}"]`)) {
        if (other === button || other.id === button.id || other.id === "s-support" || !other.dataset.itemId) continue;
        if (possibleGridKey(optionSet, other.dataset.itemId) !== key) continue;
        if (optionSet === "weapons") selections.push(...selectedWeaponSkills(other));
        gridInputContextMenu(null, other, true);
    }
    return selections;
}

// A class from its ID or, as the MC button's item ID holds, its image ID (e.g. "180101_mc"), or undefined.
function classForId(id) {
    if (id == null || id === "" || typeof classes === "undefined" || !classes) return undefined;
    return classes[id] ?? Object.values(classes).find(job => job.imgid === id);
}

// The MC's class mastery bonuses that are grid stats (masteryBonuses, verifier/mc-classes.js), frame "mastery": like summon
// stats, they add to the MC's other sources but don't count toward grid caps. ATK, HP and mainhand ATK mastery modify the
// MC's base stats instead (gridCharacterBaseStats).
function addMcMasteryCalc(mcClass) {
    if (typeof masteryBonuses !== "function" || !document.querySelector("#mc")?.dataset?.itemId) return;
    const mainhandType = weapons?.[document.querySelector("#mh")?.dataset?.itemId]?.type?.toLowerCase() ?? null;
    for (const [statName, value] of Object.entries(masteryBonuses(mcClass?.name ?? teamData.mc, mainhandType))) {
        if (masteryBaseStats.has(statName) || !gridSkillCaps[statName]) continue;
        calcData.cSkills.push({ statName, value, target: { mc: true }, addedBy: "mc", frame: "mastery" });
    }
}

// The MC's EMPs (mcEmpMods, verifier/mc-emps.js) that are grid stats, frame "emp": uncapped like mastery. Their ATK, HP and
// specialty ATK modify base stats instead (gridCharacterBaseStats). The elemental ATK shown is for damage of the MC's own
// element; the verifier swaps in the one for its damage element (empElemAtk, verifierLink.js).
function addMcEmpCalc(mcClass) {
    if (typeof mcEmpMods !== "function" || !document.querySelector("#mc")?.dataset?.itemId) return;
    const element = weapons?.[document.querySelector("#mh")?.dataset?.itemId]?.element?.toLowerCase() ?? null;
    for (const [statName, value] of Object.entries(mcEmpMods(mcClass?.name ?? teamData.mc, element))) {
        if (!gridSkillCaps[statName]) continue;
        calcData.cSkills.push({ statName, value, target: { mc: true }, addedBy: "mc", frame: "emp" });
    }
}

// Main allies' awakening stats (characterAwakening, skillData.js; frame "awakening") and Perpetuity wonders (frame
// "wonder"; set in the verifier's settings, perpWonderApplies in verifier/mc-classes.js), both uncapped and only for that
// ally (target.slot).
function addMainAllyBonusCalc() {
    for (const slot of ["char1", "char2", "char3"]) {
        if (!document.querySelector(`#${slot}`)?.dataset?.itemId) continue;
        const target = { slot: Number(slot.slice(4)) + 1 };
        for (const [statName, value] of characterAwakening(teamData[`${slot}Awk`]).stats) {
            calcData.cSkills.push({ statName, value, target, addedBy: slot, frame: "awakening" });
        }
        if (typeof perpWonderApplies === "function" && perpWonderApplies(characters[document.querySelector(`#${slot}`).dataset.itemId])) {
            calcData.cSkills.push({ statName: MODS.hp, value: 10, target, addedBy: slot, frame: "wonder" });
            calcData.cSkills.push({ statName: MODS.perpetuity, value: 10, target, addedBy: slot, frame: "wonder" });
        }
    }
}

// The MC class's weapon proficiencies (lowercase), or null when no class is selected.
function mcWeaponTypes() {
    const job = classForId(document.querySelector("#mc")?.dataset?.itemId);
    return Array.isArray(job?.weapons) ? job.weapons.map(type => String(type).toLowerCase()) : null;
}

// With Enforce Possible Grid, the mainhand must be a weapon type the MC class can use (any type without a class).
function isAllowedMainhand(weaponId) {
    const types = mcWeaponTypes();
    return !types || types.includes(weapons[weaponId]?.type?.toLowerCase());
}

function removeInvalidMainhand() {
    if (!enforcePossibleGrid) return;
    const mainhand = document.querySelector("#mh");
    if (mainhand?.dataset?.itemId && !isAllowedMainhand(mainhand.dataset.itemId)) gridInputContextMenu(null, mainhand, true);
}

function removeExistingGridConflicts() {
    removeInvalidMainhand();
    const seen = new Map();
    for (const button of document.querySelectorAll('.grid-input[data-options="weapons"], .grid-input[data-options="characters"], .grid-input[data-options="summons"]')) {
        if (!button.dataset.itemId || button.id === "s-support") continue;
        const type = button.dataset.options;
        const key = possibleGridKey(type, button.dataset.itemId);
        if (key == null) continue;
        const group = `${type}:${key}`;
        const first = seen.get(group);
        if (!first) seen.set(group, button);
        else if (first.id !== button.id) {
            const selections = type === "weapons" ? selectedWeaponSkills(first) : [];
            gridInputContextMenu(null, button, true);
            if (type === "weapons") restoreWeaponSkills(first, selections);
        }
    }
}

function setButtonToItem(button, optionSet, selectedOption, uncap = null, options = {}) {
    const id = selectedOption.metatags[0];
    let selections = [];
    if (enforcePossibleGrid && ["weapons", "characters", "summons"].includes(optionSet)) {
        if (optionSet === "weapons" && possibleGridKey(optionSet, id) != null &&
            possibleGridKey(optionSet, id) === possibleGridKey(optionSet, button.dataset.itemId)) {
            selections = selectedWeaponSkills(button);
        }
        selections.push(...removeGridConflicts(button, optionSet, id));
        if (optionSet === "weapons" && button.dataset.itemId && button.dataset.itemId != id) {
            gridInputContextMenu(null, button, true);
        }
    }
    Object.keys(teamData).filter(key => key === button.id || new RegExp(`^${button.id}\\D`).test(key)).forEach(key => delete teamData[key]);
    calcData.wSkills = calcData.wSkills.filter(s => s.addedBy !== button.id && s.addedBy !== `${button.id}Awk`);

    let itemName = selectedOption.label;
    button.dataset.itemId = id;
    switch (optionSet) {
        case 'classes':
            if (button.querySelector(".class-gear")) {
                gridInputContextMenu(null, button.querySelector(".class-gear"));
                button.querySelector(".class-gear").remove();
            }
            if (["Manadiver", "Wizard Origin", "Paladin", "Shieldsworn"].includes(itemName)) addClassGear(button, itemName);
            if (itemName == "Soldier") {
                if (teamData.mh && weapons[weaponIDs[teamData.mh]].type == "gun") addBulletButtons(weaponIDs[teamData.mh]);
            }
            else removeBulletDiv();
            break;
        case 'characters':
            uncap = addUncapButton(button, optionSet, selectedOption, uncap, id, options.trans);
            if (parseInt(button.id.replace("char", "")) >= 6 && !unlimited) {
                toggleUnlimited();
            }
            if (button.querySelector(".c-awakening")) {
                delete teamData[button.querySelector(".c-awakening").id];
                button.querySelector(".c-awakening").remove();
            }
            addAwakeningButton(button, id, options.awk);
            addPlusMarkInput(button, optionSet);
            break;
        case 'weapons':
            uncap = addUncapButton(button, optionSet, selectedOption, uncap, id, options.trans);
            if (parseInt(button.id.replace("wp", "")) >= 10) {
                if (getSetLocalStorage("extra-collapsed")) {
                    document.querySelector("#collapse-extra-grid-button").click();
                }
            }
            if (button.querySelector(".w-awakening")) {
                delete teamData[button.querySelector(".w-awakening").id];
                button.querySelector(".w-awakening").remove();
            }
            if (weapons[id].awakening) addAwakeningButton(button, id, options.awk, options.imported);
            if (button.querySelector(".w-bf")) {
                delete teamData[button.querySelector(".w-bf").id];
                button.querySelector(".w-bf").remove();
            }
            if (weapons[id].series == "odious") addBFButton(button, id, options.bf);
            addWeaponSkills(button, id, uncap);
            addPlusMarkInput(button, optionSet);
            if (button.id == "mh") {
                if (weapons[id].type == "gun" && teamData.mc == "Soldier") addBulletButtons(id);
                else removeBulletDiv();
            }
            break;
        case 'summons':
            ({ uncap, trans: options.trans } = importedSummonUncap(uncap, options.trans, summons[id].maxUncap));
            if (button.parentElement.classList.contains("team-summon")) {
                uncap = addUncapButton(button, optionSet, selectedOption, uncap, id, options.trans);
            }
            else {
                uncap = addSummonUncapButtons(button, id, uncap, options.trans);
                addQuickSummonButton(button);
            }
            addSummonAuraCalc(button.id, id, uncap);
            addPlusMarkInput(button, optionSet);
            break;
        case 'skills':
        case 'mino':
        case 'shield':
        case 'bullet':
        case 'opusSkill2':
        case 'opusSkill3':
        case 'ultimaSkill1':
        case 'ultimaSkill2':
        case 'ultimaSkill3':
        case 'draconicSkill2':
        case 'draconicSkill3':
        case 'destroyerSkill3':
        case 'ccwSkill2': break;
        default:
            console.error('Invalid option set');
            break;
    }
    setButtonBackground(button, selectedOption, optionSet, optionSet == "weapons" || optionSet == "summons" ? teamData[button.id + "Trans"] ?? uncap : uncap, id);
    if (button.id == "s-main") Array(...document.querySelectorAll("#s-main")).filter(e => e.dataset.itemId != id).forEach(e => setButtonToItem(e, optionSet, selectedOption, uncap, options));
    if (optionSet !== "skills" && optionSet.includes("Skill")) {
        teamData[button.id] = selectedOption.metatags[0];
    }
    else if (optionSet == "mino" || optionSet == "shield") {
        teamData[button.id] = selectedOption.metatags[1] ? selectedOption.metatags[1] : selectedOption.label;
    }
    else {
        teamData[button.id] = selectedOption.label;
    }
    if (optionSet === "weapons" && selections.length) restoreWeaponSkills(button, selections);
    if (optionSet === "classes" || (optionSet === "weapons" && button.id === "mh")) removeInvalidMainhand();
    scheduleGridStatsUpdate();
}

const skillNameFontSize = 15;
const minSkillNameFontSize = 10;

// Shrinks an MC skill name until it fits its row; names that still overflow at the minimum size end in an ellipsis.
function setSkillName(span, name) {
    span.textContent = name;
    span.style.removeProperty("font-size");
    if (!name || span.clientWidth === 0) return;
    let size = skillNameFontSize;
    if (span.scrollWidth > span.clientWidth) {
        size = Math.max(minSkillNameFontSize, Math.floor(skillNameFontSize * span.clientWidth / span.scrollWidth * 2) / 2);
        span.style.fontSize = `${size}px`;
    }
    while (span.scrollWidth > span.clientWidth && size > minSkillNameFontSize) {
        size -= 0.5;
        span.style.fontSize = `${size}px`;
    }
}

function setButtonBackground(button, selectedOption, optionSet, uncap, id) {
    let backgroundUrl = '';
    let art, type;
    switch (optionSet) {
        case 'skills':
            backgroundUrl = `https://cajunwildcat.github.io/The-GrandCypher/assets/abilities/${id}.webp`;
            button.querySelector("img").src = backgroundUrl;
            setSkillName(button.querySelector("span"), jp ? selectedOption.jplabel : selectedOption.label);
            teamData[button.id] = selectedOption.label;
            return;
        case 'classes':
            let mc = djeeta ? "1" : "0";
            backgroundUrl = `url('https://cajunwildcat.github.io/The-GrandCypher/assets/classes/tall/${id}_${mc}.webp')`;
            break;
        case 'characters':
            art = id.slice(-1) != 0 ? 1 : uncap == 5 ? 3 : uncap == 6 || uncap.toString().includes("t") ? 4 : 1;
            type = unlimited && parseInt(button.id.replace("char", "")) >= 4 ? "square" : "tall";
            backgroundUrl = `url('https://cajunwildcat.github.io/The-GrandCypher/assets/characters/${type}/${id}_0${art}.webp')`;
            break;
        case 'weapons':
            art = "";
            if (weapons[id].series == "dark opus") {
                art = uncap == 6 || uncap == "t5" ? "_03" : uncap.toString().includes("t") ? "_02" : "";
            }
            type = button.parentElement.classList[0].includes("main") ? "mainhand" : "icon";
            backgroundUrl = `url('https://cajunwildcat.github.io/The-GrandCypher/assets/weapons/${type}/${id}${art}.webp')`;
            break;
        case 'summons':
            art = uncap == 6 || uncap == "t5" ? "_04" : uncap.toString().includes("t") ? "_03" : uncap == 5 && !summons[id].pageName.includes("SSR") && !beastSummons.includes(parseInt(id)) || (uncap == 4 && id == 2040430000) ? "_02" : "";
            if (button.parentElement.classList[0].includes("team") || button.parentElement.classList[0] == "sub-summons") type = "icon";
            else if (button.id == "s-main") type = "party_main";
            else type = "party_sub";
            backgroundUrl = `url('https://cajunwildcat.github.io/The-GrandCypher/assets/summons/${type}/${id}${art}.webp')`;
            break;
        case 'mino':
            backgroundUrl = `url(https://cajunwildcat.github.io/The-GrandCypher/assets/gear/minos/${id}.webp)`
            break;
        case 'shield':
            backgroundUrl = `url(https://cajunwildcat.github.io/The-GrandCypher/assets/gear/shields/${id}.webp)`
            break;
        case 'bullet':
            backgroundUrl = `url(https://cajunwildcat.github.io/The-GrandCypher/assets/gear/bullets/${id}.webp)`
            break;
        case 'opusSkill2':
        case 'opusSkill3':
        case 'ultimaSkill1':
        case 'ultimaSkill2':
        case 'ultimaSkill3':
        case 'draconicSkill2':
        case 'draconicSkill3':
        case 'destroyerSkill3':
        case 'ccwSkill2':
            backgroundUrl = `url(${selectedOption.img})`;
            if (backgroundUrl.includes("<element>")) {
                backgroundUrl = backgroundUrl.replace("<element>", elements[button.dataset.element]);
            }
            if (backgroundUrl.includes("<boost>")) {
                let rep = "m_";
                if (teamData[button.parentElement.parentElement.firstElementChild.id].includes("Repudiation")) {
                    rep = ""
                }
                backgroundUrl = backgroundUrl.replace("<boost>", rep);
            }
            if (backgroundUrl.includes("<weapon type>")) {
                backgroundUrl = backgroundUrl.replace("<weapon type>", weaponTypes[button.dataset.weaponType]);
            }
            button.dataset.skillEnlabel = selectedOption.label;
            button.dataset.skillJplabel = selectedOption.jplabel || selectedOption.label;
            setWeaponSkillTooltip(button, jp ? button.dataset.skillJplabel : button.dataset.skillEnlabel);
            break;
        default:
            console.error('Invalid option set');
            break;
    }
    button.style.backgroundImage = backgroundUrl;
    if (button.id == "s-main") {
        let otherButton = otherMainSummon(button);
        if (backgroundUrl.includes("/icon/")) backgroundUrl = backgroundUrl.replace("/icon/", "/party_main/");
        else backgroundUrl = backgroundUrl.replace("/party_main/", "/icon/");
        otherButton.style.backgroundImage = backgroundUrl;
    }
}

///
/// Modifier Buttons
///

function addClassGear(button, className) {
    let gearButton = document.createElement("button");
    gearButton.classList.add("class-gear");
    gearButton.classList.add("grid-input");
    let options, id;
    switch (className) {
        case "Manadiver":
        case "Wizard Origin":
            id = options = "mino";
            break;
        case "Shieldsworn":
        case "Paladin":
            id = options = "shield";
            break
    }
    gearButton.dataset.options = options;
    gearButton.id = id;
    gearButton.onclick = gridInputClick;
    gearButton.oncontextmenu = gridInputContextMenu;
    button.appendChild(gearButton);
}

function addQuickSummonButton(button) {
    button.querySelector(".quick-summon-toggle")?.remove();
    let qsButton = document.createElement("button");
    qsButton.classList.add("quick-summon-toggle");
    qsButton.dataset.toggled = "false";
    qsButton.onclick = (e) => {
        e.stopPropagation();
        qsButton.dataset.toggled = qsButton.dataset.toggled == "true" ? "false" : "true";
        if (qsButton.dataset.toggled == "true") {
            teamData.quickSummon = button.id.replace("s", "").replace("-", "");
            Array(...document.querySelectorAll(".quick-summon-toggle")).filter(e => e != qsButton).forEach(e => e.dataset.toggled = "false");
        }
        else {
            delete teamData.quickSummon;
        }
    }
    button.appendChild(qsButton);
}

// Plus mark input in an item's bottom-left corner, shown only while grid stats are (updatePlusMarkVisibility). The count is
// kept in teamData's <slot>Plus and adds to the item's base ATK and HP (plusMarkStats, baseStats.js). Not for the MC, nor
// summons whose stats don't count (the support and sub summons, outside statSummonSlots).
function addPlusMarkInput(button, optionSet) {
    button.querySelector(".plus-mark")?.remove();
    if (typeof plusMarkStats === "undefined" || !plusMarkStats[optionSet]) return;
    if (optionSet === "summons" && !statSummonSlots.includes(button.id)) {
        delete teamData[`${button.id}Plus`];
        return;
    }
    const input = document.createElement("input");
    input.classList.add("plus-mark");
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = "+0";
    input.title = `Plus marks (0–${plusMarkStats[optionSet].max})`;
    input.dataset.max = plusMarkStats[optionSet].max;
    input.dataset.kind = optionSet;
    const format = marks => marks > 0 ? `+${marks}` : "";
    const marks = clampPlusMarks(teamData[`${button.id}Plus`], optionSet);
    input.value = format(marks);
    input.dataset.empty = marks === 0;
    const setMarks = marks => {
        if (marks > 0) teamData[`${button.id}Plus`] = marks;
        else delete teamData[`${button.id}Plus`];
        input.dataset.empty = marks === 0;
        if (button.id === "s-main") {
            const mirror = otherMainSummon(button)?.querySelector(".plus-mark");
            if (mirror) {
                mirror.value = format(marks);
                mirror.dataset.empty = marks === 0;
            }
        }
        scheduleGridStatsUpdate();
        // Plus marks are part of saved teams, and the grid's observer doesn't see input values.
        if (typeof updateSaveTeamButton === "function") updateSaveTeamButton();
    };
    input.oninput = () => {
        const digits = input.value.replace(/\D/g, "");
        const marks = clampPlusMarks(digits, optionSet);
        if (digits !== "" && String(marks) !== digits) input.value = `+${marks}`;
        setMarks(marks);
    };
    input.onchange = input.onblur = () => input.value = format(clampPlusMarks(teamData[`${button.id}Plus`], optionSet));
    input.onfocus = () => input.select();
    // The scroll wheel over the input changes the marks by 1, by 10 with Shift, or to the max or 0 with Ctrl.
    input.addEventListener("wheel", event => {
        if (event.deltaY === 0) return;
        event.preventDefault();
        const current = clampPlusMarks(teamData[`${button.id}Plus`], optionSet);
        const max = plusMarkStats[optionSet].max;
        const direction = event.deltaY < 0 ? 1 : -1;
        const next = event.ctrlKey ? (direction > 0 ? max : 0) : current + direction * (event.shiftKey ? 10 : 1);
        const marks = clampPlusMarks(Math.min(max, Math.max(0, next)), optionSet);
        if (marks === current) return;
        input.value = format(marks);
        setMarks(marks);
    }, { passive: false });
    input.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === "Enter" || e.key === "Escape") input.blur();
    };
    // Keep clicks, right clicks and drags from reaching the grid item (dropdown, clearing, Sortable).
    for (const type of ["click", "contextmenu", "mousedown", "pointerdown", "touchstart", "dragstart"]) {
        input.addEventListener(type, e => e.stopPropagation());
    }
    input.addEventListener("click", () => hideDropdown());
    // A right click clears the plus marks (instead of the browser's menu or clearing the grid item).
    input.addEventListener("contextmenu", e => {
        e.preventDefault();
        input.value = "";
        setMarks(0);
    });
    button.appendChild(input);
}

// Sets every plus mark input (each equipped character, weapon and summon that can have them) to its maximum.
// Maxes the plus marks of the given item types (plusMarkStats keys), or of every item.
function applyMaxPlusMarks(kinds = null) {
    document.querySelectorAll(".plus-mark").forEach(input => {
        if (kinds && !kinds.includes(input.dataset.kind)) return;
        input.value = `+${input.dataset.max}`;
        input.dispatchEvent(new Event("input"));
    });
}

function updatePlusMarkVisibility() {
    document.querySelector("#team-spread")?.classList.toggle("plus-marks-shown", gridStatsShown());
}

const uncapLevels = { 0: 40, 1: 40, 2: 40, 3: 100, 4: 150, 5: 200, 6: 250, t1: 210, t2: 220, t3: 230, t4: 240, t5: 250 };

// Skill schema: { name, icon, lvl: unlock level, upgrades: [{ name, icon, lvl: level it becomes this skill }] }
function resolveSkillAtLevel(skill, level) {
    if (!skill || !skill.name) return skill;
    if ((skill.lvl ?? 0) > level) return null;
    let resolved = skill;
    const upgrades = [...(skill.upgrades ?? [])].sort((a, b) => a.lvl - b.lvl);
    for (const up of upgrades) {
        if (up.lvl <= level) resolved = { ...skill, ...up };
    }
    return resolved;
}

function setWeaponSkillTooltip(skill, name) {
    if (skill._tippy) {
        skill._tippy.setContent(name);
    } else if (typeof tippy === "function") {
        skill.title = "";
        tippy(skill, {
            content: name,
            theme: "grid",
            maxWidth: 260,
            placement: "bottom",
            popperOptions: { modifiers: [{ name: "flip", enabled: false }] },
            onShow: () => !(activeButton === skill && dropdown?.style.display === "flex")
        });
    } else {
        skill.title = name;
    }
}

function addWeaponSkills(button, weaponID, uncap, keepSelections = false) {
    let skills = button.parentElement.querySelector(".w-skills");
    const weapon = weapons[weaponID];
    button.querySelector(".missing-skill-warning")?.remove();
    const savedBackgrounds = keepSelections ? (skills._savedBackgrounds ??= {}) : (skills._savedBackgrounds = {});
    const savedLabels = keepSelections ? (skills._savedSkillLabels ??= {}) : (skills._savedSkillLabels = {});
    if (keepSelections) skills.querySelectorAll(".weapon-skill").forEach(s => savedBackgrounds[s.id] = s.style.backgroundImage);
    if (keepSelections) skills.querySelectorAll(".weapon-skill").forEach(s => {
        savedLabels[s.id] = s.dataset.skillEnlabel ? [s.dataset.skillEnlabel, s.dataset.skillJplabel] : null;
    });
    while (skills.firstChild) {
        skills.firstChild._tippy?.destroy();
        skills.firstChild.remove();
    }
    calcData.wSkills = calcData.wSkills.filter(s => s.addedBy != button.id);
    const trans = teamData[button.id + "Trans"];
    const level = uncapLevels[trans ?? uncap] ?? 250;
    for (const [index, skillKey] of ["skill1", "skill2", "skill3", "skill4"].entries()) {
        const resolved = resolveSkillAtLevel(weapon[skillKey], level);
        if (!resolved?.name) continue;
        const optionSet = selectableWeaponSkill(weapon, index + 1, resolved);
        let skill;
        if (optionSet) {
            skill = addSelectableWeaponSkill(document.createElement("button"), optionSet);
            skill.dataset.element = weapon.element;
            skill.dataset.weaponType = weapon.type;
        }
        else {
            skill = document.createElement("img");
            skill.alt = resolved.name;
            setWeaponSkillTooltip(skill, resolved.name);
            skill.src = `https://cajunwildcat.github.io/The-GrandCypher/assets/weapons/skills/${resolved.icon}.webp`;
        }
        skills.appendChild(skill);
        // Calculated selections (see calculatedSelectableSkills) are added by renderGridStats from the chosen option.
        if (!optionSet || !isCalculatedSelectableSkill(weapon, index + 1)) addWeaponSkillCalcData(resolved, button.id);
    }
    skills.querySelectorAll(".weapon-skill").forEach(s => {
        if (savedBackgrounds[s.id]) s.style.backgroundImage = savedBackgrounds[s.id];
        if (savedLabels[s.id]) {
            [s.dataset.skillEnlabel, s.dataset.skillJplabel] = savedLabels[s.id];
            setWeaponSkillTooltip(s, jp ? s.dataset.skillJplabel : s.dataset.skillEnlabel);
        }
    });
    skills.classList.toggle("four-skills", skills.childElementCount > 3);
}

function addSelectableWeaponSkill(skill, optionSet) {
    skill.dataset.options = optionSet;
    skill.id = optionSet;
    skill.classList.add("weapon-skill");
    skill.classList.add("grid-input");
    skill.style.backgroundImage = "url(./assets/Ws_skill_blank.webp)";
    skill.style.width = "33px";
    skill.onclick = (e) => gridInputClick(e, false);
    skill.oncontextmenu = (e) => gridInputContextMenu(e);
    return skill;
}

function addUncapButton(button, optionSet, selectedOption, uncap, id, trans) {
    let maxUncap;
    if (button.querySelector(".uncap")) button.querySelector(".uncap").remove();
    switch (optionSet) {
        case "characters": maxUncap = characters[id].maxUncap; break;
        case "summons": maxUncap = summons[id].maxUncap; break;
        case "weapons": maxUncap = weapons[id].maxUncap; break;
    }
    if (optionSet == "weapons") {
        const minUncap = weapons[id].minUncap ?? 0;
        const transcendent = /^t[1-5]$/.test(trans) ? trans : /^t[1-5]$/.test(uncap) ? uncap : null;
        if (transcendent && maxUncap === 6) {
            uncap = 6;
            trans = transcendent;
        } else {
            const requested = uncap == null ? maxUncap : Number(uncap);
            if (!Number.isFinite(requested)) console.warn(`Invalid weapon uncap ${uncap} for ${id}; using maximum.`);
            const bounded = Number.isFinite(requested) ? Math.min(maxUncap, Math.max(minUncap, requested)) : maxUncap;
            const choices = [0, 3, 4, 5, 6].filter(value => value >= minUncap && value <= maxUncap);
            uncap = choices.filter(value => value <= bounded).at(-1) ?? choices[0];
            trans = uncap === 6 ? "t5" : null;
        }
        if (trans) teamData[button.id + "Trans"] = trans;
        else delete teamData[button.id + "Trans"];
        if (maxUncap < 6) {
            const choices = [0, 3, 4, 5].filter(value => value >= minUncap && value <= maxUncap);
            teamData[button.id + "Uncap"] = uncap;
            const uncapButton = document.createElement("button");
            uncapButton.classList.add("uncap-select");
            uncapButton.classList.add("uncap");
            uncapButton.classList.add("weapon-uncap");
            uncapButton.dataset.maxUncap = maxUncap;
            uncapButton.dataset.trans = uncap;
            uncapButton.title = "Cycle Uncap";
            uncapButton.onclick = (e) => {
                e.stopPropagation();
                if (choices.length < 2) return;
                uncap = choices[(choices.indexOf(uncap) + 1) % choices.length];
                uncapButton.dataset.trans = uncap;
                teamData[button.id + "Uncap"] = uncap;
                setButtonBackground(button, selectedOption, optionSet, uncap, id);
                addWeaponSkills(button, id, uncap, true);
                scheduleGridStatsUpdate();
            };
            button.appendChild(uncapButton);
            return uncap;
        }
    }
    if (uncap == null) {
        if (optionSet == "characters") uncap = 4;
        else uncap = maxUncap;
    }
    teamData[button.id + "Uncap"] = uncap;
    let uncapButton;
    if ((optionSet != "characters" && maxUncap == 4) || maxUncap == 5) {
        uncapButton = document.createElement("button");
        uncapButton.classList.add("uncap-toggle");
        uncapButton.classList.add("uncap");
        uncapButton.dataset.toggled = uncap == maxUncap;
        uncapButton.dataset.maxUncap = maxUncap;
        uncapButton.title = `Toggle ${maxUncap}*`;
        uncapButton.onclick = (e) => {
            e.stopPropagation();
            uncapButton.dataset.toggled = uncapButton.dataset.toggled === "true" ? "false" : "true";
            switch (optionSet) {
                case "characters": uncap = uncapButton.dataset.toggled === "true" ? 5 : 4; break;
                case "weapons": uncap = uncapButton.dataset.toggled === "true" ? weapons[id].maxUncap : 0; break;
                case "summons": uncap = uncapButton.dataset.toggled === "true" ? summons[id].maxUncap : 0; break;
            }
            if (button.id == "s-main") otherMainSummon(button).querySelector(".uncap").dataset.toggled = uncapButton.dataset.toggled;
            setButtonBackground(button, selectedOption, optionSet, uncap, id);
            teamData[button.id + "Uncap"] = uncap;
            if (optionSet == "weapons") {
                delete teamData[button.id + "Trans"];
                addWeaponSkills(button, id, uncap, true);
            }
            if (optionSet == "summons") addSummonAuraCalc(button.id, id, uncap);
            scheduleGridStatsUpdate();
        }
        button.appendChild(uncapButton);
    }
    else if (maxUncap === 6) {
        if (optionSet != "weapons") teamData[button.id + "Trans"] = trans ? trans : uncap == 6 ? "t5" : null;
        teamData[button.id + "Uncap"] = uncap;
        uncapButton = document.createElement("button");
        uncapButton.classList.add("uncap-select");
        uncapButton.classList.add("uncap");
        if (optionSet == "weapons") {
            uncapButton.classList.add("weapon-uncap");
            uncapButton.dataset.maxUncap = maxUncap;
        }
        uncapButton.dataset.trans = trans ? trans : uncap == 6 ? "t5" : uncap;
        uncapButton.title = "Select Uncap";
        uncapButton.onclick = openTransDropdown;
        uncapButton.oncontextmenu = (e) => {
            e.stopPropagation();
            e.preventDefault();
        };
        function openTransDropdown(e) {
            e.stopPropagation();
            hideDropdown();
            uncapButton.onclick = closeTransDropdown;
            let dropdown = document.createElement("div");
            dropdown.classList.add("dropdown");
            dropdown.id = "uncap-dropdown";
            const choices = [
                ["t5", "Icon_Transcend_Star_5.webp"], ["t4", "Icon_Transcend_Star_4.webp"],
                ["t3", "Icon_Transcend_Star_3.webp"], ["t2", "Icon_Transcend_Star_2.webp"],
                ["t1", "Icon_Transcend_Star_1.webp"], ["5", "Icon_Blue_Star_Full.webp"],
                ["4", optionSet == "weapons" ? "Icon_Blue_Star_Half.webp" : "Icon_Blue_Star.webp"]
            ];
            if (optionSet == "weapons") {
                choices.push(["3", "Icon_Yellow_Star_Full.webp"], ["0", "Icon_Yellow_Star.webp"]);
            }
            const list = document.createElement("ul");
            list.id = "options-list";
            for (const [value, icon] of choices) {
                if (optionSet == "weapons" && !value.startsWith("t") && Number(value) < (weapons[id].minUncap ?? 0)) continue;
                const li = document.createElement("li");
                li.dataset.trans = value;
                li.style.backgroundImage = `url('./assets/${icon}')`;
                list.appendChild(li);
            }
            dropdown.appendChild(list);
            dropdown.querySelectorAll("li").forEach(li => {
                li.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    let newUncap, newTrans = null;
                    if (li.dataset.trans.includes("t")) {
                        newUncap = teamData[button.id + "Uncap"] = 6;
                        newTrans = teamData[button.id + "Trans"] = li.dataset.trans;
                    }
                    else {
                        newUncap = teamData[button.id + "Uncap"] = parseInt(li.dataset.trans);
                        delete teamData[button.id + "Trans"];
                    }
                    uncapButton.dataset.trans = li.dataset.trans;
                    uncapButton.style.backgroundImage = li.style.backgroundImage;
                    if (button.id == "s-main") addSummonUncapButtons(otherMainSummon(button), id, newUncap, newTrans);
                    setButtonBackground(button, selectedOption, optionSet, li.dataset.trans, button.dataset.itemId);
                    if (optionSet == "weapons") addWeaponSkills(button, id, newUncap, true);
                    if (optionSet == "summons") addSummonAuraCalc(button.id, id, newUncap);
                    uncapButton.querySelector("#uncap-dropdown")?.remove();
                    uncapButton.onclick = openTransDropdown;
                    scheduleGridStatsUpdate();
                }
            });
            uncapButton.appendChild(dropdown);
        }
        function closeTransDropdown(e) {
            e.stopPropagation();
            uncapButton.querySelector("#uncap-dropdown")?.remove();
            uncapButton.onclick = openTransDropdown;
        }
        button.appendChild(uncapButton);
    }
    return uncap;
}

// Reads an imported summon uncap: a number or a transcendence level ("tN"). A transcendence level is only
// taken from trans or a "tN" uncap, so a plain uncap never shows a transcendence star.
function importedSummonUncap(uncap, trans, maxUncap) {
    const transLevel = value => String(value ?? "").trim().toLowerCase().match(/^t(\d)$/)?.[1];
    const level = transLevel(trans) ?? transLevel(uncap);
    if (level != null) {
        if (maxUncap < 6 || level === "0") return { uncap: Math.min(5, maxUncap), trans: null };
        return { uncap: 6, trans: `t${Math.min(5, Number(level))}` };
    }
    const number = uncap == null || uncap === "" ? NaN : Number(uncap);
    return { uncap: Number.isFinite(number) ? Math.min(number, maxUncap) : null, trans: null };
}

function addSummonUncapButtons(button, id, uncap, trans) {
    button.querySelector(".uncap-multi-button")?.remove();
    let maxUncap = summons[id].maxUncap;
    if (button.querySelector(".uncap")) button.querySelector(".uncap").remove();
    if (uncap == null) uncap = maxUncap;
    teamData[button.id + "Uncap"] = uncap;
    let uncapDiv = document.createElement("div");
    uncapDiv.classList.add("uncap", "uncap-multi-button");
    uncapDiv.dataset.maxUncap = maxUncap;
    uncapDiv.onclick = (e) => e.stopPropagation();
    for (let i = 1; i <= Math.min(5, maxUncap); i++) {
        let star = document.createElement("button");
        star.classList.add("uncap-button");
        if (i <= 3) star.classList.add("yellow-star");
        else if (i <= 5) star.classList.add("blue-star");
        star.title = `${i}★`;
        star.dataset.uncap = i;
        star.dataset.toggled = uncap >= i;
        star.onclick = (e) => {
            e.stopPropagation();
            let newUncap;
            if (teamData[button.id + "Uncap"] == i) newUncap = i - 1;
            else newUncap = i;
            starClick(newUncap);
        }
        uncapDiv.appendChild(star);
    }
    uncapDiv.oncontextmenu = (e) => {
        e.stopPropagation();
        e.preventDefault();
        starClick(0);
    }
    function starClick(u) {
        teamData[button.id + "Uncap"] = u;
        uncapDiv.childNodes.forEach(star => star.dataset.toggled = star.dataset.uncap <= u);
        setButtonBackground(button, null, "summons", u, id);
        if (u != 6) {
            delete teamData[button.id + "Trans"];
            const transStar = uncapDiv.querySelector(".trans-star");
            if (transStar) transStar.dataset.trans = "";
        }
        if (button.id == "s-main") addUncapButton(otherMainSummon(button), "summons", null, Math.min(5, u), id, teamData[button.id + "Trans"]);
        addSummonAuraCalc(button.id, id, u);
        scheduleGridStatsUpdate();
    }
    if (maxUncap == 6) {
        trans = teamData[button.id + "Trans"] = trans ? trans : uncap == 6 ? "t5" : null;
        if (trans) starClick(6);
        let star = document.createElement("button");
        star.classList.add("uncap-button");
        star.classList.add("trans-star");
        star.title = "6★";
        star.dataset.trans = trans;
        star.onclick = openTransDropdown;
        function openTransDropdown(e) {
            e.stopPropagation();
            hideDropdown();
            star.onclick = closeTransDropdown;
            let dropdown = document.createElement("div");
            dropdown.classList.add("dropdown");
            dropdown.id = "uncap-dropdown";
            dropdown.innerHTML = `<ul id='options-list'>
                <li data-trans="t5" style="background-image: url('./assets/Icon_Transcend_Star_5.webp');"></li>
                <li data-trans="t4" style="background-image: url('./assets/Icon_Transcend_Star_4.webp');"></li>
                <li data-trans="t3" style="background-image: url('./assets/Icon_Transcend_Star_3.webp');"></li>
                <li data-trans="t2" style="background-image: url('./assets/Icon_Transcend_Star_2.webp');"></li>
                <li data-trans="t1" style="background-image: url('./assets/Icon_Transcend_Star_1.webp');"></li>
                <li data-trans="t0" style="background-image: url('./assets/Icon_Transcend_Star_0.webp');"></li>
                </ul>`;
            dropdown.querySelectorAll("li").forEach(li => {
                li.onclick = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    let newUncap = li.dataset.trans;
                    if (newUncap != "t0") {
                        teamData[button.id + "Uncap"] = 6;
                        teamData[button.id + "Trans"] = newUncap;
                    }
                    else {
                        teamData[button.id + "Uncap"] = 5;
                        newUncap = 5;
                        delete teamData[button.id + "Trans"];
                    }
                    star.dataset.trans = newUncap;
                    starClick(6);
                    setButtonBackground(button, null, "summons", newUncap, id);
                    star.querySelector("#uncap-dropdown")?.remove();
                    star.onclick = openTransDropdown;
                }
            });
            star.appendChild(dropdown);
        }
        function closeTransDropdown(e) {
            e.stopPropagation();
            star.querySelector("#uncap-dropdown")?.remove();
            star.onclick = openTransDropdown;
        }
        uncapDiv.appendChild(star);
    }
    button.appendChild(uncapDiv);
    return uncap;
}

// Imported World weapons keep their awakening off unless the import names one; picked ones start with it on.
// A character without awakening levels ("none") shows the empty awakening icon.
function awakeningIcon(awk) {
    return awk === "none" ? "empty" : awk;
}

function addAwakeningButton(button, id, iAwk, imported = false) {
    if (iAwk) {
        iAwk = iAwk.toLowerCase().replaceAll(".", "");
        switch (iAwk) {
            case "skill dmg": iAwk = "skill"; break;
            case "ma": iAwk = "multiattack"; break;
            case "def": iAwk = "defense"; break;
            case "atk": iAwk = "attack"; break;
        }
    }
    id = parseInt(id);
    if (worldHarps.includes(id)) {
        let awkType;
        switch (id) {
            case 1040815000: awkType = "ca"; break;
            case 1040815100: awkType = "attack"; break;
            case 1040815200: awkType = "skill"; break;
            case 1040815300: awkType = "skill"; break;
            case 1040815400: awkType = "attack"; break;
        }
        let awkButton = document.createElement("button");
        awkButton.classList.add("w-awakening");
        awkButton.classList.add("w-awakening-toggle");
        awkButton.dataset.toggled = "false";
        awkButton.title = "Toggle Awakening";
        awkButton.onclick = (e) => {
            e.stopPropagation();
            awkButton.dataset.toggled = awkButton.dataset.toggled === "true" ? "false" : "true";
            if (awkButton.dataset.toggled == "true") {
                teamData[button.id + "Awk"] = awkType;
                awkButton.style.backgroundImage = `url(assets/Awakening_${awkType}.webp)`;
            }
            else {
                delete teamData[button.id + "Awk"];
                awkButton.style.backgroundImage = `url(assets/Awakening_empty.webp)`;
            }
            scheduleGridStatsUpdate();
        }
        if (!imported || (iAwk && iAwk !== "empty")) awkButton.click();
        else awkButton.style.backgroundImage = `url(assets/Awakening_empty.webp)`;
        button.appendChild(awkButton);
        return;
    }
    let awks = ["empty"];
    let awkType;
    if (button.id.includes("char")) {
        awks = ["balanced", "attack", "defense", "multiattack", "none"];
        if (!iAwk) iAwk = "balanced";
        awkType = "c";
    }
    else {
        awkType = "w";
        switch (weapons[id].awakening) {
            //differnt per weapon
            case "grand": awks.push(weapons[id].awakeningType1.replaceAll(".", ""), weapons[id].awakeningType2.replaceAll(".", "")); break;
            //no special
            case "rowv": awks.push("attack", "defense"); break;
            case "exo": awks.push("attack", "special"); break;
            //atk skill ca
            case "celestial": awks.push("attack", "skill", "ca"); break;
            //atk def special
            default: awks.push("attack", "defense", "special"); break;
        }
    }
    let awkButton = document.createElement("button");
    awkButton.classList.add(`${awkType}-awakening`);
    awkButton.classList.add(`${awkType}-awakening-select`);
    awkButton.title = "Select Awakening";
    awkButton.dataset.awk = "empty";
    awkButton.onclick = openAwakeningDropdown;
    function openAwakeningDropdown(e) {
        e.stopPropagation();
        hideDropdown();
        awkButton.style.opacity = "1";
        awkButton.onclick = closeAwakeningDropdown;
        let dropdown = document.createElement("div");
        dropdown.classList.add("dropdown");
        dropdown.id = "awakening-dropdown";
        dropdown.innerHTML = `<ul id="options-list">
            ${awks.map(awk =>
            `<li data-awk="${awk}" style="background-image: url('./assets/Awakening_${awakeningIcon(awk)}.webp');"></li>`
        ).join("\n")}
            </ul>`;
        dropdown.querySelectorAll("li").forEach(li => {
            li.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                teamData[button.id + "Awk"] = li.dataset.awk;
                awkButton.style.backgroundImage = li.style.backgroundImage;
                awkButton.dataset.awk = li.dataset.awk;
                closeAwakeningDropdown(e);
                addAwakeningStats(button, weapons[id], li.dataset.awk);
                scheduleGridStatsUpdate();
            }
        });
        awkButton.appendChild(dropdown);
    }
    function closeAwakeningDropdown(e) {
        e.stopPropagation();
        awkButton.style.opacity = "";
        awkButton.querySelector("#awakening-dropdown")?.remove();
        awkButton.onclick = openAwakeningDropdown;
    }
    if (iAwk) {
        awkButton.style.backgroundImage = `url('./assets/Awakening_${awakeningIcon(iAwk)}.webp')`;
        teamData[button.id + "Awk"] = iAwk;
        awkButton.dataset.awk = iAwk;
        addAwakeningStats(button, weapons[id], iAwk)
    }
    button.appendChild(awkButton);
}

function addBFButton(button, id, iBF) {
    let bfs = ["atk", "skill", "ca", "ma", "dsr", "hp", "def", "dot"];
    let bfButton = document.createElement("button");
    bfButton.classList.add("w-bf", "w-bf-select");
    bfButton.dataset.bf = "atk";
    bfButton.style.backgroundImage = "url('./assets/bf_atk.webp')";
    bfButton.onclick = openBFDropdown;
    function openBFDropdown(e) {
        e.stopPropagation();
        hideDropdown();
        bfButton.onclick = closeBFDropdown;
        let dropdown = document.createElement("div");
        dropdown.classList.add("dropdown");
        dropdown.id = "bf-dropdown";
        dropdown.innerHTML = `<ul id="options-list">
            ${bfs.map(bf =>
            `<li data-bf="${bf}" style="background-image: url('./assets/bf_${bf.replace(" ", "_")}.webp');"></li>`
        ).join("\n")}
            </ul>`;
        dropdown.querySelectorAll("li").forEach(li => {
            li.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                teamData[button.id + "BF"] = li.dataset.bf;
                bfButton.style.backgroundImage = li.style.backgroundImage;
                bfButton.dataset.bf = li.dataset.bf;
                closeBFDropdown(e);
                //addBFStats(button, weapons[id], li.dataset.bf);
            }
        });
        bfButton.appendChild(dropdown);
    }
    function closeBFDropdown(e) {
        e.stopPropagation();
        bfButton.querySelector("#bf-dropdown")?.remove();
        bfButton.onclick = openBFDropdown;
    }
    if (iBF) {
        bfButton.style.backgroundImage = `url('./assets/bf_${iBF}.webp')`;
        teamData[button.id + "BF"] = iBF;
        bfButton.dataset.bf = iBF;
        //addBFStats(button, weapons[id], iBF);
    }
    button.appendChild(bfButton);
}

// Only the highest level of each bullet family is worth equipping, so wiki text names a family: its first alias
// (e.g. "iron", or "primal" for the elemental Points, which share one effect) or its name without the level.
// Bullet IDs end in a two-digit level.
const bulletLevel = id => Number(id) % 100;
const bulletFamily = name => aliases[name]?.[0] ?? name.replace(/ (II|III|IV|V)$/, "");
// The highest-level bullet of a slot's type whose family or alias is the wiki text value, or undefined.
// Types matter: e.g. "faa0" is both a rifle and a cartridge bullet.
function bulletFromWiki(value, type) {
    const code = value.trim().toLowerCase();
    const matches = Object.keys(bullets).filter(id => (!type || bullets[id].type === type)
        && (bulletFamily(bullets[id].name).toLowerCase() === code || aliases[bullets[id].name]?.includes(code)));
    return matches.reduce((best, id) => best === undefined || bulletLevel(id) > bulletLevel(best) ? id : best, undefined);
}

function addBulletButtons(weaponID) {
    let bullets = weapons[weaponID].bullets;
    let mh = document.querySelector(".w-grid-main");
    let bulletDiv = document.createElement("div");
    bulletDiv.classList.add("grid-input");
    //bulletDiv.classList.add("class-gear");
    bulletDiv.id = "bullets";
    for (let i = 0; i < bullets.length; i++) {
        if (!bullets[i]) continue;
        let bulletButton = document.createElement("button");
        bulletButton.id = `bullet${i + 1}`;
        bulletButton.dataset.options = "bullet";
        bulletButton.dataset.bulletType = bullets[i];
        bulletDiv.appendChild(bulletButton);
        bulletButton.onclick = gridInputClick;
        bulletButton.oncontextmenu = gridInputContextMenu;
    }
    mh.appendChild(bulletDiv);
}

///
/// Export / Import
///

// Selectable weapon skill groups: wiki text parameter, URL parameter, and the positional option keys.
const selectableSkillGroups = [
    { wiki: "opus", url: "opus", keys: ["opusSkill2", "opusSkill3"] },
    { wiki: "ultima", url: "ulti", keys: ["ultimaSkill1", "ultimaSkill2", "ultimaSkill3"] },
    { wiki: "draconic", url: "drac", keys: ["draconicSkill2", "draconicSkill3"] },
    { wiki: "destroyer", url: "dest", keys: ["destroyerSkill3"] },
    { wiki: "ccw", url: "ccw", keys: ["ccwSkill2"] }
];

function selectedSkillList(group) {
    return group.keys.map(key => teamData[key] || "");
}

function importSelectableSkills(getValue) {
    for (const group of selectableSkillGroups) {
        const value = getValue(group);
        if (!value) continue;
        value.split(",").forEach((selection, i) => {
            if (selection && group.keys[i]) setImportedWeaponSkill(group.keys[i], selection);
        });
    }
}

function clearGrid() {
    document.querySelectorAll(".grid-input").forEach(button => {
        gridInputContextMenu(null, button);
    });
    teamData = {};
}

function exportWikiText() {
    return `{{TeamSpread
|class=${getTeamData("mc")}${teamData.mino ? `|mino=${teamData.mino}` : ""}${teamData.shield ? `|shield=${teamData.shield}` : ""}${getBulletInfo()}
|char1=${getCharacterInfo("char1")}
|char2=${getCharacterInfo("char2")}
|char3=${getCharacterInfo("char3")}
|char4=${getCharacterInfo("char4")}
|char5=${getCharacterInfo("char5")}${unlimited ? `
|char6=${getCharacterInfo("char6")}
|char7=${getCharacterInfo("char7")}
|char8=${getCharacterInfo("char8")}` : ""}
|skill1=${getTeamData("skill1")}
|skill2=${getTeamData("skill2")}
|skill3=${getTeamData("skill3")}

|mh=${getWeaponInfo("mh")}
|wp1=${getWeaponInfo("wp1")}
|wp2=${getWeaponInfo("wp2")}
|wp3=${getWeaponInfo("wp3")}
|wp4=${getWeaponInfo("wp4")}
|wp5=${getWeaponInfo("wp5")}
|wp6=${getWeaponInfo("wp6")}
|wp7=${getWeaponInfo("wp7")}
|wp8=${getWeaponInfo("wp8")}
|wp9=${getWeaponInfo("wp9")}${teamData.wp10 || teamData.wp11 || teamData.wp12 ? `
|wp10=${getWeaponInfo("wp10")}
|wp11=${getWeaponInfo("wp11")}
|wp12=${getWeaponInfo("wp12")}` : ""}${getSelectableSkillInfo()}

|main=${getSummonInfo("s-main")}
|support=${getSummonInfo("s-support")}
|s1=${getSummonInfo("s1")}
|s2=${getSummonInfo("s2")}
|s3=${getSummonInfo("s3")}
|s4=${getSummonInfo("s4")}
|sub1=${getSummonInfo("s-sub1")}
|sub2=${getSummonInfo("s-sub2")}
|quick=${teamData.quickSummon ? teamData.quickSummon : ""}

|source=
|setup=
|comments=
|rotation=
}}`;

    function getTeamData(item) {
        return teamData[item] ? teamData[item] : "";
    }

    function getBulletInfo() {
        if (!Object.keys(teamData).some(k => k.includes("bullet"))) return "";
        // Empty positions are kept so that later bullets import into their own slots.
        const equippedBullets = [];
        for (let i = 1; i < 7; i++) equippedBullets.push(teamData[`bullet${i}`] ? bulletFamily(teamData[`bullet${i}`]) : "");
        while (equippedBullets.length && equippedBullets.at(-1) === "") equippedBullets.pop();
        return `|bullets=${equippedBullets.join(",")}`;
    }

    // Positions are kept so that a later skill still imports into its own slot.
    function getSelectableSkillInfo() {
        return selectableSkillGroups.map(group => {
            const skills = selectedSkillList(group);
            while (skills.length && !skills.at(-1)) skills.pop();
            return skills.length ? `\n|${group.wiki}=${skills.join(",")}` : "";
        }).join("");
    }

    function getWeaponInfo(weaponSlot) {
        let index = weaponSlot.replace("wp", "");
        let weapon = teamData[weaponSlot];
        let uncap = teamData[weaponSlot + "Uncap"];
        let trans = teamData[weaponSlot + "Trans"];
        let awk = teamData[weaponSlot + "Awk"];
        let bf = teamData[weaponSlot + "BF"];
        if (!weapon) return "";
        const weaponData = weapons[weaponIDs[weapon]];
        const elementless = !showsWeaponElement(weaponSlot, teamData.mc) && elementlessWeaponId(weaponIDs[weapon]);
        if (elementless) weapon = weapons[elementless].pageName;
        if (uncap != 6 && (uncap == weaponData.maxUncap || (weaponData.maxUncap == 6 && uncap == 5))) {
            uncap = null;
        }
        return `${weapon}${uncap != null ? `|u${index}=${trans ? trans : uncap}` : ""}${awk && awk != "empty" ? `|awk${index}=${awk}` : ""}${bf ? `|bf${index}=${bf}` : ""}`;
    }

    function getCharacterInfo(characterSlot) {
        let character = teamData[characterSlot];
        if (!character) return "";
        let uncap = teamData[characterSlot + "Uncap"];
        let trans = teamData[characterSlot + "Trans"];
        // No awakening ("none") is only for grid stats and the verifier: wiki text leaves it out, like Balanced.
        let awk = teamData[characterSlot + "Awk"];
        let slot = characterSlot.replace("char", "");
        return `${character}${uncap > 4 || trans ? `|uchar${slot}=${trans ? trans : uncap}` : ""}${awk && !["balanced", "none"].includes(awk) ? `|awkchar${slot}=${awk}` : ""}`;
    }

    function getSummonInfo(summonSlot) {
        let slot = summonSlot.split("-").slice(-1)[0];
        let summon = teamData[summonSlot];
        let uncap = teamData[summonSlot + "Uncap"];
        let trans = teamData[summonSlot + "Trans"];
        if (!summon) return "";
        if (trans === "t5" || (uncap != 6 && uncap == summons[summonIDs[summon]].maxUncap)) {
            return `${summon}`;
        }
        return `${summon}|u${slot}=${trans ? trans.replace("trans", "t") : uncap}`;
    }
}

function importWikiTextV2(inputData) {
    if (inputData.includes("https://cajunwildcat.github.io/GBF-Grid-Maker")) {
        importURL(new URLSearchParams(inputData.split('/?')[1]));
        return;
    }
    //use old importer for old format compatibility
    if (inputData.includes("|team=")) {
        importDataV1(inputData);
        return;
    }
    clearGrid();
    //strip input data into param
    let data = {};
    let temp = inputData.replace("{{TeamSpread", "").replace("}}", "").replaceAll("\n", "").replace("}}", "").split("|").filter(r => r != "");
    for (let i = 0; i < temp.length; i++) {
        const [key, ...value] = temp[i].split("=");
        data[key.trim()] = value.join("=").trim();
    }

    if (data.class) setGridData("mc", data.class);
    if ((data.class == "Manadiver" || data.class == "Wizard Origin") && data.mino) setGridData("mino", data.mino);
    if ((data.class == "Paladin" || data.class == "Shieldsworn") && data.shield) setGridData("shield", data.shield);
    //characters
    for (let i = 1; i <= 8; i++) {
        let key = `char${i}`;
        if (!data[key]) continue;
        let value = data[key];
        setGridData(key, value, { uncap: data[`uchar${i}`], awk: data[`awkchar${i}`], trans: data[`uchar${i}`] });
    }
    //skills
    for (let i = 1; i <= 3; i++) {
        let key = `skill${i}`;
        if (!data[key]) continue;
        let value = data[key];
        setGridData(key, value);
    }
    //weapons
    if (data.mh) setGridData("mh", data.mh, { uncap: data.umh, awk: data.awkmh, trans: data.umh, bf: data.bfmh, wikiWeapon: true });
    for (let i = 1; i <= 12; i++) {
        let key = `wp${i}`;
        if (!data[key]) continue;
        let value = data[key];
        setGridData(key, value, { uncap: data[`u${i}`], awk: data[`awk${i}`], trans: data[`u${i}`], bf: data[`bf${i}`], wikiWeapon: true });
    }
    importSelectableSkills(group => data[group.wiki]);
    if (data.class == "Soldier" && data.bullets) {
        data.bullets.split(",").forEach((bullet, i) => {
            const type = document.querySelector(`#bullet${i + 1}`)?.dataset?.bulletType;
            if (bullet) setGridData(`bullet${i + 1}`, bulletFromWiki(bullet, type) ?? bullet);
        });
    }
    //summons
    if (data.main) setGridData("s-main", data.main, { uncap: data.umain });
    if (data.support) setGridData("s-support", data.support, { uncap: data.usupport });
    for (let i = 1; i <= 4; i++) {
        let key = `s${i}`;
        if (!data[key]) continue;
        let value = data[key];
        setGridData(key, value, { uncap: data[`u${key}`] });
    }
    //subsummons
    for (let i = 1; i <= 2; i++) {
        let key = `sub${i}`;
        if (!data[key]) continue;
        let value = data[key];
        setGridData(`s-sub${i}`, value, { uncap: data[`u${key}`] });
    }
    if (data["quick"]) setImportedQuickSummon(data["quick"]);
}

function setImportedWeaponSkill(key, value) {
    if (enforcePossibleGrid && !document.getElementById(key)) {
        console.warn(`Skipped ${key}: its weapon is not equipped.`);
        return;
    }
    setGridData(key, value);
}

function setImportedQuickSummon(slot) {
    const button = document.querySelector(`.summon-grid div[id*="${slot}"] .quick-summon-toggle`);
    if (button) button.click();
    else console.warn(`Quick summon slot ${slot} is unavailable.`);
}

// Ultima weapons have one element-less wiki entry, "<first element version's ID>_note", for grids where any element works,
// and element versions up to 500 above it in steps of 100 whose names start with its name.
// CCW and Superlative weapons also have such entries but always keep their element.
function elementlessWeaponId(id) {
    const weapon = weapons[id];
    if (!weapon || weapon.series !== "ultima" || String(id).includes("_note")) return null;
    for (let base = Number(id); base >= Number(id) - 500; base -= 100) {
        const elementless = weapons[`${base}_note`];
        if (elementless?.series === weapon.series && weapon.pageName.startsWith(`${elementless.pageName.replace(/ \(Element\)$/, "")} `)) {
            return `${base}_note`;
        }
    }
    return null;
}

// Only the mainhand, or wp1 of an auxiliary class, needs an Ultima weapon's element (it sets the MC's element).
const showsWeaponElement = (slot, mc) => slot === "mh" || (slot === "wp1" && auxClasses.includes(mc));

// Imports put Ultima weapons in other slots in their element-less version.
function importedWeaponOption(slot, selectedOption, mc) {
    if (showsWeaponElement(slot, mc)) return selectedOption;
    const elementless = elementlessWeaponId(selectedOption.metatags[0]);
    return elementless ? optionSets.weapons.find(option => option.metatags[0] === elementless) ?? selectedOption : selectedOption;
}

function wikiWeaponUncap(selectedOption, uncap) {
    return (uncap == null || uncap === "") && weapons[selectedOption.metatags[0]].maxUncap == 6 ? 5 : uncap ?? null;
}

//helper function to get correct item from optionSet
function setGridData(key, value, options = {}) {
    try {
        value = value.toLowerCase();
        let button = document.querySelector(`#${key}`);
        let optionSet = button.dataset.options;
        let selectedOption;
        selectedOption = optionSets[optionSet].find(option => option.label.toLowerCase() == value || option.jplabel == value);
        if (selectedOption == null) {
            selectedOption = optionSets[optionSet].find(option => option.metatags.includes(value));
        }
        if (!selectedOption) {
            alert(`There was an issue reading the value for ${key}. Please double check it is spelled and capitalized correctly.`);
            return;
        }
        if (optionSet === "weapons") selectedOption = importedWeaponOption(key, selectedOption, options.mc ?? teamData.mc);
        const uncap = options.wikiWeapon ? wikiWeaponUncap(selectedOption, options.uncap) : options.uncap ?? null;
        setButtonToItem(button, optionSet, selectedOption, uncap, { ...options, imported: true });
    } catch (e) {
        console.log(e);
    }
}

// Share URLs: ?g=<grid code> (gridCode.js). importURL still loads version 1 links (v1urls.js).
function exportURL() {
    return window.location.origin + window.location.pathname + `?g=${encodeGridCode(urlGrid(), gridCodeOptions())}`;
}

const gridCodeOptions = () => ({
    selectableOptions: Object.fromEntries(gridCodeSelectableKeys.map(key => [key, (optionSets[key] ?? []).map(option => option.metatags[0])]))
});

// A slot's uncap level for grid codes: its transcendence stage ("t1"–"t5") if it has one, else its uncap.
function urlSlotLevel(slot) {
    const trans = teamData[`${slot}Trans`];
    if (/^t[1-5]$/.test(trans)) return trans;
    return teamData[`${slot}Uncap`] == null ? null : String(teamData[`${slot}Uncap`]);
}

// The grid in teamData as encodeGridCode takes it.
function urlGrid() {
    const findKey = (data, name) => Object.keys(data).find(id => data[id].name == name || data[id].jpname == name) ?? null;
    const gearId = (options, value) => value ? options.find(o => o.metatags.includes(value) || o.label == value)?.metatags[0] ?? null : null;
    const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
    return {
        mc: teamData.mc ? findKey(classes, teamData.mc) : null,
        skills: range(1, 3).map(i => teamData[`skill${i}`] ? findKey(abilities, teamData[`skill${i}`]) : null),
        characters: range(1, 8).map(i => {
            const slot = `char${i}`;
            return teamData[slot] ? { id: characterIDs[teamData[slot]], level: urlSlotLevel(slot), awk: teamData[`${slot}Awk`] ?? null } : null;
        }),
        weapons: gridCodeWeaponSlots.map(slot => teamData[slot]
            ? { id: weaponIDs[teamData[slot]], level: urlSlotLevel(slot), awk: teamData[`${slot}Awk`] ?? null, bf: teamData[`${slot}BF`] ?? null } : null),
        summons: gridCodeSummonSlots.map(slot => teamData[slot] ? { id: summonIDs[teamData[slot]], level: urlSlotLevel(slot) } : null),
        quickSummon: teamData.quickSummon ?? null,
        selectable: Object.fromEntries(gridCodeSelectableKeys.filter(key => teamData[key]).map(key => [key, teamData[key]])),
        shield: gearId(shieldOptions, teamData.shield),
        mino: gearId(minoOptions, teamData.mino),
        bullets: range(1, 6).map(i => teamData[`bullet${i}`] ? Object.keys(bullets).find(id => bullets[id].name == teamData[`bullet${i}`]) ?? null : null)
    };
}

// Sets a decoded grid code's grid, in the order version 1 links load: the class is set after the weapons
// (each weapon still gets it, for Ultima and CCW elements), and bullets after the class and mainhand.
function importURLGrid(grid) {
    const levelOptions = level => /^\d+$/.test(level ?? "") ? { uncap: Number(level) } : level ? { uncap: level, trans: level } : {};
    grid.characters.forEach((character, i) => {
        if (character) setGridData(`char${i + 1}`, character.id, { ...levelOptions(character.level), awk: character.awk ?? undefined });
    });
    const mcClass = grid.mc ? classes[grid.mc]?.name : undefined;
    grid.weapons.forEach((weapon, i) => {
        if (weapon) setGridData(gridCodeWeaponSlots[i], weapon.id, { ...levelOptions(weapon.level), awk: weapon.awk ?? undefined, bf: weapon.bf ?? undefined, mc: mcClass });
    });
    grid.summons.forEach((summon, i) => {
        if (summon) setGridData(gridCodeSummonSlots[i], summon.id, levelOptions(summon.level));
    });
    if (grid.mc) setGridData("mc", grid.mc);
    grid.skills.forEach((skill, i) => {
        if (skill) setGridData(`skill${i + 1}`, skill);
    });
    if (grid.shield) setGridData("shield", grid.shield);
    if (grid.mino) setGridData("mino", grid.mino);
    for (const [key, value] of Object.entries(grid.selectable)) setImportedWeaponSkill(key, value);
    grid.bullets.forEach((bullet, i) => {
        if (bullet) setGridData(`bullet${i + 1}`, bullet);
    });
    if (grid.quickSummon) setImportedQuickSummon(grid.quickSummon);
}

// Whether a pasted link's parameters describe a grid: a grid code, or a version 1 link (which always has c, w, s and mc).
const isGridURL = params => params.has("g") || ["c", "w", "s", "mc"].every(key => params.has(key));

function importURL(params) {
    if (params.size == 0) return;

    let grid = null;
    if (params.has("g")) {
        try {
            grid = decodeGridCode(params.get("g"), gridCodeOptions());
        } catch (error) {
            console.error("Could not read the grid code.", error);
            alert(jp ? "編成URLを読み込めませんでした。" : "This grid link is invalid, or was made by a newer version of the Grid Maker.");
        }
    }
    // A grid code that can't be read leaves the current grid as it is.
    const unreadable = params.has("g") && !grid;

    const image = !unreadable && params.get("image");
    if (image) {
        gridStatsPausedForImage = true;
        updateGridStatsEnabled();
    }

    if (!unreadable) clearGrid();
    if (grid) importURLGrid(grid);
    else if (!params.has("g") && isURLV1(params)) importURLV1(params);

    const lang = params.get("lang");
    if (lang == "jp" && !jp) toggleLang("jp");

    if (image) {
        generateImage().finally(() => {
            gridStatsPausedForImage = false;
            updateGridStatsEnabled();
        });
    }
}

// SnapDOM fetches every image in a capture again, gives up on each after a fixed 3 seconds and keeps
// using "none" for any it missed. Load the grid's images here instead, with a longer limit, and give
// SnapDOM data URLs of the original files so it never fetches them itself.
async function loadGridImages(root, timeoutMs = 20000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const loads = new Map();
    const data = new Map();

    function load(url) {
        if (!loads.has(url)) {
            loads.set(url, fetchDataURL(url, controller.signal)
                .then(dataURL => { data.set(url, dataURL); })
                .catch(error => { if (!controller.signal.aborted) console.warn("Could not load grid image:", url, error); }));
        }
        return loads.get(url);
    }

    function collectImages() {
        const images = new Map();
        const backgrounds = new Map();
        function visit(element) {
            const style = getComputedStyle(element);
            if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return;
            // Not currentSrc: until a changed src has loaded, it can still be the previous image (Firefox).
            const src = element instanceof HTMLImageElement && element.src;
            if (src) images.set(element, src);
            for (const match of style.backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g)) {
                if (!backgrounds.has(match[1])) backgrounds.set(match[1], []);
                backgrounds.get(match[1]).push(element);
            }
            for (const child of element.children) visit(child);
        }
        visit(root);
        return { images, backgrounds };
    }

    try {
        let current;
        // Collect again after loading in case the grid changed in the meantime.
        while (true) {
            current = collectImages();
            const urls = [...current.images.values(), ...current.backgrounds.keys()];
            if (urls.every(url => loads.has(url))) break;
            await Promise.all(urls.map(load));
        }
        const missing = [...current.images.values(), ...current.backgrounds.keys()].some(url => !data.has(url));
        return { ...current, data, missing, timedOut: controller.signal.aborted };
    } finally {
        clearTimeout(timer);
    }
}

async function fetchDataURL(url, signal) {
    if (url.startsWith("data:")) return url;
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

// Sets an image's src and waits until it is the image being shown. SnapDOM copies currentSrc, which in
// Firefox stays the previous URL until the new one has loaded; decode() alone can resolve for the
// previous image, and SnapDOM would then fetch that URL again.
async function setImageSource(img, src) {
    await new Promise(resolve => {
        function done(event) {
            // Ignore a late event from the previous image.
            if (event.type === "load" && img.currentSrc !== img.src) return;
            img.removeEventListener("load", done);
            img.removeEventListener("error", done);
            resolve();
        }
        img.addEventListener("load", done);
        img.addEventListener("error", done);
        img.src = src;
    });
    // SnapDOM sizes images from their decoded dimensions.
    await img.decode().catch(() => { });
}

async function captureGrid(root, imageState) {
    const changedBackgrounds = new Map();
    const changedImages = [];
    const loaded = [];
    for (const [url, elements] of imageState.backgrounds) {
        // Images that could not be loaded are left out instead of SnapDOM trying them again.
        const replacement = imageState.data.has(url) ? `url("${imageState.data.get(url)}")` : "none";
        for (const element of elements) {
            if (!root.contains(element)) continue;
            if (!changedBackgrounds.has(element)) {
                changedBackgrounds.set(element, {
                    value: element.style.getPropertyValue("background-image"),
                    priority: element.style.getPropertyPriority("background-image"),
                    computed: getComputedStyle(element).backgroundImage
                });
            }
            const saved = changedBackgrounds.get(element);
            saved.computed = saved.computed.replace(/url\(["']?(.*?)["']?\)/g, (match, imageUrl) => imageUrl === url ? replacement : match);
        }
    }
    for (const [element, saved] of changedBackgrounds) {
        element.style.setProperty("background-image", saved.computed, "important");
        saved.applied = element.style.getPropertyValue("background-image");
    }
    for (const [img, url] of imageState.images) {
        if (!root.contains(img) || !imageState.data.has(url) || img.src !== url) continue;
        changedImages.push({ img, src: img.getAttribute("src"), srcset: img.getAttribute("srcset") });
        img.removeAttribute("srcset");
        loaded.push(setImageSource(img, imageState.data.get(url)));
    }
    try {
        await Promise.all(loaded);
        return await snapdom(root, { filter: element => !(element instanceof HTMLImageElement && imageState.images.has(element) && !imageState.data.has(imageState.images.get(element))) });
    } finally {
        for (const [element, saved] of changedBackgrounds) {
            if (element.style.getPropertyValue("background-image") === saved.applied) {
                if (saved.value) element.style.setProperty("background-image", saved.value, saved.priority);
                else element.style.removeProperty("background-image");
            }
        }
        for (const { img, src, srcset } of changedImages) {
            if (!img.src.startsWith("data:")) continue;
            if (srcset !== null) img.setAttribute("srcset", srcset);
            if (src !== null) img.setAttribute("src", src);
            else img.removeAttribute("src");
        }
    }
}

async function generateImage() {
    const button = document.querySelector("#grid-controls #copy-image-button");
    if (button.disabled) return;
    button.disabled = true;
    hideDropdown();
    const hideForImage = `.quick-summon-toggle[data-toggled="false"], 
        .c-awakening[data-awk="balanced"],
        .c-awakening[data-awk="none"],
        .w-awakening[data-awk="empty"],
        .uncap-toggle[data-toggled="true"],
        .missing-skill-warning,
        .plus-mark[data-empty="true"],
        #grid-controls`;
    [...document.querySelectorAll(hideForImage)].forEach(e => {
        e.style.opacity = 0;
    });
    const extraGrid = document.querySelector("#weapon-grid-extra");
    const overflow = extraGrid.querySelector(".overflow-wrapper");
    const transitions = [extraGrid, overflow].map(element => ({
        element,
        value: element.style.getPropertyValue("transition"),
        priority: element.style.getPropertyPriority("transition")
    }));
    transitions.forEach(({ element }) => element.style.setProperty("transition", "none", "important"));
    // Finish any ongoing toggle before choosing the layout for the capture.
    extraGrid.getBoundingClientRect();
    const shouldCollapse = !teamData.wp10 && !teamData.wp11 && !teamData.wp12;
    if (extraGrid.classList.contains("collapsed") !== shouldCollapse) {
        // Change the layout for the image only, not the saved preference.
        const savedCollapsed = localStorage.getItem("extra-collapsed");
        document.querySelector("#collapse-extra-grid-button").click();
        if (savedCollapsed === null) localStorage.removeItem("extra-collapsed");
        else localStorage.setItem("extra-collapsed", savedCollapsed);
    }
    extraGrid.getBoundingClientRect();
    transitions.forEach(({ element, value, priority }) => {
        if (value) element.style.setProperty("transition", value, priority);
        else element.style.removeProperty("transition");
    });

    let result, png, imageState;
    try {
        const grid = document.querySelector("#team-spread");
        imageState = await loadGridImages(grid);
        result = await captureGrid(grid, imageState);
        png = await result.toPng();
    } catch (error) {
        console.error("Could not generate grid image:", error);
        alert(jp ? "画像の読み込みまたは作成に失敗しました。接続を確認してページを再読み込みしてください。" : "Failed to load or generate the image. Check your connection and reload the page.");
        [...document.querySelectorAll(hideForImage)].forEach(e => {
            e.style.opacity = "";
        });
        button.disabled = false;
        return;
    }
    button.disabled = false;
    const popup = document.createElement("div");
    popup.classList.add("popup")
    popup.id = "image-popup";
    document.body.append(popup);
    popup.append(png);
    if (imageState.missing) {
        const warning = document.createElement("div");
        warning.style.color = "white";
        if (imageState.timedOut) warning.textContent = jp ? "画像の読み込みがタイムアウトしたため、一部が表示されていない可能性があります。" : "Some images may be missing because loading timed out.";
        else warning.textContent = jp ? "一部の画像を読み込めなかったため、表示されていない可能性があります。" : "Some images are missing because they could not be loaded.";
        popup.append(warning);
    }
    popup.innerHTML += `<div style='display:flex; gap: 1em;'>
        <button class='ui-button' id='copy-image-button' data-enlabel="Copy To Clipboard" data-jplabel="コピー(クリップボード)"></button>
        <button class='ui-button' id='download-image-button' data-enlabel="Download" data-jplabel="ダウンロード">Download</button>
        <button class='ui-button' id='download-image-parts-button' data-enlabel="Download Parts" data-jplabel="各部分をダウンロード">Download Parts</button></div>
        <button class='ui-button' id='close-popup-button'>X</button>`;
    [...popup.querySelectorAll("*[data-jplabel]")].forEach(e => {
        e.innerHTML = e.dataset[`${jp ? "jp" : "en"}label`];
    });
    popup.querySelector("#download-image-button").onclick = async () => {
        await result.download({ format: "png", filename: "granblue team" });
    }
    popup.querySelector("#copy-image-button").onclick = async () => {
        try {
            const data = await fetch(png.src);
            const blob = await data.blob();
            await navigator.clipboard.write([
                new ClipboardItem({
                    [blob.type]: blob
                })
            ]);
            popup.querySelector("#copy-image-button").textContent = jp ? "コピーしました" : "Copied!";
        } catch (e) {
            popup.querySelector("#copy-image-button").textContent = jp ? "コピーに失敗しました" : "Copy Failed";
        }
    }
    popup.querySelector("#download-image-parts-button").onclick = async () => {
        const team = await captureGrid(document.querySelector(".team-container"), imageState);
        const weapon = await captureGrid(document.querySelector("#weapons-container"), imageState);
        const summon = await captureGrid(document.querySelector(".summon-grid"), imageState);
        await team.download({ format: "png", filename: "characters.png" });
        await weapon.download({ format: "png", filename: "weapons.png" });
        await summon.download({ format: "png", filename: "summons.png" });
    }
    popup.querySelector("#close-popup-button").onclick = () => {
        popup.remove();
        [...document.querySelectorAll(hideForImage)].forEach(e => {
            e.style.opacity = "";
        });
    }
}