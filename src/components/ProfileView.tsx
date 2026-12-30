import { useState } from 'react';
import {
  RARITY_META,
  SLOT_LABELS,
  getCosmetic,
  getCosmeticsBySlot,
  type CosmeticSlot,
} from '../engine/cosmetics';
import type { DailyStats } from '../engine/daily';
import type { EconomyState, OwnedCrate } from '../engine/economy';
import {
  BANNER_THEMES,
  getBannerTheme,
  type UserProfile,
} from '../engine/social';
import {
  CosmeticItemPreview,
  PilotAvatar,
  PlanePreviewSvg,
  RarityPill,
} from './CosmeticBadge';

interface ProfileViewProps {
  profile: UserProfile;
  stats: DailyStats;
  economy: EconomyState;
  onUpdateProfile: (next: UserProfile) => void;
  onOpenCrate: (crate: OwnedCrate) => void;
}

export function ProfileView({
  profile,
  stats,
  economy,
  onUpdateProfile,
  onOpenCrate,
}: ProfileViewProps) {
  const [handleInput, setHandleInput] = useState(profile.handle);
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>('planeSkin');
  const [savedNotice, setSavedNotice] = useState(false);

  const banner = getBannerTheme(profile.bannerId);
  const equippedTitle = getCosmetic(profile.equipped.title, 'title');
  const equippedSkin = getCosmetic(profile.equipped.planeSkin, 'planeSkin');
  const titleMeta = RARITY_META[equippedTitle.rarity];

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = handleInput.trim().slice(0, 20) || 'You';
    onUpdateProfile({ ...profile, handle: cleaned });
    setHandleInput(cleaned);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const equipItem = (slot: CosmeticSlot, id: string) => {
    onUpdateProfile({
      ...profile,
      equipped: {
        ...profile.equipped,
        [slot]: id,
      },
    });
  };

  const slotItems = getCosmeticsBySlot(activeSlot);

  return (
    <>
      <section className="card">
        <div className="lb-header">
          <div>
            <div className="lb-title">Pilot Hangar</div>
            <div className="lb-date">Personalize your plane, title, pic, border &amp; FX</div>
          </div>
          <div className="credits-pill">
            <span>✦</span>
            <span>{economy.credits.toLocaleString()}</span>
          </div>
        </div>

        {/* Live Hangar Plane Preview */}
        <div className="hangar-showcase">
          <PlanePreviewSvg
            skinId={profile.equipped.planeSkin}
            contrailId={profile.equipped.contrail}
            rarity={equippedSkin.rarity}
            width={180}
            height={82}
          />
          <div className="hangar-showcase-meta">
            <RarityPill rarity={equippedSkin.rarity} small />
            <div className="hangar-plane-name">{equippedSkin.name}</div>
            <div className="hangar-plane-sub">
              Contrail: {getCosmetic(profile.equipped.contrail, 'contrail').name} · FX:{' '}
              {getCosmetic(profile.equipped.effect, 'effect').name}
            </div>
          </div>
        </div>

        {/* Live Pilot Card Preview */}
        <div
          className="profile-preview-card"
          style={{ background: banner.bg, borderColor: banner.border }}
        >
          <div className="lb-banner-bar" style={{ background: banner.accent }} aria-hidden="true" />
          <PilotAvatar
            avatarId={profile.equipped.avatar}
            borderId={profile.equipped.border}
            size={48}
          />
          <div className="lb-name-col">
            <div className="lb-handle">
              <span>{handleInput.trim() || 'You'}</span>
              <span className="lb-you-tag">YOU</span>
            </div>
            <div
              className="pilot-title-tag"
              style={{ color: titleMeta.color }}
            >
              {equippedTitle.titleText}
            </div>
          </div>
          <div className="lb-score">{stats.bestScore || '—'}</div>
        </div>

        {/* Unopened Supply Drops Stash */}
        {economy.crates.length > 0 && (
          <div className="crate-stash-box">
            <div className="section-label">
              <span>Unopened Supply Drops ({economy.crates.length})</span>
            </div>
            <div className="crate-stash-row">
              {economy.crates.map((crate) => {
                const meta = RARITY_META[crate.rarity];
                return (
                  <button
                    key={crate.id}
                    type="button"
                    className="crate-stash-btn"
                    style={{ borderColor: meta.border, background: meta.bg, color: meta.color }}
                    onClick={() => onOpenCrate(crate)}
                  >
                    <span>🪂</span>
                    <span>Open {meta.crateName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Cosmetics Equip Tabs */}
        <div className="slot-filter-row" style={{ marginTop: 14 }}>
          {(Object.keys(SLOT_LABELS) as CosmeticSlot[]).map((slot) => (
            <button
              key={slot}
              type="button"
              className={`slot-chip ${activeSlot === slot ? 'active' : ''}`}
              onClick={() => setActiveSlot(slot)}
            >
              {SLOT_LABELS[slot].icon} {SLOT_LABELS[slot].label}
            </button>
          ))}
        </div>

        <div className="cosmetic-grid">
          {slotItems.map((item) => {
            const count = economy.ownedCounts[item.id] ?? 0;
            const unlocked = count > 0;
            const isEquipped = profile.equipped[activeSlot] === item.id;
            const meta = RARITY_META[item.rarity];
            return (
              <button
                key={item.id}
                type="button"
                className={`cosmetic-card ${isEquipped ? 'equipped' : ''} ${!unlocked ? 'locked' : ''}`}
                style={{
                  borderColor: isEquipped ? meta.color : unlocked ? meta.border : undefined,
                }}
                disabled={!unlocked}
                onClick={() => equipItem(activeSlot, item.id)}
              >
                <div className="cosmetic-card-top">
                  <RarityPill rarity={item.rarity} small />
                  {isEquipped ? (
                    <span className="equipped-tag">EQUIPPED</span>
                  ) : unlocked ? (
                    <span className="owned-tag">×{count}</span>
                  ) : (
                    <span className="locked-tag">🔒</span>
                  )}
                </div>
                <div className="cosmetic-card-preview">
                  <CosmeticItemPreview item={item} />
                </div>
                <div className="cosmetic-card-name" style={{ color: unlocked ? meta.color : undefined }}>
                  {item.name}
                </div>
                <div className="cosmetic-card-desc">
                  {unlocked ? item.description : 'Pull in Supply Drops or buy on Market'}
                </div>
              </button>
            );
          })}
        </div>

        {/* Display Name & Banner */}
        <form onSubmit={handleSaveName} className="profile-form" style={{ marginTop: 18 }}>
          <div className="profile-field">
            <label htmlFor="profile-handle-input" className="section-label">
              <span>Pilot Callsign</span>
              {savedNotice && <span className="saved-pill">Saved ✓</span>}
            </label>
            <div className="input-row">
              <input
                id="profile-handle-input"
                type="text"
                className="answer-input"
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value)}
                maxLength={20}
                placeholder="Your handle"
              />
              <button type="submit" className="submit-btn">
                Save
              </button>
            </div>
          </div>

          <div className="profile-field">
            <div className="section-label">Leaderboard Banner</div>
            <div className="banner-grid">
              {BANNER_THEMES.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`banner-chip ${profile.bannerId === b.id ? 'active' : ''}`}
                  style={{
                    background: b.bg,
                    borderColor: profile.bannerId === b.id ? b.accent : b.border,
                  }}
                  onClick={() => onUpdateProfile({ ...profile, bannerId: b.id })}
                >
                  <span className="banner-swatch" style={{ background: b.accent }} />
                  <span>{b.name}</span>
                </button>
              ))}
            </div>
          </div>
        </form>
      </section>

      <section className="card card-compact">
        <div className="section-label">Flight Log Stats</div>
        <div className="stats-grid">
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
            <div className="stat-lbl">Best / 500</div>
          </div>
          <div className="stat-box">
            <div className="stat-val">{stats.deadCenters}</div>
            <div className="stat-lbl">Bullseyes</div>
          </div>
        </div>
      </section>
    </>
  );
}
