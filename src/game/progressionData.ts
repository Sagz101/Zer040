import {
  AircraftKind,
  BoostFxId,
  CareerLevelId,
  CollectibleItem,
  CosmeticLoadout,
  GarageUpgradesState,
  LiveryId,
  MedalTier,
  OutfitId,
  PlateStyleId,
  PlayerCarId,
  UpgradePathId,
} from '../types/game';
import { GAME_CONFIG } from './gameConfig';

export const LAUNCH_CAR_IDS: PlayerCarId[] = [...GAME_CONFIG.scope.launchCarIds];
export const LAUNCH_AIRCRAFT_IDS: AircraftKind[] = [...GAME_CONFIG.scope.launchAircraftIds];

export interface AchievementDef {
  id: string;
  category: 'campaign' | 'clean' | 'pursuit' | 'rings' | 'flight' | 'roles' | 'hidden';
  titleEn: string;
  titleNy: string;
  descEn: string;
  descNy: string;
  target: number;
  hidden?: boolean;
  rewardMk: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // Campaign (10)
  { id: 'ach_ch1_clear', category: 'campaign', titleEn: 'Callsign Zero40', titleNy: 'Dzina la Zero40', descEn: 'Complete Chapter 1: Market Day.', descNy: 'Malizani Mutu 1.', target: 1, rewardMk: 1500 },
  { id: 'ach_ch2_clear', category: 'campaign', titleEn: 'Weighbridge Thread', titleNy: 'Ku Weighbridge', descEn: 'Complete Chapter 2: Plate Alert.', descNy: 'Malizani Mutu 2.', target: 1, rewardMk: 2000 },
  { id: 'ach_ch3_clear', category: 'campaign', titleEn: 'Ridge Runner', titleNy: 'Wokwera Mapiri', descEn: 'Complete Chapter 3: Blantyre Ridge.', descNy: 'Malizani Mutu 3.', target: 1, rewardMk: 2500 },
  { id: 'ach_ch4_clear', category: 'campaign', titleEn: 'Chisamba Bound', titleNy: 'Ku Chisamba Gate', descEn: 'Complete Chapter 4: Airstrip Run.', descNy: 'Malizani Mutu 4.', target: 1, rewardMk: 3000 },
  { id: 'ach_ch5_clear', category: 'campaign', titleEn: 'Road to Runway', titleNy: 'Njira ya Ndege', descEn: 'Complete Chapter 5: Road to Runway.', descNy: 'Malizani Mutu 5.', target: 1, rewardMk: 5000 },
  { id: 'ach_ending_clean', category: 'campaign', titleEn: 'Case Closed Cleanly', titleNy: 'Mlandu Wathera Bwino', descEn: 'Earn the Clean Escape ending.', descNy: 'Pezani mapeto a Clean Escape.', target: 1, rewardMk: 4000 },
  { id: 'ach_ending_open_road', category: 'campaign', titleEn: 'The Open Road', titleNy: 'Msewu Wotseguka', descEn: 'Earn the peaceful Open Road witness ending.', descNy: 'Pezani mapeto a mtendere.', target: 1, rewardMk: 8000 },
  { id: 'ach_hard_mode_1', category: 'campaign', titleEn: 'Hard Shoulder', titleNy: 'Mayeso Olimba', descEn: 'Complete any chapter in Hard Mode.', descNy: 'Malizani sitepe pa Hard Mode.', target: 1, rewardMk: 3500 },
  { id: 'ach_help_joe', category: 'campaign', titleEn: 'Belt & Wrench', titleNy: 'Thandizo la pa Msewu', descEn: 'Stop to help Bambo Joe on M1.', descNy: 'Imani kuthandiza Bambo Joe.', target: 1, rewardMk: 1200 },
  { id: 'ach_trust_kachingwe', category: 'campaign', titleEn: 'Shared Evidence', titleNy: 'Umboni Wogawana', descEn: 'Share the photographed ledger page with Kachingwe.', descNy: 'Tumizani tsamba kwa Kachingwe.', target: 1, rewardMk: 1500 },

  // Clean & Legal Driving (8)
  { id: 'ach_first_pullover', category: 'clean', titleEn: 'Paperwork in Order', titleNy: 'Mapepala Oyera', descEn: 'Comply safely with a Pull-Over Grace instruction.', descNy: 'Imani bwino pa lamulo la polisi.', target: 1, rewardMk: 1000 },
  { id: 'ach_clean_stops_5', category: 'clean', titleEn: 'Model Citizen', titleNy: 'Nzika Yabwino', descEn: 'Complete 5 clean stops or roadblock bay clearances.', descNy: 'Imani bwino kasanu.', target: 5, rewardMk: 2500 },
  { id: 'ach_no_pursuit_lv1_4', category: 'clean', titleEn: 'Ghost of the M1', titleNy: 'Wopanda Mlandu', descEn: 'Finish Levels 1–4 without starting a pursuit.', descNy: 'Malizani Sitepe 1–4 mopanda kuthamangitsidwa.', target: 4, rewardMk: 5000 },
  { id: 'ach_smooth_market', category: 'clean', titleEn: 'Silk Pedal', titleNy: 'Phazi Lofewa', descEn: 'Complete Chapter 1 Mini-Objective.', descNy: 'Malizani cholinga cha Mutu 1.', target: 1, rewardMk: 1500 },
  { id: 'ach_roadblock_bay', category: 'clean', titleEn: 'Inspector Approved', titleNy: 'Chotsekera Choyera', descEn: 'Use a roadblock stopping bay to clear inspection.', descNy: 'Dutsani chotsekera bwino.', target: 1, rewardMk: 1200 },
  { id: 'ach_fine_paid_kwacha', category: 'clean', titleEn: 'Instant Settlement', titleNy: 'Lipira Mwachangu', descEn: 'Pay a traffic fine via KwachaPay or NyasaWallet.', descNy: 'Lipirani mlandu ndi foni.', target: 1, rewardMk: 800 },
  { id: 'ach_jobs_5', category: 'clean', titleEn: 'Courier Regular', titleNy: 'Wotuma Katundu', descEn: 'Complete 5 regional courier jobs.', descNy: 'Malizani ntchito 5 za katundu.', target: 5, rewardMk: 3000 },
  { id: 'ach_gold_medal_1', category: 'clean', titleEn: 'Gold Standard', titleNy: 'Mendulo ya Golide', descEn: 'Earn a Gold Medal on any chapter.', descNy: 'Pezani golide pa sitepe iliyonse.', target: 1, rewardMk: 2500 },

