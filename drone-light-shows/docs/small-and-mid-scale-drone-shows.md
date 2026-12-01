# Small- and Mid-Scale Light Drone Shows (2015–2026)

Background research: documented deployments, economics, and modular
fleet architecture — rewritten and verified from the source survey.

**Source:** `small-and-mid-scale-drone-shows.pdf` in this folder (8 pages,
uploaded 2026-11-28). The PDF is the unedited original; this file is the
verified rewrite. The PDF reads like a compiled research survey (135
cited sources, mostly operator pages, vendor guides, and press). Its
tables are garbled in places where the PDF text extraction mangled the
layout — rows that could not be recovered are omitted and noted, never
guessed.

## How to read the status tags

- **[verified]** — checked against the primary source (the operator's own
  page, the FAA waiver itself, Guinness).
- **[corroborated]** — a second independent source agrees; the primary
  source was not opened.
- **[unverified]** — taken from the survey as claimed (single vendor,
  blog, or press source, not independently checked). Treat as a lead,
  not a fact, before it touches the site or a quote.
- **[corrected]** — the survey's wording was wrong or misleading; the
  correction is stated here.

## The three tiers

Commercial shows cluster into three practical fleet-size tiers, and the
constraint is rarely software capacity. The record for the most drones
airborne from a single computer is **22,580** (EHang, Hefei, 3 February
2026) [verified — Guinness World Records], and a separate 2026 show in
Dujiangyan flew **33,615** drones [corroborated — listed as a Guinness
record in May 2026; the survey frames it only as social-media reports,
which underplays it]. What actually limits a show is viewing distance,
GPS-denied indoor navigation, site buffer geometry, crew ratios, and
budget.

| Tier | Fleet | What it renders |
|---|---|---|
| Tier 1 | ≤ 100 drones (plus 8–10 theatrical) | Simple 2D shapes, short words, hearts, basic logos outdoors; individual kinetic light fixtures or costumed props indoors |
| Tier 2 | 101–200 drones | Crisp 2D logos, mascots, short phrases, early multi-scene transitions |
| Tier 3 | 201–500 drones (extended 501–1,000) | Detailed 3D figures, multi-act narratives, scannable aerial QR codes (viable at 300–400+ drones), hybrid pyro/water choreography |

Two patterns recur across the evidence. First, published counts almost
universally report **airborne** aircraft, while teams typically stage
**10–20% spare drones** on standby [unverified — operator guide]. A
"100-drone show" therefore needs ~110–120 units on site. Second,
hybrid productions itemize sub-fleets (Disneyland Paris's *Disney
Cascade of Lights*: 279 aerial + 100 water drones [unverified — park
guide]).

## Documented deployments

### Tier 1 — 100 drones or fewer

| Event | Operator / hardware | Count |
|---|---|---|
| Drone 100, Tornesch near Hamburg, Nov 2015 (reprised Linz Sept 2016, Vivid Sydney) | Intel & Ars Electronica Futurelab; "Spaxels" quadcopters; custom ground-control software | 100 airborne, Guinness-verified [verified — Ars Electronica / Guinness] |
| Cirque du Soleil: *Paramour*, Broadway, 2016 | Verity Studios; custom autonomous indoor drones with lampshade costumes | 8 flying nightly [corroborated — Verity case study] |
| Metallica WorldWired Tour ("Moth Into Flame"), 2017–2019 | Verity Studios & TAIT; Lucie micro drones (58 g), non-GPS positioning | 99, emerging from below a 13 m × 13 m stage [corroborated — Verity case study] |
| Skybrush in Action / CollMot showreel, Budapest, ca. 2021–2022 | CollMot Robotics; Skybrush open-source software | 100 [verified — skybrush.io project page] |
| Australasian Dance Collective: *Lucie in the Sky*, Brisbane & Hong Kong, 2023 | Verity Studios; Lucie micro drones, LTC/MIDI/Art-Net sync | 48, staggered takeoffs across a 25-minute segment [corroborated — Verity case study] |

