// Bilingual translations (Dutch with standard martial arts terminology & English)

export const WEIGHT_CLASSES = [
  { id: 'flyweight', massKg: 57, nl: 'Vlieggewicht (57 kg)', en: 'Flyweight (57 kg / 125 lb)', widthScale: 0.84, depthScale: 0.86, limbScale: 0.84, speedMul: 1.12 },
  { id: 'featherweight', massKg: 66, nl: 'Vedergewicht (66 kg)', en: 'Featherweight (66 kg / 145 lb)', widthScale: 0.91, depthScale: 0.92, limbScale: 0.91, speedMul: 1.07 },
  { id: 'lightweight', massKg: 70, nl: 'Lichtgewicht (70 kg)', en: 'Lightweight (70 kg / 155 lb)', widthScale: 0.96, depthScale: 0.96, limbScale: 0.96, speedMul: 1.03 },
  { id: 'welterweight', massKg: 77, nl: 'Weltergewicht (77 kg)', en: 'Welterweight (77 kg / 170 lb)', widthScale: 1.00, depthScale: 1.00, limbScale: 1.00, speedMul: 1.00 },
  { id: 'middleweight', massKg: 84, nl: 'Middengewicht (84 kg)', en: 'Middleweight (84 kg / 185 lb)', widthScale: 1.06, depthScale: 1.06, limbScale: 1.06, speedMul: 0.96 },
  { id: 'lightheavy', massKg: 93, nl: 'Lichtzwaargewicht (93 kg)', en: 'Light Heavyweight (93 kg / 205 lb)', widthScale: 1.13, depthScale: 1.12, limbScale: 1.12, speedMul: 0.92 },
  { id: 'heavyweight', massKg: 112, nl: 'Zwaargewicht (112 kg)', en: 'Heavyweight (112 kg / 247 lb)', widthScale: 1.22, depthScale: 1.20, limbScale: 1.20, speedMul: 0.87 }
];

export const HAIR_STYLES = [
  { id: 'short', nl: 'Kort sportief', en: 'Short Crop' },
  { id: 'buzz', nl: 'Opgeschoren / Buzz', en: 'Buzz Cut' },
  { id: 'spiky', nl: 'Stekels', en: 'Spiky' },
  { id: 'ponytail', nl: 'Paardenstaart', en: 'Ponytail' },
  { id: 'bun', nl: 'Knotje', en: 'Top Bun' },
  { id: 'bald', nl: 'Kaal', en: 'Bald' }
];

