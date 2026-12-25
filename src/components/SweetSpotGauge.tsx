import { useEffect, useRef, useState } from 'react';
import type { RoundEvaluation, TargetZone } from '../engine/scoring';
import { sound } from '../engine/sound';

interface SweetSpotGaugeProps {
  zone: TargetZone;
  targetPopularity: number | null;
  evaluation: RoundEvaluation | null;
  revealing: boolean;
  onRevealComplete: () => void;
}

const SPARKS = [
  { dx: '-44px', dy: '-26px', delay: '0ms' },
  { dx: '-24px', dy: '-42px', delay: '20ms' },
  { dx: '0px', dy: '-48px', delay: '10ms' },
  { dx: '26px', dy: '-40px', delay: '30ms' },
  { dx: '44px', dy: '-22px', delay: '15ms' },
  { dx: '48px', dy: '6px', delay: '25ms' },
  { dx: '34px', dy: '32px', delay: '35ms' },
  { dx: '10px', dy: '42px', delay: '10ms' },
  { dx: '-18px', dy: '40px', delay: '20ms' },
  { dx: '-40px', dy: '26px', delay: '30ms' },
  { dx: '-48px', dy: '2px', delay: '15ms' },
  { dx: '18px', dy: '-24px', delay: '40ms' },
];

export function SweetSpotGauge({
  zone,
  targetPopularity,
  evaluation,
  revealing,
  onRevealComplete,
}: SweetSpotGaugeProps) {
  const [needlePos, setNeedlePos] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  const onCompleteRef = useRef(onRevealComplete);
  onCompleteRef.current = onRevealComplete;

  useEffect(() => {
    if (!revealing) {
      if (targetPopularity === null) {
        setNeedlePos(null);
        setSettled(false);
      }
      return;
    }

    // Timeout case: no sweep needed
    if (targetPopularity === null) {
      setNeedlePos(null);
      setSettled(true);
      sound.revealTier('timeout');
      onCompleteRef.current();
      return;
    }

    setSettled(false);
    const startVal = targetPopularity > 50 ? 4 : 92;
    const duration = 1550;
    const startTime = performance.now();
    let lastTickPos = startVal;
    let rafId = 0;

    // Dramatic ease-out with slight suspenseful glide into the landing spot
    const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Add a tiny decaying oscillation early in the sweep for tactile needle momentum
      const eased = easeOutQuart(t);
      const wobble = t < 0.7 ? Math.sin(t * Math.PI * 3.5) * (1 - t) * 7 : 0;
      const rawPos = startVal + (targetPopularity - startVal) * eased + wobble;
      const clamped = Math.max(0.1, Math.min(99.5, rawPos));

      setNeedlePos(clamped);

      if (Math.abs(clamped - lastTickPos) >= 4.2 && t < 0.96) {
        sound.tick(1 - t * 0.45);
        lastTickPos = clamped;
      }

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        setNeedlePos(targetPopularity);
        setSettled(true);
        if (evaluation) {
          sound.revealTier(evaluation.tier);
        }
        onCompleteRef.current();
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [revealing, targetPopularity, evaluation]);

  const tierClass = settled && evaluation ? `tier-${evaluation.tier}` : '';
  const isDeadCenter = settled && evaluation?.tier === 'dead-center';

  return (
    <div className="gauge-wrap" aria-label="Popularity Sweet Spot Gauge">
      <div className="gauge-readout-row">
        {needlePos !== null ? (
          <div className={`gauge-live-pct ${tierClass}`}>
            {needlePos.toFixed(1)}%
          </div>
        ) : (
          <div className="gauge-live-pct idle">
            {settled && evaluation?.tier === 'timeout'
              ? 'Time expired'
              : 'Aim inside the green sweet spot'}
          </div>
        )}

        {settled && evaluation && (
          <div className={`gauge-tier-pill tier-${evaluation.tier}`}>
            {evaluation.emoji} {evaluation.tierLabel}
          </div>
        )}
      </div>

      <div className="gauge-track-outer">
        <div className="gauge-track">
          <div
            className={`gauge-zone-band ${isDeadCenter ? 'locked-dead-center' : ''}`}
            style={{
              left: `${zone.min}%`,
              width: `${zone.max - zone.min}%`,
            }}
          />
          <div
            className="gauge-bullseye-line"
            style={{ left: `${zone.bullseye}%` }}
            title={`Bullseye: ${zone.bullseye}%`}
          />

          {needlePos !== null && (
            <>
              <div
                className={`gauge-needle ${tierClass}`}
                style={{ left: `${needlePos}%` }}
              />
              {isDeadCenter && (
                <>
                  <div className="shockwave-ring" style={{ left: `${needlePos}%` }} />
                  {SPARKS.map((sp, idx) => (
                    <div
                      key={idx}
                      className="spark"
                      style={
                        {
                          left: `${needlePos}%`,
                          '--dx': sp.dx,
                          '--dy': sp.dy,
                          animationDelay: sp.delay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </>
              )}
            </>
          )}
        </div>
      </div>

      <div className="gauge-axis">
        <span>← Obscure (0%)</span>
        <span className="gauge-axis-ticks">25 · 50 · 75</span>
        <span>Obvious (100%) →</span>
      </div>
    </div>
  );
}