  // Pursuit & Evasion (7)
  { id: 'ach_evade_1', category: 'pursuit', titleEn: 'Shaken Tail', titleNy: 'Wopulumuka', descEn: 'Evade an active pursuit cleanly.', descNy: 'Thawani apolisi mpaka atasiya.', target: 1, rewardMk: 1500 },
  { id: 'ach_evade_5', category: 'pursuit', titleEn: 'M1 Phantom', titleNy: 'Mphepo ya M1', descEn: 'Evade 5 police or Directorate pursuits.', descNy: 'Thawani kasanu.', target: 5, rewardMk: 4000 },
  { id: 'ach_spare_swap', category: 'pursuit', titleEn: 'Second Wind on Foot', titleNy: 'Galimoto Yina', descEn: 'Abandon a disabled car and steal/board a spare car.', descNy: 'Sinthani galimoto yomwe inafa.', target: 1, rewardMk: 1800 },
  { id: 'ach_canopy_hide', category: 'pursuit', titleEn: 'Under the Acacias', titleNy: 'Pansi pa Mitengo', descEn: 'Break heli spotter sight under tree cover.', descNy: 'Bisalani pansi pa mitengo.', target: 1, rewardMk: 1500 },
  { id: 'ach_spike_dodge', category: 'pursuit', titleEn: 'Needle Threader', titleNy: 'Wozemba Misomali', descEn: 'Pass near a police spike strip without puncturing tyres.', descNy: 'Dutsani misomali ya polisi mosagunda.', target: 1, rewardMk: 1500 },
  { id: 'ach_getaway_zero_hit', category: 'pursuit', titleEn: 'Clean Getaway', titleNy: 'Thawa Mosagunda', descEn: 'Reach the Chapter 5 exit checkpoint with 0 getaway hits.', descNy: 'Fikani kuchipata chomaliza mosagunda.', target: 1, rewardMk: 3000 },
  { id: 'ach_highland_escape', category: 'pursuit', titleEn: 'Highland Daredevil', titleNy: 'M’mapiri Olimba', descEn: 'Win Chapter 5 using the harder Highland Landing Strip.', descNy: 'Terani ndi kupulumuka ku Highland Strip.', target: 1, rewardMk: 4500 },

  // Rings & Driving Skill (8)
  { id: 'ach_rings_10', category: 'rings', titleEn: 'Ring Collector', titleNy: 'Wosonkha Zingwe', descEn: 'Collect 10 unique driving rings in one run.', descNy: 'Sonkhani zingwe 10 mu ulendo umodzi.', target: 10, rewardMk: 1200 },
  { id: 'ach_rings_50', category: 'rings', titleEn: 'Ring Master', titleNy: 'Mbuye wa Zingwe', descEn: 'Collect 50 total driving rings across all runs.', descNy: 'Sonkhani zingwe 50 zonse.', target: 50, rewardMk: 3000 },
  { id: 'ach_combo_5', category: 'rings', titleEn: 'Double Multiplier', titleNy: 'Kuwirikiza', descEn: 'Reach a 5x ring chain combo.', descNy: 'Fikani pa mndandanda wa 5.', target: 5, rewardMk: 1500 },
  { id: 'ach_bonus_branch', category: 'rings', titleEn: 'Purple Detour', titleNy: 'Njira ya Purple', descEn: 'Unlock and drive the Purple Bonus Branch.', descNy: 'Tsegulani njira ya Purple.', target: 1, rewardMk: 2000 },
  { id: 'ach_rocket_launch', category: 'rings', titleEn: 'Mercy’s Party Trick', titleNy: 'Ma-Rocket a Mercy', descEn: 'Arm Rocket Pods at 18 rings and launch into flight.', descNy: 'Yatsani ma-rocket pa zingwe 18.', target: 1, rewardMk: 2500 },
  { id: 'ach_distance_50km', category: 'rings', titleEn: 'Cross-Country Courier', titleNy: 'Ulendo Wautali', descEn: 'Drive or fly 50 cumulative kilometres.', descNy: 'Yendani makilomita 50.', target: 50, rewardMk: 2500 },
  { id: 'ach_speed_145', category: 'rings', titleEn: 'Flat Out on M1', titleNy: 'Liwiro Lalikulu', descEn: 'Reach 145 km/h in any land vehicle.', descNy: 'Fikani pa 145 km/h.', target: 145, rewardMk: 1500 },
  { id: 'ach_gold_all_5', category: 'rings', titleEn: 'Five Star Zero40', titleNy: 'Nyenyedzi Zisanu', descEn: 'Earn Gold Medals in all 5 campaign chapters.', descNy: 'Pezani golide m’masitepe onse 5.', target: 5, rewardMk: 10000 },

