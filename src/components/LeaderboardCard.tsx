import { useState } from 'react';
import { RARITY_META, getCosmetic } from '../engine/cosmetics';
import { formatDateLabel } from '../engine/daily';
import {
  getBannerTheme,
  type DailyLeaderboardData,
  type LeaderboardRow,
} from '../engine/social';
import { sound } from '../engine/sound';
import { PilotAvatar } from './CosmeticBadge';

interface LeaderboardCardProps {
  dateKey: string;
  data: DailyLeaderboardData;
  onPlayDaily?: () => void;
  onManageFriends?: () => void;
  compact?: boolean;
}

function RowItem({ row }: { row: LeaderboardRow }) {
  const banner = getBannerTheme(row.bannerId);
  const titleItem = getCosmetic(row.titleId, 'title');
  const titleMeta = RARITY_META[titleItem.rarity];
  const medalClass =
    row.rank === 1 ? 'rank-gold' : row.rank === 2 ? 'rank-silver' : row.rank === 3 ? 'rank-bronze' : '';

  return (
    <div
      className={`lb-row ${row.isUser ? 'is-user' : ''}`}
      style={{
        background: banner.bg,
        borderColor: row.isUser ? banner.accent : banner.border,
      }}
    >
      <div className="lb-banner-bar" style={{ background: banner.accent }} aria-hidden="true" />
      <div className={`lb-rank ${medalClass}`}>{row.rank}</div>
      <PilotAvatar avatarId={row.avatarId} borderId={row.borderId} size={34} />
      <div className="lb-name-col">
        <div className="lb-handle">
          <span>{row.handle}</span>
          {row.isUser && <span className="lb-you-tag">You</span>}
        </div>
        <div className="lb-sub-row">
          <span className="lb-title-chip" style={{ color: titleMeta.color }}>
            {titleItem.titleText}
          </span>
        </div>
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
}: LeaderboardCardProps) {
  const [filter, setFilter] = useState<'everyone' | 'friends'>('everyone');

  return (
    <section className="panel" style={{ textAlign: 'left' }}>
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Leaderboard</h2>
          <span className="panel-sub">
            {formatDateLabel(dateKey)} · {data.totalPlayers} pilots
          </span>
        </div>
      </div>

      <div className="segmented-toggle" role="tablist" aria-label="Leaderboard filter">
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'everyone'}
          className={`seg-btn ${filter === 'everyone' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setFilter('everyone');
          }}
        >
          Everyone
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'friends'}
          className={`seg-btn ${filter === 'friends' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setFilter('friends');
          }}
        >
          Friends ({data.friendsRanked.length})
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
                <span>Your Rank</span>
              </div>
              <RowItem row={data.userRow} />
            </>
          )}

          {!data.userRow && onPlayDaily && (
            <div className="lb-cta-row">
              <span>Fly today’s Daily to rank</span>
              <button type="button" className="lb-mini-btn" onClick={onPlayDaily}>
                Play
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
            <div className="empty-state">No friends on today’s board yet.</div>
          )}

          {data.friendsPending.length > 0 && (
            <div className="lb-pending">
              Pending: {data.friendsPending.map((f) => f.handle).join(', ')}
            </div>
          )}

          {onManageFriends && (
            <div className="lb-cta-row" style={{ marginTop: 10 }}>
              <span>Manage your squadron</span>
              <button type="button" className="lb-mini-btn" onClick={onManageFriends}>
                Friends
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
