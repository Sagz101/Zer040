import { CampaignEndingId, CareerLevelId, StoryBeatPayload, StoryChoiceId } from '../types/game';

export interface StoryCharacterBio {
  id: 'tadala' | 'mercy' | 'joe' | 'kachingwe' | 'nkhoma' | 'yami';
  name: string;
  roleEn: string;
  roleNy: string;
  summaryEn: string;
  summaryNy: string;
}

export const CAMPAIGN_CAST: StoryCharacterBio[] = [
  {
    id: 'tadala',
    name: 'Tadala Mwale',
    roleEn: 'Protagonist · Courier Driver (LL 402 MW)',
    roleNy: 'Woyendetsa Kalata · LL 402 MW',
    summaryEn: 'Fast, proud, and honest. She must clear her name, trace the diverted clinic supplies, and deliver the sealed ledger to independent oversight. Her flaw is treating self-reliance as strength even when it puts her allies at risk.',
    summaryNy: 'Wachangu, wonyada komanso wachilungamo. Cholinga: kupereka buku laumboni kufika ku Chisamba.',
  },
  {
    id: 'mercy',
    name: 'Auntie Mercy Chirwa',
    roleEn: 'Garage Owner & Radio Ally · Callsign Zero40',
    roleNy: 'Mwini Garaji & Bwenzi la Wailesi',
    summaryEn: 'A former rally mechanic who runs Radio Zero40. She knows the transport network, has old contacts at the airstrip, and protects Tadala without hiding the cost of Tadala’s choices.',
    summaryNy: 'Makani wokalamba wa mpikisano yemwe amakonza galimoto ndi kuchenjeza Tadala pa wailesi.',
  },
  {
    id: 'joe',
    name: 'Bambo Joe',
    roleEn: 'Lilongwe–M1 Minibus Driver',
    roleNy: 'Dalaivala wa Minibasi',
    summaryEn: 'Knows every pothole, minibus stage and informal traffic signal along M1. His network can open a corridor or leave Tadala without local intelligence, depending on whether she helped him when it mattered.',
    summaryNy: 'Amadziwa mabowo onse pa M1. Amathandiza ngati Tadala anamuimira.',
  },
  {
    id: 'kachingwe',
    name: 'Inspector Mphatso Kachingwe',
    roleEn: 'Directorate 040 MG Pursuer · 040 MG 001',
    roleNy: 'Woyang’anira wa 040 MG',
    summaryEn: 'A disciplined road-traffic officer who believes procedure protects ordinary people. He begins by enforcing the alert, then risks his career when the records show that his own command has been compromised.',
    summaryNy: 'Msilikali wachilungamo wa Directorate yemwe akufufuza ngati lamulo ndi loona.',
  },
  {
    id: 'nkhoma',
    name: 'Deputy Director Lloyd Nkhoma',
    roleEn: 'Senior Directorate Official (Antagonist)',
    roleNy: 'Wachiwiri kwa Mtsogoleri',
    summaryEn: 'A senior logistics fixer who built an off-book transport fund after repeated procurement failures. He tells himself that diverting clinic fuel and relief cargo is temporary and necessary; when contractors and officials become dependent on the scheme, he clones plates and buries manifests to protect the network and his position. His rationalisation explains the conspiracy; it does not excuse it.',
    summaryNy: 'Mtsogoleri wobisika amene anayika mbendera pa LL 402 MW.',
  },
  {
    id: 'yami',
    name: 'Captain Yamikani "Yami" Gondwe',
    roleEn: 'Pilot Contact · Chisamba Airstrip',
    roleNy: 'Woyendetsa Ndege ku Chisamba',
    summaryEn: 'A calm, dry-humoured bush pilot who knows Chisamba’s unofficial air routes. He will fly the aircraft, but insists that the evidence—not a reckless escape—must determine what happens after landing.',
    summaryNy: 'Woyendetsa ndege wodekha amene amaphunzitsa Tadala kuwuluka ndi Dornier 228.',
  },
];

