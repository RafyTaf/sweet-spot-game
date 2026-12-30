import {
  RARITY_META,
  getCosmetic,
  type CosmeticItem,
  type Rarity,
} from '../engine/cosmetics';
import { crateSpriteUrl, planeSpriteUrl } from '../engine/sprites';

export function RarityDot({ rarity, size = 8 }: { rarity: Rarity; size?: number }) {
  const meta = RARITY_META[rarity];
  return (
    <span
      className="rarity-dot"
      style={{
        width: size,
        height: size,
        background: meta.color,
        boxShadow: `0 0 10px ${meta.glow}`,
      }}
      title={meta.label}
    />
  );
}

export function RarityPill({ rarity, small = false }: { rarity: Rarity; small?: boolean }) {
  const meta = RARITY_META[rarity];
  return (
    <span
      className={`rarity-pill ${small ? 'small' : ''}`}
      style={{
        color: meta.color,
        background: meta.bg,
        borderColor: meta.border,
      }}
    >
      {meta.label}
    </span>
  );
}

export function PilotAvatar({
  avatarId,
  borderId,
  size = 44,
}: {
  avatarId?: string;
  borderId?: string;
  size?: number;
}) {
  const avatarItem = getCosmetic(avatarId, 'avatar');
  const borderItem = getCosmetic(borderId, 'border');
  const av = avatarItem.avatar!;
  const bd = borderItem.border!;

  return (
    <div
      className={`pilot-avatar ${bd.animated ? 'pulse-border' : ''}`}
      style={{
        width: size,
        height: size,
        background: av.bg,
        border: bd.cssBorder,
        boxShadow: bd.cssGlow,
      }}
      title={`${avatarItem.name} · ${borderItem.name}`}
    >
      <svg viewBox="0 0 40 40" width={size * 0.7} height={size * 0.7} aria-hidden="true">
        {av.glyph === 'wings' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 18 L17 20 L20 14 L23 20 L35 18 L28 25 L20 23 L12 25 Z" fill={av.accent} fillOpacity="0.22" />
            <circle cx="20" cy="20" r="2.4" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'radar' && (
          <g fill="none" stroke={av.accent} strokeWidth="2">
            <circle cx="20" cy="20" r="13" opacity="0.4" />
            <circle cx="20" cy="20" r="8" opacity="0.7" />
            <path d="M20 20 L30 11" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="26" cy="14" r="2.4" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'helmet' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.1" strokeLinejoin="round">
            <path d="M9 22 C9 12, 14 8, 20 8 C26 8, 31 12, 31 22 L29 29 L11 29 Z" fill={av.accent} fillOpacity="0.18" />
            <path d="M12 18 Q20 15 28 18 L26 24 Q20 26 14 24 Z" fill={av.accent} fillOpacity="0.72" />
          </g>
        )}
        {av.glyph === 'compass' && (
          <g fill="none" stroke={av.accent} strokeWidth="2">
            <circle cx="20" cy="20" r="13" opacity="0.5" />
            <polygon points="20,7 24,20 20,33 16,20" fill={av.accent} fillOpacity="0.25" />
            <polygon points="20,7 24,20 20,18 16,20" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'sonic' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.1" strokeLinecap="round">
            <path d="M22 9 C15 13, 15 27, 22 31" opacity="0.5" />
            <path d="M16 12 C10 15, 10 25, 16 28" opacity="0.3" />
            <polygon points="32,20 18,14 21,20 18,26" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'eagle' && (
          <g fill={av.accent} stroke={av.accent} strokeWidth="1.5" strokeLinejoin="round">
            <path d="M6 15 L18 19 L20 12 L22 19 L34 15 L26 24 L20 29 L14 24 Z" fillOpacity="0.3" />
            <path d="M16 19 L20 13 L24 19 L20 25 Z" />
          </g>
        )}
        {av.glyph === 'crown' && (
          <g fill={av.accent} stroke={av.accent} strokeWidth="1.7" strokeLinejoin="round">
            <path d="M7 27 L9 14 L16 20 L20 11 L24 20 L31 14 L33 27 Z" fillOpacity="0.35" />
            <rect x="8" y="27" width="24" height="3.2" rx="1.5" />
          </g>
        )}
        {av.glyph === 'comet' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.1" strokeLinecap="round">
            <line x1="8" y1="28" x2="22" y2="16" opacity="0.5" />
            <circle cx="26" cy="14" r="5" fill={av.accent} />
          </g>
        )}
      </svg>
    </div>
  );
}

export function PlanePreviewSvg({
  skinId,
  contrailId,
  rarity,
  width = 128,
  height = 64,
}: {
  skinId?: string;
  contrailId?: string;
  rarity?: Rarity;
  width?: number;
  height?: number;
}) {
  const skinItem = getCosmetic(skinId, 'planeSkin');
  const contrailItem = getCosmetic(contrailId, 'contrail');
  const c = contrailItem.contrail!;
  const aura = rarity ? RARITY_META[rarity] : RARITY_META[skinItem.rarity];

  return (
    <div
      className="plane-3d-wrap"
      style={{
        width,
        height,
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '4%',
          width: '48%',
          height: 5,
          borderRadius: 999,
          background: `linear-gradient(90deg, transparent, ${c.primary})`,
          filter: 'blur(2px)',
          opacity: 0.9,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: '70%',
          height: '70%',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${aura.glow}, transparent 72%)`,
          pointerEvents: 'none',
        }}
      />
      <img
        src={planeSpriteUrl(skinItem.id)}
        alt={skinItem.name}
        width={width}
        height={height}
        draggable={false}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          filter: `drop-shadow(0 6px 12px rgba(0,0,0,0.45))`,
        }}
      />
    </div>
  );
}

export function CrateSprite({ rarity, size = 110 }: { rarity: Rarity; size?: number }) {
  const meta = RARITY_META[rarity];
  return (
    <img
      src={crateSpriteUrl(rarity)}
      alt={meta.crateName}
      width={size}
      height={size}
      draggable={false}
      style={{
        width: size,
        height: size,
        objectFit: 'contain',
        filter: `drop-shadow(0 12px 24px ${meta.glow})`,
      }}
    />
  );
}

export function CosmeticItemPreview({ item }: { item: CosmeticItem }) {
  if (item.slot === 'planeSkin') {
    return <PlanePreviewSvg skinId={item.id} rarity={item.rarity} width={116} height={58} />;
  }
  if (item.slot === 'avatar') {
    return <PilotAvatar avatarId={item.id} size={46} />;
  }
  if (item.slot === 'border') {
    return <PilotAvatar borderId={item.id} size={46} />;
  }
  if (item.slot === 'title') {
    const meta = RARITY_META[item.rarity];
    return (
      <div
        className="title-chip-preview"
        style={{ color: meta.color, borderColor: meta.border, background: meta.bg }}
      >
        {item.titleText}
      </div>
    );
  }
  if (item.slot === 'contrail') {
    return <PlanePreviewSvg contrailId={item.id} rarity={item.rarity} width={116} height={58} />;
  }
  if (item.slot === 'effect' && item.effect) {
    return (
      <div
        className="effect-preview-orb"
        style={{
          borderColor: item.effect.ringColor,
          boxShadow: `0 0 20px ${item.effect.ringColor}`,
        }}
      >
        <span style={{ color: item.effect.ringColor, fontWeight: 800, fontSize: 16 }}>✦</span>
      </div>
    );
  }
  return null;
}
