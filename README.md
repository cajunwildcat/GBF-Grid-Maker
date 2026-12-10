# Feature Requests & Bug Reports
You can either submit a feature request/bug report on [github](https://github.com/cajunwildcat/GBF-Grid-Maker/issues/new) or [tweet @ me](https://x.com/enshroudedfish). While feature requests are more than welcome, please understand that I'm under no obligation to implement them. In particular there are few design requirements the site is beholden to:
 1. All UI/visual features should fit in a 1340 x 925 space (or be minimally used popups/drawers). This is the width my browser window takes up when GBF is on the side of my monitor; nothing should require scrolling to access.
 2. Information displayed should be language agnostic when viewed from the result of "Generate Image". Whether you personally use English or Japanese, anyone should be able to understand every part of the information given regardless if they use the same language. MC skill names that share icons are largely distinguishable by "I", "II", "III" or MC class.
 3. The design should reflect in-game design or otherwise mirror it in a reasonable way.

There is also support for custom search input for any of the input fields ("rat" will search "Vikala"), requests to add new "aliases" will be accomodated as long as they are reasonable and do not conflict with existing official names. Aliases should also not be an existing part of the target name, e.g. "Colo" is not acceptable for "Colossus".

Search also matches the first letters of words in English or Japanese names: for example, `ppp` finds "Partly Powerful Popgun", and `pp` finds it as you type. Initials matching starts at two letters and ignores parenthesized element qualifiers. Results prioritize exact names, then initials matches, followed by configured weights. With an empty search, options use their default order instead.

Weapon names with accented Latin letters can also be searched without accents, such as `Claiomh Solais` for "Claíomh Solais".

Hover over weapon skill icons to see their names or selected modifiers.

Middle-click a selected class, character, weapon, or summon to open its wiki page.

The optional **Enforce Possible Grid** setting removes conflicting restricted weapons, character versions, and summons when enabled or when adding items. Its settings help icon summarizes the restrictions. It keeps compatible selectable weapon skills when replacing a weapon, and does not restrict the support summon. The setting is saved in the browser and is disabled by default.

The MC setting switches class art between Djeeta (default) and Gran. The choice is saved in the browser.

The **Right Side Content** setting selects no panel (default), wiki import/export, or grid stats, and is saved in the browser. Existing wiki visibility preferences are retained. Grid stats show supported weapon modifiers present for the main party, rounded to two decimal places for display. The turn input defaults to 1; scroll over it to adjust by 1, or hold Shift to adjust by 10. Each main-party slot has an HP percentage input (0–100, default 100); scroll over it to adjust by 1, hold Shift to adjust by 10, or hold Ctrl to move to the next 25% boundary in the scroll direction. Invalid inputs are outlined and do not update calculations. Values at their cap are highlighted in orange. Calculations are incomplete: selectable skills, many awakenings and MC weapon/race restrictions are not yet supported; MC element is taken from the mainhand. Empty party slots have blank values.

Grid stats support the unboosted elemental Arts, Crux, Maneuver, Spectacle, Pact, and Ascendancy weapon skills.
Grid stats also support Clarity, Convergence, Heed, Reticle, Rigor, and weapon-type Wrath skills. Sweep applies only to matching-element allies with staff proficiency.
Element-suffixed Strike, Striking Art, Zenith Art, and Zenith Strike skills apply to the element named by the skill.
The first skills of Draconic and Draconic Provenance weapons grant 2% EX Might per turn to matching allies, up to 25% per weapon.
Progression weapon skills cap individually at 10% (medium) or 15% (big) before aura boosts; their combined elemental ATK remains subject to the grid cap.
Voltage counts equipped weapons of the source weapon's type, Resonator activates when any three equipped weapons share an ID, and Vivification counts weapons with an unlocked matching Omega skill once each. These counts include the extra weapon slots shown by the grid.

# Repo Structure
## main branch
the latest stable build of the app. no manual pushes of anything other the README should be made to this branch as of 07-05-2025. All changes to this branch should come from merges of other branches, predominantly `beta`

## beta branch
the predominant test build branch. all manual pushes should be made to this branch or another working branch before being pushed to main.

## gh-pages
the branch that hosts the github pages directory format for the app. no manual pushes should be made to this branch; all changes to the branch are done via a github action. the github action works as thus:
 1. fetches the content of every branch of the repo
 2. the contents of the main branch are stored at the root level and any other branch (except `gh-pages`) is stored in a sub-directory named the same as the branch. The `tests` folder is excluded from each deployed branch.

once the action is done it updates the branch after which the automatic github action for building and deploying the pages run. after which, the main branch can be used at https://cajunwildcat.github.io/GBF-Grid-Maker/ while any other branch's current version can be used by appending the branch name to the URL (eg. https://cajunwildcat.github.io/GBF-Grid-Maker/beta will be the current version of the beta branch)

## Tests
Run the tests from the repository root with Node.js:

```sh
node --test
```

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
