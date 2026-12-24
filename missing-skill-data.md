# Missing Skill Data Index

This file is not deployed to gh-pages. It has four parts:

1. **Weapon skills the calculator cannot resolve**, with weapons to test them,
   built by running the weapon data used by the application through
   `addWeaponSkillCalcData`.
2. **Standard Weapon Skills from the wiki that our skill data does not cover**,
   built by comparing the Standard Weapon Skills section of the wiki's Weapon
   Skills page with `skillData.js`.
3. **Skills whose bonuses are outside grid stats**, kept separately as
   potential future additions.
4. **Summon aura effects that are not calculated**, built from the wiki's
   cargo export of SSR summon main and sub auras.

## Unresolved weapon skills

These lists come from running every skill of every weapon in The GrandCypher's
`grid-maker-mins.json` through `addWeaponSkillCalcData` at every uncap the
weapon can reach (minimum through maximum uncap, including transcendence
stages), using the skill version active at that uncap's level. Skill level
comes from uncap: 0–3★ → SL10, 4★ → SL15, 5★ and t1–t4 → SL20, t5 → SL25.

The inventory includes base skills and upgrades. It excludes elementless
weapons, IDs containing `_note` (wiki placeholders rather than actual weapons),
every skill of class champion weapons and their replicas (`ccw` and `replica`
series), and skill slots chosen from an option set (Dark Opus,
Draconic, Ultima and Destroyer). Skills without a recognized modifier prefix
(`omegaMods`, `optimusMods`, `odiousMods`, `unboostedMods`, or "True" before an
`unboostedMods` prefix) are not listed unless they resolve at some levels. The
Xeno and Exo second skills are under "Skills with bonuses outside grid stats".

The **Weapons to test** column gives each weapon's ID and, when it has several
weapons, the skill levels at which each one fails. The **Wiki** column says
whether the saved Weapon Skills page publishes the missing values.

### Skills missing some skill levels

These skills resolve at some skill levels but not at others.

| Skill | Missing SL | Weapons to test | Wiki |
| --- | --- | --- | --- |
| Fire's Aegis | 20 | Ray of Zhuque Regus (1040906500) | No: the Normal table stops at SL15 |
| Terra's Aegis | 20 | Luminiera Bolt Omega (1040500600) | No: Omega Small SL20 is "-" |
| Inferno's Aegis | 20 | Luminiera Harp Omega (1040800000) | No: Omega Small SL20 is "-" |
| Lifetree's Aegis | 20 | Yggdrasil Dewbranch Omega (1040405900) | Yes: it has its own row, 10/12/13% at SL10/15/20, which also differs from Omega Small at SL10 and SL15 |
| Water's Dual-Edge | 20 | Xuanwu Mace Regus (1040306600) | No: Small SL20 is "-" |
| Wind's Clarity | 10 | Light Buckler (1020601500); Eighth Point of the Flock (1040313100) | No: Small SL10 is "?" |
| Terra's Third Spur | 10 | Baihu Fangstaff (1040408600) | Not on the page |
| Hoarfrost's Tyranny | 20 | Freikugel (Water) (1040504600) | No: Big SL20 is "-" |
| Inferno's Tyranny | 20 | Freikugel (Fire) (1040504400) | No: Big SL20 is "-" |
| Oblivion's Tyranny | 20 | Freikugel (Dark) (1040505000) | No: Big SL20 is "-" |
| Terra's Tyranny | 20 | Freikugel (Earth) (1040504700) | No: Big SL20 is "-" |
| Ventosus's Tyranny | 20 | Freikugel (Wind) (1040504800) | No: Big SL20 is "-" |
| Zion's Tyranny | 20 | Freikugel (Light) (1040504900) | No: Big SL20 is "-" |
| Hoarfrost's Heed | 20 | Ullikummi (Water) (1040803900) | No: the Heed section has no table |
| Inferno's Heed | 20 | Ullikummi (Fire) (1040803700) | No: the Heed section has no table |
| Oblivion's Heed | 20 | Ullikummi (Dark) (1040804300) | No: the Heed section has no table |
| Terra's Heed | 20 | Ullikummi (Earth) (1040804000) | No: the Heed section has no table |
| Ventosus's Heed | 20 | Ullikummi (Wind) (1040804100) | No: the Heed section has no table |
| Zion's Heed | 20 | Ullikummi (Light) (1040804200) | No: the Heed section has no table |
| Armed Blaze | 20 | Ushumgal (1040016100); Marquesas (1040617100) | Not on the page (event weapon pages); the `event weapon` Armed table stops at SL15 |
| Armed Flood | 20 | Bident (1040213800); Clarion (1040511200) | Not on the page (event weapon pages) |
| Armed Grounds | 20 | Daggerpeak (1040215000); Dawn Rising (1040416500) | Not on the page (event weapon pages) |
| Armed Gale | 20 | Windhose (1040016500); Daur da Blao (1040813900) | Not on the page (event weapon pages) |
| Armed Shine | 20 | Phantom Fangs (1040614500); Gusisnautar (1040713300) | Not on the page (event weapon pages) |
| Armed Shadow | 20 | Bismarck (1040514500); Zwei Schaedel (1040612200) | Not on the page (event weapon pages) |

