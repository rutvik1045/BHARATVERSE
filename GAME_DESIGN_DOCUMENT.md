# PROJECT BHARATVERSE
### Master Game Design Document — Version 2.0 (Expanded & Detailed)

| Field | Value |
|---|---|
| Project | Bharatverse — original Indian-inspired open-world action-adventure |
| Document | Master Game Design Document (GDD) |
| Version | 2.0 — supersedes Version 1.0 |
| Status | Living document — updated at the end of every development phase |
| Date | 13 December 2026 |
| Platforms | PC (Windows first, browser-based build) + Android |
| Camera | Third-person |
| Budget | ₹0 target — free/CC0 assets, free tools, AI-assisted content |
| Approach | Solo developer + AI-assisted, modular milestones |

**Change log**

| Version | Change summary |
|---|---|
| 1.0 | Initial master GDD — concept, scope, systems, 90-day phased plan |
| 2.0 | Added: elevator pitch + anti-pillars; character bible summary; story beat sheet; full combat/stamina/XP numbers; enemy AI state tables; data schemas (save, mission, item, dialogue, settings); UI wireframes + settings defaults; input buffering/deadzone rules; art palette + asset pipeline; audio plan; performance budgets per platform; three fully designed vertical-slice missions; expanded test cases; risk register; scope-control rules; success metrics; glossary and naming conventions |

**How to use this document**
- Every section is numbered. Refer to sections by number in tasks, bug reports and commits (e.g., "fixes CB-04, see §7.3").
- Values marked **(TUNE)** are first-pass tuning numbers that will change during playtesting.
- Values marked **(PLACEHOLDER)** need a final decision before that feature is built.
- If code and this document disagree, this document is the source of truth until a deliberate change is approved through the change-control process (§18).
- Section-by-section work is intentionally split below into the 12 development phases (§17). Do not build a later phase's system early unless it blocks the current phase.

**Assumptions still to confirm (do not guess these — fill them in)**
1. GPU model of the development laptop (needed to set the "PC Low / PC High" split).
2. Android test device model, RAM and chipset (needed for the mobile budget in §15).
3. Whether development is full-time or part-time (the 90-day plan assumes ~6 focused hours/day; if part-time, multiply by roughly 1.8).
4. Final commercial name check for "Bharatverse" (trademark + search) before any public marketing.

---

## 0. QUICK PITCH

**One line:** An open-world action-adventure set in Avaranya, an original Indian-inspired fantasy land, where a young explorer uncovers fragments of a lost energy system called Aether while kingdoms edge toward war.

**30-second pitch:** Avaranya is a land built on the bones of a vanished civilisation. Ancient stonework still hums with Aether, the energy the old world was built on — and almost nobody remembers how it worked. You play Aarav, a young explorer from a small riverside settlement, who finds evidence that someone is quietly collecting Aether fragments for a purpose no one will explain. Explore a believable world of fortified towns, river valleys and forest ruins; talk, trade and fight; follow a mystery that connects forgotten history to present-day politics. Bharatverse is a love letter to the visual richness and storytelling of the Indian subcontinent — expressed entirely through original fictional civilisations, characters and mythic systems.

**It is / it is not**

| Bharatverse IS | Bharatverse IS NOT |
|---|---|
| An original fictional universe inspired by the aesthetic, architectural and narrative traditions of the Indian subcontinent | A recreation of any religion, sacred text, deity, festival ritual or real mythological event |
| A performance-conscious, modular vertical slice built to grow | A promise of a full commercial open world at launch |
| A third-person exploration + melee combat game | A clone of any existing game's world, story or art |
| A one-person, AI-assisted production with honest documentation | A project that ships placeholder buttons or fake progress |

---

## 1. PROJECT OVERVIEW

### 1.1 Game concept

*Project Bharatverse* is an original open-world action-adventure game set in **Avaranya**, a fictional subcontinent-scale land of kingdoms, river civilisations, mountain forts and forgotten ruins. The player explores interconnected regions on foot, meets citizens and schemers, follows missions, discovers the mystery of the vanished old civilisation and its energy system (**Aether**), and grows through combat and exploration.

The first release is a **vertical slice**: one playable character, one town and its surroundings, one weapon system, three missions, full menus, HUD, save/load — built on a modular architecture that later regions can plug into.

### 1.2 Core vision

Build a recognisable **Indian-inspired fantasy universe** — instantly distinctive on screen through architecture, costume, colour, music and tone — that can eventually carry multiple games, expansions and stories. The slice exists to prove the *feel* (movement, combat, exploration, mystery) at small scale before any content is mass-produced.

### 1.3 Design pillars (with how each is enforced)

| # | Pillar | Enforced by |
|---|---|---|
| 1 | Freedom of exploration | No forced fast-travel dependency; discoverable locations grant XP; natural boundaries, not invisible walls (§7.1) |
| 2 | Original Indian-inspired fantasy | World Bible rules + every asset logged with an originality/license entry (§25C) |
| 3 | Believable characters and places | Named NPCs with wants/secrets (§5), modular architecture kit with consistent materials (§10.5) |
| 4 | Meaningful missions | Every mission tied to a character want; structures in §7.7; zero "kill 10 rats" filler in the slice |
| 5 | Responsive third-person combat | Numbers + frame data (§7.3), input buffering (§9.4), hit feedback checklist |
| 6 | Performance-conscious PC + Android | Hard budgets per device class (§15) checked every phase gate |
| 7 | Modular architecture | Data-driven content (§13.8), region-scoped loading (§13.9), no hard-coded mission logic |

### 1.4 Anti-pillars — things we deliberately will NOT do

1. No real deity, sacred figure, scripture or living religious practice as a game character, enemy or mechanic.
2. No copying of map layouts, story beats or art from existing games; "inspired by" means *quality bar and freedom*, never content.
3. No pay-to-win, gacha or energy timers — ever.
4. No fake loading progress, no placeholder buttons, no menu entry that does nothing.
5. No feature marked "done" without passing its Definition of Done (§21).
6. No invented requirements: unknowns stay marked **PLACEHOLDER** until decided, never silently guessed.

### 1.5 Product definition

| Level | What it means |
|---|---|
| **Vertical slice** (this plan, 90 days) | Prologue + part of Chapter 1 in Vayunagar: 3 missions, 1 weapon, 2 enemy types, 6–10 NPCs, full UI shell, save/load, PC build + Android test build if the device permits |
| **Demo (future)** | Slice + polish pass + 1 extra side mission + audio pass; shareable build for feedback |
| **Release 1.0 (future)** | Complete Chapter 1 with expanded Vayunagar region; premium PC; Android after certification of performance |

### 1.6 Constraints and assumptions

| Constraint | Impact | Rule |
|---|---|---|
| ₹0 budget | All software, textures, sounds, fonts must be free (CC0/OFL) or authored | Every asset logged with license (§25C); Blender/GIMP/Krita for authoring |
| Solo developer + AI | Time is the scarcest resource | One-day-sized tasks, strict scope control (§18), cut order ready (§17.5) |
| Unconfirmed GPU | PC budgets are provisional | Profile at every phase gate; adjust quality tiers (§15) |
| Unconfirmed Android device | Mobile budget provisional | Build for mid-range 2021-class device; test early at Phase 6, not Phase 11 |
| Browser-first tech | Web stack on desktop + mobile webview | Keep scene complexity conservative; validate perf before considering native wraps (§13.10) |

---

## 2. TARGET AUDIENCE

### 2.1 Audiences

**Primary — "The Fantasy Wanderer" (16–35).** Plays open-world action-adventures on PC or Android. Motivations: exploration, immersion, combat mastery. Will judge game by its first 10 minutes (§6.3) and by movement feel.
**Secondary — "The Culture Curious".** Drawn to Indian aesthetics and mythic fantasy. Expects respectful, original worldbuilding — not a documentary, not a caricature.
**Secondary — "The Story Follower".** Plays for characters and mystery; tolerates simpler combat if the story grips.

### 2.2 Tone references (quality bar, not content sources)

| Reference | What we borrow conceptually | What we must NOT copy |
|---|---|---|
| Modern open-world adventures (exploration freedom, landmark-driven discovery) | Player agency, curiosity rewards, readable world design | Map layout, quest structure, UI skin |
| Character-action games (readable melee) | Telegraphs, hit feedback, dodge timing feel | Animations, combo choreography, VFX |
| Indian architecture, textiles, cinema framing, nature photography | Colour, silhouette, atmosphere, grandeur | Direct replication of specific religious sites, costumes of living communities, film scenes |

### 2.3 Accessibility commitments (slice scope)

Subtitle size options, UI scale 100–125%, colour-contrast-safe HUD, screen-shake toggle, reduced motion option, independent volume sliders, hold-vs-toggle for sprint and block, minimum 48×48 px touch targets. Full remapping is post-slice.

### 2.4 Localisation plan

- Slice ships **English** text.
- All UI strings and dialogue stored as data keys from day one (§13.8), never hard-coded, so Hindi and Gujarati subtitles can be added later without code changes.
- Fonts bundled must include Devanagari + Gujarati glyph coverage (e.g., OFL families) **before** those languages are attempted.

---

## 3. WORLD BUILDING

### 3.1 Naming and IP notes

"Bharatverse" and "Avaranya" are working names **(PLACEHOLDER — trademark/availability check before public marketing)**. No real kingdom, dynasty, deity, festival ritual or living community is depicted directly. Inspiration is drawn from broad aesthetic traditions (sandstone stepwell architecture, jali screens, textile colour, river-valley town planning), always fictionalised into original cultures.

### 3.2 The world — Avaranya

A fictional land of five countries-in-one: fortified towns on trade rivers, dense forests with hidden shrines, mountain fortresses, a political capital, and deep river valleys. The old civilisation that built the great stonework is gone; its **Aether** technology is half-understood, scavenged, feared and coveted.

```
                         [ AGNIGIRI ]  mountains & old forts (NE)
                               |
[ ARANYAVAN ] ---- [ VAYUNAGAR ] ---- [ SURYAGARH ]
 deep forest (W)     river town (START)   capital (E)
                               |
                         [ NEELVAN ]  river valleys & falls (S)
```

### 3.3 Historical eras (fictional canon)

| Era | Event | What remains in the world | Gameplay use |
|---|---|---|---|
| First — Age of Origins | Earliest civilisations discover Aether | First shrines, stone conduits | Ruins, puzzles (later) |
| Second — Age of Kingdoms | Kingdoms rise; trade routes, giant cities | Fortified towns, trade roads | Towns, markets, main maps |
| Third — Age of Conflict | Rivalries fracture the kingdoms | Battlefields, abandoned forts | Enemy camps, faction stories |
| Fourth — Age of Silence ("The Stillness") | Unexplained catastrophe ends the old world | Half-buried ruins, damaged conduits | The central mystery |
| Current Era | Political instability, rising supernatural activity | A living but nervous world | Player's present day |

### 3.4 Aether — world rules (canon for designers & writers)

1. Aether is a **natural energy** found in crystalline "shards" and inside ancient stonework; it is *not* magic from any real belief system.
2. Aether responds to **intent and contact** — it hums near the living, which is why old ruins react to the player.
3. Aether **degrades** when removed from its conduits: shards have use, but never infinite power.
4. Machines and structures built on Aether are **inert** today — nobody alive understands the full system.
5. Exposure to raw Aether causes **confusion and memory loss** (a narrative device, never a real-world health claim).
6. **Rule of restraint:** Aether is atmosphere and mystery in the slice — one collectible, no player powers yet (§7.10). Powers arrive only after the story earns them.

### 3.5 Factions (prototype-relevant)

| Faction | Public face | True aim | In slice? |
|---|---|---|---|
| **The Ashen Circle** | Ragged pilgrims, harmless collectors | Gather Aether fragments to "quiet the world" — cult central to the mystery | Yes — presence only (marks, one enemy archetype) |
| **Vayunagar Council** | Town government and trade board | Keep the town safe and profitable; tolerate no disturbances | Yes — quest giver side (Captain Viraj) |
| **Merchant Concord** | Inter-town trade guild | Control prices and routes | Mentioned only |
| **Wardens of Suryagarh** | Distant royal army | Control Aether for the capital's benefit | Mentioned only |

### 3.6 World regions

| # | Region | Identity | Gameplay hook | In slice? |
|---|---|---|---|---|
| 1 | **Vayunagar** | Fortified river town: market, residential quarter, small palace, riverfront, farms, nearby forest edge | Social hub + first mystery | **Yes (small version)** |
| 2 | **Aranyavan** | Dense forest, wildlife, hidden settlements, ruins | Exploration challenges | Later |
| 3 | **Agnigiri** | Mountains, hazardous routes, abandoned forts, mining camps | Verticality, danger | Later |
| 4 | **Suryagarh** | Political capital, royal buildings, military | Politics, big missions | Later |
| 5 | **Neelvan** | River valleys, waterfalls, ancient bridges, caves | Traversal variety | Later |

