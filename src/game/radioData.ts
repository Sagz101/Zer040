import { RadioTrackId } from '../types/game';
import type { CityDistrictId } from './cityNetwork';

export type MalawiRadioZoneId = 'capital' | 'hills' | 'lakeshore' | 'highlands' | 'highway';

export interface RadioTrackMeta {
  id: RadioTrackId;
  titleEn: string;
  titleNy: string;
  genreEn: string;
  genreNy: string;
  regionEn: string;
  regionNy: string;
  freqLabel: string;
  bpm: number;
  leadWave?: OscillatorType;
  bassWave?: OscillatorType;
  zoneIds?: MalawiRadioZoneId[];
  requiresCollectibleId?: string;
  scaleHz: number[];
  bassHz: number[];
  pattern: number[];
}

export const RADIO_TRACKS: RadioTrackMeta[] = [
  {
    id: 'marimba_market',
    titleEn: 'Market Marimba Groove',
    titleNy: 'Marimba ya ku Msika',
    genreEn: 'Afro-Marimba',
    genreNy: 'Afro-Marimba',
    regionEn: 'Lilongwe Capital & Old Town',
    regionNy: 'Likulu & Old Town',
    freqLabel: '89.4 FM',
    bpm: 112,
    leadWave: 'sine',
    bassWave: 'triangle',
    zoneIds: ['capital'],
    scaleHz: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    bassHz: [130.81, 130.81, 164.81, 146.83],
    pattern: [0, 2, 4, 2, 3, 5, 4, 1],
  },
  {
    id: 'lakeshore_guitar',
    titleEn: 'Lake Malawi Acoustic',
    titleNy: 'Gitala ya ku Nyanja',
    genreEn: 'Lakeshore Acoustic',
    genreNy: 'Gitala ya ku Nyanja',
    regionEn: 'Eastbank & Lake Malawi Shore',
    regionNy: 'Eastbank & Mphepete mwa Nyanja',
    freqLabel: '93.2 FM',
    bpm: 98,
    leadWave: 'triangle',
    bassWave: 'sine',
    zoneIds: ['lakeshore'],
    scaleHz: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33],
    bassHz: [146.83, 110.0, 123.47, 146.83],
    pattern: [0, 3, 2, 4, 5, 3, 1, 2],
  },
  {
    id: 'highland_synth',
    titleEn: 'Blantyre Ridge Night',
    titleNy: 'Usiku wa Mapiri',
    genreEn: 'Highland Synthwave',
    genreNy: 'Synthwave ya Mapiri',
    regionEn: 'Blantyre Ridge & West Rail',
    regionNy: 'Mapiri a Blantyre & Kumadzulo',
    freqLabel: '97.8 FM',
    bpm: 124,
    leadWave: 'triangle',
    bassWave: 'sawtooth',
    zoneIds: ['hills'],
    scaleHz: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
    bassHz: [110.0, 110.0, 98.0, 130.81],
    pattern: [0, 1, 3, 4, 3, 2, 5, 3],
  },
  {
    id: 'highway_funk',
    titleEn: 'M1 Highway Afro-Funk',
    titleNy: 'Afro-Funk ya pa M1',
    genreEn: 'M1 Afro-Funk',
    genreNy: 'Afro-Funk ya M1',
    regionEn: 'M1 Northern Motorway',
    regionNy: 'Msewu Waukulu wa M1',
    freqLabel: '101.5 FM',
    bpm: 116,
    leadWave: 'square',
    bassWave: 'triangle',
    zoneIds: ['highway'],
    scaleHz: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88],
    bassHz: [123.47, 123.47, 146.83, 164.81],
    pattern: [0, 2, 4, 3, 5, 4, 2, 1],
  },
  {
    id: 'chisamba_groove',
    titleEn: 'Chisamba Runway Hop',
    titleNy: 'Nyimbo za ku Chisamba',
    genreEn: 'Runway Electro-Hop',
    genreNy: 'Electro-Hop ya Ndege',
    regionEn: 'Chisamba Airstrip & Highlands',
    regionNy: 'Bwalo la Ndege la Chisamba',
    freqLabel: '104.0 FM',
    bpm: 118,
    leadWave: 'sine',
    bassWave: 'triangle',
    zoneIds: ['highlands'],
    scaleHz: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
    bassHz: [164.81, 146.83, 196.0, 164.81],
    pattern: [0, 2, 3, 5, 4, 2, 1, 3],
  },
  {
    id: 'off',
    titleEn: 'Radio Off (Engine & World Only)',
    titleNy: 'Wailesi Yazimitsidwa',
    genreEn: 'Off',
    genreNy: 'Yazimitsidwa',
    regionEn: 'All Regions',
    regionNy: 'Madera Onse',
    freqLabel: 'MUTE',
    bpm: 0,
    scaleHz: [],
    bassHz: [],
    pattern: [],
  },
];