  // Flight & Air Operations (6)
  { id: 'ach_flight_license', category: 'flight', titleEn: 'Yami’s Wings', titleNy: 'Mapiko a Yami', descEn: 'Unlock your Chisamba Flight License.', descNy: 'Tsegulani chilolezo cha ndege.', target: 1, rewardMk: 2000 },
  { id: 'ach_gazelle_fly', category: 'flight', titleEn: 'Gazelle Hover', titleNy: 'Kuwuluka ndi Gazelle', descEn: 'Start, lift off, land, and shut down the Gazelle.', descNy: 'Yendetsani ndi kuzimitsa Gazelle.', target: 1, rewardMk: 1800 },
  { id: 'ach_puma_supply', category: 'flight', titleEn: 'Heavy Lift Puma', titleNy: 'Katundu wa Puma', descEn: 'Complete the Puma Cargo Supply drop.', descNy: 'Malizani ntchito ya Puma.', target: 1, rewardMk: 2500 },
  { id: 'ach_shield_flight', category: 'flight', titleEn: 'Ring-Charged Shield', titleNy: 'Chishango cha M’mlengalenga', descEn: 'Fly through all 3 Flight Shield rings in order.', descNy: 'Dutsani zingwe zonse 3 zakumwamba.', target: 1, rewardMk: 2000 },
  { id: 'ach_controlled_touchdown', category: 'flight', titleEn: 'Grease the Runway', titleNy: 'Kutsika Modekha', descEn: 'Complete a controlled Dornier touchdown under 135 km/h.', descNy: 'Terani modekha pansi pa 135 km/h.', target: 1, rewardMk: 2500 },
  { id: 'ach_sam_dodge', category: 'flight', titleEn: 'Radar Breaker', titleNy: 'Wozemba SAM', descEn: 'Clear a SAM lock warning in the Dornier 228.', descNy: 'Pulumukani ku SAM.', target: 1, rewardMk: 2000 },

  // Law & Directorate Roles (5)
  { id: 'ach_police_stop', category: 'roles', titleEn: 'By the Book (990)', titleNy: 'Lamulo la 990', descEn: 'Make a clean pull-over stop as Malawi Police 990.', descNy: 'Imitsani galimoto monga 990.', target: 1, rewardMk: 2000 },
  { id: 'ach_police_arrest_3', category: 'roles', titleEn: '990 Task Force', titleNy: 'Gulu la 990', descEn: 'Apprehend 3 suspects as Police 990.', descNy: 'Gwirani oyendetsa 3.', target: 3, rewardMk: 3500 },
  { id: 'ach_dir_confirm', category: 'roles', titleEn: 'ANPR Eagle Eye', titleNy: 'Diso la ANPR', descEn: 'Confirm a suspect plate and ping 990 as Directorate 040.', descNy: 'Tsimikizirani nambala mu 040 MG.', target: 1, rewardMk: 2000 },
  { id: 'ach_dir_5', category: 'roles', titleEn: 'Inspector’s Ledger', titleNy: 'Buku la Inspector', descEn: 'Verify 5 wanted plates as Directorate 040 MG.', descNy: 'Tsimikizirani manambala 5.', target: 5, rewardMk: 4000 },
  { id: 'ach_coop_win', category: 'roles', titleEn: 'Better Together', titleNy: 'Pamodzi Ndithu', descEn: 'Complete an Online Co-op or Pursuit match.', descNy: 'Malizani masewera a Online.', target: 1, rewardMk: 2500 },

  // Collectibles, Garage & Hidden (6)
  { id: 'ach_postcards_all', category: 'hidden', titleEn: 'Malawi Album', titleNy: 'Zithunzi za Malawi', descEn: 'Collect all 6 Scenic Postcards.', descNy: 'Sonkhani makadi onse 6.', target: 6, rewardMk: 3500 },
  { id: 'ach_cassettes_all', category: 'hidden', titleEn: 'Mixtape Zero40', titleNy: 'Makaseti a Zero40', descEn: 'Collect all 6 Radio Cassette Tapes.', descNy: 'Sonkhani makaseti onse 6.', target: 6, rewardMk: 3500 },
  { id: 'ach_badges_all', category: 'hidden', titleEn: 'Full Crest', titleNy: 'Mabaji Onse', descEn: 'Collect all 6 Civic & Zero40 Badges.', descNy: 'Sonkhani mabaji onse 6.', target: 6, rewardMk: 3500 },
  { id: 'ach_upgrade_max', category: 'hidden', titleEn: 'Mercy’s Masterpiece', titleNy: 'Luso la Mercy', descEn: 'Upgrade any Garage category to Tier 3.', descNy: 'Kwezani mbali imodzi kufika Tier 3.', target: 1, rewardMk: 2000 },
  { id: 'ach_photo_snap', category: 'hidden', titleEn: 'Press Pass', titleNy: 'Chithunzi cha Msewu', descEn: 'Capture a snapshot in Photo Mode.', descNy: 'Jambulani chithunzi mu Photo Mode.', target: 1, hidden: true, rewardMk: 800 },
  { id: 'ach_daily_clear', category: 'hidden', titleEn: 'Fresh Dispatch', titleNy: 'Uthenga wa Tsiku', descEn: 'Complete a Daily or Weekly Challenge run.', descNy: 'Malizani mayeso a tsiku.', target: 1, hidden: true, rewardMk: 2000 },
];

