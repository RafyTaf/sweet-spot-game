import {
  RARITY_META,
  getCosmetic,
  type CosmeticItem,
  type Rarity,
} from '../engine/cosmetics';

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
      <svg viewBox="0 0 40 40" width={size * 0.72} height={size * 0.72} aria-hidden="true">
        {av.glyph === 'wings' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 18 L17 20 L20 14 L23 20 L35 18 L28 25 L20 23 L12 25 Z" fill={av.accent} fillOpacity="0.22" />
            <circle cx="20" cy="20" r="2.6" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'radar' && (
          <g fill="none" stroke={av.accent} strokeWidth="2">
            <circle cx="20" cy="20" r="13" opacity="0.45" />
            <circle cx="20" cy="20" r="8" opacity="0.7" />
            <line x1="20" y1="6" x2="20" y2="34" opacity="0.4" />
            <line x1="6" y1="20" x2="34" y2="20" opacity="0.4" />
            <path d="M20 20 L30 11" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="26" cy="14" r="2.6" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'helmet' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.2" strokeLinejoin="round">
            <path d="M9 22 C9 12, 14 8, 20 8 C26 8, 31 12, 31 22 L29 29 L11 29 Z" fill={av.accent} fillOpacity="0.18" />
            <path d="M12 18 Q20 15 28 18 L26 24 Q20 26 14 24 Z" fill={av.accent} fillOpacity="0.7" />
          </g>
        )}
        {av.glyph === 'compass' && (
          <g fill="none" stroke={av.accent} strokeWidth="2">
            <circle cx="20" cy="20" r="13" opacity="0.55" />
            <polygon points="20,7 24,20 20,33 16,20" fill={av.accent} fillOpacity="0.28" />
            <polygon points="20,7 24,20 20,18 16,20" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'sonic' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.2" strokeLinecap="round">
            <path d="M22 9 C15 13, 15 27, 22 31" opacity="0.5" />
            <path d="M16 12 C10 15, 10 25, 16 28" opacity="0.3" />
            <polygon points="32,20 18,14 21,20 18,26" fill={av.accent} />
          </g>
        )}
        {av.glyph === 'eagle' && (
          <g fill={av.accent} stroke={av.accent} strokeWidth="1.6" strokeLinejoin="round">
            <path d="M6 15 L18 19 L20 12 L22 19 L34 15 L26 24 L20 29 L14 24 Z" fillOpacity="0.3" />
            <path d="M16 19 L20 13 L24 19 L20 25 Z" />
          </g>
        )}
        {av.glyph === 'crown' && (
          <g fill={av.accent} stroke={av.accent} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M7 27 L9 14 L16 20 L20 11 L24 20 L31 14 L33 27 Z" fillOpacity="0.35" />
            <rect x="8" y="27" width="24" height="3.5" rx="1.5" />
            <circle cx="20" cy="10" r="2" />
          </g>
        )}
        {av.glyph === 'comet' && (
          <g fill="none" stroke={av.accent} strokeWidth="2.2" strokeLinecap="round">
            <line x1="8" y1="28" x2="22" y2="16" opacity="0.5" />
            <line x1="12" y1="30" x2="24" y2="20" opacity="0.8" />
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
  width = 120,
  height = 56,
}: {
  skinId?: string;
  contrailId?: string;
  rarity?: Rarity;
  width?: number;
  height?: number;
}) {
  const skinItem = getCosmetic(skinId, 'planeSkin');
  const contrailItem = getCosmetic(contrailId, 'contrail');
  const s = skinItem.planeSkin!;
  const c = contrailItem.contrail!;
  const aura = rarity ? RARITY_META[rarity] : RARITY_META[skinItem.rarity];

  return (
    <svg
      viewBox="0 0 140 64"
      width={width}
      height={height}
      aria-label={skinItem.name}
      style={{ overflow: 'visible', display: 'block' }}
    >
      <defs>
        <radialGradient id={`aura-${skinItem.id}`} cx="58%" cy="50%" r="48%">
          <stop offset="0%" stopColor={aura.color} stopOpacity="0.45" />
          <stop offset="100%" stopColor={aura.color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`trail-${contrailItem.id}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={c.secondary} stopOpacity="0" />
          <stop offset="100%" stopColor={c.primary} stopOpacity="0.95" />
        </linearGradient>
      </defs>

      {/* Rarity aura */}
      <ellipse cx="82" cy="32" rx="46" ry="22" fill={`url(#aura-${skinItem.id})`} />

      {/* Contrail */}
      <path d="M8 29 L62 29 L62 35 L8 35 Z" fill={`url(#trail-${contrailItem.id})`} />
      <path d="M18 25 L62 28 L62 30 L18 27 Z" fill={c.primary} opacity="0.45" />
      <path d="M18 39 L62 36 L62 34 L18 37 Z" fill={c.primary} opacity="0.45" />

      {/* Engine glow */}
      <ellipse cx="59" cy="32" rx="7" ry="4" fill={s.engineGlow} opacity="0.95" />

      {/* Wings & Fuselage by shape */}
      <g transform="translate(82, 32)">
        {/* Tail fin */}
        <polygon points="-24,0 -32,-12 -18,-10 -12,0" fill={s.wingColor} />
        <polygon points="-24,0 -30,9 -18,8 -12,0" fill={s.wingColor} opacity="0.85" />
        {/* Main wing */}
        {s.shape === 'delta' || s.shape === 'phantom' || s.shape === 'void' ? (
          <>
            <polygon points="-14,-2 -24,-22 10,-4" fill={s.wingColor} />
            <polygon points="-14,2 -24,22 10,4" fill={s.wingColor} />
          </>
        ) : (
          <>
            <polygon points="-8,-3 -16,-20 4,-18 10,-3" fill={s.wingColor} />
            <polygon points="-8,3 -16,20 4,18 10,3" fill={s.wingColor} />
          </>
        )}
        {/* Fuselage */}
        <path
          d="M-24,-5 L16,-6 C26,-6 34,-2 36,0 C34,2 26,6 16,6 L-24,5 Z"
          fill={s.bodyColor}
          stroke={s.accentColor}
          strokeWidth="1.2"
        />
        {/* Accent racing stripe */}
        <line x1="-18" y1="0" x2="22" y2="0" stroke={s.accentColor} strokeWidth="2.2" strokeLinecap="round" />
        {/* Cockpit */}
        <ellipse cx="13" cy="-1.5" rx="7" ry="2.8" fill={s.cockpitColor} />
      </g>
    </svg>
  );
}

export function CosmeticItemPreview({ item }: { item: CosmeticItem }) {
  if (item.slot === 'planeSkin') {
    return <PlanePreviewSvg skinId={item.id} rarity={item.rarity} width={110} height={52} />;
  }
  if (item.slot === 'avatar') {
    return <PilotAvatar avatarId={item.id} size={48} />;
  }
  if (item.slot === 'border') {
    return <PilotAvatar borderId={item.id} size={48} />;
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
    return <PlanePreviewSvg contrailId={item.id} rarity={item.rarity} width={110} height={52} />;
  }
  if (item.slot === 'effect' && item.effect) {
    return (
      <div className="effect-preview-orb" style={{ borderColor: item.effect.ringColor, boxShadow: `0 0 18px ${item.effect.ringColor}` }}>
        <span style={{ color: item.effect.ringColor, fontWeight: 800, fontSize: 18 }}>✦</span>
      </div>
    );
  }
  return null;
}
