# Missing Skill Data Index

This file is not deployed to gh-pages. It has four parts:

1. **Weapon skills the calculator cannot resolve**, built from `Export.json`,
   `skillData.js`, and the weapon data used by the application.
2. **Standard Weapon Skills from the wiki that our skill data does not cover**,
   built by comparing the Standard Weapon Skills section of the wiki's Weapon
   Skills page with `skillData.js`.
3. **Skills whose bonuses are outside grid stats**, kept separately as
   potential future additions.
4. **Summon aura effects that are not calculated**, built from the wiki's
   cargo export of SSR summon main and sub auras.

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
this list covers 44 unique names across 18 families that still need data.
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
| dual-edge | Water's Dual-Edge | 20 |
| frailty | Golden Frailty | 15, 20 |
| gauntlet | Ironflame's Gauntlet III | 10, 15 |
| heed | Hoarfrost's Heed; Inferno's Heed; Oblivion's Heed; Terra's Heed; Ventosus's Heed; Zion's Heed | 20 |
| hunt | Amber Hunt; Cobalt Hunt; Golden Hunt; Graphite Hunt; Jade Hunt; Scarlet Hunt | 10, 20 |
| night fever | Golden Night Fever | 15 |
| pearl blow | Radiant Pearl Blow | 10, 15, 20 |
| progression | Earth's Progression; Water's Progression | 15 |
| spirit | Golden Spirit | 10, 15 |
| third spur | Terra's Third Spur | 10 |
| truce | Lifetree's Truce | 15 |
| tyranny | Hoarfrost's Tyranny; Inferno's Tyranny; Oblivion's Tyranny; Terra's Tyranny; Ventosus's Tyranny; Zion's Tyranny | 20 |
| valuables | Jade Valuables | 10, 15 |
| vitality | Cobalt Vitality; Golden Vitality | 10, 15 |

## Wiki Standard Weapon Skills without data

### Skills with no data

These skills appear in the wiki's Standard Weapon Skills section but have no
entry in `weaponSkillData`. Frailty, Hunt, Valuables, and Vitality are also
in the table above.

| Skill | Effect on the wiki | Why it has no data |
| --- | --- | --- |
| Blow | Bonus elemental DMG on the third hit of triple attacks | Amount varies by source |
| Charge | C.A. DMG, C.A. DMG cap, and special C.A. cap per weapon of a weapon group (up to 5) | Needs weapon group counts |
| Frailty | Supplemental DMG against foes with 5 or more debuffs | Depends on foe debuffs |
| Grand Epic | 4% EX ATK per Epic weapon (max 80%, shared with Voltage and Wrath) | Needs Epic weapon counts |
| Hunt | 10% bonus elemental DMG against foes with Bounty | Depends on foe status |
| Preemptive Barrier | Shield at the start of battle | Not a grid stat |
| Preemptive Blade | ATK up for the first 8 turns | Not added |
| Preemptive Wall | DEF up for the first 8 turns | Not added |
| Valuables | 40% EX ATK, 25% DEF, 7% special DMG cap with 15 or more active skill types | Needs skill type counts |
| Vitality | EX ATK, DEF, and special DMG cap from each ally's max HP | Needs character max HP |

### Skills with partial data

| Skill | Missing data | Reason |
| --- | --- | --- |
| Aegis | SL20 for Normal tiers and Omega Small; EX tiers; Yggdrasil Dewbranch Omega Small | Normal and Omega Small SL20 are unpublished; EX and Dewbranch tiers not added |
| Clarity | Small SL10; Big at every level | Wiki values are unknown |
| Heed | SL20 | The saved wiki page's Heed tab is empty |
| Might | EX tiers | Not added |
| Progression | Small | Wiki values are unknown |
| Truce | Omega Small | Its counter DMG value is unknown |
| Tyranny | Big SL20 | Unpublished |

## Skills with bonuses outside grid stats

These skills grant bonuses that grid stats do not show, so they are not
needed for now. They may be added if the calculator tracks those bonuses.

