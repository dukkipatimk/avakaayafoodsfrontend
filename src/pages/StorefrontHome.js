import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../components/HomeDiscovery';
import './StorefrontHome.css';
import api from '../utils/api';
import OffersStrip from '../components/OffersStrip';
import ProductCard from '../components/ProductCard';
import { useCart } from '../context/CartContext';
import { collectionApiFilters } from '../utils/seo';
import { useCategories, isCategoryOn } from '../utils/categories';

export default function StorefrontHome() {
  const [products, setProducts] = useState([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('');
  const [retry, setRetry] = useState(0);
  const { items, subtotal } = useCart();
  const categories = useCategories();
  const visibleCategories = CATEGORIES.filter(c => isCategoryOn(categories, c.to.split('/').pop()));
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  useEffect(() => {
    let active = true;
    setLoading(true); setFailed(false);
    const params = new URLSearchParams({ sort: 'popular', limit: '8', ...collectionApiFilters(category) });
    api.get('/products?' + params).then(r => { if (active) setProducts(r.data.products || []); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [category, retry]);
  return <div className="af-design">
    <div className="af-intro-line"><span>AVAKAAYA FOODS / A TASTE OF TELUGU TRADITION</span><span>Rooted in tradition. Made for your table.</span></div>
    <section className="af-hero">
      <div className="af-hero-copy"><span className="af-eyebrow">THE TELUGU PANTRY</span><h1>A little spice.<br />A lot of <em>home.</em></h1><p>Bold pickles. Comforting podis. Sweets to share and snacks to savour. Bring your favourite Telugu flavours to the table.</p><div className="af-actions"><a className="af-button" href="#shop-home">Shop your favourites <span>+</span></a><Link to="/about">Meet Avakaaya →</Link></div><div className="af-footnote">PICKLES · PODIS · SWEETS · SNACKS</div></div>
      <div className="af-hero-spread" aria-label="Explore our Telugu pantry">
        <span className="af-spread-label">A PANTRY FULL OF HOME</span>
        <div className="af-spread-grid">
          {[{name:'Veg Pickles',note:'A spoonful of spice',img:'Avakaaya-1-600x400.webp',to:'veg-pickles'},{name:'Non-Veg Pickles',note:'Rich, bold favourites',img:'chicken-1-1-600x600.jpg',to:'non-veg-pickles'},{name:'Sweets',note:'Little moments of joy',img:'BOONDHI-LADDU-1-600x600.jpg',to:'sweets'},{name:'Podis',note:'Big flavour, every meal',img:'PALLI-KARAM-600x600.jpg',to:'powders'},{name:'Snacks',note:'Made for chai time',img:'CHEKKALU-ROUND-600x600.jpg',to:'snacks'},{name:'Ghee',note:'Golden comfort',img:'COW-GHEE-600x600.jpg',to:'ghee'},{name:'Vadiyalu',note:'Crunch with every meal',img:'https://api.avakaayafoods.com/uploads/1794902557216-866582993.png',to:'vadiyalu-and-fryums'},{name:'Build Your Hamper',note:'A gift, made personal',img:'/images/banners/banner_hampers.jpg',to:'gift-hamper'}].map(c => <Link className={'af-spread-tile af-spread-' + c.to} to={c.to === 'gift-hamper' ? '/gift-hamper' : '/collections/' + c.to} key={c.to}><img src={(c.img.startsWith('https://') || c.img.startsWith('/')) ? c.img : '/images/products/2024/10/' + c.img} alt={c.name} loading={c.to === 'veg-pickles' ? 'eager' : 'lazy'}/><div><span>{c.note}</span><strong>{c.name}<i aria-hidden="true">+</i></strong></div></Link>)}
        </div>
      </div>
    </section>
    <div className="af-ribbon"><span>Rooted in Telugu tradition</span><b>✳</b><span>Made for everyday cravings</span><b>✳</b><Link to="/shipping-info">A taste of home, delivered →</Link></div>
    <OffersStrip showAll />
    <section className="af-favourites af-home-shop" id="shop-home" aria-label="Shop from the homepage">
      <div className="af-section-heading"><div><span className="af-eyebrow">YOUR PANTRY STARTS HERE</span><h2>Pick. Add. Enjoy.</h2><p>Choose your size and add your favourites straight to your cart.</p></div><Link className="af-shop-cart" to="/cart">View cart ({itemCount})</Link></div>
      <div className="af-shop-tabs" role="group" aria-label="Filter products by category"><button className={!category ? 'active' : ''} onClick={() => setCategory('')}>Popular picks</button>{visibleCategories.map(c => { const value = c.to.split('/').pop(); return <button key={value} className={category === value ? 'active' : ''} onClick={() => setCategory(value)}>{c.label}</button>; })}</div>
      <div aria-live="polite" aria-busy={loading}>
        {loading ? <div className="af-favourites-grid">{Array.from({length:4},(_,i) => <div key={i} className="af-shop-skeleton skeleton" />)}</div> : failed ? <div className="af-shop-message"><p>We could not load the pantry. Please try again.</p><button className="af-button" onClick={() => setRetry(n => n + 1)}>Try again</button></div> : products.length ? <div className="af-favourites-grid">{products.map(p => <ProductCard key={p._id} product={p} />)}</div> : <p className="af-shop-message">No products available in this collection yet. Try another category.</p>}
      </div>
      <div className="af-shop-bottom"><Link to={category ? '/collections/' + category : '/products'}>Explore the full collection</Link>{itemCount > 0 && <Link className="af-button" to="/cart">Review {itemCount} {itemCount === 1 ? 'item' : 'items'} | INR {Number(subtotal).toLocaleString('en-IN')}</Link>}</div>
    </section>
    <section className="af-pantry"><div className="af-section-heading"><div><span className="af-eyebrow">GOOD FOOD. GREAT COMPANY.</span><h2>What’s your craving?</h2></div><Link to="/products">Shop the whole pantry ↗</Link></div><div className="af-category-grid">{CATEGORIES.map((c,i) => <Link className="af-category" key={c.label} to={c.to}><div><img src={c.img} alt={c.label} loading="lazy" /><span>0{i+1}</span></div><h3>{c.label}<span>↗</span></h3></Link>)}</div></section>

    <section className="af-editorial"><Link to="/collections/veg-pickles" className="af-editorial-card"><img src="/images/products/2024/10/Mango-pickle-3_5_11zon-600x400.webp" alt="Mango pickle" loading="lazy"/><div><span className="af-eyebrow">THE EVERYDAY ESSENTIAL</span><h2>Rice. Ghee.<br />One glorious spoon.</h2><span className="af-editorial-link">Find your pickle ↗</span></div></Link><Link to="/collections/snacks" className="af-editorial-card af-editorial-snacks"><img src="/images/products/2024/10/CHEKKALU-ROUND-600x600.jpg" alt="Crunchy traditional chekkalu" loading="lazy"/><div><span className="af-eyebrow">THE 4 PM RITUAL</span><h2>Chai’s better<br />with company.</h2><span className="af-editorial-link">Meet the snack cupboard ↗</span></div></Link></section>
    <section className="af-story"><div><span className="af-eyebrow">SOME THINGS ALWAYS FEEL LIKE HOME</span><h2>The first bite.<br />The familiar feeling.</h2></div><div><p>A spoonful of pickle with warm rice. Something crunchy with evening chai. A sweet passed around the table. Bring a little Telugu tradition to your everyday.</p><Link to="/about">Our story →</Link></div></section>
    <section className="af-gift"><span className="af-eyebrow">FOR THE PEOPLE YOU LOVE</span><h2>Send a little happiness.</h2><p>Bring everyone to the table with a gift full of flavour.</p><Link className="af-button" to="/gift-hamper">Explore gift hampers ↗</Link></section>
  </div>;
}
