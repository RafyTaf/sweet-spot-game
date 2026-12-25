import { useState } from 'react';
import { formatDateLabel } from '../engine/daily';
import {
  getBannerTheme,
  type DailyLeaderboardData,
  type LeaderboardRow,
} from '../engine/social';

interface LeaderboardCardProps {
  dateKey: string;
  data: DailyLeaderboardData;
  onPlayDaily?: () => void;
  onManageFriends?: () => void;
  compact?: boolean;
}

function rankDisplay(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

function RowItem({ row }: { row: LeaderboardRow }) {
  const banner = getBannerTheme(row.bannerId);
  return (
    <div
      className={`lb-row ${row.isUser ? 'is-user' : ''}`}
      style={{
        background: banner.bg,
        borderColor: row.isUser ? banner.accent : banner.border,
        boxShadow: row.isUser ? `0 0 0 1px ${banner.border}` : undefined,
      }}
    >
      <div
        className="lb-banner-bar"
        style={{ background: banner.accent }}
        aria-hidden="true"
      />
      <div className="lb-rank">{rankDisplay(row.rank)}</div>
      <div className="lb-avatar" aria-hidden="true">{row.avatar}</div>
      <div className="lb-name-col">
        <div className="lb-handle">
          <span>{row.handle}</span>
          {row.isUser && <span className="lb-you-tag">YOU</span>}
        </div>
        {row.bullseyes > 0 && (
          <div className="lb-sub">
            🎯 {row.bullseyes} bullseye{row.bullseyes > 1 ? 's' : ''}
          </div>
        )}
      </div>
      <div className="lb-score">{row.score}</div>
    </div>
  );
}

export function LeaderboardCard({
  dateKey,
  data,
  onPlayDaily,
  onManageFriends,
  compact = false,
}: LeaderboardCardProps) {
  const [filter, setFilter] = useState<'everyone' | 'friends'>('everyone');

  return (
    <section className={`card ${compact ? 'card-compact' : ''}`} style={{ textAlign: 'left' }}>
      <div className="lb-header">
        <div>
          <div className="lb-title">Daily Leaderboard</div>
          <div className="lb-date">
            {formatDateLabel(dateKey)} · {data.totalPlayers} players
          </div>
        </div>
        <span className="preview-pill" title="Seeded daily preview until live backend is connected">
          Preview
        </span>
      </div>

      <div className="segmented-toggle" role="tablist" aria-label="Leaderboard filter">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'everyone'}
          className={`seg-btn ${filter === 'everyone' ? 'active' : ''}`}
          onClick={() => setFilter('everyone')}
        >
          🌍 Everyone
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'friends'}
          className={`seg-btn ${filter === 'friends' ? 'active' : ''}`}
          onClick={() => setFilter('friends')}
        >
          👥 Friends ({data.friendsRanked.length})
        </button>
      </div>

      {filter === 'everyone' ? (
        <>
          <div className="lb-list">
            {data.topTen.map((row) => (
              <RowItem key={`${row.rank}-${row.handle}-${row.isUser ? 'u' : 'g'}`} row={row} />
            ))}
          </div>

          {data.userRow && !data.userInTopTen && (
            <>
              <div className="lb-divider">
                <span>Your Placement</span>
              </div>
              <RowItem row={data.userRow} />
            </>
          )}

          {!data.userRow && onPlayDaily && (
            <div className="lb-cta-row">
              <span>Finish today’s Daily Run to claim your rank.</span>
              <button type="button" className="lb-mini-btn" onClick={onPlayDaily}>
                Play Daily
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          {data.friendsRanked.length > 0 ? (
            <div className="lb-list">
              {data.friendsRanked.map((row) => (
                <RowItem key={`f-${row.rank}-${row.handle}-${row.isUser ? 'u' : 'f'}`} row={row} />
              ))}
            </div>
          ) : (
            <div className="lb-empty">
              No friend scores yet today. Play today’s Daily or add friends!
            </div>
          )}

          {data.friendsPending.length > 0 && (
            <div className="lb-pending-box">
              <div className="lb-pending-label">Waiting to play today</div>
              <div className="lb-pending-chips">
                {data.friendsPending.map((f) => (
                  <span key={f.id} className="lb-pending-chip">
                    {f.avatar} {f.handle}
                  </span>
                ))}
              </div>
            </div>
          )}

          {onManageFriends && (
            <button
              type="button"
              className="icon-btn"
              style={{ width: '100%', height: 38, marginTop: 10 }}
              onClick={onManageFriends}
            >
              + Add or Manage Friends
            </button>
          )}
        </>
      )}

      <div className="lb-footnote">
        Preview Leaderboard: global &amp; friend entries use seeded daily data locally until live sync is added. Your profile, scores &amp; friends stay saved on this device.
      </div>
    </section>
  );
}
