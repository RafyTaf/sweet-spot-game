import { useEffect, useState } from 'react';
import {
  RARITY_META,
  SLOT_LABELS,
  type CosmeticItem,
  type Rarity,
} from '../engine/cosmetics';
import { getCrateOdds, type CrateRollResult, type OwnedCrate } from '../engine/economy';
import { sound } from '../engine/sound';
import { CosmeticItemPreview, RarityPill } from './CosmeticBadge';

interface CrateRevealModalProps {
  crate: OwnedCrate;
  onRoll: (crateId: string) => CrateRollResult | null;
  onEquip: (item: CosmeticItem) => void;
  onClose: () => void;
}

export function CrateRevealModal({
  crate,
  onRoll,
  onEquip,
  onClose,
}: CrateRevealModalProps) {
  const [stage, setStage] = useState<'ready' | 'opening' | 'revealed'>('ready');
  const [result, setResult] = useState<CrateRollResult | null>(null);
  const [equipped, setEquipped] = useState(false);

  const crateMeta = RARITY_META[crate.rarity];
  const odds = getCrateOdds(crate.rarity);

  useEffect(() => {
    if (stage !== 'opening') return;
    sound.playCratePulse(0);
    const t1 = window.setTimeout(() => sound.playCratePulse(1), 320);
    const t2 = window.setTimeout(() => sound.playCratePulse(2), 640);
    const t3 = window.setTimeout(() => {
      const rolled = onRoll(crate.id);
      if (rolled) {
        setResult(rolled);
        setStage('revealed');
        sound.playCrateReveal(rolled.item.rarity);
      } else {
        onClose();
      }
    }, 1050);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [stage, crate.id, onRoll, onClose]);

  const itemMeta = result ? RARITY_META[result.item.rarity] : crateMeta;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Supply Drop Reveal">
      <div
        className={`crate-modal stage-${stage}`}
        style={{
          borderColor: itemMeta.border,
          boxShadow: `0 24px 70px rgba(0,0,0,0.7), 0 0 42px ${itemMeta.glow}`,
        }}
      >
        {stage !== 'revealed' && (
          <>
            <div className="crate-modal-eyebrow">
              <RarityPill rarity={crate.rarity} />
              <span>SUPPLY DROP</span>
            </div>
            <h2 className="crate-modal-title" style={{ color: crateMeta.color }}>
              {crateMeta.crateName}
            </h2>

            <div className={`crate-visual-box ${stage === 'opening' ? 'shaking' : 'floating'}`}>
              <div
                className="crate-aura-ring"
                style={{ background: `radial-gradient(circle, ${crateMeta.glow}, transparent 68%)` }}
              />
              <svg viewBox="0 0 120 120" width="118" height="118" aria-hidden="true">
                {/* Parachute straps */}
                <line x1="36" y1="16" x2="44" y2="36" stroke="rgba(226,232,240,0.5)" strokeWidth="2" />
                <line x1="84" y1="16" x2="76" y2="36" stroke="rgba(226,232,240,0.5)" strokeWidth="2" />
                {/* Crate body */}
                <rect
                  x="24"
                  y="34"
                  width="72"
                  height="64"
                  rx="10"
                  fill="#151f33"
                  stroke={crateMeta.color}
                  strokeWidth="3.5"
                />
                {/* Crate straps */}
                <line x1="24" y1="66" x2="96" y2="66" stroke={crateMeta.color} strokeWidth="3" />
                <line x1="60" y1="34" x2="60" y2="98" stroke={crateMeta.color} strokeWidth="3" />
                {/* Center lock */}
                <circle cx="60" cy="66" r="11" fill="#0b0f17" stroke={crateMeta.color} strokeWidth="3" />
                <circle cx="60" cy="66" r="4.5" fill={crateMeta.color} />
              </svg>
            </div>

            {stage === 'ready' && (
              <>
                <div className="crate-odds-row">
                  {(['common', 'uncommon', 'rare', 'epic', 'legendary'] as Rarity[])
                    .filter((r) => odds[r] > 0)
                    .map((r) => (
                      <span key={r} className="crate-odd-chip" style={{ color: RARITY_META[r].color }}>
                        {RARITY_META[r].label} {Math.round(odds[r] * 100)}%
                      </span>
                    ))}
                </div>
                <button
                  type="button"
                  className="primary-btn"
                  style={{
                    background: `linear-gradient(135deg, ${crateMeta.color}, #f8fafc)`,
                    color: '#061018',
                  }}
                  onClick={() => setStage('opening')}
                >
                  🎁 Open {crateMeta.crateName}
                </button>
                <button type="button" className="ghost-btn" onClick={onClose}>
                  Save for Later
                </button>
              </>
            )}

            {stage === 'opening' && (
              <div className="crate-opening-label" style={{ color: crateMeta.color }}>
                Unlocking supply drop…
              </div>
            )}
          </>
        )}

        {stage === 'revealed' && result && (
          <>
            <div className="crate-modal-eyebrow">
              <RarityPill rarity={result.item.rarity} />
              <span>
                {SLOT_LABELS[result.item.slot].icon} {SLOT_LABELS[result.item.slot].label}
              </span>
              {result.isNew ? (
                <span className="new-pill">NEW!</span>
              ) : (
                <span className="dupe-pill">×{result.newCount} COPY</span>
              )}
            </div>

            <div className="crate-reveal-stage" style={{ borderColor: itemMeta.border }}>
              <div
                className="crate-aura-ring"
                style={{ background: `radial-gradient(circle, ${itemMeta.glow}, transparent 68%)` }}
              />
              <CosmeticItemPreview item={result.item} />
            </div>

            <h2 className="crate-modal-title" style={{ color: itemMeta.color }}>
              {result.item.name}
            </h2>
            <p className="crate-item-desc">{result.item.description}</p>

            {!result.isNew && (
              <div className="dupe-note">
                Extra copy added to your Hangar (sell it on the Auction House!)
                {result.bonusCredits > 0 ? ` + ${result.bonusCredits} ✦ bonus` : ''}
              </div>
            )}

            <div className="crate-reveal-actions">
              <button
                type="button"
                className="primary-btn"
                disabled={equipped}
                onClick={() => {
                  onEquip(result.item);
                  setEquipped(true);
                }}
              >
                {equipped ? '✓ Equipped!' : 'Equip Now'}
              </button>
              <button type="button" className="secondary-btn" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