### Skills with no data at any level

| Skill | Missing SL | Weapons to test | Wiki |
| --- | --- | --- | --- |
| Fire's Clarity | 10 | Rubia Rod (1020402800); Magma Gauntlet (1040605600) | No: Small SL10 is "?" |
| Water's Clarity | 10 | Phantom Thief Blade (1040108000) | No: Small SL10 is "?" |
| Hoarfrost's Clarity | 10, 15, 20 | Celeste Zaghnal Omega (1040301400) | No: Big is "?" at every level |
| Ironflame's Clarity III | 10, 15, 20 | Colossus Fist Omega (1040600700) | No: Big is "?" at every level |
| Water's Progression | 15 | Crystal Edge (1040116500) | No: the Small row is blank |
| Earth's Progression | 15 | Spy’s Sleeve Dagger (1040122700) | No: the Small row is blank |
| Lifetree's Truce | 15 | Nibelung Klinge (1040908900) | Partly: Omega Small is 14% HP at SL15, with a 3% column |
| Stormwyrm's Betrayal | 10, 15 | Ancient Nalakuvara (1040205200) | Yes: 8%/10% ATK at SL10/15, for the first 8 turns only |
| Taboo Netherfell's Aegis | 10, 15 | Codex of Sanctity Verboten (1040426200) | The Aegis section has a Taboo table |
| Ironflame's Gauntlet III | 10, 15 | Hand of Brahman (1040609800) | Not on the page |
| Golden Advent | 10 | Freikugel (Fire, Water, Earth, Wind, Light, Dark) (1040504400, 1040504600, 1040504700, 1040504800, 1040504900, 1040505000) | Not on the page |
| Golden Advent II | 15, 20 | Freikugel (Fire, Water, Earth, Wind, Light, Dark) (1040504400, 1040504600, 1040504700, 1040504800, 1040504900, 1040505000) | Not on the page |
| Golden Spirit | 10, 15 | Edem (1040217200) | Not on the page |
| Golden Night Fever | 15 | SHRIMP Spreader (1040510500) | Not on the page |
| Radiant Pearl Blow | 10, 15, 20 | Forbidden Sunset (1040426100, SL10); Hope-Filled Knuckles (1040614600, SL15); Sky Piercer (Light) (1040604800, SL20) | No: Blow's amount varies by source |
| Scarlet Hunt | 20 | Damascus Knife (Fire) (1040106600) | Depends on the foe having Bounty |
| Cobalt Hunt | 20 | Damascus Knife (Water) (1040106800) | Depends on the foe having Bounty |
| Amber Hunt | 20 | Damascus Knife (Earth) (1040106900) | Depends on the foe having Bounty |
| Jade Hunt | 10, 20 | Damascus Knife (Wind) (1040107000, SL20); Use a Gold Brick (1040425700, SL10) | Depends on the foe having Bounty |
| Golden Hunt | 20 | Damascus Knife (Light) (1040107100) | Depends on the foe having Bounty |
| Graphite Hunt | 20 | Damascus Knife (Dark) (1040107200) | Depends on the foe having Bounty |
| Golden Frailty | 15, 20 | Gusisnautar (1040713300) | Depends on foe debuffs |
| Jade Valuables | 10, 15 | Claíomh Solais Díon (1040024200) | Needs skill type counts |
| Cobalt Vitality | 10, 15 | Calamitous Aquashade (1040315500) | Needs character max HP |
| Golden Vitality | 10, 15 | Imperious Fury (1040617300) | Needs character max HP |
| True Enchantment | 15 | Illusion Scepter (1040401200) | Not on the page |

## Wiki Standard Weapon Skills without data

### Skills with no data

These skills appear in the wiki's Standard Weapon Skills section but have no
entry in `weaponSkillData`. Frailty, Hunt, Valuables, and Vitality are also
in the tables above.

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
| Dual-Edge | Small SL20 | Unpublished |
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
