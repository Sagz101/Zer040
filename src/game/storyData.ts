import { CampaignEndingId, CareerLevelId, StoryBeatPayload, StoryChoiceId } from '../types/game';

export interface StoryCharacterBio {
  id: 'tadala' | 'mercy' | 'banda' | 'joe' | 'kachingwe' | 'nkhoma' | 'yami';
  name: string;
  faction: 'zero40' | 'police990' | 'directorate040' | 'civilian' | 'antagonist';
  roleEn: string;
  roleNy: string;
  summaryEn: string;
  summaryNy: string;
  wantEn: string;
  wantNy: string;
}

export interface NarrativeTextPair {
  en: string;
  ny: string;
}

export interface RolePayoffSpec {
  role: 'driver' | 'police' | 'directorate';
  titleEn: string;
  titleNy: string;
  leadCharacter: string;
  creedEn: string;
  creedNy: string;
  shiftEn: string;
  shiftNy: string;
}

export interface LilongweSetPieceSpec {
  id: string;
  chapter: CareerLevelId;
  titleEn: string;
  titleNy: string;
  districtEn: string;
  districtNy: string;
  fantasyEn: string;
  fantasyNy: string;
}

export const CAMPAIGN_PREMISE: NarrativeTextPair = {
  en: 'LL 402 MW is not just a licence plate—it is Tadala Mwale’s late father’s cold-chain courier permit, staked against Auntie Mercy’s Capital Garage roof. When an inside fixer clones that plate onto a silver diesel-runner to hide diverted clinic fuel, one revoked permit threatens Mercy’s livelihood, three lakeside clinics’ generators, and Tadala’s last link to her father. To clear LL 402 MW, she has to outrun the city’s ANPR grid, turn rival officers into witnesses, and fly the raw ledger past Lilongwe before the morning purge.',
  ny: 'LL 402 MW si nambala chabe—ndi chilolezo cha makalata chomwe bambo ake a Tadala anamusiya, chomwe Auntie Mercy anaika ngati chikole cha Capital Garage. Wina atatengera nambalayo pa galimoto yotuwa yonyamula mafuta abedwa a zipatala, Tadala ayenera kuthawa kamera za ANPR, kupeza umboni, ndi kuupereka ku Chisamba asanaononge garaji ya Mercy ndi zipatala zitatu.',
};

export const STORY_TONE_AND_RULES = {
  toneEn: 'Grounded, urgent, street-warm Malawian pursuit drama where every siren answers to paperwork, family surety, and who pays when the fuel stops arriving.',
  toneNy: 'Nkhani ya liwiro yeniyeni ya ku Malawi komwe chenjezo lirilonse limakhudza banja, garaji, ndi mafuta a zipatala.',
  dialogueRules: [
    {
      en: 'Dispatch first, poetry never: keep every radio line under two breathy beats so players read it at 140 km/h.',
      ny: 'Chidule pa wailesi: mawu achidule oti oendetsa awerenge ali pa liwiro.',
    },
    {
      en: 'Local weight in every noun: anchor pressure in real stakes—axle weights, minibus stages, cold-chain diesel, garage surety, and morning tribunal desks.',
      ny: 'Mawu a m’derali: kulemera kwa galimoto, siteshoni za minibasi, mafuta a chipatala, ndi garaji ya Mercy.',
    },
    {
      en: 'Natural EN/Chichewa code-switching: let warmth and urgency slip into Chichewa greetings and warnings (Tiyeni, Dikirani, Samalani, Bambo), never forced textbook translations.',
      ny: 'Chichewa ndi Chingerezi mwachilengedwe: mawu ngati Tiyeni, Dikirani, Samalani popanda kukakamiza.',
    },
  ] as NarrativeTextPair[],
};

export const ANTI_CLICHE_RULES: NarrativeTextPair[] = [
  {
    en: 'No neon-rain cyberpunk clichés, megacorps, or hacker wizards—Lilongwe 2063 is sunlit tarmac, red dust, corrugated market roofs, and overworked civic servers.',
    ny: 'Palibe nthano za cyberpunk—Lilongwe 2063 ndi dzuwa, fumbi lofiira, misika, ndi maofesi a boma.',
  },
  {
    en: 'No American cop-show banter or shoot-first antiheroes—Police 990 protects neighbours and emergency lanes; Directorate 040 trusts audit trails.',
    ny: 'Palibe khalidwe la apolisi a ku America—990 amateteza anthu; 040 amatsatira zolembedwa.',
  },
  {
    en: 'No cutscene lectures or mustache-twirling villains—reveal the clone plate through gantry snaps, weighbridge logs, and mid-chase radio friction.',
    ny: 'Palibe mauthenga aatali—umboni ukumveka kudzera pa kamera, Weighbridge, ndi wailesi.',
  },
];

export const CENTRAL_MYSTERY = {
  questionEn: 'Who cloned LL 402 MW—and why that specific permit?',
  questionNy: 'Ndani anatengera nambala LL 402 MW—ndi chifukwa chiyani?',
  answerEn: 'Deputy Director Lloyd Nkhoma cloned LL 402 MW because Tadala’s father’s legacy cold-chain permit carries automatic after-hours clearance on M1 clinic corridors. A silver-grey utility sedan borrows the plate to haul diverted relief diesel to private contractors while Nkhoma’s override signature mutes the weighbridge alarms. No long flashback explains it—you assemble the chain chase by chase: ANPR snapshot (Ch.1), 2,400 kg axle mismatch (Ch.2), forged freight stamp (Ch.3), live dispatch override (Ch.4), and tribunal gate seal (Ch.5).',
  answerNy: 'Deputy Director Nkhoma anatengera LL 402 MW chifukwa chilolezo cha bambo ake a Tadala chimalola kuyenda usiku pa msewu wa M1. Galimoto yotuwa imanyamula mafuta abedwa a zipatala. Umboni umasonkhanitsidwa sitepe ndi sitepe: kamera (Ch.1), kulemera kwa 2,400 kg (Ch.2), chidindo chabodza (Ch.3), lamulo la pa wailesi (Ch.4), ndi chipata cha mboni (Ch.5).',
};

