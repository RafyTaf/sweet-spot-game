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
import { RarityPill } from './CosmeticBadge';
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
  stats,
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
  const bullseyes = results.filter((r) => r.evaluation.tier === 'dead-center').length;
  const inZoneCount = results.filter(
    (r) => r.evaluation.tier === 'dead-center' || r.evaluation.tier === 'in-zone'
  ).length;
  const rMeta = RARITY_META[finalRarity];

  const handleShare = async () => {
    const text = buildShareText(dateKey, results, mode === 'daily');
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch {
      // fall back to clipboard
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copy your result:', text);
    }
  };

  return (
    <>
      <section className="card summary-card">
        <div className="eyebrow">
          <span>
            {mode === 'daily'
              ? `Daily Flight · ${formatDateLabel(dateKey)}`
              : mode === 'sortie'
                ? 'Sortie Flight Complete'
                : 'Practice Flight Complete'}
          </span>
        </div>

        <div className="summary-score-big">
          {totalScore}
          <span>/{maxScore}</span>
        </div>

        <div className="summary-flight-badges">
          <RarityPill rarity={finalRarity} />
          {creditsEarned > 0 && (
            <span className="credits-earned-pill">+{creditsEarned} ✦ Sky Credits</span>
          )}
        </div>

        <div className="summary-subtitle">
          {bullseyes > 0
            ? `${bullseyes} Dead Center${bullseyes > 1 ? 's' : ''} · ${inZoneCount}/${results.length} in the Sweet Spot`
            : inZoneCount > 0
              ? `${inZoneCount}/${results.length} rounds threaded the Sweet Spot`
              : 'Tough airspace — adjust altitude and fly again!'}
        </div>

        {unopenedCrate && (
          <button
            type="button"
            className="primary-btn"
            style={{
              marginBottom: 14,
              background: `linear-gradient(135deg, ${rMeta.color}, #f8fafc)`,
              color: '#061018',
            }}
            onClick={() => onOpenCrate(unopenedCrate)}
          >
            🪂 Open Earned {rMeta.crateName}
          </button>
        )}

        <div className="summary-rows">
          {results.map((r) => {
            const cat = CATEGORY_BY_ID[r.categoryId];
            return (
              <div key={r.roundIndex} className="summary-row">
                <div className="summary-row-left">
                  <div className="summary-row-cat">
                    {cat?.icon} {cat?.title} · Target {r.zone.min}–{r.zone.max}%
                  </div>
                  <div className="summary-row-ans">
                    {r.answer ? (
                      <>
                        {r.answer.name}{' '}
                        <span style={{ color: 'var(--ss-text-muted)', fontWeight: 500 }}>
                          ({r.answer.popularity.toFixed(1)}%)
                        </span>
                      </>
                    ) : (
                      <span style={{ color: 'var(--ss-text-muted)' }}>No answer</span>
                    )}
                  </div>
                </div>
                <div className={`summary-row-score tier-${r.evaluation.tier}`}>
                  {r.evaluation.emoji} +{r.evaluation.score}
                </div>
              </div>
            );
          })}
        </div>

        {mode === 'daily' && (
          <div className="stats-grid" style={{ marginBottom: 14 }}>
            <div className="stat-box">
              <div className="stat-val">{stats.currentStreak}</div>
              <div className="stat-lbl">Streak</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{stats.gamesPlayed}</div>
              <div className="stat-lbl">Dailies</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{stats.bestScore}</div>
              <div className="stat-lbl">Best</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{stats.deadCenters}</div>
              <div className="stat-lbl">Bullseyes</div>
            </div>
          </div>
        )}

        <div className="summary-actions">
          <button type="button" className="primary-btn" onClick={handleShare}>
            {copied ? '✓ Copied Flight Log!' : '📋 Share Result'}
          </button>
          <button type="button" className="secondary-btn" onClick={onPlaySortie}>
            🛫 Fly Sortie (Earn Crate)
          </button>
          <div className="summary-sub-actions">
            <button type="button" className="secondary-btn" onClick={onOpenMarket}>
              🏛️ Auction House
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
