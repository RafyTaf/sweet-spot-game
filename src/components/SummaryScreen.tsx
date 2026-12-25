import { useState } from 'react';
import {
  buildShareText,
  formatDateLabel,
  getCategory,
  type DailyStats,
  type RoundResult,
} from '../engine/daily';
import type { DailyLeaderboardData } from '../engine/social';
import { LeaderboardCard } from './LeaderboardCard';

interface SummaryScreenProps {
  dateKey: string;
  isDaily: boolean;
  results: RoundResult[];
  stats: DailyStats;
  leaderboard: DailyLeaderboardData;
  onPlayPractice: () => void;
  onGoHome: () => void;
  onManageFriends: () => void;
}

export function SummaryScreen({
  dateKey,
  isDaily,
  results,
  stats,
  leaderboard,
  onPlayPractice,
  onGoHome,
  onManageFriends,
}: SummaryScreenProps) {
  const [copied, setCopied] = useState(false);
  const totalScore = results.reduce((s, r) => s + r.evaluation.score, 0);
  const maxScore = results.length * 100;
  const deadCenters = results.filter((r) => r.evaluation.tier === 'dead-center').length;

  const handleShare = async () => {
    const text = buildShareText(dateKey, results, isDaily);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card" style={{ textAlign: 'center' }}>
        <div className="hero-badge" style={{ marginBottom: 10 }}>
          {isDaily ? `Daily Run • ${formatDateLabel(dateKey)}` : 'Practice Run Complete'}
        </div>

        <div className="summary-score-big">
          {totalScore}
          <span style={{ fontSize: 18, color: 'var(--ss-text-muted)', fontWeight: 700 }}>
            {' '}
            / {maxScore}
          </span>
        </div>

        {isDaily && leaderboard.userRow && (
          <div className="summary-rank-pill">
            Ranked <strong>#{leaderboard.userRow.rank}</strong> of {leaderboard.totalPlayers} today
          </div>
        )}

        <div style={{ fontSize: 13, color: 'var(--ss-text-secondary)', marginTop: 6 }}>
          {deadCenters > 0
            ? `${deadCenters} Dead Center hit${deadCenters > 1 ? 's' : ''}! 🎯`
            : totalScore >= maxScore * 0.8
              ? 'Dialed-in intuition!'
              : 'Nice run — try another round to sharpen your feel.'}
        </div>

        <div className="summary-list">
          {results.map((r, i) => {
            const cat = getCategory(r.categoryId);
            return (
              <div key={i} className="summary-row">
                <div style={{ textAlign: 'left', minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: 'var(--ss-text-muted)', fontWeight: 600 }}>
                    {cat.icon} {cat.title} · Target {r.zone.min}–{r.zone.max}%
                  </div>
                  <div
                    style={{
                      fontSize: 14.5,
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {r.answer ? `${r.answer.name} (${r.answer.popularity.toFixed(1)}%)` : 'Timed out'}
                  </div>
                </div>
                <div
                  style={{
                    fontFamily: 'var(--ss-font-mono)',
                    fontWeight: 800,
                    fontSize: 15,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {r.evaluation.emoji} {r.evaluation.score}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <button type="button" className="primary-btn" onClick={handleShare}>
            {copied ? '✓ Copied Share Card!' : '📋 Copy Spoiler-Free Score'}
          </button>
          <button type="button" className="secondary-btn" onClick={onPlayPractice}>
            🎲 Play Practice Run
          </button>
          <button type="button" className="icon-btn" style={{ width: '100%', height: 42 }} onClick={onGoHome}>
            Back to Home &amp; Categories
          </button>
        </div>

        {isDaily && (
          <div className="stats-grid">
            <div className="stat-box">
              <div className="stat-val">{stats.currentStreak}</div>
              <div className="stat-lbl">Streak</div>
            </div>
            <div className="stat-box">
              <div className="stat-val">{stats.gamesPlayed}</div>
              <div className="stat-lbl">Played</div>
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
      </div>

      {isDaily && (
        <LeaderboardCard
          dateKey={dateKey}
          data={leaderboard}
          onManageFriends={onManageFriends}
          compact
        />
      )}
    </div>
  );
}