export const COLLECTIBLES: CollectibleItem[] = [
  // 6 Postcards
  { id: 'pc_market', kind: 'postcard', zone: 'capital', x: 24, y: 1.5, z: 334, titleEn: 'Postcard · Lilongwe Market Morning', titleNy: 'Kadi · M’mawa pa Msika', descEn: 'Vibrant market stalls and morning minibus calls.', descNy: 'Misika yokongola ya m’mawa.' },
  { id: 'pc_roundabout', kind: 'postcard', zone: 'capital', x: -12, y: 1.5, z: 250, titleEn: 'Postcard · Capital Roundabout', titleNy: 'Kadi · Roundabout ya Mzinda', descEn: 'Jacaranda shade at the heart of Capital Avenue.', descNy: 'Mitengo ya m’mzinda.' },
  { id: 'pc_m1_bridge', kind: 'postcard', zone: 'highway', x: 11, y: 1.5, z: 45, titleEn: 'Postcard · M1 Heartland Bridge', titleNy: 'Kadi · Mlatho wa M1', descEn: 'Open tarmac cutting north across the central plain.', descNy: 'Msewu waukulu wa M1.' },
  { id: 'pc_hills_lookout', kind: 'postcard', zone: 'hills', x: -116, y: 14.0, z: -48, titleEn: 'Postcard · Blantyre Ridge Overlook', titleNy: 'Kadi · Pamwamba pa Blantyre', descEn: 'Cool highland mist above the Blantyre industrial depot.', descNy: 'Chifunga cha ku mapiri.' },
  { id: 'pc_lake_shore', kind: 'postcard', zone: 'lakeshore', x: 134, y: 1.5, z: 40, titleEn: 'Postcard · Lake Malawi Fishing Boats', titleNy: 'Kadi · Mabwato ku Nyanja', descEn: 'Painted wooden canoes moored along the golden shore.', descNy: 'Mabwato m’mphepete mwa Nyanja.' },
  { id: 'pc_chisamba', kind: 'postcard', zone: 'highlands', x: 26, y: 1.5, z: -560, titleEn: 'Postcard · Chisamba Hangar Row', titleNy: 'Kadi · Bwalo la Chisamba', descEn: 'Dawn light glinting on twin Dornier 228 propellers.', descNy: 'Kuwala kwa m’mawa pa bwalo la ndege.' },

  // 6 Cassette Tapes (unlocks extra radio stations/tracks!)
  { id: 'cas_garage', kind: 'cassette', zone: 'capital', x: 35, y: 1.5, z: 360, titleEn: 'Cassette · Mercy’s Rally Mix', titleNy: 'Kaseti · Nyimbo za Mercy', descEn: 'Faded chrome tape left on the Capital Garage workbench.', descNy: 'Kaseti yosungidwa m’garaji.', unlockTrackId: 'marimba_market' },
  { id: 'cas_m1_fuel', kind: 'cassette', zone: 'highway', x: 22, y: 1.5, z: 98, titleEn: 'Cassette · M1 Sunset Guitars', titleNy: 'Kaseti · Gitala ya Madzulo', descEn: 'Fingerpicked acoustic riffs traded by truck drivers.', descNy: 'Nyimbo za magitala za oyendetsa malole.', unlockTrackId: 'lakeshore_guitar' },
  { id: 'cas_bus_hills', kind: 'cassette', zone: 'hills', x: -96, y: 11.0, z: 54, titleEn: 'Cassette · Ridge Mist Synth', titleNy: 'Kaseti · Chifunga cha Mapiri', descEn: 'Late-night Malawi FM tape tucked inside the bus shelter.', descNy: 'Kaseti ya usiku pa siteshoni.', unlockTrackId: 'highland_synth' },
  { id: 'cas_shore_fuel', kind: 'cassette', zone: 'lakeshore', x: 106, y: 1.5, z: -158, titleEn: 'Cassette · Lakeshore Breeze', titleNy: 'Kaseti · Mphepo ya ku Nyanja', descEn: 'Kalimba and bass groove recorded by the water.', descNy: 'Nyimbo za kalimba ndi besu.', unlockTrackId: 'chisamba_groove' },
  { id: 'cas_bonus', kind: 'cassette', zone: 'highlands', x: 52, y: 1.5, z: -252, titleEn: 'Cassette · Purple Branch Bootleg', titleNy: 'Kaseti · Njira ya Purple', descEn: 'Secret dispatch recording hidden along the Purple Branch.', descNy: 'Kaseti yobisika panjira ya Purple.' },
  { id: 'cas_tower', kind: 'cassette', zone: 'highlands', x: -30, y: 1.5, z: -420, titleEn: 'Cassette · Yami’s Tower Frequency', titleNy: 'Kaseti · Wailesi ya Yami', descEn: 'Chisamba pilot banter and drum tracks.', descNy: 'Nyimbo zochokera ku Chisamba.' },

  // 6 Zero40 / Civic Badges
  { id: 'bdg_zero40', kind: 'badge', zone: 'capital', x: -18, y: 1.5, z: 300, titleEn: 'Badge · Lilongwe Courier Crest', titleNy: 'Baji · Chizindikiro cha Mzinda', descEn: 'Awarded to couriers who know every market alley.', descNy: 'Baji ya odziwa msewu wa ku Msika.' },
  { id: 'bdg_weigh', kind: 'badge', zone: 'highway', x: -24, y: 1.5, z: 18, titleEn: 'Badge · Weighbridge Precision', titleNy: 'Baji · Weighbridge', descEn: 'Tucked beside the M1 weighbridge inspection bay.', descNy: 'Pafupi ndi chipata cha Weighbridge.' },
  { id: 'bdg_ridge_elz', kind: 'badge', zone: 'hills', x: -98, y: 13.5, z: -165, titleEn: 'Badge · Hillside Saddle Wing', titleNy: 'Baji · Mapiri ELZ', descEn: 'Markers at the Blantyre Hillside emergency landing zone.', descNy: 'Pa bwalo la helikopita la mapiri.' },
  { id: 'bdg_lakeshore_elz', kind: 'badge', zone: 'lakeshore', x: 116, y: 1.5, z: -120, titleEn: 'Badge · Lakeshore Wing', titleNy: 'Baji · Nyanja ELZ', descEn: 'Placed at the palm-lined Lakeshore ELZ.', descNy: 'Pa bwalo la ku Nyanja.' },
  { id: 'bdg_puma_pad', kind: 'badge', zone: 'highlands', x: -34, y: 1.5, z: -495, titleEn: 'Badge · Heavy Rotor Badge', titleNy: 'Baji · Puma Rotor', descEn: 'At the Chisamba Puma supply pad.', descNy: 'Pa bwalo la Puma.' },
  { id: 'bdg_runway18', kind: 'badge', zone: 'highlands', x: 0, y: 1.5, z: -382, titleEn: 'Badge · Runway 18 Threshold', titleNy: 'Baji · Runway 18', descEn: 'At the southern threshold of Chisamba Runway 18.', descNy: 'Kumapeto kwa msewu wa ndege.' },
];

