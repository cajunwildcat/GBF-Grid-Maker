let cOptions = [];
let wOptions = [];
let sOptions = [];
let aOptoins = [];
let clOptions = [];
let minoOptions = [];
let shieldOptions = [];
let bulletOptions = [];
const elements = { "fire": 1, "water": 2, "earth": 3, "wind": 4, "light": 5, "dark": 6 };
const weaponTypes = { "sabre": 1, "dagger": 2, "spear": 3, "axe": 4, "staff": 5, "gun": 6, "melee": 7, "bow": 8, "harp": 9, "katana": 10 };
const worldHarps = [1040815000, 1040815100, 1040815200, 1040815300, 1040815400];
const beastSummons = [2040376000, 2040377000, 2040378000, 2040379000, 2040449000, 2040450000];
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
let gridStatsUpdateQueued = false;
let gridStatsHP = { mc: 100, char1: 100, char2: 100, char3: 100 };
let gridStatsTurn = 1;
let gridStatsInputTimer = null;
let djeeta = true;
let enforcePossibleGrid = false;

window.onload = async (e) => {
    setupStaticButtons();

    await fetch("https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/grid-maker-mins.json")
        .then(function (response) { return response.json(); })
        .then((response) => minData = response);
    characters = minData.characters;
    for (let id in characters) {
        let c = characters[id];
        let name = c.pageName;
        characterIDs[name] = id;

        let metas = [id.toString()];
        let jpname = c.jpPageName ? c.jpPageName : name;
        if (c.series && c.series.toLowerCase().includes("grand")) {
            metas.push(`G.${name.split(" (")[0]}`)
        }
        if (c.series && c.series.toLowerCase().includes("summer")) {
            metas.push(`S.${name.split(" (")[0]}`)
        }
        if (c.series && c.series.toLowerCase().includes("halloween")) {
            metas.push(`H.${name.split(" (")[0]}`)
        }
        if (c.series && c.series.toLowerCase().includes("holiday")) {
            metas.push(`C.${name.split(" (")[0]}`)
        }
        if (c.series && c.series.toLowerCase().includes("yukata")) {
            metas.push(`Y.${name.split(" (")[0]}`)
        }
        if (c.series && c.series.toLowerCase().includes("valentine")) {
            metas.push(`V.${name.split(" (")[0]}`)
        }
        if (c.series && c.series.toLowerCase().includes("formal")) {
            metas.push(`F.${name.split(" (")[0]}`)
        }
        if (alias = (aliases[name] || aliases[name.split(' (')[0]] || aliases[id])) {
            metas.push(...alias);
        }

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
        else if (s == "optimus") weight = 1;
        else if (s == "collab") weight = -1;

        let metas = [id.toString()];
        if (alias = (aliases[name] || aliases[name.split(' (')[0]] || aliases[id] || aliases[name.split(' Omega')[0]])) {
            metas.push(...alias);
        }
        let jpname = s.jpname;
        if (s.series && s.series.toLowerCase().includes("grand")) {
            metas.push(`G.${name.split(" (")[0]}`)
            jpname += " (リミテッド)";
        }
        if (s.series && s.series.toLowerCase().includes("summer")) {
            metas.push(`S.${name.split(" (")[0]}`)
            jpname += " (水着)";
        }
        if (s.series && s.series.toLowerCase().includes("halloween")) {
            metas.push(`H.${name.split(" (")[0]}`)
            jpname += " (ハロウィン)";
        }
        if (s.series && s.series.toLowerCase().includes("holiday")) {
            metas.push(`C.${name.split(" (")[0]}`)
            jpname += " (クリスマス)";
        }
        if (s.series && s.series.toLowerCase().includes("yukata")) {
            metas.push(`Y.${name.split(" (")[0]}`)
            jpname += " (浴衣)";
        }
        if (s.series && s.series.toLowerCase().includes("valentine")) {
            metas.push(`V.${name.split(" (")[0]}`)
            jpname += " (バレンタイン)";
        }
        if (s.series && s.series.toLowerCase().includes("formal")) {
            metas.push(`F.${name.split(" (")[0]}`)
            jpname += " (ドレスアップ)";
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
        if (alias = (aliases[name] || aliases[name.split(' (')[0]] || aliases[id])) {
            metas.push(...alias);
        }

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

        let metas = [id];
        if (alias = (aliases[id])) {
            metas.push(...alias);
        }

        aOptoins.push({
            label: abil.name,
            jplabel: abil.jpname ? abil.jpname : abil.name,
            metatags: metas,
            weight: weights[id] ? weights[id] : 0
        });
    }

    classes = minData.classes;
    for (let id in classes) {
        cl = classes[id];
        let metas = [cl.imgid, cl.jpname, id.toString()];
        if (alias = (aliases[cl])) {
            metas.push(...alias);
        }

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
        let metas = [id];
        if (alias = (aliases[m.name])) {
            metas.push(...alias);
        }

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
        let metas = [id];
        if (alias = (aliases[s.name])) {
            metas.push(...alias);
        }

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
        let metas = [id];
        if (alias = (aliases[b.name])) {
            metas.push(...alias);
        }

        bulletOptions.push({
            label: b.name,
            jplabel: b.jpname,
            metatags: metas,
            weight: weights[b.name] ? weights[b.name] : 0
        });
    }

    setupButtonSearch();

    // Make character grid elements draggable
    InitTeamContainer()

    // Make summon grid elements draggable
    InitSummonsContainer();

    // Make weapon grid elements draggable
    InitWeaponsContainer();

    importURL(new URLSearchParams(window.location.search));
    scheduleGridStatsUpdate();
};

const optionSets = {
    classes: clOptions,
    characters: cOptions,
    weapons: wOptions,
    summons: sOptions,
    skills: aOptoins,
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
                nextButton.focus();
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

    document.querySelector("#unlimited-toggle-button").onclick = (e) => {
        if (unlimited) return;
        toggleUnlimited(e);
        e.target.classList.toggle("toggled");
        document.querySelector("#standard-toggle-button").classList.toggle("toggled");
    }
    document.querySelector("#standard-toggle-button").onclick = (e) => {
        if (!unlimited) return;
        toggleUnlimited(e);
        e.target.classList.toggle("toggled");
        document.querySelector("#unlimited-toggle-button").classList.toggle("toggled");
    }

    document.querySelector("#copy-image-button").onclick = generateImage;

    document.querySelector("#help-button").onclick = showHelpPopup;

    const savedRightSideContent = getSetLocalStorage("rightSideContent");
    setRightSideContent(["none", "wiki", "stats"].includes(savedRightSideContent)
        ? savedRightSideContent : getSetLocalStorage("showWiki") === true ? "wiki" : "none");
    if (getSetLocalStorage("lang") == "jp") toggleLang("jp");
    enforcePossibleGrid = getSetLocalStorage("enforcePossibleGrid") === true;
    djeeta = getSetLocalStorage("djeeta") !== false;
}

function toggleUnlimited() {
    document.querySelector("#team-spread").classList.toggle("unlimited");
    [...document.querySelectorAll(".team-members")].forEach(e => e.classList.toggle("unlimited"));
    if (unlimited) {
        [...document.querySelectorAll(".sub-members .grid-input")].forEach(e => e.style.backgroundImage = e.style.backgroundImage.replace("/square/", "/tall/"))
    }
    else {
        [...document.querySelectorAll(".sub-members .grid-input")].forEach(e => e.style.backgroundImage = e.style.backgroundImage.replace("/tall/", "/square/"))
    }
    unlimited = !unlimited;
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
}

function setRightSideContent(content) {
    rightSideContent = content;
    getSetLocalStorage("rightSideContent", content);
    document.querySelector("#wiki-controls").classList.toggle("hide", content !== "wiki");
    document.querySelector("#grid-stats").classList.toggle("hide", content !== "stats");
    scheduleGridStatsUpdate();
}

function scheduleGridStatsUpdate() {
    if (rightSideContent !== "stats" || gridStatsUpdateQueued) return;
    gridStatsUpdateQueued = true;
    queueMicrotask(() => {
        gridStatsUpdateQueued = false;
        if (rightSideContent === "stats") renderGridStats();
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
    if (!["http:", "https:"].includes(url.protocol) || !["c", "w", "s", "mc"].every(key => url.searchParams.has(key))) {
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

function getCalcSkills(weapon, level) {
    return ["skill1", "skill2", "skill3", "skill4"].map((key, i) => {
        const skill = resolveSkillAtLevel(weapon[key], level);
        if (!skill?.name) return null;
        if (["draconic", "draconicprovenance"].includes(weapon.series) && (i === 1 || i === 2)) {
            const selection = teamData[`draconicSkill${i + 1}`];
            return selection ? { ...skill, name: `Draconic ${i + 1}:${selection}:${weapon.element}` } : null;
        }
        if (weapon.series !== "ultima" || i > 2) return skill;
        const selection = teamData[`ultimaSkill${i + 1}`];
        return selection ? { ...skill, name: `Ultima ${i + 1}:${selection}` } : null;
    }).filter(Boolean);
}

function renderGridStats() {
    clearTimeout(gridStatsInputTimer);
    gridStatsInputTimer = null;
    calcData.wSkills = [];
    calcData.sSkills = [];
    calcData.chars = {};
    calcData.weaps = [];
    for (const slot of ["mh", ...Array.from({ length: 12 }, (_, i) => `wp${i + 1}`)]) {
        const button = document.querySelector(`#${slot}`);
        const weapon = weapons?.[button.dataset.itemId];
        if (!weapon) continue;
        const level = uncapLevels[teamData[`${slot}Trans`] ?? teamData[`${slot}Uncap`]] ?? 250;
        const skills = getCalcSkills(weapon, level);
        calcData.weaps.push({ slot, id: button.dataset.itemId, type: weapon.type, skills });
        for (const skill of skills) {
            addWeaponSkillCalcData(skill, slot);
        }
        if (teamData[`${slot}Awk`]) addAwakeningStats(button, weapon, teamData[`${slot}Awk`]);
    }
    for (const slot of ["s-main", "s-support", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2"]) {
        const button = document.querySelector(`#${slot}`);
        if (button.dataset.itemId) addSummonAuraCalc(slot, button.dataset.itemId, teamData[`${slot}Uncap`]);
    }

    const slots = ["mc", "char1", "char2", "char3"];
    const columns = slots.map(slot => {
        const button = document.querySelector(`#${slot}`);
        if (!button.dataset.itemId) return null;
        if (slot === "mc") {
            const mainhand = weapons?.[document.querySelector("#mh").dataset.itemId];
            const job = classes?.[button.dataset.itemId];
            const proficiencies = job?.weapons;
            calcData.chars[slot] = {
                tags: [
                    ...(mainhand ? [`element:${mainhand.element}`] : []),
                    ...(Array.isArray(proficiencies) ? proficiencies.filter(type => typeof type === "string").map(type => `weapon:${type}`) : [])
                ].map(tag => tag.toLowerCase())
            };
        } else {
            const char = characters[button.dataset.itemId];
            calcData.chars[slot] = { tags: [`element:${char.element}`, ...char.weapon.map(w => `weapon:${w}`), ...char.race.map(r => `race:${r}`)].map(tag => tag.toLowerCase()) };
        }
        return { button, stats: calcCharStats(slot, gridStatsHP[slot], gridStatsTurn) };
    });

    const table = document.querySelector("#grid-stats-table");
    table.replaceChildren();
    const header = table.createTHead();
    const head = header.insertRow();
    head.appendChild(document.createElement("th"));
    const hpRow = header.insertRow();
    const hpLabel = document.createElement("th");
    hpLabel.textContent = "HP %";
    hpLabel.scope = "row";
    hpRow.appendChild(hpLabel);
    const dirtySlots = new Set();
    const scheduleInputUpdate = () => {
        clearTimeout(gridStatsInputTimer);
        gridStatsInputTimer = setTimeout(() => {
            dirtySlots.forEach(index => {
                if (columns[index]) columns[index].stats = calcCharStats(slots[index], gridStatsHP[slots[index]], gridStatsTurn);
            });
            dirtySlots.clear();
            gridStatsInputTimer = null;
            renderRows();
        }, 150);
    };
    const turnInput = document.querySelector("#grid-stats-turn");
    turnInput.value = gridStatsTurn;
    const updateTurn = turn => {
        if (!Number.isSafeInteger(turn) || turn < 1) return;
        gridStatsTurn = turn;
        columns.forEach((column, i) => { if (column) dirtySlots.add(i); });
        scheduleInputUpdate();
    };
    turnInput.oninput = () => updateTurn(turnInput.valueAsNumber);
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
        image.src = column ? column.button.style.backgroundImage.slice(4, -1).replace(/^["']|["']$/g, "").replace(/\/(characters|classes)\/tall\//, "/$1/square/") : "assets/empty-char-s.jpg";
        if (slots[i] === "mc") image.onclick = importClipboardURL;
        cell.appendChild(image);
        head.appendChild(cell);
        const hpCell = document.createElement("td");
        const hpInput = document.createElement("input");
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
            dirtySlots.add(i);
            scheduleInputUpdate();
        };
        hpInput.oninput = () => updateHP(hpInput.valueAsNumber);
        hpInput.addEventListener("wheel", event => {
            if (event.deltaY === 0) return;
            event.preventDefault();
            const current = gridStatsHP[slots[i]];
            const direction = event.deltaY < 0 ? 1 : -1;
            const next = event.ctrlKey
                ? (direction > 0 ? Math.floor(current / 25) + 1 : Math.ceil(current / 25) - 1) * 25
                : current + direction * (event.shiftKey ? 10 : 1);
            const hp = Math.min(100, Math.max(0, next));
            hpInput.value = hp;
            updateHP(hp);
        }, { passive: false });
        hpCell.appendChild(hpInput);
        hpRow.appendChild(hpCell);
    });
    const body = table.createTBody();
    function renderRows() {
        body.replaceChildren();
        const statNames = new Set(columns.flatMap(column => column ? column.stats.map(stat => stat.statName) : []));
        [...statNames].sort((a, b) => gridSkillCaps[a].sortOrder - gridSkillCaps[b].sortOrder).forEach(name => {
            const row = body.insertRow();
            const label = document.createElement("th");
            label.scope = "row";
            label.textContent = name;
            row.appendChild(label);
            columns.forEach(column => {
                const cell = row.insertCell();
                if (column) {
                    const value = column.stats.filter(stat => stat.statName === name).reduce((sum, stat) => sum + stat.value, 0);
                    cell.textContent = new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value);
                    if (Number.isFinite(gridSkillCaps[name].cap) && value >= gridSkillCaps[name].cap) {
                        cell.classList.add("capped-stat");
                    }
                }
            });
        });
    }
    renderRows();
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
        <label for="right-side-select" data-enlabel="Right Side Content" data-jplabel="右側の表示"></label>
        <select id="right-side-select">
            <option value="none" data-enlabel="None" data-jplabel="なし" ${rightSideContent === "none" ? "selected" : ""}></option>
            <option value="wiki" data-enlabel="Wiki Import/Export" data-jplabel="Wiki インポート・エクスポート" ${rightSideContent === "wiki" ? "selected" : ""}></option>
            <option value="stats" data-enlabel="Grid Stats" data-jplabel="編成ステータス" ${rightSideContent === "stats" ? "selected" : ""}></option>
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
    const helpText = {
        en: "Limits Bahamut, Ultima, Destroyer, and Celestial weapons to one each, and Dark Opus/Draconic to one total. Removes duplicate character versions and restricted summons; the support summon is exempt.",
        jp: "バハムート・オメガ・Destroyer・Celestial武器は各1本、終末の神器とドラゴニックウェポンは合わせて1本まで。同じキャラの別バージョンや制限のある召喚石の重複も解除します。サポート召喚石は対象外です。"
    };
    document.body.append(popup);
    let tooltip;
    if (typeof tippy === "function") {
        tooltip = tippy(helpButton, { theme: "grid", maxWidth: 260 });
    }
    const updateHelp = () => {
        const text = helpText[jp ? "jp" : "en"];
        helpButton.setAttribute("aria-label", jp ? "編成制限について" : "About Enforce Possible Grid");
        if (tooltip) tooltip.setContent(text);
        else helpButton.title = text;
    };
    updateHelp();
    helpButton.onkeydown = (e) => {
        if (e.key === "Escape" && tooltip) tooltip.hide();
    };
    popup.querySelector("#lang-select").onchange = (e) => {
        toggleLang(e.target.value);
        updateHelp();
    }
    popup.querySelector("#right-side-select").onchange = (e) => {
        setRightSideContent(e.target.value);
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
        if (tooltip) tooltip.destroy();
        popup.remove();
    }
}

///
/// Input Handling
///

function gridInputClick(event, sort = true, button = null) {
    if (!button) button = event.target;
    event.preventDefault();
    event.stopPropagation();
    let cat = button.dataset.options;
    if (!cat) cat = button.parentElement.dataset.options;
    let options = optionSets[cat].filter(option => {
        switch (cat) {
            case 'weapons':
                return filters.weapons.includes(weapons[option.metatags[0]].rarity.toLowerCase())
                    && filters.weapons.includes(weapons[option.metatags[0]].element.toLowerCase());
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
    if (dropdown.style.display === 'flex' && (activeButton === button || (button.nodeName != "button" && activeButton === button.parentElement))) {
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
        button.querySelector("img").src = "./assets/empty-skill.png";
        button.querySelector("span").textContent = "";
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
        const otherButton = Array(...document.querySelectorAll("#s-main")).find(e => e !== button);
        if (otherButton) {
            otherButton.style.backgroundImage = null;
            otherButton.querySelector(".uncap")?.remove();
            removeQuickSummonButton(otherButton);
            otherButton.dataset.itemId = "";
        }
    }
    else if (button.classList.contains("weapon-skill")) {
        button.style.backgroundImage = `url(https://gbf.wiki/thumb.php?f=ws_skill_blank.png&w=33`;
        button._tippy?.destroy();
        button.title = "";
        delete button.dataset.skillEnlabel;
        delete button.dataset.skillJplabel;
    }

    button.querySelector(".uncap")?.remove();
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
    if (button.dataset.options === "characters") delete calcData.chars[button.id.replace("char", "")];
    if (button.dataset.options === "summons") calcData.sSkills = calcData.sSkills.filter(s => s.addedBy != button.id);
    delete teamData[button.id];
    delete teamData[button.id + "Uncap"];
    delete teamData[button.id + "Trans"];
    delete teamData[button.id + "Awk"];
    delete teamData[button.id + "BF"];

    if (button.dataset.itemId) button.dataset.itemId = "";
    if (!keepDropdown) hideDropdown();
    scheduleGridStatsUpdate();
}

function removeQuickSummonButton(button) {
    const quickSummon = button.querySelector(".quick-summon-toggle");
    if (!quickSummon) return;
    if (quickSummon.dataset.toggled == "true") delete teamData.quickSummon;
    quickSummon.remove();
}

function removeBulletDiv() {
    if (bulletDiv = document.querySelector("#bullets")) {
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

function removeExistingGridConflicts() {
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
    Object.keys(teamData)?.filter(key => key === button.id || key.match(new RegExp(`${button.id}[^\\d]`))).forEach(key => delete teamData[key]);
    calcData.wSkills = calcData.wSkills.filter(s => s.addedBy !== button.id && s.addedBy !== `${button.id}Awk`);

    let itemName = selectedOption.label;
    if (id == button.dataset.itemId && !button.id == "s-main") {
        setButtonBackground(button, selectedOption, optionSet, uncap, id);
        return;
    }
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
            let char = characters[selectedOption.metatags[0]];
            calcData.chars[button.id.replace("char", "")] = {
                tags: [`element:${char.element}`, ...char.weapon.map(w => `weapon:${w}`), ...char.race.map(r => `race:${r}`)].map(e => e.toLowerCase())
            }

            if (button.querySelector(".c-awakening")) {
                delete teamData[button.querySelector(".c-awakening").id];
                button.querySelector(".c-awakening").remove();
            }
            addAwakeningButton(button, id, options.awk);
            break;
        case 'weapons':
            uncap = addUncapButton(button, optionSet, selectedOption, uncap, id, options.trans);
            if (parseInt(button.id.replace("wp", "")) >= 11) {
                if (getSetLocalStorage("extra-collapsed")) {
                    document.querySelector("#collapse-extra-grid-button").click();
                }
            }
            if (button.querySelector(".w-awakening")) {
                delete teamData[button.querySelector(".w-awakening").id];
                button.querySelector(".w-awakening").remove();
            }
            if (weapons[id].awakening) addAwakeningButton(button, id, options.awk);
            if (button.querySelector(".w-bf")) {
                delete teamData[button.querySelector(".w-bf").id];
                button.querySelector(".w-bf").remove();
            }
            if (weapons[id].series == "odious") addBFButton(button, id, options.bf);
            addWeaponSkills(button, id, uncap);
            if (button.id == "mh") {
                if (weapons[id].type == "gun" && teamData.mc == "Soldier") addBulletButtons(id);
                else removeBulletDiv();
            }
            break;
        case 'summons':
            if (button.parentElement.classList.contains("team-summon")) {
                uncap = addUncapButton(button, optionSet, selectedOption, uncap, id, options.trans);
            }
            else {
                uncap = addSummonUncapButtons(button, id, uncap, options.trans);
                addQuickSummonButton(button);
            }
            addSummonAuraCalc(button.id, id, uncap);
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
    setButtonBackground(button, selectedOption, optionSet, optionSet == "weapons" ? teamData[button.id + "Trans"] ?? uncap : uncap, id);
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
    scheduleGridStatsUpdate();
}

function setButtonBackground(button, selectedOption, optionSet, uncap, id) {
    let backgroundUrl = '';
    switch (optionSet) {
        case 'skills':
            backgroundUrl = `https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/abilities/${id}.webp`;
            button.querySelector("img").src = backgroundUrl;
            button.querySelector("span").textContent = jp ? selectedOption.jplabel : selectedOption.label;
            teamData[button.id] = selectedOption.label;
            return;
        case 'classes':
            let mc = djeeta ? "1" : "0";
            backgroundUrl = `url('https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/classes/tall/${id}_${mc}.webp')`;
            break;
        case 'characters':
            art = id.slice(-1) != 0 ? 1 : uncap == 5 ? 3 : uncap == 6 || uncap.toString().includes("t") ? 4 : 1;
            type = unlimited && parseInt(button.id.replace("char", "")) >= 4 ? "square" : "tall";
            backgroundUrl = `url('https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/characters/${type}/${id}_0${art}.webp')`;
            break;
        case 'weapons':
            art = "";
            if (weapons[id].series == "dark opus") {
                art = uncap == 6 || uncap == "t5" ? "_03" : uncap.toString().includes("t") ? "_02" : "";
            }
            type = button.parentElement.classList[0].includes("main") ? "mainhand" : "icon";
            backgroundUrl = `url('https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/weapons/${type}/${id}${art}.webp')`;
            break;
        case 'summons':
            art = uncap == 6 || uncap == "t5" ? "_04" : uncap.toString().includes("t") ? "_03" : uncap == 5 && !summons[id].pageName.includes("SSR") && !beastSummons.includes(parseInt(id)) || (uncap == 4 && id == 2040430000) ? "_02" : "";
            if (button.parentElement.classList[0].includes("team") || button.parentElement.classList[0] == "sub-summons") type = "icon";
            else if (button.id == "s-main") type = "party_main";
            else type = "party_sub";
            backgroundUrl = `url('https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/summons/${type}/${id}${art}.webp')`;
            break;
        case 'mino':
            backgroundUrl = `url(https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/gear/minos/${id}.webp)`
            break;
        case 'shield':
            backgroundUrl = `url(https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/gear/shields/${id}.webp)`
            break;
        case 'bullet':
            backgroundUrl = `url(https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/gear/bullets/${id}.webp)`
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
        let otherButton = Array(...document.querySelectorAll("#s-main")).filter(e => e !== button)[0];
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
    let weapon = weapons[weaponID];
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
    weapon = {
        ...weapon,
        skill1: resolveSkillAtLevel(weapon.skill1, level) ?? {},
        skill2: resolveSkillAtLevel(weapon.skill2, level) ?? {},
        skill3: resolveSkillAtLevel(weapon.skill3, level) ?? {},
        skill4: resolveSkillAtLevel(weapon.skill4, level) ?? {},
    };
    if (weapon.skill1.name) {
        let skill;
        if (weapon.series === "ultima") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "ultimaSkill1");
            skill.dataset.weaponType = weapon.type;
        }
        else {
            skill = document.createElement("img");
            skill.alt = weapon.skill1.name;
            setWeaponSkillTooltip(skill, weapon.skill1.name);
            skill.src = `https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/weapons/skills/${weapon.skill1.icon}.webp`;
        }
        skills.appendChild(skill);
        if (weapon.series !== "ultima") addWeaponSkillCalcData(weapon.skill1, button.id);
    }
    if (weapon.skill2.name) {
        let skill;
        if (weapon.series === "dark opus") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "opusSkill2");
        }
        else if (weapon.series === "draconic" || weapon.series === "draconicprovenance") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "draconicSkill2");
            skill.dataset.element = weapon.element;
        }
        else if (weapon.series === "ultima") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "ultimaSkill2");
        }
        else if (weapon.series === "ccw" && weapon.skill2.icon.includes("blank")) {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "ccwSkill2");
        }
        else {
            skill = document.createElement("img");
            skill.alt = weapon.skill2.name;
            setWeaponSkillTooltip(skill, weapon.skill2.name);
            skill.src = `https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/weapons/skills/${weapon.skill2.icon}.webp`;
        }
        skills.appendChild(skill);
        if (!["ultima", "draconic", "draconicprovenance"].includes(weapon.series)) addWeaponSkillCalcData(weapon.skill2, button.id);
    }
    if (weapon.skill3.name) {
        let skill;
        if (weapon.series === "dark opus") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "opusSkill3");
            skill.dataset.element = weapon.element;
        }
        else if (weapon.series === "draconic" || weapon.series === "draconicprovenance") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "draconicSkill3");
            skill.dataset.element = weapon.element;
        }
        else if (weapon.series === "ultima") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "ultimaSkill3");
        }
        else if (weapon.series === "destroyer") {
            skill = document.createElement("button");
            skill = addSelectableWeaponSkill(skill, "destroyerSkill3");
        }
        else {
            skill = document.createElement("img");
            skill.alt = weapon.skill3.name;
            setWeaponSkillTooltip(skill, weapon.skill3.name);
            skill.src = `https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/weapons/skills/${weapon.skill3.icon}.webp`;
        }
        skills.appendChild(skill);
        if (!["ultima", "draconic", "draconicprovenance"].includes(weapon.series)) addWeaponSkillCalcData(weapon.skill3, button.id);
    }
    if (weapon.skill4.name) {
        let skill = document.createElement("img");
        skill.alt = weapon.skill4.name;
        setWeaponSkillTooltip(skill, weapon.skill4.name);
        skill.src = `https://raw.githubusercontent.com/cajunwildcat/The-GrandCypher/main/assets/weapons/skills/${weapon.skill4.icon}.webp`;
        skills.appendChild(skill);
        addWeaponSkillCalcData(weapon.skill4, button.id);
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
    skill.style.backgroundImage = `url(./assets/Ws_skill_blank.png`;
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
            if (button.id == "s-main") Array(...document.querySelectorAll("#s-main")).filter(e => e !== button)[0].querySelector(".uncap").dataset.toggled = uncapButton.dataset.toggled;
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
                ["t5", "Icon_Transcend_Star_5.png"], ["t4", "Icon_Transcend_Star_4.png"],
                ["t3", "Icon_Transcend_Star_3.png"], ["t2", "Icon_Transcend_Star_2.png"],
                ["t1", "Icon_Transcend_Star_1.png"], ["5", "Icon_Blue_Star_Full.png"],
                ["4", optionSet == "weapons" ? "Icon_Blue_Star_Half.png" : "Icon_Blue_Star.png"]
            ];
            if (optionSet == "weapons") {
                choices.push(["3", "Icon_Yellow_Star_Full.png"], ["0", "Icon_Yellow_Star.png"]);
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
                    if (button.id == "s-main") addSummonUncapButtons(Array(...document.querySelectorAll("#s-main")).filter(e => e !== button)[0], id, newUncap, newTrans);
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

function addSummonUncapButtons(button, id, uncap, trans) {
    if (oldDiv = button.querySelector(".uncap-multi-button")) {
        oldDiv.remove();
    }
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
            if (tr = uncapDiv.querySelector(".trans-star")) tr.dataset.trans = "";
        }
        if (button.id == "s-main") addUncapButton(Array(...document.querySelectorAll("#s-main")).filter(e => e !== button)[0], "summons", null, Math.min(5, u), id, teamData[button.id + "Trans"]);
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
                <li data-trans="t5" style="background-image: url('./assets/Icon_Transcend_Star_5.png');"></li>
                <li data-trans="t4" style="background-image: url('./assets/Icon_Transcend_Star_4.png');"></li>
                <li data-trans="t3" style="background-image: url('./assets/Icon_Transcend_Star_3.png');"></li>
                <li data-trans="t2" style="background-image: url('./assets/Icon_Transcend_Star_2.png');"></li>
                <li data-trans="t1" style="background-image: url('./assets/Icon_Transcend_Star_1.png');"></li>
                <li data-trans="t0" style="background-image: url('./assets/Icon_Transcend_Star_0.png');"></li>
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

function addAwakeningButton(button, id, iAwk) {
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
                awkButton.style.backgroundImage = `url(assets/Awakening_${awkType}.png)`;
            }
            else {
                delete teamData[button.id + "Awk"];
                awkButton.style.backgroundImage = `url(assets/Awakening_Empty.png)`;
            }
            scheduleGridStatsUpdate();
        }
        awkButton.click();
        button.appendChild(awkButton);
        return;
    }
    let awks = ["empty"];
    let awkType;
    if (button.id.includes("char")) {
        awks = ["balanced", "attack", "defense", "multiattack"];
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
            `<li data-awk="${awk}" style="background-image: url('./assets/Awakening_${awk}.png');"></li>`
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
        awkButton.style.backgroundImage = `url('./assets/Awakening_${iAwk}.png')`;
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
    bfButton.style.backgroundImage = "url('./assets/bf_atk.png')";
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
            `<li data-bf="${bf}" style="background-image: url('./assets/bf_${bf.replace(" ", "_")}.png');"></li>`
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
        bfButton.style.backgroundImage = `url('./assets/bf_${iBF}.png')`;
        teamData[button.id + "BF"] = iBF;
        bfButton.dataset.bf = iBF;
        //addBFStats(button, weapons[id], iBF);
    }
    button.appendChild(bfButton);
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
|wp12=${getWeaponInfo("wp12")}` : ""}${getOpusSkillInfo()
        }${getUltimaSkillInfo()
        }${getDraconicSkillInfo()
        }${getDestroyerSkillInfo()
        }${getCCWSkillInfo()}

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
        let equippedBullets = [];
        for (let i = 1; i < 7; i++) {
            if (teamData[`bullet${i}`]) equippedBullets.push(aliases[teamData[`bullet${i}`]][0]);
        }
        return `|bullets=${equippedBullets.join(",")}`;
    }

    function getOpusSkillInfo() {
        let skills = [];
        for (let i = 2; i <= 3; i++) {
            let skill = teamData[`opusSkill${i}`];
            if (skill) {
                skills.push(skill);
            }
        }
        if (skills.length > 0)
            return `
