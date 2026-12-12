export type DispatchPriority='routine'|'urgent'|'critical';
export type DispatchEvent='plate-match'|'visual-lost'|'last-known'|'roadblock'|'air-unit'|'civilian-hazard'|'suspect-contained';
export interface DispatchMessage { id:string; priority:DispatchPriority; en:string; ny:string; channel:'police'|'directorate'|'civilian'|'aviation'; }
const MESSAGES:Record<DispatchEvent,DispatchMessage>={
 'plate-match':{id:'plate-match',priority:'urgent',en:'Dispatch: Plate match confirmed. Units verify vehicle and occupants before intervention.',ny:'Dispatch: Nambala yatsimikizidwa. Onani galimoto ndi anthu musanachitepo kanthu.',channel:'police'},
 'visual-lost':{id:'visual-lost',priority:'urgent',en:'Dispatch: Visual contact lost. Hold last-known position and begin a coordinated sector search.',ny:'Dispatch: Galimoto yasowa pamaso. Yambani kusaka m’dera limene inaoneka komaliza.',channel:'police'},
 'last-known':{id:'last-known',priority:'routine',en:'Dispatch: Last-known position transmitted to available units.',ny:'Dispatch: Malo amene inaoneka komaliza atumizidwa kwa apolisi.',channel:'police'},
 'roadblock':{id:'roadblock',priority:'urgent',en:'Directorate: Roadblock authorised. Keep an emergency corridor clear.',ny:'Directorate: Chotsekera chavomerezedwa. Siyani njira ya ngozi yotseguka.',channel:'directorate'},
 'air-unit':{id:'air-unit',priority:'urgent',en:'Air unit: Search pattern active. Report confirmed sightings only.',ny:'Ndege: Kusaka kwayamba. Nenani zimene mwaona motsimikiza.',channel:'aviation'},
 'civilian-hazard':{id:'civilian-hazard',priority:'critical',en:'Dispatch: Civilian hazard reported. Reduce speed and protect pedestrians.',ny:'Dispatch: Pali ngozi kwa anthu. Chepetsani liwiro ndi kuteteza oyenda pansi.',channel:'civilian'},
 'suspect-contained':{id:'suspect-contained',priority:'routine',en:'Dispatch: Suspect contained. Secure the scene and request medical assistance if needed.',ny:'Dispatch: Wokayikirayo wayimitsidwa. Tetezani malo ndipo pemphani thandizo lachipatala ngati pakufunika.',channel:'police'},
};
export function getDispatchMessage(event:DispatchEvent):DispatchMessage{return {...MESSAGES[event]};}
export function getEnvironmentalCue(params:{weather:'clear'|'rain'|'storm'|'fog';district:'market'|'highway'|'lakeshore'|'residential';night:boolean}):string[]{
 const cues:string[]=[];
 if(params.weather==='rain'||params.weather==='storm')cues.push('Wet-road tyre spray and reduced braking visibility');
 if(params.weather==='fog')cues.push('Low-visibility wind ambience');
 if(params.district==='market')cues.push('Market crowd and minibus ambience');
 if(params.district==='highway')cues.push('Open-road wind and heavy-vehicle ambience');
 if(params.district==='lakeshore')cues.push('Lakeside wind and water ambience');
 if(params.district==='residential')cues.push('Residential dogs and distant neighbourhood activity');
 if(params.night)cues.push('Night insects and reduced traffic ambience');
 return cues;
}
