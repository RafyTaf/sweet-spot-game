import { useState } from 'react';
import type { DailyStats } from '../engine/daily';
import {
  AVATAR_OPTIONS,
  BANNER_THEMES,
  getBannerTheme,
  type UserProfile,
} from '../engine/social';

interface ProfileViewProps {
  profile: UserProfile;
  stats: DailyStats;
  onUpdateProfile: (next: UserProfile) => void;
}

export function ProfileView({ profile, stats, onUpdateProfile }: ProfileViewProps) {
  const [draftHandle, setDraftHandle] = useState(profile.handle);
  const [savedPing, setSavedPing] = useState(false);

  const activeBanner = getBannerTheme(profile.bannerId);

  const pingSaved = () => {
    setSavedPing(true);
    window.setTimeout(() => setSavedPing(false), 1400);
  };

  const commitHandle = (raw: string) => {
    const clean = raw.trim().slice(0, 20) || 'You';
    setDraftHandle(clean);
    onUpdateProfile({ ...profile, handle: clean });
    pingSaved();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <section className="card">
        <div className="lb-header" style={{ marginBottom: 14 }}>
          <div>
            <div className="lb-title">Your Profile</div>
            <div className="lb-date">Subtle leaderboard &amp; friends styling</div>
          </div>
          {savedPing && <span className="saved-pill">✓ Saved</span>}
        </div>

        {/* Live Leaderboard Row Preview */}
        <div className="section-label">Leaderboard Preview</div>
        <div
          className="lb-row is-user"
          style={{
            background: activeBanner.bg,
            borderColor: activeBanner.accent,
            marginBottom: 18,
          }}
        >
          <div
            className="lb-banner-bar"
            style={{ background: activeBanner.accent }}
            aria-hidden="true"
          />
          <div className="lb-rank">#1</div>
          <div className="lb-avatar">{profile.avatar}</div>
          <div className="lb-name-col">
            <div className="lb-handle">
              <span>{draftHandle.trim() || 'You'}</span>
              <span className="lb-you-tag">YOU</span>
            </div>
            <div className="lb-sub">
              🔥 {stats.currentStreak}d streak · 🎯 {stats.deadCenters} bullseyes
            </div>
          </div>
          <div className="lb-score">{stats.bestScore || 450}</div>
        </div>

        {/* Display Handle */}
        <div className="section-label">Display Handle</div>
        <form
          className="input-row"
          style={{ marginBottom: 18 }}
          onSubmit={(e) => {
            e.preventDefault();
            commitHandle(draftHandle);
          }}
        >
          <input
            type="text"
            className="answer-input"
            value={draftHandle}
            maxLength={20}
            placeholder="Your handle..."
            onChange={(e) => setDraftHandle(e.target.value)}
            onBlur={() => commitHandle(draftHandle)}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
          />
          <button type="submit" className="submit-btn">
            Save
          </button>
        </form>

        {/* Avatar Picker */}
        <div className="section-label">Avatar</div>
        <div className="avatar-grid" style={{ marginBottom: 18 }}>
          {AVATAR_OPTIONS.map((icon) => (
            <button
              key={icon}
              type="button"
              className={`avatar-opt ${profile.avatar === icon ? 'active' : ''}`}
              onClick={() => {
                onUpdateProfile({ ...profile, avatar: icon });
                pingSaved();
              }}
              aria-label={`Choose avatar ${icon}`}
            >
              {icon}
            </button>
          ))}
        </div>

        {/* Subtle Banner Themes */}
        <div className="section-label">Subtle Banner Accent</div>
        <div className="banner-grid">
          {BANNER_THEMES.map((theme) => {
            const active = profile.bannerId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                className={`banner-opt ${active ? 'active' : ''}`}
                style={{
                  background: theme.bg,
                  borderColor: active ? theme.accent : theme.border,
                }}
                onClick={() => {
                  onUpdateProfile({ ...profile, bannerId: theme.id });
                  pingSaved();
                }}
              >
                <span
                  className="banner-swatch-dot"
                  style={{ background: theme.accent }}
                />
                <span>{theme.name}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
