# Repository guidance

- Follow the design and branch conventions in README.md.
- Start project work on the `beta` branch; do not make direct commits to `main`.
- Run `node --test` from the repository root when changing application behavior.
- Keep the tests directory out of the gh-pages deployment.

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