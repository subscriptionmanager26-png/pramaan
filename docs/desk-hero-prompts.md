# Desk hero prompts (editorial composite)

**Automation:** every new desk note must ship with `desk-drafts/{slug}.jpg` (see `desk-brief.md` ship path step 5). `npm run desk:publish` uploads it to Supabase Storage.

Visualize the **economic idea**, not the headline. Use a **visual editorial concept** (composite + metaphor), not a literal scene description.

## Formula

**[Subject] + [visual metaphor] + [composition] + [mood/style] + [color] + [constraints]**

## Style (Pramaan default)

**Art Deco + Bauhaus together:**

- **From Art Deco:** symmetrical layout, chevrons, columns, gold line work, publication glamour.
- **From Bauhaus:** bold flat primaries (red, blue, yellow) on cream — **not** a default orange/peach/beige “fintech” wash.

Orange/peach in early RBI tests came from the PocketEdge-style template (“warm neutral + orange accents”). Pramaan covers use **Deco structure + Bauhaus colour** instead.

## Reusable template

```
Cinematic financial news editorial composite for an Indian investor audience.
Story: [TOPIC]. Core idea: [ECONOMIC IDEA].
[PRIMARY SUBJECT] anchors [LEFT/RIGHT]; [SECONDARY CONTEXT] on the other side.
Overlay a clear visual metaphor for [CORE IDEA]. Negative space on [SIDE] for headline.
Art Deco composition and gold accents + Bauhaus primary colour blocks on cream.
Realistic base blended with restrained graphic overlays. No people unless essential.
No written text, no clutter, no generic stock-market clichés. 16:9 landscape.
```

## Desk slugs — planning + prompts

### `rbi-hike-household-budget`

| Field | Value |
|-------|--------|
| Core idea | Monetary tightening; borrowing costs rise |
| Subject right | RBI stone facade (generic seal, no readable text) |
| Metaphor left | Rising bars + upward arrow |
| Prompt | Cinematic composite: RBI facade right, skyline left, rising bars/arrow overlay. Art Deco + Bauhaus primaries on cream, not orange. |

### `titan-growth-stock-fell`

| Field | Value |
|-------|--------|
| Core idea | Fewer buyers, bigger tickets |
| Subject right | Luxury jewellery storefront (generic) |
| Metaphor left | Few footprints vs one large ascending ticket/price form |

### `airtel-postpaid-price-test`

| Field | Value |
|-------|--------|
| Core idea | Postpaid bill steps up |
| Subject right | Telecom tower / signal motif (no carrier logo) |
| Metaphor left | Stepped ascending bars (monthly bill) |

### `mumbai-airport-rebuild-pause`

| Field | Value |
|-------|--------|
| Core idea | Rebuild forces flight cuts; government pauses plan |
| Subject right | Airport terminal silhouette |
| Metaphor left | Pause over scaffold + diverted flight paths |

### `tcs-corporate-tech-demand`

| Field | Value |
|-------|--------|
| Core idea | Corporate tech budgets still expanding |
| Subject right | Abstract server / data flow motif |
| Metaphor left | Steady upward curve (not ticker) |

### `airlines-fuel-surcharge-atf`

| Field | Value |
|-------|--------|
| Core idea | Jet fuel cost passes into ticket surcharges |
| Subject right | Jet silhouette / fuel gauge |
| Metaphor left | Stepped fare bars + fuel droplet |

### `gst-council-eases-penalties`

| Field | Value |
|-------|--------|
| Core idea | Compliance penalties scaled back |
| Subject right | Council / policy architecture |
| Metaphor left | Shrinking penalty scales |

### `banks-lend-into-renewable-power`

| Field | Value |
|-------|--------|
| Core idea | Bank credit tilts to solar and wind |
| Subject right | Bank facade |
| Metaphor left | Pipes into sun and wind icons |

### `karnataka-beer-tax-sales`

| Field | Value |
|-------|--------|
| Core idea | Tax rule change → beer volume surge, revenue still up |
| Subject right | Stylised state / policy architecture |
| Metaphor left | Multiplying bottle forms + balance scale |

### `india-gold-import-bank-tax-parity`

| Field | Value |
|-------|--------|
| Core idea | Same GST on bullion whichever import route |
| Subject right | Gold ingot stack |
| Metaphor left | Two lanes converging to one toll gate |

### `gst-wider-input-tax-credits`

| Field | Value |
|-------|--------|
| Core idea | More expenses qualify for GST credit |
| Subject right | Warehouse / factory silhouette |
| Metaphor left | Invoice arrows returning as credit tokens |

### `hindalco-odisha-mine-private-network`

| Field | Value |
|-------|--------|
| Core idea | Dedicated connectivity for mine safety and ops |
| Subject right | Stylised open-pit mine |
| Metaphor left | Protected data ring + fleet links |

### `nppa-cancer-drug-trade-margin-cap`

| Field | Value |
|-------|--------|
| Core idea | Trade margin cap lowers shelf price on oncology drugs |
| Subject right | Hospital pharmacy counter (generic) |
| Metaphor left | Shrinking margin ladder on medicine pack |

### `jio-platforms-ipo-price-band`

| Field | Value |
|-------|--------|
| Core idea | Mega listing sets a public price band |
| Subject right | Telecom tower / digital network motif |
| Metaphor left | Stepped price ticks on offering band |

### `irb-festive-highway-toll-travel`

| Field | Value |
|-------|--------|
| Core idea | Festive trips lift toll cash registers |
| Subject right | Highway toll plaza silhouette |
| Metaphor left | Rising traffic flow chevrons |

### `india-e3w-sales-september-surge`

| Field | Value |
|-------|--------|
| Core idea | Electric three-wheelers dominate category share |
| Subject right | Stylised e3W on city lane |
| Metaphor left | Pie wedge growing toward two-thirds |

### `irdai-distribution-commission-reform`

| Field | Value |
|-------|--------|
| Core idea | Distributor pay scales shrink toward affordability |
| Subject right | Regulator / policy architecture silhouette |
| Metaphor left | Shrinking commission ladder toward policy stack |

### `india-life-insurance-premium-h1-growth`

| Field | Value |
|-------|--------|
| Core idea | Households still buying protection at scale |
| Subject right | Policy stack / protection motif |
| Metaphor left | Rising premium collection bars |

### `airlines-omc-atf-vat-refund-fight`

| Field | Value |
|-------|--------|
| Core idea | Fuel cost disputes spill into surcharges |
| Subject right | Jet silhouette / fuel gauge |
| Metaphor left | Blocked refund pipe between airline and refinery |

### `rbi-daily-crr-liquidity-rule`

| Field | Value |
|-------|--------|
| Core idea | Daily cash reserve floor rises when liquidity is flush |
| Subject right | Central bank facade (generic) |
| Metaphor left | Calendar blocks filling toward 99% dial |

### `tcs-senior-staff-bonus-withheld`

| Field | Value |
|-------|--------|
| Core idea | Variable pay stops for senior grades, not juniors |
| Subject right | Abstract office / data flow motif |
| Metaphor left | Pay ladder with upper steps greyed out |

### `psu-banks-repo-linked-loan-reprice`

| Field | Value |
|-------|--------|
| Core idea | Repo hike passes into benchmark loan rates |
| Subject right | Public-sector bank facade |
| Metaphor left | Stepped EMI bars on loan forms |

### `india-retail-q2-festive-shift`

| Field | Value |
|-------|--------|
| Core idea | Calendar shift delays apparel; value and footwear hold |
| Subject right | Generic high-street storefront |
| Metaphor left | Split festival calendar + diverging foot traffic |

### `vande-bharat-sleeper-overnight-fares`

| Field | Value |
|-------|--------|
| Core idea | Overnight rail upgrades with tiered sleeper fares |
| Subject right | Stylised modern sleeper coach silhouette |
| Metaphor left | Stepped fare bars along a night route curve |

### `rbi-forex-derivative-hedge-rules`

| Field | Value |
|-------|--------|
| Core idea | Tighter hedge docs and cash reserve on large FX notionals |
| Subject right | Policy / central bank architecture |
| Metaphor left | Narrowing gate + reserve vault blocks |

### `indigo-domestic-forward-fares-flat`

| Field | Value |
|-------|--------|
| Core idea | Early booking no longer unlocks cheaper domestic air fares |
| Subject right | Jet silhouette / route arc |
| Metaphor left | Flat stepped fare bars across calendar months |

### `india-steel-policy-2047-capacity`

| Field | Value |
|-------|--------|
| Core idea | National steel capacity roadmap with lower carbon intensity |
| Subject right | Blast furnace / coil motif |
| Metaphor left | Rising capacity curve + shrinking emissions dial |