The slice uses **Vayunagar town + its gate approach + the home hamlet Kerasi + a short stretch of the Dhandak forest edge and riverside shrine** (a "splinter" of Regions 1, 2 and 5 combined into one small valley).

### 3.7 Writing & sensitivity rules

1. Invent original names for all kingdoms, factions, characters, and mythic events.
2. Inspiration from architecture, textiles, food, landscape and colour — **not** from prayers, invocations, festivals' ritual content, or scripture narrative.
3. No direct caste, communal or religious conflict analogies; fictional political conflicts concern land, trade, Aether and memory.
4. When in doubt, choose the more distant, more original option — there is no deadline pressure that justifies appropriation.
5. Any external cultural reference used during art/animation work gets a short note in the Asset Register (§25C) citing the reference and the creative transformation applied.

---

## 4. STORY & NARRATIVE

### 4.1 Premise

Aarav, a young traveller from the hamlet **Kerasi** outside Vayunagar, finds a sealed letter among the effects of a missing spice merchant — with an **Ashen Circle** seal and a ciphered line about "the fragment the river took." The Circle is quietly collecting Aether shards across the region. Aarav's search for the merchant's daughter-figure, answers about the letter, and the truth about the Stillness drags them into a conflict between the Vayunagar Council, smugglers and the cult — while the old stonework of Avaranya begins, impossibly, to hum again.

### 4.2 Themes

Memory versus inheritance; community versus power; what is owed to a vanished world; the cost of keeping history quiet.

### 4.3 Chapter plan

| Chapter | Title | One-line | Gameplay focus | In slice |
|---|---|---|---|---|
| Prologue | The Forgotten Settlement | Kerasi's river dawns strange; raiders wearing ash-marks strike | Onboarding, first combat | **Yes (full)** |
| 1 | Arrival in Vayunagar | Deliver the sealed letter; the town gate is a wall of politics | Navigation, dialogue, exploration | **Partial (≈40%)** |
| 2 | Secrets of the Market | A stall stands empty; everyone saw nothing | Investigation, branching dialogue | **Mission 2 teaser included** |
| 3 | The Lost Archive | The Council vault was robbed before anyone noticed | Stealth-lite, chases | No |
| 4 | The Forest Beyond | The river's fragment waits past the shrine | Traversal, enemy camps | Teaser only (M3 is set at the shrine) |
| 5 | The Broken Alliance | Two armies, one lie | Large-scale combat, choice | No |

### 4.4 Prologue beat sheet — "The Forgotten Settlement" (~5–6 min)