export const ROLE_SWITCH_PAYOFF: RolePayoffSpec[] = [
  {
    role: 'driver',
    titleEn: 'Courier · Tadala Mwale (LL 402 MW)',
    titleNy: 'Woyendetsa · Tadala Mwale (LL 402 MW)',
    leadCharacter: 'Tadala Mwale & Auntie Mercy',
    creedEn: 'Keep the wheels clean, save Mercy’s garage, and get the clinic ledger past the purge.',
    creedNy: 'Sungani garaji ya Mercy ndi kupereka buku la zipatala.',
    shiftEn: 'Every corner is personal: your father’s permit is on the line and every siren treats you like a ghost convoy.',
    shiftNy: 'Mpikisano wonse ndi waumwini chifukwa cha chilolezo cha bambo ake.',
  },
  {
    role: 'police',
    titleEn: 'Malawi Police Service · Unit 990',
    titleNy: 'Apolisi a Malawi · Gulu 990',
    leadCharacter: 'Sgt. Kondwani Banda (990-01)',
    creedEn: 'Protect commuters first, verify before blocking a road, and refuse to become a cover-up’s muscle.',
    creedNy: 'Tetezani anthu poyamba ndipo tsimikizirani musanatseke msewu.',
    shiftEn: 'Flipping to 990 shifts the fantasy from survival to stewardship: you keep Old Town crossings safe, untangle M1 collisions, and feel the sting when Directorate overrides send you after the wrong car.',
    shiftNy: 'Mukakhala 990, mumateteza anthu ndi misewu ndipo mumamva chifukwa chomwe malamulo a Directorate amavutira.',
  },
  {
    role: 'directorate',
    titleEn: 'Road Traffic Directorate · 040 MG',
    titleNy: 'Road Traffic Directorate · 040 MG',
    leadCharacter: 'Insp. Mphatso Kachingwe (040 MG 001)',
    creedEn: 'The plate scanner is only as honest as the office signing its exceptions.',
    creedNy: 'Sikana ya nambala ndi yokhulupirika ngati ofesi yomwe imasaina chilolezo.',
    shiftEn: 'Flipping to 040 MG puts the ANPR grid in your hands: dismissing decoys, checking axle weights, and realising a silver sedan carrying Tadala’s plate keeps disappearing off your own command’s ledger.',
    shiftNy: 'Mukakhala 040 MG, mumawerenga sikana za ANPR ndikuona zolemba zabodza zokhala m’manja mwa akulu anu.',
  },
];

export const LILONGWE_SET_PIECES: LilongweSetPieceSpec[] = [
  {
    id: 'sp_anpr_gantry',
    chapter: 1,
    titleEn: 'Capital M1 ANPR Gantry',
    titleNy: 'Kamera ya ANPR pa M1 Capital',
    districtEn: 'Capital Centre · M1 North',
    districtNy: 'Capital Centre · M1 Kumpoto',
    fantasyEn: 'A sunlit overhead scanner flashes LL 402 MW while displaying a silver diesel-runner—forcing a split-second route choice right off Mercy’s tarmac.',
    fantasyNy: 'Kamera ikuwala LL 402 MW pamene ikuwonetsa galimoto ina yotuwa—kupangitsa kusankha msewu mwachangu.',
  },
  {
    id: 'sp_market_cut',
    chapter: 1,
    titleEn: 'Old Town Market Cut-Through',
    titleNy: 'Misewu ya Msika wa Old Town',
    districtEn: 'Old Town & Market Corridor',
    districtNy: 'Old Town ndi Msika',
    fantasyEn: 'Break Police 990 sightlines between corrugated stalls, minibus bays, and dust shoulders without clipping pedestrians.',
    fantasyNy: 'Thawani apolisi 990 pakati pa masitolo ndi minibasi popanda kugunda anthu.',
  },
  {
    id: 'sp_courier_yard',
    chapter: 1,
    titleEn: 'West Rail Courier Yard',
    titleNy: 'Bwalo la Kalata ku West Rail',
    districtEn: 'West Rail Service Road',
    districtNy: 'West Rail Service Road',
    fantasyEn: 'Bail out on foot beside idling freight sheds, grab the raw dispatch log before it is wiped, and lose your tail before rolling back into Mercy’s garage.',
    fantasyNy: 'Tulukani pansi pafupi ndi njanji, tengani buku laumboni, ndikubwerera kwa Mercy popanda kuthamangitsidwa.',
  },
  {
    id: 'sp_weighbridge',
    chapter: 2,
    titleEn: 'M1 Weighbridge Second Sighting',
    titleNy: 'Umboni Wachiwiri ku Weighbridge',
    districtEn: 'M1 Haulage Corridor',
    districtNy: 'Msewu wa M1',
    fantasyEn: 'Thread slow diesel lorries through the axle-scale apron as 040 MG sedans log 2,400 kg of stolen fuel under your featherweight rally coupe’s plate.',
    fantasyNy: 'Dutsani malole pa sikeli pamene 040 MG ikulemba 2,400 kg pa nambala ya galimoto yanu.',
  },
  {
    id: 'sp_ridge_fog',
    chapter: 3,
    titleEn: 'Blantyre Ridge Switchback Fog',
    titleNy: 'Chifunga cha Mapiri a Blantyre',
    districtEn: 'Highland Switchbacks',
    districtNy: 'Mapiri a Kumwera',
    fantasyEn: 'Climb blinding highland bends past stalled haulage and a tense hilltop roadblock bay while deciding whether Kachingwe can be trusted with proof.',
    fantasyNy: 'Kwerani mapiri a chifunga ndikusankha ngati Kachingwe angakhulupiriridwe.',
  },
  {
    id: 'sp_runway18',
    chapter: 5,
    titleEn: 'Chisamba Runway 18 & Lakeshore Gate',
    titleNy: 'Runway 18 ya Chisamba ndi Chipata cha Nyanja',
    districtEn: 'Chisamba Airstrip · Lake Corridor',
    districtNy: 'Chisamba · Nyanja ya Malawi',
    fantasyEn: 'Spool the Dornier 228 out of locked-down Lilongwe, dodge private rotorcraft spotlight traps over the lake haze, and deliver the sealed ledger on wheels to the tribunal gate.',
    fantasyNy: 'Ulutsani Dornier 228 kuchoka ku Lilongwe, thawani helikopita, ndi kukapereka umboni ku chipata.',
  },
];