### `india-satcom-security-vetting-debate`

| Field | Value |
|-------|--------|
| Core idea | Equal security vetting before foreign satcom serves India |
| Subject right | Satellite dish / orbit arc |
| Metaphor left | Matching security gates on one lane |

### `chennai-metro-phase-ii-poonamallee-vadapalani`

| Field | Value |
|-------|--------|
| Core idea | New metro corridor expands commuter reach |
| Subject right | Elevated metro train silhouette |
| Metaphor left | Route chevrons extending along the line |

### `ntpc-industrial-cogeneration-partners`

| Field | Value |
|-------|--------|
| Core idea | Shared steam-and-power plants with factory equity partners |
| Subject right | Industrial plant silhouette |
| Metaphor left | Twin pipes to steam and power outputs |

### `jio-bp-pump-fuel-price-hike`

| Field | Value |
|-------|--------|
| Core idea | Private pump prices step up with refining margin pressure |
| Subject right | Generic fuel pump canopy |
| Metaphor left | Stepped price bars + fuel droplet |

### `festive-emi-online-big-ticket-sales`

| Field | Value |
|-------|--------|
| Core idea | No-cost EMI unlocks festive big-ticket baskets |
| Subject right | Cart / gift box motif |
| Metaphor left | Rising order bars + EMI calendar tiles |

### `electric-ambulance-pm-edrive-stall`

| Field | Value |
|-------|--------|
| Core idea | Subsidy lane open but zero registrations |
| Subject right | Generic ambulance silhouette |
| Metaphor left | Empty tally dial at subsidy gate |

### `india-shipbuilding-korea-japan-delegation`

| Field | Value |
|-------|--------|
| Core idea | Maritime policy courts East Asian yard investors |
| Subject right | Ship hull under construction |
| Metaphor left | Route arcs toward Japan/Korea dots |

### `zetwerk-manufacturing-ipo-price-band`

| Field | Value |
|-------|--------|
| Core idea | Contract manufacturing scale meets public capital |
| Subject right | Industrial factory / precision parts motif |
| Metaphor left | Fresh capital pipe into expanding production lines |

### `jsw-motors-combat-suv-december-launch`

| Field | Value |
|-------|--------|
| Core idea | New automaker bets on plug-in hybrid range |
| Subject right | Stylised boxy SUV silhouette |
| Metaphor left | Calendar shift + dual fuel/battery range curve |

### `mutual-funds-trim-gilt-holdings-rbi-hike`

| Field | Value |
|-------|--------|
| Core idea | Duration risk cut as RBI tightens |
| Subject right | Public-sector bank facade |
| Metaphor left | Shrinking gilt ladder bars |

### `india-electric-scooter-one-third-registrations`

| Field | Value |
|-------|--------|
| Core idea | Scooter buyers cross to battery at price parity |
| Subject right | Stylised electric scooter silhouette |
| Metaphor left | Pie wedge at one-third share |

### `rbi-oil-marketers-dollar-window`

| Field | Value |
|-------|--------|
| Core idea | Central bank dollars keep oil importers off spot FX |
| Subject right | RBI / policy architecture |
| Metaphor left | Dollar pipe from reserves to refinery motif |

### `india-cpi-september-554-inflation`

| Field | Value |
|-------|--------|
| Core idea | Grocery and fuel bills push CPI toward the RBI ceiling |
| Subject right | Market basket / kitchen staples motif |
| Metaphor left | Rising price dial nearing upper band |

### `tata-stellantis-india-global-vehicle-hub`

| Field | Value |
|-------|--------|
| Core idea | India factory exports engineered platforms globally |
| Subject right | Auto plant silhouette at Ranjangaon |
| Metaphor left | Route arcs to 50+ market dots |

### `hcltech-anthropic-enterprise-ai-partnership`

| Field | Value |
|-------|--------|
| Core idea | Enterprise AI wired into software delivery with guardrails |
| Subject right | Abstract server / workflow motif |
| Metaphor left | Shielded agent nodes feeding a product stack |

### `hcltech-q2-deal-bookings-slow-growth`

| Field | Value |
|-------|--------|
| Core idea | Big deal wins while legacy IT growth stays muted |
| Subject right | Corporate tower / services campus silhouette |
| Metaphor left | Thick contract stack beside a flat growth line |

### `indian-gas-exchange-sebi-ipo-nod`

| Field | Value |
|-------|--------|
| Core idea | Gas trading venue moves toward public listing via promoter sale |
| Subject right | Pipeline / flame stack motif |
| Metaphor left | Stepped offering band on exchange tiles |

### `rbl-bank-thousand-branch-expansion`

| Field | Value |
|-------|--------|
| Core idea | Branch network widens to gather retail deposits |
| Subject right | Bank facade with many doorways |
| Metaphor left | Small deposit coins flowing into vault |

### `bank-india-future-enterprises-fraud`

| Field | Value |
|-------|--------|
| Core idea | Lender formally tags a deadbeat retail loan as fraud |
| Subject right | Public-sector bank architecture |
| Metaphor left | Sealed file stamped fraud on empty storefront |

### `flipkart-esop-liquidity-ipo-delay`

| Field | Value |
|-------|--------|
| Core idea | Employees wait on stock wealth with no listing date |
| Subject right | E-commerce cart / package motif |
| Metaphor left | Locked option certificates behind calendar wall |

### `fssai-quick-commerce-food-labels`

| Field | Value |
|-------|--------|
| Core idea | Platforms accountable for food labels and dark kitchens |
| Subject right | Delivery app / phone motif (no brand) |
| Metaphor left | Expiry stamps + narrowing compliance gate |

### `adani-dharavi-matunga-rehab-towers`

| Field | Value |
|-------|--------|
| Core idea | Formal rehab housing replaces informal settlement at scale |
| Subject right | High-rise tower silhouettes |
| Metaphor left | Foundation blocks + timeline chevrons to 2029 |

### `auto-suppliers-china-sourcing-offices`

| Field | Value |
|-------|--------|
| Core idea | OEMs move procurement closer to China component hubs |
| Subject right | Auto parts / gear motif |
| Metaphor left | Supply arc India–East Asia with component pipeline |

### `paytm-first-games-gst-demand-cut`

| Field | Value |
|-------|--------|
| Core idea | Tax demand shrinks but compliance risk stays on gaming revenue |
| Subject right | Abstract ledger / compliance motif |
| Metaphor left | Shrinking penalty stack on digital tokens |

### `pngrb-five-percent-hydrogen-piped-gas`

| Field | Value |
|-------|--------|
| Core idea | Hydrogen mixed into home piped gas under safety rules |
| Subject right | City gas pipeline / meter motif |
| Metaphor left | Small hydrogen molecule joining methane flow |

### `sebi-tighter-ipo-proceeds-monitoring`

| Field | Value |
|-------|--------|
| Core idea | IPO cash tracked; promoters face demat freeze risk |
| Subject right | Policy / exchange architecture |
| Metaphor left | Locked vault on proceeds pipe |

### `pnc-infratech-nhai-debarment-stay`

| Field | Value |
|-------|--------|
| Core idea | Highway debarment paused while courts review |
| Subject right | Expressway / toll plaza silhouette |
| Metaphor left | Pause gate over contract scroll |

### `india-rail-mandatory-ticket-insurance`

| Field | Value |
|-------|--------|
| Core idea | Default travel cover on counter tickets |
| Subject right | Stylised railway station arch |
| Metaphor left | Shield overlay on ticket stub |

### `reliance-joyland-flavoured-milk-launch`

| Field | Value |
|-------|--------|
| Core idea | RTD dairy shelf fight at ₹20 |
| Subject right | Chilled retail fridge silhouette |
| Metaphor left | Three flavour droplets on price tag |

### `biocon-roche-perjeta-biosimilar-settlement`

| Field | Value |
|-------|--------|
| Core idea | Patent gate opens on staggered launch dates |
| Subject right | Laboratory / bioreactor motif |
| Metaphor left | Calendar blocks to 2027 and 2028 |

### `aditya-birla-group-30-billion-investment-pledge`

| Field | Value |
|-------|--------|
| Core idea | Conglomerate capex pipeline across sectors |
| Subject right | Industrial skyline (cement, metal, finance) |
| Metaphor left | Capital flow pipes into multiple project blocks |

### `sebi-derivatives-vwap-closing-auction-revised`

| Field | Value |
|-------|--------|
| Core idea | Expiry F&O still priced on final 30-minute cash VWAP |
| Subject right | Exchange / market architecture silhouette |
| Metaphor left | Clock blocks 3:00–3:30 with steady VWAP curve |

### `kotak-mf-suspends-credit-risk-after-at1-ruling`

