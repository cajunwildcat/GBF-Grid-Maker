# Feature Requests & Bug Reports
You can either submit a feature request/bug report on [github](https://github.com/cajunwildcat/GBF-Grid-Maker/issues/new) or [tweet @ me](https://x.com/enshroudedfish). While feature requests are more than welcome, please understand that I'm under no obligation to implement them. In particular there are few design requirements the site is beholden to:
 1. All UI/visual features should fit in a 1340 x 925 space (or be minimally used popups/drawers). This is the width my browser window takes up when GBF is on the side of my monitor; nothing should require scrolling to access.
 2. Information displayed should be language agnostic when viewed from the result of "Generate Image". Whether you personally use English or Japanese, anyone should be able to understand every part of the information given regardless if they use the same language. MC skill names that share icons are largely distinguishable by "I", "II", "III" or MC class.
 3. The design should reflect in-game design or otherwise mirror it in a reasonable way.

There is also support for custom search input for any of the input fields ("rat" will search "Vikala"), requests to add new "aliases" will be accomodated as long as they are reasonable and do not conflict with existing official names. Aliases should also not be an existing part of the target name, e.g. "Colo" is not acceptable for "Colossus".

Search also matches the first letters of words in English or Japanese names: for example, `ppp` finds "Partly Powerful Popgun", and `pp` finds it as you type. Initials matching starts at two letters and ignores parenthesized element qualifiers. Results prioritize exact names, then initials matches, followed by configured weights. With an empty search, options use their default order instead.

Weapon names with accented Latin letters can also be searched without accents, such as `Claiomh Solais` for "Claíomh Solais".

Hover over weapon skill icons to see their names or selected modifiers.

Click a weapon's uncap star to cycle through its available uncaps; transcendable weapons use a selection menu.
In wiki text, transcendable weapons default to uncap 5 unless a transcendence level is specified.

Middle-click a selected class, character, weapon, or summon to open its wiki page.

The optional **Enforce Possible Grid** setting removes conflicting restricted weapons, character versions, and summons when enabled or when adding items. Its settings help icon summarizes the restrictions. It limits each New World Foundation weapon to one copy and each cipher beast weapon family (a base weapon such as Baihu Claw and its Regus, Pontus, and Malus versions) to one weapon, and once an MC class is selected it only offers and keeps mainhand weapons of the class's weapon types. It keeps compatible selectable weapon skills when replacing a weapon, and does not restrict the support summon. The setting is saved in the browser and is disabled by default. Weapon searches always hide the non-elemental base versions of element-changeable weapons, except Ultima weapons; existing links and wiki text that use them still load. Imported Ultima weapons show their element only as the mainhand or an auxiliary class's first weapon, where it sets the MC's element; elsewhere they load in their element-less version. CCW and Superlative weapons always keep their element.

The MC setting switches class art between Djeeta (default) and Gran. The choice is saved in the browser.

The **Right Side Content** setting selects no panel (default), wiki import/export, or grid stats (beta site only), and is saved in the browser. Existing wiki visibility preferences are retained.

**Grid stats and the skill cap verifier are under development** and are only available on the [beta version of the site](https://cajunwildcat.github.io/GBF-Grid-Maker/beta/).

Grid stats show supported weapon modifiers present for the main party, rounded to two decimal places for display. The turn input defaults to 1; scroll over it to adjust by 1, or hold Shift to adjust by 10. Under the character squares, each main ally has a Bonus HP input (flat HP the grid maker doesn't calculate), their base HP (before multiplicative modifiers from the grid, summons, etc.), a current HP input over their max HP, and an HP percentage input (0–100, default 100; current HP and HP % update each other); scroll over HP % to adjust by 1, hold Shift to adjust by 10, or hold Ctrl to remove or add a quarter of max HP (rounded down, as in game) from the current HP. Below those are a Bonus ATK input and their base ATK. Characters are counted with a max level awakening (its flat ATK and HP and its other stats) unless their awakening is set to none. Perpetuity and HP ring wonders are set in the verifier's settings. Invalid inputs are outlined and do not update calculations. Values at their cap are highlighted in orange. While grid stats are shown, characters, weapons and summons (not the MC, the support summon or the sub summons) have a yellow plus mark input in their bottom-left corner: weapons and summons take up to +99 (5 ATK and 1 HP each) and characters up to +300 (3 ATK and 1 HP each). Right-click a plus mark to clear it to 0. The **Max +** button above the table sets every plus mark to its maximum. **Max Gear +** does the same for weapons and summons only, leaving characters as they are. Calculations are incomplete: some selectable skills, weapon-specific Exo attack bonuses and MC race restrictions are not yet supported. MC element is taken from the mainhand, and weapon-type restrictions require class proficiency data. Empty party slots have blank values.

The grid stats panel's **Verifier** button opens the skill cap verifier in a popup window. Pick the active character (MC or a main ally) at its top: the grid maker's calculated stats fill the mod table's Grid column, and the character's element, class, awakening and Base ATK are set from the grid. Base ATK is the character's ATK plus the equipped weapons and summons (except the support and sub summons), including plus marks and the flat ATK and HP of weapon awakenings (Ennead, Proven, Revans and Mk II); weapons of the character's specialties give 20% more ATK, and for the MC also 20% more HP. Base ATK also includes the character's Bonus ATK from the grid stats table. The popup shows the character's current HP, max HP and HP %; HP %, turn and bonus ATK are set in the grid stats table. **Settings** holds the wonder and crew inputs (including the Eternal, Zodiac and Letters Perpetuity wonders, 10% HP and 10 Perpetuity for the Eternals, the Zodiacs and Lyria and the original crew, and the HP rings, which give the HP of their element's HP Arcarum summon at max uncap; a ring replaces that summon's HP and stacks with other HP summons, such as Red Hare), the player rank (which adds ATK and HP to the MC), the **MC EMP** tab and the **Class mastery** tab. MC EMP holds presets of EMP levels, each applied to the classes you check (a class uses at most one; click a row's name to toggle the whole row, and classes without a preset have no EMPs). Elemental ATK EMPs apply to damage of their element; Critical Hit, Overdrive Curbed, Dodge Rate, EXP and RP, Debuff Success and Heal EMPs aren't calculated, and EMP ATK and HP shouldn't also be entered as Bonus ATK and HP. Class mastery is a list: every checked (max level) class gives the MC its mastery bonus whatever their current class. Mastery ATK, HP and mainhand ATK modify the MC's base ATK and HP; bonuses with a matching grid stat (DA, TA, DEF, DMG cap, …) are added to the MC's grid stats. The mod table starts with only the grid's stats; add other mods with "Add a mod". Grid rows can't be removed or edited; the Passive and Buff columns, statuses and the other verifier inputs work as in the standalone verifier.

**Saved teams** under Copy URL save the current team's share URL under a name in the browser, along with its plus marks (which share URLs leave out). **Save Team** overwrites the team last saved or loaded (or asks for a name), **Save Team As** saves under a new name, and **Load Team** lists saved teams to load or delete. Hovering over a team shows a preview built from the hosted images its slots showed when saved; no images are stored.

# Repo Structure
## main branch
the latest stable build of the app. no manual pushes of anything other the README should be made to this branch as of 07-05-2025. All changes to this branch should come from merges of other branches, predominantly `beta`

## beta branch
the predominant test build branch. all manual pushes should be made to this branch or another working branch before being pushed to main.

## gh-pages
the branch that hosts the github pages directory format for the app. no manual pushes should be made to this branch; all changes to the branch are done via a github action. the github action works as thus:
 1. fetches the content of every branch of the repo
 2. the contents of the main branch are stored at the root level and any other branch (except `gh-pages`) is stored in a sub-directory named the same as the branch. The `tests` and `.vscode` folders and `AGENTS.md` and `README.md` files are excluded from each deployed branch.

once the action is done it updates the branch after which the automatic github action for building and deploying the pages run. after which, the main branch can be used at https://cajunwildcat.github.io/GBF-Grid-Maker/ while any other branch's current version can be used by appending the branch name to the URL (eg. https://cajunwildcat.github.io/GBF-Grid-Maker/beta will be the current version of the beta branch)

## Tests
Run the tests from the repository root with Node.js:

```sh
node --test
```

The browser tests drive the app in headless Chrome or Edge, and the UI tests also in Firefox (set `CHROME_PATH` or `FIREFOX_PATH` if a browser is not found; its tests are skipped without it). They read item data and images from a The-GrandCypher checkout next to this repository, or from `GRANDCYPHER_DIR`, and fall back to GitHub Pages. Known import/export gaps they find are reported as `todo` tests.

### UI tests
`node --test` also leaves out the slower UI tests, which drive the app with mouse and keyboard input in both browsers. Run them now and then, and after changing search, slot controls, drag and drop, settings, Copy URL or Generate Image:

```sh
node --test tests/browser-ui.slow.js
```

### Performance
`node --test` leaves out the performance test. Run it now and then, on an otherwise idle machine, to check that loading, editing and generating images of teams haven't slowed down (a few minutes):

```sh
node tests/perf/load-times.js
```

It loads an empty page, a full grid and an `image=1` link in headless Chrome or Edge and Firefox, as a first visit on broadband, a repeat visit, with the cache disabled and on a throttled connection, and on broadband times searching, choosing and clearing items and generating the image. Grid stats and the verifier are opt-in, so they are only measured with `--scenario=stats` or `--scenario=verifier`. It exits with an error if a time grew by more than 25% (plus 150 ms), or the number or size of downloaded files by more than 10%, over `tests/perf/baseline.json`. After an intended change, or on another machine, save a new baseline with `--update`. Every run is added to `tests/perf/history.jsonl`. Both files are specific to your machine and ignored by git, so save a baseline with `--update` before comparing. `--runs`, `--browser`, `--profile` and `--scenario` narrow or repeat a run.

# TODO:
- Add more aliases to `aliases.js` and `weights.js`

## Medium Priority
- Grid stat calc
  - Add calc support for selectable weapon skills

## Low Priority
- Refactor to change `teamData` to store item IDs instead of EN names
  - Seemingly not needed? Maybe still a good idea regardless

- Redesign filters
  - Save filter options to local storage
