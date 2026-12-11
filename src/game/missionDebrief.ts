import type { PlayerRole, RunResultDetails } from '../types/game';

export interface MissionDebriefCategory {
  id: 'outcome' | 'vehicle' | 'compliance' | 'tactics';
  label: string;
  score: number;
  maxScore: number;
}

export interface MissionDebrief {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  categories: MissionDebriefCategory[];
  summary: string;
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
  const offenceCount = Math.max(0, Math.floor(details.offenceCount ?? 0));
  const complianceScore = Math.max(0, 20 - offenceCount * 4);
  const enemyHits = Math.max(0, Math.floor(details.enemyHits ?? 0));
  const tacticsScore = Math.max(0, 15 - enemyHits * 3);
  const categories: MissionDebriefCategory[] = [
    { id: 'outcome', label: 'Mission objective', score: outcomeScore, maxScore: 40 },
    { id: 'vehicle', label: 'Vehicle condition', score: vehicleScore, maxScore: 25 },
    { id: 'compliance', label: 'Rules and procedure', score: complianceScore, maxScore: 20 },
    { id: 'tactics', label: 'Tactical discipline', score: tacticsScore, maxScore: 15 },
  ];
  const score = categories.reduce((sum, item) => sum + item.score, 0);
  const grade: MissionDebrief['grade'] = score >= 95 ? 'A+' : score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
  const summary = score >= 90
    ? 'Excellent operational performance. Maintain the same standard.'
    : score >= 75
      ? 'Good effort. Review the deductions and improve the next deployment.'
      : score >= 60
        ? 'Satisfactory completion, but operational weaknesses need attention.'
        : 'Performance below standard. Review mission execution before redeployment.';
  return { score, grade, categories, summary };
}