| Field | Value |
|-------|--------|
| Core idea | Fund gates new money after AT-1 legal reversal |
| Subject right | Mutual fund vault facade |
| Metaphor left | Closed inflow pipe beside nil-to-recovery bond stack |

### `sebi-irdai-insurance-consolidated-account-statement`

| Field | Value |
|-------|--------|
| Core idea | One investor ledger spans markets, banks, insurance |
| Subject right | Policy / regulator architecture |
| Metaphor left | Layered statement sheets merging shield and demat icons |

### `mankind-pharma-actx-car-t-acquisition`

| Field | Value |
|-------|--------|
| Core idea | Indian pharma buys overseas CAR-T research platform |
| Subject right | Laboratory / bioreactor motif |
| Metaphor left | Immune cell ring targeting tumour cell form |

### `aditya-birla-renewables-shell-loan-refinance`

| Field | Value |
|-------|--------|
| Core idea | Project rupee loans replace bridge debt for clean-energy M&A |
| Subject right | Bank facade |
| Metaphor left | Rupee pipes into solar/wind project blocks |

### `igx-lng-terminal-capacity-booking-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Idle LNG regas slots listed and booked transparently |
| Subject right | LNG import terminal silhouette |
| Metaphor left | Stepped capacity calendar + booking arrows |

### `india-peak-power-demand-250gw-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Grid load stays near summer peaks into autumn |
| Subject right | Transmission tower / demand curve |
| Metaphor left | Rising watt dial + heat calendar blocks |

### `tata-motors-iveco-shareholder-approval-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Global CV takeover clears shareholder vote |
| Subject right | Stylised heavy truck silhouette |
| Metaphor left | Merging factory pipes / integration chevrons |

### `ather-insurance-irdai-corporate-agent-october-2026`

| Field | Value |
|-------|--------|
| Core idea | EV maker earns recurring insurance distribution fees |
| Subject right | Electric scooter silhouette |
| Metaphor left | Shield + policy stack |

### `fssai-infant-added-sugars-ban-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Regulators strip added sweeteners from infant foods |
| Subject right | Baby bottle silhouette |
| Metaphor left | Sugar cubes behind prohibition motif |

### `maharashtra-fda-blinkit-reliance-expired-food-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Expired stock must be destroyed, not resold |
| Subject right | Warehouse shelf silhouette |
| Metaphor left | Broken supply arrow into locked disposal bin |

### `jio-platforms-ipo-reserved-quotas-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Separate IPO lanes for employees and RIL shareholders |
| Subject right | Abstract telecom tower |
| Metaphor left | Three ticket lanes toward listing motif |

### `renault-duster-strong-hybrid-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Strong hybrids chase diesel SUV buyers |
| Subject right | Compact SUV silhouette |
| Metaphor left | Green-leaning fuel gauge + small battery |

### `diesel-sales-festive-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Festive freight lifts diesel volumes |
| Subject right | Fuel pump silhouette |
| Metaphor left | Ascending bars on highway ribbon |

### `sbi-fd-maturity-consumer-order-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Silent maturity costs depositor interest |
| Subject right | Public-sector bank facade |
| Metaphor left | Calendar blocks + broken alert bell |

### `fssai-priyagold-cattle-feed-bran-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Animal-feed grade input crossed into human snacks |
| Subject right | Biscuit pack / warehouse shelf |
| Metaphor left | Cattle-feed sack blocked from food lane |

### `india-us-trade-preferential-treatment-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Trade pact waits on preferential US access |
| Subject right | Abstract bilateral architecture |
| Metaphor left | Tariff steps narrowing to preferential lane |

### `idbi-union-hunger-strike-privatisation-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Employee unions resist strategic sale timeline |
| Subject right | Public-sector bank facade |
| Metaphor left | Paused handshake / November calendar blocks |

### `family-offices-pilgrimage-hotels-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Faith tourism draws private capital into branded stays |
| Subject right | Pilgrimage town skyline |
| Metaphor left | Route chevrons feeding hotel keys |

### `hdfc-bank-bharucha-resignation-october-2026`

| Field | Value |
|-------|--------|
| Core idea | RBI tenure rules shape who can run the bank |
| Subject right | Generic bank facade |
| Metaphor left | Tenure ladder with top step blocked |

### `nri-fcnr-itat-yen-rupee-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Currency denomination error in tax scrutiny |
| Subject right | Generic bank facade |
| Metaphor left | Yen symbol vs rupee symbol with magnifying glass |

### `trai-uniform-otp-format-october-2026`

| Field | Value |
|-------|--------|
| Core idea | One OTP SMS template so fakes are easier to spot |
| Subject right | Smartphone silhouette / message bubbles |
| Metaphor left | Shield over uniform chevron lines |

### `ed-whatsapp-stock-manipulation-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Chat-room tips feeding rigged small-cap floats |
| Subject right | Frozen padlock over abstract chart |
| Metaphor left | Chat bubble network funnel |

### `festive-temporary-manufacturing-jobs-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Seasonal factory headcount for festive output |
| Subject right | Factory silhouette |
| Metaphor left | Ascending geometric worker forms |

### `data-patterns-defence-inspection-delays-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Indigenous orders stuck at inspection gate |
| Subject right | Circuit board / avionics motif |
| Metaphor left | Hourglass / waiting queue |

### `delhi-airport-record-h1-traffic-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Air travel demand rebounds at India’s busiest hub |
| Subject right | Airport terminal silhouette |
| Metaphor left | Rising passenger flow chevrons |

### `upi-qr-kirana-cashless-shift-october-2026`

| Field | Value |
|-------|--------|
| Core idea | QR UPI replaces cash change at small shops |
| Subject right | Kirana storefront (generic) |
| Metaphor left | QR tile + fading coin jar |

### `auto-components-global-jv-premium-ev-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Local suppliers buy EV/ADAS tech via JVs |
| Subject right | Gear / motor motif |
| Metaphor left | Partnership pipes into battery + sensor icons |

### `state-oilcos-retail-fuel-under-recovery-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Retail fuel sold below import-parity cost |
| Subject right | Generic fuel pump canopy (state marketer) |
| Metaphor left | Leaking rupee droplets from diesel nozzle gauge |

### `emudhra-certificate-emergency-blocks-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Broken chain of trust in digital certificates |
| Subject right | Padlock / trust seal architecture |
| Metaphor left | Shattered certificate chain links |

### `angel-one-us-stocks-rollout-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Domestic brokers open a dollar equity lane |
| Subject right | Smartphone trading motif (no brand) |
| Metaphor left | Rupee coin crossing bridge to US market tiles |

### `fssai-children-nutrition-claims-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Kids’ nutrition marketing must match evidence |
| Subject right | Baby bottle / nutrition pack silhouettes |
| Metaphor left | Shrinking exaggerated growth chart at compliance gate |

### `mahindra-finance-q2-rural-lending-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Rural vehicle loans still growing |
| Subject right | Tractor / two-wheeler silhouettes |
| Metaphor left | Rising disbursement bars |

### `lt-cpwd-secretariat-amaravati-towers-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Government office capex in Delhi and Amaravati |
| Subject right | Office tower silhouettes |
| Metaphor left | Scaffold and crane chevrons |

### `rbi-tbill-auction-no-bids-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Short-term debt auction fails when yields jump |
| Subject right | Policy / central bank architecture |
| Metaphor left | Empty bid tray + rising yield bars |

### `shiprocket-restaurant-direct-orders-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Restaurants keep margin via direct orders |
| Subject right | Generic restaurant storefront |
| Metaphor left | Shrinking aggregator commission bar |

### `transrail-solar-generation-pm-kusum-october-2026`

| Field | Value |
|-------|--------|
| Core idea | EPC firm adds contracted solar generation |
| Subject right | Transmission tower silhouette |
| Metaphor left | Solar array + long PPA timeline |

### `vishal-mega-mart-q2-same-store-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Same stores busier, not only new openings |
| Subject right | Value retail storefront |
| Metaphor left | Foot-traffic chevrons on one floorplan |

### `canara-bank-yields-festive-credit-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Bond MTM pain vs festive retail loan demand |
| Subject right | Public-sector bank facade |
| Metaphor left | Falling gilt curve + rising home/car loan icons |

### `india-eu-trade-deal-early-2027-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Tariff barriers narrowing between India and Europe |
| Subject right | Abstract bilateral trade architecture |
| Metaphor left | Tariff steps narrowing to preferential lane |

### `swiggy-q2-food-delivery-profit-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Profitable meal delivery funding quick-commerce expansion |
| Subject right | Generic restaurant storefront |
| Metaphor left | Split order bars: profitable lane vs loss lane |

