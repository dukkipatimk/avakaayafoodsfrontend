import { useCart } from '../context/CartContext';
import '../components/CouponOffers.css';
import React, { useEffect, useRef, useState } from 'react';
import api from '../utils/api';
import toast from 'react-hot-toast';
import './OffersStrip.css';

const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const headline = (coupon) => (coupon.type === 'percent'
  ? `${Number(coupon.value)}% OFF`
  : `${money(coupon.value)} OFF`);

// The condition line under the headline. Built from the coupon's own fields so
// it can never advertise a threshold the checkout won't honour.
const condition = (coupon) => {
  const min = Number(coupon.minOrder) || 0;
  const cap = Number(coupon.maxDiscount) || 0;
  if (min > 0) return `on orders above ${money(min)}`;
  if (coupon.type === 'percent' && cap > 0) return `up to ${money(cap)} off`;
  return 'on all products';
};

// "Best offers for you" — live coupons as tear-off tickets with a copy button.
// Codes come from /api/coupons/active, which already hides expired coupons and
// ones that have hit their usage limit.
//
// `onLoaded` reports whether there is anything to show, once the server has
// answered. The homepage keeps a column for this strip and needs to know
// whether to give that space back — it cannot tell that from a component that
// renders nothing both while it is asking and when the answer is "none".
const OffersStrip = ({ onLoaded, cartSubtotal, showAll = false }) => {
  const { appliedCoupon, couponLoading, setSelectedCouponCode, savings } = useCart();
  const [coupons, setCoupons] = useState([]);
  const [copied, setCopied] = useState(null);
  // Homepage slider: which offer is showing, and whether it is paused (hover /
  // keyboard focus). Visitors who ask for reduced motion only move it themselves.
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef(null);
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const homepage = cartSubtotal === undefined;

  useEffect(() => {
    if (!homepage || showAll || coupons.length < 2 || paused || reduceMotion) return undefined;
    const timer = setInterval(() => setSlide((s) => (s + 1) % coupons.length), 4500);
    return () => clearInterval(timer);
  }, [homepage, showAll, coupons.length, paused, reduceMotion]);

  useEffect(() => {
    let cancelled = false;
    const report = (list) => {
      if (cancelled) return;
      setCoupons(list);
      if (onLoaded) onLoaded(list.length > 0);
    };
    api.get('/coupons/active')
      .then(({ data }) => {
        const activeCoupons = data.coupons || [];
        report(homepage && !showAll ? activeCoupons.slice(0, 8) : activeCoupons);
      })
      .catch(() => report([]));
    return () => { cancelled = true; };
    // Asked once per mount — a callback that changes identity must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!coupons.length && cartSubtotal === undefined) return null;

  const copy = (code) => {
    if (!navigator.clipboard) { toast.error('Copy is not available in this browser'); return; }
    navigator.clipboard.writeText(code)
      .then(() => {
        setCopied(code);
        toast.success(`Code ${code} copied`);
        setTimeout(() => setCopied((c) => (c === code ? null : c)), 2000);
      })
      .catch(() => toast.error('Could not copy the code'));
  };

  if (cartSubtotal !== undefined) return (
    <section className="cart-coupon-section" aria-label="Available coupons">
      <h3>Offers & savings</h3>
      <p>Choose one coupon for extra savings.</p>
      {(savings > 0 || appliedCoupon?.discount > 0) && <p className="cart-offer-savings" aria-live="polite">You save {money(savings + (appliedCoupon?.discount || 0))} on products{appliedCoupon ? ' and your coupon' : ''}. Shipping savings are confirmed at checkout.</p>}
      <ul className="coupon-offers">
        {coupons.map(coupon => {
          const min = Number(coupon.minOrder) || 0;
          const cap = Number(coupon.maxDiscount) || 0;
          const short = Math.max(0, min - cartSubtotal);
          const raw = coupon.type === 'percent' ? cartSubtotal * Number(coupon.value) / 100 : Number(coupon.value);
          const saving = Math.round(Math.min(cartSubtotal, raw, cap > 0 ? cap : raw));
          return <li key={coupon.code} className={`coupon-offer${short ? ' is-locked' : ''}${appliedCoupon?.code === coupon.code ? ' is-on' : ''}`}>
            <div className="coupon-offer-main">
              <span className="coupon-offer-code">{coupon.code}</span>
              <span className="coupon-offer-desc">{headline(coupon)}{coupon.type === 'percent' && cap > 0 ? ` up to ${money(cap)}` : ''}{min > 0 ? ` - on orders above ${money(min)}` : ''}</span>
              <span className="coupon-offer-note">{short ? `Add ${money(short)} more to use this` : appliedCoupon?.code === coupon.code ? `Applied - you save ${money(appliedCoupon.discount)}` : `You could save ${money(saving)}`}</span>
            </div>
            <button type="button" className="coupon-offer-apply" disabled={short > 0 || couponLoading} onClick={() => setSelectedCouponCode(appliedCoupon?.code === coupon.code ? '' : coupon.code)} aria-label={appliedCoupon?.code === coupon.code ? `Remove coupon ${coupon.code}` : `Apply coupon ${coupon.code}`} aria-pressed={appliedCoupon?.code === coupon.code}>
              <span aria-live="polite">{short ? 'Locked' : couponLoading ? 'Checking...' : appliedCoupon?.code === coupon.code ? 'Remove' : 'Apply'}</span>
            </button>
          </li>;
        })}
      </ul>
    </section>
  );

  const renderOffer = (coupon, index, slideProps) => (
    <article
      key={coupon.code}
      className={`offers-slide offer-ticket--t${(index % 3) + 1}`}
      {...slideProps}
    >
      <span className="offers-slide-value">{headline(coupon)}</span>
      <span className="offers-slide-cond">{condition(coupon)} · applied at checkout</span>
      <button
        type="button"
        className="offer-ticket-copy offers-slide-copy"
        onClick={() => copy(coupon.code)}
        aria-label={`Copy code ${coupon.code}`}
        tabIndex={slideProps?.['aria-hidden'] ? -1 : 0}
      >
        <span className="offer-code-text">{coupon.code}</span><span aria-live="polite">{copied === coupon.code ? '✓ Copied' : 'Copy'}</span>
      </button>
    </article>
  );

  if (showAll) return (
    <section className="offers-single-row" aria-label="Available offers">
      {coupons.map((coupon, index) => renderOffer(coupon, index))}
    </section>
  );

  // Homepage: one offer at a time, sliding — no box around it.
  const count = coupons.length;
  const current = count ? slide % count : 0;
  const go = (n) => setSlide(((n % count) + count) % count);
  const onTouchEnd = (e) => {
    if (touchX.current == null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1));
  };

  return (
    <section
      className="offers-slider"
      aria-label="Offers"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}
    >
      <div className="offers-slider-viewport">
        <div className="offers-slider-track" style={{ transform: `translateX(-${current * 100}%)` }}>
          {coupons.map((coupon, index) => renderOffer(coupon, index, {
            'aria-roledescription': 'slide',
            'aria-label': `${index + 1} of ${count}`,
            'aria-hidden': index !== current,
          }))}
        </div>
      </div>

      {count > 1 && (<>
        <button type="button" className="offers-slider-arrow offers-slider-arrow--prev" onClick={() => go(current - 1)} aria-label="Previous offer">‹</button>
        <button type="button" className="offers-slider-arrow offers-slider-arrow--next" onClick={() => go(current + 1)} aria-label="Next offer">›</button>
        <div className="offers-slider-dots">
          {coupons.map((coupon, index) => (
            <button
              key={coupon.code}
              type="button"
              className={`offers-slider-dot${index === current ? ' is-on' : ''}`}
              onClick={() => go(index)}
              aria-label={`Show offer ${index + 1}`}
              aria-current={index === current}
            />
          ))}
        </div>
      </>)}
    </section>
  );
};

export default OffersStrip;
