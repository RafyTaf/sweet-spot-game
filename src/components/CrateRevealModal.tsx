import { useEffect, useState } from 'react';
import {
  RARITY_META,
  type CosmeticItem,
  type Rarity,
} from '../engine/cosmetics';
import { getCrateOdds, type CrateRollResult, type OwnedCrate } from '../engine/economy';
import { sound } from '../engine/sound';
import { CosmeticItemPreview, CrateSprite, RarityDot } from './CosmeticBadge';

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
  const [showOdds, setShowOdds] = useState(false);

  const crateMeta = RARITY_META[crate.rarity];
  const odds = getCrateOdds(crate.rarity);

  useEffect(() => {
    if (stage !== 'opening') return;
    sound.playCratePulse(0);
    const t1 = window.setTimeout(() => sound.playCratePulse(1), 520);
    const t2 = window.setTimeout(() => sound.playCratePulse(2), 1060);
    const t3 = window.setTimeout(() => {
      const rolled = onRoll(crate.id);
      if (rolled) {
        setResult(rolled);
        setStage('revealed');
        sound.playCrateReveal(rolled.item.rarity);
      } else {
        onClose();
      }
    }, 1720);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [stage, crate.id, onRoll, onClose]);

  const itemMeta = result ? RARITY_META[result.item.rarity] : crateMeta;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Supply Drop">
      <div
        className={`crate-modal stage-${stage}`}
        style={{
          borderColor: itemMeta.border,
          boxShadow: `0 28px 80px rgba(0,0,0,0.78), 0 0 48px ${itemMeta.glow}`,
        }}
      >
        {stage !== 'revealed' && (
          <>
            <div className="crate-modal-eyebrow">
              <RarityDot rarity={crate.rarity} size={9} />
              <span>{crateMeta.crateName}</span>
            </div>

            <div className={`crate-visual-box ${stage === 'opening' ? 'shaking' : 'floating'}`}>
              <div
                className="crate-aura-ring"
                style={{ background: `radial-gradient(circle, ${crateMeta.glow}, transparent 68%)` }}
              />
              <CrateSprite rarity={crate.rarity} size={138} />
            </div>

            {stage === 'ready' && (
              <>
                <button
                  type="button"
                  className="primary-btn"
                  style={{
                    background: crateMeta.color,
                    color: '#070b14',
                  }}
                  onClick={() => setStage('opening')}
                >
                  Open Drop
                </button>
                <div className="crate-footer-links">
                  <button type="button" className="ghost-btn" onClick={() => setShowOdds((v) => !v)}>
                    {showOdds ? 'Hide odds' : 'Drop odds'}
                  </button>
                  <button type="button" className="ghost-btn" onClick={onClose}>
                    Save for later
                  </button>
                </div>
                {showOdds && (
                  <div className="crate-odds-row">
                    {(['common', 'uncommon', 'rare', 'epic', 'legendary'] as Rarity[])
                      .filter((r) => odds[r] > 0)
                      .map((r) => (
                        <span key={r} className="crate-odd-chip" style={{ color: RARITY_META[r].color }}>
                          {RARITY_META[r].label} {Math.round(odds[r] * 100)}%
                        </span>
                      ))}
                  </div>
                )}
              </>
            )}

            {stage === 'opening' && (
              <div className="crate-opening-label" style={{ color: crateMeta.color }}>
                Opening…
              </div>
            )}
          </>
        )}

        {stage === 'revealed' && result && (
          <>
            <div className="crate-modal-eyebrow">
              <RarityDot rarity={result.item.rarity} size={9} />
              <span style={{ color: itemMeta.color }}>{result.isNew ? 'New Unlock' : `Copy ×${result.newCount}`}</span>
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

            {!result.isNew && result.bonusCredits > 0 && (
              <div className="dupe-note">+{result.bonusCredits} ✦ · Duplicate ready to sell</div>
            )}

            <div className="crate-reveal-actions">
              <button
                type="button"
                className="primary-btn"
                disabled={equipped}
                onClick={() => {
                  sound.playEquip();
                  onEquip(result.item);
                  setEquipped(true);
                }}
              >
                {equipped ? 'Equipped' : 'Equip Now'}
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