| # | Beat | Location | Player action | Purpose |
|---|---|---|---|---|
| 1 | Cold open: slow camera over Kerasi at dawn; the old stone water-channel glows faintly | Kerasi | None (skippable, ≤15 s) | Mood, mystery hook (silent Aether in stone) |
| 2 | Elder Bhuvan wakes Aarav: "Walk with me. The river carried something in." | Hamlet | Taught: move (WASD / joystick) | Movement onboarding |
| 3 | Festival preparations; talk to Naina (healer's apprentice) | Hamlet square | Interact (E) with 1 NPC | Interaction onboarding; Naina introduced |
| 4 | The sky drags grey; the water-channel's glow dies | Hamlet | Short camera pull (reduced-motion safe) | Omen |
| 5 | Ash-marked scavengers attack the storage barn | Hamlet edge | Combat tutorial: light attack, dodge (block hinted) | Core combat verbs |
| 6 | Bhuvan leads escape through the lower path | Hamlet → river path | Follow NPC, jump a small gap | Jump onboarding |
| 7 | On the ridge: a hooded figure (Veiled One) watches the hamlet burn; a shard glints in their hand then goes dark | Ridge | None | Antagonist tease |
| 8 | Bhuvan hands over a sealed letter found in the barn ruin: "Take it to Captain Viraj at Vayunagar. Trust him — and no one else." | Ridge | Dialogue choice (2 lines, no lock-out) | Main quest grant → Chapter 1 |
| 9 | Chapter card: "Chapter 1 — Arrival in Vayunagar" | — | — | Break |

Rules: player **cannot die** in the prologue (health floors at 15 HP, "second wind" once); if the tutorial scavenger is "killed" in >45 s the second attack auto-triggers; all cutscenes skippable; skip state stored so re-loads remember viewed scenes.

### 4.5 Mission 1 narrative flow — "The Sealed Letter"

Talk to Bhuvan at the ridge → travel the Dhandak path (one optional shard) → at the gate, guards deny entry (dialogue) → Captain Viraj intervenes → Viraj reads the letter, visibly disturbed → end with Viraj: "Come to the market square at dusk. Ask for Vasanti's stall. Say nothing else to anyone." → Mission 2 unlock.

### 4.6 Storytelling methods

Cinematics (skippable), drifting in-world dialogue (NPC barks while working), branching dialogue with condition flags, environmental storytelling (ash marks, emptied stalls, glowing conduits), collectible notes (3 in slice), mission text, and optional "Campfire tales" of the old world (post-slice).

### 4.7 Sample dialogue excerpt (tone reference)

> **ELDER BHUVAN:** You are up before the boats. Good. Cold water carries strange things this season.
> **AARAV:** Strange like the fish the river lost?
> **BHUVAN:** *(laughs, then not laughing)* Strange like smoke. Walk with me, boy.
> *(At the barn)*
> **BHUVAN:** Step back. Ash-marked, three of them —
> **AARAV:** Raiders? Here? There's nothing in Kerasi worth —
> **BHUVAN:** They're not taking anything, son. Look. They're *reading* the stones.
> *[Tutorial: Left Mouse — Light attack]*
> *(On the ridge, handing over the letter)*
> **BHUVAN:** Vayunagar. Captain Viraj, at the river gate. Say you come from Bhuvan of Kerasi.
> **AARAV:** And if he asks what the letter says?
> **BHUVAN:** He won't. That's why it's sealed. Go.

Dialogue rules: max 2 sentences per text box; every speaking NPC gets a distinct rhythm (Bhuvan = short declaratives; Viraj = formal, dry; Naina = quick, curious); never place plot-critical information only in an optional branch; every conversation has a visible exit.

---

## 5. CHARACTER BIBLE (summary version)

### 5.1 Player — Aarav (working name, provisional)

| Field | Detail |
|---|---|
| Age / background | 19, raised in Kerasi after their parents left to work the old conduit survey and never returned |
| Want | Find a wider world than the hamlet; understand why the past keeps leaking into the present |
| Flaw | Impulsive trust — believes people before evidence |
| Arc (slice) | Delivery boy → witness → someone who has seen a cult mark and cannot un-know it |
| Combat identity | Light, agile swordfighter; quickest early (3-hit light chain), heaviest later |
| Visual identity | Wrapped travel layers in sand + teal, one long wrap-end that flutters (silhouette readable at distance) |

### 5.2 Principal characters (slice cast)

| ID | Name | Role | Age | Want | Secret | Sample line |
|---|---|---|---|---|---|---|
| NPC_ELDER_BHUVAN | **Elder Bhuvan** | Kerasi elder; quest giver (Prologue) | 68 | Keep the hamlet invisible to big-city politics | Has seen an Ashen Circle mark before — decades ago | "Trust him — and no one else." |
| NPC_NAINA | **Naina** | Healer's apprentice; Aarav's friend | 19 | Learn medicine beyond the hamlet's recipes | Keeping a hidden garden of rare herbs outside the walls | "You've been staring at that channel all morning. It's a hole in the ground, Aarav." |
| NPC_CAPTAIN_VIRAJ | **Captain Viraj** | River-gate captain of Vayunagar; quest giver (M1–M2) | 35 | Order and quiet — at any price | Knows the letter's seal; warns no one yet | "The gate opens for people I vouch for. Today, that's you. Don't make me regret the paperwork." |
| NPC_VASANTI | **Vasanti** | Spice merchant (missing before slice; found in M2) | 34 | Corner the river trade; protect her stall hands | Hid a ledger proving Circle payments | *(found in M2)* "You found me. Good. Now find my ledger before they do." |
| NPC_KETAN | **Ketan** | Riverfront fisherman; giver (M3) | 41 | Retrieve his family's sun-brass charm from the sunken shrine | His boat once carried Circle crates unwittingly | "It's not worth a copper to anyone but my mother. That's exactly why I need it back." |
| NPC_KULDEEP | **Kuldeep** | Blacksmith; shop + flavour NPC | 52 | Sell good steel; gossip selectively | Refuses to forge anything bearing ash-marks — quietly | "Sword's fine. Sword's *fine*. If you hit things with the flat again I'm billing you." |
| NPC_DHANRAJ | **Dhanraj** | Fence and information broker | 48 | Know everything, owe nothing | Runs the stall next to Vasanti's and saw everything | "Seeing costs. Remembering costs more." |
| NPC_VEILED_ONE | **The Veiled One** | Ashen Circle leader (unseen face, voice only) | ? | "Quiet the world" by gathering Aether | Believes the Stillness was mercy | *(Prologue cliff only — no dialogue)* |

### 5.3 Enemy archetypes (slice)

| Archetype | Silhouette | Behaviour hook |
|---|---|---|
| **Scavenger** | Ragged, hooded, hooked short-blade; ash smear on face (the Circle's press-ganged dispossessed) | Patrols in pairs; hesitates, then rushes after a long telegraph |
| **Ashen Initiate** | Taller, bandaged hands, short staff; prayer-bead wrist wraps as improvised weapon | Two-hit combo; steps back after combo (punishes greedy players) |

---

## 6. CORE GAMEPLAY

### 6.1 Core loop

**Micro loop (~30 s):** See a thing → walk toward it → read the world (NPCs, props, prompt) → act (talk / fight / pick up) → small feedback (XP tick, line of dialogue, sound).
**Macro loop (~10–30 min):** Explore → find activity → talk → receive objective → travel → overcome (combat/investigation) → reward → new story hook → improve gear/ability → explore again.

Loop must work without a marker glued to the screen: landmarks, NPC gossip and mission text all point the way; the tracker is collapsible (§8.5).

### 6.2 Session design

| Session | Player gets |
|---|---|
| 5 minutes | One small discovery: a shard, a line of lore, a fight, 20 XP |
| 20 minutes | One full mission beat, a level-up, one save point |
| 60 minutes | Prologue + M1 + M2 start: a complete "chapter one evening" |

### 6.3 The first 10 minutes (onboarding contract)

| Minute | What happens | Teaching target |
|---|---|---|
| 0–1 | Cold open over Kerasi; logo-adjacent fade to gameplay | Mood, skip rule |
| 1–3 | Walk with Bhuvan through hamlet | Move, camera, interact prompt appears naturally |
| 3–5 | Meet Naina; festival scenery; stone channel glow dies | Dialogue UI, camera framing, world tone |
| 5–8 | Scavenger attack: attack tutorial → dodge tutorial | Combat verbs + feedback |
| 8–10 | Escape, jump gap, ridge scene, letter handover, chapter card | Jump, reward framing (quest granted = XP + direction) |

No menu opens by force; tutorials are single-line toasts + contextual prompts (§8.13). If the player ignores the tutorial enemy for 20 s, it attacks once for 5 damage (never kills) to teach respect.

### 6.4 Motivation hooks

XP and levels (§7.2), story curiosity (What is the letter? What happened in the Stillness?), gear rewards (cloak, sword upgrade teaser), discovery XP for locations, collectible Aether shards with a promise of future power, and social motivation (NPCs remember Aarav's actions via flags).

---

## 7. GAMEPLAY SYSTEMS

### 7.1 Exploration

**Traversal verbs in slice:** walk, run, sprint, jump, small-gap jump (≤1.5 m), interact, climb on marked ledges only **(PLACEHOLDER — climb may be cut)**.

**Discovery system:** entering a named location for the first time fires a discovery toast + XP. Locations register on the map as discovered (§8.8).

| Location type | XP on discovery | Map behaviour |
|---|---|---|
| Hamlet / town district | 25 XP | Name + icon revealed |
| Point of interest (shop, shrine) | 15 XP | Icon revealed on approach |
| Secret (shard site, hidden marker) | 40 XP | Icon only after discovery |

**World boundaries:** natural cliffs, deep water (auto-reset to last ground position with a 1-line message), hostile territory warnings ("Turn back — ash territory beyond"), and story-locked gates. **No invisible walls** except at the hard map edge of the slice map, which is a cliff/water edge anyway.

**Shards (slice collectible):** 5 placed at varying difficulty (1 visible on main path, 2 off-path, 1 behind a risky gap, 1 in the sunken shrine). Shard pickup: 20 XP each + a short lore toast. **No conversion to powers in slice** — they fill the "Aether Fragments" quest item counter and nothing else (honest scope).

### 7.2 Progression — XP, levels and stats

**Attributes tracked:** Health, Stamina, Experience, Level, plus hidden per-weapon skill counters (unused in slice, reserved).

| Level | XP to next (TUNE) | Unlocks in slice |
|---|---|---|
| 1 | 100 | — |
| 2 | 150 | +5 max HP display beat ("You feel steadier") |
| 3 | 220 | Small sword damage +1 |
| 4 | 300 | Reserved (post-slice ability slot) |
| 5 | 400 | Reserved |

**XP sources (slice)**

| Action | XP (TUNE) |
|---|---|
| Scavenger kill | 20 |
| Ashen Initiate kill | 35 |
| Shard collected | 20 |
| New location discovered | 15–40 (per type above) |
| Mission 1 complete | 120 |
| Mission 2 complete | 140 |
| Mission 3 complete | 160 |
| Note/lore collected | 10 |

**HP/Stamina:** Max HP 100 at L1 (+10 per level). Stamina 100. Health regenerates only outside combat: +5 HP/s after 4 s out of combat (out-of-combat = no damage dealt/taken for 4 s). Stamina regenerates 22/s after 0.7 s of not spending it. No mid-combat regen — food consumables are the mid-combat answer in later chapters; slice has no consumables **(honest scope)**.

**Death:** at 0 HP → fade to Game Over (§8.11); checkpoints at: Prologue barn, ridge, river-gate scene end, each mission completion, each mission start. "Restart from checkpoint" restores HP to full and the world to checkpoint state (defeated trivial enemies respawn; mission items do not duplicate — flag-guarded, see §12).

### 7.3 Combat (melee, slice)

**Design intent:** readable, patient, weighty. Attacks commit; dodges are the escape valve; block teaches rhythm to new players; stamina makes spam self-punishing but never turns the game into a stamina bar simulator (Kishōtenketsu pacing: 1–2 exchanges, then space to breathe).

**Player sword frame data (TUNE)** — frames @30 f = 33.3 ms per frame; all values in frames (@30 Hz logic):

| Move | Input | Windup | Active (hit window) | Recovery | Damage | Stamina cost | Can be cancelled by |
|---|---|---|---|---|---|---|---|
| Light 1 | LMB | 6 f | 4 f | 12 f | 10 | 8 | Dodge (after active), light 2 chain at ≥60% recovery |
| Light 2 | LMB during L1 | 5 f | 4 f | 13 f | 12 | 8 | Dodge after active, light 3 chain |
| Light 3 | LMB during L2 | 7 f | 5 f | 16 f | 16 | 10 | Dodge after active |
| Heavy | Hold LMB ≥0.35 s, release (or H) | 14 f | 5 f | 20 f | 22 | 18 | Dodge after active |
| Block | RMB hold | — | — | — | — | −12 stamina/s while held | Release |
| Dodge roll | Q | 3 f | 10 f invulnerable | 8 f | 0 | 12 | Chain into attack after active |
| Sprint attack | LMB while sprinting | 8 f | 5 f | 18 f | 14 | 14 | Dodge after active |

**Rules:** no attack-cancelling except the listed windows (commitment); dodge i-frames exactly frames 3–12; two consecutive dodges without moving freely → second at +20% stamina cost (anti-spam); stamina at 0 → attacks disabled until 25 stamina ("winded" icon + shake); blocked attacks chip 0 damage but cost stamina; hit stop = 3 frames (player attack) / 5 frames (heavy hit); attack input buffer = 15 f (§9.4).

**Enemy stats (TUNE)**

| Enemy | HP | Damage (light / special) | Attack windup | Notes |
|---|---|---|---|---|
| Scavenger | 60 | 8 / 15 | 20 f | Pairs; 8% chance to feint at L1+ difficulty only after first hour |
| Ashen Initiate | 90 | 10 / 18 | 18 f | Combo ×2; steps back 0.8 s post-combo |

**Hit detection:** weapon capsule sweep during active frames, single hit per target per swing (hit-ID set). Friendly-fire off. Player i-frames during dodge only; enemies have no i-frames (stagger instead).

**Stagger rules:** light hits stagger scavengers for 8 f, initiates for 4 f; heavy hits stagger both for 12 f; 3rd light hit knocks down scavengers (10 f). Stagger cannot loop-lock: after 3 consecutive staggers, +40% stagger resistance for 4 s (hidden "composure" counter).

**Lock-on:** middle-mouse or SFB toggle; cone 70°, max range 9 m, auto-untarget beyond 12 m or on line-of-sight break >2 s; lock-on only swaps targets with a flick gesture (mouse: quick move; gamepad: right stick). Camera exposes both player and target at ~0.58 screen height rule.

**Feedback checklist (every hit must pass all):** hit stop frames, spark VFX + optional small screen flash (reduced-motion off), sword impact sound + body thud layered, enemy flinch anim, damage number (toggleable), controller-ish punch (camera micro-shake toggleable). Optional: controller vibration later.

### 7.4 Enemy AI (finite state machine)

FSM states: `Patrol → Suspicious → Investigate → Chase → CombatStance → Attack/Block → Retreat → Search → ReturnToPatrol`, plus `Stagger` (interrupt), `Die`.

| State | Enter when | Exit / behaviour |
|---|---|---|
| Patrol | Default | Waypoints; look-around pauses 2–4 s; hearing radius 6 m, sight cone 100° × 14 m |
| Suspicious | Stimulus edge | Freeze, face stimulus, "?" marker 1.2 s |
| Investigate | Suspicion confirms | Walk to last-known stimulus; look 3 s; then Search |
| Chase | Player seen ≥1.5 s or within 4 m | Run to player; if lost >6 s → Search |
| CombatStance | In range (2.8 m) | Circle-strafe; choose attack based on cooldowns |
| Attack | Cooldown ready + in arc | Trigger attack set; windup displayed |
| Block | Player attacking, 25% chance at normal only | Hold 1 s; no counter at slice difficulty |
| Retreat | HP <25%, once per fight | Back off 3 s, guard high |
| Search | Lost player | Visit 2 last-known areas; 10 s; → ReturnToPatrol |
| ReturnToPatrol | Search timeout/out of aggro (28 m for 5 s) | Walk home, health slowly refills |
| Stagger | Hit in stagger window | Interrupt current state for stagger duration |
| Die | HP ≤0 | Ragdoll-lite fall, fade after 8 s; XP tick |

**Perception:** sight = cone test + raycast line-of-sight (checks obstruction layers only); hearing = radius events (sprint 8 m, combat 12 m, interact 4 m). Group alert: a witnessing enemy "shouts" (bark + icon) → allies within 15 m enter Suspicious. Aggro cap: max 4 concurrent attackers; others wait at 3 m orbit (readability).

**Difficulty:** slice ships one difficulty with the *[assist]* toggle "Fight comfortably" (enemy damage −25%, attack cooldown +15%) under Gameplay settings — cheap, honest accessibility.

### 7.5 NPC system

Registry per NPC (§24 sample): id, display name, model key, position/spawn anchor, idle behaviour set, interaction range (2.5 m default), dialogue tree id, schedule (slice: none — static placement keeps scope down), flags they read/write.

| Behaviour | Slice implementation |
|---|---|
| Idle | Breathing loop + occasional look-around |
| Walk | Waypoint loop (only fisherman + 2 villagers move) |
| Talk | Dialogue root (§8.9) |
| Observe | Turn head toward player within 5 m |
| React | Bark lines on events (combat nearby, mission state changes) |

NPCs are non-combatants and cannot be attacked (sword passes with a "stop it" bark) — protects tone, saves scope.

### 7.6 Mission system

Missions are **data**, executed by a small runtime: conditions (flags, position, item counts, time) → objective states → rewards. Full schema in §24.2. Objective states: `locked → active → complete / failed`. One active main mission at a time (slice); side missions can overlap main.

Mission categories: Main (M1–M3 in slice), Side (post-slice), Exploration challenges (shard hunt is the self-contained one), Collection objectives (shards, 3 notes).

### 7.7 The three slice missions (full designs)

**M1 — "The Sealed Letter" (Main, Prologue→Ch1 bridge)**

| Field | Value |
|---|---|
| Giver | Elder Bhuvan (ridge, end of Prologue) |
| Start condition | Prologue beat 8 complete |
| Objectives | 1) Travel to Vayunagar river gate (discover approach POI) → 2) Speak to the gate guard (dialogue, denied) → 3) Speak to Captain Viraj → 4) Follow Viraj to the duty post (walk-and-talk) |
| Completion | Viraj dialogue ends with dusk instruction |
| Fail condition | None (cannot die in town; combat disabled at gate area) |
| Rewards | 120 XP, "Viraj's Token" (quest item, unlocks M2), 1 note ("The River Gate Ledger") |
| NPC refs | NPC_ELDER_BHUVAN, NPC_GATE_GUARD, NPC_CAPTAIN_VIRAJ |
| Location | Dhandak path → Vayunagar river gate (map: POI_GATE) |
| Teaching target | Reading the tracker, marker distances, dialogue branches (#1) |
| Design note | If the player wanders off-path >60 m from objective for 90 s, Viraj sends a runner bark hint ("The Captain is not a patient man") — no hard leash |

**M2 — "Secrets of the Market" (Main, Ch2 teaser)**

| Field | Value |
|---|---|
| Giver | Captain Viraj (duty post) → continues via Dhanraj |
| Start condition | M1 complete; time-of-day set to dusk (scripted window) |
| Objectives | 1) Meet the stall contact at Vasanti's spice stall at dusk → 2) Talk to Dhanraj (3 dialogue choices; one gives the key info, others cost nothing but time) → 3) Search the alley behind the stall (interact ×3 spots; 1 is a crate with the ledger) → 4) Return to Viraj |
| Optional objective | "Press Dhanraj harder" — unlocks bonus line + 20 XP, never required |
| Completion | Ledger delivered; Viraj reveals the seal matches his brother's effects |
| Fail condition | None; missing the dusk window re-triggers next dusk (2-minute in-game fast-forward via "wait" bench — the only "wait" in the slice) |
| Rewards | 140 XP, 60 coins, "Dhanraj's Favour" (lore item), unlock M3 giver |
| NPC refs | NPC_CAPTAIN_VIRAJ, NPC_DHANRAJ, NPC_VASANTI (found at end of M3 chain, post-slice) |
| Location | Market square + stall alley (POI_MARKET, POI_ALLEY) |
| Design note | Investigation without markers-on-objects: all 3 spots are within 6 m; the correct crate is hinted by the scene prop set (fresh rope vs. dust patterns) |

**M3 — "The Sunken Charm" (Side, riverfront)**

| Field | Value |
|---|---|
| Giver | Ketan (riverfront dock) |
| Start condition | M1 complete (available immediately after; doable during or after M2 window) |
| Objectives | 1) Take Ketan's boat to the sunken shrine inlet → 2) Jump the two broken pier gaps (no fall = skip; falling = respawn at pier with −10 HP max once) → 3) Enter the shrine (interact door, one-line puzzle: "The stone asks for weight" — stand on two plates) → 4) Retrieve the charm (interact) → 5) Return to Ketan |
| Hazard | Ashen Initiate patrols the shrine inlet (first guaranteed initiate fight, teaches retreat/block) |
| Completion | Charm returned; Ketan's mother scene cameo |
| Fail condition | Abandoning the boat trip (jumping off the pier 3×) → mission remains active, no penalty |
| Rewards | 160 XP, sun-brass charm (trinket slot teaser, no stat), 50 coins, 1 shard guaranteed on-site |
| NPC refs | NPC_KETAN, NPC_KETAN_MOTHER |
| Location | Riverfront → sunken shrine islet (POI_SHRINE, POI_DOCK) |
| Design note | This mission carries the slice's only shrine interior; it exists so exploration + combat + light puzzle all meet in one place |

**Slice mission dependency graph**

```
Prologue ──► M1 The Sealed Letter ──► M2 Secrets of the Market ──► (end of slice)
                    │
                    └────────────► M3 The Sunken Charm (side, anytime after M1)
```

### 7.8 Inventory

Categories: Weapons, Equipment, Collectibles, Quest items, Consumables (empty in slice, shown with "Nothing yet" state rather than hidden — honest UI).

| Slice item | ID | Cat | Rarity | Use |
|---|---|---|---|---|
| Traveler's Sword | ITM_SWORD_01 | Weapon | Common | Equippable weapon (only weapon in slice) |
| Wrapped Travel Layers | ITM_CLOAK_01 | Equipment | Common | Cosmetic equip (visual only) |
| Aether Fragment | ITM_SHARD_01 | Collectible | Rare | Stackable; lore toast on first pickup |
| Sealed Letter | ITM_LETTER_01 | Quest | — | Non-droppable, non-usable |
| Viraj's Token | ITM_TOKEN_01 | Quest | — | Non-droppable |
| Vasanti's Ledger | ITM_LEDGER_01 | Quest | — | Non-droppable |
| Sun-brass Charm | ITM_CHARM_01 | Equipment (trinket) | Uncommon | Cosmetic trinket |
| Spice Pouch | ITM_SPICE_01 | Collectible | Common | Flavour item from market |

