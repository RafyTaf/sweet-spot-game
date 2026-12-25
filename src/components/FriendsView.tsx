import { useState } from 'react';
import {
  getBannerTheme,
  type FriendDailyStatus,
} from '../engine/social';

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
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = onAddFriend(handleInput);
    if (err) {
      setFeedback(err);
    } else {
      setHandleInput('');
      setFeedback(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <section className="card">
        <div className="lb-header" style={{ marginBottom: 12 }}>
          <div>
            <div className="lb-title">Friends</div>
            <div className="lb-date">{friendsStatus.length} on your list</div>
          </div>
          <button type="button" className="icon-btn" onClick={onOpenLeaderboard}>
            🏆 Ranks
          </button>
        </div>

        <form className="input-row" onSubmit={handleSubmit}>
          <input
            type="text"
            className="answer-input"
            placeholder="Add friend by handle..."
            value={handleInput}
            onChange={(e) => {
              setHandleInput(e.target.value);
              if (feedback) setFeedback(null);
            }}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" className="submit-btn" disabled={!handleInput.trim()}>
            Add
          </button>
        </form>

        {feedback && (
          <div className="feedback-banner error" style={{ marginTop: 10 }}>
            {feedback}
          </div>
        )}

        <div className="lb-list" style={{ marginTop: 14 }}>
          {friendsStatus.length === 0 ? (
            <div className="lb-empty">
              Your friends list is empty. Add a handle above to compare daily scores.
            </div>
          ) : (
            friendsStatus.map((f) => {
              const banner = getBannerTheme(f.bannerId);
              return (
                <div
                  key={f.id}
                  className="lb-row"
                  style={{
                    background: banner.bg,
                    borderColor: banner.border,
                  }}
                >
                  <div
                    className="lb-banner-bar"
                    style={{ background: banner.accent }}
                    aria-hidden="true"
                  />
                  <div className="lb-avatar" aria-hidden="true">{f.avatar}</div>
                  <div className="lb-name-col">
                    <div className="lb-handle">{f.handle}</div>
                    <div className="lb-sub">
                      🔥 {f.streak}d streak
                      {f.playedToday && f.todayBullseyes > 0
                        ? ` · 🎯 ${f.todayBullseyes}`
                        : ''}
                    </div>
                  </div>
                  <div className="friend-right">
                    {f.playedToday && f.todayScore !== null ? (
                      <div className="lb-score">{f.todayScore}</div>
                    ) : (
                      <span className="friend-pending">Not played</span>
                    )}
                    <button
                      type="button"
                      className="friend-remove-btn"
                      onClick={() => onRemoveFriend(f.id)}
                      aria-label={`Remove ${f.handle}`}
                      title="Remove friend"
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="lb-footnote">
          Friends you add are saved locally and automatically appear in the Friends leaderboard filter.
        </div>
      </section>
    </div>
  );
}