Also named in the survey: Sky Elements' 100-drone residential Christmas
show and **50-drone stock Christmas animation** [verified — Sky Elements'
own Christmas page lists stock shows in **24, 50, and 160 drones**];
CollMot's 52-drone confined-arena flocking tests; Drone Stories'
100-drone indoor *Social Sacrifice* in Venice (no public date or video
link in the survey's sources).

### Tier 2 — 101 to 200 drones

| Event | Operator / hardware | Count |
|---|---|---|
| Pepsi Super Bowl LIII halftime, Atlanta, Feb 2019 | Intel; Shooting Star drones modified for indoor flight | 150 live overhead during Maroon 5's "She Will Be Loved" (indoor record at the time) [corroborated] |
| SPH Engineering 200-drone demo, Apr 2020 | SPH Drone Show Software & BaseMotion; **UVify IFO drones** | 200 flying simultaneously [corroborated — SPH case study] |
| Festa di San Giovanni, Turin, 2020 | Dronisos; Parrot-manufactured drones modified in France | 200 (2020 indoor world record) [corroborated — Dronisos] |
| Downtown Dallas Halloween show, ca. 2021 | Sky Elements; custom-built LED show drones | 150, forming a ~300 ft dancing skeleton [corroborated] |
| Disney D-Light, Disneyland Paris, Mar 2022 – Sept 2023 | Dronisos (Official Technology Provider); French-assembled Parrot-based drones | 200 nightly over Sleeping Beauty Castle; first daily Disney park drone show [corroborated] |
| Park City Olympic Park (ca. 2024) & Roswell UFO Festival (2025) | Open Sky Productions | 150 per show [unverified] |
| Harbor Days 2024 (city unspecified) | SPH Drone Show Software | 150 [unverified] |
| Eurovision Song Contest 2025, Switzerland (23 m × 21 m indoor flight space) | Verity Studios; Lucie micro drones + Mini Beams + Kedge units | 104 for Semi-Final 1 and the Grand Final opener [corroborated — Verity case study] |

The survey names further Tier 2 deployments (Verity's 170+ drone GCC
Games opening show, the Van Gogh Museum's 50th anniversary, a 150-guest
birthday, Drone Stories' 200-drone Samsung activation, Sky Elements'
200-drone municipal displays) without standalone video links. A block of
rows at the Tier 2/3 seam — Tavares (Florida), San Jose, a Goleta
(Independence Day) show, Dos Pueblos High School's 150-drone show — did
not survive the PDF extraction and is omitted here rather than guessed.

### Tier 3 — 201 to 500 drones (extended 501–1,000)

| Event | Operator / hardware | Count |
|---|---|---|
| Super Bowl LI halftime (Lady Gaga), Houston, Feb 2017 | Intel; Shooting Star drones | **300**, pre-taped ~a week earlier under a special FAA waiver (roof logistics + weather). Widely mislabelled as 500 — the survey itself flags this, and it is correct to flag it: a third-party re-upload and an agency blog say 500; Intel's own release, CBC, and PetaPixel say 300 [verified — Intel press release] |
| Super Bowl LVI fan show, Los Angeles, Feb 2022 | NFL / bluemedia | 500, forming 400 ft × 600 ft visuals [corroborated — CBS LA] |
| *Avengers: Power the Night*, Disneyland Paris, Jan 2023 – Jan 2024 | Dronisos | Up to 500 nightly, with ground/stage pyro, lasers [corroborated] |
| Sky Elements pyro drone debut, Texas test field, May 2024 | Sky Elements; FAA-approved pyro-equipped swarm drones | 300 carrying drone-mounted pyro payloads [unverified] |
| *Disney Cascade of Lights*, Disneyland Paris, Mar 2026 – present | Dronisos (aerial + AquaStage water systems) | 379 total: 279 aerial + 100 surface water drones [unverified — park guide] |
| Singapore National Day Parade 2026, Aug 2026 | Dronisos, with aerialists | 300, first-ever indoor drone show at the parade, claimed indoor record [unverified] |
| *Disney Dreams That Soar*, Disney Springs, May–Sept 2024 | Disney / AT&T (contractor unnamed in the survey's sources) | 800, two ~10-minute shows nightly, synced with MagicBand+ [corroborated] |

Also named: Intel's 500-drone Guinness record (Germany, Nov 2016) and
300-drone shows at Coachella and Singapore's 2017 National Day Parade;
Sky Elements' 250 (Las Vegas), 300 (Pittsburgh Pirates Marvel night),
400 (*Top Gun* home show), 500 (Guns N' Roses Hollywood announcement),
500 (Florida State Fair, Feb 2026), 600 (*Super Mario Bros.* Santa
Monica Pier), 1,000 (Super Bowl LVIII Las Vegas); Creative Skies' 300
(Rancho Santa Fe) and 600 (Pechanga July 4th); Drone Stories' 400 (Art
Basel Miami, F1 Las Vegas) and 600–1,000 (EDC, ACL, Central Park,
Burning Man); SPH/UVify's 1,000-drone Republic of Korea test flight.
These are the survey's claims, not independently checked.

## Use cases by tier

| Tier | Typical audience & viewing | Primary use cases |
|---|---|---|
| ≤ 100 | Intimate gatherings, indoor theatre/arena crowds, close courtyards (dozens to ~15,000 seats) | Broadway theatre (*Paramour*), contemporary dance, arena concert tours, STEM/R&D demos (10–20 drones), rooftop proposals, private weddings, small community events |
| 101–200 | Private events of 150+ guests up to municipal festivals, mid-sized stadiums, broadcast arenas | High-end weddings and milestone birthdays, corporate launches, museum anniversaries, mid-sized July 4th and Halloween civic shows, concert tours, daily theme-park pre-shows (*Disney D-Light*), televised broadcasts (Eurovision, Super Bowl LIII) |
| 201–500 (ext. 501–1,000) | Large public squares, beach crowds of 15,000+, state fairs, theme parks, city skylines (tens of thousands; visible 1–3+ km) | Major brand/film activations, Super Bowl fan festivals and halftime segments, nightly theme-park spectaculars, major music festivals, indoor stadium national celebrations |

Planners select the smallest fleet capable of rendering the brief's core
visuals clearly from the audience perimeter — fleet size follows pixel
density and viewing distance, not light output.

## Why smaller fleets are chosen over mega-swarms

Regulations, GPS-denied indoor physics, launch real estate, crew
minimums, and marginal economics all penalize unnecessary scale.

## Regulations and airspace (US) — checked against the actual waiver text

Baseline FAA Part 107, as it applies to a show:

- **§107.35 — one pilot, one aircraft.** By default a remote pilot may
  operate only one small UAS at a time. A swarm needs a waiver of
  §107.35. [verified — the waiver text itself states the waived section]
- **§107.29 — night.** Night operations need anti-collision strobes
  visible for 3 statute miles, plus post-April 2021 night training.
  Show drones replace standard strobes with artistic RGBW LEDs, so the
  waiver package includes §107.29(a)(2) & (b) relief with alternate
  means of compliance. [verified — waiver text]
- **Remote ID (§89.105).** Relief from the broadcast requirement is
  bundled into the same waiver package — but only the *operating*
  provision. The production requirement (§89.515: UA produced after
  16 Sept 2022 must have Standard Remote ID) is **not** waived.
  [verified — waiver text, provision 15]
- **§107.51 — altitude.** Routine ceiling is 400 ft AGL; shows above
  that need a separate §107.51 altitude waiver. [corroborated — FAA
  Part 107 waivers page]
- **Airspace.** A waiver is not an airspace authorization (§107.41);
  LAANC may not be used for waivered operations — authorizations come
  from the FAA's Air Traffic Organization directly. [verified — waiver
  text]

What a real waiver actually says — Certificate of Waiver
**107W-2025-02110** (Cosmic Drone LLC, effective 2 July 2025 – 31 July
2029) and **107W-2026-00437** (Liquid Cat Drone Shows, effective 27
April 2026 – 30 April 2030), both read at faa.gov:

- Waived: §107.29(a)(2) & (b), §107.35, and §89.105 relief.
- **Fleet caps are set per waiver, not by rule:** Liquid Cat's waiver
  authorizes **up to 300 sUA** [verified — this is the waiver the
  survey cites]; Cosmic's authorizes **up to 600 sUA**. Both require
  redundant flight control and transmission systems.
- The waiver lasts **four years** in both cases.

### Crew planning — the survey's numbers, corrected

**[corrected]** The survey says "standard FAA waiver terms require 1
Visual Observer (VO) per 50 drones". That is what Drone Show Software's
guide says ("The FAA typically requires: 1 remote pilot in command, 1
visual observer per 50 drones"), and a second industry guide repeats
it — but it is **not** a fixed FAA rule. The ratio is set in each
waiver's special provisions, and issued waivers vary:

- **1 VO per 50 drones** — the planning figure in the Drone Show
  Software guide and the uasfeed guide. [corroborated — both guides]
- **1 VO per 100 sUA** — the actual term in waiver 107W-2025-02110
  (Cosmic Drone): "Visual Observers (VO/s) the number of which are
  scalable to the size of the Show (1 VOs per 100 sUA), positioned to
  properly monitor the UAS, airspace, Flight and Restricted Areas."
  [verified — waiver text, provision 10c]

Plan on the 1-per-50 figure (it is the conservative one, and the one
the guides quote), but know the waiver you are actually granted may
say 1 per 100 — read the special provisions, not the guide.

The crew minimum in a real waiver is bigger than "PIC + VOs". Waiver
107W-2025-02110, provision 10, requires each drone-light-show flight
crew to consist of **at least**:

1. **The remote PIC** — supervises the show, all personnel, all UAS.
2. **An additional crew member holding a Remote Pilot Certificate**
   — assists the PIC in all duties and must **concur with the PIC on
   the final show plan and the pre-flight checklist**. [verified — the
   survey's crew table omits this role]
3. **Visual Observers**, scaled to the show size (see above), positioned
   to monitor the UAS, the airspace, and the Flight and Restricted
   Areas, with direct communication to all flight crew.
4. **Perimeter / Restricted-Area personnel** monitoring for intrusion
   (the Restricted Area must be monitored by DLS personnel).

Plus, from the same waiver: the Responsible Person must notify the
local FSDO **at least 72 hours** in advance with the site plan (all
four zone boundaries, launch/recovery site, ground control station,
audience location, total sUA and VO counts); the PIC and the supporting
certified pilot must sign off a pre-flight checklist; all flight crew
must be trained to recognize and overcome visual illusions caused by
darkness and understand conditions that degrade night vision; new
formations, new drones, firmware updates, or new show parameters must
be tested and approved in a sterile environment before any public
performance; and the FAA may require a satisfactory demonstration under
its own surveillance.

**Planning figures (DSS-guide 1-per-50 rule, for budgeting — not a
regulation):**

| Fleet | VOs (1 per 50) | Minimum flight crew (PIC + 2nd certificated pilot + VOs) |
|---|---|---|
| 100 drones | 2 | 4, plus perimeter staff |
| 200 drones | 4 | 6, plus perimeter staff |
| 500 drones | 10 | 12, plus perimeter staff (~20 total crew was reported at Super Bowl LVI) |

At the 1-per-100 waiver term the same fleets need 1, 2, and 5 VOs.
Either way, crew scales directly with fleet count — another reason
small fleets are cheaper to run, beyond the hardware.

For first-time US operators the survey puts certification and waiver
review at **3–6 months**; the guides put waiver documentation at
**145–165 pages, $3,500–$5,000 to prepare, ~90 calendar days to
process**, with a four-year approval. [corroborated — uasfeed; the FAA
waivers page aims to decide within 90 days]. Operating inside a
pre-cleared 100- to 300-drone envelope reduces the permitting friction.

### EU / UK (as claimed in the survey — not checked)

Outdoor swarms fall under EASA's Specific Category (SORA) or UK CAA
CAP 722E operational authorization, with an observed demonstration
flight, a minimum 50 m crowd standoff beyond an emergency buffer at
least equal to the operational volume height, and 28-day advance CAA
notification; specialist consultancies are quoted at €2,950+ VAT per
SORA dossier. [unverified]

### Indoor non-GPS environments

Satellite navigation fails indoors, so indoor shows rely on proprietary
local positioning — Verity's **Kedge** units, Dronisos's radio
positioning, LiteBee's UWB stack — mounted to stage lighting trusses
and synced via LTC, MIDI, or Art-Net timecode. Operating outside
national airspace jurisdiction lets ultra-lightweight caged aircraft
(48 g High Great Fylo Mini, 58 g Verity Lucie) fly directly above
audiences and inside strict no-drone venues like Broadway theatres.
Tight ceilings (typically 6–15 m for Lucie shows), sub-20 cm indoor
spacing (Dronisos) versus 1.5–2.9 m outdoors, acoustic noise near
singers, and downwash make **48–300 aircraft the practical indoor
limit**. [unverified — operator claims]

## Launch footprint, buffer zones, and the four zones

Available ground area — rarely sky room — is the primary physical
bottleneck. Staggered wave launches allow ~1 m ground spacing;
simultaneous launches need ~2–3 m to prevent downwash collisions.
Published staging claims vary wildly (one vendor quotes a 45 × 45 ft
staging area for 200 drones; Drone Show Software's guideline is
50 × 50 m) — treat any single vendor's footprint as marketing until
measured against your own takeoff grid. [unverified — vendor claims]

The four zones in a real waiver (107W-2025-02110, provision 11),
**[verified]**:

1. **Flight Area** — contains the entire flight path, takeoff through
   landing.
2. **Normal (soft) geo-fence** — at least **5 ft from the outer edge of
   the Flight Area, plus 5 ft for every 100 ft of show altitude**.
   A violation triggers Return-to-Home or Land Now.
3. **Hard geo-fence** — immediately outside the soft fence. A violation
   triggers a kill command (motors off).
4. **Restricted Area** — from the hard fence to the security perimeter.
   No spectators; monitored for intrusion. Its width is set by a
   **free-fall formula**: the horizontal distance a UA travels if power
   is cut at the hard-geofence boundary, from maximum altitude,
   initial velocities, and tail-wind speeds, plus a safety factor —
   and it must grow by **at least 33 ft (10 m) for every 100 ft of show
   altitude**. That 10 m per 100 ft figure is the one in our own
   clearance brief and in `src/rules.ts`
   (`bufferMetersPerAltitudeMeters: 10/30.48`) — it is the Restricted
   Area rule, not the soft-fence rule; the two are separate and both
   apply.

**Planning figures from the survey's sources** (ShowPlotter matrix /
Drone Show Software guide — [unverified]):

| Parameter | 100 drones | 200 drones | 500 drones |
|---|---|---|---|
| Launch grid (1 m, staggered) | ~10 m × 10 m | ~14 m × 14 m | ~22 m × 22 m |
| Launch grid (2 m, simultaneous) | ~20 m × 20 m | ~28 m × 28 m (or 50 × 50 m at 2–3 m) | ~45 m × 45 m |
| Total site footprint (incl. buffer) | ~200–250 m diameter (at 100 m alt.) | ~200–300 m diameter (up to 350 × 350 m) | Half soccer-pitch grid + wide free-fall sterile buffer |
| Battery / power | ~200 LiPo packs (proportional estimate) | ~400 packs; ~120–180 kWh per show | ~1,000 packs (proportional estimate) |

For comparison, our own measured takeoff grids (3 m spacing): 60
drones → 21 × 21 m; 100 drones → 27 × 27 m; 180 drones → 39 × 36 m.
Our 3 m spacing is the conservative end of the survey's 2–3 m
simultaneous-launch band, and our closest-pair floor (1.5 m in the air)
sits inside its 1.5–2.9 m outdoor band.

## Commercial pricing

No independent audited price index exists for private drone-show
contracts. Everything below is vendor-published guides and industry
blogs — ranges, not quotes. [unverified except where tagged]

| Tier | Entry / floor (stock or low-complexity) | Typical custom / agency range |
|---|---|---|
| Tier 1 (50–100 drones) | $7,000–$15,000 (50–85 drones or stock 100-drone show) | $15,000–$30,000 (100-drone custom outdoor; up to $50,000 top-end). Verity indoor starts near $75,000; Dronisos indoor €7,500–€75,000; rush fees +20–40% |
| Tier 2 (101–200 drones) | $10,000–$25,000 (budget 120–200 drone packages) | $20,000–$70,000 (agency 200–300 tiers reach $90,000–$100,000+). Regional averages: Europe $42,034 (182 drones); North America $52,455 (218 drones) [corroborated — a second source puts the typical 218-drone North American show at ~$52,500] |
| Tier 3 (201–500 drones) | $25,000–$75,000 (300–500 drones via value-tier US providers) | $60,000–$150,000 (up to $200,000–$250,000 for complex 400–500 custom shows). Dronisos outdoor from €40,000–€250,000+; pyro payloads +$3,000–$15,000; TV broadcast rights +$2,000–$10,000 |

Fixed mobilization costs (crew travel $2,000–$10,000, FAA and local
permits $700–$5,500, ground stations, base choreography) spread across
more aircraft as fleets grow, so per-drone pricing falls from ~$250–300
at 100 units to ~$100–200 at 500–1,000 units. Anecdotal production
reports cite six-figure budgets ($100,000–$115,000) for bespoke
200-drone private events. A second, lower set of vendor-published
figures (Hire UAV Pro's 2026 guide) puts small shows (50–100 drones)
at $6,500–$12,500 and mid-range (100–300) at $10,000–$50,000 — the
spread between sources is itself the honest answer: get a quote, don't
quote a guide.

## How hardware packaging shapes standard show sizes

Shows cluster around rigid increments — 50, 100, 150, 200, 250, 300,
500 — because OEMs ship aircraft, cases, chargers, RF base stations,
and licences in standardized modular blocks. Buying in full module
multiples prevents stranded charging capacity and simplifies the
10–20% hot-spare buffer. [unverified — vendor claims]

| Platform | Packaging unit | Effect on standard sizes |
|---|---|---|
| Robota RoboGlow | 20 drones per 20-inch single-person carry cube; cable-free RoboDot RTK base + RoboShow | 100-drone show = 5 cases; 160–180 total units (8–9 cases) covers a 150-drone show with spares |
| SPH Engineering (DSS) | 20-drone turnkey starter kit (from $45,000 incl. RTK, Wi-Fi, chargers); free DSS Lite capped at 20 drones; Perpetual scales to 1,000+ | Standardizes 20-drone R&D/STEM builds and multiples of 20 |
| DroneBlocks | 10-drone packs (10–200 in 10-unit steps); second base station above 130 drones | Anchors educational/indoor kits in 10–100 blocks; a natural step at 130 |
| Vimdrones | 10-drone ready-to-fly package ($13,700); 20 batteries (2× fleet), 1 smart RTK base, 1 Wi-Fi/915 MHz rig | 10-drone increments for micro-operators |
| Firefly Drone Systems | 10-drone lightweight carbon-fibre carrier; smart charger charges 50 batteries in 75 min | Charging cycles align to multiples of 50 (100, 150, 200, 250, 300) |
| Verge Aero X7 | 50-drone starter bundle (foldable drones + training + Studio); <1 hr USB-C smart battery charging | Entry packages at 50–100, scaling in 50s (150, 200, 300) |
| **UVify IFO** | Starter DIY fleets benchmarked at 50 drones (**~$79,250 at $1,585/drone**) | Reinforces 50- and 100-drone capital steps [verified — The Drone Girl, 2025 figure; older pieces said ~$1,400/drone, so treat $1,585 as the current published benchmark, not a quote] |
| Damoda X1 & High Great | Damoda X1 vehicle dock: 8 drones; High Great MOQs 1,000 units (EMO Plus, $798/unit) & 2,100 units (EMO Mini, ~$685–750/unit) | Factory MOQs restrict direct OEM bulk buying to large producers; 10/20/50 kits serve small and mid-tier operators |

The interlock is the point: Firefly chargers service 50 batteries per
cycle, Verge and UVify entry packages step in 50s, Robota and SPH ship
in 20s, and the commonly cited waiver crew rule is 1 VO per 50
aircraft — so a 150-drone show aligns three charger banks, three VOs,
and eight to nine 20-drone cases (160–180 total aircraft, a 7–20%
spare margin). Scaling to 200, 300, or 500 is a step-function shift
across cases, charging banks, crew rosters, and buffers together.

## What this means for WhenWhere

Our fleet sits across Tier 1 and the bottom of Tier 2, which is where
the survey puts the commercial entry point — that is the right place to
be for a new operator, not a limitation to apologize for.

- **Fleet tiers.** Our formations: wine glass 60, hearts 80, rings 100,
  star 120, snowflake 130, finale 180 (workbench-only tree 70). The
  survey's "100 drones is the commercial minimum for simple logos and
  text" lines up with our own measured floor: short words need 50–100
  drones, and our opening fleet is 100.
- **Spares change the buy.** Published counts are airborne. With a
  10–20% spare margin, a 100-drone buy flies ~85–90 in the air. Our
  100-drone formations (rings) and 100-drone word moments need the full
  100 airborne — so the UVify 50/100 decision is really a choice
  between "50 owned, borrow or stage fewer" and "100 owned, ~85–90
  flyable with spares". Worth settling before the quote is accepted.
- **UVify pricing, benchmarked.** The published benchmark is ~$1,585
  per IFO (50-drone starter ~$79,250). Ricardo's promo is $1,395/IFO —
  below the published benchmark. The survey adds a financing note the
  vendor thread had not surfaced: UVify's Fleet Augmentation Bank
  lets owners borrow extra drones (reported $50 per five-day window,
  50-50 revenue split) instead of owning the whole fleet — a start at
  50 owned, borrow for bigger shows, is a real option. [corroborated —
  The Drone Girl / UVify coverage]
- **Christmas is a proven product line, not a novelty.** Sky Elements
  sells stock Christmas shows in 24, 50, and 160 drones. Our tree (70)
  and snowflake (130) sit between those stock tiers — a seasonal
  package with a tree, a snowflake, and word moments ("merry
  christmas") is a coherent offering, and the stock-show model (fixed
  formations, fixed price, no custom choreography) is the cheapest way
  to sell it.
- **Crew for our shows (DSS 1-per-50 planning figure).** 100 drones →
  PIC + second certificated pilot + 2 VOs + perimeter staff. 180
  (finale) → 4 VOs. If the granted waiver says 1 per 100, those halve
  — but budget the 1-per-50 crew. The second certificated pilot is a
  waiver requirement, not an optional extra.
- **Buffers already match.** Our preview's safety buffer
  (half the picture width + max height × 10 m per 100 ft) is the
  waiver's Restricted Area rule applied as a radius; our 3 m takeoff
  spacing and 1.5 m in-air floor sit inside the survey's outdoor bands
  (2–3 m simultaneous launch, 1.5–2.9 m in-air).
- **Ideas beyond our current fleet (not near-term).** Scannable aerial
  QR codes become viable at 300–400+ drones; hybrid pyro/water shows
  start at ~300; volumetric 3D figures and multi-act narratives are
  Tier 3 work. None of these is a 100-drone product. The survey's
  indoor numbers (8–99 micro-drones, sub-20 cm spacing, Kedge/UWB
  positioning) describe a different business from our outdoor Skybrush
  setup — background only.
- **Pricing copy.** The honest range for a 100-drone custom outdoor
  show across the survey's sources is roughly $7,000–$30,000, with
  top-end estimates to $50,000 — too wide to quote on the site. The
  survey's value for pricing is the cost-driver list (mobilization,
  permits, crew, choreography), not any single number.

## Sources

The full works-cited list (135 entries) is in the source PDF. The ones
checked for this rewrite:

- Guinness World Records — most multirotor/drones airborne
  simultaneously from a single computer (outdoors), 22,580, Hefei,
  3 Feb 2026.
- EHang — 22,580 GD4.0 drones at the CMG Spring Festival Gala, Feb 2026.
- Skybrush — CollMot Robotics showreel (100 drones),
  skybrush.io/projects/collmot-showreel-2022; Skybrush Live R6
  (100-drone Budapest show, Aug 2021).
- The Drone Girl — drone light show cost (2026) and UVify IFO pricing
  (~$1,585/drone, 50-drone starter $79,250+), 2025.
- Sky Elements — Christmas / holiday drone light shows (stock shows in
  24, 50, 160 drones); stock 50-drone Christmas animation video.
- FAA Certificate of Waiver 107W-2025-02110 (Cosmic Drone LLC),
  faa.gov/media/102921 — waived §§107.29, 107.35, §89.105; up to 600
  sUA; DLS flight crew (PIC + second certificated pilot + VOs at 1 per
  100 sUA); four zones; free-fall Restricted Area (+33 ft / 100 ft);
  FSDO 72-hour notification; four-year term.
- FAA Certificate of Waiver 107W-2026-00437 (Liquid Cat Drone Shows),
  faa.gov/media/113386 — up to 300 sUA.
- Drone Show Software — Complete Guide to Drone Show Regulations
  (droneshowsoftware.com) — "typically" 1 VO per 50 drones; waiver
  package contents.
- uasfeed — How Drone Light Shows Work (waiver documentation 145–165
  pages, $3,500–$5,000, ~90 days, four-year approval; 1 VO per 50).
- Intel — Lady Gaga Super Bowl LI halftime, 300 drones (press release).
- Verity Studios — Paramour, Metallica WorldWired Tour, Lucie in the
  Sky, Eurovision 2025 case studies.

## Verification log

- 2026-11-28 — Survey read; four spot-checks (Guinness 22,580; UVify
  $1,585; Sky Elements stock Christmas; CollMot Skybrush 100) all
  confirmed. Pricing averages corroborated by a second source.
- 2026-11-28 — Crew section checked against the actual waiver text:
  VO ratio corrected (1 per 50 is a guide figure; issued waivers vary,
  1 per 100 in 107W-2025-02110); second certificated pilot added;
  107W-2026-00437 confirmed at up to 300 sUA; free-fall buffer
  (+33 ft / 100 ft) confirmed from the waiver; soft-fence rule (+5 ft /
  100 ft) separated from the Restricted Area rule.
- Not verified: the full 135-source list, the EU/UK section, the indoor
  figures, the Tier 3 "also named" shows, and the pricing tables beyond
  the North America average. The [unverified] tags mark exactly what
  still needs a check before it is quoted anywhere.
