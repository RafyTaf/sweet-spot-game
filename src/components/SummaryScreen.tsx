import { useState } from 'react';
import { CATEGORY_BY_ID } from '../data';
import { RARITY_META, type Rarity } from '../engine/cosmetics';
import {
  buildShareText,
  formatDateLabel,
  type DailyStats,
  type RoundResult,
} from '../engine/daily';
import type { OwnedCrate } from '../engine/economy';
import type { DailyLeaderboardData } from '../engine/social';
import { CrateSprite, RarityDot } from './CosmeticBadge';
import { LeaderboardCard } from './LeaderboardCard';

interface SummaryScreenProps {
  dateKey: string;
  mode: 'daily' | 'sortie' | 'practice';
  results: RoundResult[];
  stats: DailyStats;
  leaderboard: DailyLeaderboardData;
  finalRarity: Rarity;
  creditsEarned: number;
  unopenedCrate: OwnedCrate | null;
  onOpenCrate: (crate: OwnedCrate) => void;
  onPlaySortie: () => void;
  onOpenMarket: () => void;
  onGoHome: () => void;
  onManageFriends: () => void;
}

export function SummaryScreen({
  dateKey,
  mode,
  results,
  leaderboard,
  finalRarity,
  creditsEarned,
  unopenedCrate,
  onOpenCrate,
  onPlaySortie,
  onOpenMarket,
  onGoHome,
  onManageFriends,
}: SummaryScreenProps) {
  const [copied, setCopied] = useState(false);

  const totalScore = results.reduce((sum, r) => sum + r.evaluation.score, 0);
  const maxScore = results.length * 100;
  const rMeta = RARITY_META[finalRarity];

  const handleShare = async () => {
    const text = buildShareText(dateKey, results, mode === 'daily');
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch {
      // fallback
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy result:', text);
    }
  };

  return (
    <>
      <section className="panel summary-card">
        <div className="panel-sub" style={{ textAlign: 'center' }}>
          {mode === 'daily' ? formatDateLabel(dateKey) : mode === 'sortie' ? 'Sortie Complete' : 'Practice Complete'}
        </div>

        <div className="summary-score-big">
          {totalScore}
          <span>/{maxScore}</span>
        </div>

        <div className="summary-flight-badges">
          <RarityDot rarity={finalRarity} size={9} />
          {creditsEarned > 0 && <span className="credits-earned-text">+{creditsEarned} ✦</span>}
        </div>

        {unopenedCrate && (
          <button
            type="button"
            className="primary-btn"
            style={{
              marginBottom: 14,
              background: rMeta.color,
              color: '#070b14',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
            onClick={() => onOpenCrate(unopenedCrate)}
          >
            <CrateSprite rarity={finalRarity} size={24} />
            <span>Open {rMeta.crateName}</span>
          </button>
        )}

        <div className="summary-rows">
          {results.map((r) => {
            const cat = CATEGORY_BY_ID[r.categoryId];
            return (
              <div key={r.roundIndex} className="summary-row">
                <div className="summary-row-left">
                  <div className="summary-row-cat">
                    {cat?.title} · {r.zone.min}–{r.zone.max}%
                  </div>
                  <div className="summary-row-ans">
                    {r.answer ? (
                      <>
                        {r.answer.name}{' '}
                        <span className="muted-pct">{r.answer.popularity.toFixed(1)}%</span>
                      </>
                    ) : (
                      <span className="muted-pct">No answer</span>
                    )}
                  </div>
                </div>
                <div className={`summary-row-score tier-${r.evaluation.tier}`}>
                  +{r.evaluation.score}
                </div>
              </div>
            );
          })}
        </div>

        <div className="summary-actions">
          <button type="button" className="primary-btn" onClick={handleShare}>
            {copied ? 'Copied' : 'Share Result'}
          </button>
          <button type="button" className="secondary-btn" onClick={onPlaySortie}>
            Fly Sortie
          </button>
          <div className="summary-sub-actions">
            <button type="button" className="secondary-btn" onClick={onOpenMarket}>
              Market
            </button>
            <button type="button" className="secondary-btn" onClick={onGoHome}>
              Lobby
            </button>
          </div>
        </div>
      </section>

      {mode === 'daily' && (
        <LeaderboardCard
          dateKey={dateKey}
          data={leaderboard}
          onManageFriends={onManageFriends}
          compact
        />
      )}
    </>
  );
}
