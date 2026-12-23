/**
 * VehicleDamageModel inspection & workshop repair summary panel for ZERO40 Garage.
 */

import { Button, IconCheckCircle, IconWarning, IconWrench } from '../design';
import type { Language } from '../../types/game';

interface GarageRepairPanelProps {
  healthPct?: number;
  blownWheelCount?: number;
  cash: number;
  language: Language;
  onRepairVehicle?: () => void;
}

export function GarageRepairPanel({
  healthPct = 100,
  blownWheelCount = 0,
  cash,
  language,
  onRepairVehicle,
}: GarageRepairPanelProps) {
  const safeHealth = Math.max(0, Math.min(100, Math.round(healthPct)));
  const needsRepair = safeHealth < 98 || blownWheelCount > 0;
  const repairCostMk = needsRepair ? Math.round((100 - safeHealth) * 25 + blownWheelCount * 600) : 0;
  const canAfford = cash >= repairCostMk;

  return (
    <div
      data-testid="garage-repair-panel"
      className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#070e14] p-3 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {needsRepair ? (
          <IconWarning size={18} className="text-[var(--ds-warning-text)] shrink-0" />
        ) : (
          <IconCheckCircle size={18} className="text-[var(--ds-success-text)] shrink-0" />
        )}
        <div className="min-w-0">
          <div className="font-display text-xs font-bold uppercase tracking-wider text-[var(--ds-text-primary)]">
            {language === 'en' ? 'Hull & Tyre Inspection' : 'Kuyendera Galimoto & Matayala'}
          </div>
          <div className="font-mono-tabular text-[11px] text-[var(--ds-text-secondary)]">
            {needsRepair
              ? `Hull ${safeHealth}% · ${blownWheelCount > 0 ? `${blownWheelCount} blown tyre${blownWheelCount > 1 ? 's' : ''}` : 'Tyres intact'}`
              : language === 'en'
                ? '100% showroom condition · All 4 tyres sealed'
                : '100% yabwino · Matayala onse ali bwino'}
          </div>
        </div>
      </div>

      {needsRepair && onRepairVehicle ? (
        <Button
          variant="primary"
          size="sm"
          icon={<IconWrench size={14} />}
          disabled={!canAfford}
          onClick={onRepairVehicle}
        >
          {language === 'en' ? `Repair · MK ${repairCostMk.toLocaleString()}` : `Konzani · MK ${repairCostMk.toLocaleString()}`}
        </Button>
      ) : (
        <span className="font-mono-tabular text-[11px] font-bold uppercase text-[var(--ds-success-text)]">
          {language === 'en' ? 'Road Ready' : 'Yokonzeka'}
        </span>
      )}
    </div>
  );
}
