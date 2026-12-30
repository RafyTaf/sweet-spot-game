import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuctionHouseView } from './components/AuctionHouseView';
import { PilotAvatar, PlanePreviewSvg, RarityPill } from './components/CosmeticBadge';
import { CrateRevealModal } from './components/CrateRevealModal';
import { FriendsView } from './components/FriendsView';
import { LeaderboardCard } from './components/LeaderboardCard';
import { PlaneFlightCanvas, type FlightPhase } from './components/PlaneFlightCanvas';
import { ProfileView } from './components/ProfileView';
import { SummaryScreen } from './components/SummaryScreen';
import { CATEGORIES, CATEGORY_BY_ID, type CategoryEntry } from './data';
import {
  COSMETIC_BY_ID,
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
  const [rarityBanner, setRarityBanner] = useState<string | null>(null);
  const [flightPhase, setFlightPhase] = useState<FlightPhase>('cruising');
  const [lastCreditsEarned, setLastCreditsEarned] = useState(0);
  const [lastEarnedCrateId, setLastEarnedCrateId] = useState<string | null>(null);

  // Crate reveal modal state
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

  const totalAnswersCount = useMemo(
    () => CATEGORIES.reduce((sum, c) => sum + c.entries.length, 0),
    []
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
      if (!record) return 'Enter a valid handle (letters, numbers, _ or -).';
      if (record.id === profile.handle.trim().toLowerCase()) {
        return 'That’s your own handle!';
      }
      if (friends.some((f) => f.id === record.id)) {
        return `${record.handle} is already in your squadron.`;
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
    setRarityBanner(null);
    setFlightPhase('cruising');
  }, []);

  const startDaily = () => {
    const dailyRounds = buildDailyRounds(dateKey);
    const existing = loadSavedDaily(dateKey);
    setRunMode('daily');
    setRounds(dailyRounds);

    if (existing && existing.completed) {
      setResults(existing.results);
      // Reconstruct rarity from completed results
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

  // Focus input when entering cruising phase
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

      if (entry) {
        sound.playLockIn();
      }

      const step = stepRunRarity(rarityState, evaluation.tier, evaluation.score);

      setLockedAnswer(entry);
      setLockedEval(evaluation);
      setRarityState(step.next);
      setRarityBanner(step.label);
      setErrorMsg(null);
      setTypoSuggestion(null);
      setTieOptions(null);
      setFlightPhase('revealing');

      // Play tier sound right as plane meets bridge (~850ms)
      window.setTimeout(() => {
        sound.playTier(evaluation.tier);
        if (step.event === 'instant-upgrade' || step.event === 'charge-upgrade') {
          window.setTimeout(() => sound.playRarityUp(), 260);
        } else if (step.event === 'downgrade') {
          window.setTimeout(() => sound.playRarityDown(), 260);
        }
      }, 780);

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
    window.setTimeout(() => setShake(false), 380);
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
      triggerError(`"${trimmed}" isn’t in ${currentCategory.title}. Try another!`);
    }
  };

  const handleInputChange = (val: string) => {
    setInputVal(val);
    if (typoSuggestion) setTypoSuggestion(null);
    if (tieOptions) setTieOptions(null);
    if (errorMsg) setErrorMsg(null);
  };

  const handleNextRound = () => {
    if (roundIdx + 1 >= rounds.length) {
      // Launch the climactic Final Flight barrier break!
      sound.playBarrierBreak();
      setFlightPhase('finale');
    } else {
      setRoundIdx((i) => i + 1);
      resetRoundUI();
    }
  };

  const handleFinaleComplete = useCallback(() => {
    // Award Sky Credits + Supply Drop crate matching final plane rarity!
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
    setScreen('summary');
    setActiveCrate(reward.crate);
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

  // Auction House handlers
  const handleBuyListing = (listingId: string) => {
    const res = buyAuctionListing(economy, listingId);
    if (!res) {
      setMarketStatus('Not enough Sky Credits for that listing.');
      return;
    }
    updateEconomy(res.nextState);
    setMarketStatus(`Purchased ${res.item.name}! Head to your Hangar to equip it.`);
  };

  const handleCreateListing = (itemId: string, price: number) => {
    const next = createUserListing(economy, itemId, price, profile.handle);
    if (!next) {
      setMarketStatus('Cannot list that item (you need at least 1 extra copy of starter gear).');
      return;
    }
    // If player listed their last copy of an equipped item, fall back to default starter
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
    setMarketStatus(`Listed ${item?.name ?? 'item'} on the Auction House for ${Math.round(price)} ✦!`);
  };

  const handleCancelListing = (listingId: string) => {
    const next = cancelUserListing(economy, listingId);
    if (!next) return;
    updateEconomy(next);
    setMarketStatus('Listing canceled and item returned to your Hangar.');
  };

  const handleBuyShopCrate = (rarity: Rarity) => {
    const res = buyShopCrate(economy, rarity);
    if (!res) {
      setMarketStatus('Not enough Sky Credits for that Supply Drop.');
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
    setMarketStatus('Refreshed Auction House listings.');
  };

  const handleCheckSales = () => {
    const { nextState, newSales } = simulateMarketActivity(economy);
    updateEconomy(nextState);
    if (newSales.length > 0) {
      const total = newSales.reduce((s, x) => s + x.price, 0);
      setMarketStatus(`Sold ${newSales.length} item${newSales.length > 1 ? 's' : ''} for +${total} ✦!`);
    } else {
      setMarketStatus('No buyers snapped up your listings yet — try pricing closer to market value or check again!');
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

  return (
    <div className="app-shell">
      <header className="topbar">
        <button
          type="button"
          className="brand"
          onClick={() => setScreen('home')}
          aria-label="Hit the Sweet Spot Home"
        >
          <span className="brand-dot" aria-hidden="true" />
          <span>Hit the Sweet Spot</span>
        </button>

        <div className="topbar-actions">
          <button
            type="button"
            className="credits-top-btn"
            onClick={() => setScreen('market')}
            title="Sky Credits — open Auction House"
          >
            <span>✦</span>
            <span>{economy.credits.toLocaleString()}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMuted(sound.toggleMute())}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          {screen === 'play' && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setScreen('home')}
              aria-label="Exit to lobby"
              title="Lobby"
            >
              ✕
            </button>
          )}
        </div>
      </header>

      {screen !== 'play' && (
        <nav className="app-nav" aria-label="Main navigation">
          <button
            type="button"
            className={`nav-tab ${screen === 'home' || screen === 'summary' ? 'active' : ''}`}
            onClick={() => setScreen('home')}
          >
            <span>🛫</span>
            <span>Lobby</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${screen === 'leaderboard' ? 'active' : ''}`}
            onClick={() => setScreen('leaderboard')}
          >
            <span>🏆</span>
            <span>Ranks</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${screen === 'market' ? 'active' : ''}`}
            onClick={() => setScreen('market')}
          >
            <span>🏛️</span>
            <span>Market</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${screen === 'friends' ? 'active' : ''}`}
            onClick={() => setScreen('friends')}
          >
            <span>👥</span>
            <span>Friends</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${screen === 'profile' ? 'active' : ''}`}
            onClick={() => setScreen('profile')}
          >
            <span>✈️</span>
            <span>Hangar</span>
            {economy.crates.length > 0 && <span className="nav-badge">{economy.crates.length}</span>}
          </button>
        </nav>
      )}

      {screen === 'home' && (
        <>
          {/* Pilot Lobby Readiness Strip */}
          <section className="card card-compact lobby-pilot-strip">
            <div className="lobby-pilot-left" onClick={() => setScreen('profile')} role="button" tabIndex={0}>
              <PilotAvatar
                avatarId={profile.equipped.avatar}
                borderId={profile.equipped.border}
                size={44}
              />
              <div style={{ minWidth: 0 }}>
                <div className="lobby-pilot-name">{profile.handle}</div>
                <div
                  className="pilot-title-tag"
                  style={{ color: RARITY_META[equippedTitle.rarity].color }}
                >
                  {equippedTitle.titleText}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="lobby-plane-pill"
              onClick={() => setScreen('profile')}
              title="Customize plane in Hangar"
            >
              <PlanePreviewSvg
                skinId={profile.equipped.planeSkin}
                contrailId={profile.equipped.contrail}
                rarity={equippedSkin.rarity}
                width={82}
                height={38}
              />
            </button>
          </section>

          {economy.crates.length > 0 && (
            <button
              type="button"
              className="crate-banner-cta"
              onClick={() => setActiveCrate(economy.crates[0])}
            >
              <span>🪂 You have {economy.crates.length} unopened Supply Drop{economy.crates.length > 1 ? 's' : ''}!</span>
              <strong>Open Now →</strong>
            </button>
          )}

          <section className="card hero-card">
            <div className="eyebrow">
              <span>✈️</span>
              <span>Daily Flight · {formatDateLabel(dateKey)}</span>
            </div>
            <h1 className="hero-title">
              Thread the <span className="accent">Sweet Spot</span>
            </h1>
            <p className="hero-sub">
              Nail the target popularity band to thread the sky bridge, level up your plane’s rarity,
              and shatter the barrier for a Supply Drop.
            </p>

            <button type="button" className="primary-btn" onClick={startDaily}>
              {dailyDone
                ? `View Today’s Flight (${userDailyScore}/500)`
                : savedDaily && savedDaily.results.length > 0
                  ? `Resume Daily Flight (${savedDaily.results.length}/${rounds.length})`
                  : '🛫 Fly Today’s 5-Round Daily'}
            </button>

            <button
              type="button"
              className="sortie-btn"
              onClick={startSortie}
            >
              <span>🪂 Sortie Flight · Earn a Supply Drop</span>
              <span className="sortie-sub">5 rounds · Crate rarity matches your final plane</span>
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
            <div className="section-label">Flight Rules</div>
            <ul className="how-to-list">
              <li>
                <span>✈️</span>
                <span>
                  Thread the glowing bridge gap to charge your plane’s rarity:{' '}
                  <strong>2 solid hits</strong> or <strong>1 Dead Center</strong> upgrades your tier.
                </span>
              </li>
              <li>
                <span>💥</span>
                <span>
                  Way-off answers slam the bridge, slow your plane, and drop your rarity tier.
                </span>
              </li>
              <li>
                <span>🪂</span>
                <span>
                  After round 5, burst the sky barrier to pull a <strong>Supply Drop</strong> — then equip or sell cosmetics on the <strong>Auction House</strong>.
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
              <div className={`timer-badge ${timeLeft <= 7 && flightPhase === 'cruising' ? 'urgent' : ''}`}>
                {flightPhase === 'finale'
                  ? 'FINALE'
                  : flightPhase !== 'cruising'
                    ? 'LOCKED'
                    : `${timeLeft}s`}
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

            <PlaneFlightCanvas
              phase={flightPhase}
              zone={currentRound.zone}
              targetPopularity={lockedAnswer ? lockedAnswer.popularity : null}
              evaluation={lockedEval}
              rarityState={rarityState}
              rarityBanner={rarityBanner}
              skinId={profile.equipped.planeSkin}
              contrailId={profile.equipped.contrail}
              effectId={profile.equipped.effect}
              roundKey={`${runMode}-${roundIdx}-${currentRound.categoryId}-${currentRound.zone.bullseye}`}
              onRevealComplete={() => setFlightPhase('settled')}
              onFinaleComplete={handleFinaleComplete}
            />

            {flightPhase === 'cruising' && (
              <form className="input-area" onSubmit={handleSubmit} style={{ marginTop: 12 }}>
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

            {flightPhase === 'settled' && lockedEval && (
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
                      <div className="spectrum-title">Too Common</div>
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
                  {roundIdx + 1 >= rounds.length
                    ? `🚀 Break Barrier & Claim ${RARITY_META[rarityState.rarity].crateName} →`
                    : 'Next Round →'}
                </button>
              </div>
            )}

            {flightPhase === 'finale' && (
              <div className="finale-banner">
                <RarityPill rarity={rarityState.rarity} />
                <span>Breaking sky barrier for your {RARITY_META[rarityState.rarity].crateName}…</span>
              </div>
            )}
          </section>
        </>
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
