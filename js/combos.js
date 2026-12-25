/**
 * Researched database of 20 iconic Kickboxing & Boxing combinations.
 * Each combination includes:
 * - Bilingual name (NL / EN)
 * - Discipline ('kickboxing' | 'boxing') and Difficulty ('basic' | 'intermediate' | 'pro')
 * - Ordered steps: strike animation key, bilingual label, target zone, defender reaction,
 *   impact audio/vfx type, duration (seconds at 1.0x), impact point (0..1)
 * - Tactical theory (why it works), defender reaction summary, famous fighter(s), and historical/coaching source.
 */

export const COMBINATIONS = [
  // =========================================================================
  // KICKBOXING COMBINATIONS (10)
  // =========================================================================
  {
    id: 'kb-dutch-classic',
    bakedComboId: 'kb-dutch-classic',
    discipline: 'kickboxing',
    difficulty: 'basic',
    name: {
      nl: '★ 3D Proef-Combo: Dutch Classic (1-2-3-Low Kick)',
      en: '★ 3D Proof Combo: Dutch Classic (1-2-3-Low Kick)'
    },
    notation: 'Jab → Cross → Left Hook → Right Low Kick',
    fighter: 'Ernesto Hoost ("Mr. Perfect"), Rob Kaman, Andy Souwer',
    source: {
      nl: 'Mejiro Gym & Vos Gym — Het klassieke Nederlandse Kickbokssysteem (Jan Plas)',
      en: 'Mejiro Gym & Vos Gym — Dutch Kickboxing System (Jan Plas)'
    },
    theory: {
      nl: 'De ruggengraat van het Nederlandse kickboksen. De jab en cross dwingen de dekking van de tegenstander omhoog en naar het midden. De linker hoek laat zijn gewicht op het voorste been zakken, waardoor hij dit been niet meer kan optillen om de afsluitende rechter low kick te blokken.',
      en: 'The backbone of Dutch-style kickboxing. The jab and cross force the opponent’s guard high and tight to the center. The lead hook shifts their weight onto their lead leg, pinning it to the mat so they cannot lift it in time to check the finishing rear low kick.'
    },
    reactionSummary: {
      nl: 'Dekking sluit hoog op 1-2 → hoofd wijkt op hoek → voorste been zakt weg onder de low kick.',
      en: 'Guard shells high on 1-2 → head turns on hook → heavy weight settles on lead leg and buckles under the low kick.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.46 },
      { strike: 'cross', label: { nl: 'Cross (2)', en: 'Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'guard_center', impact: 'punch_head', duration: 0.50 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook (3)', en: 'Lead Hook (3)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.54 },
      { strike: 'rear_low_kick', label: { nl: 'Rechter Low Kick', en: 'Rear Low Kick' }, limb: 'rearShin', target: 'leadThigh', reaction: 'leg_buckle', impact: 'kick_low', duration: 0.66 }
    ]
  },
  {
    id: 'kb-hoost-special',
    discipline: 'kickboxing',
    difficulty: 'intermediate',
    name: {
      nl: 'The Hoost Special (Cross - Lever - Low Kick)',
      en: 'The Hoost Special (Cross - Liver - Low Kick)'
    },
    notation: 'Jab → Cross → Left Liver Hook → Right Low Kick',
    fighter: 'Ernesto Hoost (4× K-1 World GP Kampioen)',
    source: {
      nl: 'Dynamic Striking: Combining Punches & Kicks (Ernesto Hoost) / K-1 World Grand Prix',
      en: 'Dynamic Striking: Combining Punches & Kicks (Ernesto Hoost) / K-1 World Grand Prix'
    },
    theory: {
      nl: 'Ernesto Hoost gebruikte deze drie-lagen aanval om tegenstanders compleet te ontmantelen. De jab en cross houden de handen hoog voor het gezicht. Daardoor staat de lever wagenwijd open voor de linker leverstoot. Zodra de verdediger ineenduikt op de lever, plant hij zijn voorste voet en incasseert hij de volle rechter low kick.',
      en: 'Ernesto Hoost’s signature multi-level sequence. The jab and cross keep the defender’s hands glued to their temples, leaving the liver completely exposed. As the liver hook folds the opponent forward, their lead leg plants heavily—creating the perfect target for a chopping rear low kick.'
    },
    reactionSummary: {
      nl: 'Dekking gaat hoog op jab/cross → elleboog is te hoog waardoor leverstoot vol raakt → voorste been knikt door.',
      en: 'High guard on jab/cross → ribs wide open for liver crunch → planted lead leg buckles on the low kick.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (Setup)', en: 'Jab (Setup)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.44 },
      { strike: 'cross', label: { nl: 'Rechter Cross', en: 'Rear Cross' }, limb: 'rearGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.48 },
      { strike: 'liver_hook', label: { nl: 'Linker Leverstoot', en: 'Left Liver Hook' }, limb: 'leadGlove', target: 'liver', reaction: 'body_crunch', impact: 'punch_body', duration: 0.56 },
      { strike: 'rear_low_kick', label: { nl: 'Rechter Low Kick', en: 'Rear Low Kick' }, limb: 'rearShin', target: 'leadThigh', reaction: 'leg_buckle', impact: 'kick_low', duration: 0.66 }
    ]
  },
  {
    id: 'kb-bas-rutten-liver',
    discipline: 'kickboxing',
    difficulty: 'basic',
    name: {
      nl: 'Bas Rutten Lever-Val (1-2-Leverstoot)',
      en: 'Bas Rutten Liver Trap (1-2-Liver Hook)'
    },
    notation: 'Jab → Cross → Left Shovel Liver Shot',
    fighter: 'Bas Rutten ("El Guapo")',
    source: {
      nl: 'Bas Rutten’s Big Book of Combat / Pancrase & UFC Kampioenschap',
      en: 'Bas Rutten’s Big Book of Combat / Pancrase & UFC Championship'
    },
    theory: {
      nl: 'Bas Rutten maakte de leverstoot wereldberoemd. Door met een snelle jab en harde cross op het hoofd te dreigen, schiet de dekking van het slachtoffer reflexmatig omhoog. De linker hoek duikt direct onder de rechter elleboog door in de lever — één zuivere treffer kan een gevecht direct beëindigen.',
      en: 'Bas Rutten popularized the devastating liver shot across kickboxing and MMA. Throwing a sharp jab and heavy cross at the head causes an automatic high-guard response. Dropping your weight into a tight shovel hook underneath the right elbow targets the liver directly.'
    },
    reactionSummary: {
      nl: 'Na de jab gaat de dekking omhoog → op de cross sluit de dekking dicht → lever volledig onbeschermd!',
      en: 'Guard pops up on the jab → shells tight on the cross → liver left completely exposed for a folding body crunch!'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (Dekking omhoog)', en: 'Jab (Raise Guard)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.46 },
      { strike: 'cross', label: { nl: 'Harde Cross', en: 'Heavy Cross' }, limb: 'rearGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.50 },
      { strike: 'liver_hook', label: { nl: 'Linker Leverstoot', en: 'Left Liver Shot' }, limb: 'leadGlove', target: 'liver', reaction: 'body_crunch', impact: 'punch_body', duration: 0.62 }
    ]
  },
  {
    id: 'kb-dekkers-blitz',
    discipline: 'kickboxing',
    difficulty: 'intermediate',
    name: {
      nl: 'Ramon Dekkers Laag-Hoog Blitz',
      en: 'Ramon Dekkers Low-High Blitz'
    },
    notation: 'Jab → Right Low Kick → Left Hook → Right Cross',
    fighter: 'Ramon Dekkers ("The Diamond")',
    source: {
      nl: 'Hemmers Gym Breda / Dutch-Thai Lumpinee Stadium Era (1990s)',
      en: 'Hemmers Gym Breda / Dutch-Thai Lumpinee Stadium Era (1990s)'
    },
    theory: {
      nl: 'In tegenstelling tot eindigen met een trap, opent deze aanval met een snelle jab gevolgd door een vroege low kick. Zodra de verdediger reageert op het been en zijn handen fracties van een seconde laat zakken voor balans, stormt Dekkers naar binnen met een verwoestende linker hoek en rechter directe.',
      en: 'Instead of saving the kick for last, this sequence disrupts the defender early with a jab into an immediate low kick. As the opponent reacts to the leg and drops their hands slightly for balance, you step in with a blistering lead hook and finishing cross.'
    },
    reactionSummary: {
      nl: 'Pareert de jab → been knikt en dekking zakt even → kin staat open voor de linker hoek en cross.',
      en: 'Parries the jab → leg reacts and guard dips → chin exposed to the hook and straight right.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab', en: 'Jab' }, limb: 'leadGlove', target: 'head', reaction: 'parry_jab', impact: 'block', duration: 0.42 },
      { strike: 'rear_low_kick', label: { nl: 'Rechter Low Kick', en: 'Rear Low Kick' }, limb: 'rearShin', target: 'leadThigh', reaction: 'leg_buckle', impact: 'kick_low', duration: 0.60 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook', en: 'Lead Hook' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.52 },
      { strike: 'cross', label: { nl: 'Rechter Cross', en: 'Rear Cross' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.56 }
    ]
  },
  {
    id: 'kb-switch-body-kick',
    discipline: 'kickboxing',
    difficulty: 'basic',
    name: {
      nl: '1-2 Switch Body Kick',
      en: '1-2 Switch Body Kick'
    },
    notation: 'Jab → Cross → Switch Left Body Kick',
    fighter: 'Buakaw Banchamek, Nieky Holzken',
    source: {
      nl: 'K-1 MAX & GLORY Kickboxing Basiscombinaties',
      en: 'K-1 MAX & GLORY Kickboxing Core Sequences'
    },
    theory: {
      nl: 'De rechter cross brengt het gewicht naar voren en zet de tegenstander recht voor je vast achter zijn hoge dekking. Door bliksemsnel met de voeten te wisselen (switch step) laad je het voorste been op voor een keiharde linker trap recht op de lever en zwevende ribben.',
      en: 'The straight 1-2 pins your opponent behind a high guard. Immediately executing a quick foot switch loads your lead hip with power, whipping a left roundhouse shin kick right beneath their right elbow into the liver and ribs.'
    },
    reactionSummary: {
      nl: 'Hoge midden-dekking op 1-2 → open rechterflank incasseert de harde switch body kick.',
      en: 'High center guard on 1-2 → exposed right ribs absorb the whipping switch body kick.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.44 },
      { strike: 'cross', label: { nl: 'Cross (2)', en: 'Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'guard_center', impact: 'block', duration: 0.48 },
      { strike: 'switch_body_kick', label: { nl: 'Switch Body Kick', en: 'Switch Body Kick' }, limb: 'leadShin', target: 'liver', reaction: 'body_crunch', impact: 'kick_body', duration: 0.72 }
    ]
  },
  {
    id: 'kb-high-low-trap',
    discipline: 'kickboxing',
    difficulty: 'pro',
    name: {
      nl: 'Lichaam-naar-Hoofd Trap Val (High-Low)',
      en: 'Body-to-Head Kick Trap (High-Low)'
    },
    notation: 'Jab → Rear Body Kick → Jab → Rear High Kick',
    fighter: 'Peter Aerts ("The Dutch Lumberjack"), Giorgio Petrosyan',
    source: {
      nl: 'Fight Encyclopedia — K-1 & GLORY High-Low Conditionering',
      en: 'Fight Encyclopedia — K-1 & GLORY High-Low Conditioning'
    },
    theory: {
      nl: 'Conditionering op topniveau: de eerste harde trap naar de ribben laat de verdediger zijn arm reflexmatig omlaag brengen om de volgende trap op te vangen. Zodra dezelfde inzwaai opnieuw begint, zakt de dekking omlaag — maar dit keer zwaait het been door naar het hoofd.',
      en: 'Classic K-1 conditioning. Landing a heavy rear body kick trains the opponent to drop their lead elbow to protect the ribs. On the next entry, the exact same hip chamber tricks the defender into dropping their guard low—leaving the head completely open for the high kick.'
    },
    reactionSummary: {
      nl: 'Neemt trap op ribben → bij de 2e jab zakt dekking preventief laag → hoge trap raakt vol op de slaap!',
      en: 'Absorbs body kick → reflexively drops guard low on second setup → caught flush by the high head kick!'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (Afstand)', en: 'Jab (Range)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.44 },
      { strike: 'rear_body_kick', label: { nl: 'Rechter Body Kick', en: 'Rear Body Kick' }, limb: 'rearShin', target: 'body', reaction: 'body_crunch', impact: 'kick_body', duration: 0.66 },
      { strike: 'jab', label: { nl: 'Jab (Afleiding)', en: 'Jab (Blind)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_low', impact: 'block', duration: 0.44 },
      { strike: 'rear_high_kick', label: { nl: 'Rechter High Kick', en: 'Rear High Kick' }, limb: 'rearShin', target: 'jawRight', reaction: 'head_snap', impact: 'kick_high', duration: 0.76 }
    ]
  },
  {
    id: 'kb-verhoeven-pressure',
    discipline: 'kickboxing',
    difficulty: 'intermediate',
    name: {
      nl: 'Verhoeven Druk-Keten (Teep - 1-2-3 - Low Kick)',
      en: 'Verhoeven Pressure Chain (Teep - 1-2-3 - Low Kick)'
    },
    notation: 'Lead Teep → Jab → Cross → Left Hook → Right Low Kick',
    fighter: 'Rico Verhoeven ("The King of Kickboxing")',
    source: {
      nl: 'GLORY Heavyweight Championship Systeem (SuperPro Sportcenter)',
      en: 'GLORY Heavyweight Championship System (SuperPro Sportcenter)'
    },
    theory: {
      nl: 'Een meedogenloze drukcombinatie over 5 slagen. De voorwaartse teep (afhoudtrap) verstoort eerst het evenwicht en het ritme van de tegenstander. Direct terwijl hij zich herstelt volgt een compacte 1-2-3 boksreeks om de dekking vast te zetten, afgesloten met een harde low kick op het voorste bovenbeen.',
      en: 'A relentless 5-strike pressure chain. The lead teep breaks the opponent’s posture and rhythm first. As they regain their footing, a crisp 1-2-3 boxing barrage freezes them behind their high guard before a heavy rear low kick chops the lead leg.'
    },
    reactionSummary: {
      nl: 'Uit balans geduwd door teep → klapt dicht tijdens 1-2-3 → voorste been zwaar geraakt op uitgang.',
      en: 'Pushed off balance by teep → shells up during 1-2-3 → heavy low kick buckles the planted lead leg.'
    },
    steps: [
      { strike: 'teep', label: { nl: 'Voorste Teep', en: 'Lead Teep' }, limb: 'leadShin', target: 'body', reaction: 'push_back', impact: 'kick_body', duration: 0.56 },
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.40 },
      { strike: 'cross', label: { nl: 'Cross (2)', en: 'Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'guard_center', impact: 'punch_head', duration: 0.46 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook (3)', en: 'Lead Hook (3)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.50 },
      { strike: 'rear_low_kick', label: { nl: 'Rechter Low Kick', en: 'Rear Low Kick' }, limb: 'rearShin', target: 'leadThigh', reaction: 'leg_buckle', impact: 'kick_low', duration: 0.64 }
    ]
  },
  {
    id: 'kb-badr-body-snatcher',
    discipline: 'kickboxing',
    difficulty: 'pro',
    name: {
      nl: 'Badr Hari Body-Snatcher (1-2-Lever-Uppercut-Hook)',
      en: 'Badr Hari Body-Snatcher (1-2-Liver-Uppercut-Hook)'
    },
    notation: 'Jab → Cross → Left Liver Hook → Rear Uppercut → Left Hook',
    fighter: 'Badr Hari',
    source: {
      nl: 'Mike’s Gym Amsterdam / K-1 & GLORY Heavyweight Finishes',
      en: 'Mike’s Gym Amsterdam / K-1 & GLORY Heavyweight Finishes'
    },
    theory: {
      nl: 'Explosieve aanval die continu van hoogte en hoek wisselt. De 1-2 dwingt de handen hoog; de linker leverstoot laat de tegenstander voorover klappen; de rechter uppercut tilt het hoofd precies weer omhoog in het pad van de afsluitende linker hoek.',
      en: 'An explosive multi-angle assault. The 1-2 raises the guard; the digging left liver hook bends the defender forward; the rear uppercut drives straight up through the middle to lift their chin right into a finishing left hook.'
    },
    reactionSummary: {
      nl: 'Hoge dekking → vouwt dubbel op lever → kin omhoog gedrukt door uppercut → vol geraakt door slot-hook.',
      en: 'High shell → folds on liver shot → chin lifted by rear uppercut → snapped clean by closing hook.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.40 },
      { strike: 'cross', label: { nl: 'Cross (2)', en: 'Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.44 },
      { strike: 'liver_hook', label: { nl: 'Linker Leverstoot', en: 'Left Liver Hook' }, limb: 'leadGlove', target: 'liver', reaction: 'body_crunch', impact: 'punch_body', duration: 0.52 },
      { strike: 'rear_uppercut', label: { nl: 'Rechter Uppercut', en: 'Rear Uppercut' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.52 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook', en: 'Lead Hook' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.56 }
    ]
  },
  {
    id: 'kb-inside-low-knee',
    discipline: 'kickboxing',
    difficulty: 'pro',
    name: {
      nl: 'Inside Low Kick naar Knie-Finish',
      en: 'Inside Low Kick to Rear Knee Finish'
    },
    notation: 'Inside Low Kick → Cross → Left Hook → Rear Knee',
    fighter: 'Remy Bonjasky ("The Flying Gentleman"), Andy Souwer',
    source: {
      nl: 'Mejiro Gym / K-1 World Grand Prix Tactisch Handboek',
      en: 'Mejiro Gym / K-1 World Grand Prix Tactical Playbook'
    },
    theory: {
      nl: 'De snelle binnenkant-low kick met het voorste been trekt het voorste been van de tegenstander naar binnen en opent zijn houding. Direct daarop sluit je de afstand met een harde cross en linker hoek, en rijd je de achterste knie dwars door het midden naar de maagstreek.',
      en: 'A snappy lead inside leg kick whips the opponent’s lead foot inward, squaring their stance. You immediately step inside with a heavy cross and hook to push their hands high, driving a piercing rear knee straight into the solar plexus.'
    },
    reactionSummary: {
      nl: 'Voorste been wordt naar binnen getikt → schrikt naar hoge dekking op stoten → maag open voor harde knie.',
      en: 'Lead leg kicked inward → hands fly high against the punches → midsection wide open for the driving knee.'
    },
    steps: [
      { strike: 'lead_low_kick', label: { nl: 'Inside Low Kick', en: 'Inside Low Kick' }, limb: 'leadShin', target: 'leadThigh', reaction: 'leg_buckle', impact: 'kick_low', duration: 0.54 },
      { strike: 'cross', label: { nl: 'Rechter Cross', en: 'Rear Cross' }, limb: 'rearGlove', target: 'head', reaction: 'guard_high', impact: 'punch_head', duration: 0.48 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook', en: 'Lead Hook' }, limb: 'leadGlove', target: 'jawRight', reaction: 'guard_high', impact: 'block', duration: 0.50 },
      { strike: 'rear_knee', label: { nl: 'Rechter Knie', en: 'Rear Knee' }, limb: 'rearKnee', target: 'body', reaction: 'body_crunch', impact: 'knee', duration: 0.62 }
    ]
  },
  {
    id: 'kb-jab-teep-kick',
    discipline: 'kickboxing',
    difficulty: 'basic',
    name: {
      nl: 'Jab - Teep - Body Kick (Afstandscontrole)',
      en: 'Jab - Teep - Body Kick (Range Control)'
    },
    notation: 'Jab → Lead Teep → Rear Body Kick',
    fighter: 'Buakaw Banchamek, Samart Payakaroon',
    source: {
      nl: 'Traditioneel Muay Thai & Ring Kong Kickboxing Guide',
      en: 'Traditional Muay Thai & Ring Kong Kickboxing Guide'
    },
    theory: {
      nl: 'De perfecte combinatie om de afstand op de zak of in een partij te beheersen. De jab trekt de handen omhoog en blokkeert het zicht; de voorste teep duwt de tegenstander precies naar de ideale trapafstand; de rechter body kick komt direct erachteraan terwijl hij nog niet stabiel staat.',
      en: 'The gold standard of distance management. The jab blinds and lifts the opponent’s guard; the lead teep shoves them back to exact kicking range; the rear roundhouse body kick immediately punishes their exposed ribs before they can reset.'
    },
    reactionSummary: {
      nl: 'Handen omhoog op jab → naar achteren geduwd door teep → incasseert volle trap op de ribben.',
      en: 'Hands rise on jab → pushed backward out of stance by teep → catches full rear body kick on the ribs.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (Zicht blokkeren)', en: 'Jab (Blind)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.44 },
      { strike: 'teep', label: { nl: 'Voorste Teep', en: 'Lead Teep' }, limb: 'leadShin', target: 'body', reaction: 'push_back', impact: 'kick_body', duration: 0.56 },
      { strike: 'rear_body_kick', label: { nl: 'Rechter Body Kick', en: 'Rear Body Kick' }, limb: 'rearShin', target: 'body', reaction: 'body_crunch', impact: 'kick_body', duration: 0.68 }
    ]
  },

  // =========================================================================
  // BOXING COMBINATIONS (10)
  // =========================================================================
  {
    id: 'bx-one-two',
    discipline: 'boxing',
    difficulty: 'basic',
    name: {
      nl: 'De Klassieke Een-Twee (1-2)',
      en: 'The Classic One-Two (1-2)'
    },
    notation: 'Jab → Right Cross',
    fighter: 'Alexis Argüello, Wladimir Klitschko, Joe Louis',
    source: {
      nl: 'Championship Fighting (Jack Dempsey, 1950) & Klassieke Boksbasis',
      en: 'Championship Fighting (Jack Dempsey, 1950) & Classic Boxing Fundamentals'
    },
    theory: {
      nl: 'De fundamentele combinatie uit het boksen. De jab meet de afstand, blokkeert het zicht en dwingt een reflex uit. Zodra de jab terugtrekt draait de heup explosief in voor de rechte achterste stoot (cross) die recht door het midden van de dekking snijdt.',
      en: 'The single most fundamental combination in boxing. The jab measures distance, obscures vision, and triggers a guard reaction. As the lead hand snaps back to the chin, full hip and rear-heel rotation drives the straight cross directly down the centerline.'
    },
    reactionSummary: {
      nl: 'Dekking reageert op de jab → rechte cross slaat dwars door het midden op de kin.',
      en: 'Guard reacts to the jab → straight cross splits the centerline flush on the chin.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'parry_jab', impact: 'block', duration: 0.46 },
      { strike: 'cross', label: { nl: 'Rechter Cross (2)', en: 'Rear Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.54 }
    ]
  },
  {
    id: 'bx-double-jab-cross',
    discipline: 'boxing',
    difficulty: 'basic',
    name: {
      nl: 'Dubbele Jab - Cross (1-1-2)',
      en: 'Double Jab - Cross (1-1-2)'
    },
    notation: 'Jab → Jab → Right Cross',
    fighter: 'Muhammad Ali, Larry Holmes, Gennady Golovkin',
    source: {
      nl: 'Boxing (Edwin L. Haislet, 1940) — Ritmeverstoring & Afstand Sluiten',
      en: 'Boxing (Edwin L. Haislet, 1940) — Rhythm Disruption & Closing Distance'
    },
    theory: {
      nl: 'Tegenstanders verwachten na één jab vaak meteen een rechter directe. Door de jab te verdubbelen breek je hun timing en dwing je ze om na de eerste afweer een stap achteruit te zetten, waardoor de tweede jab de dekking openbreekt voor een vernietigende cross.',
      en: 'Defenders expect a straight right after a single jab. Doubling up the jab breaks their parry timing, closes extra distance with two small forward steps, and forces an opening for the power cross.'
    },
    reactionSummary: {
      nl: 'Pareert jab 1 → verrast door snelle jab 2 → hoofd klapt achterover door de cross.',
      en: 'Parries first jab → caught out of rhythm by second jab → head snaps back on the cross.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'parry_jab', impact: 'block', duration: 0.40 },
      { strike: 'jab', label: { nl: 'Tweede Jab (1)', en: 'Second Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.40 },
      { strike: 'cross', label: { nl: 'Rechter Cross (2)', en: 'Rear Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.54 }
    ]
  },
  {
    id: 'bx-classic-123',
    discipline: 'boxing',
    difficulty: 'basic',
    name: {
      nl: 'Klassieke 1-2-3 (Jab - Cross - Hook)',
      en: 'Classic 1-2-3 (Jab - Cross - Lead Hook)'
    },
    notation: 'Jab → Cross → Left Hook',
    fighter: 'Joe Louis, Sugar Ray Robinson, Oscar De La Hoya',
    source: {
      nl: 'Standaard 1-6 Boks-nummeringssysteem — Recht-naar-Rond Principe',
      en: 'Standard 1-6 Boxing Numbering System — Straight-to-Curved Principle'
    },
    theory: {
      nl: 'Het klassieke "midden-naar-buiten" principe: twee rechte stoten (1-2) dwingen de tegenstander om zijn handschoenen strak voor zijn neus te sluiten. Precies op dat moment zijn de zijkanten van zijn kaak onbeschermd voor de strakke linker hoek.',
      en: 'The textbook straight-to-curved formula. Two straight punches down the middle force the opponent to clamp their gloves tightly in front of their face—leaving the side of the jaw wide open for a crisp lead hook.'
    },
    reactionSummary: {
      nl: 'Sluit middendekking strak op 1-2 → zijkant van de kaak onbeschermd voor de linker hoek.',
      en: 'Clamps tight center shell on 1-2 → side of the jaw exposed to the wrapping lead hook.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_center', impact: 'block', duration: 0.44 },
      { strike: 'cross', label: { nl: 'Cross (2)', en: 'Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'guard_center', impact: 'block', duration: 0.48 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook (3)', en: 'Lead Hook (3)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.54 }
    ]
  },
  {
    id: 'bx-tyson-64',
    discipline: 'boxing',
    difficulty: 'intermediate',
    name: {
      nl: 'Mike Tyson "6-4" Peek-a-Boo',
      en: 'Mike Tyson "6-4" Peek-a-Boo'
    },
    notation: 'Slip Left → Right Body Hook → Right Uppercut',
    fighter: 'Mike Tyson ("Iron Mike")',
    source: {
      nl: 'Cus D’Amato’s Peek-a-Boo Codesysteem (Catskill Boxing Club — Code 6-4)',
      en: 'Cus D’Amato’s Peek-a-Boo Numbering System (Catskill Boxing Club — Code 6-4)'
    },
    theory: {
      nl: 'De beroemdste dubbele-hand combinatie uit de boksgeschiedenis (in Cus D’Amato’s geheime code: 6 = rechter lichaamshoek, 4 = rechter uppercut). Tyson duikt links onder een jab door, ramt een zware rechter hoek op de ribben zodat de linker elleboog van de tegenstander zakt, en haalt direct met dezelfde rechterhand een verwoestende uppercut door het midden.',
      en: 'One of the deadliest same-hand combos in boxing history (Cus D’Amato’s code 6-4). Slipping outside the opponent’s jab loads the right hip; a thudding right hook to the ribs forces their guard down, opening a clear lane for an explosive right uppercut to the chin.'
    },
    reactionSummary: {
      nl: 'Slaat mis met jab → dekking zakt door harde rechter ribbenstoot → kin volledig open voor uppercut!',
      en: 'Misses probing jab → drops guard after heavy right body hook → chin wide open for the right uppercut!'
    },
    steps: [
      { strike: 'slip_left', label: { nl: 'Slip Links (Ontwijk)', en: 'Slip Left (Evade)' }, limb: 'leadGlove', target: 'head', reaction: 'overextend_jab', impact: 'evade', duration: 0.48 },
      { strike: 'rear_body_hook', label: { nl: 'Rechter Body Hook (6)', en: 'Right Body Hook (6)' }, limb: 'rearGlove', target: 'body', reaction: 'body_crunch', impact: 'punch_body', duration: 0.52 },
      { strike: 'rear_uppercut', label: { nl: 'Rechter Uppercut (4)', en: 'Right Uppercut (4)' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.58 }
    ]
  },
  {
    id: 'bx-body-head-hook',
    discipline: 'boxing',
    difficulty: 'intermediate',
    name: {
      nl: 'Lever-naar-Hoofd Dubbele Hook (1-2-3b-3h)',
      en: 'Body-to-Head Double Hook (1-2-3b-3h)'
    },
    notation: 'Jab → Cross → Left Liver Hook → Left Head Hook',
    fighter: 'Micky Ward, Julio César Chávez, Canelo Álvarez',
    source: {
      nl: 'Mexicaanse Body-Snatcher Traditie (Ward vs. Gatti I, Ronde 5)',
      en: 'Mexican Body-Snatcher Tradition (Ward vs. Gatti I, Round 5)'
    },
    theory: {
      nl: 'Na de 1-2 op het hoofd is de lever open. De eerste linker hoek raakt hard op de lever, waardoor de rechterhand van de tegenstander direct naar beneden schiet om pijn op te vangen. Zonder pauze zwaait dezelfde linkerhand omhoog naar de nu volledig onbeschermde slaap.',
      en: 'The 1-2 pins the hands high, opening the liver for a sharp lead body hook. Instinctively, the opponent’s right hand drops to shield their ribs—allowing the exact same left hand to immediately rebound upstairs onto the exposed jaw.'
    },
    reactionSummary: {
      nl: 'Hoge dekking op 1-2 → zakt direct ineen en laat rechterhand zakken op lever → slaap open voor 2e hook!',
      en: 'High shell on 1-2 → drops right elbow in pain after liver shot → jaw wide open for upstairs hook!'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.42 },
      { strike: 'cross', label: { nl: 'Cross (2)', en: 'Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'guard_high', impact: 'block', duration: 0.46 },
      { strike: 'liver_hook', label: { nl: 'Linker Lever Hook (3b)', en: 'Left Liver Hook (3b)' }, limb: 'leadGlove', target: 'liver', reaction: 'body_crunch', impact: 'punch_body', duration: 0.52 },
      { strike: 'lead_hook', label: { nl: 'Linker Hoofd Hook (3h)', en: 'Left Head Hook (3h)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.54 }
    ]
  },
  {
    id: 'bx-canelo-uppercut-liver',
    discipline: 'boxing',
    difficulty: 'intermediate',
    name: {
      nl: 'Canelo Uppercut naar Leverstoot',
      en: 'Canelo Uppercut to Liver Setup'
    },
    notation: 'Jab → Rear Uppercut → Left Liver Hook',
    fighter: 'Canelo Álvarez, Naoya Inoue',
    source: {
      nl: 'Eddy Reynoso Gym — Moderne Counter-Body Boxing Theorie',
      en: 'Eddy Reynoso Gym — Modern Counter-Body Boxing Theory'
    },
    theory: {
      nl: 'Een van de slimste setups in het moderne topboksen. De rechter uppercut dwingt het hoofd omhoog en trekt beide ellebogen van de verdediger strak naar het midden toe. Daarmee komt de rechter ribbenkast compleet vrij voor een snoeiharde linker leverhoek.',
      en: 'One of the sharpest modern setups. After probing with the jab, driving a rear uppercut up the middle forces the opponent’s chin up and pulls their elbows tight together—exposing the right ribcage for a surgical left liver hook.'
    },
    reactionSummary: {
      nl: 'Dekking sluit smal op uppercut → rechterflank gaat wagenwijd open voor verwoestende leverstoot.',
      en: 'Elbows pull inward on the uppercut → right side opens completely for the crushing liver hook.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_center', impact: 'block', duration: 0.42 },
      { strike: 'rear_uppercut', label: { nl: 'Rechter Uppercut (6)', en: 'Rear Uppercut (6)' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.52 },
      { strike: 'liver_hook', label: { nl: 'Linker Leverstoot (3b)', en: 'Left Liver Hook (3b)' }, limb: 'leadGlove', target: 'liver', reaction: 'body_crunch', impact: 'punch_body', duration: 0.58 }
    ]
  },
  {
    id: 'bx-mayweather-pull-counter',
    discipline: 'boxing',
    difficulty: 'pro',
    name: {
      nl: 'Mayweather Pull Counter (Ontwijk - Cross - Hook)',
      en: 'Mayweather Pull Counter (Pull - Cross - Hook)'
    },
    notation: 'Pull Back (Evade) → Right Cross → Left Check Hook',
    fighter: 'Floyd Mayweather Jr.',
    source: {
      nl: 'Philly Shell / Shoulder Roll Counter Systeem (vs. Shane Mosley & Ricky Hatton)',
      en: 'Philly Shell / Shoulder Roll Counter System (vs. Shane Mosley & Ricky Hatton)'
    },
    theory: {
      nl: 'De kunst van het counteren: je lokt de jab van je tegenstander uit en trekt je bovenlichaam net 10 cm naar achteren zodat de handschoen rakelings langs je kin vliegt. Terwijl zijn arm nog gestrekt is en niet terug kan naar zijn dekking, schiet jouw rechter cross bliksemsnel door het gat, gevolgd door een korte linker hook.',
      en: 'Masterclass counter-punching. Baiting the opponent’s jab, you pull your head back just inches so the glove sails past your chin. While their arm is still extended and cannot retract to guard, your loaded rear cross fires straight down the pipe, followed by a tight check hook.'
    },
    reactionSummary: {
      nl: 'Verdediger stapt in met jab maar mist → volledig open voor de directe pull-counter cross en hook!',
      en: 'Opponent overextends jab and misses → caught mid-retraction by lightning counter cross and hook!'
    },
    steps: [
      { strike: 'pull_back', label: { nl: 'Pull Back (Ontwijk)', en: 'Pull Back (Evade)' }, limb: 'rearGlove', target: 'head', reaction: 'overextend_jab', impact: 'evade', duration: 0.48 },
      { strike: 'cross', label: { nl: 'Counter Cross (2)', en: 'Counter Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.48 },
      { strike: 'lead_hook', label: { nl: 'Linker Check Hook (3)', en: 'Lead Check Hook (3)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.52 }
    ]
  },
  {
    id: 'bx-sugar-ray-symphony',
    discipline: 'boxing',
    difficulty: 'pro',
    name: {
      nl: 'Sugar Ray 5-Stoten Symfonie (1-2-3-6-3)',
      en: 'Sugar Ray 5-Punch Symphony (1-2-3-6-3)'
    },
    notation: 'Jab → Cross → Left Hook → Rear Uppercut → Left Hook',
    fighter: 'Sugar Ray Robinson',
    source: {
      nl: 'Golden Age Boxing Anthology — Vloeiend Hoek- & Ritmewisselen',
      en: 'Golden Age Boxing Anthology — Fluid Angle & Level Switching'
    },
    theory: {
      nl: 'Sugar Ray Robinson stond bekend om vloeiende 5-stoten combinaties waarbij elke stoot het lichaam natuurlijk oplaadt voor de volgende. Recht (1-2), rond (3), opwaarts door het midden (6) en opnieuw rond (3) — de verdediger kan onmogelijk al deze invalshoeken achter elkaar blokken.',
      en: 'Sugar Ray Robinson perfected flowing multi-angle combinations where every punch kinetically loads the next. Straight (1-2), horizontal (3), vertical up the middle (6), and closing horizontal (3)—overwhelming any static guard.'
    },
    reactionSummary: {
      nl: 'Dekking wisselt van midden naar zijkant → opengespleten door uppercut → slot-hook landt zuiver.',
      en: 'Guard scrambles center-to-side → split upward by uppercut → closing lead hook lands flush.'
    },
    steps: [
      { strike: 'jab', label: { nl: 'Jab (1)', en: 'Jab (1)' }, limb: 'leadGlove', target: 'head', reaction: 'guard_center', impact: 'block', duration: 0.38 },
      { strike: 'cross', label: { nl: 'Cross (2)', en: 'Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'guard_center', impact: 'punch_head', duration: 0.42 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook (3)', en: 'Lead Hook (3)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.46 },
      { strike: 'rear_uppercut', label: { nl: 'Rechter Uppercut (6)', en: 'Rear Uppercut (6)' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.48 },
      { strike: 'lead_hook', label: { nl: 'Slot Hook (3)', en: 'Closing Hook (3)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.54 }
    ]
  },
  {
    id: 'bx-body-jab-overhand',
    discipline: 'boxing',
    difficulty: 'basic',
    name: {
      nl: 'Body Jab naar Overhand Right (1b-Overhand-3)',
      en: 'Body Jab to Overhand Right (1b-Overhand-3)'
    },
    notation: 'Body Jab → Overhand Right → Left Hook',
    fighter: 'Manny Pacquiao, Floyd Mayweather, Dmitry Bivol',
    source: {
      nl: 'Level-Change Boksbasis — Hoogtewisseling',
      en: 'Level-Change Boxing Fundamentals'
    },
    theory: {
      nl: 'Door door de knieën te zakken voor een lage jab naar de maag (body jab), trek je de blik en de handen van je tegenstander naar beneden. Direct vanuit die lage houding komt de overhand right met een hoge boog over zijn linker schouder heen naar de kin, gevolgd door een linker hoek.',
      en: 'Dropping your level to stab a low jab to the solar plexus draws the defender’s eyes and gloves downward. From that coiled posture, a looping overhand right arcs right over their dropped lead shoulder, followed by a clean left hook.'
    },
    reactionSummary: {
      nl: 'Handen zakken omlaag op de body jab → hoofd volledig open voor de overhand right en linker hook.',
      en: 'Hands drop to block the body jab → head exposed to the arcing overhand right and follow-up hook.'
    },
    steps: [
      { strike: 'body_jab', label: { nl: 'Lage Body Jab (1b)', en: 'Low Body Jab (1b)' }, limb: 'leadGlove', target: 'body', reaction: 'guard_low', impact: 'punch_body', duration: 0.48 },
      { strike: 'overhand_right', label: { nl: 'Overhand Right', en: 'Overhand Right' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.56 },
      { strike: 'lead_hook', label: { nl: 'Linker Hook (3)', en: 'Lead Hook (3)' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.52 }
    ]
  },
  {
    id: 'bx-gazelle-hook',
    discipline: 'boxing',
    difficulty: 'pro',
    name: {
      nl: 'Gazelle Hook Blitz (1b - Gazelle Hook - Cross)',
      en: 'Gazelle Hook Blitz (1b - Gazelle Hook - Cross)'
    },
    notation: 'Body Jab → Leaping Left Gazelle Hook → Right Cross',
    fighter: 'Floyd Patterson, Mike Tyson',
    source: {
      nl: 'Cus D’Amato Peek-a-Boo Systeem (Floyd Patterson’s signature Gazelle Punch)',
      en: 'Cus D’Amato Peek-a-Boo System (Floyd Patterson’s Signature Gazelle Punch)'
    },
    theory: {
      nl: 'Een explosieve techniek voor kortere vechters of om razendsnel afstand te overbruggen. De lage body jab laat de tegenstander naar beneden kijken en laadt jouw voorste been als een veer. Met een springende opwaartse boog (Gazelle Hook) vlieg je naar binnen op de kin, direct gevolgd door een zware cross.',
      en: 'An explosive gap-closing combo ideal against taller opponents. The low body jab drops their guard and coils your lead leg like a spring. Launching upward with a leaping left Gazelle Hook catches them off-guard before a heavy rear cross finishes the sequence.'
    },
    reactionSummary: {
      nl: 'Zakt met dekking naar de body jab → verrast door explosieve springende hook → teruggedrukt door cross.',
      en: 'Drops hands for body jab → stunned by explosive leaping Gazelle Hook → snapped back by rear cross.'
    },
    steps: [
      { strike: 'body_jab', label: { nl: 'Lage Body Jab (Laad)', en: 'Low Body Jab (Load)' }, limb: 'leadGlove', target: 'body', reaction: 'guard_low', impact: 'punch_body', duration: 0.48 },
      { strike: 'gazelle_hook', label: { nl: 'Gazelle Hook', en: 'Leaping Gazelle Hook' }, limb: 'leadGlove', target: 'jawRight', reaction: 'head_snap', impact: 'punch_head', duration: 0.58 },
      { strike: 'cross', label: { nl: 'Rechter Cross (2)', en: 'Rear Cross (2)' }, limb: 'rearGlove', target: 'head', reaction: 'head_snap', impact: 'punch_head', duration: 0.52 }
    ]
  }
];
