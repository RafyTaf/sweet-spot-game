import { useMemo, useState } from 'react';
import {
  COSMETIC_BY_ID,
  RARITY_META,
  RARITY_ORDER,
  type CosmeticItem,
  type CosmeticSlot,
  type Rarity,
} from '../engine/cosmetics';
import type { EconomyState } from '../engine/economy';
import { sound } from '../engine/sound';
import { CosmeticItemPreview, CrateSprite, RarityDot } from './CosmeticBadge';
import { RefreshIcon } from './Icons';

interface AuctionHouseViewProps {
  economy: EconomyState;
  onBuyListing: (listingId: string) => void;
  onCreateListing: (itemId: string, price: number) => void;
  onCancelListing: (listingId: string) => void;
  onBuyCrate: (rarity: Rarity) => void;
  onRefreshMarket: () => void;
  onCheckSales: () => void;
  statusMessage: string | null;
}

const SLOT_SHORT: Record<CosmeticSlot, string> = {
  planeSkin: 'Planes',
  title: 'Titles',
  avatar: 'Pics',
  border: 'Borders',
  contrail: 'Trails',
  effect: 'FX',
};

export function AuctionHouseView({
  economy,
  onBuyListing,
  onCreateListing,
  onCancelListing,
  onBuyCrate,
  onRefreshMarket,
  onCheckSales,
  statusMessage,
}: AuctionHouseViewProps) {
  const [tab, setTab] = useState<'browse' | 'crates' | 'sell'>('browse');
  const [slotFilter, setSlotFilter] = useState<CosmeticSlot | 'all'>('all');
  const [sellItemId, setSellItemId] = useState<string>('');
  const [sellPrice, setSellPrice] = useState<string>('');

  const browseListings = useMemo(() => {
    return economy.listings.filter((l) => {
      const item = COSMETIC_BY_ID[l.itemId];
      if (!item) return false;
      if (slotFilter !== 'all' && item.slot !== slotFilter) return false;
      return true;
    });
  }, [economy.listings, slotFilter]);

  const sellableItems = useMemo(() => {
    const list: { item: CosmeticItem; sellableCount: number }[] = [];
    for (const [id, count] of Object.entries(economy.ownedCounts)) {
      const item = COSMETIC_BY_ID[id];
      if (!item) continue;
      const minKeep = item.starter ? 1 : 0;
      const sellableCount = count - minKeep;
      if (sellableCount > 0) list.push({ item, sellableCount });
    }
    return list.sort((a, b) => RARITY_META[b.item.rarity].rank - RARITY_META[a.item.rarity].rank);
  }, [economy.ownedCounts]);

  const myListings = useMemo(
    () => economy.listings.filter((l) => l.isUserListing),
    [economy.listings]
  );

  const selectedSellItem = sellItemId ? COSMETIC_BY_ID[sellItemId] : null;
  const suggestedSell = selectedSellItem ? RARITY_META[selectedSellItem.rarity].suggestedPrice : 100;

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Market</h2>
          <span className="panel-sub">Local simulated market</span>
        </div>
        {tab === 'browse' && (
          <button
            type="button"
            className="icon-text-btn"
            onClick={() => {
              sound.playUiTap();
              onRefreshMarket();
            }}
          >
            <RefreshIcon size={14} />
            <span>Refresh</span>
          </button>
        )}
        {tab === 'sell' && myListings.length > 0 && (
          <button
            type="button"
            className="icon-text-btn"
            onClick={() => {
              sound.playUiTap();
              onCheckSales();
            }}
          >
            <span>Check Bids</span>
          </button>
        )}
      </div>

      <div className="segmented-toggle" role="tablist" aria-label="Market sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'browse'}
          className={`seg-btn ${tab === 'browse' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setTab('browse');
          }}
        >
          Browse
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'crates'}
          className={`seg-btn ${tab === 'crates' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setTab('crates');
          }}
        >
          Drops
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'sell'}
          className={`seg-btn ${tab === 'sell' ? 'active' : ''}`}
          onClick={() => {
            sound.playUiTap();
            setTab('sell');
          }}
        >
          Sell{myListings.length > 0 ? ` (${myListings.length})` : ''}
        </button>
      </div>

      {statusMessage && <div className="market-toast">{statusMessage}</div>}

      {tab === 'browse' && (
        <>
          <div className="slot-filter-row">
            <button
              type="button"
              className={`slot-chip ${slotFilter === 'all' ? 'active' : ''}`}
              onClick={() => setSlotFilter('all')}
            >
              All
            </button>
            {(Object.keys(SLOT_SHORT) as CosmeticSlot[]).map((slot) => (
              <button
                key={slot}
                type="button"
                className={`slot-chip ${slotFilter === slot ? 'active' : ''}`}
                onClick={() => setSlotFilter(slot)}
              >
                {SLOT_SHORT[slot]}
              </button>
            ))}
          </div>

          <div className="auction-list">
            {browseListings.length === 0 ? (
              <div className="empty-state">No listings in this category.</div>
            ) : (
              browseListings.map((listing) => {
                const item = COSMETIC_BY_ID[listing.itemId];
                if (!item) return null;
                const meta = RARITY_META[item.rarity];
                const owned = economy.ownedCounts[item.id] ?? 0;
                const canAfford = economy.credits >= listing.price;
                return (
                  <div
                    key={listing.id}
                    className="auction-row"
                    style={{ borderLeftColor: meta.color }}
                  >
                    <div className="auction-preview">
                      <CosmeticItemPreview item={item} />
                    </div>
                    <div className="auction-info">
                      <div className="auction-name-row">
                        <RarityDot rarity={item.rarity} size={7} />
                        <span className="auction-name">{item.name}</span>
                      </div>
                      <div className="auction-sub">
                        {listing.isUserListing ? 'Your listing' : listing.sellerHandle}
                        {owned > 0 ? ` · Owned ×${owned}` : ''}
                      </div>
                    </div>
                    <div className="auction-buy-col">
                      {listing.isUserListing ? (
                        <button
                          type="button"
                          className="cancel-listing-btn"
                          onClick={() => onCancelListing(listing.id)}
                        >
                          Cancel
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="buy-btn"
                          disabled={!canAfford}
                          onClick={() => {
                            sound.playPurchase();
                            onBuyListing(listing.id);
                          }}
                        >
                          {listing.price} ✦
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {tab === 'crates' && (
        <div className="crate-shop-grid">
          {RARITY_ORDER.map((rarity) => {
            const meta = RARITY_META[rarity];
            const canAfford = economy.credits >= meta.cratePrice;
            return (
              <div
                key={rarity}
                className="crate-shop-card"
                style={{ borderLeftColor: meta.color }}
              >
                <CrateSprite rarity={rarity} size={58} />
                <div className="crate-shop-info">
                  <div className="crate-shop-name" style={{ color: meta.color }}>
                    {meta.crateName}
                  </div>
                  <div className="crate-shop-sub">{meta.label} tier drop</div>
                </div>
                <button
                  type="button"
                  className="buy-btn"
                  disabled={!canAfford}
                  onClick={() => {
                    sound.playPurchase();
                    onBuyCrate(rarity);
                  }}
                >
                  {meta.cratePrice} ✦
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'sell' && (
        <div className="sell-panel">
          {sellableItems.length === 0 ? (
            <div className="empty-state">
              Unlock gear from Supply Drops to list it here.
            </div>
          ) : (
            <form
              className="sell-form"
              onSubmit={(e) => {
                e.preventDefault();
                const priceNum = Number(sellPrice);
                if (!sellItemId || !Number.isFinite(priceNum) || priceNum < 10) return;
                sound.playPurchase();
                onCreateListing(sellItemId, priceNum);
                setSellItemId('');
                setSellPrice('');
              }}
            >
              <div className="sell-item-grid">
                {sellableItems.map(({ item, sellableCount }) => {
                  const meta = RARITY_META[item.rarity];
                  const active = sellItemId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`sell-pick-card ${active ? 'active' : ''}`}
                      style={{ borderColor: active ? meta.color : undefined }}
                      onClick={() => {
                        sound.playUiTap();
                        setSellItemId(item.id);
                        setSellPrice(String(meta.suggestedPrice));
                      }}
                    >
                      <div className="sell-pick-top">
                        <RarityDot rarity={item.rarity} size={7} />
                        <span className="sell-pick-name">{item.name}</span>
                      </div>
                      <div className="sell-pick-sub">×{sellableCount}</div>
                    </button>
                  );
                })}
              </div>

              {selectedSellItem && (
                <div className="sell-price-box">
                  <div className="sell-price-head">
                    <span>Price (avg {suggestedSell} ✦)</span>
                    <div className="price-presets">
                      <button type="button" onClick={() => setSellPrice(String(Math.round(suggestedSell * 0.85)))}>
                        Fast
                      </button>
                      <button type="button" onClick={() => setSellPrice(String(suggestedSell))}>
                        Avg
                      </button>
                      <button type="button" onClick={() => setSellPrice(String(Math.round(suggestedSell * 1.2)))}>
                        High
                      </button>
                    </div>
                  </div>
                  <div className="input-row">
                    <input
                      type="number"
                      min={10}
                      max={99999}
                      className="answer-input"
                      value={sellPrice}
                      onChange={(e) => setSellPrice(e.target.value)}
                      placeholder="Price"
                    />
                    <button type="submit" className="submit-btn">
                      List
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {myListings.length > 0 && (
            <div className="sub-section">
              <div className="sub-label">Active Listings</div>
              <div className="auction-list">
                {myListings.map((l) => {
                  const item = COSMETIC_BY_ID[l.itemId];
                  if (!item) return null;
                  return (
                    <div key={l.id} className="auction-row" style={{ borderLeftColor: RARITY_META[item.rarity].color }}>
                      <div className="auction-info">
                        <div className="auction-name">{item.name}</div>
                        <div className="auction-sub">{l.price} ✦</div>
                      </div>
                      <button
                        type="button"
                        className="cancel-listing-btn"
                        onClick={() => onCancelListing(l.id)}
                      >
                        Cancel
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {economy.recentSales.length > 0 && (
            <div className="sub-section">
              <div className="sub-label">Sold</div>
              <div className="sales-list">
                {economy.recentSales.slice(0, 5).map((s) => {
                  const item = COSMETIC_BY_ID[s.itemId];
                  return (
                    <div key={s.id} className="sale-row">
                      <span>{item?.name ?? s.itemId} · {s.buyerHandle}</span>
                      <span className="sale-amt">+{s.price} ✦</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
