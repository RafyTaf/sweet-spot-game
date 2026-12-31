import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuctionHouseView } from './components/AuctionHouseView';
import { CrateSprite, PilotAvatar } from './components/CosmeticBadge';
import { CrateRevealModal } from './components/CrateRevealModal';
import { FriendsView } from './components/FriendsView';
import {
  ArrowRightIcon,
  CloseIcon,
  HangarIcon,
  MarketIcon,
  PlaneIcon,
  SparkIcon,
  TrophyIcon,
  UsersIcon,
  VolumeOffIcon,
  VolumeOnIcon,
} from './components/Icons';
import { LeaderboardCard } from './components/LeaderboardCard';
import { PlaneFlightCanvas, type FlightPhase } from './components/PlaneFlightCanvas';
import { ProfileView } from './components/ProfileView';
import { SummaryScreen } from './components/SummaryScreen';
import { CATEGORIES, CATEGORY_BY_ID, type CategoryEntry } from './data';
import {
  COSMETIC_BY_ID,
  COSMETIC_CATALOG,
  DEFAULT_EQUIPPED,
  INITIAL_RUN_RARITY,
  RARITY_META,
  getCosmetic,
  stepRunRarity,
  type CosmeticItem,
  type Rarity,
  type RunRarityState,
} from './engine/cosmetics';
import {
  ROUND_SECONDS,
  buildDailyRounds,
  buildPracticeRounds,
  formatDateLabel,
  getNewYorkDateKey,
  loadSavedDaily,
  loadStats,
  recordDailyCompletion,
  saveDailyProgress,
  type DailyStats,
  type RoundConfig,
  type RoundResult,
} from './engine/daily';
import {
  buyAuctionListing,
  buyShopCrate,
  cancelUserListing,
  computeRunRewards,
  createUserListing,
  generateNpcListings,
  localMarketAdapter,
  openCrateFromState,
  simulateMarketActivity,
  type CrateRollResult,
  type EconomyState,
  type OwnedCrate,
} from './engine/economy';
import { buildIndex, matchAnswer, type MatcherIndex } from './engine/matcher';
import {
  evaluateAnswer,
  getSpectrumExamples,
  type RoundEvaluation,
} from './engine/scoring';
import {
  buildDailyLeaderboard,
  createFriendRecord,
  getFriendsDailyStatus,
  loadFriends,
  loadProfile,
  saveFriends,
  saveProfile,
  type FriendRecord,
  type UserProfile,
} from './engine/social';
import { sound } from './engine/sound';
import { preloadCoreSprites } from './engine/sprites';

type Screen = 'home' | 'play' | 'summary' | 'leaderboard' | 'market' | 'friends' | 'profile';
type RunMode = 'daily' | 'sortie' | 'practice';