| Skill | Source | Notes |
| --- | --- | --- |
| Sephira Legio (Ignis, Aquae, Ventus, Tenebris) | Militis weapons | Bonus outside grid stats |
| Sephira Telum (Ignis, Lux) | Militis weapons | Bonus outside grid stats |
| Xeno and Exo second skills (e.g. Adjudicator's Revelation, Dreadflame's Claws, Glacial Flight, Glacial Frostcage, Adjudicator's Doctrine, and the Exo Sanctity and Jurisdiction skills) | Xeno and Exo weapons | Bonus outside grid stats |
| Cunning Temptation | Dark Opus third skill (Tempation key) | Not calculated; shows the missing-data warning |
| White Covenant | Lu Woh's Horn (Ancestral) second skill | Not needed for now |

## Summon auras

`summonAuraData` in `skillData.js` was built from the wiki's cargo export of the
main and sub auras of 321 SSR summons. These rules map the wiki wording to grid
stats:

- "Elemental ATK" and "<element> ATK" are `elem atk`; "Normal ATK" and
  "<element> allies' ATK" are `normal might`.
- "Damage dealt against <element> foes" (Arcarum sub auras) is `elem dmg amp`.
- Supplemental damage based on the foe's max HP is counted at its damage cap
  (`dmg supp`), only for allies at or above the HP the aura requires. Only
  the highest of these (Robur summons and Belial) applies.
- Odious summon main auras (Belmervolk, Macutanmacar, Narophirmidas,
  Nihuyvintae, Papahlukruva, Zamalvoch) assume every equipped Odious weapon of
  their element is at exorcision level 5: each adds 5/10/12.5/15% (0★/3★/4★/5★)
  to the Taboo aura boost, up to a total of 60/120/150/180% including the
  base boost (four weapons reach it).
- Sethlans and The Moon (SSR) rise by their listed rate each turn after the
  first. The wiki does not give The Moon's 5★ rate; 4% (as at 3★ and 4★) is
  assumed.

Effects that do not affect damage are not recorded: elemental damage
reduction, debuff resistance and success rate, immunities, statuses and charge
bar at battle start, refresh and healing, item drop rate, EXP and rupies,
summon call damage and cooldowns, HP and damage-taken caps, statuses gained
during battle (e.g. Versusia's Celestial Dominion, Beelzebub's Trance, Noire's
Maddened Eyes), and Hekate's recurring damage.

### Summons skipped

These summons have no damage-related aura effects: Cait Sith, Pierre, and
Seraphim Cradle.

### Effects not calculated

Summons marked "none" have no calculated aura effects.

| Summon | Effect | Reason |
| --- | --- | --- |
| Adramelech (none), Ankusha (none), Bonito, Demonbream (none), Garula, Shining Hawk (none), Nacht, Narita, Zaoshen | Elemental ATK by number of same-element summons equipped | Amount per summon is not published |
| Xeno Cocytus, Xeno Corow, Xeno Diablo, Xeno Ifrit, Xeno Sagittarius, Xeno Vohu Manah (all none) | Elemental ATK by number of same-element weapons equipped | Amount per weapon is not published |
| Aphrodite, Snow White (none), Tezcatlipoca, Tsukuyomi (Summon) (none) | Elemental ATK by number of races among main allies | Amount per race is not published |
| Setekh | Elemental ATK by number of foes | Needs a foe count |
| Grand Order (none) | Normal ATK and DEF per weapon group among main allies' specialties; sub aura amplifies damage against non-elemental foes | Grouping rules and foe element are not modeled |
| The Eternal Defenders | C.A. DMG by number of weapon types equipped | Amount per type is not published |
| Dogu, Elil, Heimdallr, Nyarlathotep, Princess Long Ji, Surtr | Sub aura Elemental ATK by number of crests | Crest count is not tracked |
| Cat Parade, Electric Eal (none) | Elemental ATK that falls each turn | Rate is not published |
| H.D. Mining Excavator (none), The Tower (SSR), Ultra Robo Grand God Kaiser | Elemental ATK that rises each turn | Rate is not published |
| The Star (SSR), The Sun (SSR) | Multiattack rate that rises each turn | Rate is not published |
| Allosaurus (none) | Enmity for Earth allies | Formula is not published |
| Kaguya (Summon), Demonbream, Cerberus (Summer) | DA or TA rate based on how low HP is | Formula is not published |
| Temperance (SSR) | ATK as total party HP nears 50% | Needs party HP; formula is not published |
| Anubis, Ca Ong, Gilgamesh, Hector, Morrigna (Summon), Prometheus (all none), Brunnhilde (none), Gearcycle, Krelkulkil, Thor | Critical hit rate | Rate is not given |
| Twin Elements | Critical hit rate if main allies include at least 2 elements | Condition is not modeled |
| Grueler, Lonesome Dragoness (Summon), Veselago, Mukku, Magus (Summon) (0★) | DA, multiattack or charge bar gain | Amount is not given |
| Ebisu, King Krustacea, Krelkulkil (0★), Fafnir, Lonesome Dragoness (Summon), Odajumoki Gang | DA or DEF penalty, Hit to DEF | Amount is not given |
| Unrivaled Fighter | Charge bar gain for single attacks | Applies only to single attacks |
| Lich (Summon), Odin | Normal ATK and charge bar gain or DA if both listed elements are in the front line | Condition is not modeled |
| Bahamut Unchained (none), Illuyanka, Queen Bee | ATK and HP during Defense Order; Bahamut Unchained's 20/40% ATK boost | Defense Order only; the ATK boost's modifier type is not given |
| Inchoate World (none) | Elemental ATK, chain burst DMG and crit rate for the day's element | Changes with the day of the week |
| Alphonse Elric, Golden Piña, Lumiel Gourmet, Mukku, Ranko Kanzaki (Summon) | Boosts to specific characters (Edward Elric, Cinderella girls, Lumiel Order, Gachapin, iDOLM@STER characters) | Character-specific |
| Baihu, Qinglong, Stygian Qilin, Virtuous Huanglong, Xuanwu, Zhuque | Sub aura ATK, DEF and damage amplification for their Four Symbols character | Character-specific |
| Triple Zero | Seraphic damage amplification at 12 Wings of Promise | Depends on a status gained in battle |