|opus=` + skills.join(',');
        return "";
    }

    function getUltimaSkillInfo() {
        let skills = [];
        for (let i = 1; i <= 3; i++) {
            let skill = teamData[`ultimaSkill${i}`];
            if (skill) {
                skills.push(skill);
            }
        }
        if (skills.length > 0)
            return `
|ultima=` + skills.join(',');
        return "";
    }

    function getDraconicSkillInfo() {
        let skills = [];
        for (let i = 1; i <= 3; i++) {
            let skill = teamData[`draconicSkill${i}`];
            if (skill) {
                skills.push(skill);
            }
        }
        if (skills.length > 0)
            return `
|draconic=` + skills.join(',');
        return "";
    }

    function getDestroyerSkillInfo() {
        if (teamData.destroyerSkill3) {
            return `
|destroyer=${teamData.destroyerSkill3}`;
        }
        else return "";
    }


    function getCCWSkillInfo() {
        if (teamData.ccwSkill2) {
            return `
|ccw=${teamData.ccwSkill2}`;
        }
        else return "";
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
        if (index != "mh" && !(index == "1" && teamData.mc && auxClasses.includes(teamData.mc)) && ["ultima", "ccw"].includes(weaponData.series)) weapon = weapon.split("(")[0].trim();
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
        let awk = teamData[characterSlot + "Awk"];
        let slot = characterSlot.replace("char", "");
        return `${character}${uncap > 4 || trans ? `|uchar${slot}=${trans ? trans : uncap}` : ""}${awk != "balanced" ? `|awkchar${slot}=${awk}` : ""}`;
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
    //clear existing data
    document.querySelectorAll(".grid-input").forEach(button => {
        gridInputContextMenu(null, button);
    });
    teamData = {};
    //strip input data into param
    let data = {};
    let temp = inputData.replace("{{TeamSpread", "").replace("}}", "").replaceAll("\n", "").replace("}}", "").split("|").filter(r => r != "");
    for (let i = 0; i < temp.length; i++) {
        let [key, value] = temp[i].split("=");
        data[key] = value;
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
    if (data.mh) setGridData("mh", data.mh, { uncap: data.umh, awk: data.awkmh, trans: data.umh, wikiWeapon: true });
    for (let i = 1; i <= 12; i++) {
        let key = `wp${i}`;
        if (!data[key]) continue;
        let value = data[key];
        setGridData(key, value, { uncap: data[`u${i}`], awk: data[`awk${i}`], trans: data[`u${i}`], bf: data[`bf${i}`], wikiWeapon: true });
    }
    //selectable weapon skills
    if (data.opus) setImportedWeaponSkill("opusSkill2", data.opus.split(",")[0]);
    if (data.opus) setImportedWeaponSkill("opusSkill3", data.opus.split(",")[1]);
    if (data.ultima) setImportedWeaponSkill("ultimaSkill1", data.ultima.split(",")[0]);
    if (data.ultima) setImportedWeaponSkill("ultimaSkill2", data.ultima.split(",")[1]);
    if (data.ultima) setImportedWeaponSkill("ultimaSkill3", data.ultima.split(",")[2]);
    if (data.draconic) setImportedWeaponSkill("draconicSkill2", data.draconic.split(",")[0]);
    if (data.draconic) setImportedWeaponSkill("draconicSkill3", data.draconic.split(",")[1]);
    if (data.destroyer) setImportedWeaponSkill("destroyerSkill3", data.destroyer);
    if (data.ccw) setImportedWeaponSkill("ccwSkill2", data.ccw);
    if (data.class == "Soldier" && data.bullets) {
        bullets = data.bullets.split(",");
        for (let i = 0; i < bullets.length; i++) {
            if (bullets[i] == "") continue;
            setGridData(`bullet${i + 1}`, bullets[i]);
        }
    }
    //summons
    if (data.main) setGridData("s-main", data.main, { uncap: summons[`umain`] });
    if (data.support) setGridData("s-support", data.support, { uncap: summons[`usupport`] });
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
        const uncap = options.wikiWeapon ? wikiWeaponUncap(selectedOption, options.uncap) : options.uncap ?? null;
        setButtonToItem(button, optionSet, selectedOption, uncap, options);
    } catch (e) {
        console.log(e);
    }
}

function exportURL() {
    let char = [], weap = [], summ = [], mc = [], wskill = [];
    //characters
    for (let i = 1; i <= 8; i++) {
        key = `char${i}`;
        if (teamData[key]) {
            let id = characterIDs[teamData[key]], style = id.toString().slice(-1);
            if (style > 1) {
                id -= style;
            }
            id = (id - 3000000000) / 1000;
            char.push(decimalToBase62(id));
            if (teamData[`${key}Trans`]) char.push(`.${teamData[`${key}Trans`]}`);
            else if (teamData[`${key}Uncap`] > 4) char.push(`.${teamData[`${key}Uncap`]}`);
            if (teamData[`${key}Awk`]) {
                let awk = teamData[`${key}Awk`];
                switch (awk) {
                    case "balanced": awk = 0; break;
                    case "attack": awk = 1; break;
                    case "defense": awk = 2; break;
                    case "multiattack": awk = 3; break;
                }
                if (awk > 0) char.push(`$${awk}`);
            }
            if (style != 0) char.push(`%${style}`);
        }
        if (i < 8) char.push(",")
    }
    while (char.length && char.at(-1) === ",") char.pop();
    //weapons
    for (let i = 0; i <= 12; i++) {
        let key = i == 0 ? `mh` : `wp${i}`;
        if (teamData[key]) {
            let id = (weaponIDs[teamData[key]].replace("_note", "") - 1000000000) / 100;
            weap.push(decimalToBase62(id));
            if (teamData[`${key}Trans`] && teamData[`${key}Trans`] != "t5") weap.push(`.${teamData[`${key}Trans`]}`);
            else if (teamData[`${key}Uncap`] !== weapons[weaponIDs[teamData[key]]].maxUncap) weap.push(`.${teamData[`${key}Uncap`]}`);
            if (teamData[`${key}Awk`]) {
                let awk = teamData[`${key}Awk`];
                switch (awk) {
                    case "attack": awk = 1; break;
                    case "defense": awk = 2; break;
                    case "special": awk = 3; break;
                    case "ca": awk = 4; break;
                    case "skill": awk = 5; break;
                    case "healing": awk = 6; break;
                    case "multiattack": awk = 7; break;
                }
                if (awk) weap.push(`$${awk}`);
            }
            if (teamData[`${key}BF`]) {
                let bf = teamData[`${key}BF`];
                switch (bf) {
                    case "atk": bf = "73"; break;
                    case "skill": bf = "74"; break;
                    case "ca": bf = "75"; break;
                    case "ma": bf = "77"; break;
                    case "dsr": bf = "78"; break;
                    case "hp": bf = "79"; break;
                    case "def": bf = "80"; break;
                    case "dot": bf = "81"; break;
                }
                if (bf) weap.push(`£${bf}`);
            }
        }
        if (i < 12) weap.push(",")
    }
    while (weap.length && weap.at(-1) === ",") weap.pop();
    //summons
    for (let i = 0; i <= 7; i++) {
        let key;
        if (i == 0) key = `s-main`;
        else if (i < 5) key = `s${i}`;
        else if (i < 7) key = `s-sub${i - 4}`;
        else if (i == 7) key = `s-support`;
        if (teamData[key]) {
            let id = (summonIDs[teamData[key]] - 2000000000) / 1000;
            summ.push(decimalToBase62(id));
            if (teamData[`${key}Trans`] && teamData[`${key}Trans`] != "t5") summ.push(`.${teamData[`${key}Trans`]}`);
            else if (!teamData[`${key}Trans`] && teamData[`${key}Uncap`] !== summons[summonIDs[teamData[key]]].maxUncap) summ.push(`.${teamData[`${key}Uncap`]}`);
        }
        if (i < 7) summ.push(",");
    }
    while (summ.length && summ.at(-1) === ",") summ.pop();
    //mc info
    if (teamData.mc) mc.push(decimalToBase62(Object.keys(classes).find(c => classes[c].name == teamData.mc || classes[c].jpname == teamData.mc)));
    for (let i = 1; i <= 3; i++) {
        let key = `skill${i}`;
        if (!teamData[key]) continue;
        mc.push(",");
        let id = Object.keys(abilities).find(k => abilities[k].name == teamData[key] || abilities[k].jpname == teamData[key]).split("_");
        id[0] = decimalToBase62(id[0]);
        mc.push(id.join("_"));
    }
    if (teamData.shield) {
        mc.push(`&shield=${Object.values(shieldOptions).find(v => v.metatags.includes(teamData.shield) || teamData.shield == v.label).metatags[0]}`);
    }
    if (teamData.mino) {
        mc.push(`&mino=${Object.values(minoOptions).find(v => v.metatags.includes(teamData.mino) || teamData.mino == v.label).metatags[0]}`);
    }
    //selectable weapon skills
    if (teamData.ccwSkill2) {
        wskill.push(`&ccw=${teamData.ccwSkill2}`);
    }
    if (teamData.opusSkill2 || teamData.opusSkill3) {
        wskill.push(`&opus=${teamData.opusSkill2 || ""},${teamData.opusSkill3 || ""}`);
    }
    if (teamData.ultimaSkill1 || teamData.ultimaSkill2 || teamData.ultimaSkill3) {
        wskill.push(`&ulti=${teamData.ultimaSkill1 || ""},${teamData.ultimaSkill2 || ""},${teamData.ultimaSkill3 || ""}`);
    }
    if (teamData.draconicSkill2 || teamData.draconicSkill3) {
        wskill.push(`&drac=${teamData.draconicSkill2 || ""},${teamData.draconicSkill3 || ""}`);
    }
    if (teamData.destroyerSkill3) {
        wskill.push(`&dest=${teamData.destroyerSkill3}`);
    }
    if (Object.keys(teamData).some(k => k.includes("bullet"))) {
        let equippedBullets = [];
        for (let i = 1; i < 7; i++) {
            if (teamData[`bullet${i}`]) equippedBullets.push(Object.keys(bullets).find(k => bullets[k].name == teamData[`bullet${i}`]));
            else equippedBullets.push("");
        }
        while (equippedBullets.length && equippedBullets.at(-1) === "") equippedBullets.pop();
        if (equippedBullets.length > 0) wskill.push(`&bullet=${equippedBullets.join(",")}`)
    }

    return window.location.origin + window.location.pathname + `?c=${char.join("")}&w=${weap.join("")}&s=${summ.join("")}&mc=${mc.join("")}${teamData.quickSummon ? `&qs=${teamData.quickSummon}` : ""}${wskill.join("")}`;
}

function importURL(params) {
    if (params.size == 0) return;

    //clear existing data
    document.querySelectorAll(".grid-input").forEach(button => {
        gridInputContextMenu(null, button);
    });
    teamData = {};

    const charData = params.get("c").split(",");
    if (charData != "") {
        for (let i = 0; i < charData.length; i++) {
            if (charData[i] == "") continue;
            let id = charData[i].match("\\w[^\\W]+")[0];
            let uncap = charData[i].match("\\.t?\\d");
            if (uncap) uncap = uncap[0].slice(1);
            let awk = charData[i].match("\\$\\d");
            if (awk) awk = awk[0][1];
            let style = charData[i].match("\\%\\d");
            id = base62ToDecimal(id) * 1000 + 3000000000;
            if (style) id = id.toString().slice(0, -1) + style[0][1];
            switch (awk) {
                case "1": awk = "attack"; break;
                case "2": awk = "defense"; break;
                case "3": awk = "multiattack"; break;
            }
            setGridData(`char${i + 1}`, characters[id].pageName, { uncap: uncap, awk: awk, trans: uncap });
        }
    }

    const weapData = params.get("w").split(",");
    if (weapData != "") {
        for (let i = 0; i < weapData.length; i++) {
            let weap, awk, id, uncap, bf;
            if (weapData[i] == "") continue;
            [weap, bf] = weapData[i].split("£");
            [weap, awk] = weap.split("$");
            [id, uncap] = weap.split(".");
            id = base62ToDecimal(id) * 100 + 1000000000;
            switch (awk) {
                case "1": awk = "attack"; break;
                case "2": awk = "defense"; break;
                case "3": awk = "special"; break;
                case "4": awk = "ca"; break;
                case "5": awk = "skill"; break;
                case "6": awk = "healing"; break;
                case "7": awk = "multiattack"; break;
            }
            switch (bf) {
                case "73": bf = "atk"; break;
                case "74": bf = "skill"; break;
                case "75": bf = "ca"; break;
                case "77": bf = "ma"; break;
                case "78": bf = "dsr"; break;
                case "79": bf = "hp"; break;
                case "80": bf = "def"; break;
                case "81": bf = "dot"; break;
            }
            setGridData(i == 0 ? `mh` : `wp${i}`, weapons[id].pageName, { uncap: uncap, awk: awk, trans: uncap, bf: bf });
        }
    }

    const summData = params.get("s").split(",");
    if (summData.length > 0) {
        const summonSlots = ["s-main", "s1", "s2", "s3", "s4", "s-sub1", "s-sub2", "s-support"];
        for (let i = 0; i < summData.length && i < summonSlots.length; i++) {
            if (summData[i] == "") continue;
            let [id, uncap] = summData[i].split(".");
            id = base62ToDecimal(id) * 1000 + 2000000000;

            setGridData(summonSlots[i], summons[id].pageName, { uncap: uncap, trans: uncap });
        }
    }

    let mcData = params.get("mc");
    if (mcData) {
        mcData = mcData.split(",");
        let clID = base62ToDecimal(mcData[0]);
        setGridData("mc", clID.toString());
        for (let i = 1; i < mcData.length; i++) {
            let skill = mcData[i].split("_");
            skill[0] = base62ToDecimal(skill[0]);

            setGridData(`skill${i}`, skill.join("_"));
        }
    }
    const shield = params.get("shield");
    if (shield) setGridData("shield", shield);
    const mino = params.get("mino");
    if (mino) setGridData("mino", mino);

    // Selectable weapon skills
    const ccw = params.get("ccw");
    if (ccw) setImportedWeaponSkill("ccwSkill2", ccw);

    const opus = params.get("opus");
    if (opus) {
        const opusSkills = opus.split(",");
        if (opusSkills[0]) setImportedWeaponSkill("opusSkill2", opusSkills[0]);
        if (opusSkills[1]) setImportedWeaponSkill("opusSkill3", opusSkills[1]);
    }

    const ulti = params.get("ulti");
    if (ulti) {
        const ultimaSkills = ulti.split(",");
        if (ultimaSkills[0]) setImportedWeaponSkill("ultimaSkill1", ultimaSkills[0]);
        if (ultimaSkills[1]) setImportedWeaponSkill("ultimaSkill2", ultimaSkills[1]);
        if (ultimaSkills[2]) setImportedWeaponSkill("ultimaSkill3", ultimaSkills[2]);
    }

    const draconic = params.get("drac");
    if (draconic) {
        const draconicSkills = draconic.split(",");
        if (draconicSkills[0]) setImportedWeaponSkill("draconicSkill2", draconicSkills[0]);
        if (draconicSkills[1]) setImportedWeaponSkill("draconicSkill3", draconicSkills[1]);
    }

    const dest = params.get("dest");
    if (dest) setImportedWeaponSkill("destroyerSkill3", dest);

    let bullets = params.get("bullet");
    if (bullets) {
        bullets = bullets.split(",");
        for (let i = 0; i < bullets.length; i++) {
            if (bullets[i] == "") continue;
            setGridData(`bullet${i + 1}`, bullets[i]);
        }
    }

    const quick = params.get("qs");
    if (quick) setImportedQuickSummon(quick);

    const lang = params.get("lang");
    if (lang == "jp" && !jp) toggleLang("jp");

    const image = params.get("image");
    if (image) document.querySelector("#copy-image-button").click();
}

async function waitForGridImages(root) {
    const backgrounds = new Map();
    const loadedImages = new WeakMap();
    const listeners = new Set();
    let timer;
    const timeout = new Promise(resolve => {
        timer = setTimeout(() => resolve(false), 20000);
    });

    function waitForImage(img) {
        return new Promise((resolve, reject) => {
            const cleanup = () => {
                img.removeEventListener("load", finish);
                img.removeEventListener("error", finish);
                listeners.delete(cleanup);
            };
            const finish = () => {
                cleanup();
                if (img.complete && img.naturalWidth > 0) resolve();
                else reject(new Error(`Failed to load image: ${img.currentSrc || img.src}`));
            };
            listeners.add(cleanup);
            img.addEventListener("load", finish);
            img.addEventListener("error", finish);
            if (img.complete) finish();
        });
    }

    function collectImages() {
        const images = [];
        const urls = new Map();
        function visit(element) {
            const style = getComputedStyle(element);
            if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return;
            if (element instanceof HTMLImageElement && (element.currentSrc || element.src)) images.push(element);
            for (const match of style.backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g)) {
                if (!urls.has(match[1])) urls.set(match[1], []);
                urls.get(match[1]).push(element);
            }
            for (const child of element.children) visit(child);
        }
        visit(root);
        return { images, urls };
    }

    try {
        while (true) {
            const { images, urls } = collectImages();
            const pending = [];
            for (const img of images) {
                const src = img.currentSrc || img.src;
                if (loadedImages.get(img) !== src) {
                    pending.push(waitForImage(img).then(() => loadedImages.set(img, src)));
                }
            }
            for (const url of urls.keys()) {
                if (!backgrounds.has(url)) {
                    const img = new Image();
                    img.src = url;
                    const background = { loaded: false, image: img };
                    background.promise = waitForImage(img).then(() => { background.loaded = true; });
                    backgrounds.set(url, background);
                    pending.push(background.promise);
                }
            }
            const timedOut = pending.length > 0 && !await Promise.race([Promise.all(pending).then(() => true), timeout]);
            if (pending.length === 0 || timedOut) {
                const current = collectImages();
                const embeddedBackgrounds = new Map();
                for (const [url, elements] of current.urls) {
                    const background = backgrounds.get(url);
                    if (background?.loaded && new URL(url, document.baseURI).origin === location.origin) {
                        const canvas = document.createElement("canvas");
                        canvas.width = background.image.naturalWidth;
                        canvas.height = background.image.naturalHeight;
                        canvas.getContext("2d").drawImage(background.image, 0, 0);
                        embeddedBackgrounds.set(url, { elements, data: canvas.toDataURL() });
                    }
                }
                return {
                    timedOut,
                    images: new Set(current.images.filter(img => loadedImages.get(img) !== (img.currentSrc || img.src))),
                    backgrounds: new Map([...current.urls].filter(([url]) => !backgrounds.get(url)?.loaded)),
                    embeddedBackgrounds
                };
            }
        }
    } finally {
        clearTimeout(timer);
        for (const cleanup of listeners) cleanup();
    }
}

async function captureGrid(root, imageState) {
    const changedBackgrounds = new Map();
    if (imageState) {
        // Avoid SnapDOM re-fetching local or timed-out backgrounds during capture.
        const replacements = [
            ...[...imageState.backgrounds].map(([url, elements]) => ({ url, elements, replacement: "none" })),
            ...[...imageState.embeddedBackgrounds].map(([url, { elements, data }]) => ({ url, elements, replacement: `url("${data}")` }))
        ];
        for (const { url, elements, replacement } of replacements) {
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
    }
    try {
        return await snapdom(root, { filter: element => !imageState.images.has(element) });
    } finally {
        for (const [element, saved] of changedBackgrounds) {
            if (element.style.getPropertyValue("background-image") === saved.applied) {
                if (saved.value) element.style.setProperty("background-image", saved.value, saved.priority);
                else element.style.removeProperty("background-image");
            }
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
        .w-awakening[data-awk="empty"],
        .uncap-toggle[data-toggled="true"],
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
        document.querySelector("#collapse-extra-grid-button").click();
    }
    extraGrid.getBoundingClientRect();
    transitions.forEach(({ element, value, priority }) => {
        if (value) element.style.setProperty("transition", value, priority);
        else element.style.removeProperty("transition");
    });

    let result, png, imageState;
    try {
        const grid = document.querySelector("#team-spread");
        imageState = await waitForGridImages(grid);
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
    if (imageState.timedOut) {
        const warning = document.createElement("div");
        warning.style.color = "white";
        warning.textContent = jp ? "画像の読み込みがタイムアウトしたため、一部が表示されていない可能性があります。" : "Some images may be missing because loading timed out.";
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