export interface UpgradeSpec {
  category: UpgradePathId;
  nameEn: string;
  nameNy: string;
  tierCosts: [number, number, number, number, number];
  effectsEn: [string, string, string, string, string];
  tradeoffEn: string;
  tradeoffNy: string;
  unlockLevel: CareerLevelId;
}

export const GARAGE_UPGRADES: UpgradeSpec[] = [
  {
    category: 'speed',
    nameEn: 'Speed & Boost',
    nameNy: 'Liwiro & Boost',
    tierCosts: [4500, 9000, 15000, 22000, 30000],
    effectsEn: [
      '+5% top speed & crisp throttle response',
      '+10% top speed & +15% boost recharge',
      '+15% top speed, +25% boost charge & hill pull',
      '+20% top speed, +35% boost charge & launch kick',
      '+25% top speed, +50% boost charge & peak highway pull',
    ],
    tradeoffEn: 'Built for straight M1 breaks; high boost lowers cornering margin on loose dirt.',
    tradeoffNy: 'Chabwino pa M1 wowongoka; liwiro lalikulu limafuna kusamala pamakona.',
    unlockLevel: 1,
  },
  {
    category: 'grip',
    nameEn: 'Grip & Control',
    nameNy: 'Kugwira & Mabuleki',
    tierCosts: [4500, 9000, 15000, 22000, 30000],
    effectsEn: [
      '+8% corner grip & +10% brake bite',
      '+14% grip, +20% brakes & -25% pothole jolt',
      '+20% grip, +30% brakes & -45% gravel wobble',
      '+25% tarmac/gravel bite, +38% ABS brakes & -60% jolt',
      '+30% wet/gravel bite, +45% brakes & instant steering recovery',
    ],
    tradeoffEn: 'Keeps control through Highland rain, potholes, and tight roadblock gaps.',
    tradeoffNy: 'Imathandiza kugwira msewu wa mchenga, mvula ndi mabuleki ofewa.',
    unlockLevel: 1,
  },
  {
    category: 'stealth',
    nameEn: 'Stealth & Evasion',
    nameNy: 'Kubisala & Zida',
    tierCosts: [4500, 9000, 15000, 22000, 30000],
    effectsEn: [
      '-8% ANPR scan speed & +8% faster heat decay',
      '-15% ANPR range, +15% decay & +10% airframe armor',
      '-22% suspicion gain, +22% heat decay & quieter exhaust',
      '-28% suspicion gain, SAM jammer (-0.85s lock) & +15% armor',
      '-35% ANPR lock speed, +35% heat cooldown & stealth trim',
    ],
    tradeoffEn: 'Delays 040 MG plate locks and sheds pursuit faster once sightlines break.',
    tradeoffNy: 'Imachedwetsa kamera za 040 MG ndikuthandiza kuthawa apolisi msanga.',
    unlockLevel: 1,
  },
];

export interface CosmeticItemSpec<T extends string> {
  id: T;
  nameEn: string;
  nameNy: string;
  costMk: number;
  previewHex: string;
  accentHex: string;
}

export const COSMETIC_LIVERIES: CosmeticItemSpec<LiveryId>[] = [
  { id: 'zero40_teal', nameEn: 'Zero40 Teal & Gold', nameNy: 'Zero40 Teal & Golide', costMk: 0, previewHex: '#0f766e', accentHex: '#f59e0b' },
  { id: 'minibus_stripe', nameEn: 'Lilongwe Minibus Stripe', nameNy: 'Mzere wa Minibasi', costMk: 4500, previewHex: '#e2e8f0', accentHex: '#1d4ed8' },
  { id: 'rally_ochre', nameEn: 'Red-Earth Rally Spec', nameNy: 'Chikopa cha Mpikisano', costMk: 6500, previewHex: '#b45309', accentHex: '#fef08a' },
  { id: 'police_990', nameEn: 'Heritage 990 White-Blue', nameNy: '990 Yoyera & Buluu', costMk: 8000, previewHex: '#f8fafc', accentHex: '#1e3a8a' },
  { id: 'directorate_stealth', nameEn: 'Midnight Courier Carbon', nameNy: 'Usiku Wakuda', costMk: 12000, previewHex: '#1e293b', accentHex: '#38bdf8' },
];

export const COSMETIC_PLATES: CosmeticItemSpec<PlateStyleId>[] = [
  { id: 'standard_ll', nameEn: 'Standard MW (LL 402 MW)', nameNy: 'Nambala ya MW', costMk: 0, previewHex: '#f8fafc', accentHex: '#111827' },
  { id: 'rally_yellow', nameEn: 'Yellow Rear Spec (MW)', nameNy: 'Yachikasu', costMk: 2500, previewHex: '#facc15', accentHex: '#111827' },
  { id: 'diplomatic_cream', nameEn: 'Civic Courier Cream', nameNy: 'Yoyera Yapadera', costMk: 4000, previewHex: '#fef3c7', accentHex: '#065f46' },
  { id: 'custom_zero40', nameEn: 'Callsign ZERO 40 MW', nameNy: 'ZERO 40 MW', costMk: 7000, previewHex: '#0f172a', accentHex: '#f59e0b' },
];

export const COSMETIC_OUTFITS: CosmeticItemSpec<OutfitId>[] = [
  { id: 'courier_jacket', nameEn: 'Tadala’s Courier Jacket', nameNy: 'Jekete la Tadala', costMk: 0, previewHex: '#d97706', accentHex: '#1e293b' },
  { id: 'mercy_overalls', nameEn: 'Mercy’s Garage Overalls', nameNy: 'Zovala za Garaji', costMk: 3500, previewHex: '#1d4ed8', accentHex: '#f59e0b' },
  { id: 'chisamba_flight', nameEn: 'Chisamba Flight Suit', nameNy: 'Zovala za Ndege', costMk: 6000, previewHex: '#065f46', accentHex: '#fde047' },
];