export interface ChapterNarrativeSpec {
  level: CareerLevelId;
  chapterTitleEn: string;
  chapterTitleNy: string;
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
    setupEn: 'Meet Auntie Mercy at Capital Garage and clear the M1 ANPR gantry. A cloned LL 402 MW has triggered a citywide alert, while a second vehicle uses the confusion to move unregistered relief cargo.',
    setupNy: 'Kumanani ndi Auntie Mercy ku Capital Garage, lowani m’galimoto, ndipo dutsani kamera ya M1 ANPR komwe nambala yabedwa ya LL 402 MW yayimba chenjezo.',
    twistEn: 'The M1 gantry flags a Silver-Grey Utility Sedan wearing LL 402 MW. It is carrying fuel drums towards an unregistered depot. Choose the Boulevard, Market Street, or West Rail Service Road, break the surveillance pattern, and recover the courier log on foot.',
    twistNy: 'Kamera ya M1 yaona galimoto ina ya Siliva-Imvi yokhala ndi LL 402 MW. Sankhani msewu wa Boulevard, Market Street, kapena West Rail Service Road kukatenga umboni ku Courier Yard.',
    payoffEn: 'Bring the courier dispatch log back through North Garage Entrance with zero pursuit so Auntie Mercy can lock in Evidence Step 1.',
    payoffNy: 'Bwezerani umboni ku North Garage Entrance popanda apolisi kuti Auntie Mercy alembe Umboni Woyamba.',
    setPieceTitleEn: 'M1 ANPR Gantry & Escape Corridors',
    setPieceTitleNy: 'Kamera ya M1 ANPR & Misewu Yobisala',
    miniObjectiveEn: 'Clean Run: Recover the Courier Terminal log & return to Auntie Mercy with >= 82% hull and zero tickets.',
    miniObjectiveNy: 'Ulendo wabwino: Tengani umboni ku Courier Terminal ndi kubwerera kwa Auntie Mercy popanda kulipira faini.',
    unlockSummaryEn: 'Unlocks Zero40 Callsign Badge & Evidence Step 1 (Courier Dispatch Log)',
    unlockSummaryNy: 'Tsegulani Baji ya Zero40 & Umboni Woyamba',
    parTimeSec: 110,
    goldTimeSec: 75,
    introBeats: [
      {
        id: 'ch1_intro_1',
        chapter: 1,
        speaker: 'Auntie Mercy',
        speakerRoleEn: 'Capital Garage Mechanic · Callsign Zero40',
        speakerRoleNy: 'Makanika wa Capital Garage · Zero40',
        textEn: 'Calipers are bedded in and your boost rail is primed, Tadala. Clear the M1 ANPR gantry north of here, see why Directorate flags are flashing on LL 402 MW, and pull the raw courier log at West Rail Yard.',
        textNy: 'Mabuleki ndi boost zakonzedwa bwino, Tadala. Dutsani kamera ya M1 ANPR kumpoto, onani chifukwa chake LL 402 MW ikufunidwa, ndipo tengani kalata yaumwini ku West Rail Yard.',
        durationSec: 4.5,
      },
      {
        id: 'ch1_intro_2',
        chapter: 1,
        speaker: 'Tadala',
        speakerRoleEn: 'LL 402 MW · Relief Courier',
        speakerRoleNy: 'LL 402 MW · Woyendetsa Kalata',
        textEn: 'Three clinics are waiting for fuel and cold-chain supplies. Someone has used my plate to hide a second delivery route. I will get the West Rail terminal log—but if this reaches the wrong desk, the records will disappear.',
        textNy: 'Zipatala zitatu zikudikira mafuta a ku Nyanja ndipo wina wandiikira nambala yabodza pa kamera. Ndikatenga umboni ku West Rail panthawi yake.',
        durationSec: 4.2,
      },
    ],
    midBeat: {
      id: 'ch1_mid_gantry',
      chapter: 1,
      speaker: 'Auntie Mercy',
      speakerRoleEn: 'Radio Zero40 · Encrypted Band',
      speakerRoleNy: 'Wailesi ya Zero40',
      textEn: 'Wait—that gantry snapshot shows a Silver-Grey Utility Sedan with heavy diesel drums wearing LL 402 MW! Cut through Market alleys or West Rail service tarmac to lose 990 sightlines!',
      textNy: 'Dikirani—chithunzi cha kamera chikuwonetsa galimoto yotuwa yonyamula mafuta yokhala ndi LL 402 MW! Dutsani m’misewu ya Market kapena West Rail!',
      durationSec: 4.2,
    },
    outroBeat: {
      id: 'ch1_outro',
      chapter: 1,
      speaker: 'Auntie Mercy',
      speakerRoleEn: 'Zero40 Garage Bay',
      speakerRoleNy: 'Garaji ya Zero40',
      textEn: 'Got the dispatch log! Look at that override signature—somebody high inside the Directorate muted the M1 weighbridge alarm. Run this timestamp north before they purge the server.',
      textNy: 'Umboni waoneka! Munthu wamkulu ku Directorate anazimitsa chenjezo la Weighbridge. Pitani kumpoto tsopano asanafute!',
      durationSec: 4.4,
    },
  },
  2: {
    level: 2,
    chapterTitleEn: 'Chapter 2 · Plate Alert',
    chapterTitleNy: 'Mutu 2 · Chenjezo la Nambala',
    setupEn: 'Directorate 040 MG sedans sweep M1 traffic. Reach M1 Weighbridge to submit your Delivery Receipt and verify the second sighting.',
    setupNy: 'Magalimoto a 040 MG akuyang’ana manambala pa M1. Fikani ku Weighbridge kukapereka risiti ndi kutsimikizira galimoto yachiwiri.',
    twistEn: 'Inspector Kachingwe’s ANPR log spots a Silver-Grey Utility Sedan wearing cloned plate LL 402 MW—not Tadala’s Burnt-Orange Rally Coupe.',
    twistNy: 'Sikana ya Inspector Kachingwe yaona Utility Sedan yotuwa ili ndi nambala LL 402 MW—osati galimoto ya Tadala.',
    payoffEn: 'Submit the receipt at M1 Weighbridge so the duplicate-plate record becomes official evidence.',
    payoffNy: 'Perekani risitiyo ku M1 Weighbridge kuti umboni wa nambala ziwiri ulembedwe.',
    setPieceTitleEn: 'M1 Weighbridge Second Sighting',
    setPieceTitleNy: 'Umboni Wachiwiri ku Weighbridge',
    miniObjectiveEn: 'Thread Weighbridge lorries without hitting a traffic cone or lorry.',
    miniObjectiveNy: 'Dutsa ku Weighbridge popanda kugunda galimoto kapena koni.',
    unlockSummaryEn: 'Unlocks Mercy’s Garage & Evidence Step 2 (Cloned Plate Verified)',
    unlockSummaryNy: 'Tsegulani Garaji ya Mercy & Umboni Wachiwiri',
    parTimeSec: 120,
    goldTimeSec: 82,
    introBeats: [
      {
        id: 'ch2_intro_1',
        chapter: 2,
        speaker: 'Insp. Kachingwe',
        speakerRoleEn: '040 MG 001 · Highway Division',
        speakerRoleNy: '040 MG 001 · Msewu wa M1',
        textEn: 'Attention LL 402 MW: axle sensors logged 2,400 kg under your plate twenty minutes ago while you were still inside Capital Centre. Bring your Old Town delivery receipt to the M1 Weighbridge cleanly.',
        textNy: 'Chenjezo kwa LL 402 MW: sikana ina yaona katundu wolemera pa nambala yanu pamene munali ku Capital Centre. Bweretsani risiti ku M1 Weighbridge.',
        durationSec: 4.6,
      },
    ],
    choiceBeat: {
      id: 'ch2_joe_choice',
      chapter: 2,
      speaker: 'Bambo Joe',
      speakerRoleEn: 'Stranded Minibus (M1 Shoulder)',
      speakerRoleNy: 'Dalaivala wa Minibasi',
      textEn: 'Zero40! My alternator belt shredded right after a silver ghost convoy ran my minibus onto the shoulder! Spare a pull to the layby, or are 040 sedans right on your bumper?',
      textNy: 'Zero40! Lamba langa laduka pamene galimoto yotuwa yandithamangitsa m’mphepete! Mungandithandize kapena mukuthawa 040?',
      durationSec: 6.0,
      choices: [
        {
          id: 'help_joe',
          labelEn: 'Stop & Help Bambo Joe (+Trust, -4s pace)',
          labelNy: 'Imani & Thandizani Bambo Joe (+Chikhulupiriro)',
          subtextEn: 'Joe puts every minibus along M1 on your side and spots roadblocks ahead.',
          subtextNy: 'Joe adzakuthandizani m’tsogolo ndi kuchenjeza njira.',
        },
        {
          id: 'keep_lead',
          labelEn: 'Keep Your Lead (+Speed, Joe remembers)',
          labelNy: 'Pitirizani Kuthamanga (+Liwiro)',
          subtextEn: 'Save precious seconds now; Mercy calls out your lone-wolf streak.',
          subtextNy: 'Sungani nthawi koma Joe adzakumbukira.',
        },
      ],
    },
    outroBeat: {
      id: 'ch2_outro',
      chapter: 2,
      speaker: 'Auntie Mercy',
      speakerRoleEn: 'Zero40 Garage Radio',
      speakerRoleNy: 'Wailesi ya Garaji Zero40',
      textEn: 'The weighbridge has confirmed two vehicles using one registration, and Nkhoma signed the gate exception. This is not a clerical mistake: the same contractor appears on the clinic-fuel and private-fleet manifests. Upgrade your tyres and brakes before Blantyre Ridge; the road ahead will be harder than the paperwork.',
      textNy: 'Umboni wa Weighbridge walembedwa—galimoto ziwiri pa nambala imodzi, ndi siginecha ya Nkhoma. Konzani matayala musanakwere mapiri.',
      durationSec: 4.4,
    },
  },
  3: {
    level: 3,
    chapterTitleEn: 'Chapter 3 · Blantyre Ridge',
    chapterTitleNy: 'Mutu 3 · Mapiri a Blantyre',
    setupEn: 'Climb the winding hillside tarmac with the Sealed Relief Ledger toward the Blantyre Ridge witness rendezvous.',
    setupNy: 'Kwerani mapiri a Blantyre ndi buku laumboni kupita komwe mboni ikudikira.',
    twistEn: 'Kachingwe spots the cloned freight stamp—the forged entries link directly to Deputy Director Nkhoma’s relief-supply diversions.',
    twistNy: 'Kachingwe waona chidindo chabodza—zolembedwa zabodzazo zikuloza kwa Nkhoma.',
    payoffEn: 'Clear the hillside roadblock bay legally and confirm the witness handover route at Blantyre Ridge.',
    payoffNy: 'Imani bwino pa chotsekera msewu ndikukafika ku Blantyre Ridge Checkpoint.',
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
        speakerRoleNy: 'LL 402 MW · Mapiri a Blantyre',
        textEn: 'Mist is closing over Blantyre Ridge. The sealed ledger records months of fuel diversions: clinic deliveries were redirected to a contractor network, then recorded as emergency transport. Nkhoma calls it a temporary reserve; the clinics have been paying the price.',
        textNy: 'Chifunga chikulimba ku Blantyre Ridge. M’buku ili muli maumboni onse a mafuta obeledwa—magalimoto a Nkhoma amayendera katundu wachipatala.',
        durationSec: 4.4,
      },
    ],
    choiceBeat: {
      id: 'ch3_ledger_choice',
      chapter: 3,
      speaker: 'Insp. Kachingwe',
      speakerRoleEn: '040 MG 001',
      speakerRoleNy: '040 MG 001',
      textEn: 'Zero40, the chassis and axle records match. Someone inside my command authorised the cloned plate. If you send me one photographed ledger page, I can preserve the audit trail—but Nkhoma will know I have crossed him. I need proof that can survive an internal inquiry.',
      textNy: 'Zero40, ndapeza kulemera kwa galimoto yotuwa—mkulu wina m’gulu lathu anasindikiza nambalayo. Tumizani chithunzi cha tsamba limodzi ndiyimitse Nkhoma!',
      durationSec: 6.0,
      choices: [
        {
          id: 'share_page',
          labelEn: 'Send Photographed Page (+Trust, Opens The Open Road)',
          labelNy: 'Tumizani Chithunzi (+Chikhulupiriro)',
          subtextEn: 'Trusts Kachingwe with proof—unlocks the peaceful witness ending.',
          subtextNy: 'Kumukhulupirira Kachingwe kumatsegula mapeto a mtendere.',
        },
        {
          id: 'hide_page',
          labelEn: 'Keep Everything Hidden (Go Alone)',
          labelNy: 'Bisani Umboni Onse',
          subtextEn: 'Protects the binder now, but Kachingwe stays bound by his orders.',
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
      textEn: 'Ridge rendezvous confirmed. Nkhoma just sealed the south valley bridges—the tribunal auditor is waiting across the lake. Get to Chisamba’s Dornier 228 before dawn lockdown.',
      textNy: 'Malo akukumana atsimikizidwa. Nkhoma watseka milatho ya kumwera—mboni ikudikira ku Chisamba. Fikani ku Dornier 228 mwachangu.',
      durationSec: 4.3,
    },
  },
  4: {
    level: 4,
    chapterTitleEn: 'Chapter 4 · Airstrip Run',
    chapterTitleNy: 'Mutu 4 · Ulendo wa ku Chisamba',
    setupEn: 'Road corridors south are locked down. Drive to Chisamba Dornier Apron, step out on foot, and board the waiting Dornier 228 cleanly.',
    setupNy: 'Misewu ya kumwera yatsekedwa. Pitani ku bwalo la Dornier 228 ku Chisamba, tulukani, ndikukwera ndege mopanda mlandu.',
    twistEn: 'Deputy Director Nkhoma overrides dispatch—"ground LL 402 MW before Chisamba!" Kachingwe stalls the relay to buy you tarmac.',
    twistNy: 'Nkhoma walowa pa wailesi—"imitsani LL 402 MW asanakwere ndege!" Kachingwe wachedwetsa lamulo.',
    payoffEn: 'Captain Yami waves you onto the Chisamba Apron—board the Dornier 228 with zero active pursuit to set up the runway launch.',
    payoffNy: 'Captain Yami wakulandirani ku Chisamba—kwerani Dornier 228 popanda mlandu.',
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
        speakerRoleNy: 'Bwalo la Ndege la Chisamba',
        textEn: 'Zero40, I pulled the runway lights for Auntie Mercy’s old bush callsign—same 2040 tape she taught me on. Thread the containment grid to Chisamba Apron, cut your engine clean, and board the Dornier 228.',
        textNy: 'Zero40, ndayatsa nyali za bwalo la ndege chifukwa cha Auntie Mercy. Fikani ku Chisamba Apron popanda apolisi, tulukani, ndikukwera Dornier 228.',
        durationSec: 4.6,
      },
      {
        id: 'ch4_intro_2',
        chapter: 4,
        speaker: 'Dep. Dir. Nkhoma',
        speakerRoleEn: 'Directorate Priority Override',
        speakerRoleNy: 'Lamulo la Nkhoma',
        textEn: 'Priority Red. Close the north exits and impound LL 402 MW. The clinics can wait; the contractor network cannot be exposed. I built the reserve to keep transport moving when the system failed. Now everyone wants a scapegoat, and I will not let one ledger destroy the people who kept my operation running.',
        textNy: 'Lamulo Lofiira! Tsekani misewu yonse ya kumpoto ndikugwira LL 402 MW asanakwere Dornier 228!',
        durationSec: 4.2,
      },
    ],
    midBeat: {
      id: 'ch4_mid_kachingwe',
      chapter: 4,
      speaker: 'Insp. Kachingwe',
      speakerRoleEn: '040 MG 001 · Relay Jammed',
      speakerRoleNy: '040 MG 001',
      textEn: 'Nkhoma has ordered the bridges sealed and is using emergency channels to make the diversion look like a lawful security operation. I have delayed one relay, not stopped the order. Get to Chisamba; after that, the ledger must speak for itself.',
      textNy: 'Nkhoma akuganiza kuti alamulira wailesi yonse. Ndachedwetsa lamulo lake—thamangani kufika ku Chisamba!',
      durationSec: 4.2,
    },
    outroBeat: {
      id: 'ch4_outro',
      chapter: 4,
      speaker: 'Capt. Yami',
      speakerRoleEn: 'Chisamba Air Tower',
      speakerRoleNy: 'Bwalo la Ndege la Chisamba',
      textEn: 'Door sealed and ledger strapped into the co-pilot satchel! Auntie Mercy sends her love—hit the starters and climb out before Nkhoma’s private rotorcraft locks onto Runway 18.',
      textNy: 'Chitseko chatsekedwa ndipo buku lasungidwa! Yambitsani injini musanakumane ndi helikopita ya Nkhoma!',
      durationSec: 4.3,
    },
  },
  5: {
    level: 5,
    chapterTitleEn: 'Chapter 5 · Road to Runway',
    chapterTitleNy: 'Mutu 5 · Njira ya Bwalo la Ndege',
    setupEn: 'Seated in the Dornier 228 at Chisamba: start engines, lift off, select Lakeside or Highland strip, land & stop, shut down & exit, and drive the support car to the witness gate.',
    setupNy: 'Mukhale m’ndege ya Dornier 228: yambitsani injini, ulukani, sankhani bwalo, terani, zimitsani, ndikupereka umboni ku chipata.',
    twistEn: 'Nkhoma’s private gunship and SAM traps lock the valley while Police 990 races to protect the witness gate on the ground.',
    twistNy: 'Helikopita ya Nkhoma ikuopseza mlengalenga pamene Apolisi 990 akudikira kuteteza mboni pansi.',
    payoffEn: 'Authenticate the sealed ledger at the final witness checkpoint as Driver, 040 MG, and Police 990 close the case.',
    payoffNy: 'Tsimikizirani buku laumboni ku chipata pamene Dalaivala, 040 MG ndi 990 akutseka mlandu.',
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
        speakerRoleNy: 'Bwalo la Ndege la Chisamba',
        textEn: 'Tiyeni, Zero40! Spool both turboprops [F], lift off Runway 18, pick Lakeside or Highland strip, and thread the shield rings if gunships close in!',
        textNy: 'Tiyeni, Zero40! Yambitsani injini [F], ulukani pa Runway 18, sankhani bwalo la Nyanja kapena Mapiri!',
        durationSec: 4.4,
      },
      {
        id: 'ch5_intro_2',
        chapter: 5,
        speaker: 'Tadala',
        speakerRoleEn: 'Dornier 228 Cockpit',
        speakerRoleNy: 'Mkati mwa Dornier 228',
        textEn: 'Four chapters of hiding taught me one truth: nobody clears Lilongwe alone. Receipt, ANPR clone proof, Mercy’s tune, and the sealed clinic ledger—all airborne on Runway 18.',
        textNy: 'Tsopano ndamvetsa: sitimapambana tokha. Risiti, umboni wa ANPR, ndi buku la chipatala tili nazo m’mlengalenga.',
        durationSec: 4.4,
      },
    ],
    outroBeat: {
      id: 'ch5_outro',
      chapter: 5,
      speaker: 'Insp. Kachingwe',
      speakerRoleEn: '040 MG 001 · Tribunal Perimeter',
      speakerRoleNy: '040 MG 001 · Chipata cha Mboni',
      textEn: 'The witness has authenticated the original clinic manifests. The evidence is now outside Directorate control. Nkhoma’s radio has gone silent; whether he faces arrest, suspension, or a wider inquiry will depend on the record you have brought to the gate. Tadala, your plate can finally be judged against the facts.',
      textNy: 'Mboni yatsimikizira buku laumboni! Apolisi 990 amanga Nkhoma. Nambala ya LL 402 MW yayeretsedwa!',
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
      'The sealed ledger and supporting dispatch records reach independent oversight intact. Nkhoma is suspended pending a formal inquiry, the contractor accounts are frozen, and the clinics receive a verified replacement schedule. Kachingwe switches off his beacon—not because the case is over, but because Tadala is now a protected witness rather than a wanted driver.',
    epilogueNy:
      'Buku laumboni lafika bwino. Nkhoma waimitsidwa ntchito m’mawa. Pa msewu wa M1, Inspector Kachingwe wazimitsa nyali ya polisi ndikupereka ulemu kwa LL 402 MW.',
    badgeTextEn: 'Nkhoma Exposed · Plate LL 402 MW Cleared',
    badgeTextNy: 'Nkhoma Waululika · Nambala Yayeretsedwa',
  },
  narrowEscape: {
    id: 'narrowEscape',
    titleEn: 'Ending II · Narrow Escape',
    titleNy: 'Mapeto II · Kupulumuka Mopanda Chifundo',
    epilogueEn:
      'The ledger reaches the magistrate, but damaged evidence and a fractured chain of custody leave parts of Nkhoma’s contractor network untouched. Tadala clears her immediate charge, yet the clinics still need answers. At Capital Garage, Mercy hands her a wrench: "We rebuild the car—and then we finish the work."',
    epilogueNy:
      'Tadala wafika kuchipata ndi galimoto yowonongeka komanso milandu—koma umboni wafika kwa oweruza. Ku garaji, Auntie Mercy wamupatsa sipana: "Timanga pamodzi."',
    badgeTextEn: 'Ledger Delivered · Garage Rebuilt Together',
    badgeTextNy: 'Umboni Waperekedwa · Garaji Yamangidwanso',
  },
  theOpenRoad: {
    id: 'theOpenRoad',
    titleEn: 'Ending III · The Open Road',
    titleNy: 'Mapeto III · Msewu Wotseguka',
    epilogueEn:
      'Because Tadala kept the first four operations clean and trusted Kachingwe with the photographed ledger page, Internal Affairs preserves the evidence and arranges an independent witness escort. The contractor network is exposed in open proceedings. Tadala walks into court in daylight—not as a fugitive, but as the person whose records made the inquiry possible.',
    epilogueNy:
      'Chifukwa Tadala anayendetsa Sitepe 1–4 mopanda kuthamangitsidwa ndikupereka tsamba laumboni kwa Kachingwe, akulu avomereza umboni wake mwa mtendere. Akufika ngati mboni yaufulu.',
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
        ? 'Carried Old Town receipt & sealed ledger across Chisamba to the witness gate.'
        : 'Attempted courier run toward the witness gate.',
      statusNy: 'Anatenga risiti ya Old Town ndi buku laumboni kupita nalo ku chipata.',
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
          ? 'Transitioned from traffic stop to full witness escort & tribunal gate security.'
          : 'Secured final witness perimeter upon ledger authentication.'
        : 'Maintained highway checkpoint & witness protection readiness.',
      statusNy: opts.witnessAuthenticated
        ? 'Adateteza njira ya mboni ndi chipata chotsimikizira umboni.'
        : 'Anadikira pamsewu wa M1.',
      completed: opts.witnessAuthenticated,
    },
  ];
}

export const STORY_REACTION_LINES = {
  helpJoeLater: {
    en: 'Bambo Joe on M1 Radio: "Clear lane ahead, Zero40! We owe you for that fan belt!"',
    ny: 'Bambo Joe pa Wailesi: "Msewu uli bwino Zero40! Tikukumbukira thandizo lanu!"',
  },
  skipJoeLater: {
    en: 'Bambo Joe on M1 Radio: "Zero40 blew straight past my breakdown—watch the minibus bays yourself!"',
    ny: 'Bambo Joe pa Wailesi: "Zero40 anandisiya ndekha—samalani nokha pa siteshoni!"',
  },
  kachingweDoubt: {
    en: 'Insp. Kachingwe (040 MG 001): "Something in these dispatch logs stinks, Zero40. Do not force a crash."',
    ny: 'Insp. Kachingwe: "Zina m’makalata awa sizili bwino, Zero40. Musagunde."',
  },
  culturalDisclaimer:
    'Story note: Tadala, Mercy, Bambo Joe, Kachingwe, Nkhoma, Yami, the 040 MG unit, and Chisamba Airstrip placement are fictionalized for gameplay. Have a Malawian Chichewa speaker review idioms and real-world geography before retail launch.',
};