export function getRadioTrackMeta(trackId: RadioTrackId): RadioTrackMeta {
  return RADIO_TRACKS.find((t) => t.id === trackId) ?? RADIO_TRACKS[0];
}

export function resolveDynamicRadioTrack(
  zoneId: MalawiRadioZoneId,
  districtId?: CityDistrictId,
): RadioTrackId {
  if (districtId === 'chisamba' || zoneId === 'highlands') return 'chisamba_groove';
  if (districtId === 'eastbank' || zoneId === 'lakeshore') return 'lakeshore_guitar';
  if (districtId === 'westRail' || zoneId === 'hills') return 'highland_synth';
  if (districtId === 'northernGateway' || zoneId === 'highway') return 'highway_funk';
  return 'marimba_market';
}

export interface ReactiveRadioNews {
  id: string;
  channel: string;
  textEn: string;
  textNy: string;
  tone: 'info' | 'warning' | 'alert';
}

export const REACTIVE_NEWS_POOL: ReactiveRadioNews[] = [
  {
    id: 'news_weather_rain',
    channel: 'Radio Malawi 1',
    textEn: 'Heavy rain near Lake Malawi shore road—watch standing water and gravel shoulders.',
    textNy: 'Mvula ikugwa m’mphepete mwa Nyanja—samalani ndi madzi pamsewu.',
    tone: 'warning',
  },
  {
    id: 'news_mercy_tip',
    channel: 'Mercy · Zero40',
    textEn: 'Auntie Mercy: "Brake gently before red lights, niece. My workshop closes at dark!"',
    textNy: 'Auntie Mercy: "Limbitsani mabuleki pang’ono musanafike pa nyali yofiira!"',
    tone: 'info',
  },
  {
    id: 'news_kachingwe_watch',
    channel: '040 MG Dispatch',
    textEn: 'Insp. Kachingwe: "All 040 units—verify plate matches twice before escalating."',
    textNy: 'Insp. Kachingwe: "Onani nambala kawiri musanathamangitse."',
    tone: 'info',
  },
  {
    id: 'news_joe_traffic',
    channel: 'M1 Minibus Band',
    textEn: 'Bambo Joe: "Livestock near the south bridge and slow tobacco lorries climbing Blantyre!"',
    textNy: 'Bambo Joe: "Ziweto zili pafupi ndi mlatho ndipo malole a fodya akukwera mapiri!"',
    tone: 'warning',
  },
  {
    id: 'news_yami_wind',
    channel: 'Chisamba Tower',
    textEn: 'Capt. Yami: "Crosswind 4 knots off Lake Malawi. Runway 18 is swept and clear."',
    textNy: 'Capt. Yami: "Mphepo ndi yabwino. Bwalo la ndege la Chisamba ndi loyera."',
    tone: 'info',
  },
  {
    id: 'news_nkhoma_leak',
    channel: 'Radio Zero40 Underground',
    textEn: 'Anonymous clerk: "Clinic diesel shipments vanished off the North Manifest last Tuesday—same hour a silver sedan crossed Area 3."',
    textNy: 'Mtumiki: "Mafuta a zipatala anasowa pa M1 Lachiwiri—galimoto yotuwa inadutsa nthawi yomweyo."',
    tone: 'alert',
  },
  {
    id: 'news_arcade_flow',
    channel: 'Auntie Mercy · Zero40',
    textEn: 'Auntie Mercy: "Clean passes and tight lines keep the boost rail humming—just don’t kiss a lorry bumper or you lose the streak!"',
    textNy: 'Auntie Mercy: "Kudutsa mwaubwino kumakulitsa mphamvu—koma musagunde lole kapena mfundo zitha!"',
    tone: 'info',
  },
  {
    id: 'news_chisamba_notam',
    channel: 'Chisamba Airfield Night Desk',
    textEn: 'Capt. Yami: "Somebody filed a fake runway closure NOTAM at midnight. Good thing I threw the manual floodlights anyway."',
    textNy: 'Capt. Yami: "Wina analemba lamulo lobisa kutseka bwalo la ndege usiku—ndayatsabe nyali!"',
    tone: 'warning',
  },
  {
    id: 'news_banda_market_order',
    channel: 'Police 990 · Band',
    textEn: 'Sgt. Banda (990-01): "Slow past Old Town crossings, units. We protect Lilongwe commuters—we do not chase paperwork through a market."',
    textNy: 'Sgt. Banda (990-01): "Chepetsani liwiro pa Old Town. Timateteza anthu—osati kutsata mapepala m’msika!"',
    tone: 'info',
  },
  {
    id: 'news_banda_vs_040',
    channel: 'Police 990 · Band',
    textEn: 'Sgt. Banda (990-01): "Tell 040 MG to verify the chassis before paging my pickups. Two LL 402 MW sightings means a desk problem."',
    textNy: 'Sgt. Banda (990-01): "Auze 040 MG atsimikizire galimoto kaye. Manambala awiri a LL 402 MW ndi vuto la mu ofesi."',
    tone: 'alert',
  },
];
