# Repository guidance

- Follow the design and branch conventions in README.md.
- Start project work on the `beta` branch; do not make direct commits to `main`.
- Run `node --test` from the repository root when changing application behavior.
- Keep the tests directory and `missing-skill-data.md` out of the gh-pages deployment.
- Do not change the URL or wiki text encodings in incompatible ways: users share grids through existing links and wiki pages. Old wiki text still loads through `v1imports.js`.

## Architecture

- The app has no build step or modules. `index.html` loads plain scripts that share globals, in this order: `skillData.js`, `calcData.js`, `aliases.js`, `weights.js`, `searchOptions.js`, `main.js`, `v1imports.js`, `util.js`, `sortable.js`. Top-level `const`/`let`/`function` names must be unique across files.
- Item data (characters, weapons, summons, classes, abilities, gear) is not in this repo. `window.onload` fetches it from `grid-maker-mins.json` in the cajunwildcat/The-GrandCypher repo, and images are loaded from that repo's `assets/`. The-GrandCypher may be checked out next to this repo.
- `teamData` holds the grid state, keyed by slot ID (`mc`, `char1`–`char8`, `skill1`–`skill3`, `mh`, `wp1`–`wp12`, `s-main`, `s-support`, `s1`–`s4`, `s-sub1`, `s-sub2`) plus suffixes `Uncap`, `Trans`, `Awk` and `BF`. It stores English item names, not IDs, except selectable weapon skills, which use their option set name (e.g. `opusSkill3`) as the key.
- The main summon has two buttons with the ID `s-main` (party and summon grid). Use `otherMainSummon(button)` to reach the mirror.
- Selectable weapon skills are defined in three places: their options in `searchOptions.js` (plus an `optionSets` entry), `selectableWeaponSkills` in `main.js` (which series and skill number), and `selectableSkillGroups` in `main.js` (wiki and URL parameters). Ultima and Draconic selections are calculated; list a series in `calculatedSelectableSeries` only once `addWeaponSkillCalcData` handles its selections.
- `renderGridStats` rebuilds `calcData` (chars, weapons, weapon and summon skills) from the grid each time. `calcData.chars` is keyed by slot ID (`mc`, `char1`, …). The incremental `calcData` updates in `main.js` and `sortable.js` mostly keep the missing-skill warnings current while the stats panel is hidden.

## Weapon skill data

- `addWeaponSkillCalcData` (`calcData.js`) parses a skill name into its aura prefix (`omegaMods`, `optimusMods`, `odiousMods`, `unboostedMods`), family and tier. It then looks up `weaponSkillData[family][size]`, where size is `small`/`medium`/`big`/`big ii`, optionally followed by ` omega` or ` odious`, or is `unboosted` or `elementSuffix`. Exact skill names that are keys of `weaponSkillData` take precedence.
- Tables are keyed by skill level (10/15/20/25) or are a flat list of stats for every level. Skill level comes from uncap: 0–3★ → SL10, 4★ → SL15, 5★ and t1–t4 → SL20, t5 → SL25.
- A stat `value` may be a function of `{ hp, turn, arcarum, weapons, auraBoosts, element, weaponSlot, omegaPrefix }`. `affects` is `"all"`, a tag such as `element:fire`, `weapon:sabre` or `race:human`, a list of tags (any one matches), or the placeholder `"<element>"` / `"<weapon type>"`, which is resolved from the source weapon.
- Every `statName` needs an entry in `gridSkillCaps` (`skillData.js`), which sets its cap and display order.
- `missing-skill-data.md` lists skills that still lack data. Update it when you add skill data.

## Tests

Tests load the scripts into `node:vm` contexts with small DOM stubs (`createGrid`/`createCalculator` helpers in each test file); they never use a real browser. Global functions can be reassigned inside a context to stub them. Give the context any extra browser globals a test needs, such as `URLSearchParams`.

## Supported skill behavior

Grid stats support the unboosted elemental Arts, Crux, Maneuver, Spectacle, Pact, and Ascendancy weapon skills.
Grid stats also support Clarity, Convergence, Heed, Reticle, Rigor, and weapon-type Wrath skills. Sweep applies only to matching-element allies with staff proficiency.
Selected Ultima skills (all three slots) are unboostable; first skills apply only to allies sharing the Ultima weapon's type.
Weapon-type Celestial skills (e.g. Heaven-Eye's Light) have a " II" upgrade with the same stats plus 10 ele atk for the matching weapon type.
Element-suffixed Strike, Striking Art, Zenith Art, and Zenith Strike skills apply to the element named by the skill.
The first skills of Draconic and Draconic Provenance weapons grant 2% EX Might per turn to matching allies, up to 25% per weapon.
Draconic Endurance Teluma grants 10/15/20 DEF at SL10/15/20; Salvation grants 10,000 flat HP and Oblivion grants 10 null amp to matching-element allies. Elemental Telumas grant 30 matching-element damage reduction. Draconic skill 3 options grant big Majesty boosted by the matching Optimus or Omega aura.
Progression weapon skills cap individually at 10% (medium) or 15% (big) before aura boosts; their combined elemental ATK remains subject to the grid cap.
Voltage counts equipped weapons of the source weapon's type, Resonator activates when any three equipped weapons share an ID, and Vivification counts weapons with an unlocked matching Omega skill once each. These counts include the extra weapon slots shown by the grid.
Weapon skill stats may use `requiresWeaponSlot` to restrict the source weapon slot and `affectsSlot` to target a 1-based party slot (MC is 1, char1 is 2, etc.). Awakening stats retain their source slot for the same restrictions.
Hraesvelgr's Mikill Las upgrades retain 100,000 supplemental damage and 10 damage cap while reducing their DA/TA penalty from -100% to -50% to 0%.
Supremacy, True Supremacy, and Supremacy: Decimation (Xeno and Exo) and Sovereign (Astral) are unboosted EX skills; their element prefixes are in `unboostedMods`, and a leading "True" looks up the `true supremacy` family.
Abandon grows DA and TA each turn and stops growing after 10 turns. Chain Force boosts chain burst DMG and its cap for every ally.