export const COSMETIC_BOOST_FX: CosmeticItemSpec<BoostFxId>[] = [
  { id: 'amber_flame', nameEn: 'Amber Turbo Flame', nameNy: 'Lawi la Amber', costMk: 0, previewHex: '#f59e0b', accentHex: '#ef4444' },
  { id: 'cyan_plasma', nameEn: 'Lake Malawi Cyan Jet', nameNy: 'Mphepo ya Cyan', costMk: 4000, previewHex: '#06b6d4', accentHex: '#bae6fd' },
  { id: 'red_earth_sparks', nameEn: 'Rally Red-Earth Sparks', nameNy: 'Zoyaka za Mfumbi', costMk: 5500, previewHex: '#fb923c', accentHex: '#fde047' },
];

export const DEFAULT_UPGRADES: GarageUpgradesState = {
  speed: 0,
  grip: 0,
  stealth: 0,
  tyreCompound: 'allSeason',
};

export interface PlayerCarSpec {
  id: PlayerCarId;
  nameEn: string;
  nameNy: string;
  classEn: string;
  classNy: string;
  handlingIdentityEn?: string;
  handlingIdentityNy?: string;
  targetHorizM: number;
  defaultHex: number;
  topSpeedMult: number;
  accelMult: number;
  tarmacGripMult: number;
  gravelGripMult: number;
  steerMult: number;
  brakeMult?: number;
  stealthStat?: number; // 1..10 display rating
  unlockCostMk: number;
  unlockLevel?: CareerLevelId;
  isHeavyTruck?: boolean;
  isLaunchRoster?: boolean;
}

export const STARTER_UNLOCKED_CARS: PlayerCarId[] = ['car_gt3', 'car_hatchback', 'car_suv'];