export const CAMPAIGN_CAST: StoryCharacterBio[] = [
  {
    id: 'tadala',
    name: 'Tadala Mwale',
    faction: 'zero40',
    roleEn: 'Protagonist · Cold-Chain Courier (LL 402 MW)',
    roleNy: 'Woyendetsa Kalata · LL 402 MW',
    summaryEn: 'Fast, stubborn, and fiercely loyal to the clinics on her father’s old route. Losing LL 402 MW means losing her father’s name and Auntie Mercy’s mortgaged garage. Her flaw is trying to carry every chase solo instead of trusting the people beside her.',
    summaryNy: 'Wachangu, wouma mtima komanso wokhulupirika ku zipatala za bambo ake. Kutaya LL 402 MW ndi kutaya garaji ya Mercy.',
    wantEn: 'Clear her father’s permit, save Mercy’s garage, and keep three rural clinics running.',
    wantNy: 'Kuyeretsa chilolezo cha bambo ake ndi kupulumutsa garaji ya Mercy.',
  },
  {
    id: 'mercy',
    name: 'Auntie Mercy Chirwa',
    faction: 'zero40',
    roleEn: 'Capital Garage Owner & Radio Zero40',
    roleNy: 'Mwini Capital Garage · Wailesi ya Zero40',
    summaryEn: 'A sharp-tongued former rally mechanic who co-signed Tadala’s permit with her garage lease. She tunes the coupe, runs the encrypted Zero40 band, and tells Tadala the hard truth when pride starts risking both of their roofs.',
    summaryNy: 'Makanika wokalamba wa mpikisano yemwe anaika garaji yake ngati chikole cha LL 402 MW. Amatsogolera Tadala pa wailesi.',
    wantEn: 'Keep Tadala alive, her bay doors open, and Lilongwe’s couriers off somebody else’s scapegoat list.',
    wantNy: 'Kuteteza Tadala ndi kusunga Capital Garage.',
  },
  {
    id: 'banda',
    name: 'Sgt. Kondwani Banda',
    faction: 'police990',
    roleEn: 'Police 990 Rapid Response · Callsign 990-01',
    roleNy: 'Apolisi 990 · Callsign 990-01',
    summaryEn: 'Twelve years working M1 collisions and Old Town market patrols. Dry, street-tired, and allergic to paperwork cowboys, Banda wants clean stops and safe pedestrians—not chasing a courier because a Directorate desk flashed red.',
    summaryNy: 'Msilikali wa 990 wazaka 12 pa M1. Amaopa kuyambitsa ngozi m’misika chifukwa cha malamulo aakulu a Directorate.',
    wantEn: 'Stop his pickups from being used as muscle in a cover-up and get civilians home intact.',
    wantNy: 'Kuteteza anthu ndi kuletsa apolisi kugwiritsidwa ntchito mobisa.',
  },
  {
    id: 'kachingwe',
    name: 'Inspector Mphatso Kachingwe',
    faction: 'directorate040',
    roleEn: 'Directorate 040 MG Pursuer · 040 MG 001',
    roleNy: 'Woyang’anira wa 040 MG · 040 MG 001',
    summaryEn: 'A meticulous highway auditor who believes rules protect ordinary Malawians—and frequently clashes with Sgt. Banda over pace versus procedure. He enforces the LL 402 MW alert until the axle weights prove his own command tampered with the log.',
    summaryNy: 'Msilikali wachilungamo wa Directorate yemwe amakhulupirira malamulo mpaka umboni utasonyeza kuti akulu ake anasokoneza.',
    wantEn: 'Build an audit trail clean enough to survive an internal tribunal—even if it burns his career.',
    wantNy: 'Kusunga umboni woona womwe ungatsutse achinyengo m’bungwe lake.',
  },
  {
    id: 'joe',
    name: 'Bambo Joe',
    faction: 'civilian',
    roleEn: 'Lilongwe–M1 Minibus Driver',
    roleNy: 'Dalaivala wa Minibasi pa M1',
    summaryEn: 'Runs the loudest voice on the M1 matola grapevine. Knows every pothole, informal hand-signal, and staged roadblock between Old Town and the Weighbridge. Stop for his breakdown and the whole corridor opens; blow past him and you drive blind.',
    summaryNy: 'Amadziwa mabowo ndi zotsekera zonse pa M1. Ngati mumuthandiza, minibasi zonse zikuchenjezani.',
    wantEn: 'Keep his passengers moving safely and make sure the rich men driving silver sedans stop wrecking the shoulder.',
    wantNy: 'Kuyendetsa anthu bwino ndi kuletsa magalimoto abodza pa M1.',
  },
  {
    id: 'nkhoma',
    name: 'Deputy Director Lloyd Nkhoma',
    faction: 'antagonist',
    roleEn: 'Senior Directorate Logistics Fixer',
    roleNy: 'Wachiwiri kwa Mtsogoleri wa Directorate',
    summaryEn: 'A senior logistics fixer who built an off-book transport fund after repeated procurement failures. He tells himself that diverting clinic fuel and relief cargo is temporary and necessary; when contractors and officials become dependent on the scheme, he clones plates and buries manifests to protect the network and his position. His rationalisation explains the conspiracy; it does not excuse it.',
    summaryNy: 'Mtsogoleri wobisika amene anayika mbendera pa LL 402 MW kuti abise ndalama za mafuta a zipatala.',
    wantEn: 'Keep his shadow reserve buried until the morning server purge washes his signature clean.',
    wantNy: 'Kubisa siginecha yake asanapezeke pa ofesi.',
  },
  {
    id: 'yami',
    name: 'Captain Yamikani "Yami" Gondwe',
    faction: 'civilian',
    roleEn: 'Bush Pilot · Chisamba Airstrip',
    roleNy: 'Woyendetsa Ndege · Chisamba',
    summaryEn: 'An unhurried bush pilot who learned half his crosswind habits from Auntie Mercy’s old rally notes. He will put the Dornier 228 on Runway 18, but refuses to run a reckless getaway—only the ledger buys a seat.',
    summaryNy: 'Woyendetsa ndege wodekha yemwe amaphunzira ndi Auntie Mercy. Amakwera ndege chifukwa cha umboni wokha.',
    wantEn: 'Fly the evidence out clean without trading Lilongwe’s airstrip for a smuggling strip.',
    wantNy: 'Kuwuluka ndi umboni woona ndikusamala bwalo la Chisamba.',
  },
];

export interface ChapterNarrativeSpec {
  level: CareerLevelId;
  chapterTitleEn: string;
  chapterTitleNy: string;
  emotionalBeatEn: string;
  emotionalBeatNy: string;
  pursuitFantasyEn: string;
  pursuitFantasyNy: string;
  decisionEn: string;
  decisionNy: string;
  setupEn: string;
  setupNy: string;
  twistEn: string;
  twistNy: string;
  payoffEn: string;
  payoffNy: string;
  setPieceTitleEn: string;
  setPieceTitleNy: string;
  miniObjectiveEn: string;
  miniObjectiveNy: string;
  unlockSummaryEn: string;
  unlockSummaryNy: string;
  parTimeSec: number;
  goldTimeSec: number;
  introBeats: StoryBeatPayload[];
  midBeat?: StoryBeatPayload;
  choiceBeat?: StoryBeatPayload;
  outroBeat: StoryBeatPayload;
}