export function App() {
  const dateKey = useMemo(() => getNewYorkDateKey(), []);
  const [screen, setScreen] = useState<Screen>('home');
  const [muted, setMuted] = useState(() => sound.isMuted());

  const [stats, setStats] = useState<DailyStats>(() => loadStats());
  const [savedDaily, setSavedDaily] = useState(() => loadSavedDaily(dateKey));
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [friends, setFriends] = useState<FriendRecord[]>(() => loadFriends());
  const [economy, setEconomy] = useState<EconomyState>(() => localMarketAdapter.load(dateKey));
  const [marketStatus, setMarketStatus] = useState<string | null>(null);
  const [marketRefreshSalt, setMarketRefreshSalt] = useState(1);

  // Active run state
  const [runMode, setRunMode] = useState<RunMode>('daily');
  const [rounds, setRounds] = useState<RoundConfig[]>(() => buildDailyRounds(dateKey));
  const [roundIdx, setRoundIdx] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [rarityState, setRarityState] = useState<RunRarityState>(INITIAL_RUN_RARITY);
  const [flightPhase, setFlightPhase] = useState<FlightPhase>('cruising');
  const [lastCreditsEarned, setLastCreditsEarned] = useState(0);
  const [lastEarnedCrateId, setLastEarnedCrateId] = useState<string | null>(null);
  const [showSpectrum, setShowSpectrum] = useState(false);
  const [showPractice, setShowPractice] = useState(false);

  // Crate reveal modal
  const [activeCrate, setActiveCrate] = useState<OwnedCrate | null>(null);

  // Round gameplay state
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [inputVal, setInputVal] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [typoSuggestion, setTypoSuggestion] = useState<CategoryEntry | null>(null);
  const [tieOptions, setTieOptions] = useState<CategoryEntry[] | null>(null);
  const [lockedAnswer, setLockedAnswer] = useState<CategoryEntry | null>(null);
  const [lockedEval, setLockedEval] = useState<RoundEvaluation | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Preload all lightweight Blender 3D WebP sprites once on mount
  useEffect(() => {
    const skinIds = COSMETIC_CATALOG.filter((c) => c.slot === 'planeSkin').map((c) => c.id);
    preloadCoreSprites(skinIds);
  }, []);

  // Manage subtle continuous cruise engine hum while in flight
  useEffect(() => {
    if (screen === 'play' && !muted) {
      sound.startCruise();
    } else {
      sound.stopCruise();
    }
    return () => {
      if (screen !== 'play') sound.stopCruise();
    };
  }, [screen, muted]);

  const updateEconomy = useCallback((next: EconomyState) => {
    setEconomy(next);
    localMarketAdapter.save(next);
  }, []);

  const currentRound = rounds[roundIdx] ?? rounds[0];
  const currentCategory = CATEGORY_BY_ID[currentRound.categoryId];

  const categoryIndex = useMemo<MatcherIndex>(
    () => buildIndex(currentCategory),
    [currentCategory]
  );

  const userDailyScore = useMemo(() => {
    if (!savedDaily?.completed) return null;
    return savedDaily.results.reduce((s, r) => s + r.evaluation.score, 0);
  }, [savedDaily]);

  const userDailyBullseyes = useMemo(() => {
    if (!savedDaily?.completed) return 0;
    return savedDaily.results.filter((r) => r.evaluation.tier === 'dead-center').length;
  }, [savedDaily]);

  const leaderboardData = useMemo(
    () =>
      buildDailyLeaderboard({
        dateKey,
        profile,
        userDailyScore,
        userDailyBullseyes,
        friends,
      }),
    [dateKey, profile, userDailyScore, userDailyBullseyes, friends]
  );

  const friendsStatus = useMemo(
    () => getFriendsDailyStatus(dateKey, friends),
    [dateKey, friends]
  );

  const handleUpdateProfile = useCallback((next: UserProfile) => {
    const clean = saveProfile(next);
    setProfile(clean);
  }, []);

  const handleEquipItem = useCallback(
    (item: CosmeticItem) => {
      handleUpdateProfile({
        ...profile,
        equipped: {
          ...profile.equipped,
          [item.slot]: item.id,
        },
      });
    },
    [profile, handleUpdateProfile]
  );

  const handleAddFriend = useCallback(
    (rawHandle: string): string | null => {
      const record = createFriendRecord(rawHandle);
      if (!record) return 'Enter a valid handle.';
      if (record.id === profile.handle.trim().toLowerCase()) {
        return 'That’s your own handle.';
      }
      if (friends.some((f) => f.id === record.id)) {
        return `${record.handle} is already added.`;
      }
      const next = [record, ...friends];
      setFriends(next);
      saveFriends(next);
      return null;
    },
    [friends, profile.handle]
  );

  const handleRemoveFriend = useCallback(
    (id: string) => {
      const next = friends.filter((f) => f.id !== id);
      setFriends(next);
      saveFriends(next);
    },
    [friends]
  );

  const resetRoundUI = useCallback(() => {
    setTimeLeft(ROUND_SECONDS);
    setInputVal('');
    setErrorMsg(null);
    setTypoSuggestion(null);
    setTieOptions(null);
    setLockedAnswer(null);
    setLockedEval(null);
    setShowSpectrum(false);
    setFlightPhase('cruising');
  }, []);

  const startDaily = () => {
    const dailyRounds = buildDailyRounds(dateKey);
    const existing = loadSavedDaily(dateKey);
    setRunMode('daily');
    setRounds(dailyRounds);

    if (existing && existing.completed) {
      setResults(existing.results);
      let rState = INITIAL_RUN_RARITY;
      for (const res of existing.results) {
        rState = stepRunRarity(rState, res.evaluation.tier, res.evaluation.score).next;
      }
      setRarityState(rState);
      setLastCreditsEarned(0);
      setLastEarnedCrateId(null);
      setScreen('summary');
      return;
    }

    if (existing && existing.results.length > 0 && existing.results.length < dailyRounds.length) {
      setResults(existing.results);
      setRoundIdx(existing.results.length);
      let rState = INITIAL_RUN_RARITY;
      for (const res of existing.results) {
        rState = stepRunRarity(rState, res.evaluation.tier, res.evaluation.score).next;
      }
      setRarityState(rState);
    } else {
      setResults([]);
      setRoundIdx(0);
      setRarityState(INITIAL_RUN_RARITY);
    }
    resetRoundUI();
    sound.playTakeoff();
    setScreen('play');
  };

  const startSortie = () => {
    const sortieRounds = buildPracticeRounds();
    setRunMode('sortie');
    setRounds(sortieRounds);
    setResults([]);
    setRoundIdx(0);
    setRarityState(INITIAL_RUN_RARITY);
    setLastCreditsEarned(0);
    setLastEarnedCrateId(null);
    resetRoundUI();
    sound.playTakeoff();
    setScreen('play');
  };

  const startPractice = (categoryId?: string) => {
    const pRounds = buildPracticeRounds(categoryId);
    setRunMode(categoryId ? 'practice' : 'sortie');
    setRounds(pRounds);
    setResults([]);
    setRoundIdx(0);
    setRarityState(INITIAL_RUN_RARITY);
    setLastCreditsEarned(0);
    setLastEarnedCrateId(null);
    resetRoundUI();
    sound.playTakeoff();
    setScreen('play');
  };

  useEffect(() => {
    if (screen === 'play' && flightPhase === 'cruising') {
      const id = window.setTimeout(() => inputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
  }, [screen, roundIdx, flightPhase]);

  const lockInAnswer = useCallback(
    (entry: CategoryEntry | null) => {
      if (flightPhase !== 'cruising') return;
      const evaluation = evaluateAnswer(entry ? entry.popularity : null, currentRound.zone);
      const timeUsed = ROUND_SECONDS - timeLeft;

      if (entry) sound.playLockIn();

      const step = stepRunRarity(rarityState, evaluation.tier, evaluation.score);

      setLockedAnswer(entry);
      setLockedEval(evaluation);
      setRarityState(step.next);
      setErrorMsg(null);
      setTypoSuggestion(null);
      setTieOptions(null);
      setFlightPhase('revealing');

      if (step.event === 'instant-upgrade' || step.event === 'charge-upgrade') {
        window.setTimeout(() => sound.playRarityUp(), 2450);
      } else if (step.event === 'downgrade') {
        window.setTimeout(() => sound.playRarityDown(), 2450);
      }

      const roundResult: RoundResult = {
        roundIndex: currentRound.roundIndex,
        categoryId: currentRound.categoryId,
        zone: currentRound.zone,
        answer: entry,
        evaluation,
        timeUsedSeconds: timeUsed,
      };

      setResults((prev) => {
        const next = [...prev, roundResult];
        if (runMode === 'daily') {
          const completed = next.length >= rounds.length;
          const run = { dateKey, results: next, completed };
          saveDailyProgress(run);
          setSavedDaily(run);
          if (completed) {
            const updatedStats = recordDailyCompletion(dateKey, next);
            setStats(updatedStats);
          }
        }
        return next;
      });
    },
    [flightPhase, currentRound, timeLeft, rarityState, runMode, rounds.length, dateKey]
  );

  // Countdown timer
  useEffect(() => {
    if (screen !== 'play' || flightPhase !== 'cruising') return;
    if (timeLeft <= 0) {
      lockInAnswer(null);
      return;
    }
    const id = window.setTimeout(() => {
      const next = timeLeft - 1;
      setTimeLeft(next);
      if (next <= 5 && next > 0) sound.playTick();
    }, 1000);
    return () => window.clearTimeout(id);
  }, [screen, flightPhase, timeLeft, lockInAnswer]);

  const triggerError = (msg: string) => {
    setErrorMsg(msg);
    setShake(true);
    sound.playError();
    window.setTimeout(() => setShake(false), 360);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (flightPhase !== 'cruising') return;

    if (typoSuggestion) {
      lockInAnswer(typoSuggestion);
      return;
    }

    const trimmed = inputVal.trim();
    if (!trimmed) return;

    const match = matchAnswer(categoryIndex, trimmed);
    if (match.kind === 'exact') {
      lockInAnswer(match.entry);
    } else if (match.kind === 'corrected') {
      setTypoSuggestion(match.entry);
      setTieOptions(null);
      setErrorMsg(null);
    } else if (match.kind === 'tie') {
      setTieOptions(match.options);
      setTypoSuggestion(null);
      setErrorMsg(null);
    } else {
      setTypoSuggestion(null);
      setTieOptions(null);
      triggerError(`Not in ${currentCategory.title}`);
    }
  };

  const handleInputChange = (val: string) => {
    setInputVal(val);
    if (typoSuggestion) setTypoSuggestion(null);
    if (tieOptions) setTieOptions(null);
    if (errorMsg) setErrorMsg(null);
  };

  const handleNextRound = useCallback(() => {
    sound.playUiTap();
    if (roundIdx + 1 >= rounds.length) {
      sound.playBarrierBreak();
      setFlightPhase('finale');
    } else {
      setRoundIdx((i) => i + 1);
      resetRoundUI();
    }
  }, [roundIdx, rounds.length, resetRoundUI]);

  // Allow Enter key to advance smoothly when settled
  useEffect(() => {
    if (screen !== 'play' || flightPhase !== 'settled') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleNextRound();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, flightPhase, handleNextRound]);

  const handleFinaleComplete = useCallback(() => {
    const totalScore = results.reduce((s, r) => s + r.evaluation.score, 0);
    const bullseyes = results.filter((r) => r.evaluation.tier === 'dead-center').length;
    const rewardMode = runMode === 'daily' ? 'daily' : 'sortie';
    const reward = computeRunRewards({
      totalScore,
      bullseyes,
      finalRarity: rarityState.rarity,
      mode: rewardMode,
    });

    const nextEcon: EconomyState = {
      ...economy,
      credits: economy.credits + reward.creditsEarned,
      crates: [reward.crate, ...economy.crates],
    };
    updateEconomy(nextEcon);
    setLastCreditsEarned(reward.creditsEarned);
    setLastEarnedCrateId(reward.crate.id);
    setFlightPhase('crate-ready');
  }, [results, runMode, rarityState.rarity, economy, updateEconomy]);

  const handleRollCrate = useCallback(
    (crateId: string): CrateRollResult | null => {
      const opened = openCrateFromState(economy, crateId);
      if (!opened) return null;
      updateEconomy(opened.nextState);
      return opened.result;
    },
    [economy, updateEconomy]
  );

  // Market handlers
  const handleBuyListing = (listingId: string) => {
    const res = buyAuctionListing(economy, listingId);
    if (!res) {
      setMarketStatus('Not enough credits.');
      return;
    }
    updateEconomy(res.nextState);
    setMarketStatus(`Bought ${res.item.name}.`);
  };

  const handleCreateListing = (itemId: string, price: number) => {
    const next = createUserListing(economy, itemId, price, profile.handle);
    if (!next) {
      setMarketStatus('Need an extra copy to list starter gear.');
      return;
    }
    const item = COSMETIC_BY_ID[itemId];
    if (item && (next.ownedCounts[itemId] ?? 0) === 0 && profile.equipped[item.slot] === itemId) {
      handleUpdateProfile({
        ...profile,
        equipped: {
          ...profile.equipped,
          [item.slot]: DEFAULT_EQUIPPED[item.slot],
        },
      });
    }
    updateEconomy(next);
    setMarketStatus(`Listed ${item?.name ?? 'item'} for ${Math.round(price)} ✦.`);
  };

  const handleCancelListing = (listingId: string) => {
    const next = cancelUserListing(economy, listingId);
    if (!next) return;
    updateEconomy(next);
    setMarketStatus('Listing canceled.');
  };

  const handleBuyShopCrate = (rarity: Rarity) => {
    const res = buyShopCrate(economy, rarity);
    if (!res) {
      setMarketStatus('Not enough credits.');
      return;
    }
    updateEconomy(res.nextState);
    setMarketStatus(null);
    setActiveCrate(res.crate);
  };

  const handleRefreshMarket = () => {
    const userListings = economy.listings.filter((l) => l.isUserListing);
    const freshNpc = generateNpcListings(dateKey, marketRefreshSalt);
    setMarketRefreshSalt((s) => s + 1);
    updateEconomy({
      ...economy,
      listings: [...userListings, ...freshNpc],
    });
    setMarketStatus('Market refreshed.');
  };

  const handleCheckSales = () => {
    const { nextState, newSales } = simulateMarketActivity(economy);
    updateEconomy(nextState);
    if (newSales.length > 0) {
      const total = newSales.reduce((s, x) => s + x.price, 0);
      sound.playPurchase();
      setMarketStatus(`Sold ${newSales.length} item${newSales.length > 1 ? 's' : ''} for +${total} ✦.`);
    } else {
      setMarketStatus('No buyers yet — try again or lower price.');
    }
  };

  const spectrum = useMemo(() => {
    if (flightPhase !== 'settled' || !lockedEval) return null;
    return getSpectrumExamples(currentCategory, currentRound.zone, lockedAnswer?.name);
  }, [flightPhase, lockedEval, currentCategory, currentRound.zone, lockedAnswer]);

  const runningScore = results.reduce((sum, r) => sum + r.evaluation.score, 0);
  const dailyDone = Boolean(savedDaily?.completed);
  const equippedTitle = getCosmetic(profile.equipped.title, 'title');
  const equippedSkin = getCosmetic(profile.equipped.planeSkin, 'planeSkin');
  const unopenedLastCrate = lastEarnedCrateId
    ? economy.crates.find((c) => c.id === lastEarnedCrateId) ?? null
    : null;

  // ===== FULL-BLEED GAMEPLAY VIEWPORT =====
  if (screen === 'play') {
    return (
      <div className="play-shell">
        <PlaneFlightCanvas
          phase={flightPhase}
          zone={currentRound.zone}
          targetPopularity={lockedAnswer ? lockedAnswer.popularity : null}
          evaluation={lockedEval}
          rarityState={rarityState}
          skinId={profile.equipped.planeSkin}
          contrailId={profile.equipped.contrail}
          effectId={profile.equipped.effect}
          roundKey={`${runMode}-${roundIdx}-${currentRound.categoryId}-${currentRound.zone.bullseye}`}
          onRevealComplete={() => setFlightPhase('settled')}
          onFinaleComplete={handleFinaleComplete}
        />

        {/* Minimal Floating Top HUD */}
        <div className="play-top-hud">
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

          <div className="play-hud-right">
            <span className="hud-score">{runningScore}</span>
            <span className={`hud-timer ${timeLeft <= 7 && flightPhase === 'cruising' ? 'urgent' : ''}`}>
              {flightPhase === 'cruising' ? `${timeLeft}s` : ''}
            </span>
            <button
              type="button"
              className="hud-icon-btn"
              onClick={() => setMuted(sound.toggleMute())}
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeOffIcon size={16} /> : <VolumeOnIcon size={16} />}
            </button>
            <button
              type="button"
              className="hud-icon-btn"
              onClick={() => setScreen('home')}
              aria-label="Exit flight"
            >
              <CloseIcon size={16} />
            </button>
          </div>
        </div>

        {/* Clean Floating Prompt + Subtle Visual-Only Target Band */}
        {flightPhase !== 'finale' && flightPhase !== 'crate-ready' && (
          <div className="play-prompt-overlay">
            <div className="play-prompt-text">{currentCategory.prompt}</div>
            <div className="visual-band-hint" aria-label={`Target band ${currentRound.zone.min} to ${currentRound.zone.max} percent`}>
              <div
                className="visual-band-fill"
                style={{
                  left: `${currentRound.zone.min}%`,
                  width: `${currentRound.zone.max - currentRound.zone.min}%`,
                }}
              />
              <div
                className="visual-band-dot"
                style={{ left: `${currentRound.zone.bullseye}%` }}
              />
            </div>
          </div>
        )}

        {/* Bottom Dock: Input while cruising, clean Result drawer when settled */}
        <div className="play-bottom-dock">
          {flightPhase === 'cruising' && (
            <form className="play-input-form" onSubmit={handleSubmit}>
              {typoSuggestion && (
                <button
                  type="button"
                  className="typo-bar"
                  onClick={() => lockInAnswer(typoSuggestion)}
                >
                  <span>Did you mean <strong>{typoSuggestion.name}</strong>?</span>
                  <span className="typo-go">Confirm</span>
                </button>
              )}

              {tieOptions && (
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
              )}

              {errorMsg && <div className="play-err">{errorMsg}</div>}

              <div className="play-input-row">
                <input
                  ref={inputRef}
                  type="text"
                  className={`play-input ${shake ? 'shake' : ''}`}
                  placeholder="Type an answer…"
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
                  className="play-go-btn"
                  disabled={!inputVal.trim() && !typoSuggestion}
                >
                  {typoSuggestion ? 'Yes' : 'Go'}
                </button>
              </div>
            </form>
          )}

          {flightPhase === 'settled' && lockedEval && (
            <div className="play-result-sheet">
              <div className="play-result-top">
                <div style={{ minWidth: 0 }}>
                  <div className="play-result-name">
                    {lockedAnswer ? lockedAnswer.name : 'Time Up'}
                    {lockedAnswer && (
                      <span className="play-result-pct">
                        {lockedAnswer.popularity.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </div>
                <div className={`play-result-pts tier-${lockedEval.tier}`}>
                  +{lockedEval.score}
                </div>
              </div>

              {showSpectrum && spectrum && (
                <div className="spectrum-grid compact">
                  <div className="spectrum-col">
                    <div className="spectrum-title">Rare</div>
                    {spectrum.obscure.map((item) => (
                      <div key={item.name} className="spectrum-item">
                        <span>{item.name}</span>
                        <span>{item.popularity.toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                  <div className="spectrum-col sweet">
                    <div className="spectrum-title">Sweet Spot</div>
                    {spectrum.sweetSpot.map((item) => (
                      <div key={item.name} className="spectrum-item">
                        <span>{item.name}</span>
                        <span>{item.popularity.toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                  <div className="spectrum-col">
                    <div className="spectrum-title">Obvious</div>
                    {spectrum.obvious.map((item) => (
                      <div key={item.name} className="spectrum-item">
                        <span>{item.name}</span>
                        <span>{item.popularity.toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="play-result-actions">
                <button
                  type="button"
                  className="play-examples-btn"
                  onClick={() => setShowSpectrum((v) => !v)}
                >
                  {showSpectrum ? 'Hide' : 'Examples'}
                </button>
                <button type="button" className="primary-btn" onClick={handleNextRound}>
                  <span>{roundIdx + 1 >= rounds.length ? 'Final Flight' : 'Next'}</span>
                  <ArrowRightIcon size={16} />
                </button>
              </div>
            </div>
          )}

          {flightPhase === 'crate-ready' && (
            <div className="play-result-sheet">
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  sound.playUiTap();
                  const earned = economy.crates.find((c) => c.id === lastEarnedCrateId) ?? economy.crates[0] ?? null;
                  setScreen('summary');
                  if (earned) setActiveCrate(earned);
                }}
              >
                <span>Collect Supply Drop</span>
                <ArrowRightIcon size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ===== LOBBY & MENU SCREENS =====
  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => {
            sound.playUiTap();
            setScreen('home');
          }}
        >
          <PlaneIcon size={18} />
          <span>Sweet Spot</span>
        </button>

        <div className="topbar-actions">
          <button
            type="button"
            className="credits-top-btn"
            onClick={() => {
              sound.playUiTap();
              setScreen('market');
            }}
            title="Sky Credits"
          >
            <SparkIcon size={12} />
            <span>{economy.credits.toLocaleString()}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMuted(sound.toggleMute())}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeOffIcon size={17} /> : <VolumeOnIcon size={17} />}
          </button>
        </div>
      </header>

      {screen === 'home' && (
        <div className="lobby-stack">
          {/* Live Animated 3D Plane Sky Hero */}
          <section className="lobby-hero-stage">
            <PlaneFlightCanvas
              phase="cruising"
              zone={{ min: 35, max: 55, bullseye: 45 }}
              targetPopularity={null}
              evaluation={null}
              rarityState={{
                rarity: equippedSkin.rarity,
                buffCharge: 0,
                streak: 0,
                damageLevel: 0,
              }}
              skinId={profile.equipped.planeSkin}
              contrailId={profile.equipped.contrail}
              effectId={profile.equipped.effect}
              roundKey="lobby-ambient"
              ambientOnly
            />
            <div className="lobby-hero-overlay">
              <button
                type="button"
                className="lobby-pilot-badge"
                onClick={() => {
                  sound.playUiTap();
                  setScreen('profile');
                }}
              >
                <PilotAvatar
                  avatarId={profile.equipped.avatar}
                  borderId={profile.equipped.border}
                  size={34}
                />
                <div style={{ textAlign: 'left' }}>
                  <div className="lobby-pilot-name">{profile.handle}</div>
                  <div
                    className="pilot-title-tag"
                    style={{ color: RARITY_META[equippedTitle.rarity].color }}
                  >
                    {equippedTitle.titleText}
                  </div>
                </div>
              </button>
              <span className="lobby-date-tag">{formatDateLabel(dateKey)}</span>
            </div>
          </section>

          {economy.crates.length > 0 && (
            <button
              type="button"
              className="crate-banner-cta"
              onClick={() => setActiveCrate(economy.crates[0])}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <CrateSprite rarity={economy.crates[0].rarity} size={26} />
                <span>{economy.crates.length} Supply Drop{economy.crates.length > 1 ? 's' : ''} ready</span>
              </span>
              <strong>Open</strong>
            </button>
          )}

          {/* Primary Play Actions */}
          <div className="lobby-actions">
            <button type="button" className="primary-btn hero-play-btn" onClick={startDaily}>
              {dailyDone
                ? `Daily Complete · ${userDailyScore}/500`
                : savedDaily && savedDaily.results.length > 0
                  ? `Resume Daily (${savedDaily.results.length}/${rounds.length})`
                  : 'Play Daily Flight'}
            </button>

            <button type="button" className="sortie-btn" onClick={startSortie}>
              <span>Sortie Flight</span>
              <span className="sortie-sub">Earn a Supply Drop</span>
            </button>
          </div>

          {/* Minimal 4-Number Stats Strip */}
          <div className="stats-strip">
            <div className="stat-cell">
              <div className="stat-val">{stats.currentStreak}</div>
              <div className="stat-lbl">Streak</div>
            </div>
            <div className="stat-cell">
              <div className="stat-val">{stats.gamesPlayed}</div>
              <div className="stat-lbl">Dailies</div>
            </div>
            <div className="stat-cell">
              <div className="stat-val">{stats.bestScore}</div>
              <div className="stat-lbl">Best</div>
            </div>
            <div className="stat-cell">
              <div className="stat-val">{stats.deadCenters}</div>
              <div className="stat-lbl">Bullseyes</div>
            </div>
          </div>

          {/* Collapsible Practice Categories */}
          <div className="practice-drawer">
            <button
              type="button"
              className="practice-toggle"
              onClick={() => {
                sound.playUiTap();
                setShowPractice((v) => !v);
              }}
            >
              <span>Practice by Category</span>
              <span>{showPractice ? '−' : '+'}</span>
            </button>
            {showPractice && (
              <div className="cat-grid" style={{ marginTop: 10 }}>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className="cat-tile"
                    onClick={() => startPractice(cat.id)}
                  >
                    <div className="cat-name">{cat.title}</div>
                    <div className="cat-count">{cat.entries.length}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {screen === 'summary' && (
        <SummaryScreen
          dateKey={dateKey}
          mode={runMode}
          results={results}
          stats={stats}
          leaderboard={leaderboardData}
          finalRarity={rarityState.rarity}
          creditsEarned={lastCreditsEarned}
          unopenedCrate={unopenedLastCrate}
          onOpenCrate={(crate) => setActiveCrate(crate)}
          onPlaySortie={startSortie}
          onOpenMarket={() => setScreen('market')}
          onGoHome={() => setScreen('home')}
          onManageFriends={() => setScreen('friends')}
        />
      )}

      {screen === 'leaderboard' && (
        <LeaderboardCard
          dateKey={dateKey}
          data={leaderboardData}
          onPlayDaily={startDaily}
          onManageFriends={() => setScreen('friends')}
        />
      )}

      {screen === 'market' && (
        <AuctionHouseView
          economy={economy}
          onBuyListing={handleBuyListing}
          onCreateListing={handleCreateListing}
          onCancelListing={handleCancelListing}
          onBuyCrate={handleBuyShopCrate}
          onRefreshMarket={handleRefreshMarket}
          onCheckSales={handleCheckSales}
          statusMessage={marketStatus}
        />
      )}

      {screen === 'friends' && (
        <FriendsView
          friendsStatus={friendsStatus}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onOpenLeaderboard={() => setScreen('leaderboard')}
        />
      )}

      {screen === 'profile' && (
        <ProfileView
          profile={profile}
          stats={stats}
          economy={economy}
          onUpdateProfile={handleUpdateProfile}
          onOpenCrate={(crate) => setActiveCrate(crate)}
        />
      )}

      {/* Clean Bottom Tab Bar (Mobile-Game Style) */}
      <nav className="bottom-nav" aria-label="Main navigation">
        <button
          type="button"
          className={`bnav-tab ${screen === 'home' || screen === 'summary' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setScreen('home');
          }}
        >
          <PlaneIcon size={19} />
          <span>Fly</span>
        </button>
        <button
          type="button"
          className={`bnav-tab ${screen === 'leaderboard' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setScreen('leaderboard');
          }}
        >
          <TrophyIcon size={19} />
          <span>Ranks</span>
        </button>
        <button
          type="button"
          className={`bnav-tab ${screen === 'market' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setScreen('market');
          }}
        >
          <MarketIcon size={19} />
          <span>Market</span>
        </button>
        <button
          type="button"
          className={`bnav-tab ${screen === 'friends' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setScreen('friends');
          }}
        >
          <UsersIcon size={19} />
          <span>Friends</span>
        </button>
        <button
          type="button"
          className={`bnav-tab ${screen === 'profile' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setScreen('profile');
          }}
        >
          <HangarIcon size={19} />
          <span>Hangar</span>
          {economy.crates.length > 0 && <span className="nav-badge">{economy.crates.length}</span>}
        </button>
      </nav>

      {activeCrate && (
        <CrateRevealModal
          crate={activeCrate}
          onRoll={handleRollCrate}
          onEquip={handleEquipItem}
          onClose={() => setActiveCrate(null)}
        />
      )}
    </div>
  );
}

export default App;
