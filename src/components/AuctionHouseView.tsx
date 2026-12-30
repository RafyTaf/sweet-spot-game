import { useMemo, useState } from 'react';
import {
  COSMETIC_BY_ID,
  RARITY_META,
  RARITY_ORDER,
  SLOT_LABELS,
  type CosmeticItem,
  type CosmeticSlot,
  type Rarity,
} from '../engine/cosmetics';
import type { EconomyState } from '../engine/economy';
import { CosmeticItemPreview, RarityPill } from './CosmeticBadge';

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
      if (sellableCount > 0) {
        list.push({ item, sellableCount });
      }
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
    <>
      <section className="card">
        <div className="lb-header">
          <div>
            <div className="lb-title">Auction House</div>
            <div className="lb-date">Trade unlocked cosmetics &amp; roll Supply Drops</div>
          </div>
          <div className="credits-pill">
            <span>✦</span>
            <span>{economy.credits.toLocaleString()}</span>
          </div>
        </div>

        <div className="market-note-bar">
          <span>Local Market · Simulated NPC Buyers</span>
          {tab === 'browse' && (
            <button type="button" className="mini-link-btn" onClick={onRefreshMarket}>
              ↻ Refresh Listings
            </button>
          )}
          {tab === 'sell' && myListings.length > 0 && (
            <button type="button" className="mini-link-btn" onClick={onCheckSales}>
              ⚡ Check Buyer Bids
            </button>
          )}
        </div>

        <div className="segmented-toggle" role="tablist" aria-label="Auction House sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'browse'}
            className={`seg-btn ${tab === 'browse' ? 'active' : ''}`}
            onClick={() => setTab('browse')}
          >
            🏛️ Browse ({economy.listings.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'crates'}
            className={`seg-btn ${tab === 'crates' ? 'active' : ''}`}
            onClick={() => setTab('crates')}
          >
            🎁 Supply Drops
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'sell'}
            className={`seg-btn ${tab === 'sell' ? 'active' : ''}`}
            onClick={() => setTab('sell')}
          >
            💰 Sell ({myListings.length})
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
              {(Object.keys(SLOT_LABELS) as CosmeticSlot[]).map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`slot-chip ${slotFilter === slot ? 'active' : ''}`}
                  onClick={() => setSlotFilter(slot)}
                >
                  {SLOT_LABELS[slot].icon} {SLOT_LABELS[slot].label}
                </button>
              ))}
            </div>

            <div className="auction-list">
              {browseListings.length === 0 ? (
                <div className="lb-empty">No listings in this category right now.</div>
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
                      style={{ borderColor: listing.isUserListing ? meta.color : meta.border }}
                    >
                      <div className="auction-preview">
                        <CosmeticItemPreview item={item} />
                      </div>
                      <div className="auction-info">
                        <div className="auction-name-row">
                          <span className="auction-name" style={{ color: meta.color }}>
                            {item.name}
                          </span>
                          <RarityPill rarity={item.rarity} small />
                        </div>
                        <div className="auction-sub">
                          {SLOT_LABELS[item.slot].label} · Seller:{' '}
                          <strong>{listing.isUserListing ? 'You' : listing.sellerHandle}</strong>
                          {owned > 0 && <span className="owned-tag">Owned ×{owned}</span>}
                        </div>
                      </div>
                      <div className="auction-buy-col">
                        {listing.isUserListing ? (
                          <button
                            type="button"
                            className="cancel-listing-btn"
                            onClick={() => onCancelListing(listing.id)}
                          >
                            Cancel ({listing.price} ✦)
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="buy-btn"
                            disabled={!canAfford}
                            onClick={() => onBuyListing(listing.id)}
                          >
                            Buy {listing.price} ✦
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
                  style={{ borderColor: meta.border, background: meta.bg }}
                >
                  <div className="crate-shop-top">
                    <div>
                      <RarityPill rarity={rarity} small />
                      <div className="crate-shop-name" style={{ color: meta.color }}>
                        {meta.crateName}
                      </div>
                    </div>
                    <span style={{ fontSize: 28 }}>🪂</span>
                  </div>
                  <div className="crate-shop-desc">
                    {rarity === 'common' && 'Reliable starter drop with a shot at Uncommon & Rare gear.'}
                    {rarity === 'uncommon' && 'Higher chance for Uncommon & Rare skins, titles & contrails.'}
                    {rarity === 'rare' && 'Strong Rare & Epic odds plus a 5% shot at Legendary.'}
                    {rarity === 'epic' && 'No Commons. Guaranteed Uncommon+ with 16% Legendary odds.'}
                    {rarity === 'legendary' && 'Top-tier Airlift: 46% Legendary & 38% Epic drop rates!'}
                  </div>
                  <button
                    type="button"
                    className="buy-btn full"
                    disabled={!canAfford}
                    onClick={() => onBuyCrate(rarity)}
                  >
                    Buy &amp; Roll · {meta.cratePrice} ✦
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'sell' && (
          <div className="sell-panel">
            <div className="section-label">List an Unlocked Item</div>
            {sellableItems.length === 0 ? (
              <div className="lb-empty">
                Play Daily or Sortie runs to earn Supply Drops and unlock items you can list here!
              </div>
            ) : (
              <form
                className="sell-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const priceNum = Number(sellPrice);
                  if (!sellItemId || !Number.isFinite(priceNum) || priceNum < 10) return;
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
                        style={{ borderColor: active ? meta.color : meta.border }}
                        onClick={() => {
                          setSellItemId(item.id);
                          setSellPrice(String(meta.suggestedPrice));
                        }}
                      >
                        <div className="sell-pick-name" style={{ color: meta.color }}>
                          {item.name}
                        </div>
                        <div className="sell-pick-sub">
                          {SLOT_LABELS[item.slot].label} · ×{sellableCount} sellable
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedSellItem && (
                  <div className="sell-price-box">
                    <div className="sell-price-head">
                      <span>Set Price (Suggested: {suggestedSell} ✦)</span>
                      <div className="price-presets">
                        <button
                          type="button"
                          onClick={() => setSellPrice(String(Math.round(suggestedSell * 0.85)))}
                        >
                          Quick Sell
                        </button>
                        <button
                          type="button"
                          onClick={() => setSellPrice(String(suggestedSell))}
                        >
                          Market
                        </button>
                        <button
                          type="button"
                          onClick={() => setSellPrice(String(Math.round(suggestedSell * 1.2)))}
                        >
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
                        placeholder="Price in Sky Credits"
                      />
                      <button type="submit" className="submit-btn">
                        List Item
                      </button>
                    </div>
                  </div>
                )}
              </form>
            )}

            {myListings.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div className="section-label">Your Active Listings</div>
                <div className="auction-list">
                  {myListings.map((l) => {
                    const item = COSMETIC_BY_ID[l.itemId];
                    if (!item) return null;
                    return (
                      <div key={l.id} className="auction-row">
                        <div className="auction-info">
                          <div className="auction-name" style={{ color: RARITY_META[item.rarity].color }}>
                            {item.name}
                          </div>
                          <div className="auction-sub">Listed for {l.price} ✦</div>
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
              <div style={{ marginTop: 14 }}>
                <div className="section-label">Recent Sales</div>
                <div className="sales-list">
                  {economy.recentSales.slice(0, 5).map((s) => {
                    const item = COSMETIC_BY_ID[s.itemId];
                    return (
                      <div key={s.id} className="sale-row">
                        <span>
                          Sold <strong>{item?.name ?? s.itemId}</strong> to {s.buyerHandle}
                        </span>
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
    </>
  );
}