### `sapphire-foods-q2-restaurant-sales-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Festive diners return to branded fast food |
| Subject right | Generic quick-service restaurant storefront |
| Metaphor left | Rising foot-traffic chevrons on one floorplan |

### `pirelli-bkt-premium-tyres-india-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Global premium brand localises tyre output in India |
| Subject right | Tyre factory / production line silhouette |
| Metaphor left | Partnership pipes converging on car wheel motif |

### `idbi-dipam-employee-protections-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Job rules promised stable through strategic sale |
| Subject right | Public-sector bank facade |
| Metaphor left | Shield over employment contract scroll |

### `indusind-q2-double-digit-growth-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Credit books re-accelerate; FCNR funding squeezes NIM |
| Subject right | Generic private bank facade |
| Metaphor left | Rising loan/deposit bars + currency dial |

### `dgca-pilot-rest-extension-march-2027-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Stricter pilot rest delayed to March 2027 |
| Subject right | Jet silhouette / cockpit clock motif |
| Metaphor left | Calendar blocks sliding toward March 2027 |

### `maharashtra-wadhavan-chemicals-hub-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Coastal chemicals park tied to new port |
| Subject right | Port cranes / pipeline stacks |
| Metaphor left | Expanding acreage grid chevrons |

### `sbi-cards-q2-profit-credit-costs-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Lower provisions lift card issuer profit |
| Subject right | Generic payment card / POS motif |
| Metaphor left | Shrinking impairment bars |

### `carlsberg-india-volume-share-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Volumes up, rupee revenue line flatter |
| Subject right | Chilled beverage shelf silhouette |
| Metaphor left | Rising volume chevrons beside flat revenue bar |

### `bihar-bank-performance-index-october-2026`

| Field | Value |
|-------|--------|
| Core idea | State scorecard ties local deposits to credit delivery |
| Subject right | Public-sector bank facade |
| Metaphor left | 100-point gauge with green/yellow/red zones |

### `ccpa-britannia-whole-wheat-claim-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Bold “100%” claim vs actual flour share |
| Subject right | Bread loaf / label motif |
| Metaphor left | Shrinking truth ladder front-to-back |

### `eps-95-bombay-hc-higher-pension-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Pension based on real wages, not trust caps |
| Subject right | Courthouse columns / scales motif |
| Metaphor left | Rising ledger bars + joint stamp |

### `cbi-canara-ilfs-energy-fraud-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Loan proceeds diverted from project use |
| Subject right | Bank vault silhouette |
| Metaphor left | Split arrow into shadow boxes |

### `maruti-victoris-150k-sales-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Festive family SUV demand still upgrading |
| Subject right | Generic SUV on showroom plinth |
| Metaphor left | Odometer-style rising tally bars |

### `adani-wind-third-party-gw-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Domestic turbines win third-party GW orders |
| Subject right | Wind turbine on ridge |
| Metaphor left | Stacked MW capacity blocks |

### `omcs-lpg-distributor-commission-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Distributor payout per cylinder delivery rises |
| Subject right | LPG cylinder stack (generic) |
| Metaphor left | Stepped commission bars + delivery route |

### `india-chinese-phone-share-memory-chips-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Memory inflation reshapes budget phone share |
| Subject right | Smartphone silhouettes (no logos) |
| Metaphor left | Shrinking import share wedge + chip motif |

### `patanjali-mp-ghee-recall-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Failed sample triggers batch recall |
| Subject right | Ghee jar on shelf |
| Metaphor left | Recall arrow into sealed disposal bin |

### `mib-tv-rpd-viewership-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Operator set-top data replaces suspended panel ratings |
| Subject right | Generic set-top box stack |
| Metaphor left | Household signal streams into measurement panel |

### `ind-as-118-reporting-april-2027-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Operating profit lines redrawn for investors |
| Subject right | Ledger / calculator motif |
| Metaphor left | Restated profit staircase bars |

### `panasonic-ac-sales-target-fy28-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Cooling upgrades drive appliance volume |
| Subject right | Generic wall AC unit |
| Metaphor left | Rising cool-air volume bars |

### `au-sfb-margin-pressure-q2-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Lending spreads compress despite profit growth |
| Subject right | Bank branch silhouette |
| Metaphor left | Narrowing margin gap bars |

### `havells-q2-festive-demand-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Festive home-electrical demand stays firm |
| Subject right | Switchgear / cable coil |
| Metaphor left | Festival glow with upward demand curve |

### `tata-consumer-q2-packaged-foods-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Packaged foods grow while tea volumes stall |
| Subject right | Branded packaged foods shelf |
| Metaphor left | Rising bars vs flat tea cup line |

### `ather-energy-maiden-profit-q2-october-2026`

| Field | Value |
|-------|--------|
| Core idea | EV scooter maker reaches quarterly profit |
| Subject right | Electric scooter silhouette |
| Metaphor left | Profit curve crossing zero |

### `adani-power-imported-coal-tariff-lag-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Coal cost spikes before tariff pass-through |
| Subject right | Coal stack / plant silhouette |
| Metaphor left | Delayed rupee recovery pipe |

### `tata-communications-ai-fibre-capex-october-2026`

| Field | Value |
|-------|--------|
| Core idea | AI workloads need owned long-haul fibre |
| Subject right | Fibre arcs / nodes |
| Metaphor left | Data-centre blocks |

### `sbi-setty-consumption-credit-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Rate hikes cool discretionary credit |
| Subject right | Public-sector bank facade |
| Metaphor left | Cooling EMI bars on shopping icons |

### `dr-reddys-srikakulam-fda-vai-october-2026`

| Field | Value |
|-------|--------|
| Core idea | US plant inspection closes without Form 483 |
| Subject right | Laboratory / bioreactor motif |
| Metaphor left | Shield over inspection checklist |

### `united-spirits-q2-soft-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Prestige spirits volume lags mass-premium peers |
| Subject right | Chilled beverage shelf (generic) |
| Metaphor left | Flat revenue bar beside shrinking bottle row |

### `india-iip-september-slowdown-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Factory output eases while power still runs hot |
| Subject right | Factory silhouette |
| Metaphor left | Split bars: rising power, falling mining wedge |

### `jupiter-wagons-railways-order-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Freight wagons ordered to lift rail cargo share |
| Subject right | Freight wagon silhouette |
| Metaphor left | Stepped order bars on rail track chevrons |

### `indigo-q2-fuel-loss-passenger-traffic-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Higher fuel bills with fewer passengers carried |
| Subject right | Jet silhouette / fuel gauge |
| Metaphor left | Diverging curves: falling passenger chevrons, rising fuel bars |

### `asian-paints-pricing-defer-maintenance-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Households defer repainting when tin prices rise |
| Subject right | Generic paint tin / roller motif |
| Metaphor left | Calendar blocks sliding on paused brush stroke |

### `ccpa-just-dial-ammonium-nitrate-fine-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Regulated explosives must not look like normal listings |
| Subject right | Online directory / phone motif (no brand) |
| Metaphor left | Prohibition gate over chemical granule form |

### `godrej-consumer-volume-commodity-inflation-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Volumes grow while commodity costs narrow margins |
| Subject right | Soap bar / household pack silhouette |
| Metaphor left | Rising volume chevrons beside narrowing margin gap |

### `haryana-eleven-power-licence-halt-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Parallel power licence frozen after state directive |
| Subject right | Transmission tower / discom architecture |
| Metaphor left | Pause gate over second wire lane |

### `morbi-ceramic-export-shock-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Export routes reopen but containers still scarce |
| Subject right | Tile stack motif |
| Metaphor left | Narrow container lane vs idle kiln blocks |

### `policybazaar-posp-irdai-draft-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Open-architecture pay cuts reshape PoSP economics |
| Subject right | Smartphone insurance app motif (no brand) |
| Metaphor left | Shrinking commission ladder toward policy stack |

### `delhivery-q2-parcel-scale-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Parcel volumes scale while unit economics improve |
| Subject right | Warehouse / route motif |
| Metaphor left | Rising shipment chevrons + stepped revenue bars |

### `powergrid-transmission-cable-demand-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Grid build pulls wire and cable orders |
| Subject right | Transmission tower silhouette |
| Metaphor left | Cable coils + renewable evacuation pipes |

### `jiostar-q2-weak-ad-spend-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Streaming users hold but TV ad budgets stay soft |
| Subject right | Streaming screen glow motif |
| Metaphor left | Flat ad revenue bars vs rising user curve |

### `neogen-battery-q2-qip-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Battery input capacity ramps as equity replaces debt |
| Subject right | Abstract lithium cell cross-section |
| Metaphor left | Flask-to-factory scale chevrons + capital inflow pipe |

## Metaphor cheat sheet (wire stories)