Full item schema in §24.3. Capacity: 20 slots in slice (grid 5×4); stacks: shards ×99, spices ×10, everything else ×1. Weight system: **not in slice** (decision made — no half-built systems).

### 7.9 Interaction system

Interaction candidates: NPCs, doors, pickups, mission objects, cliffs (climb, if kept), benches (wait). Rules: candidate must be within its interaction radius (2.5 m default; 3.5 m for large doors), on roughly the player's facing hemisphere (dot ≥ 0.2), and have `interactable` state true (e.g., door not locked, NPC not mid-scene). Highest-priority candidate wins (mission objects > NPCs > pickups by priority field). A radial fade-in prompt appears at screen-space position of the object (§8.3); pressing E (or Interact button) executes `onInteract`. While a cutscene/dialogue is active all other candidates are suppressed.

### 7.10 Items, crafting, gathering (scope statement)

Slices ship **collection only**. No crafting, cooking, upgrading or trading economy in the slice. Coins exist and are awarded (M2/M3) but nothing consumes them yet — a coins sink arrives with the market in the demo. This is documented so no reviewer mistakes "coins with nothing to buy" for a bug.

---

## 8. UI / UX SPECIFICATION (expanded)

### 8.1 Design language

- **Concept:** "temple record room" — warm, ordered, quiet. Panels look like aged parchment on dark stone; one accent metal (burnt brass) for interactive elements.
- **Shape rules:** corner radius 6 px; 1 px inner hairline border; panel shadow soft 24 px; decorative motif only in headers and dividers (never behind text).
- **Motion rules:** panel open ≤180 ms ease-out; prompts fade 120 ms; reduced-motion setting replaces slides with fades (no scale, no shake).
- **Typography:** Heading font = OFL display serif with Devanagari-compatible sibling; body = OFL humanist sans; UI numerals tabular. Sizes: H1 32/40, H2 24/32, body 16/24, caption 13/18. Line length ≤68 characters.
- **Grid:** 8 px base; margins 24 desktop / 16 mobile; touch min target 48×48 px with 8 px spacing; safe-area insets respected on notched phones.
- **Colors:** see §10.6 palette; UI uses neutral ash-on-parchment; **never** encode info with colour alone (icons + text always paired).

### 8.2 Main menu

Layout (desktop ≥1024 px): left column = logo (top-left, max height 96 px) + vertical button stack (Continue, New Game, Load, Settings, Credits, Exit), each ≥52 px tall; right/background = slow 3D scene of Aarav at the river gate at dusk (fixed camera drift, 0.6 m amplitude, 40 s loop); bottom strip = version + build hash + "Arena slice build".

Mobile: logo top-center; buttons stacked center; background scene same but render scale ×0.8 and DPR capped (§15).

State rules: Continue disabled (grey + reason tooltip "No save found") when no save; New Game with existing save → confirm dialog (§8.12) "Start over? Current progress in slot 1 will be replaced."; Exit hidden on web builds (a web page cannot reliably close itself) — replaced by "Return to browser" note **only where the wrapper supports it**, otherwise omitted honestly.

### 8.3 In-game HUD

| Element | Corner | Spec |
|---|---|---|
| Level chip | top-left | "Lv 2" tabular numerals; XP as thin ring around chip |
| Health bar | top-left | 240×14 px (scales with UI scale); fill #C4553B on track #2B2320; recent-damage ghost fill (800 ms); low-health pulse <25% (reduced-motion: static edge glow) |
| Stamina bar | under health | 240×8 px; fill #C9A24B; flash red-edge when a cost is denied |
| Status effects | under stamina | icon row, max 4 (slice: "Winded", "[assist]") |
| Mini-map | top-right | 160 px circular; north marker; player arrow; mission diamond; nearest POI dot; rotating vs. static option; low-perf mode = POI dots only, no terrain texture |
| Mission tracker | right, under mini-map | title + up to 3 objectives; collapse chevron; distance shown as "~120 m" (fades in after 10 s of mission, off in settings) |
| Interaction prompt | world-anchored | pill: keycap + verb ("E — Talk", touch: hand icon); fade in 120 ms; never shows for invalid targets |
| Controls (touch only) | bottom corners | left joystick 120 px; right cluster: Attack 76 px, Dodge 60, Jump 60, Interact 56 (contextual, hides when none), Block 60; each has normal/pressed/disabled/cooldown states; 8 px min gaps; mirrored layout option |

HUD rules: everything fades to 40% opacity after 6 s of non-combat idle, restores on input or damage; HUD visibility toggle in settings; no element may overlap safe areas on 16:9 through 21:9 test set.

### 8.4 Pause menu

Opens with Esc / pause button; gameplay pauses (time scale 0, audio ducked 60%); vertical: Resume, Missions, Inventory, Map, Settings, Save Game, Main Menu. Save Game disabled with reason when `saveBlocked` (in cutscene, in dialogue, during hostile combat within 20 m) — tooltip states why. Leaving to Main Menu with unsaved progress → confirm dialog (§8.12). Focus is trapped in the menu; back button (Esc/touch back) closes one level.

### 8.5 Missions screen

Tabs: Main / Side / Completed. Each entry: title, giver, status chip, description (3–4 lines max), objective list with checkmarks, rewards preview (icons + numbers), location line. Active mission shows "Track" toggle (only one tracked at a time — tracking never abandons anything). Boarding note: reviewing a mission **cannot** abandon it; abandonment exists only for side missions via long-press/second tap confirmation (post-slice feature, stub not shipped).

### 8.6 Inventory screen

Desktop: left = character preview pane (animated idle Aarav with equipped gear, orbit drag), center = category tabs + 5×4 grid, right = item detail panel (icon, name, category, rarity chip, description, stats block if weapon, Use/Equip button with disabled state + reason, "Drop" hidden for quest items). Mobile: single column flow — tabs, grid, detail sheet slides up on tap. Grid cells 72 px desktop / 64 px touch. Quantity badge bottom-right. Rarity is shown as a text chip ("Rare") + border tone, never colour alone.

### 8.7 Dialogue UI

Bottom-third parchment panel: top line = speaker name (small caps, brass); body ≤ 2 rendered lines per box (auto-paginate); options list beneath (max 4 visible, scroll for more, disabled options show a locked style with greyed text); footer: Continue ▸ + "Step away" (exit) always visible. Typewriter reveal 40 chars/s with tap-to-complete; auto-advance off by default. Portraits: 96 px circular, desynced breathing not required in slice (static illustration fine *if* logged as PLACEHOLDER art). Touch: whole panel is the continue target; options are 48 px tall.

### 8.8 Map screen

Full-screen map rendered from a hand-authored 2D map image (paint-over of the region) — **not** a realtime render, so cost is a texture. Layers: base map, fog-of-war mask (undiscovered areas desaturated 70% + soft vignette), icons (player, tracked mission diamond, POIs, shops, shard sites discovered), zoom 0.75×–2.0×, pan with drag, "center on player" button. Legend collapsible bottom-left. M opens/closes; Esc steps back. Undiscovered secret icons never appear until discovered (§7.1).

### 8.9 Settings — complete tables with defaults

**Graphics**

| Setting | Options | Default Auto | Default Low | Default High |
|---|---|---|---|---|
| Quality preset | Auto / Low / Medium / High | Auto | — | — |
| Resolution | 50–100% × native | 100% | 100% | 100% |
| Render scale | 0.5–1.0 | 0.9 | 0.6 | 1.0 |
| Shadows | Off / Low / High (2048 map) | Low | Off | High |
| Anti-aliasing | Off / FXAA | FXAA | Off | FXAA |
| Post FX | Off / Light (bloom, grade) | Light | Off | Light |
| FPS cap | 30 / 60 / Uncapped | 60 | 30 | 60 |
| V-Sync | On/Off (desktop wrapper only) | On | — | On |

Quality "Auto" picks a tier at first launch from a 5-second benchmark scene (simple: spawn benchmark, measure, tier, suggest — user confirm). Unsupported options are hidden, not shown-disabled.

**Audio (defaults):** Master 80, Music 70, SFX 80, Ambience 65, UI 75. Saves to settings store; applies live.

**Controls:** sensitivity sliders (camera X/Y separate, default 1.0, range 0.2–3.0), invert Y (off), sprint = hold/toggle (toggle), block = hold/toggle (hold), vibration (if supported, off), remapping UI **post-slice** with honest "coming soon — not yet available" **not** displayed; instead the section simply lists fixed bindings in the slice.

**Gameplay:** subtitles on, tutorial toasts on, HUD on, objective distance on, camera assistance (auto-centre behind player after 2 s idle, strength low/med/high, default low), "[assist] Fight comfortably" off.

**Accessibility:** subtitle size S/M/L (default M), UI scale 100/110/120%, high-contrast UI toggle, screen shake toggle (default on), reduced motion (default off; disables head-bob, camera shake, panel slides, vignette pulses), typewriter speed (fast/instant).

### 8.10 Loading screen

Logo top-center, artwork (region postcard illustration), **real** progress bar driven by asset-load callbacks (fraction of queued resources), status text = current asset group ("Loading market district…"), rotating tip from a data file. If loading exceeds 12 s, add a second tip; never fake percentages — the bar shows determinate progress where counts are known, and an indeterminate shimmer where not.

### 8.11 Mission completion & game over

Completion: banner slides down (title + "Complete"), then panel with rewards (XP, coins, items, level-up celebration if triggered), Continue button (auto-advance after 6 s is **off** — player dismisses). Game over: dark overlay, "You fell", subtext "Return to the last checkpoint — unsaved progress before it is lost", buttons: Restart from checkpoint / Load Save / Main Menu.

### 8.12 Confirmation dialog (reusable)

Title, 1–2 line explanation, Confirm (destructive style) + Cancel (default focus). Used for: New Game over save, Overwrite save, Quit to menu with unsaved progress, Delete save, Reset settings. Component contract: `open, title, message, confirmLabel, cancelLabel, onConfirm, onCancel, destructive` — one implementation, used everywhere (§21 "no duplicated UI logic").

### 8.13 Toasts, tutorials, prompts

Tutorial toast: bottom-center, max 1 line + optional small keycap, auto-dismiss 4–6 s, dismissed on action performed. Never stack more than one; queue the rest. Discovery toast: top-center small banner. All toasts pausable-with-menu, readable at 200% scale.

---

## 9. INPUT SPECIFICATION

### 9.1 Keyboard & mouse (slice defaults)

| Action | Binding |
|---|---|
| Move | WASD |
| Sprint | Shift (toggle default) |
| Jump | Space |
| Interact / talk / pickup | E |
| Light attack | Left Mouse (click) or F |
| Heavy attack | Hold Left Mouse ≥0.35 s release, or H |
| Block | Right Mouse hold (toggle option) |
| Dodge | Q |
| Lock-on | Middle Mouse or T |
| Inventory | Tab |
| Map | M |
| Missions | J |
| Pause | Esc |

Esc also exits menus one level (never quits instantly). All bindings referenced in code through an input map, even if remapping UI ships later — cheap now, expensive to retrofit.

### 9.2 Touch (Android)

Left stick (floating: appears under thumb anywhere in the left lower quadrant), right screen drag = camera, buttons as §8.3. Tap-to-move **off** by default (option exists post-slice). Gesture conflicts resolved by zones: joystick zone never triggers camera. Edge-swipe back = pause menu (Android convention), intercepted only within safe margins.

### 9.3 Gamepad

**Deferred (explicit).** Input map exists so it can be added, but no claims are made. Not listed in menus until implemented.

### 9.4 Input rules (all platforms)

- **Buffering:** attack/dodge/jump inputs buffer 15 f (500 ms @30) and consume on first valid frame; interacting does not consume a buffered attack.
- **Deadzone:** stick 0.18 radial with 0.05 hysteresis; camera drag deadzone 4 px.
- **Priority:** while a modal (dialogue/menu/cutscene) is open, only that modal's context receives input; the world input layer is disabled (not merely ignored).
- **Simultaneity:** move + attack allowed; attack while jumping allowed only with sprint attack (clearly listed); block disables attack (must release).
- **Focus loss:** window blur pauses the game (desktop) and clears stuck keys; Android background → soft pause.

---

## 10. GRAPHICS & ART DIRECTION (expanded)

### 10.1 Style definition