export const CAMPAIGN_CHAPTERS: Record<CareerLevelId, ChapterNarrativeSpec> = {
  1: {
    level: 1,
    chapterTitleEn: 'Chapter 1 · The Duplicate',
    chapterTitleNy: 'Mutu 1 · Nambala Yabedwa',
    emotionalBeatEn: 'Pride meets panic—Mercy’s garage lease rides on Tadala’s father’s plate.',
    emotionalBeatNy: 'Garaji ya Mercy ili pangozi chifukwa cha nambala ya bambo ake a Tadala.',
    pursuitFantasyEn: 'First flash of the M1 ANPR gantry, split-route street evasion, and a tense on-foot terminal grab.',
    pursuitFantasyNy: 'Kamera ya ANPR pa M1, kuthawa m’misewu itatu, ndi kutenga umboni pansi.',
    decisionEn: 'Choose your escape corridor off M1: Boulevard, Old Town Market, or West Rail Service Road.',
    decisionNy: 'Sankhani msewu: Boulevard, Market Street, kapena West Rail Service Road.',
    setupEn: 'Leave Auntie Mercy’s Capital Garage and roll under the M1 ANPR gantry. A cloned LL 402 MW trips a red alert, putting Mercy’s bay and three clinic fuel drops on the block.',
    setupNy: 'Tulukani ku Capital Garage ya Auntie Mercy ndikudutsa kamera ya M1 ANPR komwe LL 402 MW yabedwa yayimba chenjezo.',
    twistEn: 'The gantry flags a Silver-Grey Utility Sedan wearing LL 402 MW—hauling diesel drums. Pick Boulevard, Market, or West Rail Service Road, slip Sgt. Banda’s 990 units, and pull the dispatch log on foot.',
    twistNy: 'Kamera yaona galimoto yotuwa yonyamula mafuta yokhala ndi LL 402 MW. Sankhani msewu, thawani 990 ya Sgt. Banda, ndipo tengani umboni ku West Rail.',
    payoffEn: 'Return to North Garage Entrance with zero heat so Auntie Mercy locks Evidence Step 1 and keeps her workshop open.',
    payoffNy: 'Bwererani ku North Garage popanda apolisi kuti Mercy alembe Umboni Woyamba.',
    setPieceTitleEn: 'M1 ANPR Gantry & Escape Corridors',
    setPieceTitleNy: 'Kamera ya M1 ANPR & Misewu Yobisala',
    miniObjectiveEn: 'Clean Run: Recover the Courier Terminal log & return to Auntie Mercy with >= 82% hull and zero tickets.',
    miniObjectiveNy: 'Ulendo wabwino: Tengani umboni ku Courier Terminal ndi kubwerera kwa Mercy popanda faini.',
    unlockSummaryEn: 'Unlocks Zero40 Callsign Badge, Evidence Step 1 & Flip Sides Preview',
    unlockSummaryNy: 'Tsegulani Baji ya Zero40 & Umboni Woyamba',
    parTimeSec: 110,
    goldTimeSec: 75,
    introBeats: [
      {
        id: 'ch1_intro_1',
        chapter: 1,
        speaker: 'Auntie Mercy',
        speakerRoleEn: 'Capital Garage · Zero40',
        speakerRoleNy: 'Capital Garage · Zero40',
        textEn: 'My roof is staked on your dad’s plate, Tadala. Roll north under the M1 gantry—and pull the West Rail log before somebody scrubs LL 402 MW.',
        textNy: 'Garaji yanga ili pa nambala ya bambo ako, Tadala. Dutsa M1 gantry—katenge umboni ku West Rail asanafute LL 402 MW.',
        durationSec: 4.4,
      },
      {
        id: 'ch1_intro_2',
        chapter: 1,
        speaker: 'Tadala',
        speakerRoleEn: 'LL 402 MW · Cold-Chain Courier',
        speakerRoleNy: 'LL 402 MW · Woyendetsa',
        textEn: 'Three lakeside clinics lose cold-chain fuel by Friday. If a clone sedan killed my permit, I am bringing the receipt straight back to this bay.',
        textNy: 'Zipatala zitatu zitha mafuta Lachisanu. Ndibweretsa umboni woona ku garaji ino.',
        durationSec: 4.2,
      },
    ],
    midBeat: {
      id: 'ch1_mid_gantry',
      chapter: 1,
      speaker: 'Sgt. Banda',
      speakerRoleEn: 'Police 990-01 · Old Town Band',
      speakerRoleNy: 'Apolisi 990-01',
      textEn: 'Hold up—gantry just flashed LL 402 MW as a silver diesel wagon! Directorate says box the coupe. Keep market lanes clear, 990!',
      textNy: 'Dikirani—kamera yaona galimoto yotuwa yonyamula mafuta! Samalani anthu m’msika, 990!',
      durationSec: 4.3,
    },
    outroBeat: {
      id: 'ch1_outro',
      chapter: 1,
      speaker: 'Auntie Mercy',
      speakerRoleEn: 'Zero40 Garage Bay',
      speakerRoleNy: 'Garaji ya Zero40',
      textEn: 'Eeh, look at that timestamp—somebody upstairs muted the weighbridge alarm for LL 402 MW. Rest ten minutes; tomorrow we hit M1 in daylight.',
      textNy: 'Onani nthawi iyi—mkulu wina anazimitsa chenjezo la Weighbridge. Pumulani; mawa tipita ku M1.',
      durationSec: 4.4,
    },
  },
  2: {
    level: 2,
    chapterTitleEn: 'Chapter 2 · Plate Alert',
    chapterTitleNy: 'Mutu 2 · Chenjezo la Nambala',
    emotionalBeatEn: 'Community vs clock—will Tadala burn time to help Bambo Joe, or drive like she has no one?',
    emotionalBeatNy: 'Chifundo kapena liwiro—kodi Tadala amuthandiza Bambo Joe?',
    pursuitFantasyEn: 'Weighbridge traffic weaving under 040 MG plate sweeps, proving two vehicles wear LL 402 MW.',
    pursuitFantasyNy: 'Kudutsa malole ku Weighbridge pamene 040 MG ikufufuza manambala.',
    decisionEn: 'Stop to tow Bambo Joe’s stranded minibus (+M1 radio allies) or hold your lead.',
    decisionNy: 'Imani kuthandiza Bambo Joe (+abwenzi pa M1) kapena pitirizani kuthamanga.',
    setupEn: 'Directorate 040 MG sedans sweep M1 traffic. Reach M1 Weighbridge with your Delivery Receipt to lock the second sighting on record.',
    setupNy: 'Magalimoto a 040 MG akufufuza manambala pa M1. Fikani ku Weighbridge kukapereka risiti yanu.',
    twistEn: 'Inspector Kachingwe’s ANPR log flags 2,400 kg of axle load under LL 402 MW—a Silver-Grey Utility Sedan, not Tadala’s coupe.',
    twistNy: 'Sikana ya Kachingwe yaona 2,400 kg pa LL 402 MW—galimoto yotuwa, osati ya Tadala.',
    payoffEn: 'Submit the receipt at M1 Weighbridge so the duplicate-plate discrepancy becomes an official audit entry.',
    payoffNy: 'Perekani risiti ku M1 Weighbridge kuti umboni wa nambala ziwiri ulembedwe.',
    setPieceTitleEn: 'M1 Weighbridge Second Sighting',
    setPieceTitleNy: 'Umboni Wachiwiri ku Weighbridge',
    miniObjectiveEn: 'Thread Weighbridge lorries without hitting a traffic cone or lorry.',
    miniObjectiveNy: 'Dutsani ku Weighbridge popanda kugunda galimoto kapena koni.',
    unlockSummaryEn: 'Unlocks Mercy’s Garage Upgrades & Evidence Step 2 (Cloned Plate Verified)',
    unlockSummaryNy: 'Tsegulani Zosintha za Garaji & Umboni Wachiwiri',
    parTimeSec: 120,
    goldTimeSec: 82,
    introBeats: [
      {
        id: 'ch2_intro_1',
        chapter: 2,
        speaker: 'Insp. Kachingwe',
        speakerRoleEn: '040 MG 001 · Highway Audit',
        speakerRoleNy: '040 MG 001 · Msewu wa M1',
        textEn: 'LL 402 MW, axle scales logged 2,400 kg under your plate twenty minutes back. Bring your Old Town receipt to M1 Weighbridge—no games.',
        textNy: 'LL 402 MW, sikeli yaona 2,400 kg pa nambala yanu. Bweretsani risiti ku M1 Weighbridge.',
        durationSec: 4.5,
      },
    ],
    choiceBeat: {
      id: 'ch2_joe_choice',
      chapter: 2,
      speaker: 'Bambo Joe',
      speakerRoleEn: 'Stranded Minibus · M1 Shoulder',
      speakerRoleNy: 'Dalaivala wa Minibasi',
      textEn: 'Zero40! A silver ghost convoy shoved me off the tarmac and shredded my belt. Spare a pull to the layby, or are 040 right on your bumper?',
      textNy: 'Zero40! Galimoto yotuwa yandikankhira pambali, lamba laduka! Mungandithandize kapena mukuthawa 040?',
      durationSec: 6.0,
      choices: [
        {
          id: 'help_joe',
          labelEn: 'Stop & Help Bambo Joe (+Trust, -4s pace)',
          labelNy: 'Imani & Thandizani Bambo Joe (+Chikhulupiriro)',
          subtextEn: 'Every minibus along M1 becomes your eyes and calls out roadblocks early.',
          subtextNy: 'Minibasi zonse pa M1 zikuchenjezani zotsekera patsogolo.',
        },
        {
          id: 'keep_lead',
          labelEn: 'Keep Your Lead (+Speed, Joe remembers)',
          labelNy: 'Pitirizani Kuthamanga (+Liwiro)',
          subtextEn: 'Save seconds now; Mercy warns you that Lilongwe remembers who drove past.',
          subtextNy: 'Sungani nthawi koma Joe adzakumbukira.',
        },
      ],
    },
    outroBeat: {
      id: 'ch2_outro',
      chapter: 2,
      speaker: 'Auntie Mercy',
      speakerRoleEn: 'Radio Zero40',
      speakerRoleNy: 'Wailesi ya Zero40',
      textEn: 'Two vehicles, one plate—and Deputy Director Nkhoma signed the gate pass. Prep your brakes for Blantyre Ridge; the hills bite harder than the paperwork.',
      textNy: 'Galimoto ziwiri, nambala imodzi—ndi siginecha ya Nkhoma. Konzani mabuleki musanakwere mapiri.',
      durationSec: 4.4,
    },
  },
  3: {
    level: 3,
    chapterTitleEn: 'Chapter 3 · Blantyre Ridge',
    chapterTitleNy: 'Mutu 3 · Mapiri a Blantyre',
    emotionalBeatEn: 'Self-reliance cracks—keeping the binder secret might cost Tadala the only honest auditor on M1.',
    emotionalBeatNy: 'Kodi Tadala amukhulupirira Kachingwe kapena apita yekha?',
    pursuitFantasyEn: 'Blind fog switchback climb past heavy haulage and a hilltop inspection roadblock.',
    pursuitFantasyNy: 'Kukwera mapiri m’chifunga kudutsa malole ndi chotsekera.',
    decisionEn: 'Send Insp. Kachingwe one photographed ledger page (opens peaceful witness ending) or hold it back.',
    decisionNy: 'Tumizani chithunzi cha tsamba limodzi kwa Kachingwe kapena bisani onse.',
    setupEn: 'Climb the winding hillside tarmac with the Sealed Relief Ledger toward the Blantyre Ridge witness rendezvous.',
    setupNy: 'Kwerani mapiri a Blantyre ndi buku laumboni kupita komwe mboni ikudikira.',
    twistEn: 'The forged freight stamp ties months of missing clinic diesel directly to Deputy Director Nkhoma’s contractor reserve.',
    twistNy: 'Chidindo chabodza chikuloza mafuta abedwa kwa makontrakitala a Nkhoma.',
    payoffEn: 'Clear the hillside roadblock bay cleanly and confirm the witness handover route.',
    payoffNy: 'Imani bwino pa chotsekera msewu ndikutsimikizira njira ya mboni.',
    setPieceTitleEn: 'Hillside Switchback Fog & Haulage Climb',
    setPieceTitleNy: 'Chifunga cha ku Mapiri & Lole Yolemera',
    miniObjectiveEn: 'Clear the Roadblock Bay cleanly or evade pursuit up the hillside.',
    miniObjectiveNy: 'Imani bwino pa chotsekera msewu kapena thawani ku Mapiri.',
    unlockSummaryEn: 'Unlocks Suspension Kits & Evidence Step 3 (Witness Rendezvous Set)',
    unlockSummaryNy: 'Tsegulani Ma-Suspension & Umboni Wachitatu',
    parTimeSec: 135,
    goldTimeSec: 94,
    introBeats: [
      {
        id: 'ch3_intro_1',
        chapter: 3,
        speaker: 'Tadala',
        speakerRoleEn: 'LL 402 MW · Switchback Ascent',
        speakerRoleNy: 'LL 402 MW · Mapiri',
        textEn: 'Fog is swallowing the ridge. Months of clinic diesel went to Nkhoma’s private contractors—marked "temporary reserve" while wards went dark.',
        textNy: 'Chifunga chikubisa mapiri. Mafuta a zipatala anapita kwa makontrakitala a Nkhoma.',
        durationSec: 4.3,
      },
    ],
    choiceBeat: {
      id: 'ch3_ledger_choice',
      chapter: 3,
      speaker: 'Insp. Kachingwe',
      speakerRoleEn: '040 MG 001',
      speakerRoleNy: '040 MG 001',
      textEn: 'Zero40, the chassis weights match. Someone above me stamped that clone. Send me one ledger page—I can freeze the audit before Nkhoma purges it.',
      textNy: 'Zero40, mkulu wina anasindikiza nambala yabodza. Tumizani tsamba limodzi ndiyimitse Nkhoma!',
      durationSec: 6.0,
      choices: [
        {
          id: 'share_page',
          labelEn: 'Send Photographed Page (+Trust, Opens The Open Road)',
          labelNy: 'Tumizani Chithunzi (+Chikhulupiriro)',
          subtextEn: 'Risks the binder to flip Kachingwe—unlocks the peaceful witness escort ending.',
          subtextNy: 'Kumukhulupirira Kachingwe kumatsegula mapeto a mtendere.',
        },
        {
          id: 'hide_page',
          labelEn: 'Keep Everything Hidden (Go Alone)',
          labelNy: 'Bisani Umboni Onse',
          subtextEn: 'Keeps total control now, leaving Kachingwe bound by Directorate orders.',
          subtextNy: 'Sungani bukulo koma Kachingwe akhalabe mdani.',
        },
      ],
    },
    outroBeat: {
      id: 'ch3_outro',
      chapter: 3,
      speaker: 'Insp. Kachingwe',
      speakerRoleEn: '040 MG 001',
      speakerRoleNy: '040 MG 001',
      textEn: 'Rendezvous logged. Nkhoma just locked the south bridges—get to Capt. Yami’s Dornier 228 at Chisamba before dawn lockdown.',
      textNy: 'Nkhoma watseka milatho ya kumwera—fikani ku Dornier 228 ya Capt. Yami ku Chisamba!',
      durationSec: 4.3,
    },
  },
  4: {
    level: 4,
    chapterTitleEn: 'Chapter 4 · Airstrip Run',
    chapterTitleNy: 'Mutu 4 · Ulendo wa ku Chisamba',
    emotionalBeatEn: 'Institutional crack—the pursuers start questioning orders right on open radio.',
    emotionalBeatNy: 'Apolisi ndi Directorate ayamba kukayikira malamulo a Nkhoma pa wailesi.',
    pursuitFantasyEn: 'High-stakes lockdown sprint across Lilongwe to board the Dornier 228 cleanly under Yami’s wing.',
    pursuitFantasyNy: 'Kuthamangira ku Chisamba kukakwera Dornier 228 pamene misewu yatsekedwa.',
    decisionEn: 'Run clean through the containment grid to preserve peaceful escort eligibility, or break through sirens.',
    decisionNy: 'Dutsani bwino popanda kuthamangitsidwa kapena phwanyani zotsekera.',
    setupEn: 'South corridors are sealed. Reach Chisamba Dornier Apron, step out on foot, and board the waiting Dornier 228 with the ledger.',
    setupNy: 'Misewu yatsekedwa. Fikani ku Chisamba Apron, tulukani, ndikukwera Dornier 228.',
    twistEn: 'Nkhoma hijacks priority dispatch to ground LL 402 MW—forcing Kachingwe and Sgt. Banda to choose between rank and the clinics.',
    twistNy: 'Nkhoma walowa pa wailesi—Kachingwe ndi Sgt. Banda akusankha pakati pa udindo ndi chilungamo.',
    payoffEn: 'Captain Yami seals the fuselage with the ledger strapped safe for the Runway 18 climb.',
    payoffNy: 'Captain Yami watseka chitseko cha ndege ndi buku laumboni.',
    setPieceTitleEn: 'Closing Bridge Barrier & Chisamba Apron',
    setPieceTitleNy: 'Chipata cha Mlatho & Bwalo la Chisamba',
    miniObjectiveEn: 'Reach Chisamba Dornier Apron without breaking your ring combo or triggering pursuit.',
    miniObjectiveNy: 'Fikani ku Dornier 228 ku Chisamba popanda kuthamangitsidwa.',
    unlockSummaryEn: 'Unlocks Rocket Pods & Boards Dornier 228 for Finale',
    unlockSummaryNy: 'Tsegulani Ma Rocket Pods & Kwerani Dornier 228',
    parTimeSec: 150,
    goldTimeSec: 105,
    introBeats: [
      {
        id: 'ch4_intro_1',
        chapter: 4,
        speaker: 'Capt. Yami',
        speakerRoleEn: 'Chisamba Air Tower',
        speakerRoleNy: 'Bwalo la Chisamba',
        textEn: 'Zero40, runway lamps are lit for Mercy’s old callsign. Bring the ledger intact—no cowboys on my apron, eeh?',
        textNy: 'Zero40, nyali za bwalo zayaka chifukwa cha Mercy. Bweretsani buku bwino.',
        durationSec: 4.4,
      },
      {
        id: 'ch4_intro_2',
        chapter: 4,
        speaker: 'Dep. Dir. Nkhoma',
        speakerRoleEn: 'Priority Red Override',
        speakerRoleNy: 'Lamulo Lofiira la Nkhoma',
        textEn: 'Priority Red: seal north exits and hold LL 402 MW! One missing ledger does not sink a network keeping this city moving.',
        textNy: 'Lamulo Lofiira: tsekani misewu ndikugwira LL 402 MW asanafike ku Chisamba!',
        durationSec: 4.2,
      },
    ],
    midBeat: {
      id: 'ch4_mid_banda',
      chapter: 4,
      speaker: 'Sgt. Banda',
      speakerRoleEn: 'Police 990-01 · Standing Down',
      speakerRoleNy: 'Apolisi 990-01',
      textEn: 'Directorate wants us spiking school lanes for a courier? Negative, 990. Hold the outer bridge and let Kachingwe sort his own mess.',
      textNy: 'Ayi, 990! Sititseka misewu ya anthu chifukwa cha woyendetsa mmodzi. Tetezani mlatho.',
      durationSec: 4.3,
    },
    outroBeat: {
      id: 'ch4_outro',
      chapter: 4,
      speaker: 'Capt. Yami',
      speakerRoleEn: 'Chisamba Air Tower',
      speakerRoleNy: 'Bwalo la Chisamba',
      textEn: 'Hatch locked, ledger strapped in. Mercy sends love—spool both props before Nkhoma’s private gunship paints Runway 18!',
      textNy: 'Chitseko chatsekedwa. Yambitsani injini musanakumane ndi helikopita ya Nkhoma!',
      durationSec: 4.3,
    },
  },
  5: {
    level: 5,
    chapterTitleEn: 'Chapter 5 · Road to Runway',
    chapterTitleNy: 'Mutu 5 · Njira ya Bwalo la Ndege',
    emotionalBeatEn: 'No one clears Lilongwe alone—Tadala stops running solo and lets the city carry the truth home.',
    emotionalBeatNy: 'Sitithawa tokha—Lilongwe yonse yathandiza kubweretsa chilungamo.',
    pursuitFantasyEn: 'Runway 18 turboprop launch, lakeside or highland landing, and a final support-car dash to the tribunal gate.',
    pursuitFantasyNy: 'Kuwuluka pa Runway 18, kutera ku Nyanja kapena Mapiri, ndi kukapereka umboni.',
    decisionEn: 'Choose Lakeside or Highland strip and fly clean—air hits or rough landings shape which ending unlocks.',
    decisionNy: 'Sankhani bwalo la Nyanja kapena Mapiri ndipo ulukani bwino.',
    setupEn: 'Seated in the Dornier 228: start engines, lift off Runway 18, land at Lakeside or Highland strip, exit, and drive the ledger to the witness gate.',
    setupNy: 'M’ndege ya Dornier 228: yambitsani injini, ulukani, terani, tulukani, ndikupereka umboni ku chipata.',
    twistEn: 'Nkhoma’s private rotorcraft locks down the haze above while Sgt. Banda’s 990 pickups hold the witness gate open on the ground.',
    twistNy: 'Helikopita ya Nkhoma ikuopseza mlengalenga pamene 990 ya Sgt. Banda ikuteteza chipata pansi.',
    payoffEn: 'Authenticate the sealed ledger as Driver, Directorate 040 MG, and Police 990 close the case together.',
    payoffNy: 'Tsimikizirani buku laumboni pamene Dalaivala, 040 MG ndi 990 akutseka mlandu.',
    setPieceTitleEn: 'Runway 18 Climb & Witness Authentication',
    setPieceTitleNy: 'Kuwuluka pa Runway 18 & Mboni',
    miniObjectiveEn: 'Zero enemy air hits (unshielded or shielded) & zero heavy collisions after landing.',
    miniObjectiveNy: 'Musakanthidwe m’mlengalenga ndipo musagunde mukatera pansi.',
    unlockSummaryEn: 'Authenticates Evidence & Unlocks Campaign Ending',
    unlockSummaryNy: 'Tsimikizirani Umboni & Malizani Nkhani',
    parTimeSec: 210,
    goldTimeSec: 155,
    introBeats: [
      {
        id: 'ch5_intro_1',
        chapter: 5,
        speaker: 'Capt. Yami',
        speakerRoleEn: 'Chisamba Air Tower',
        speakerRoleNy: 'Bwalo la Chisamba',
        textEn: 'Tiyeni, Zero40! Spool props [F], lift off Runway 18, pick Lakeside or Highland strip, and keep her level out of Nkhoma’s spotlight.',
        textNy: 'Tiyeni, Zero40! Yambitsani injini [F], ulukani pa Runway 18, sankhani Nyanja kapena Mapiri.',
        durationSec: 4.4,
      },
      {
        id: 'ch5_intro_2',
        chapter: 5,
        speaker: 'Tadala',
        speakerRoleEn: 'Dornier 228 Cockpit',
        speakerRoleNy: 'Mkati mwa Dornier 228',
        textEn: 'Mercy’s garage, Joe’s matola horns, Banda’s pickups, Kachingwe’s stamp. I am done running solo—let us get these clinics their fuel.',
        textNy: 'Garaji ya Mercy, Joe, Banda, ndi Kachingwe. Ndasiya kuthamanga ndekha—tipereke umboni.',
        durationSec: 4.4,
      },
    ],
    midBeat: {
      id: 'ch5_mid_banda',
      chapter: 5,
      speaker: 'Sgt. Banda',
      speakerRoleEn: 'Police 990-01 · Witness Gate',
      speakerRoleNy: 'Apolisi 990-01 · Chipata',
      textEn: 'Gate is clear and tribunal seals are waiting, Zero40. Touch her down smooth—nobody touches that ledger on 990’s watch.',
      textNy: 'Chipata chatseguka, Zero40. Terani bwino—palibe amene agwira bukuli.',
      durationSec: 4.2,
    },
    outroBeat: {
      id: 'ch5_outro',
      chapter: 5,
      speaker: 'Insp. Kachingwe',
      speakerRoleEn: '040 MG 001 · Tribunal Perimeter',
      speakerRoleNy: '040 MG 001 · Chipata cha Mboni',
      textEn: 'Manifests authenticated outside Directorate control. Nkhoma’s radio just went dead. Tadala—LL 402 MW is finally judged on the facts.',
      textNy: 'Umboni watsimikizidwa! Wailesi ya Nkhoma yazima. LL 402 MW yayeretsedwa!',
      durationSec: 4.5,
    },
  },
};