| Story type | Visual metaphor |
|------------|-----------------|
| FII selling | Capital flowing out of India |
| Oil shock | Barrel shadow over skyline |
| Rupee slip | Rupee drifting vs muted currencies |
| Rate hike | Rising bars / arrow / dial up |
| QSR LFL pickup | Same storefront, busier glow / repeat visit motif |

### `hpcl-vizag-pitch-tank-fire-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Localised tank fire; refinery keeps running |
| Subject right | Refinery silhouette |
| Metaphor left | Single tank with containment shield |

### `india-navy-corvettes-order-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Multi-year domestic warship order |
| Subject right | Corvette hull silhouette |
| Metaphor left | Shipyard blocks / chevron fleet |

### `secl-coal-india-ipo-drhp-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Parent stake sale via subsidiary listing |
| Subject left | Mine headframe |
| Metaphor right | Stepped listing blocks |

### `india-bulk-scotch-fta-assurance-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Trade pact duty path clarified for bulk imports |
| Subject right | Generic bottle silhouette |
| Metaphor left | Descending tariff steps on a scale |

### `bata-india-premiumisation-q2-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Fewer markdowns, higher ticket sizes |
| Subject right | Generic shoe storefront |
| Metaphor left | Single ascending price tag vs small footprint trail |

### `oil-india-dibru-drilling-supreme-court-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Energy security vs protected forest |
| Subject left | Wetland / river silhouette |
| Metaphor right | Drill path arrow beneath surface line |

### `yes-bank-at1-bondholders-deadline-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Bondholders demand a dated restoration plan |
| Subject right | Generic bank facade |
| Metaphor left | Hourglass / three-step countdown blocks |

### `thomas-cook-forward-bookings-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Holiday demand booked ahead despite weak quarter |
| Subject left | Suitcase / departure board motif |
| Metaphor right | Upward booking curve overlay |

### `adani-ports-evos-europe-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Indian port operator buys European liquid storage |
| Subject left | Storage tanks motif |
| Metaphor right | Arc toward European hub silhouette |

### `emami-d2c-brand-buying-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Legacy FMCG buys online-native growth |
| Subject left | Split brand panels merging |
| Metaphor right | Ascending D2C revenue bars |

### `britannia-festive-biscuit-volume-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Festive pantry stocking lifts biscuit volumes |
| Subject left | Pack / shelf motif |
| Metaphor right | Rising volume bars |

### `mahindra-suv-demand-q2-november-2026`

| Field | Value |
|-------|--------|
| Core idea | SUV demand holds while rural tractors soften |
| Subject left | SUV silhouette |
| Metaphor right | Diverging urban up / farm flat curves |

### `india-gilt-rally-oil-midterms-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Cheaper oil and a firmer rupee ease pressure on long bond yields |
| Subject right | Generic bond coupon strip / yield curve |
| Metaphor left | Barrel silhouette fading behind a strengthening rupee motif |

### `tata-power-mumbai-bess-60mwh-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Grid batteries shift solar power into evening peak |
| Subject right | City substation / skyline silhouette |
| Metaphor left | Stacked charge blocks + sunset demand arc |

### `gujarat-energy-adnoc-lng-deal-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Long-term LNG supply secures industrial and city gas demand |
| Subject right | LNG carrier silhouette |
| Metaphor left | Pipeline arc from overseas portfolio to regas terminal |

### `marico-cosmix-stake-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Strategics consolidate control of a wellness brand |
| Subject right | Generic nutrition powder jar |
| Metaphor left | Two ownership circles merging with an arrow |

### `blue-dart-q2-profit-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Express courier earns more per shipment |
| Subject right | Sort hub / conveyor silhouette |
| Metaphor left | Ascending yield ticks along a route ribbon |

### `karnataka-e20-omc-testing-dispute-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Who decides whether E20 pump samples match the national test rule |
| Subject right | Generic fuel pump canopy |
| Metaphor left | Split sample vials / chain-of-custody gate |

### `honasa-consumer-hair-colour-expansion-q2-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Digital FMCG stretches into hair colour after younger brands surge |
| Subject right | Abstract beauty shelf / colour panels |
| Metaphor left | New shade swatch lane feeding a growing brand stack |

### `prestige-allure-noida-acquisition-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Listed developer buys a local SPV to control a Noida land bank |
| Subject right | High-rise silhouettes along an expressway |
| Metaphor left | Title deed / key block moving across a transaction line |

### `zomato-limitless-delivery-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Delivery radius stretches across a metro |
| Subject left | Generic restaurant storefront |
| Metaphor right | Extended route arc / radius overlay |

### `mumbai-twelve-airlines-denied-slots-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Full hub blocks a slice of international departures |
| Subject right | Airport terminal silhouette |
| Metaphor left | Blocked flight-path chevrons at a gate |

### `bharat-electronics-909cr-orders-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Defence electronics order pipeline |
| Subject right | Radar / circuit motif |
| Metaphor left | Rising order blocks |

### `birlasoft-ceo-leadership-change-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Leadership reset at a stalled IT services firm |
| Subject right | Abstract services campus |
| Metaphor left | Flat growth line turning upward |

### `makemytrip-quick-ride-pooling-november-2026`

| Field | Value |
|-------|--------|
| Core idea | OTA buys daily ride-pool frequency |
| Subject right | Split commute lane merging into mobility stack |
| Metaphor left | Ascending trip bars on shared route |

### `mahindra-last-mile-e3w-ipo-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Fuel bills push commercial drivers toward electric three-wheelers |
| Subject right | Stylised electric three-wheeler on city lane |
| Metaphor left | Rising fuel gauge bars fading behind battery charge blocks |

### `irdai-insurer-eom-glide-path-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Insurer expense caps need a longer glide path |
| Subject right | Policy / regulator architecture silhouette |
| Metaphor left | Shrinking expense ladder toward 15% dial over calendar blocks |

### `india-domestic-air-demand-soft-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Higher fares, fewer domestic flyers |
| Subject right | Jet / terminal silhouette |
| Metaphor left | Shrinking passenger chevrons beside rising fare steps |

### `gift-nifty-open-interest-record-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Offshore index hedging depth at GIFT City |
| Subject right | IFSC exchange / terminal silhouette |
| Metaphor left | Rising open-interest stack bars |

### `fairfax-iifl-capital-majority-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Controller stake crosses fifty percent in brokerage |
| Subject right | Generic bank / trading architecture |
| Metaphor left | Majority ownership dial past halfway |

### `adani-energy-bihar-transmission-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Regulated wires evacuate new thermal megawatts |
| Subject right | Transmission tower silhouette |
| Metaphor left | Power flow from plant blocks into grid |

### `vip-industries-premiumisation-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Travel shoppers trade up on luggage tickets |
| Subject right | Generic travel-goods storefront |
| Metaphor left | Single ascending price tag vs faint footprints |

### `tips-films-voluntary-delisting-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Promoters buy out public float and exit exchanges |
| Subject right | Stock exchange / market architecture silhouette |
| Metaphor left | Shrinking public-share wedge + sealed ticker motif |

### `paytm-cardup-singapore-stake-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Domestic payments tech licensed abroad via local partner |
| Subject right | Generic smartphone / terminal motif |
| Metaphor left | Partnership bridge arc to overseas hub |

### `dilip-buildcon-gurugram-metro-order-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Metro civil capex feeds EPC order books |
| Subject right | Elevated metro train silhouette |
| Metaphor left | Rising construction chevrons + contract blocks |

### `ctrls-bihar-datacentre-november-2026`

| Field | Value |
|-------|--------|
| Core idea | AI demand pulls hyperscale compute into eastern states |
| Subject right | Server-rack silhouette |
| Metaphor left | Power lines feeding rising capacity blocks |

### `waaree-solapur-solar-storage-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Solar plus batteries firm evening power |
| Subject right | Sun disc over panel grid |
| Metaphor left | Battery blocks discharging into evening grid arc |

### `india-infrastructure-output-october-2026`

| Field | Value |
|-------|--------|
| Core idea | Core industries accelerate in one composite gauge |
| Subject right | Factory / chimney silhouette |
| Metaphor left | Rising bar chart stack |

### `sebi-fpi-consultation-simplify-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Overseas investors face fewer India-only rules |
| Subject right | Regulatory column architecture |
| Metaphor left | Unlocked gate on capital flow path |

### `mobikwik-diwali-tier2-payments-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Festive digital payments skew to smaller cities |
| Subject right | Smartphone / QR motif |
| Metaphor left | Map pins radiating from tier-two hub |

### `cert-in-payment-fraud-advisory-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Hijacked payout approvals through legitimate rails |
| Subject right | Government payment architecture silhouette |
| Metaphor left | Broken approval chain overlay |

