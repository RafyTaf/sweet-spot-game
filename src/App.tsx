import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, type CategoryEntry } from './data';
import { buildIndex, matchAnswer, type MatcherIndex } from './engine/matcher';
import {
  evaluateAnswer,
  getSpectrumExamples,
  type RoundEvaluation,
} from './engine/scoring';
import {
  ROUND_SECONDS,
  buildDailyRounds,
  buildPracticeRounds,
  formatDateLabel,
  getCategory,
  getNewYorkDateKey,
  loadSavedDaily,
  loadStats,
  recordDailyCompletion,
  saveDailyProgress,
  type DailyStats,
  type RoundConfig,
  type RoundResult,
} from './engine/daily';
import { sound } from './engine/sound';
import { SweetSpotGauge } from './components/SweetSpotGauge';
import { SummaryScreen } from './components/SummaryScreen';

type Screen = 'home' | 'play' | 'summary';

export function App() {
  const dateKey = useMemo(() => getNewYorkDateKey(), []);
  const [screen, setScreen] = useState<Screen>('home');
  const [isDaily, setIsDaily] = useState(true);
  const [rounds, setRounds] = useState<RoundConfig[]>(() => buildDailyRounds(dateKey));
  const [roundIdx, setRoundIdx] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [stats, setStats] = useState<DailyStats>(() => loadStats());
  const [muted, setMuted] = useState(() => sound.isMuted());

  // Active round state
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [inputVal, setInputVal] = useState('');
  const [shake, setShake] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [typoSuggestion, setTypoSuggestion] = useState<CategoryEntry | null>(null);
  const [tieOptions, setTieOptions] = useState<CategoryEntry[] | null>(null);

  // Reveal state
  const [lockedAnswer, setLockedAnswer] = useState<CategoryEntry | null>(null);
  const [lockedEval, setLockedEval] = useState<RoundEvaluation | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [revealSettled, setRevealSettled] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const indexCache = useRef<Map<string, MatcherIndex>>(new Map());

  const currentRound = rounds[roundIdx] ?? rounds[0];
  const currentCategory = useMemo(
    () => getCategory(currentRound.categoryId),
    [currentRound.categoryId]
  );

  const currentIndex = useMemo(() => {
    const cached = indexCache.current.get(currentCategory.id);
    if (cached) return cached;
    const built = buildIndex(currentCategory);
    indexCache.current.set(currentCategory.id, built);
    return built;
  }, [currentCategory]);

  const savedDaily = useMemo(() => loadSavedDaily(dateKey), [dateKey, stats]);
  const totalAnswersCount = useMemo(
    () => CATEGORIES.reduce((s, c) => s + c.entries.length, 0),
    []
  );

  const resetRoundUI = useCallback(() => {
    setTimeLeft(ROUND_SECONDS);
    setInputVal('');
    setShake(false);
    setErrorMsg(null);
    setTypoSuggestion(null);
    setTieOptions(null);
    setLockedAnswer(null);
    setLockedEval(null);
    setRevealing(false);
    setRevealSettled(false);
    setTimeout(() => inputRef.current?.focus(), 60);
  }, []);

  const startDaily = useCallback(() => {
    const dailyRounds = buildDailyRounds(dateKey);
    const saved = loadSavedDaily(dateKey);
    setIsDaily(true);
    setRounds(dailyRounds);

    if (saved && saved.completed) {
      setResults(saved.results);
      setScreen('summary');
      return;
    }

    if (saved && saved.results.length > 0 && saved.results.length < dailyRounds.length) {
      setResults(saved.results);
      setRoundIdx(saved.results.length);
    } else {
      setResults([]);
      setRoundIdx(0);
    }
    setScreen('play');
    resetRoundUI();
  }, [dateKey, resetRoundUI]);

  const startPractice = useCallback(
    (categoryId?: string) => {
      const pRounds = buildPracticeRounds(categoryId);
      setIsDaily(false);
      setRounds(pRounds);
      setResults([]);
      setRoundIdx(0);
      setScreen('play');
      resetRoundUI();
    },
    [resetRoundUI]
  );

  const lockInAnswer = useCallback(
    (entry: CategoryEntry | null) => {
      if (revealing || revealSettled) return;
      const evaluation = evaluateAnswer(entry ? entry.popularity : null, currentRound.zone);
      setLockedAnswer(entry);
      setLockedEval(evaluation);
      setErrorMsg(null);
      setTypoSuggestion(null);
      setTieOptions(null);
      setRevealing(true);
      setRevealSettled(false);

      const roundResult: RoundResult = {
        roundIndex: currentRound.roundIndex,
        categoryId: currentRound.categoryId,
        zone: currentRound.zone,
        answer: entry,
        evaluation,
        timeUsedSeconds: ROUND_SECONDS - timeLeft,
      };

      setResults((prev) => {
        const next = [...prev, roundResult];
        if (isDaily) {
          const completed = next.length >= rounds.length;
          saveDailyProgress({ dateKey, results: next, completed });
          if (completed) {
            setStats(recordDailyCompletion(dateKey, next));
          }
        }
        return next;
      });
    },
    [currentRound, dateKey, isDaily, revealSettled, revealing, rounds.length, timeLeft]
  );

  // Countdown timer during active guessing
  useEffect(() => {
    if (screen !== 'play' || revealing || revealSettled) return;
    if (timeLeft <= 0) {
      lockInAnswer(null);
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, revealing, revealSettled, timeLeft, lockInAnswer]);

  const handleNextRound = useCallback(() => {
    if (roundIdx + 1 >= rounds.length) {
      setScreen('summary');
    } else {
      setRoundIdx((i) => i + 1);
      resetRoundUI();
    }
  }, [roundIdx, rounds.length, resetRoundUI]);

  // Allow Enter key to advance once reveal has settled
  useEffect(() => {
    if (screen !== 'play' || !revealSettled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, revealSettled, handleNextRound]);

  const triggerShake = (msg: string) => {
    setErrorMsg(msg);
    setShake(false);
    requestAnimationFrame(() => setShake(true));
    sound.invalid();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (revealing || revealSettled) return;

    // If a typo suggestion is active and the user hits Enter without changing text, confirm it!
    if (typoSuggestion) {
      lockInAnswer(typoSuggestion);
      return;
    }

    const res = matchAnswer(currentIndex, inputVal);
    if (res.kind === 'empty') return;

    if (res.kind === 'exact') {
      lockInAnswer(res.entry);
      return;
    }

    if (res.kind === 'corrected') {
      setErrorMsg(null);
      setTieOptions(null);
      setTypoSuggestion(res.entry);
      sound.hint();
      return;
    }

    if (res.kind === 'tie') {
      setErrorMsg(null);
      setTypoSuggestion(null);
      setTieOptions(res.options);
      sound.hint();
      return;
    }

    setTypoSuggestion(null);
    setTieOptions(null);
    triggerShake(`"${res.typed}" isn't on the list — keep going!`);
  };

  const handleInputChange = (val: string) => {
    setInputVal(val);
    if (typoSuggestion) setTypoSuggestion(null);
    if (tieOptions) setTieOptions(null);
    if (errorMsg) setErrorMsg(null);
  };

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const runningScore = results.reduce((s, r) => s + r.evaluation.score, 0);
  const spectrum = useMemo(() => {
    if (!revealSettled) return null;
    return getSpectrumExamples(currentCategory, currentRound.zone, lockedAnswer?.name);
  }, [revealSettled, currentCategory, currentRound.zone, lockedAnswer]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => setScreen('home')}>
          <div className="brand-mark" aria-hidden="true">🎯</div>
          <div>
            <div className="brand-title">Hit the Sweet Spot</div>
            <div className="brand-sub">
              {screen === 'play'
                ? isDaily
                  ? `Daily • ${formatDateLabel(dateKey)}`
                  : 'Practice Mode'
                : 'Not too obvious. Not too obscure.'}
            </div>
          </div>
        </button>

        <div className="topbar-actions">
          {screen !== 'home' && (
            <button type="button" className="icon-btn" onClick={() => setScreen('home')}>
              Home
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Sound off' : 'Sound on'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>
      </header>

      {screen === 'home' && (
        <>
          <section className="card hero-card">
            <div className="hero-badge">
              <span>📅</span>
              <span>Daily Puzzle • {formatDateLabel(dateKey)}</span>
            </div>
            <h1 className="hero-title">Land right in the middle.</h1>
            <p className="hero-desc">
              Every prompt has hundreds of valid answers. Aim for the target popularity band — too
              obvious overshoots, too obscure undershoots.
            </p>

            <button type="button" className="primary-btn" onClick={startDaily}>
              {savedDaily?.completed
                ? '✓ View Today’s Daily Score'
                : savedDaily && savedDaily.results.length > 0
                  ? `Resume Daily Run (${savedDaily.results.length}/${rounds.length})`
                  : '🎯 Play Today’s 5-Round Daily'}
            </button>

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

          <section className="card card-compact">
            <div className="section-label">
              <span>Practice Any Category</span>
              <span style={{ fontFamily: 'var(--ss-font-mono)' }}>
                {totalAnswersCount.toLocaleString()} answers
              </span>
            </div>
            <button
              type="button"
              className="secondary-btn"
              style={{ marginBottom: 10 }}
              onClick={() => startPractice()}
            >
              🎲 Random 5-Round Practice
            </button>
            <div className="cat-grid">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className="cat-tile"
                  onClick={() => startPractice(cat.id)}
                >
                  <span className="cat-icon">{cat.icon}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="cat-name">{cat.title}</div>
                    <div className="cat-count">{cat.entries.length} entries</div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="card card-compact">
            <div className="section-label">How It Works</div>
            <ul className="how-to-list">
              <li>
                <span>🎯</span>
                <span>
                  Each round gives an open prompt and a <strong>Target Sweet Spot</strong> (e.g.,
                  12%–22% popularity).
                </span>
              </li>
              <li>
                <span>⏱️</span>
                <span>
                  You have <strong>30 seconds</strong>. Unrecognized guesses only cost time — close
                  typos let you confirm with Enter.
                </span>
              </li>
              <li>
                <span>✨</span>
                <span>
                  Land inside the zone for <strong>83–97 pts</strong>, or hit{' '}
                  <strong>Dead Center</strong> for a perfect <strong>100</strong>.
                </span>
              </li>
            </ul>
          </section>
        </>
      )}

      {screen === 'play' && (
        <>
          <div className="round-hud">
            <div className="round-dots" aria-label={`Round ${roundIdx + 1} of ${rounds.length}`}>
              {rounds.map((r, i) => {
                const done = results[i];
                const cls = done
                  ? `tier-${done.evaluation.tier}`
                  : i === roundIdx
                    ? 'active'
                    : '';
                return <div key={r.roundIndex} className={`round-dot ${cls}`} />;
              })}
            </div>
            <div className="score-pill">
              Score: {runningScore}
            </div>
          </div>

          <section className="card">
            <div className="prompt-header">
              <div className="prompt-cat">
                <span>{currentCategory.icon}</span>
                <span>
                  Round {roundIdx + 1}/{rounds.length} · {currentCategory.title}
                </span>
              </div>
              <div className={`timer-badge ${timeLeft <= 7 && !revealing && !revealSettled ? 'urgent' : ''}`}>
                {revealing || revealSettled ? 'LOCKED' : `${timeLeft}s`}
              </div>
            </div>

            <div className="timer-bar-wrap">
              <div
                className={`timer-bar-fill ${timeLeft <= 7 ? 'urgent' : ''}`}
                style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }}
              />
            </div>

            <h2 className="prompt-text">{currentCategory.prompt}</h2>
            <div className="target-callout">
              <span className="target-chip">
                Target: {currentRound.zone.min}%–{currentRound.zone.max}%
              </span>
              <span className="bullseye-chip">
                Bullseye: {currentRound.zone.bullseye}%
              </span>
            </div>

            <SweetSpotGauge
              key={`${roundIdx}-${currentRound.categoryId}-${currentRound.zone.bullseye}`}
              zone={currentRound.zone}
              targetPopularity={lockedAnswer ? lockedAnswer.popularity : null}
              evaluation={lockedEval}
              revealing={revealing}
              onRevealComplete={() => {
                setRevealing(false);
                setRevealSettled(true);
              }}
            />

            {!revealing && !revealSettled && (
              <form className="input-area" onSubmit={handleSubmit} style={{ marginTop: 14 }}>
                {typoSuggestion && (
                  <div
                    role="button"
                    tabIndex={0}
                    className="feedback-banner typo"
                    onClick={() => lockInAnswer(typoSuggestion)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        lockInAnswer(typoSuggestion);
                      }
                    }}
                  >
                    <span>
                      Did you mean <strong>{typoSuggestion.name}</strong>?
                    </span>
                    <span className="typo-confirm-chip">Enter / Tap</span>
                  </div>
                )}

                {tieOptions && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 12, color: 'var(--ss-text-muted)', fontWeight: 600 }}>
                      Which one did you mean? Tap to lock in:
                    </div>
                    <div className="tie-chips">
                      {tieOptions.map((opt) => (
                        <button
                          key={opt.name}
                          type="button"
                          className="tie-chip"
                          onClick={() => lockInAnswer(opt)}
                        >
                          {opt.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {errorMsg && <div className="feedback-banner error">{errorMsg}</div>}

                <div className="input-row">
                  <input
                    ref={inputRef}
                    type="text"
                    className={`answer-input ${shake ? 'shake' : ''}`}
                    placeholder="Type an answer..."
                    value={inputVal}
                    onChange={(e) => handleInputChange(e.target.value)}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    enterKeyHint="go"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="submit-btn"
                    disabled={!inputVal.trim() && !typoSuggestion}
                  >
                    {typoSuggestion ? 'Confirm' : 'Lock In'}
                  </button>
                </div>
              </form>
            )}

            {revealSettled && lockedEval && (
              <div className="reveal-box">
                <div className="reveal-headline">
                  <div style={{ minWidth: 0 }}>
                    <div className="reveal-answer-name">
                      {lockedAnswer ? lockedAnswer.name : 'No answer submitted'}
                    </div>
                    <div className="reveal-direction">{lockedEval.directionLabel}</div>
                  </div>
                  <div className={`reveal-pts tier-${lockedEval.tier}`}>
                    +{lockedEval.score}
                  </div>
                </div>

                {spectrum && (
                  <div className="spectrum-grid">
                    <div className="spectrum-col">
                      <div className="spectrum-title">Super Rare</div>
                      {spectrum.obscure.map((item) => (
                        <div key={item.name} className="spectrum-item">
                          <span>{item.name}</span>
                          <span>{item.popularity.toFixed(1)}%</span>
                        </div>
                      ))}
                    </div>
                    <div className="spectrum-col sweet">
                      <div className="spectrum-title">Sweet Spot 🎯</div>
                      {spectrum.sweetSpot.map((item) => (
                        <div key={item.name} className="spectrum-item">
                          <span>{item.name}</span>
                          <span>{item.popularity.toFixed(1)}%</span>
                        </div>
                      ))}
                    </div>
                    <div className="spectrum-col">
                      <div className="spectrum-title">Too Obvious</div>
                      {spectrum.obvious.map((item) => (
                        <div key={item.name} className="spectrum-item">
                          <span>{item.name}</span>
                          <span>{item.popularity.toFixed(1)}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button type="button" className="primary-btn" onClick={handleNextRound}>
                  {roundIdx + 1 >= rounds.length ? 'See Final Score →' : 'Next Round →'}
                </button>
              </div>
            )}
          </section>
        </>
      )}

      {screen === 'summary' && (
        <SummaryScreen
          dateKey={dateKey}
          isDaily={isDaily}
          results={results}
          stats={stats}
          onPlayPractice={() => startPractice()}
          onGoHome={() => setScreen('home')}
        />
      )}
    </div>
  );
}

export default App;
