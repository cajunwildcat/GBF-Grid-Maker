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
- Selectable weapon skills are defined in three places: their options in `searchOptions.js` (plus an `optionSets` entry), `selectableWeaponSkills` in `main.js` (which series and skill number), and `selectableSkillGroups` in `main.js` (wiki and URL parameters). Ultima, Draconic, Destroyer skill 3 and Dark Opus skill 2 and 3 selections are calculated; list a series' skill number in `calculatedSelectableSkills` only once `addWeaponSkillCalcData` handles its selections.
- Generate Image (`generateImage`) captures `#team-spread` with SnapDOM. SnapDOM fetches each image itself with a fixed 3-second timeout and leaves out any it misses, so `loadGridImages` first loads every visible image and background (20-second limit) and `captureGrid` gives SnapDOM data URLs of the original files. Images that fail or time out are left out, and the popup warns about them. UI that should not appear in the image is hidden through `hideForImage`.
- `renderGridStats` rebuilds `calcData` (chars, weapons, weapon and summon skills) from the grid each time. `calcData.chars` is keyed by slot ID (`mc`, `char1`, …). Grid stat calculations, including the incremental `calcData` updates in `main.js` and `sortable.js` and the missing-skill warnings, run only while the right side shows grid stats (`enableCalcs`, set by `updateGridStatsEnabled`). Switching away clears `calcData` and the warnings. URL imports with `image=1` pause them until the image is generated.

## Weapon skill data