### `india-unified-bharat-e-charge-november-2026`

| Field | Value |
|-------|--------|
| Core idea | One interface for many charger networks |
| Subject right | EV charging canopy (generic) |
| Metaphor left | Converging network lines |

### `sebi-mii-tenure-limits-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Caps on exchange leadership tenure |
| Subject right | Exchange building silhouette |
| Metaphor left | Shrinking tenure ladder |

### `irdai-star-health-claims-penalty-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Regulator fines unfair claim denials |
| Subject right | Hospital pharmacy counter |
| Metaphor left | Shrinking penalty ladder on claim form |

### `india-festive-smartphone-units-fell-22-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Fewer upgrades, higher ticket prices |
| Subject right | Smartphone silhouettes (no logos) |
| Metaphor left | Falling unit bars, rising ASP curve |

### `modi-india-inc-wages-policy-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Profits ahead of payroll growth |
| Subject right | Factory / corporate skyline silhouette |
| Metaphor left | Diverging wage vs profit bars |

### `irdai-ombudsman-advisory-panel-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Grievance redress performance review |
| Subject right | Policy / courthouse columns |
| Metaphor left | Balanced scales over claim forms |

### `adani-nashik-phata-toll-spv-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Toll financed elevated highway |
| Subject right | Elevated viaduct silhouette |
| Metaphor left | Stepped toll bars along carriageway |

### `sbi-ecowrap-rbi-25bps-december-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Smaller rate step vs jumbo hike |
| Subject right | Public-sector bank facade |
| Metaphor left | Dial between 25 and 50 tick marks |

### `adani-group-airline-capital-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Infrastructure capital seeking a path into airline capacity |
| Subject right | Airport terminal silhouette |
| Metaphor left | Capital pipe feeding flight-path chevrons |

### `eighth-pay-commission-fiscal-cost-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Public wage bill step-up versus fiscal consolidation |
| Subject left | Government ledger / pay envelope |
| Metaphor right | Rising expenditure bars beside deficit dial |

### `gail-gnfc-petrochemical-mou-november-2026`

| Field | Value |
|-------|--------|
| Core idea | PSU partners exploring downstream petrochemical value chain |
| Subject left | Pipeline / gas motif |
| Metaphor right | Twin stacks converging into polymer blocks |

### `shriram-msme-credit-risk-november-2026`

| Field | Value |
|-------|--------|
| Core idea | MSME loan stress outweighs gold collateral volatility |
| Subject left | Gold ingot stack (small ticket) |
| Metaphor right | Diverging stress bars on MSME factory blocks |

### `honda-alpha-ev-charging-network-november-2026`

| Field | Value |
|-------|--------|
| Core idea | One OEM app reaches rival charging networks |
| Subject right | Generic EV charging canopy |
| Metaphor left | Converging network lines into phone motif |

### `india-aluminium-scrap-duty-eu-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Scrap feedstock blocked by tariffs and EU export rules |
| Subject right | Scrap ingot stack |
| Metaphor left | Split pipeline with EU gate |

### `infosys-h1b-approvals-texas-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Visa approvals rebound while state rules shift |
| Subject right | Abstract services workflow |
| Metaphor left | Visa stamp blocks + map outline |

### `india-refiners-china-vessels-oil-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Policy gate opens so Gulf cargoes can use more tanker hulls |
| Subject right | Refinery / LNG carrier silhouette |
| Metaphor left | Strait route chevrons through opening gate |

### `delhi-liquor-excise-rise-april-2027-december-2026`

| Field | Value |
|-------|--------|
| Core idea | State excise and licence fees step up retail bills |
| Subject right | Policy architecture columns |
| Metaphor left | Ascending duty steps on bottle form |

### `upl-upswing-international-consolidation-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Overseas units fold back into one listed parent |
| Subject right | Agrochemical plant / globe motif |
| Metaphor left | Merging ownership circles + swap arrow |

### `miga-nabfid-solar-bess-billion-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Guaranteed bank loan funds solar plus batteries |
| Subject right | Sun disc + panel grid |
| Metaphor left | Capital pipe into battery blocks |

### `pm-surya-ghar-residential-20gw-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Household rooftops stack to national GW scale |
| Subject right | Suburban rooftop panels |
| Metaphor left | Rising capacity dial + multiplying homes |

### `dr-reddys-ap-licence-suspension-november-2026`

| Field | Value |
|-------|--------|
| Core idea | State licence pause after failed compliance responses |
| Subject right | Bioreactor / lab motif |
| Metaphor left | Pause gate on production line |

### `airbus-india-aircraft-forecast-december-2026`

| Field | Value |
|-------|--------|
| Core idea | India's passenger fleet expands at the fastest major-economy pace |
| Subject right | Jet silhouette / terminal motif |
| Metaphor left | Rising stacked fleet capacity bars |

### `carlsberg-india-ipo-valuation-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Listed brewer valuation via promoter offer-for-sale |
| Subject right | Chilled retail shelf silhouette |
| Metaphor left | Stepped IPO price band blocks |

### `pernod-ricard-india-ipo-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Global spirits parent seeks a listed Indian arm via confidential DRHP |
| Subject right | Generic spirits shelf silhouette (no brand marks) |
| Metaphor left | Sealed filing panel + stepped listing blocks |

### `powergrid-7gw-renewable-transmission-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Central wires unlock gigawatts of solar and wind |
| Subject right | Transmission tower silhouette |
| Metaphor left | Flow chevrons from sun/wind icons to grid |

### `itc-frozen-foods-quick-commerce-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Ten-minute delivery unlocks freezer categories |
| Subject right | Generic freezer case motif |
| Metaphor left | QR tile plus rising order bars |

### `jakson-spirare-electrolyser-jv-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Domestic electrolyser capacity for green hydrogen |
| Subject right | Abstract electrolyser stack |
| Metaphor left | Hydrogen molecule joining renewable input pipe |

### `india-gold-bridal-heavier-jewellery-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Cheaper bullion, heavier bridal tickets |
| Subject right | Generic jewellery storefront |
| Metaphor left | Few faint footprints beside one large ascending gram bar |

### `lupin-us-antitrust-settlement-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Litigation cash closes multi-state generic pricing probes |
| Subject right | Hospital pharmacy counter (generic) |
| Metaphor left | Shrinking penalty ladder on medicine pack |

### `svatantra-microfin-ipo-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Micro lender taps public equity for small-ticket growth |
| Subject right | Rural credit branch facade |
| Metaphor left | Rising disbursement bars into enterprise blocks |

### `navi-ipo-drhp-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Profitable digital lender seeks IPO capital |
| Subject right | Abstract smartphone with rupee flow |
| Metaphor left | Stepped profit recovery bars |

### `tata-motors-cv-price-hike-january-2027-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Input inflation passes into truck sticker prices |
| Subject right | Commercial truck silhouette |
| Metaphor left | Rising cost staircase |

### `india-aif-tax-offshore-shift-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Tax friction redirects fund domicile offshore |
| Subject right | Split India / hub city map |
| Metaphor left | Capital arrows across water |

### `patel-engineering-bhutan-hydro-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Cross-border hydropower civil works contract |
| Subject right | Dam contour schematic |
| Metaphor left | Turbine and river flow motif |

### `india-bonds-new-10-year-auction-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Sovereign issues fresh benchmark duration |
| Subject right | Bond scroll motif |
| Metaphor left | Yield curve arc |

### `cca-post-quantum-digital-certificates-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Stronger certificate keys before quantum-era breaks |
| Subject right | Abstract regulator seal / PKI motif |
| Metaphor left | Ascending key-size bars with shield |

### `jio-palo-alto-cybersecurity-cosell-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Telecom bundles enterprise security for new revenue |
| Subject right | Telecom tower silhouette |
| Metaphor left | Shield nodes on data-flow lines |

### `baazar-style-west-bengal-warehouse-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Regional warehouse feeds small-town store clusters |
| Subject right | Warehouse with loading bays |
| Metaphor left | Box flow toward shop icons |

### `cocacola-nyte-don-wellness-drink-december-2026`

| Field | Value |
|-------|--------|
| Core idea | FMCG brands reach adults via quick commerce |
| Subject right | Generic beverage can |
| Metaphor left | Factory-to-phone distribution arrows |

### `black-box-hyperscaler-fibre-order-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Hyperscale AI campuses need owned fibre backhaul |
| Subject right | Abstract data-centre block stack |
| Metaphor left | Fibre arcs feeding high-bandwidth lanes |

### `patanjali-foods-buyback-board-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Listed FMCG returns cash via first buyback vote |
| Subject left | Branded pantry shelf |
| Metaphor right | Shares flowing into company vault |