export const PLAYER_CARS: PlayerCarSpec[] = [
  {
    id: 'car_gt3',
    nameEn: 'Zero40 GT3 Coupe',
    nameNy: 'Zero40 GT3',
    classEn: 'Track GT · M1 Interceptor',
    classNy: 'Galimoto ya Liwiro',
    handlingIdentityEn: 'Razor-sharp on tarmac, tail-happy on red dirt.',
    handlingIdentityNy: 'Yachangu kwambiri pa phula, yosalala pamchenga.',
    targetHorizM: 4.82,
    defaultHex: 0x0f766e,
    topSpeedMult: 1.08,
    accelMult: 1.07,
    tarmacGripMult: 1.1,
    gravelGripMult: 0.91,
    steerMult: 1.05,
    brakeMult: 1.08,
    stealthStat: 4,
    unlockCostMk: 0,
    unlockLevel: 1,
    isLaunchRoster: true,
  },
  {
    id: 'car_hatchback',
    nameEn: 'Old Town Hot Hatch',
    nameNy: 'Hatchback Yachangu',
    classEn: 'Compact Alley Runner',
    classNy: 'Yaing’ono Yachangu',
    handlingIdentityEn: 'Tight turning circle for market alleys & fast braking.',
    handlingIdentityNy: 'Imapinda mosavuta m’njira zazing’ono za ku Msika.',
    targetHorizM: 4.28,
    defaultHex: 0xd97706,
    topSpeedMult: 0.99,
    accelMult: 1.09,
    tarmacGripMult: 1.09,
    gravelGripMult: 1.06,
    steerMult: 1.18,
    brakeMult: 1.14,
    stealthStat: 8,
    unlockCostMk: 0,
    unlockLevel: 1,
    isLaunchRoster: true,
  },
  {
    id: 'car_suv',
    nameEn: 'Capital Urban SUV',
    nameNy: 'SUV ya Capital',
    classEn: 'All-Road Courier 4×4',
    classNy: 'SUV ya Msewu Onse',
    handlingIdentityEn: 'Balanced ground clearance and low ANPR profile in traffic.',
    handlingIdentityNy: 'Yosasunthika pa mabowo ndipo imabisala bwino m’galimoto zina.',
    targetHorizM: 4.78,
    defaultHex: 0x1e3a8a,
    topSpeedMult: 0.97,
    accelMult: 1.0,
    tarmacGripMult: 1.01,
    gravelGripMult: 1.18,
    steerMult: 0.98,
    brakeMult: 1.04,
    stealthStat: 9,
    unlockCostMk: 0,
    unlockLevel: 1,
    isLaunchRoster: true,
  },
  {
    id: 'car_sedan',
    nameEn: 'Lilongwe Executive Sedan',
    nameNy: 'Sedan ya Mzinda',
    classEn: 'Sport Sedan',
    classNy: 'Sedan Yabwino',
    targetHorizM: 4.7,
    defaultHex: 0x334155,
    topSpeedMult: 1.02,
    accelMult: 1.01,
    tarmacGripMult: 1.05,
    gravelGripMult: 0.98,
    steerMult: 1.04,
    brakeMult: 1.04,
    unlockCostMk: 6500,
    unlockLevel: 1,
    isLaunchRoster: false,
  },
  {
    id: 'car_taxi',
    nameEn: 'Kamuzu City Taxi',
    nameNy: 'Tekisi ya Mzinda',
    classEn: 'City Street',
    classNy: 'Tekisi ya Mzinda',
    targetHorizM: 4.68,
    defaultHex: 0xeab308,
    topSpeedMult: 0.99,
    accelMult: 1.03,
    tarmacGripMult: 1.04,
    gravelGripMult: 1.01,
    steerMult: 1.08,
    brakeMult: 1.05,
    unlockCostMk: 5000,
    unlockLevel: 1,
    isLaunchRoster: false,
  },
  {
    id: 'car_muscle',
    nameEn: 'Blantyre V8 Muscle',
    nameNy: 'V8 Muscle',
    classEn: 'Heavy Torque Bruiser',
    classNy: 'V8 Yamphamvu',
    handlingIdentityEn: 'Brutal straight-line punch and wide rear-wheel drift.',
    handlingIdentityNy: 'Mphamvu yaikulu pamsewu wowongoka ndi kudrifta.',
    targetHorizM: 4.88,
    defaultHex: 0xb45309,
    topSpeedMult: 1.07,
    accelMult: 1.12,
    tarmacGripMult: 1.01,
    gravelGripMult: 0.95,
    steerMult: 1.01,
    brakeMult: 1.02,
    stealthStat: 3,
    unlockCostMk: 12000,
    unlockLevel: 2,
    isLaunchRoster: true,
  },
  {
    id: 'car_scout_4x4',
    nameEn: 'Scout 110 Defender 4×4',
    nameNy: 'Scout 4×4',
    classEn: 'Expedition 4×4',
    classNy: '4×4 ya Mapiri',
    targetHorizM: 4.68,
    defaultHex: 0x15803d,
    topSpeedMult: 0.97,
    accelMult: 1.03,
    tarmacGripMult: 0.99,
    gravelGripMult: 1.2,
    steerMult: 1.02,
    brakeMult: 1.04,
    unlockCostMk: 14000,
    unlockLevel: 2,
    isLaunchRoster: false,
  },
  {
    id: 'car_ranger_4x4',
    nameEn: 'Lakeshore Ranger 4×4',
    nameNy: 'Ranger 4×4',
    classEn: 'Highland & Sand Rally',
    classNy: 'Rally ya Mchenga',
    handlingIdentityEn: 'Unstoppable gravel & mist grip with strong off-road climbs.',
    handlingIdentityNy: 'Imakwera mapiri ndi kudutsa mchenga wa ku Nyanja mosavuta.',
    targetHorizM: 4.86,
    defaultHex: 0x0e7490,
    topSpeedMult: 1.02,
    accelMult: 1.04,
    tarmacGripMult: 1.01,
    gravelGripMult: 1.18,
    steerMult: 1.03,
    brakeMult: 1.05,
    stealthStat: 6,
    unlockCostMk: 18000,
    unlockLevel: 3,
    isLaunchRoster: true,
  },
  {
    id: 'car_pickup',
    nameEn: 'Highland Double-Cab Pickup',
    nameNy: 'Pickup ya Mapiri',
    classEn: 'Utility 4×4',
    classNy: 'Pickup Yamphamvu',
    targetHorizM: 5.15,
    defaultHex: 0x991b1b,
    topSpeedMult: 0.97,
    accelMult: 1.01,
    tarmacGripMult: 0.98,
    gravelGripMult: 1.16,
    steerMult: 0.98,
    brakeMult: 1.01,
    unlockCostMk: 15000,
    unlockLevel: 3,
    isLaunchRoster: false,
  },
  {
    id: 'car_truck',
    nameEn: 'M1 Cargo Rig Truck',
    nameNy: 'Galimoto ya Katundu',
    classEn: 'Heavy Cargo',
    classNy: 'Katundu Wolemera',
    targetHorizM: 6.4,
    defaultHex: 0x475569,
    topSpeedMult: 0.86,
    accelMult: 0.85,
    tarmacGripMult: 0.92,
    gravelGripMult: 1.06,
    steerMult: 0.86,
    brakeMult: 0.92,
    unlockCostMk: 22000,
    unlockLevel: 3,
    isHeavyTruck: true,
    isLaunchRoster: false,
  },
  {
    id: 'car_bus',
    nameEn: 'Malawi Express Coach',
    nameNy: 'Basi ya Express',
    classEn: 'Heavy Coach',
    classNy: 'Basi Yaikulu',
    targetHorizM: 8.2,
    defaultHex: 0x1d4ed8,
    topSpeedMult: 0.84,
    accelMult: 0.81,
    tarmacGripMult: 0.9,
    gravelGripMult: 0.96,
    steerMult: 0.82,
    brakeMult: 0.9,
    unlockCostMk: 24000,
    unlockLevel: 4,
    isHeavyTruck: true,
    isLaunchRoster: false,
  },
  {
    id: 'car_rally',
    nameEn: 'Mulanje Rally Coupe',
    nameNy: 'Rally ya Mulanje',
    classEn: 'AWD Gravel Special',
    classNy: 'Galimoto ya Mapiri',
    handlingIdentityEn: 'Glued on dirt passes and stadium plazas with punchy boost.',
    handlingIdentityNy: 'Yolimba pa dothi ndi mapiri.',
    targetHorizM: 4.55,
    defaultHex: 0xce1126,
    topSpeedMult: 1.09,
    accelMult: 1.11,
    tarmacGripMult: 1.08,
    gravelGripMult: 1.24,
    steerMult: 1.14,
    brakeMult: 1.12,
    stealthStat: 6,
    unlockCostMk: 14500,
    unlockLevel: 2,
    isLaunchRoster: false,
  },
  {
    id: 'car_supercar',
    nameEn: 'Nyasa Apex V10',
    nameNy: 'Nyasa Apex V10',
    classEn: 'Hyper GT · Scorchers Edition',
    classNy: 'Supercar ya Liwiro',
    handlingIdentityEn: 'Blistering highway top speed for outrunning Directorate interceptors.',
    handlingIdentityNy: 'Liwiro lalikulu kwambiri pa M1.',
    targetHorizM: 4.92,
    defaultHex: 0xf59e0b,
    topSpeedMult: 1.22,
    accelMult: 1.18,
    tarmacGripMult: 1.18,
    gravelGripMult: 0.88,
    steerMult: 1.12,
    brakeMult: 1.18,
    stealthStat: 2,
    unlockCostMk: 32000,
    unlockLevel: 3,
    isLaunchRoster: false,
  },
  {
    id: 'car_sprinter_van',
    nameEn: 'Capital Commuter Bus',
    nameNy: 'Basi ya Mzinda',
    classEn: 'City Shuttle Bus',
    classNy: 'Basi ya Anthu',
    handlingIdentityEn: 'Blends right into match-day bus traffic with a low ANPR signature.',
    handlingIdentityNy: 'Imabisala bwino pakati pa mabasi ena.',
    targetHorizM: 6.1,
    defaultHex: 0x0ea5e9,
    topSpeedMult: 0.9,
    accelMult: 0.88,
    tarmacGripMult: 0.95,
    gravelGripMult: 0.98,
    steerMult: 0.9,
    brakeMult: 0.94,
    stealthStat: 10,
    unlockCostMk: 9500,
    unlockLevel: 1,
    isHeavyTruck: true,
    isLaunchRoster: false,
  },
  {
    id: 'car_tanker',
    nameEn: 'M1 Heavy Tanker Rig',
    nameNy: 'Lole Yaikulu ya Mafuta',
    classEn: 'Heavy Freight Truck',
    classNy: 'Lole Yolemera',
    handlingIdentityEn: 'Unstoppable momentum that punches clean through roadblocks.',
    handlingIdentityNy: 'Mphamvu yaikulu yodutsa zotsekera.',
    targetHorizM: 7.4,
    defaultHex: 0x334155,
    topSpeedMult: 0.85,
    accelMult: 0.82,
    tarmacGripMult: 0.9,
    gravelGripMult: 1.05,
    steerMult: 0.8,
    brakeMult: 0.88,
    stealthStat: 4,
    unlockCostMk: 26000,
    unlockLevel: 3,
    isHeavyTruck: true,
    isLaunchRoster: false,
  },
];