**"Weathered grandeur."** Realistic-fantasy proportions, grounded materials (sandstone, teak, brass, river clay, dyed cotton), sun-washed palettes with deep shadow pools, and one restrained magical accent (Aether's cyan-violet hum). No cartoon outlines, no exaggerated proportions; textures in the 512–1024 band with a painted feel at 2–4 m viewing distance (stylisation budget is the performance budget).

**Lighting model per quality tier**

| Feature | High | Medium | Low |
|---|---|---|---|
| Directional sun (1 shadowed) | ✓ 2048 shadow map | ✓ 1024 | Off (baked-ish, blob shadows) |
| Ambient (hemisphere) | ✓ | ✓ | ✓ flat |
| Fog (distance/height) | ✓ | ✓ cheap linear | ✓ linear only |
| Interior point lights (≤3 per room) | ✓ | ✓ | emissive materials only |
| Post-processing | bloom light + grade | grade only | none |

Day/night in slice: **scripted**, not dynamic — the prologue is dawn, arrival is late afternoon, M2 is dusk, M3 anytime. Runtime checkpoints can move the sun; there is no real-time 24 h cycle in the slice (honest scope; dynamic cycle is post-slice, and the lighting rig is built so it can be added).

### 10.2 Environment design rules

Kit-based construction: floor/wall/corner/roof modules on a 2 m grid; prop scatter with density rules per biome; landmark rule (every 100 m of path must offer one navigational landmark); read-paths first (contrast between walkable and blocked floors); all market streets ≥3.5 m wide for combat readability; climbable ledges painted with a brass edge strip so the verb is discoverable.

### 10.3 Character art requirements

Player: base mesh ≤30 k tris (LOD2), 4-bone torso rig + simple face (2 blendshape placeholders is enough for slice), palette-textured (albedo + roughness; no normal maps below Medium). Slice NPCs: ≤15 k tris. Enemies: ≤18 k. All skeletons humanoid-compatible with the shared slice animation set (17 clips: idle, walk, run, sprint, jump, fall, land, 3×light, heavy, block, block-hit, dodge, hurt, death, talk-idle).

### 10.4 Animation direction

Weight over flash: anticipation frames are sacred (never cut windups below §7.3 values); 2–3 frame overshoot on recoveries; head look-at layer on NPCs; weapon trails as simple ribbon. Animation blending: locomotion speed-blended 1D (idle→walk→run→sprint), attacks as one-shots with a cancel window mask, additive hurt layer on upper body. Mocap is out of budget — hand-keyed stylised realism with strong silhouettes; quality bar = readable timing, not fidelity.

### 10.5 Modular environment kit (slice inventory)

| Kit group | Pieces | Reuse rule |
|---|---|---|
| Town walls/gates | wall 2m/4m, corner, gate arch, tower base | Every street is walls + floor; gate is hero asset |
| Market | stall ×3 variants, awnings, crates, sacks, benches | Stalls recolour only via material, not new meshes |
| Houses | 2 footprints × 2 heights, door, window, jali screen, balcony, roof terrace | All houses from these; upper floors are colliders-light |
| Temple/shrine | plinth, pillar, lintel, steps, door frame, small dome | Shrine is the only full building interior in slice |
| Nature | 3 trees, 4 rocks, 2 bushes, grass cards, cliff modules, water plane + static foam decals | Biome dressing = density + tint |
| Riverfront | dock planks, posts, boats ×2, nets | M3 set |

### 10.6 Palette (CIELAB-sanity checked, sampled from authored reference boards — all original)

| Hex | Name | Use |
|---|---|---|
| #EDE3CF | Sandstone light | Buildings, UI parchment |
| #D9C3A0 | Sandstone mid | Walls, ground variation |
| #2B2320 | Ash Brown | Dark stone, UI tracks |
| #C4553B | Terracotta | Accents, health, awnings |
| #C9A24B | Burnt Brass | Interactive UI, ledges, trims |
| #1B4E57 | Peacock Teal | Player accent, water shadow |
| #6E7B4F | Forest Olive | Foliage mid |
| #7B6BD6 | Aether Violet | Aether glow (max 5% screen lux — see budget) |

### 10.7 VFX

Slice VFX list (small is fine): sword arc trail (ribbon, 60 ms), hit spark (billboard + 5 frames), dust puff on lands, water splash strip, Aether ambient glow (emissive pulse on static meshes, no particles at Low), footstep dust on sand. Particles are sprite billboards under a single pooled system (max 200 alive). Impact on **feel** comes from animation + audio + hit stop more than from particle count — keep it disciplined.

### 10.8 Asset pipeline

Blender 3D sources → GLB export → three.js (meshopt/draco compression where licence-free) → texture KTX2/Basis where supported with PNG fallback → asset register entry (§25C). Naming: `env_town_wall_2m_a.glb`, `chr_aarav_sword.glb`, `tex_sandstone_a_1k.png`, `sfx_sword_hit_01.wav`. Every asset gets: ID, path, category, format, license, source, perf class (env/hero/small), poly count, texture budget.

---

## 11. AUDIO DESIGN (expanded)

### 11.1 Direction

**Restraint carries the emotion.** The palette: a small ensemble (plucked strings, flute, drone, hand percussion, field recordings of water and birds — sourced CC0) rather than a large orchestra; silence and ambience are used aggressively so music lands when it appears.

### 11.2 Audio categories & slice content list

| Category | Slice content (count) | Behaviour |
|---|---|---|
| Music | 4 cues: menu, Kerasi dawn, town day, tension (combat) | Stinger transitions via vertical layering; combat cue fades in over 1.5 s, out over 3 s |
| Ambience | 3 beds: river+farm, market crowd, shrine wind+cave drip | Cross-faded by region zone volumes |
| Footsteps | 4 surfaces × 3 variants (stone, dirt, sand, wood) | Picked by surface tag + speed; volume scales with sprint |
| Weapons | swing ×3, hit flesh ×2, hit stone ×1, block ×2 | Layered with body thud; pitch jitter ±5% |
| NPC dialogue | Not voiced in slice — text only, with light vocal murmers (3 grunts per character) as optional | Honest scope; murmur files must be CC0 |
| Combat effects | hurt ×2, dodge whoosh, death thud | — |
| UI | hover, click, open/close panel, error, toast, level-up, quest update | One consistent set |
| Mission notifications | accept chime, objective tick, complete fanfare (reused level-up elements) | — |

### 11.3 Mix plan

Target loudness: dialogue/murmurs −14 LUFS short-term in scenes; music −20 to −16 LUFS under dialogue; SFX peaks −6 dBFS. Ducking: music −6 dB during dialogue, ambience −3 dB during combat. Settings sliders map linearly in the UI but apply a perceptual curve (dB = −60 + slider² × 60).

### 11.4 Licence rules (hard)

Every file in `public/assets/audio/` must appear in the Asset Register with source URL, licence (CC0 / CC-BY with attribution string / OFL for fonts only), and date. **No file enters the repo without its register row in the same commit.** Attribution text for CC-BY is generated from the register into the Credits screen automatically (build script), so credits can never drift from reality.

---

## 12. SAVE & PROGRESSION SYSTEM

### 12.1 Save architecture

- Slice: **3 local slots** using IndexedDB (preferred) with localStorage fallback; each save is one JSON document ≤256 KB.
- Versioned with `saveVersion` integer; migrations are pure functions `migrate(vN → vN+1)` with tests (§24.9). Unknown future version → refuse to load, show reason (never corrupt silently).
- Checksum: FNV-1a over the payload string stored alongside; mismatch → quarantine slot as "Damaged" and allow export of raw JSON for debugging.
- Autosave triggers: mission start, mission complete, entering a new region zone, manual "Save Game" from pause (when `saveBlocked=false`, §8.4). Show toast "Saved" 1 s. Never autosave mid-combat or mid-dialogue.
- Save/load of world state: defeated "trivial" enemies respawn on load; mission enemies stay defeated if their mission is complete; collected shards/notes persist forever (flag-guarded, idempotent — §24).

### 12.2 Never-fail rules

Loading must never crash the boot: invalid JSON → menu with "Load failed — slot damaged" dialog; missing mission id in save → drop that mission's active entry, log warning, continue; player position outside map bounds → clamp to nearest checkpoint marker. All three paths are in the test plan (§19.7).

### 12.3 Cloud & backend

Unchanged from v1.0: backend (Node/Express) only when accounts/cloud saves actually exist. **No cloud UI, no "Sign in" stub, no fake sync icon** until the server exists.

---

## 13. TECHNICAL ARCHITECTURE (expanded)

### 13.1 Stack & responsibilities

| Layer | Tech | Responsibility | Slice? |
|---|---|---|---|
| App shell | React 18 + Vite | Routing menus ↔ game, error boundary, focus mgmt | ✓ |
| 3D runtime | three.js via React Three Fiber | Scene graph, renderer, asset loading | ✓ |
| Physics | Rapier (@dimforge/rapier3d-compat) | Kinematic character controller, colliders, sensors, triggers | ✓ |
| State | Zustand | stores: `player`, `ui`, `missions`, `inventory`, `dialogue`, `settings`, `save` | ✓ |
| Data | JSON content files | missions, items, dialogue, NPCs, locations, settings defaults | ✓ |
| Backend | Node + Express | accounts/cloud/multiplayer — future | ✗ |

**State ownership rule:** the 3D world is the source of truth for *transient* positions; Zustand stores own *persistent* state (HP, inventory, missions). Bridges are explicit: a `PlayerBridge` component writes HP/position checkpoints from the R3F loop into the store at 2 Hz + on events; the store never reaches into meshes. This rule prevents the classic "React re-render per frame" bug (§15 memory/listener rules).

### 13.2 Game loop

Fixed-tick logic at 30 Hz for combat/AI (`accumulator` pattern with max 5 catch-up steps), render at uncapped/60/30 per setting; animations driven by render clock, hit-window checks by logic tick. Pause = logic accumulator frozen + R3F frameloop demand. Frame data (§7.3) counts logic ticks, never render frames.

### 13.3 Physics layers & collision matrix

Layers: `Player, NPC, Enemy, WorldStatic, WorldDynamic, Trigger, Projectile(Future), Water`.

| Pair | Collide | Notes |
|---|---|---|
| Player × WorldStatic | ✓ | Capsule vs trimesh; character controller |
| Player × NPC/Enemy | ✓ | Capsules; no standing on heads |
| Player × Trigger | ✓ sensor | No physical response |
| Enemy × WorldStatic | ✓ | Same controller, cheaper params |
| Enemy × Enemy | ✓ | Soft push, avoids stacking |
| Water × anyone | sensor | Splash FX + respawn logic (deep water zones) |
| WorldDynamic × WorldStatic | ✓ | Doors are kinematic |

### 13.4 Character controller parameters (TUNE)

| Param | Value |
|---|---|
| Capsule | r 0.32 m, height 1.7 m |
| Walk / Run / Sprint | 2.2 / 4.5 / 7.2 m/s |
| Acceleration / deceleration | 18 / 24 m/s² |
| Jump velocity / gravity | 4.6 m/s / −18 m/s² (game-feel gravity, not earth) |
| Air control | 35% |
| Step height / slope max | 0.35 m / 45° |
| Snap-to-ground | 0.4 m when grounded this frame |

### 13.5 Camera

Third-person orbit follow: distance 4.2 m (range 2.8–6.0 zoom post-slice), height offset 1.35 m, spring-damper follow (pos stiffness 12, damp 0.8), look-at aims 0.1 m above player head; collision sphere-cast pulls camera in and never goes below 0.4 m height; FOV 62° base (+6° during sprint after 1.5 s); lock-on mode adjusts framing (§7.3); pitch clamp −60°..+55°; no camera shake beyond the toggleable hit shake.

### 13.6 Asset loading strategy

Preload per **zone**: menu → Vayunagar approach zone (gate area) → market → riverfront/shrine, each a named bundle in a manifest. Cross-zone references (e.g., M3's shrine from market) stream in during a 3 s "waypoint" fade. TODO list renderer keeps memory flat; texture budget enforced by DPR + render scale (§15). No asset is ever loaded twice (loader cache keyed by ID; test enforces — §19.8).

### 13.7 Module layout & rules

Directory tree per v1.0 §14 is retained. Additions for slice:

```
src/game/combat/     playerCombat.ts, enemyCombat.ts, hitboxes.ts, frameData.json(→ imported by combat)
src/game/missions/   runtime.ts (evaluator), data/ (m01.json, m02.json, m03.json)
src/content/         dialogue/*.json, npcs.json, items.json, locations.json
src/utils/           saveSchema.ts, migrations/, attribution.generated.ts
```

**Architecture rules:** (1) no gameplay logic inside React components — components render store state and forward intent; (2) all magic numbers live in data files or a single `tuning.json` referenced in §7; (3) every module exports a typed interface and a hand-written test target; (4) import direction: UI → store/runtime → game systems → three/rapier, never reverse; (5) AI tasks are one-file-scope unless the task explicitly says otherwise (§20).

### 13.8 Content data model philosophy

Everything content-ish is data: missions, dialogue trees, items, NPC registry, location registry, tuning, settings defaults. Code loads and validates data at boot in DEV (schema check, duplicates, dangling references — hard fail in dev, warn in prod). Consequence: adding a mission is one JSON file + zero code.

### 13.9 Region streaming plan (post-slice groundwork)

Vayunagar splinter = one open zone; each future region = ≥1 zone with portal boundaries. Zone switch = fade + bundle load + spawn point. The slice proves the mechanism with 3 zones; no open-world LOD/chunk streaming claims are made yet (honest scope — note in risk register if regions grow beyond slice).

### 13.10 Platform packaging

Targets in priority order: (1) desktop browser build served locally (dev) and packaged via a minimal wrapper **only after** stack stabilization; (2) Android: WebView-based wrapper (Capacitor-class tool, license check at adoption time) is the pragmatic ₹0 path; perf validated on-device at Phase 6, not Phase 11. Native/unreal-engine options are explicitly out of scope. All wrapper claims stay **PLACEHOLDER** until measured on the real device.

---

## 14. PROJECT STRUCTURE & REPOSITORY CONVENTIONS

Retained from v1.0 (see §13.7 for slice additions). Repository conventions:

| Area | Rule |
|---|---|
| Branching | `main` always runnable; feature branches `feat/<area>-<slug>`; fixes `fix/<slug>` |
| Commits | Conventional style: `feat(combat): dodge i-frames [CB-04]` — brackets reference GDD section/phase |
| Definition of a commit | Builds; no console errors on boot; touched tests updated; asset register updated if assets added |
| Docs | This GDD + STORY_BIBLE + ASSET_LICENSES live in `docs/`; GDD section numbers are stable IDs |
| Review gate | Phase gate (§17.4) checklist cannot be skipped; "known limitations" line required in each phase report |

---

## 15. PERFORMANCE REQUIREMENTS & BUDGETS

### 15.1 Provisional targets (revisit after GPU confirmation)

| Metric | PC (mid laptop, dGPU unknown → assume integrated-class first) | Android (mid-range, 2021-class) |
|---|---|---|
| Resolution/render | 1080p desktop; render scale 0.6–1.0 | Device native capped; render scale 0.5–0.7; DPR cap 1.5 |
| Frame rate | 60 target / 30 minimum acceptable | 30 target (stable ≥27) |
| Draw calls | ≤ 150 per zone view | ≤ 90 |
| Triangles on screen | ≤ 800 k | ≤ 250 k |
| Materials | ≤ 120 unique per zone | ≤ 60 |
| Real-time shadow lights | 1 | 0 (blob shadows) |
| Point lights (interiors) | ≤ 3 visible | 0 (emissive) |
| Texture memory | ≤ 400 MB | ≤ 180 MB |
| Total app memory (JS heap + GPU est.) | ≤ 1.6 GB | ≤ 700 MB |
| Cold load to menu | ≤ 6 s | ≤ 10 s |
| Zone transition | ≤ 3 s | ≤ 5 s |
| First interaction before | ≤ 12 s from launch | ≤ 18 s |

### 15.2 How budgets are enforced

1. **Dev overlay** (built in Phase 1, extended every phase): FPS cost (render + logic split), draw calls, triangle count, texture MB, JS heap, active AI count, pooled objects.
2. **Per-zone budget file** (§13.6 manifest carries estimated counts; DEV boot validates and warns).
3. **No new LOD/lighting/particle feature merges without a before/after overlay reading in the commit message** (phase report). 
4. Blender export **budget checker** script (tri counts, texture sizes) run in Phase 4 asset pass.

### 15.2a Enforcement added in Phase 10

`npm run perf:report` computes draw calls (one per unique material after instancing),
triangles and light counts from `src/content/zones.json` and exits non-zero outside the §15.1
budgets. Quality presets are one table (`src/game/perf/quality.ts`) that owns render scale,
shadows, shadow-map size, AA, post FX, fog, point lights, FX caps and anisotropy; *Auto* is a
5 s in-canvas benchmark whose result is only applied after the player confirms. Results and the
open gaps are recorded in `docs/test-reports/PHASE-10.md`.

### 15.2b Phase 11 device enforcement

One profile table decides what a machine gets: handhelds (mobile UA, or coarse pointer with 1–2
touch points) cap DPR at 1.5 and render scale at 0.7, default to the *low* preset and report memory
against 700 MB; desktop keeps DPR 2, scale up to 1.0 and 1.6 GB. The overlay states the budget it is
using. Touch geometry lives in one spec table (`ui/touch/layout.ts`) with the §8.3 sizes and an 8 px
gap floor, a floating stick per §9.2, and a mirrored layout option. The installable wrapper is a PWA
(manifest + generated icons + hashed-asset cache); a Capacitor-class store package remains an option
whose licence must be checked at adoption. Unmeasured device claims stay PLACEHOLDER —
`docs/DEVICE-MATRIX.md` is the form to fill in, not evidence.

### 15.2c Phase 12 release candidate

`0.12.0-rc1` re-runs the automated half of §19 and records the human half as open. Two defects found
in the RC pass are fixed (menu-level save-failure reporting, stale build caption) and the tab-close
gap is a `beforeunload` warning rather than an autosave, and `0.12.7-rc8` makes that warning count a
reached checkpoint and a deleted slot — the two cases where it used to stay silent. Brand assets are palette-only SVGs,
registered 1:1. `0.12.8-rc9` measures the interface instead of eyeballing it: every text/surface pair in
`theme.css` is held to WCAG AA by a test (the primary button measured 3.55:1 and was fixed — BUG-016), the
HUD labels carry their own scrim so a bright sky cannot wash them out (BUG-017), every font size follows
the 120 % UI scale (BUG-018), and "subtitle size Large readable at 1080p" is a pixel number — Large was
18.6 px and is 20.8 px, 25 px at 120 % (BUG-019). Key art is captured from the real build only — `npm run art:keyart` — never
composited. The gate (§23) stays open until external testers run the demo script; see
`docs/test-reports/PHASE-12.md`, `docs/KNOWN-ISSUES.md` and `docs/test-reports/BUGS.md`.

### 15.3 Memory & stability rules

No per-frame allocations in the game loop (preallocated vectors; pooled hit FX; pooled damage numbers); event listeners tracked and disposed in one place per module (listener leak test — §19.8); R3F frameloop `demand` when paused; textures disposed on zone unload (dispose test); JS heap ceiling graphed in dev overlay over 10-minute soak.

---

## 16. TESTING STRATEGY (summary — full plan in §19)

Three layers, matching the ₹0/solo constraint:

| Layer | What | Tool/How | When |
|---|---|---|---|
| L1 Unit | Pure logic: save migrations, mission evaluator, item rules, stamina/combat maths helpers, settings clamping | Vitest (in-repo, free) | Every commit touching logic |
| L2 Integration | Store ↔ runtime bridges: mission start→objective→reward→save round-trip; dialogue flag effects; inventory equip | Vitest with tiny harness | Each phase gate |
| L3 Manual playtest | Feel, cameras, combat timing, touch ergonomics, readability, perf overlay readings | Scripted checklist per §19 + fresh-eyes session (honest: the developer's feel is biased — schedule one external tester at Phase 8 and one at Phase 12) | Every phase + weekly |

**Reporting rule:** every test run ends with a 10-line report in `docs/test-reports/` (date, build hash, checklist items passed/failed, perf numbers, known limitations). Bugs get IDs `BUG-###` in the same folder. No "looks fine" without the report.

---

## 17. DEVELOPMENT PLAN (expanded, 12 phases / 90 days)

Assumes ~6 focused hours/day, solo. Every task is sized for ≤1 day. Each phase ends with: working build → checklist run → report → **gate**. If a gate fails, next phase does not start until it passes (or the cut list §17.5 is invoked).

### Phase 1 — Foundation (Days 1–7)

| Task | Deliverable | Verify |
|---|---|---|
| 1.1 Repo + Vite + React + TS + ESLint/Prettier + folder tree (§13.7) | Repo boots | `npm run dev` clean console |
| 1.2 R3F canvas with error boundary + pause-safe frameloop | Grey room scene | 60 fps empty scene |
| 1.3 Asset loader + manifest + zone bundle stub + progress API (for §8.10 real progress) | Loader with placeholder assets | Progress bar shows real fractions |
| 1.4 Dev overlay v1 (fps, draw calls, tris, heap) | Toggle key | Numbers move as expected |
| 1.5 Tuning.json + content schema validator (DEV hard-fail) | Validator + 1 sample of each schema | Boots with invalid file → clear error |
| **1.G** | **Gate:** empty-but-loaded town box renders, overlay live, validator live, loader progress honest | |

### Phase 2 — Player & camera (Days 8–14)

| Task | Deliverable |
|---|---|
| 2.1 Capsule + kinematic character controller (Rapier) with §13.4 params in tuning |
| 2.2 Locomotion animation state machine + blending (capsule-man placeholder until Phase 3 art) |
| 2.3 Camera rig (§13.5) with collision spherecast |
| 2.4 Input map + rebind-ready action system; touch joystick stub |
| 2.5 Movement test range (slopes, stairs, gap) scene |
| **2.G** | **Gate:** move/jump/sprint feel sheet signed off with numbers in report (±10% of §13.4 values measured), camera never clips through test wall |

### Phase 3 — Character presence (Days 15–21)

| Task | Deliverable |
|---|---|
| 3.1 Aarav blockout mesh + rig + 17-clip slice set (hand-keyed; Blender) — placeholder-quality but complete |
| 3.2 Mesh + skinned animations live in engine; anim budget check (≤30 k) |
| 3.3 NPC #1 (Bhuvan) as rig-sharing model; NPC look-at layer |
| 3.4 Foot IK off / ground sliding fix pass; surface tag footsteps wired |
| **3.G** | **Gate:** blend tree clean in motion review video; foot sliding ≤ small tolerance at run; perf overlay unchanged vs P2 |

### Phase 4 — World: Vayunagar splinter (Days 22–28)

| Task | Deliverable |
|---|---|
| 4.1 Terrain valley blockout (hamlet→path→gate→town→riverfront→shrine inlet) with landmarks per §10.2 |
| 4.2 Town kit v1 (§10.5) assembled: gate, market (2 streets), residential edge, dock |
| 4.3 Colliders + navigation sanity (no stuck spots found in 5 agent walkthroughs) |
| 4.4 Zone bundles + transitions; budget check vs §15.1 |
| 4.5 Day/night scripted states wired to checkpoints (dawn/dusk presets only) |
| **4.G** | **Gate:** full path walk (hamlet→shrine) playable on PC; draw calls/tris within 80% of budget; zero falling-through-floor incidents in 10 attempts |

### Phase 5 — Combat (Days 29–35)

| Task | Deliverable |
|---|---|
| 5.1 Player combat FSM + frame data (§7.3) + input buffer windows |
| 5.2 Hit detection (capsule sweeps, hit-ID dedupe), damage numbers, hit stop, sparks |
| 5.3 Scavenger + Initiate base behaviour (Phase 6 extends AI) |
| 5.4 Player damage, i-frames, "winded" state; health/stamina regen rules |
| 5.5 Combat arena test scene with dummy + 1v2 encounter |
| **5.G** | **Gate:** 10-point combat checklist (§19.3) passes; hit-stop and dodge frame windows verified with recorded 30 fps captures (count frames in tool) |

### Phase 6 — AI & NPCs (Days 36–42)

| Task | Deliverable |
|---|---|
| 6.1 Full enemy FSM (§7.4) + perception + group alert + aggro cap |
| 6.2 NPC registry + world NPCs placed (6–8) with idle/walk/observe/react |
| 6.3 Dialogue runtime + data trees (§8.7) incl. conditions/flags |
| 6.4 **Android first boot on real device** — smoke test: menu + walk 2 minutes; record overlay numbers into report |
| **6.G** | **Gate:** enemies never attack from off-screen windups unreadably (playtest rule), dialogue with 3 NPCs runs, Android smoke passes or device gap documented |

### Phase 7 — Missions (Days 43–49)

| Task | Deliverable |
|---|---|
| 7.1 Mission runtime (evaluator, objective states, rewards, persistence) + tests |
| 7.2 M1, M2, M3 data complete (§7.7) incl. all referenced dialogue/locations |
| 7.3 Checkpoint/respawn system + Game Over flow (§8.11) |
| 7.4 Tracker integration (§8.3) with distances |
| **7.G** | **Gate:** all 3 missions completable start-to-finish in one session; rewards granted exactly once (verified by save diff); no soft-locks found in 3 guided runs |

### Phase 8 — UI shell (Days 50–56)

| Task | Deliverable |
|---|---|
| 8.1 Design tokens + component kit (buttons, panels, dialogs, toasts) |
| 8.2 Main menu (+3D backdrop), loading, credits, exit handling per platform |
| 8.3 Pause, missions, inventory, map screens with real data |
| 8.4 Settings all tabs + persistence + apply-live semantics (§8.9) |
| 8.5 Save/Load UI + confirmations; **fresh-eyes playtest #1** (external person or documented failure of finding one) |
| **8.G** | **Gate:** §19.5 UI checklist passes on 1920×1080, 1366×768, 915×412 (mobile landscape), safe areas ok; real loading progress verified by throttled network |

### Phase 9 — Audio & polish (Days 57–63)

| Task | Deliverable |
|---|---|
| 9.1 Audio system (buses, ducking, zone ambience crossfade) + settings wiring |
| 9.2 Load the §11.2 slice content set, all registered (§11.4) |
| 9.3 Music layers + combat stinger transitions |
| 9.4 Visual polish: vignette/tints per checkpoint time, Aether glow pass, VFX pool caps |
| 9.5 Accessibility pass: all 6 commitments from §2.3 verified |
| **9.G** | **Gate:** credits auto-generated from asset register match files 1:1; ducking verified during dialogue; reduced-motion mode kills all shakes/slides |

### Phase 10 — PC optimization (Days 64–70)

| Task | Deliverable |
|---|---|
| 10.1 Profile all 3 zones; fix top 10 costs (draw calls, materials, overdraw) |
| 10.2 Quality presets actually change the §15.1 knobs; Auto-benchmark path |
| 10.3 30-min soak test: heap graph flat-ish, no listener growth, no texture re-load (tests §19.8) |
| 10.4 Build a shareable web build folder + run instructions |
| **10.G** | **Gate:** meets §15.1 PC minimum tier on the actual dev laptop; soak report attached |

### Phase 11 — Android (Days 71–77)

| Task | Deliverable |
|---|---|
| 11.1 Touch layout final (§8.3) + ergonomics test (one-handed camera reach, button gaps) |
| 11.2 Low tier profile on device; render scale/DPR caps; resolve top 5 mobile perf costs |
| 11.3 Wrapper packaging (license-checked tool at adoption); app icons/splash from palette |
| 11.4 Device test matrix recorded (at least: the one real device + 2 browser emulations — labelled honestly as emulation) |
| **11.G** | **Gate:** ≥27 fps median in market zone, ≤700 MB memory, touch combat completable for M1–M3, or documented explicit decision to ship PC-first with Android beta flagged — **decided 2026-12-13 by the owner: PC-first shipping target, Android flagged beta.** The decision uses the gate's own alternative, not numbers that were never taken (§23.10). Record: `docs/test-reports/PHASE-11.md` |

### Phase 12 — Release candidate (Days 78–90)

| Task | Deliverable |
|---|---|
| 12.1 Full regression: §19 all sections re-run on RC build |
| 12.2 Bug triage to zero critical/high; mediums documented |
| 12.3 Branding pass: logo lock-up, key art screenshot set (in-game, no fakes), title/credits |
| 12.4 README + run guide + known-issues doc + demo script for testers |
| 12.5 Demo prep: 20-minute tester script, feedback form (5 questions), telemetry-free by design |
| **12.G** | **Gate = §23 success criteria** (see final list); publish RC to 3–5 external testers with the script |

### 17.5 Scope control — the pre-approved cut list (in order)

When a phase gate is at risk, cut from the **bottom up**, and record the cut as an amendment (issue `AMD-##`):

1. Shard #4 and #5 (collectible count 5 → 3).
2. Climb verb (drop entirely; gaps only).
3. Mini-map → static compass + POI card (map screen remains).
4. M3 boat transition → simple fade-to-dock (no ride).
5. Post-FX tier (High tier = shadows + AA only).
6. Second enemy archetype (Initiate) → reuse Scavenger with different palette/stats.
7. Android RC → Android beta flag; PC-first ship.
8. Character preview orbit in inventory → static render.

**Never cut:** save integrity paths, input buffering, hit-stop feedback, confirmation dialogs, asset register discipline, the three missions' completability, accessibility commitments §2.3.

### 17.6 Definition of a "day's task"

≤6 focused hours; has acceptance criteria written before work starts; touches one system area; ends in a commit + one-line report. If a task grows past a day mid-way, split and re-log it — never carry a "90% done for a week" task (that's how solo projects die).

### 17.7 Weekly rhythm

Mon: plan + risk check (10 min) · Tue–Thu: build · Fri: gate-adjacent testing + report · Sat: art/audio/assets batch (breathing room task) · Sun: rest or buffer for overrun. Buffer is already inside the 90 (weeks of 6 days).

---

## 18. SCOPE CONTROL & CHANGE MANAGEMENT

1. **Change request** for any addition not in this document: one paragraph (what, why, cost estimate in days, what it displaces). Nothing enters silently — including "it's just a small feature". 
2. **No v2.0 feature may delay a phase gate** unless it replaces equal scope (AMD logged).
3. **Feature freeze** at Phase 12 start: only bug fixes, no new mechanics; polish = tuning values only.
4. **Honesty clause:** any unfinished feature at RC is either removed from the UI entirely or clearly labelled "Not available in this build" — never a dead button.
5. **Post-slice backlog is not the slice.** The "future" lists (§22) are aspirational and explicitly not to be started during the 90 days.

---

## 19. TEST PLAN (expanded)

### 19.1 Character movement
WASD/joystick 8-direction sanity; sprint speed ≈ 7.2 ±0.3 m/s measured over 3 s; jump height ≈ 1.05 m ±5%; no permanent fall states (5 mins of random jumps incl. off ledges); wall pass-through fuzz on town kit corners (50 attempts); camera through-wall = 0 in the camera torture corridor; sliding on 45° slope works, 46° blocks.

### 19.2 Camera
Speed whip returns without overshoot; lock-on framing keeps both entities on screen in 10 scrap tests; camera never dips below 0.4 m over ground; reduced-motion removes shake but keeps framing.

### 19.3 Combat (10-point checklist)
1) Input works on all bindings · 2) damage only in active windows (frame-counted from capture) · 3) block negates damage, costs stamina · 4) dodge i-frames exactly frames 3–12 · 5) stamina denial shows "winded" + no attack + clear feedback · 6) 3-hit stagger lock prevention (hidden composure rule) · 7) enemy teaches: windup ≥18 f readable from camera default · 8) health clamps \[0, max\] everywhere · 9) death → checkpoint with correct world state · 10) XP granted once per enemy (save-diffed).