### `india-canada-auto-components-zero-duty-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Auto parts tariff steps fall on Canada route |
| Subject left | Gear / forging motif |
| Metaphor right | Descending duty bars to flat lane |

### `ixigo-yatra-corporate-travel-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Corporate travel platforms consolidate under one owner |
| Subject right | Departure board / suitcase motif |
| Metaphor left | Merging route arcs into corporate client blocks |

### `nvidia-ltn-compute-equity-stake-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Chip maker takes equity in domestic AI campus builder |
| Subject right | Server rack / data-flow motif |
| Metaphor left | Capital pipe into rising GPU capacity blocks |

### `lalbaba-engineering-ipo-december-2026`

| Field | Value |
|-------|--------|
| Core idea | IPO funds seamless tube capacity expansion |
| Subject right | Factory / tube coil silhouette |
| Metaphor left | Rising capacity bar stack |

### `irdai-hdfc-ergo-loan-premium-penalty-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Loan-counter insurance premiums above filed rates |
| Subject right | Bank counter / policy scroll |
| Metaphor left | Premium bar above approved dotted line |

### `hindalco-rio-tinto-mahan-smelter-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Licensed smelting tech adds primary aluminium tonnes |
| Subject right | Stylised smelter potline |
| Metaphor left | Technology pipe from partner block |

### `maruti-bpcl-fuel-station-service-december-2026`

| Field | Value |
|-------|--------|
| Core idea | After-sales service moves to fuel retail forecourts |
| Subject right | Generic fuel pump canopy |
| Metaphor left | Service bay chevrons beside pump |

### `sudeep-pharma-battery-materials-dahej-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Domestic battery chemical capacity scales in phases |
| Subject right | Abstract cell cross-section |
| Metaphor left | Rising MTPA capacity blocks |

### `kwality-walls-go-zero-acquisition-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Wellness ice cream bolted onto mainstream freezer network |
| Subject right | Generic frozen dessert tub |
| Metaphor left | Ascending ticket bar + subtle wellness leaf |

### `arkade-andheri-built-to-lease-office-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Built-to-lease office adds annuity rent |
| Subject right | Mumbai high-rise office silhouette |
| Metaphor left | Lease income bars + key block |

### `apar-lessius-lamifil-belgium-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Joint control of European conductor tech |
| Subject right | Copper conductor coil |
| Metaphor left | Equal partnership dial + capital pipes |

### `grasim-gopalpur-chemicals-odisha-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Coastal SEZ land for integrated chemicals |
| Subject right | Port cranes / pipeline stacks |
| Metaphor left | Expanding acreage grid |

### `pnb-sebi-pit-warning-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Insider trading compliance lapse at PSU bank |
| Subject right | Generic bank facade |
| Metaphor left | Sealed trading-window gate |

### `gmdc-gnfc-coal-gasification-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Coal gasification feedstock for downstream chemicals |
| Subject right | Coal block / mine motif |
| Metaphor left | Syngas pipe into reactor stacks |

### `india-solar-cell-mandate-january-2026`

| Field | Value |
|-------|--------|
| Core idea | Domestic solar cells become mandatory for more project types |
| Subject right | Solar cell grid blocks |
| Metaphor left | Closing gate wedge on imports |

### `belrise-aercal-spain-acquisition-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Auto supplier buys European aerostructure platform |
| Subject right | Wing section silhouette |
| Metaphor left | Bridge bars linking India and Europe |

### `india-airport-slot-reservation-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Peak slots reserved for new airlines |
| Subject right | Runway timeline |
| Metaphor left | Highlighted wedge slice for entrants |

### `india-aircraft-manufacturing-incentive-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Subsidies to buy India-built aircraft |
| Subject right | Generic airliner outline |
| Metaphor left | Stepped subsidy bars |

### `bpcl-gst-show-cause-notices-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Large GST disputes hit oil marketer |
| Subject right | Fuel pump column |
| Metaphor left | Stacked notice ledgers |

### `india-farm-level-crop-insurance-pilot-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Plot-level yield triggers replace village averages |
| Subject right | Geo-tagged field blocks |
| Metaphor left | Diverging plot bars vs single cluster wedge |

### `kotak-rbi-indusind-ujjivan-stakes-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Regulator caps strategic bank cross-holdings |
| Subject right | Twin bank facades |
| Metaphor left | 9.99% ownership dial |

### `powergrid-manesar-sovereign-datacenter-december-2026`

| Field | Value |
|-------|--------|
| Core idea | State-owned sovereign compute campus |
| Subject right | Rack hall silhouette |
| Metaphor left | Grid tower feeding data blocks |

### `aurobindo-us-vms-acquisition-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Prescription maker buys DTC supplement shelf |
| Subject right | Capsule stack motif |
| Metaphor left | Online cart wheel |

### `patanjali-buyback-pause-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Repurchase plan halted as price falls |
| Subject right | Grocery jar silhouette |
| Metaphor left | Pause symbol over buyback arrow |

### `state-bank-amendment-foreign-cap-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Foreign ownership headroom on public sector bank |
| Subject right | Parliament column forms |
| Metaphor left | Rising cap dial |

### `bse-exchange-fees-2027-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Options tariff up, cash tariff down |
| Subject right | Split fee bars |
| Metaphor left | Up arrow on index option, down on cash |

### `chinakuri-mdo-enforcement-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Mine owner punishes outsourced operator |
| Subject right | Shaft silhouette |
| Metaphor left | Padlock on contractor badge |

### `essar-greater-noida-logistics-hub-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Hinterland freight yard at corridor crossroads |
| Subject right | Rail convergence chevrons |
| Metaphor left | Stacked container blocks |

### `battery-smart-ipo-drhp-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Swap network funded through public markets |
| Subject right | Battery bay silhouette |
| Metaphor left | Stepped station count bars |

### `tamil-nadu-annan-seer-gold-tender-december-2026`

| Field | Value |
|-------|--------|
| Core idea | State wedding coins bid at token margin |
| Subject right | Coin stack |
| Metaphor left | Divergent bid height bars |

### `bpcl-tamil-nadu-vat-penalty-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Legacy state VAT on bulk fuel transfers |
| Subject right | Dual pipeline motif |
| Metaphor left | Penalty gauge needle |

### `india-it-campus-hiring-ai-slowdown-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Fewer starter desks as AI absorbs grunt work |
| Subject right | Campus gate columns |
| Metaphor left | Narrowing funnel |

### `indigo-leap-engine-board-approval-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Engine supply and MRO locked for narrow-body decade |
| Subject right | Turbofan silhouette |
| Metaphor left | Stacked contract layers |

### `godrej-agrovet-input-pass-through-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Input inflation partly on consumer prices |
| Subject right | Feed and farm motif |
| Metaphor left | Partially filled price steps |

### `tata-motors-avinya-sanand-december-2026`

| Field | Value |
|-------|--------|
| Core idea | New Sanand capacity for premium EVs |
| Subject right | Factory and charge bolt |
| Metaphor left | Rising output curve |

### `india-htt-40-trainer-induction-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Indigenous basic trainer pipeline |
| Subject right | Trainer aircraft |
| Metaphor left | Ascending flight path |

### `gujarat-vibrant-summit-mous-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Diversified MoUs ahead of state summit |
| Subject right | Rocket and plant blocks |
| Metaphor left | Investment arrows on regional map |

### `india-supplementary-spending-fy27-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Mid-year budget top-up for subsidies and defence |
| Subject right | Stacked ledger blocks |
| Metaphor left | Fertiliser sack and rising spend bars |

### `broker-apps-retail-corporate-bonds-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Broker apps open listed bonds to small tickets |
| Subject right | Phone tile with coupon stripes |
| Metaphor left | Yield ladder bars |

### `iifl-finance-gst-gold-loan-penalty-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Large tax notice on gold-loan cash flows |
| Subject left | Gold ingot motif |
| Metaphor right | Notice slabs and arrow |

### `lupin-greenhaler-inhaler-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Lower-emission inhaler propellant |
| Subject right | Inhaler + mouthpiece silhouette |
| Metaphor left | Clean-air chevrons |

### `spicejet-dgca-audit-wage-protest-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Pay dispute meets regulator audit findings |
| Subject left | Tail fin silhouette |
| Metaphor right | Checklist ticks and placard |

### `india-exchange-delisting-five-years-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Shrinking listed universe through delistings and suspensions |
| Subject right | Exchange column facade |
| Metaphor left | Falling ticker tiles |

### `india-us-aerospace-section-232-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Security tariffs peeled off aircraft parts |
| Subject right | Machined aero bracket |
| Metaphor left | Unlocked chain on tariff bars |