- `addWeaponSkillCalcData` (`calcData.js`) parses a skill name into its aura prefix (`omegaMods`, `optimusMods`, `odiousMods`, `unboostedMods`), family and tier. It then looks up `weaponSkillData[family][size]`, where size is `small`/`medium`/`big`/`big ii`, optionally followed by ` omega` or ` odious`, or is `unboosted` or `elementSuffix`. Exact skill names that are keys of `weaponSkillData` take precedence.
- Tables are keyed by skill level (10/15/20/25) or are a flat list of stats for every level. Skill level comes from uncap: 0–3★ → SL10, 4★ → SL15, 5★ and t1–t4 → SL20, t5 → SL25.
- A stat `value` may be a function of `{ hp, turn, arcarum, weapons, auraBoosts, element, weaponSlot, omegaPrefix }`. `affects` is `"all"`, a tag such as `element:fire`, `weapon:sabre` or `race:human`, a list of tags (any one matches), or the placeholder `"<element>"` / `"<weapon type>"`, which is resolved from the source weapon.
- Stats marked `requiresCrit` (e.g. Craft, Impulse) apply only when the character's other `crit` stats total 100, or separately their `crit (sp)` stats total 100 (the two are not combined), or when the grid stats Buff Crit checkbox is on.
- Every `statName` needs an entry in `gridSkillCaps` (`skillData.js`), which sets its cap and display order.
- Mutually exclusive effects where only the highest applies ("mutual-highest") share a `mutualHighest` category on their stats, e.g. `"elem amp"` or `"ca dmg cap"`. `calcCharStats` keeps only the highest source of each category per character before summing. Stats sharing a `mutualHighestGroup` add together and compete as one source (e.g. in `"passive a echo"`, all Deathstrike copies add together and compete with all Fourth Pursuit copies and with Deceitful Fallacy; see `deathstrikeBonusDmg` and `pursuitBonusDmg`). Tag only the exclusive stat, not the rest of its skill.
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
Skills that count grid weapons use `countWeapons(weapons, predicate)` (`skillData.js`) with predicates such as `hasSkillWithPrefix` and `isWeaponType`. Voltage counts equipped weapons of the source weapon's type, Fortified (Militis) grants 4 DEF to all allies per weapon of the source weapon's type, not the type named by the skill (max 20 per copy), Resonator activates when any three equipped weapons share an ID, and Vivification counts weapons with an unlocked matching Omega skill once each. These counts include the extra weapon slots shown by the grid.
Weapon skill stats may use `requiresWeaponSlot` to restrict the source weapon slot and `affectsSlot` to target a 1-based party slot (MC is 1, char1 is 2, etc.). MC-only stats use `requires: ["mc"]`, not `affectsSlot: 1`: the MC's tags include `mc` wherever they sit in the party. Awakening stats retain their source slot for the same restrictions.
Hraesvelgr's Mikill Las upgrades retain 100,000 supplemental damage and 10 damage cap while reducing their DA/TA penalty from -100% to -50% to 0%.
Supremacy, True Supremacy, and Supremacy: Decimation (Xeno and Exo) and Sovereign (Astral) are unboosted EX skills; their element prefixes are in `unboostedMods`, and a leading "True" looks up the `true supremacy` family.
Seraphic first skills grant 10/20/23 elem amp (SR, SSR, upgraded SSR) to matching-element allies. Elem amp from Seraphic weapons, Ultima's Seraphic key and Destroyer third skills is mutual-highest, as are the damage-type caps from Destroyer third skills, Ultima second skills and Dark Opus Revelations. Revelations upgrade at levels 210 and 240: α adds 2.5/5 DA and TA, γ adds 2.5/5 special C.A. cap and Δ adds 10/20 Fated Chain cap (β's skill hit rate has no grid stat yet).
Boostable Dark Opus third skills resolve to Omega skills on Renunciation weapons and Optimus skills on Repudiation weapons (`opusBoostableSkills`): Stamina, Enmity, Progression and Glory are big; Trium, Celere and Majesty are medium. Unboostable third skills affect all allies; Divine Ruination, Honing and Fathoms need a 280% elemental aura. Cunning Temptation is not calculated yet (listed with other non-grid-stat skills in `missing-skill-data.md`). Insignia and Wicked Conduct add `turn dmg`.
The grid stats Arcarum checkbox sets the `arcarum` value input; while it is on and grid stats are shown, the support summon is hidden (not removed) and its aura is excluded (`supportSummonExcluded`). Sephira Soul (big HP) and Tek (massive crit) apply only in Arcarum; Sephira Maxi grants 20 `dmg cap (arc)` in Arcarum (same-element copies don't stack) and, from SL20, 5 DMG cap everywhere. New World Foundation first skills (e.g. Empress-Justice's Virtue) are massive EX Might (18/23/25.5) for the weapon's element, mainhand-only below SL15; their secondary effects are not added, except the 30 earth reduction of Emperor-Judgement's Awakening.
Militis Sephira Manus grants 6 DA and TA, or 60 in Arcarum; Sephira Salire grants 3 N.A. DMG cap and enmity (coefficient 15), or in Arcarum 10 N.A. DMG cap, enmity (coefficient 40) and 40 HP DMG.
Vitiation, Execration and Guile (e.g. "Doomfire's Vitiation") scale with the equipped weapons that have an active matching Taboo skill; only Guile is boosted, by that Taboo aura.
Standardized event weapons (from Rocket Launcher on) have an EX skill 1 named "<size word> <element word>" (`eventWeaponElements`; Armed/Clawed EX Might, Resilient/Willed EX HP) and an MC-mainhand-only Artistry skill 2 (Synchronized: 20 DA and 10 TA; Technical: 20 skill DMG; Covert: 20 C.A. DMG).
Trituration grants 23 boostable Omega ATK per Militis weapon (max 46 per copy before boosts) as the mainhand, or as wp1 when the MC is an auxiliary class (`calcData.mc`) with the weapon's proficiency and the mainhand shares its element.
Beast Essence (beast weapons' "Essence of the <direction>" and Qilin Bow's Culmination of Nightfall) grants 5.5/7/10 DMG cap at SL10/15/20 to matching-element allies.
Beast weapons' positional first skills (`weaponSkillData.positional`, e.g. Inferno's Second Insignia) are boostable and affect only the matching-element ally in that party position (`affectsSlot`). First Dash's -15% ATK is not a grid stat; Third Spur has no SL10 value.
Abandon grows DA and TA each turn and stops growing after 10 turns. Chain Force boosts chain burst DMG and its cap for every ally.