export interface CampaignEndingSpec {
  id: CampaignEndingId;
  titleEn: string;
  titleNy: string;
  epilogueEn: string;
  epilogueNy: string;
  badgeTextEn: string;
  badgeTextNy: string;
}

export const CAMPAIGN_ENDINGS: Record<CampaignEndingId, CampaignEndingId extends string ? CampaignEndingSpec : never> = {
  cleanEscape: {
    id: 'cleanEscape',
    titleEn: 'Ending I · Clean Escape',
    titleNy: 'Mapeto I · Kupulumuka Bwino',
    epilogueEn:
      'The sealed ledger reaches independent oversight intact. Nkhoma is suspended pending inquiry, contractor accounts are frozen, and the lakeside clinics receive a verified fuel schedule. Outside the gate, Kachingwe kills his roof beacon while Sgt. Banda salutes—LL 402 MW is back on Mercy’s bay lift, cleared.',
    epilogueNy:
      'Buku laumboni lafika bwino. Nkhoma waimitsidwa ntchito, zipatala zalandira mafuta, ndipo Kachingwe ndi Sgt. Banda apereka ulemu kwa LL 402 MW.',
    badgeTextEn: 'Nkhoma Exposed · Plate LL 402 MW Cleared',
    badgeTextNy: 'Nkhoma Waululika · Nambala Yayeretsedwa',
  },
  narrowEscape: {
    id: 'narrowEscape',
    titleEn: 'Ending II · Narrow Escape',
    titleNy: 'Mapeto II · Kupulumuka Mopanda Chifundo',
    epilogueEn:
      'The ledger reaches the magistrate, but bruised evidence and broken seals let parts of Nkhoma’s contractor network slip free. Tadala clears her own charge and saves Capital Garage—though the fight for the clinics continues. Mercy drops a spanner in her palm: "We rebuild the car, then we finish the audit."',
    epilogueNy:
      'Umboni wafika kwa oweruza koma zina zinawonongeka. Garaji ya Mercy yapulumuka ndipo amupatsa sipana: "Timanga pamodzi."',
    badgeTextEn: 'Ledger Delivered · Garage Rebuilt Together',
    badgeTextNy: 'Umboni Waperekedwa · Garaji Yamangidwanso',
  },
  theOpenRoad: {
    id: 'theOpenRoad',
    titleEn: 'Ending III · The Open Road',
    titleNy: 'Mapeto III · Msewu Wotseguka',
    epilogueEn:
      'By keeping Chapters 1–4 clean and trusting Insp. Kachingwe with a ledger page, Tadala flips both institutions onto her side. Sgt. Banda’s 990 escort clears the boulevard in daylight, Internal Affairs freezes the Directorate server, and Mercy hangs LL 402 MW beneath fresh paint—a witness’s permit, not a fugitive’s.',
    epilogueNy:
      'Chifukwa Tadala anayendetsa bwino ndikukhulupirira Kachingwe, Sgt. Banda amuteteza masana. Nambala LL 402 MW yayeretsedwa mwa mtendere.',
    badgeTextEn: 'Peaceful Witness Route · Zero40 Legend',
    badgeTextNy: 'Njira ya Mtendere · Mboni ya Ufulu',
  },
};