### `india-us-textile-tariff-certainty-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Exporters price US orders without duty hedges |
| Subject right | Loom and fabric roll |
| Metaphor right | Steady quote line versus jagged hedge |

### `gqg-adani-enterprises-block-sale-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Institutional profit-taking in a flagship stock |
| Subject left | Large share blocks |
| Metaphor right | Flow arrows exiting a building tile |

### `punjab-sind-bank-cyber-attempt-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Attempted breach blocked before customer loss |
| Subject right | Public-sector bank facade |
| Metaphor left | Broken approval chain with shield overlay |

### `oravel-ipo-loan-prepayment-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Listing cash retires term debt |
| Subject right | Hotel / hospitality block motif |
| Metaphor left | Proceeds pipe into shrinking loan stacks |

### `tata-capital-dollar-bond-2027-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Offshore NBFC funding when hedging eases |
| Subject right | Bank / finance architecture |
| Metaphor left | Dollar arc over MTN shelf blocks |

### `svatantra-microfin-debut-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Micro lender lists at slim premium |
| Subject right | Rural credit branch facade |
| Metaphor left | Small ascending listing tick bars |

### `craftsman-sunbeam-asset-sale-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Auto supplier rationalises plant kit |
| Subject right | Factory silhouette in NCR corridor |
| Metaphor left | Asset blocks crossing transaction line |

### `odisha-investment-approvals-december-2026`

| Field | Value |
|-------|--------|
| Core idea | State clears diversified industrial and compute capex |
| Subject right | Factory / plant silhouette stack |
| Metaphor left | Rising investment bar blocks across districts |

### `lloyds-metals-panguna-copper-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Indian miner re-enters global copper via Pacific restart |
| Subject left | Open-pit mine contour |
| Metaphor right | Copper ingot stack + supply arc |

### `idfc-chandigarh-embezzlement-chargesheet-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Government deposits laundered through jewellery credits |
| Subject right | Generic bank facade |
| Metaphor left | Split arrow from vault to gold counter |

### `india-gilts-oil-retreat-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Cheaper oil eases pressure on long bond yields |
| Subject right | Generic bond coupon strip / yield curve |
| Metaphor left | Barrel silhouette fading behind a strengthening rupee motif |

### `ongc-northeast-hydrocarbon-discoveries-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Fresh onshore oil and gas options in the Northeast |
| Subject right | Stylised drilling rig / basin map |
| Metaphor left | Twin flow pipes for oil and gas |

### `bls-international-warrant-fundraise-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Visa outsourcer raises equity despite cash on hand |
| Subject right | Passport / consular counter motif |
| Metaphor left | Warrant certificates feeding acquisition blocks |

### `ge-shipping-tanker-expansion-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Tanker fleet renewal via newbuilds and second-hand buys |
| Subject right | Product tanker silhouette |
| Metaphor left | Older hull exiting as new hull enters |

### `india-electric-bus-fy27-share-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Electric buses reach double-digit share of new registrations |
| Subject right | Stylised city bus silhouette |
| Metaphor left | Pie wedge at one-tenth share |

### `jakson-powergen-ipo-bse-filing-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Backup power equipment arm moves toward a public listing |
| Subject right | Stylised diesel genset block |
| Metaphor left | Stepped listing band blocks |

### `ireda-one-lakh-crore-loan-book-december-2026`

| Field | Value |
|-------|--------|
| Core idea | State renewable lender crosses ₹1 lakh crore in outstanding loans |
| Subject right | Sun disc and wind turbine motif |
| Metaphor left | Rising loan disbursement bars |

### `fipi-refinery-export-tax-budget-ask-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Pre-Budget push to end export windfall tax on refined fuels |
| Subject right | Refinery distillation silhouette |
| Metaphor left | Funnel draining margin slice toward treasury motif |

### `straive-ai-services-ipo-december-2026`

| Field | Value |
|-------|--------|
| Core idea | AI and data services vendor lists via PE sell-down |
| Subject left | Neural network data flow |
| Metaphor right | Listing step blocks |

### `dr-reddys-ceo-succession-march-2027-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Scheduled CEO handover at a major drug exporter |
| Subject right | Lab glassware and molecule motif |
| Metaphor left | Passing baton doorways |

### `bank-of-india-digital-services-cyber-pause-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Digital channels frozen while cyber probes continue |
| Subject left | Disconnected phone and laptop links |
| Metaphor right | Shield and lock over circuits |

### `vertis-infrastructure-invIT-public-ipo-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Private road trust opens to public unitholders |
| Subject left | Stylised highway lanes |
| Metaphor right | Widening investor blocks |

### `utkarsh-microfinance-arc-portfolio-sale-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Stressed micro loans sold to reconstruction buyer |
| Subject left | Shrinking delinquent loan bars |
| Metaphor right | Transfer crate to ARC motif |

### `vodafone-idea-linkedin-takedown-order-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Court-ordered removal of social posts |
| Subject left | Feed cards with strike overlay |
| Metaphor right | Gavel and platform block |

### `wework-india-amgen-managed-office-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Phased managed office handovers for a large tenant |
| Subject left | Rising floor blocks |
| Metaphor right | Stacked office slabs on one campus |

### `karur-vysya-mobile-banking-cyber-pause-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Mobile banking channel frozen behind a shield |
| Subject left | Smartphone banking tile |
| Metaphor right | Shield over broken access line |

### `airtel-africa-nokia-fdd-mimo-zambia-december-2026`

| Field | Value |
|-------|--------|
| Core idea | More mobile data per MHz of existing spectrum |
| Subject right | Telecom tower / signal motif (no carrier logo) |
| Metaphor left | Multiple antenna beams toward clustered user nodes |

### `sebi-primary-market-debt-lead-november-2026`

| Field | Value |
|-------|--------|
| Core idea | Debt placements dominate a month when equity IPOs pause |
| Subject right | Policy / exchange architecture silhouette |
| Metaphor left | Taller debt bar stack beside shorter equity bar |

### `smfg-yes-bank-majority-acquisition-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Foreign bank control crosses majority at a rescued private lender |
| Subject left | Generic bank facade blocks (dual columns) |
| Metaphor right | Majority ownership dial past halfway + capital flow arrow |

### `us-h1b-fee-indian-it-registrations-december-2026`

| Field | Value |
|-------|--------|
| Core idea | U.S. visa fee chokes fresh H-1B registrations at Indian outsourcers |
| Subject left | Generic visa / entry stamp block (no readable text) |
| Metaphor right | Shrinking bar chart for registration volume |

### `cement-capacity-expansion-margin-squeeze-december-2026`

| Field | Value |
|-------|--------|
| Core idea | New kiln capacity lands as earnings per tonne fall |
| Subject left | Twin kiln / plant silhouettes |
| Metaphor right | Descending margin bars beside rising capacity blocks |

### `bank-credit-deposit-ratio-record-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Loans outrun deposits; lenders tap RBI liquidity |
| Subject right | Bank facade columns |
| Metaphor left | Shrinking deposit stack vs rising loan bars + liquidity pipe |

### `personal-loans-revival-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Unsecured household credit restarts after RBI risk-weight pause |
| Subject right | Smartphone / digital loan motif |
| Metaphor left | Ascending disbursement steps |

### `cyient-dlm-guidance-cut-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Scarce components delay defence EMS shipments |
| Subject left | Circuit board / aerospace motif |
| Metaphor right | Broken supply links + descending margin bars |

### `tata-trusts-charity-commissioner-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Trust regulator can freeze holding-company governance |
| Subject right | Classical column / trust architecture |
| Metaphor left | Calendar blocks + paused listing gate |

### `itc-fortune-hotels-tier-expansion-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Branded rooms spread to tier-two leisure routes |
| Subject right | Mid-rise hotel silhouettes on expressway |
| Metaphor left | Route chevrons from tier-two pins to key motifs |

### `fia-spicejet-survival-warning-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Industry lobby flags systemic airline failure risk |
| Subject right | Airport terminal silhouette |
| Metaphor left | Shrinking fleet chevrons + alarm dial |

### `info-edge-jeevansathi-cyber-disclosure-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Consumer profile data exposed without payment credentials |
| Subject right | Abstract matchmaking / résumé card stacks |
| Metaphor left | Locked wallet icon crossed out beside open profile shard |

### `iifl-finance-cash-receipt-penalty-stay-december-2026`

| Field | Value |
|-------|--------|
| Core idea | Many small cash repayments versus one legal cap |
| Subject right | Gold pledge counter silhouette |
| Metaphor left | Stacked small coins merging into one tall penalty bar with pause badge |

## File

`desk-drafts/{slug}.jpg` next to `desk-drafts/{slug}.json`; `npm run desk:publish` uploads it to the `desk-heroes` bucket.
