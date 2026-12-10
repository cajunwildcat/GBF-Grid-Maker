# Missing Skill Data Index

This index compares `Export.json` with `skillData.js` and the weapon data used
by the application. It lists unique skill names referenced by elemental weapons
using the modifier prefixes recognized by the project (`omegaMods`, `optimusMods`,
`odiousMods`, and `unboostedMods`) that the calculator cannot resolve from
`weaponSkillData` at the parsed tier. Names are grouped by the family the
calculator looks up; trailing Roman-numeral tiers are normalized.

The export contains 1,843 skill records. This index covers 45 unique exported
names across 24 families that still need data. Families remain listed when the
wiki documents an effect but the calculator cannot represent its trigger or
required input, or when tier values are unpublished. Thunder's Roar is omitted
as requested.

The inventory includes base skills and upgrades from the weapon dataset. It
excludes elementless weapons and IDs containing `_note`; these are wiki
placeholders rather than actual weapons.

| Skill family | Exported skill names |
| --- | --- |
| abandon | Stormwyrm's Abandon |
| advent | Golden Advent; Golden Advent II |
| aegis | Taboo Netherfell's Aegis |
| betrayal | Stormwyrm's Betrayal |
| craft | Amber Craft; Cobalt Craft; Golden Craft; Graphite Craft; Jade Craft; Scarlet Craft |
| first | Ventosus's First Dash |
| fourth | Hoarfrost's Fourth Pursuit |
| frailty | Golden Frailty |
| gauntlet | Ironflame's Gauntlet III |
| hunt | Amber Hunt; Cobalt Hunt; Golden Hunt; Graphite Hunt; Jade Hunt; Scarlet Hunt |
| impulse | Graphite Impulse |
| majesty | Ironflame's Majesty IV; Knightcode's Majesty IV; Lifetree's Majesty IV; Mistfall's Majesty IV; Oceansoul's Majesty IV; Stormwyrm's Majesty IV |
| night fever | Golden Night Fever |
| progression | Earth's Progression; Water's Progression |
| refuge | Light's Refuge; Mountain's Refuge; Wind's Refuge |
| resolve | Knightcode's Resolve II |
| second | Inferno's Second Insignia |
| spearhead | Hatred's Spearhead |
| spirit | Golden Spirit |
| third | Terra's Third Spur |
| trituration | Knightcode's Trituration; Mistfall's Trituration |
| truce | Lifetree's Truce |
| valuables | Jade Valuables |
| vitality | Cobalt Vitality; Golden Vitality |
