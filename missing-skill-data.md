# Missing Skill Data Index

This file is not deployed to gh-pages. It has three parts:

1. **Weapon skills the calculator cannot resolve**, built from `Export.json`,
   `skillData.js`, and the weapon data used by the application.
2. **Standard Weapon Skills from the wiki that our skill data does not cover**,
   built by comparing the Standard Weapon Skills section of the wiki's Weapon
   Skills page with `skillData.js`.
3. **Skills whose bonuses are outside grid stats**, kept separately as
   potential future additions.

## Unresolved weapon skills

This list covers unique skill names on elemental weapons that use the modifier
prefixes recognized by the project (`omegaMods`, `optimusMods`, `odiousMods`,
and `unboostedMods`, including "True" before an `unboostedMods` prefix) and that
`addWeaponSkillCalcData` cannot resolve from `weaponSkillData`. Names are
grouped by the family the calculator looks up; trailing Roman-numeral tiers are
normalized.

Each name is checked at every uncap its weapons can reach (minimum uncap through
maximum uncap, including transcendence stages) for as long as that skill
version is active. The **Missing SL** column lists the skill levels at which
the lookup fails. A family with only some levels listed has partial data, for
example a table that stops at SL15 while a 5★ weapon reaches SL20.

The export contains 1,843 skill records. Of the 731 exported names in scope,
this list covers 61 unique names across 29 families that still need data.
Families remain listed when the wiki documents an effect but the calculator
cannot represent its trigger or required input, or when tier values are
unpublished. Thunder's Roar is omitted as requested.

The inventory includes base skills and upgrades from the weapon dataset. It
excludes elementless weapons, IDs containing `_note` (wiki placeholders rather
than actual weapons), and skill slots chosen from an option set (Dark Opus,
Draconic, Ultima, Destroyer, and CCW selectable skills).

| Skill family | Exported skill names | Missing SL |
| --- | --- | --- |
| advent | Golden Advent; Golden Advent II | 10, 15, 20 |
| aegis | Fire's Aegis; Inferno's Aegis; Lifetree's Aegis; Taboo Netherfell's Aegis; Terra's Aegis | 10, 15, 20 |
| betrayal | Stormwyrm's Betrayal | 10, 15 |
| clarity | Fire's Clarity; Hoarfrost's Clarity; Ironflame's Clarity III; Water's Clarity; Wind's Clarity | 10, 15, 20 |
| claws | Dreadflame's Claws | 15, 20 |
| craft | Amber Craft; Cobalt Craft; Golden Craft; Graphite Craft; Jade Craft; Scarlet Craft | 10, 15 |
| doctrine | Adjudicator's Doctrine | 15, 20 |
| dual-edge | Water's Dual-Edge | 20 |
| first dash | Ventosus's First Dash | 10, 15 |
| flight | Glacial Flight | 15, 20 |
| fourth pursuit | Hoarfrost's Fourth Pursuit | 10, 15 |
| frailty | Golden Frailty | 15, 20 |
| frostcage | Glacial Frostcage | 15, 20 |
| gauntlet | Ironflame's Gauntlet III | 10, 15 |
| heed | Hoarfrost's Heed; Inferno's Heed; Oblivion's Heed; Terra's Heed; Ventosus's Heed; Zion's Heed | 20 |
| hunt | Amber Hunt; Cobalt Hunt; Golden Hunt; Graphite Hunt; Jade Hunt; Scarlet Hunt | 10, 20 |
| impulse | Graphite Impulse | 15 |
| night fever | Golden Night Fever | 15 |
| pearl blow | Radiant Pearl Blow | 10, 15, 20 |
| progression | Earth's Progression; Water's Progression | 15 |
| revelation | Adjudicator's Revelation | 15, 20 |
| second insignia | Inferno's Second Insignia | 10, 15 |
| spirit | Golden Spirit | 10, 15 |
| third spur | Terra's Third Spur | 10, 15 |
| trituration | Knightcode's Trituration; Mistfall's Trituration | 10 |
| truce | Lifetree's Truce | 15 |
| tyranny | Hoarfrost's Tyranny; Inferno's Tyranny; Oblivion's Tyranny; Terra's Tyranny; Ventosus's Tyranny; Zion's Tyranny | 20 |
| valuables | Jade Valuables | 10, 15 |
| vitality | Cobalt Vitality; Golden Vitality | 10, 15 |