export const LAUNCH_CARS: PlayerCarSpec[] = PLAYER_CARS.filter((c) => c.isLaunchRoster);

export function getPlayerCarSpec(id?: PlayerCarId | string): PlayerCarSpec {
  return PLAYER_CARS.find((c) => c.id === id) ?? PLAYER_CARS[0];
}

export const DEFAULT_COSMETICS: CosmeticLoadout = {
  livery: 'zero40_teal',
  plateStyle: 'standard_ll',
  outfit: 'courier_jacket',
  boostFx: 'amber_flame',
  carModel: 'car_gt3',
  lawVehicleChoice: 'car',
  unlockedLiveries: ['zero40_teal'],
  unlockedPlates: ['standard_ll'],
  unlockedOutfits: ['courier_jacket'],
  unlockedBoostFx: ['amber_flame'],
  unlockedCars: [...STARTER_UNLOCKED_CARS],
};

export function computeMedalForRun(opts: {
  timeSec: number;
  parTimeSec: number;
  goldTimeSec: number;
  offencesCount: number;
  damageTaken: number;
  miniObjectiveDone: boolean;
}): MedalTier {
  if (
    opts.timeSec <= opts.goldTimeSec &&
    opts.offencesCount === 0 &&
    opts.damageTaken <= 20 &&
    opts.miniObjectiveDone
  ) {
    return 'gold';
  }
  if (opts.timeSec <= opts.parTimeSec && opts.offencesCount <= 2 && opts.damageTaken <= 45) {
    return 'silver';
  }
  return 'bronze';
}

export function getEffectiveUpgradeMultipliers(
  upgrades: GarageUpgradesState,
  normalizeForPvp: boolean,
): {
  topSpeedMult: number;
  accelMult: number;
  tarmacGripMult: number;
  gravelGripMult: number;
  brakeMult: number;
  wobbleDampen: number;
  boostChargeMult: number;
  airArmorMult: number;
  samMarginBonusSec: number;
  stealthDetectMult: number;
  stealthCooldownMult: number;
} {
  if (normalizeForPvp) {
    return {
      topSpeedMult: 1,
      accelMult: 1,
      tarmacGripMult: 1,
      gravelGripMult: 1,
      brakeMult: 1,
      wobbleDampen: 1,
      boostChargeMult: 1,
      airArmorMult: 1,
      samMarginBonusSec: 0,
      stealthDetectMult: 1,
      stealthCooldownMult: 1,
    };
  }
  const speedTier = Math.max(
    0,
    Math.min(
      5,
      typeof upgrades.speed === 'number'
        ? upgrades.speed
        : Math.round(((upgrades.engine ?? 0) + (upgrades.boost ?? 0)) * 0.85),
    ),
  );
  const gripTier = Math.max(
    0,
    Math.min(
      5,
      typeof upgrades.grip === 'number'
        ? upgrades.grip
        : Math.round(((upgrades.tyres ?? 0) + (upgrades.brakes ?? 0) + (upgrades.suspension ?? 0)) * 0.6),
    ),
  );
  const stealthTier = Math.max(
    0,
    Math.min(
      5,
      typeof upgrades.stealth === 'number' ? upgrades.stealth : Math.round((upgrades.aircraftAssist ?? 0) * 1.5),
    ),
  );

  const tarmacCompoundBonus =
    upgrades.tyreCompound === 'tarmac' ? 0.12 : upgrades.tyreCompound === 'gravel' ? -0.05 : 0;
  const gravelCompoundBonus =
    upgrades.tyreCompound === 'gravel' ? 0.22 : upgrades.tyreCompound === 'tarmac' ? -0.08 : 0;
  return {
    topSpeedMult: 1 + speedTier * 0.05,
    accelMult: 1 + speedTier * 0.055,
    tarmacGripMult: 1 + gripTier * 0.05 + tarmacCompoundBonus,
    gravelGripMult: 1 + gripTier * 0.06 + gravelCompoundBonus,
    brakeMult: 1 + gripTier * 0.09 + (upgrades.tyreCompound === 'tarmac' ? 0.06 : 0),
    wobbleDampen: Math.max(0.25, 1 - gripTier * 0.14),
    boostChargeMult: 1 + speedTier * 0.1,
    airArmorMult: 1 + (stealthTier >= 2 ? 0.15 : stealthTier >= 1 ? 0.07 : 0),
    samMarginBonusSec: stealthTier >= 4 ? 0.85 : stealthTier >= 2 ? 0.35 : 0,
    stealthDetectMult: Math.max(0.62, 1 - stealthTier * 0.07),
    stealthCooldownMult: 1 + stealthTier * 0.07,
  };
}
