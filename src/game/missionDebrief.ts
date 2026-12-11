import type { PlayerRole, RunResultDetails } from '../types/game';

export interface MissionDebriefCategory {
  id: 'outcome' | 'vehicle' | 'compliance' | 'tactics';
  labelEn: string;
  labelNy: string;
  score: number;
  maxScore: number;
}

export interface MissionDebrief {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  categories: MissionDebriefCategory[];
  summaryEn: string;
  summaryNy: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function isLawRole(role?: PlayerRole): boolean {
  return role === 'police' || role === 'directorate';
}

/**
 * Deterministic post-run assessment using metrics recorded by the simulation.
 * Missing optional metrics receive neutral defaults; unsafe style points do not
 * offset poor mission conduct.
 */
export function evaluateMissionDebrief(details: RunResultDetails): MissionDebrief {
  const role = details.playerRole ?? 'driver';
  const expectedWinner = isLawRole(role) ? 'law' : 'driver';
  const outcomeScore = details.winnerFaction
    ? details.winnerFaction === expectedWinner ? 40 : 0
    : details.reason === 'stoppedClean' || details.reason === 'captured' ? (isLawRole(role) ? 40 : 0) : 0;

  const conditionPct = clamp(details.vehicleConditionPct ?? 100, 0, 100);
  const vehicleScore = Math.round(conditionPct * 0.25);
  const offenceCount = Math.floor(clamp(details.offenceCount ?? 0, 0, 100));
  const complianceScore = Math.max(0, 20 - offenceCount * 4);
  const enemyHits = Math.floor(clamp(details.enemyHits ?? 0, 0, 100));
  const tacticsScore = Math.max(0, 15 - enemyHits * 3);
  const categories: MissionDebriefCategory[] = [
    { id: 'outcome', labelEn: 'Mission objective', labelNy: 'Cholinga cha ntchito', score: outcomeScore, maxScore: 40 },
    { id: 'vehicle', labelEn: 'Vehicle condition', labelNy: 'Mmene galimoto ilili', score: vehicleScore, maxScore: 25 },
    { id: 'compliance', labelEn: 'Rules and procedure', labelNy: 'Kutsatira malamulo', score: complianceScore, maxScore: 20 },
    { id: 'tactics', labelEn: 'Tactical discipline', labelNy: 'Luso la kayendetsedwe', score: tacticsScore, maxScore: 15 },
  ];
  const score = categories.reduce((sum, item) => sum + item.score, 0);
  const grade: MissionDebrief['grade'] = score >= 95 ? 'A+' : score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
  const summaryEn = score >= 90
    ? 'Excellent operational performance. Maintain the same standard.'
    : score >= 75
      ? 'Good effort. Review the deductions and improve the next deployment.'
      : score >= 60
        ? 'Satisfactory completion, but operational weaknesses need attention.'
        : 'Performance below standard. Review mission execution before redeployment.';
  const summaryNy = score >= 90
    ? 'Ntchito yayenda bwino kwambiri. Pitirizani motere.'
    : score >= 75
      ? 'Mwayesetsa bwino. Unikani zolakwika kuti mudzachite bwino nthawi ina.'
      : score >= 60
        ? 'Ntchito yatha, koma pali zofooka zomwe ziyenera kukonzedwa.'
        : 'Zotsatira sizikukwanira. Unikani mmene ntchito yayendetsedwera musanayambenso.';
  return { score, grade, categories, summaryEn, summaryNy };
}