### 19.4 AI
Patrol route holds 20 min without stuck (agent walkthrough video); detection via cone + hearing as specced (tuned in range test); group alert radius 15 m; aggro cap 4; retreat at ≤25% once per fight; return-to-patrol refills only out of combat; no attack started >2 m outside melee reach visually.

### 19.5 Missions
M1–M3: start conditions, objective progression, exactly-once rewards, save/load mid-mission (load → objective resumes), failure/abandon paths, dusk window re-trigger, "runner hint" after 90 s idle, ledger/dialogue flags persist across save/load.

### 19.6 UI (per screen)
Every button does what its label says (tabled evidence in report); Continue disabled without save; confirmations on all 5 destructive paths (§8.12); touch targets ≥48 px measured on device screenshot grid; no overlap at 4 test resolutions; dialogue unreachable-trap test (exit always visible); settings apply-live + persist across reload; unsupported settings hidden not disabled.

### 19.7 Save integrity
5-slot corruption script: truncate JSON, flip a byte (checksum), set unknown future version, remove a mission id, move player out of bounds → each yields a defined, non-crashing outcome (§12.2); migration dry-run from v1 schema test file; save size ≤256 KB.

### 19.8 Performance & leaks
30-min soak per zone: heap growth ≤15% and non-monotonic; listener count stable (dev overlay counter); no duplicate asset loads (loader cache counter); frame time p95 within target tier; Android thermal note (10-min play, measure once, record honestly).