export const TRANSLATIONS = {
  nl: {
    appSubtitle: '3D Vechtsport Combinatie Simulator',
    splashSub: 'Kies je taal om de 3D Dojo te betreden',
    splashTagline: 'Oefen bekende kickboks- en bokscombinaties in 3D voor de spiegel of op de bokszak',
    splashMusicOn: '80s Synth Aan',
    splashMusicOff: '80s Synth Uit',
    splashClickMusic: 'Klik voor 80s MIDI geluid',
    langDutch: 'Nederlands',
    langEnglish: 'English',
    tabDojo: '3D Dojo',
    tabFighters: 'Vechters',
    mirrorMode: 'Spiegel',
    mirrorActive: 'Spiegel AAN',
    soundOn: 'Geluid Aan',
    soundOff: 'Geluid Uit',
    trailsOn: 'Trails Aan',
    trailsOff: 'Trails Uit',
    aimSpotsOn: 'Mikpunten AAN',
    aimSpotsOff: 'Laat mikpunten zien',
    aimSpotsLabel: 'Laat mikpunten zien',
    aimTargetPrefix: 'Mikpunt',
    collisionPrefix: '3D Contact',
    targetNames: {
      head: 'Gezicht / Kin',
      jawRight: 'Kaak / Slaap',
      jawLeft: 'Kaak / Slaap',
      liver: 'Lever (rechter ribben)',
      body: 'Maagstreek / Lichaam',
      leadThigh: 'Voorste bovenbeen'
    },
    collisionZones: {
      guard: 'Dekking geraakt (geblokt)',
      head: 'Gezicht / hoofd geraakt',
      liver: 'Lever vol geraakt',
      body: 'Lichaam / maag geraakt',
      leadThigh: 'Voorste bovenbeen geraakt',
      torso: 'Romp geraakt'
    },
    camSide: 'Ring Zij',
    camShoulder: 'Over Schouder',
    camMirror: 'Spiegel Front',
    camLow: 'Laag Dynamisch',
    camReset: 'Reset',
    filterAll: 'Alles',
    filterKickboxing: 'Kickboksen',
    filterBoxing: 'Boksen',
    diffAll: 'Alle niveaus',
    diffBasic: 'Basis',
    diffIntermediate: 'Gevorderd',
    diffPro: 'Pro',
    comboSelectLabel: 'Kies combinatie',
    play: 'Afspelen',
    pause: 'Pauze',
    loop: 'Herhaal',
    loopCountdown: 'Volgende herhaling...',
    stepPrev: 'Vorige stap',
    stepNext: 'Volgende stap',
    resetPose: 'Reset',
    intensityLabel: 'Intensiteit (Kracht)',
    speedLabel: 'Afspeelsnelheid',
    intensityLight: 'Technisch / Licht',
    intensityMedium: 'Sparring',
    intensityHard: 'Wedstrijd / Hard',
    intensityKo: 'Volle KO-kracht',
    stanceAttacker: 'Aanvaller houding',
    orthodox: 'Orthodox (Links voor)',
    southpaw: 'Southpaw (Rechts voor)',
    theoryTitle: 'Theorie & Achtergrond',
    whyItWorks: 'Waarom werkt deze combinatie?',
    defenderReactionTitle: 'Reactie van tegenstander',
    famousFighter: 'Bekende vechter(s)',
    sourceLabel: 'Bron / Systeem',
    matchupPhysics: 'Fysica & Matchup',
    heightDiff: 'Lengteverschil',
    weightImpact: 'Impactfactor',
    reachAdjust: 'Bereik',
    stepSequence: 'Stappenplan (klik om per techniek te bekijken)',
    readyStatus: 'Klaar in gevechtshouding',
    attackerRole: 'Aanvaller (Rode hoek)',
    defenderRole: 'Verdediger (Blauwe hoek)',
    fightersPageTitle: 'Vechters aanpassen',
    fightersPageDesc: 'Pas lengte, gewichtsklasse, geslacht, kapsel en uitrusting aan. Lengte en gewicht veranderen direct de 3D-proporties, slaghoeken, snelheid en hoe hard stoten en trappen worden opgevangen.',
    nameLabel: 'Naam',
    avatarLabel: '3D Vechter-model',
    genderLabel: 'Geslacht',
    male: 'Man',
    female: 'Vrouw',
    heightLabel: 'Lengte',
    weightClassLabel: 'Gewichtsklasse',
    stanceLabel: 'Gevechtshouding',
    hairStyleLabel: 'Kapsel',
    hairColorLabel: 'Haarkleur',
    skinToneLabel: 'Huidskleur',
    gloveColorLabel: 'Handschoenkleur',
    shortsColorLabel: 'Broek / Kleding',
    presetLabel: 'Snelle voorinstelling',
    presetBalanced: 'Allround Kickbokser (180 cm, 77 kg)',
    presetHeavy: 'Zwaargewicht Sloper (196 cm, 112 kg)',
    presetLight: 'Snelle Vedergewicht (168 cm, 66 kg)',
    presetFemale: 'Vrouwelijke Vechter (170 cm, 66 kg)',
    backToDojo: 'Terug naar 3D Dojo',
    impactBlocked: 'GEBLOKT',
    impactClean: 'VOL RAAK',
    impactHeavy: 'ZWARE TREFFER',
    impactEvade: 'ONTWIJKT',
    physicsSummary: (hDiff, wRatio) => {
      const hTxt = hDiff === 0
        ? 'Gelijke lengte — neutrale slaghoeken.'
        : hDiff > 0
          ? `Aanvaller is ${hDiff} cm langer — slaat licht naar beneden met extra bereik.`
          : `Aanvaller is ${Math.abs(hDiff)} cm kleiner — slaat omhoog richting kin en moet dichterbij komen.`;
      const wTxt = wRatio >= 1.15
        ? `Gewichtsvoordeel (${wRatio.toFixed(2)}×): verdediger wordt merkbaar verder teruggedrukt.`
        : wRatio <= 0.85
          ? `Zwaardere verdediger (${wRatio.toFixed(2)}×): vangt stoten en trappen stabieler op met minder terugslag.`
          : `Gelijkwaardige gewichtsklasse (${wRatio.toFixed(2)}×): gebalanceerde impact en terugslag.`;
      return `${hTxt} ${wTxt}`;
    },
    reactionLabels: {
      guard_high: 'Dekking omhoog (ribben/lever open)',
      guard_center: 'Dekking dicht in het midden (zijkant open)',
      guard_low: 'Dekking zakt omlaag (kin/hoofd open)',
      parry_jab: 'Pareert eerste stoot (ritme verstoord)',
      head_snap: 'Hoofd klapt achterover door impact',
      body_crunch: 'Krimpt ineen door lever-/lichaamstreffer',
      leg_buckle: 'Voorste been knikt weg door low kick',
      push_back: 'Wordt naar achteren geduwd uit balans',
      overextend_jab: 'Slaat mis met jab (open voor counter)',
      none: 'Staat in dekking'
    },
    mirrorHint: 'Spiegelmodus actief: beweeg mee alsof je in de spiegel kijkt!',
    dragOrbitHint: 'Sleep om te draaien • Scroll om te zoomen',
    combosCount: (n) => `${n} combinaties`
  },
  en: {
    appSubtitle: '3D Martial Arts Combination Simulator',
    splashSub: 'Choose your language to enter the 3D Dojo',
    splashTagline: 'Study famous kickboxing & boxing combinations in 3D for mirror or heavy bag practice',
    splashMusicOn: '80s Synth On',
    splashMusicOff: '80s Synth Off',
    splashClickMusic: 'Click for 80s MIDI audio',
    langDutch: 'Nederlands',
    langEnglish: 'English',
    tabDojo: '3D Dojo',
    tabFighters: 'Fighters',
    mirrorMode: 'Mirror',
    mirrorActive: 'Mirror ON',
    soundOn: 'SFX On',
    soundOff: 'SFX Off',
    trailsOn: 'Trails On',
    trailsOff: 'Trails Off',
    aimSpotsOn: 'Aim Targets ON',
    aimSpotsOff: 'Show Aim Targets',
    aimSpotsLabel: 'Show Aim Targets',
    aimTargetPrefix: 'Aim Target',
    collisionPrefix: '3D Contact',
    targetNames: {
      head: 'Face / Chin',
      jawRight: 'Jaw / Temple',
      jawLeft: 'Jaw / Temple',
      liver: 'Liver (Right Ribs)',
      body: 'Solar Plexus / Body',
      leadThigh: 'Lead Thigh'
    },
    collisionZones: {
      guard: 'Hit Guard (Blocked)',
      head: 'Face / Head Contact',
      liver: 'Clean Liver Contact',
      body: 'Body / Solar Plexus Contact',
      leadThigh: 'Lead Thigh Contact',
      torso: 'Torso Contact'
    },
    camSide: 'Ring Side',
    camShoulder: 'Over Shoulder',
    camMirror: 'Mirror Front',
    camLow: 'Low Dynamic',
    camReset: 'Reset',
    filterAll: 'All',
    filterKickboxing: 'Kickboxing',
    filterBoxing: 'Boxing',
    diffAll: 'All Levels',
    diffBasic: 'Basic',
    diffIntermediate: 'Intermediate',
    diffPro: 'Pro',
    comboSelectLabel: 'Select Combination',
    play: 'Play',
    pause: 'Pause',
    loop: 'Loop',
    loopCountdown: 'Next repetition...',
    stepPrev: 'Prev Step',
    stepNext: 'Next Step',
    resetPose: 'Reset',
    intensityLabel: 'Intensity (Power)',
    speedLabel: 'Playback Speed',
    intensityLight: 'Technical / Light',
    intensityMedium: 'Sparring',
    intensityHard: 'Fight Pace / Hard',
    intensityKo: 'Full KO Power',
    stanceAttacker: 'Attacker Stance',
    orthodox: 'Orthodox (Left Lead)',
    southpaw: 'Southpaw (Right Lead)',
    theoryTitle: 'Theory & Breakdown',
    whyItWorks: 'Why does this combination work?',
    defenderReactionTitle: 'Opponent Reaction',
    famousFighter: 'Famous Fighter(s)',
    sourceLabel: 'Source / System',
    matchupPhysics: 'Matchup Physics',
    heightDiff: 'Height Diff',
    weightImpact: 'Impact Ratio',
    reachAdjust: 'Reach',
    stepSequence: 'Strike Breakdown (click any step to inspect)',
    readyStatus: 'Ready in fighting stance',
    attackerRole: 'Attacker (Red Corner)',
    defenderRole: 'Defender (Blue Corner)',
    fightersPageTitle: 'Customize Fighters',
    fightersPageDesc: 'Adjust height, weight class, gender, hair, and gear. Height and weight directly change 3D body proportions, strike angles, speed, and how each fighter absorbs punches and kicks.',
    avatarLabel: '3D Fighter Model',
    nameLabel: 'Name',
    genderLabel: 'Gender',
    male: 'Male',
    female: 'Female',
    heightLabel: 'Height',
    weightClassLabel: 'Weight Class',
    stanceLabel: 'Fighting Stance',
    hairStyleLabel: 'Hair Style',
    hairColorLabel: 'Hair Color',
    skinToneLabel: 'Skin Tone',
    gloveColorLabel: 'Glove Color',
    shortsColorLabel: 'Shorts / Gear',
    presetLabel: 'Quick Preset',
    presetBalanced: 'All-Round Kickboxer (180 cm, 77 kg)',
    presetHeavy: 'Heavyweight Slugger (196 cm, 112 kg)',
    presetLight: 'Fast Featherweight (168 cm, 66 kg)',
    presetFemale: 'Female Striker (170 cm, 66 kg)',
    backToDojo: 'Back to 3D Dojo',
    impactBlocked: 'BLOCKED',
    impactClean: 'CLEAN HIT',
    impactHeavy: 'HEAVY IMPACT',
    impactEvade: 'EVADED',
    physicsSummary: (hDiff, wRatio) => {
      const hTxt = hDiff === 0
        ? 'Equal height — level strike angles.'
        : hDiff > 0
          ? `Attacker is ${hDiff} cm taller — punches angle slightly downward with extra reach.`
          : `Attacker is ${Math.abs(hDiff)} cm shorter — punches angle upward toward the chin and closes distance.`;
      const wTxt = wRatio >= 1.15
        ? `Weight advantage (${wRatio.toFixed(2)}×): defender absorbs noticeably stronger recoil and stagger.`
        : wRatio <= 0.85
          ? `Heavier defender (${wRatio.toFixed(2)}×): absorbs strikes more stably with reduced knockback.`
          : `Even weight class (${wRatio.toFixed(2)}×): balanced impact force and recoil.`;
      return `${hTxt} ${wTxt}`;
    },
    reactionLabels: {
      guard_high: 'Guard tightens high (ribs/liver exposed)',
      guard_center: 'Tight center shell (sides open for hooks)',
      guard_low: 'Guard drops low (chin/head exposed)',
      parry_jab: 'Parries lead jab (rhythm disrupted)',
      head_snap: 'Head snaps back from clean impact',
      body_crunch: 'Folds inward from liver/body impact',
      leg_buckle: 'Lead leg buckles from low kick impact',
      push_back: 'Pushed back off balance by teep',
      overextend_jab: 'Overextends jab (open for counter)',
      none: 'Holding tight guard'
    },
    mirrorHint: 'Mirror mode active: shadowbox facing your screen like a gym mirror!',
    dragOrbitHint: 'Drag to orbit • Scroll to zoom',
    combosCount: (n) => `${n} combinations`
  }
};

export function cmToFeetInches(cm) {
  const totalIn = cm / 2.54;
  const ft = Math.floor(totalIn / 12);
  const inches = Math.round(totalIn % 12);
  return `${ft}'${inches}"`;
}
