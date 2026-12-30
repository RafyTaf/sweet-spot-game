import { useState } from 'react';
import { RARITY_META, getCosmetic } from '../engine/cosmetics';
import { getBannerTheme, type FriendDailyStatus } from '../engine/social';
import { sound } from '../engine/sound';
import { PilotAvatar } from './CosmeticBadge';
import { CloseIcon } from './Icons';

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
      sound.playError();
      setError(err);
    } else {
      sound.playEquip();
      setError(null);
      setHandleInput('');
    }
  };

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Friends</h2>
          <span className="panel-sub">{friendsStatus.length} in squadron</span>
        </div>
        <button type="button" className="lb-mini-btn" onClick={onOpenLeaderboard}>
          Ranks
        </button>
      </div>

      <form onSubmit={handleSubmit} className="input-area" style={{ marginBottom: 14 }}>
        {error && <div className="feedback-banner error">{error}</div>}
        <div className="input-row">
          <input
            type="text"
            className="answer-input"
            placeholder="Add handle (@name)"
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
        <div className="empty-state">Add a handle above to compare Daily scores.</div>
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
                    <span className="lb-sub">· {friend.streak}d</span>
                  </div>
                </div>
                <div className="friend-right">
                  {friend.playedToday && friend.todayScore !== null ? (
                    <span className="friend-score">{friend.todayScore}</span>
                  ) : (
                    <span className="friend-pending">—</span>
                  )}
                  <button
                    type="button"
                    className="friend-remove-btn"
                    onClick={() => onRemoveFriend(friend.id)}
                    aria-label={`Remove ${friend.handle}`}
                  >
                    <CloseIcon size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
