import { useState } from 'react';
import { RARITY_META, getCosmetic } from '../engine/cosmetics';
import { getBannerTheme, type FriendDailyStatus } from '../engine/social';
import { PilotAvatar } from './CosmeticBadge';

interface FriendsViewProps {
  friendsStatus: FriendDailyStatus[];
  onAddFriend: (handle: string) => string | null;
  onRemoveFriend: (id: string) => void;
  onOpenLeaderboard: () => void;
}

export function FriendsView({
  friendsStatus,
  onAddFriend,
  onRemoveFriend,
  onOpenLeaderboard,
}: FriendsViewProps) {
  const [handleInput, setHandleInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAddFriend(handleInput);
    if (err) {
      setError(err);
    } else {
      setError(null);
      setHandleInput('');
    }
  };

  return (
    <>
      <section className="card">
        <div className="lb-header">
          <div>
            <div className="lb-title">Squadron &amp; Friends</div>
            <div className="lb-date">
              {friendsStatus.length} friend{friendsStatus.length === 1 ? '' : 's'} · stored locally
            </div>
          </div>
          <button type="button" className="lb-mini-btn" onClick={onOpenLeaderboard}>
            View Ranks →
          </button>
        </div>

        <form onSubmit={handleSubmit} className="input-area" style={{ marginBottom: 14 }}>
          {error && <div className="feedback-banner error">{error}</div>}
          <div className="input-row">
            <input
              type="text"
              className="answer-input"
              placeholder="Add pilot handle (e.g. @jordan)"
              value={handleInput}
              onChange={(e) => {
                setHandleInput(e.target.value);
                if (error) setError(null);
              }}
              maxLength={22}
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit" className="submit-btn" disabled={!handleInput.trim()}>
              Add
            </button>
          </div>
        </form>

        {friendsStatus.length === 0 ? (
          <div className="lb-empty">
            No friends added yet. Add a handle above to compare Daily Flights!
          </div>
        ) : (
          <div className="lb-list">
            {friendsStatus.map((friend) => {
              const banner = getBannerTheme(friend.bannerId);
              const titleItem = getCosmetic(friend.titleId, 'title');
              const titleMeta = RARITY_META[titleItem.rarity];
              return (
                <div
                  key={friend.id}
                  className="lb-row"
                  style={{ background: banner.bg, borderColor: banner.border }}
                >
                  <div className="lb-banner-bar" style={{ background: banner.accent }} aria-hidden="true" />
                  <PilotAvatar avatarId={friend.avatarId} borderId={friend.borderId} size={34} />
                  <div className="lb-name-col">
                    <div className="lb-handle">{friend.handle}</div>
                    <div className="lb-sub-row">
                      <span className="lb-title-chip" style={{ color: titleMeta.color }}>
                        {titleItem.titleText}
                      </span>
                      <span className="lb-sub">· 🔥 {friend.streak}d</span>
                    </div>
                  </div>
                  <div className="friend-right">
                    {friend.playedToday && friend.todayScore !== null ? (
                      <span className="friend-score">{friend.todayScore}</span>
                    ) : (
                      <span className="friend-pending">Pending</span>
                    )}
                    <button
                      type="button"
                      className="friend-remove-btn"
                      onClick={() => onRemoveFriend(friend.id)}
                      aria-label={`Remove ${friend.handle}`}
                      title="Remove friend"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