### 19.9 Audio
All sliders affect the right bus; dialogue ducks music −6 dB; ambience crossfades at zone borders without clicks; missing-file fallback logs error but continues silent.

### 19.10 Accessibility
Keyboard-only full menu run; 120% UI scale no clipping; subtitle size Large readable at 1080p; contrast check of HUD over brightest scene (screenshot overlay); reduced motion matrix (§2.3) each verified.

---

## 20. AI-ASSISTED DEVELOPMENT RULES (expanded)

### 20.1 Division of labour

| AI may | AI may not |
|---|---|
| Draft code, tests, docs, data files, and localisation keys | Invent requirements, world facts, or unfinished scope |
| Refactor within one module with tests passing before/after | Replace architecture without an ADR (architecture decision record, one page in `docs/adr/`) |
| Suggest perf fixes with evidence from the overlay | Add licensed assets or copy code without licence verification |
| Generate placeholder art/music clearly labelled PLACEHOLDER in the register | Mark tasks done, or claim "tested" without a report line |
| Write commit messages & phase reports for human review | Delete working features without the cut-list rule (§17.5) |

### 20.2 Per-task protocol (the AI checklist)

1. Read the GDD sections cited in the task. 2) Inspect current code & tests. 3) Write acceptance criteria. 4) List dependencies. 5) Implement in the smallest safe change. 6) Run L1/L2 tests + relevant manual check. 7) Report: files changed, tests run, perf delta, known limitations. 8) Update docs/data register. *(A task that skips 7 or 8 is not done.)*

### 20.3 Prompt discipline for the developer

Good task example: "Implement §7.3 heavy attack: frame data from tuning.json, stamina cost 18, cancel window after active frames; add hit pause 5 f; write unit test for stamina denial; update phase report table." Bad task: "make combat better." Keep tasks atomic; paste the relevant GDD section + the current file into the prompt; demand the §20.2 report format; never accept unverifiable claims.

---

## 21. DEFINITION OF DONE (per feature) — operationalised

A feature is Done only if **all** boxes pass:

- [ ] Acceptance criteria written before work and met
- [ ] Works in the actual running game (not only in tests/isolated scene)
- [ ] L1/L2 tests added or updated; manual checklist row added
- [ ] No regressions: phase smoke list re-run green
- [ ] Works on the intended inputs (KBM now; touch if Phase ≥8, by §2.3 target sizes)
- [ ] Zero known critical bugs; others listed in report with severity
- [ ] Perf overlay reading recorded (if it touches render/AI)
- [ ] Docs updated: GDD amendment (if design changed), asset register (if assets), test report

---

## 22. POST-SLICE ROADMAP (indicative only — not commitments)

