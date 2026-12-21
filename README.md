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

Grid stats show supported weapon modifiers present for the main party, rounded to two decimal places for display. The turn input defaults to 1; scroll over it to adjust by 1, or hold Shift to adjust by 10. Each main-party slot has an HP percentage input (0–100, default 100); scroll over it to adjust by 1, hold Shift to adjust by 10, or hold Ctrl to move to the next 25% boundary in the scroll direction. Invalid inputs are outlined and do not update calculations. Values at their cap are highlighted in orange. Calculations are incomplete: some selectable skills, flat awakening HP/ATK, weapon-specific Exo attack bonuses and MC race restrictions are not yet supported. MC element is taken from the mainhand, and weapon-type restrictions require class proficiency data. Empty party slots have blank values.

The grid stats panel's **Verifier** button opens the skill cap verifier in a popup window. Pick the active character (MC or a main ally) at its top: the grid maker's calculated stats fill the mod table's Grid column, and the character's element, class, awakening and Base ATK are set from the grid. Base ATK is the character's ATK plus the equipped weapons and summons (except the support summon); weapons of the character's specialties give 20% more ATK, and for the MC also 20% more HP. Use **Extra ATK** for bonuses the grid maker doesn't know, such as EMPs and awakenings. HP and turn changes in the popup update the grid stats. The mod table starts with only the grid's stats; add other mods with "Add a mod". Grid rows can't be removed or edited; the Passive and Buff columns, statuses and the other verifier inputs work as in the standalone verifier. The MC's player rank ATK and HP are not added yet.

**Saved teams** under Copy URL save the current team's share URL under a name in the browser. **Save Team** overwrites the team last saved or loaded (or asks for a name), **Save Team As** saves under a new name, and **Load Team** lists saved teams to load or delete. Hovering over a team shows a preview built from the hosted images its slots showed when saved; no images are stored.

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