export function resolveCampaignEnding(opts: {
  deliveredLedger?: boolean;
  allFirstFourNoPursuit: boolean;
  sharedLedgerWithKachingwe: boolean;
  totalPursuitTriggersThisRun: number;
  offencesCount: number;
  kachingweTrust: number;
  anyEnemyContactInFlight?: boolean;
  heavyCollisionAfterLanding?: boolean;
}): CampaignEndingId {
  const delivered = opts.deliveredLedger ?? true;
  if (!delivered) {
    return 'narrowEscape';
  }
  if (opts.allFirstFourNoPursuit && opts.sharedLedgerWithKachingwe) {
    return 'theOpenRoad';
  }
  const cleanFlightAndGetaway =
    !opts.anyEnemyContactInFlight && !opts.heavyCollisionAfterLanding;
  if (opts.kachingweTrust >= 1 && cleanFlightAndGetaway) {
    return 'cleanEscape';
  }
  return 'narrowEscape';
}

export function buildThreeRoleContributions(opts: {
  deliveredLedger: boolean;
  duplicateConfirmed: boolean;
  witnessAuthenticated: boolean;
  kachingweTrust: number;
  allFirstFourNoPursuit: boolean;
}): Array<{
  role: 'driver' | 'directorate' | 'police';
  titleEn: string;
  titleNy: string;
  statusEn: string;
  statusNy: string;
  completed: boolean;
}> {
  return [
    {
      role: 'driver',
      titleEn: 'Courier / Driver (Tadala · LL 402 MW)',
      titleNy: 'Woyendetsa Kalata (Tadala · LL 402 MW)',
      statusEn: opts.deliveredLedger
        ? 'Protected Mercy’s garage & delivered clinic dispatch records across Chisamba to the witness gate.'
        : 'Attempted courier run toward the witness gate.',
      statusNy: 'Anateteza garaji ya Mercy ndi kupereka buku laumboni ku chipata.',
      completed: opts.deliveredLedger,
    },
    {
      role: 'directorate',
      titleEn: 'Road Traffic Directorate (Insp. Kachingwe · 040 MG)',
      titleNy: 'Road Traffic Directorate (Insp. Kachingwe · 040 MG)',
      statusEn: opts.duplicateConfirmed
        ? opts.kachingweTrust >= 1
          ? 'Verified cloned Silver-Grey Utility Sedan on ANPR and jammed Nkhoma’s override.'
          : 'Logged duplicate-plate ANPR scan confirming a second vehicle used LL 402 MW.'
        : 'Flagged duplicate ANPR corridor sweep on M1.',
      statusNy: opts.duplicateConfirmed
        ? 'Anatsimikizira galimoto yotuwa yomwe inatengera nambala pa ANPR.'
        : 'Anayamba kufufuza nambala pa M1.',
      completed: opts.duplicateConfirmed,
    },
    {
      role: 'police',
      titleEn: 'Malawi Police Service (Unit 990)',
      titleNy: 'Apolisi a Malawi (Gulu 990)',
      statusEn: opts.witnessAuthenticated
        ? opts.allFirstFourNoPursuit
          ? 'Sgt. Kondwani Banda converted the traffic stop into a daylight witness escort & secured the tribunal gate.'
          : 'Sgt. Kondwani Banda held the final witness perimeter against Directorate interference.'
        : 'Sgt. Kondwani Banda kept Old Town lanes safe & maintained witness gate readiness.',
      statusNy: opts.witnessAuthenticated
        ? 'Sgt. Kondwani Banda adateteza njira ya mboni ndi chipata.'
        : 'Sgt. Kondwani Banda anasunga chitetezo pa M1.',
      completed: opts.witnessAuthenticated,
    },
  ];
}

