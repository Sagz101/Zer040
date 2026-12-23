/**
 * Confirm-only purchase dialog for ZERO40 Garage.
 * Prevents accidental MK spending by showing cost, current cash, and post-purchase balance.
 */

import { Button, Modal } from '../design';
import type { Language } from '../../types/game';

export interface PendingPurchase {
  title: string;
  categoryLabel: string;
  costMk: number;
  effectNote?: string;
  onConfirm: () => void;
}

interface GarageConfirmModalProps {
  purchase: PendingPurchase;
  cash: number;
  language: Language;
  onCancel: () => void;
}

export function GarageConfirmModal({ purchase, cash, language, onCancel }: GarageConfirmModalProps) {
  const remaining = cash - purchase.costMk;
  const affordable = remaining >= 0;

  return (
    <Modal
      testId="garage-confirm-modal"
      title={language === 'en' ? 'Confirm Purchase' : 'Tsimikizirani Kugula'}
      subtitle={purchase.categoryLabel}
      maxWidthClass="max-w-md"
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {language === 'en' ? 'Cancel' : 'Letsani'}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!affordable}
            onClick={() => {
              purchase.onConfirm();
              onCancel();
            }}
          >
            {language === 'en' ? `Buy · MK ${purchase.costMk.toLocaleString()}` : `Gulani · MK ${purchase.costMk.toLocaleString()}`}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="font-display text-base font-bold text-[var(--ds-text-primary)]">{purchase.title}</div>
        {purchase.effectNote ? (
          <p className="text-xs text-[var(--ds-success-text)] leading-relaxed">{purchase.effectNote}</p>
        ) : null}
        <div className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-[#060c11] p-3 space-y-1.5 font-mono-tabular text-xs">
          <div className="flex justify-between">
            <span className="text-[var(--ds-text-muted)]">{language === 'en' ? 'Current Balance' : 'Ndalama Zanu'}</span>
            <span className="text-[var(--ds-text-primary)]">MK {cash.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--ds-text-muted)]">{language === 'en' ? 'Purchase Cost' : 'Mtengo'}</span>
            <span className="text-[var(--ds-warning-text)]">- MK {purchase.costMk.toLocaleString()}</span>
          </div>
          <div className="flex justify-between border-t border-white/10 pt-1.5 font-bold">
            <span className="text-[var(--ds-text-secondary)]">{language === 'en' ? 'After Purchase' : 'Zotsala'}</span>
            <span className={affordable ? 'text-[var(--ds-accent-text)]' : 'text-[var(--ds-danger-text)]'}>
              MK {remaining.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