| Priority | Item | Prerequisite |
|---|---|---|
| P1 | Demo polish: 1 extra side mission, day/night dynamic-lite, climb (if cut), gamepad map | RC feedback |
| P1 | Demo tester round 2 + tuning pass on combat numbers | P1 above |
| P2 | Chapter 2 full content (investigation), market economy sink for coins | Story bible expansion |
| P2 | Aether ability 1 (the slice's shard promise honored) | Combat systems stable |
| P3 | Region 2/5 splinters (forest, Neelvan valley) | Streaming learnings from slice |
| P3 | Android store round (perf certification, listings) | Android matrix green |
| P4 | Cloud saves & accounts (backend time-boxed; only with auth story) | Player demand evidence |
| P4 | Multiplayer research spike (1 page maximum, no production promises) | Never before P3 done |

Horse riding, advanced NPC schedules, weather systems and multi-weapon trees remain **vision** items; they exist here so the architecture keeps doors open, not to create expectation.

## 23. SUCCESS CRITERIA (operational definitions for the RC)

1. **Player can enter the game:** cold launch → menu → New Game → gameplay input within 12 s on dev laptop.
2. **Explore first region:** hamlet→gate→market→riverfront→shrine walkable, each zone ≥budget-compliant on dev machine.
3. **Movement feels responsive:** measured sprint/jump/camera values within ±10% of §13.4; zero input "eaten" in the buffering test; external tester phrased rating ≥4/5 ("responsive").
4. **Combat reliable:** §19.3 10/10; 20 consecutive fights without a single soft-lock or state-stuck enemy.
5. **NPC interaction works:** all slice NPCs talk, flags persist across save/load; no dialogue trap.
6. **Three missions completable:** 3/3 guided runs clean; 1/1 unguided run completes M1 in ≤15 min without a game-breaking stall.
7. **Progress saves:** 5/5 save-integrity scripts behaved; manual save/load preserves all §12.1 items exactly.
8. **Runs acceptably on target hardware:** §15.1 minimum tier on the actual dev laptop (report attached) and on the actual Android device if present.
9. **PC build testable externally:** shareable build + README + tester script + known-issues page exist and one external person completes the prologue unaided.
10. **Android build testable:** ≥27 fps median and full mission playability on the real device, **or** an explicit, documented PC-first decision with the Android gap listed (honesty over false green).

## 24. RISK REGISTER

| # | Risk | Likelihood | Impact | Mitigation | Trigger to act |
|---|---|---|---|---|---|
| R1 | Solo + AI scope creep | High | High | Cut list §17.5, change requests §18, one-day tasks | Any task >2 days |
| R2 | Web-stack perf ceiling on Android | High | High | Early device boot at Phase 6; budgets §15.1; render-scale-first approach | <25 fps at P6 smoke |
| R3 | Animation quality/time cost | Medium | High | 17-clip slice set only; blockout→polish; mocap out of scope | Phase 3 slipping >3 days |
| R4 | Combat feel fails ("floaty") | Medium | High | Fixed 30 Hz logic, frame data discipline, hit stop, early feel sheet at P5 | 3 testers say "floaty" |
| R5 | Asset licensing audit fail | Low | Critical | Register-in-same-commit rule; auto-credits build step | Any unregistered file found |
| R6 | Save corruption / migration bugs | Medium | High | Versioning + checksum + 5-script integrity test every phase | Any load failure in testing |
| R7 | Burnout / life interruptions | Medium | High | 6-day weeks, buffer in plan, cut list ready, no crunch culture even solo | Two missed weeklies |
| R8 | Cultural sensitivity misstep | Low | High | §3.7 rules + external read before any public marketing | Before public posts |
| R9 | Story content outpaces systems (or reverse) | Medium | Medium | Slice missions fixed at 3; narrative bible drafted at Phase 6 not before | M2 writing >2 days |
| R10 | Android packaging blocked by tool licensing | Low | Medium | Verify wrapper licence at Phase 11 start; PC-first fallback documented | Licence not confirmed ≥CC-friendly |

## 25. GLOSSARY & CONVENTIONS

**World:** Avaranya (fictional land) · Aether (ancient energy) · The Stillness (catastrophe era) · Ashen Circle (cult) · Vayunagar Council (town government) · Kerasi (home hamlet) · Dhandak (forest path) · sunken shrine (M3 islet).
**Design:** Vertical slice · Phase gate · Cut list · Frame data (windup/active/recovery in 30 Hz ticks) · Ticks vs frames · I-frames · Hit stop · Buffering · Winded (stamina denial state) · Composure (anti-stagger-lock counter) · POI · Bark (one-line NPC voice event) · Toon-tint (palette recolour) · Kit (modular asset set) · Zone bundle · ADR (architecture decision record) · AMD (design amendment) · TUNE (adjustable value) · PLACEHOLDER (decision pending).
**Naming conventions:** Missions `M##` (main M1–M3, side S##) · NPCs `NPC_<ROLE>` · Items `ITM_<CAT>_##` · Locations `POI_<NAME>` · Flags `flag_<mission>_<beat>` · Bugs `BUG-###` · Amendments `AMD-##` · ADRs `ADR-##`.

## 26. APPENDICES

### Appendix A — ASCII wireframes (desktop, 16:9)

**Main menu**

```
+--------------------------------------------------------------+
| [LOGO  Bharatverse]                                          |
|                                                              |
|  ┌────────────┐                       (slow 3D scene:         |
|  │  Continue  │ ◄ dimmed if no save    river gate at dusk,    |
|  ├────────────┤                        Aarav silhouette,      |
|  │  New Game  │                        drifting camera)       |
|  ├────────────┤                                              |
|  │  Load Game │                                              |
|  ├────────────┤                                              |
|  │  Settings  │                                              |
|  ├────────────┤                                              |
|  │  Credits   │                                              |
|  ├────────────┤                                              |
|  │  Exit*     │  *hidden on web builds (honest platform UI)  |
|  └────────────┘                                              |
|  v0.12.9-rc10 · build a1b2c3                        © 2026   |
+--------------------------------------------------------------+
```

**Gameplay HUD**

```
+--------------------------------------------------------------+
| (Lv2 ◔XP)  ████████░░ 86   (health, ghost fill)              |
|            ██████░░░░ 58   (stamina)     [N] ◐ 160px minimap |
|            [Winded]                       ◇ Mission diamond  |
|                                           ~120 m             |
|                                 ┌ MISSION ─────────────┐     |
|                                 │ The Sealed Letter    │     |
|  (E) Talk — Viraj  ◄ world-     │ ✓ Reach river gate   │     |
|      anchored prompt pill       │ ▸ Speak to Viraj     │     |
|                                 │ (collapse chevron)   │     |
|                                 └──────────────────────┘     |
|  [touch: joystick L]             [touch R: ⚔ 🛡 ⤓ ✋ ⤒]      |
+--------------------------------------------------------------+
```

**Dialogue**

```
+--------------------------------------------------------------+
| world dimmed (not paused)                                     |
|                                                               |
|  ( portrait )  CAPTAIN VIRAJ                                  |
|                "The gate opens for people I vouch for.        |
|                 Today, that's you. Don't make me regret       |
|                 the paperwork."                     ▸ Continue|
|  ┌─ options ─────────────────────────────┐                    |
|  │ > I carry a letter for you.            │                   |
|  │ > Who is the Ashen Circle?    (locked) │  [Step away ✕]    |
|  └────────────────────────────────────────┘                   |
+--------------------------------------------------------------+
```

**Inventory**

```
+--------------------------------------------------------------+
| INVENTORY                                            [Close] |
| ┌ character preview ┐ ┌ tabs: All | Weapons | Equip | Quest ┐ |
| │                    │ │ ┌──┐┌──┐┌──┐┌──┐┌──┐             │ |
| │   (orbit Aarav)    │ │ │⚔ ││▣ ││◈3││✉ ││  │  5×4 grid   │ |
| │                    │ │ └──┘└──┘└──┘└──┘└──┘             │ |
| │ stats: HP/STA/Lv   │ └────────────────────────────────────┘ |
| └────────────────────┘ ┌ item detail ────────────────────┐    |
|                        │ Aether Fragment  [Rare]    ×3   │    |
|                        │ "It hums near the living."     │    |
|                        │ [Use — disabled: no power yet] │    |
|                        └────────────────────────────────┘    |
+--------------------------------------------------------------+
```

### Appendix B — Mission data schema (missions/m02.json sample)

```json
{
  "id": "M2",
  "title": "Secrets of the Market",
  "category": "main",
  "giver": "NPC_CAPTAIN_VIRAJ",
  "startCondition": { "all": [ { "flag": "m1_complete" }, { "timeOfDay": "dusk" } ] },
  "objectives": [
    { "id": "O1", "text": "Meet the contact at Vasanti's stall", "type": "talk", "target": "NPC_DHANRAJ",
      "completeWhen": { "flag": "dharnaj_met" } },
    { "id": "O2", "text": "Search the alley behind the stall", "type": "interactCount", "target": "POI_ALLEY_SPOTS",
      "count": 3, "completeWhen": { "item": "ITM_LEDGER_01", "min": 1 } },
    { "id": "O3", "text": "Return to Captain Viraj", "type": "talk", "target": "NPC_CAPTAIN_VIRAJ",
      "completeWhen": { "flag": "m2_delivered" } }
  ],
  "optional": [ { "id": "S1", "text": "Press Dhanraj harder", "xp": 20, "flag": "dharnaj_pressed" } ],
  "failCondition": null,
  "rewards": { "xp": 140, "coins": 60, "items": ["ITM_FAVOUR_DHANRAJ"], "unlock": ["M3"] },
  "prerequisites": ["M1"],
  "npcs": ["NPC_CAPTAIN_VIRAJ", "NPC_DHANRAJ"],
  "location": "POI_MARKET",
  "designNote": "All 3 alley spots within 6 m; correct crate hinted by fresh rope prop-set, never glowing."
}
```

### Appendix C — Save schema v1 (top level)

```json
{
  "saveVersion": 1,
  "checksum": "fnv1a:9f31c2aa",
  "createdAt": "2026-12-13T09:14:00Z",
  "playtimeSec": 4321,
  "chapter": "CH1",
  "player": { "pos": [12.4, 0.02, -88.1], "rotY": 1.57, "hp": 86, "hpMax": 110, "stamina": 58,
              "level": 2, "xp": 134, "xpToNext": 150, "coins": 60 },
  "inventory": [ { "id": "ITM_SWORD_01", "qty": 1, "equipped": true },
                 { "id": "ITM_SHARD_01", "qty": 3 } ],
  "missions": { "completed": ["M1"], "active": ["M2"], "objectives": { "M2": ["O1"] } },
  "locationsDiscovered": ["POI_KERASI", "POI_GATE", "POI_MARKET"],
  "flags": { "prologue_done": true, "m1_complete": true, "dharnaj_met": true, "scene_flags": { "ridge_seen": true } },
  "settings": { "quality": "auto", "master": 0.8, "music": 0.7, "sfx": 0.8, "ambience": 0.65,
                "subtitleSize": "M", "uiScale": 1.0, "reducedMotion": false, "screenShake": true,
                "invertY": false, "sensitivity": 1.0, "assistMode": false },
  "checkpoint": { "id": "CP_M2_START", "respawnPos": [2.0, 0.0, -120.5] }
}
```

Rules: settings live in the save **and** an app-level store (app store wins on boot; save's copy only affects players who copy saves between machines — documented); `flags` is append-only within a version; every migration adds fields with defaults, never renames silently.

### Appendix D — Sample data entries

**NPC registry entry**

```json
{ "id": "NPC_CAPTAIN_VIRAJ", "name": "Captain Viraj", "model": "chr_viraj",
  "position": [41.2, 0.0, -118.0], "anchorFacing": 180,
  "behaviours": ["idle", "observe", "talk"], "interactRadius": 2.5,
  "dialogue": "dlg_viraj_root", "flagsRead": ["m1_started"], "flagsWrite": ["m1_gate_talked"],
  "barks": { "combatNearby": "BARK_VIRAJ_ALERT", "idle": ["BARK_VIRAJ_IDLE_01"] } }
```

**Item entry**

```json
{ "id": "ITM_SWORD_01", "name": "Traveler's Sword", "category": "weapon", "rarity": "common",
  "icon": "icons/sword_01.png", "stack": 1, "usable": "equip",
  "stats": { "lightDamageBonus": 0, "reach": 2.1 }, "dropable": true,
  "description": "Bhuvan's spare blade. Balanced well enough — its previous owner liked to argue." }
```

**Location entry**

```json
{ "id": "POI_MARKET", "name": "Market Square", "zone": "Z2_TOWN",
  "discoveryXp": 25, "mapIcon": "dot_market", "bounds": [[10,-140],[80,-90]], "secret": false }
```

**Tuning entry (tuning.json excerpt)**

```json
{ "player": { "walkSpeed": 2.2, "runSpeed": 4.5, "sprintSpeed": 7.2, "jumpVelocity": 4.6, "gravity": -18 },
  "combat": { "light1": { "windup": 6, "active": 4, "recovery": 12, "damage": 10, "stamina": 8 } },
  "inputBufferFrames": 15, "hitStopLight": 3, "hitStopHeavy": 5 }
```

### Appendix E — First 72 hours: exact starter schedule (no ambiguity)

| Day 1 (6 h) | Day 2 (6 h) | Day 3 (6 h) |
|---|---|---|
| 2h: repo, Vite+React+TS, folders, ESLint, commit 1 | 3h: capsule + Rapier character controller with tuning.json params | 3h: camera rig + collision spherecast + feel test sheet |
| 2h: R3F canvas, error boundary, frameloop pause | 2h: locomotion state machine on capsule-man placeholder | 2h: input action map (KBM + touch joystick stub) |
| 1.5h: asset manifest + loader stub + progress API | 1h: movement test range (slopes, stairs, gap) | 1h: write Phase-2 feel measurements into report template |
| 0.5h: commit, phase report line | — | End of day: gate-2 prereq dry run recorded |

Rule: end Day 3 with a 30-second screen capture of capsule-man running and jumping in the test range — that is the first "it's real" moment and the start of the feel-iteration loop.

### Appendix F — Master checklist index (one line per gate)

P1 loaded box + overlay + validator · P2 feel sheet signed · P3 motion review clean · P4 path walk within budget · P5 combat 10/10 · P6 Android smoke + dialogue trio · P7 three missions clean · P8 UI matrix + fresh eyes · P9 audio/accessibility matrix · P10 PC tiers + soak · P11 device fps ≥27 or documented PC-first · P12 §23 all green.

---

**Document status:** Master GDD v2.0 — living document. Section IDs are stable; changes are logged as amendments (AMD-##) at the next phase gate.
**Next documents (in build order):** 1) `STORY_BIBLE.md` (chapter 1–2 detail, dialogue voice guide) — due Phase 6 · 2) `ASSET_LICENSES.md` register (started Phase 1, rows added same-commit) — living · 3) `adr/ADR-001-web-stack.md` + `ADR-002-zone-streaming.md` — due Phase 1 · 4) `TEST_SCRIPTS.md` (checklist exports from §19) — due Phase 5 · 5) `PITCH_ONE_PAGER.md` (public-facing, after trademark check) — post-RC.

---

*End of document. Version 2.0 — 13 December 2026.*