export const STORY_REACTION_LINES = {
  helpJoeLater: {
    en: 'Bambo Joe (M1 Matola): "Clear bay ahead, Zero40! We owe you for that fan belt!"',
    ny: 'Bambo Joe pa Wailesi: "Msewu uli bwino Zero40! Tikukumbukira thandizo lanu!"',
  },
  skipJoeLater: {
    en: 'Bambo Joe (M1 Matola): "Zero40 blew past my breakdown—watch the minibus stages yourself!"',
    ny: 'Bambo Joe pa Wailesi: "Zero40 anandisiya ndekha—samalani nokha pa siteshoni!"',
  },
  bandaWarning: {
    en: 'Sgt. Banda (990-01): "Keep pedestrians clean, LL 402 MW. We sort the paperwork at the gate, not in the market!"',
    ny: 'Sgt. Banda (990-01): "Samalani anthu m’msika! Tikambirana ku chipata."',
  },
  kachingweDoubt: {
    en: 'Insp. Kachingwe (040 MG 001): "Something in these dispatch logs stinks, Zero40. Do not force a crash."',
    ny: 'Insp. Kachingwe: "Zina m’makalata awa sizili bwino, Zero40. Musagunde."',
  },
  culturalDisclaimer:
    'Story note: Tadala, Mercy, Sgt. Kondwani Banda, Bambo Joe, Kachingwe, Nkhoma, Yami, the 040 MG unit, and Chisamba Airstrip placement are fictionalized for gameplay. Have a Malawian Chichewa speaker review idioms and real-world geography before retail launch.',
};