## Wiki Standard Weapon Skills without data

### Skills with no data

These skills appear in the wiki's Standard Weapon Skills section but have no
entry in `weaponSkillData`. Craft, Frailty, Hunt, Impulse, Trituration,
Valuables, and Vitality are also in the table above.

| Skill | Effect on the wiki | Why it has no data |
| --- | --- | --- |
| Beast Essence | 10% DMG cap at SL20 (max 20% with other weapon skills) | Not added |
| Blow | Bonus elemental DMG on the third hit of triple attacks | Amount varies by source |
| Charge | C.A. DMG, C.A. DMG cap, and special C.A. cap per weapon of a weapon group (up to 5) | Needs weapon group counts |
| Craft | Critical-hit supplemental DMG (cap 20,000) | Supplemental DMG on critical hits only |
| Execration | 3% C.A. DMG amp and 1.5% special C.A. cap per Taboo weapon (max 30%) | Not added |
| Fortified | 4% DEF per weapon of a weapon group (max 20% per copy), all allies | Needs weapon group counts |
| Frailty | Supplemental DMG against foes with 5 or more debuffs | Depends on foe debuffs |
| Grand Epic | 4% EX ATK per Epic weapon (max 80%, shared with Voltage and Wrath) | Needs Epic weapon counts |
| Guile | 3% skill DMG amp per Taboo weapon (max 30%) | Not added |
| Hunt | 10% bonus elemental DMG against foes with Bounty | Depends on foe status |
| Impulse | 50,000 supplemental DMG and 10% special DMG cap on critical hits | Critical hits only |
| Preemptive Barrier | Shield at the start of battle | Not a grid stat |
| Preemptive Blade | ATK up for the first 8 turns | Not added |
| Preemptive Wall | DEF up for the first 8 turns | Not added |
| Trituration | 23% Omega ATK per Militis weapon (max 46% per copy) when main or auxiliary weapon | Needs Militis counts and slot handling |
| Valuables | 40% EX ATK, 25% DEF, 7% special DMG cap with 15 or more active skill types | Needs skill type counts |
| Vitality | EX ATK, DEF, and special DMG cap from each ally's max HP | Needs character max HP |
| Vitiation | 4% EX ATK and 2% special DMG cap per Taboo weapon (max 20%) | Not added |

### Skills with partial data

| Skill | Missing data | Reason |
| --- | --- | --- |
| Aegis | SL20 for Normal tiers and Omega Small; EX tiers; Yggdrasil Dewbranch Omega Small | Normal and Omega Small SL20 are unpublished; EX and Dewbranch tiers not added |
| Clarity | Small SL10; Big at every level | Wiki values are unknown |
| Heed | SL20 | The saved wiki page's Heed tab is empty |
| Might | EX tiers; Ancestral | Not added |
| Progression | Small | Wiki values are unknown |
| Stamina | Ancestral | Not added |
| Truce | Omega Small | Its counter DMG value is unknown |
| Tyranny | Big SL20 | Unpublished |

The wiki lists the Big Odious Stamina coefficient as 53.0, and `skillData.js`
uses it. The wiki's SL15 HP table matches 53.5 instead.

## Skills with bonuses outside grid stats

These skills grant bonuses that grid stats do not show, so they are not
needed for now. They may be added if the calculator tracks those bonuses.

| Skill | Source | Notes |
| --- | --- | --- |
| Sephira Legio (Ignis, Aquae, Ventus, Tenebris) | Militis weapons | Bonus outside grid stats |
| Sephira Telum (Ignis, Lux) | Militis weapons | Bonus outside grid stats |
| Cunning Temptation | Dark Opus third skill (Tempation key) | Not calculated; shows the missing-data warning |
