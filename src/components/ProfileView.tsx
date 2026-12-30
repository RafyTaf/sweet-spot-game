import { useState } from 'react';
import {
  RARITY_META,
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
import { sound } from '../engine/sound';
import {
  CosmeticItemPreview,
  CrateSprite,
  PilotAvatar,
  PlanePreviewSvg,
  RarityDot,
} from './CosmeticBadge';
import { LockIcon } from './Icons';

interface ProfileViewProps {
  profile: UserProfile;
  stats: DailyStats;
  economy: EconomyState;
  onUpdateProfile: (next: UserProfile) => void;
  onOpenCrate: (crate: OwnedCrate) => void;
}

const SLOT_SHORT: Record<CosmeticSlot, string> = {
  planeSkin: 'Planes',
  title: 'Titles',
  avatar: 'Pics',
  border: 'Borders',
  contrail: 'Trails',
  effect: 'FX',
};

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
    sound.playEquip();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1500);
  };

  const equipItem = (slot: CosmeticSlot, id: string) => {
    sound.playEquip();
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
    <section className="panel">
      {/* Live 3D Plane Showcase */}
      <div className="hangar-stage">
        <PlanePreviewSvg
          skinId={profile.equipped.planeSkin}
          contrailId={profile.equipped.contrail}
          rarity={equippedSkin.rarity}
          width={210}
          height={104}
        />
        <div className="hangar-plane-title">
          <RarityDot rarity={equippedSkin.rarity} size={8} />
          <span>{equippedSkin.name}</span>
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
          size={46}
        />
        <div className="lb-name-col">
          <div className="lb-handle">{handleInput.trim() || 'You'}</div>
          <div className="pilot-title-tag" style={{ color: titleMeta.color }}>
            {equippedTitle.titleText}
          </div>
        </div>
        <div className="lb-score">{stats.bestScore || '—'}</div>
      </div>

      {/* Unopened Supply Drops */}
      {economy.crates.length > 0 && (
        <div className="crate-stash-row">
          {economy.crates.map((crate) => {
            const meta = RARITY_META[crate.rarity];
            return (
              <button
                key={crate.id}
                type="button"
                className="crate-stash-btn"
                style={{ borderColor: meta.border, color: meta.color }}
                onClick={() => onOpenCrate(crate)}
              >
                <CrateSprite rarity={crate.rarity} size={30} />
                <span>Open {meta.crateName}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 6-Slot Equip Switcher */}
      <div className="slot-filter-row" style={{ marginTop: 12 }}>
        {(Object.keys(SLOT_SHORT) as CosmeticSlot[]).map((slot) => (
          <button
            key={slot}
            type="button"
            className={`slot-chip ${activeSlot === slot ? 'active' : ''}`}
            onClick={() => {
              sound.playUiTap();
              setActiveSlot(slot);
            }}
          >
            {SLOT_SHORT[slot]}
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
                borderColor: isEquipped ? meta.color : undefined,
                borderTopColor: unlocked ? meta.color : undefined,
              }}
              disabled={!unlocked}
              onClick={() => equipItem(activeSlot, item.id)}
            >
              <div className="cosmetic-card-top">
                <RarityDot rarity={item.rarity} size={7} />
                {isEquipped ? (
                  <span className="equipped-tag">Equipped</span>
                ) : unlocked ? (
                  count > 1 ? <span className="owned-tag">×{count}</span> : null
                ) : (
                  <span className="locked-tag"><LockIcon size={12} /></span>
                )}
              </div>
              <div className="cosmetic-card-preview">
                <CosmeticItemPreview item={item} />
              </div>
              <div className="cosmetic-card-name">{item.name}</div>
            </button>
          );
        })}
      </div>

      {/* Callsign & Banner */}
      <form onSubmit={handleSaveName} className="profile-form" style={{ marginTop: 18 }}>
        <div className="profile-field">
          <label htmlFor="profile-handle-input" className="sub-label">
            Callsign {savedNotice ? '· Saved' : ''}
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
          <div className="sub-label">Banner Accent</div>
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
                onClick={() => {
                  sound.playUiTap();
                  onUpdateProfile({ ...profile, bannerId: b.id });
                }}
              >
                <span className="banner-swatch" style={{ background: b.accent }} />
                <span>{b.name}</span>
              </button>
            ))}
          </div>
        </div>
      </form>
    </section>
  );
}
