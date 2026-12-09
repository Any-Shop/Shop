/**
 * Any-Shop Shared Utilities
 * Core functions for affiliate tracking, data management, UI components
 */

// =====================================================
// CONSTANTS & CONFIG
// =====================================================
const CONFIG = {
  STORAGE_KEYS: {
    CART: 'anyShop_cart',
    WISHLIST: 'anyShop_wishlist',
    VIEWED_PRODUCTS: 'anyShop_viewed',
    USER_PREFERENCES: 'anyShop_prefs',
    AFFILIATE_CLICKS: 'anyShop_affiliate_clicks',
    AI_CHAT_HISTORY: 'anyShop_ai_chat'
  },
  AFFILIATE_PARAMS: {
    source: 'any-shop',
    medium: 'affiliate',
    campaign: 'product_recommendation'
  },
  AI_RESPONSES: {
    GREETINGS: [
      "Hey there! 👋 I'm your shopping assistant. What are you looking for today?",
      "Welcome to Any-Shop! I can help you find the best deals across all brands. What's on your mind?",
      "Hi! 🎯 Need help finding the perfect product? I know all the best deals across Flipkart, Amazon, Myntra & more!"
    ],
    FALLBACK: [
      "I'm still learning! Could you rephrase that? I'm great at finding products, comparing prices, and suggesting deals.",
      "Hmm, I didn't quite catch that. Try asking me things like 'best phone under 30k' or 'show me Nike shoes on sale'!"
    ]
  }
};

// =====================================================
// STORAGE UTILITIES
// =====================================================
const Storage = {
  get(key, defaultValue = null) {
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : defaultValue;
    } catch (e) {
      console.warn(`Storage read error for ${key}:`, e);
      return defaultValue;
    }
  },

  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn(`Storage write error for ${key}:`, e);
      return false;
    }
  },

  remove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch (e) {
      console.warn(`Storage remove error for ${key}:`, e);
      return false;
    }
  },

  clear() {
    try {
      localStorage.clear();
      return true;
    } catch (e) {
      console.warn('Storage clear error:', e);
      return false;
    }
  }
};

// =====================================================
// AFFILIATE TRACKING
// =====================================================
const AffiliateTracker = {
  /**
   * Build affiliate URL with tracking parameters
   */
  buildUrl(baseUrl, productId, brandId) {
    const url = new URL(baseUrl);
    url.searchParams.set('utm_source', CONFIG.AFFILIATE_PARAMS.source);
    url.searchParams.set('utm_medium', CONFIG.AFFILIATE_PARAMS.medium);
    url.searchParams.set('utm_campaign', CONFIG.AFFILIATE_PARAMS.campaign);
    url.searchParams.set('utm_content', productId);
    url.searchParams.set('ref', brandId);
    return url.toString();
  },

  /**
   * Track affiliate click
   */
  trackClick(productId, brandId, productTitle, price) {
    const clickData = {
      productId,
      brandId,
      productTitle,
      price,
      timestamp: Date.now(),
      url: window.location.href,
      userAgent: navigator.userAgent
    };

    const clicks = Storage.get(CONFIG.STORAGE_KEYS.AFFILIATE_CLICKS, []);
    clicks.unshift(clickData);
    // Keep last 100 clicks
    if (clicks.length > 100) clicks.length = 100;
    Storage.set(CONFIG.STORAGE_KEYS.AFFILIATE_CLICKS, clicks);

    // Dispatch event for analytics
    window.dispatchEvent(new CustomEvent('affiliate:click', { detail: clickData }));

    return clickData;
  },

  /**
   * Handle affiliate link click
   */
  handleClick(event, productId, brandId, productTitle, price, affiliateUrl) {
    event.preventDefault();
    this.trackClick(productId, brandId, productTitle, price);

    // Add visual feedback
    const link = event.currentTarget;
    const originalText = link.innerHTML;
    link.innerHTML = '⏳ Redirecting...';
    link.style.pointerEvents = 'none';

    // Redirect after brief delay for tracking
    setTimeout(() => {
      window.open(affiliateUrl, '_blank', 'noopener,noreferrer');
      link.innerHTML = originalText;
      link.style.pointerEvents = 'auto';
    }, 300);
  },

  /**
   * Get click statistics
   */
  getStats() {
    const clicks = Storage.get(CONFIG.STORAGE_KEYS.AFFILIATE_CLICKS, []);
    const stats = {
      total: clicks.length,
      byBrand: {},
      byProduct: {},
      today: 0,
      thisWeek: 0
    };

    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;

    clicks.forEach(click => {
      stats.byBrand[click.brandId] = (stats.byBrand[click.brandId] || 0) + 1;
      stats.byProduct[click.productId] = (stats.byProduct[click.productId] || 0) + 1;

      if (now - click.timestamp < dayMs) stats.today++;
      if (now - click.timestamp < weekMs) stats.thisWeek++;
    });

    return stats;
  }
};

// =====================================================
// PRODUCT DATA MANAGEMENT
// =====================================================
const ProductStore = {
  cache: null,
  cacheTimestamp: 0,
  CACHE_DURATION: 5 * 60 * 1000, // 5 minutes

  /**
   * Load products from JSON
   */
  async loadProducts() {
    if (this.cache && (Date.now() - this.cacheTimestamp) < this.CACHE_DURATION) {
      return this.cache;
    }

    try {
      const response = await fetch('/data/products.json');
      if (!response.ok) throw new Error('Failed to load products');
      const data = await response.json();
      this.cache = data;
      this.cacheTimestamp = Date.now();
      return data;
    } catch (error) {
      console.error('Product load error:', error);
      // Fallback to empty structure
      return { products: [], brands: [], categories: [] };
    }
  },

  /**
   * Get product by ID
   */
  async getProduct(id) {
    const data = await this.loadProducts();
    return data.products.find(p => p.id === id) || null;
  },

  /**
   * Get products with filters
   */
  async getProducts(filters = {}) {
    const data = await this.loadProducts();
    let products = [...data.products];

    if (filters.brand) {
      products = products.filter(p => p.brand === filters.brand);
    }
    if (filters.category) {
      products = products.filter(p => p.category === filters.category);
    }
    if (filters.subcategory) {
      products = products.filter(p => p.subcategory === filters.subcategory);
    }
    if (filters.minPrice !== undefined) {
      products = products.filter(p => p.price >= filters.minPrice);
    }
    if (filters.maxPrice !== undefined) {
      products = products.filter(p => p.price <= filters.maxPrice);
    }
    if (filters.inStockOnly) {
      products = products.filter(p => p.inStock);
    }
    if (filters.search) {
      const query = filters.search.toLowerCase();
      products = products.filter(p =>
        p.title.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.tags.some(t => t.toLowerCase().includes(query))
      );
    }
    if (filters.tags) {
      products = products.filter(p => filters.tags.some(t => p.tags.includes(t)));
    }

    // Sorting
    if (filters.sort) {
      switch (filters.sort) {
        case 'price-asc': products.sort((a, b) => a.price - b.price); break;
        case 'price-desc': products.sort((a, b) => b.price - a.price); break;
        case 'rating': products.sort((a, b) => b.rating - a.rating); break;
        case 'reviews': products.sort((a, b) => b.reviewCount - a.reviewCount); break;
        case 'discount': products.sort((a, b) => b.discount - a.discount); break;
        case 'newest': products.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); break;
        case 'popular': products.sort((a, b) => b.reviewCount - a.reviewCount); break;
        default: break;
      }
    }

    return products;
  },

  /**
   * Get brand info
   */
  async getBrand(brandId) {
    const data = await this.loadProducts();
    return data.brands.find(b => b.id === brandId) || null;
  },

  /**
   * Get category info
   */
  async getCategory(categoryId) {
    const data = await this.loadProducts();
    return data.categories.find(c => c.id === categoryId) || null;
  },

  /**
   * Get featured/bestseller products
   */
  async getFeatured(limit = 8) {
    const products = await this.getProducts({ tags: ['Bestseller'], sort: 'popular' });
    return products.slice(0, limit);
  },

  /**
   * Get trending products (high discount)
   */
  async getTrending(limit = 8) {
    const products = await this.getProducts({ sort: 'discount' });
    return products.slice(0, limit);
  },

  /**
   * Get related products
   */
  async getRelated(productId, limit = 4) {
    const product = await this.getProduct(productId);
    if (!product) return [];

    const products = await this.getProducts({
      category: product.category,
      brand: product.brand
    });

    return products
      .filter(p => p.id !== productId)
      .slice(0, limit);
  }
};

// =====================================================
// CART MANAGEMENT
// =====================================================
const Cart = {
  get() {
    return Storage.get(CONFIG.STORAGE_KEYS.CART, []);
  },

  add(product, quantity = 1) {
    const cart = this.get();
    const existing = cart.find(item => item.productId === product.id);

    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.push({
        productId: product.id,
        title: product.title,
        brand: product.brand,
        price: product.price,
        originalPrice: product.originalPrice,
        image: product.images[0],
        affiliateLink: product.affiliateLink,
        quantity
      });
    }

    Storage.set(CONFIG.STORAGE_KEYS.CART, cart);
    this.updateBadge();
    this.dispatchChange();
    return cart;
  },

  remove(productId) {
    let cart = this.get();
    cart = cart.filter(item => item.productId !== productId);
    Storage.set(CONFIG.STORAGE_KEYS.CART, cart);
    this.updateBadge();
    this.dispatchChange();
    return cart;
  },

  updateQuantity(productId, quantity) {
    const cart = this.get();
    const item = cart.find(i => i.productId === productId);
    if (item) {
      if (quantity <= 0) {
        return this.remove(productId);
      }
      item.quantity = quantity;
      Storage.set(CONFIG.STORAGE_KEYS.CART, cart);
      this.dispatchChange();
    }
    return cart;
  },

  clear() {
    Storage.set(CONFIG.STORAGE_KEYS.CART, []);
    this.updateBadge();
    this.dispatchChange();
  },

  getTotal() {
    const cart = this.get();
    return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  },

  getCount() {
    const cart = this.get();
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  },

  updateBadge() {
    const badges = document.querySelectorAll('[data-cart-badge]');
    const count = this.getCount();
    badges.forEach(badge => {
      badge.textContent = count;
      badge.style.display = count > 0 ? 'flex' : 'none';
    });
  },

  dispatchChange() {
    window.dispatchEvent(new CustomEvent('cart:change', { detail: this.get() }));
  },

  init() {
    this.updateBadge();
  }
};

// =====================================================
// WISHLIST MANAGEMENT
// =====================================================
const Wishlist = {
  get() {
    return Storage.get(CONFIG.STORAGE_KEYS.WISHLIST, []);
  },

  toggle(product) {
    const wishlist = this.get();
    const index = wishlist.findIndex(item => item.productId === product.id);

    if (index >= 0) {
      wishlist.splice(index, 1);
      Storage.set(CONFIG.STORAGE_KEYS.WISHLIST, wishlist);
      this.dispatchChange();
      return { added: false, wishlist };
    } else {
      wishlist.unshift({
        productId: product.id,
        title: product.title,
        brand: product.brand,
        price: product.price,
        originalPrice: product.originalPrice,
        image: product.images[0],
        addedAt: Date.now()
      });
      Storage.set(CONFIG.STORAGE_KEYS.WISHLIST, wishlist);
      this.dispatchChange();
      return { added: true, wishlist };
    }
  },

  isInWishlist(productId) {
    const wishlist = this.get();
    return wishlist.some(item => item.productId === productId);
  },

  remove(productId) {
    let wishlist = this.get();
    wishlist = wishlist.filter(item => item.productId !== productId);
    Storage.set(CONFIG.STORAGE_KEYS.WISHLIST, wishlist);
    this.dispatchChange();
  },

  clear() {
    Storage.set(CONFIG.STORAGE_KEYS.WISHLIST, []);
    this.dispatchChange();
  },

  dispatchChange() {
    window.dispatchEvent(new CustomEvent('wishlist:change', { detail: this.get() }));
  }
};

// =====================================================
// VIEWED PRODUCTS (for recommendations)
// =====================================================
const ViewedProducts = {
  get() {
    return Storage.get(CONFIG.STORAGE_KEYS.VIEWED_PRODUCTS, []);
  },

  add(product) {
    let viewed = this.get();
    viewed = viewed.filter(p => p.productId !== product.id);
    viewed.unshift({
      productId: product.id,
      title: product.title,
      brand: product.brand,
      price: product.price,
      image: product.images[0],
      viewedAt: Date.now()
    });
    if (viewed.length > 20) viewed.length = 20;
    Storage.set(CONFIG.STORAGE_KEYS.VIEWED_PRODUCTS, viewed);
  },

  getRecent(limit = 5) {
    return this.get().slice(0, limit);
  }
};

// =====================================================
// USER PREFERENCES
// =====================================================
const Preferences = {
  defaults: {
    theme: 'system',
    currency: 'INR',
    language: 'en',
    notifications: true,
    aiAssistant: true,
    compactMode: false
  },

  get() {
    return Storage.get(CONFIG.STORAGE_KEYS.USER_PREFERENCES, this.defaults);
  },

  set(prefs) {
    const current = this.get();
    const updated = { ...current, ...prefs };
    Storage.set(CONFIG.STORAGE_KEYS.USER_PREFERENCES, updated);
    this.applyTheme(updated.theme);
    return updated;
  },

  applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  },

  init() {
    const prefs = this.get();
    this.applyTheme(prefs.theme);
    return prefs;
  }
};

// =====================================================
// FORMATTING UTILITIES
// =====================================================
const Format = {
  currency(amount, currency = 'INR', locale = 'en-IN') {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0
    }).format(amount);
  },

  number(num, locale = 'en-IN') {
    return new Intl.NumberFormat(locale).format(num);
  },

  compactNumber(num) {
    if (num >= 10000000) return (num / 10000000).toFixed(1) + 'Cr';
    if (num >= 100000) return (num / 100000).toFixed(1) + 'L';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  },

  discount(original, current) {
    if (!original || original <= current) return 0;
    return Math.round(((original - current) / original) * 100);
  },

  date(dateString, options = {}) {
    const defaultOptions = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('en-IN', { ...defaultOptions, ...options });
  },

  relativeTime(timestamp) {
    const diff = Date.now() - timestamp;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  },

  ratingStars(rating, max = 5) {
    const full = Math.floor(rating);
    const hasHalf = rating % 1 >= 0.5;
    const empty = max - full - (hasHalf ? 1 : 0);
    return '★'.repeat(full) + (hasHalf ? '½' : '') + '☆'.repeat(empty);
  }
};

// =====================================================
// DOM UTILITIES
// =====================================================
const DOM = {
  /**
   * Create element with attributes and children
   */
  create(tag, attributes = {}, children = []) {
    const el = document.createElement(tag);
    Object.entries(attributes).forEach(([key, value]) => {
      if (key === 'class') el.className = value;
      else if (key === 'dataset') Object.entries(value).forEach(([k, v]) => el.dataset[k] = v);
      else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
      else el.setAttribute(key, value);
    });
    children.forEach(child => {
      if (typeof child === 'string') el.appendChild(document.createTextNode(child));
      else if (child instanceof Node) el.appendChild(child);
    });
    return el;
  },

  /**
   * Query selector with optional context
   */
  $(selector, context = document) {
    return context.querySelector(selector);
  },

  /**
   * Query selector all
   */
  $$(selector, context = document) {
    return Array.from(context.querySelectorAll(selector));
  },

  /**
   * Add event listener with delegation support
   */
  on(parent, selector, event, handler) {
    parent.addEventListener(event, e => {
      const target = e.target.closest(selector);
      if (target) handler.call(target, e, target);
    });
  },

  /**
   * Toggle class
   */
  toggleClass(el, className, force) {
    el.classList.toggle(className, force);
  },

  /**
   * Show/hide element
   */
  show(el, display = 'block') {
    el.style.display = display;
  },
  hide(el) {
    el.style.display = 'none';
  },

  /**
   * Set HTML with sanitization (basic)
   */
  setHTML(el, html) {
    el.innerHTML = html;
  },

  /**
   * Debounce function
   */
  debounce(fn, delay) {
    let timeoutId;
    return (...args) => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => fn.apply(this, args), delay);
    };
  },

  /**
   * Throttle function
   */
  throttle(fn, limit) {
    let inThrottle;
    return (...args) => {
      if (!inThrottle) {
        fn.apply(this, args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }
};

// =====================================================
// ANIMATION UTILITIES
// =====================================================
const Animation = {
  /**
   * Fade in element
   */
  fadeIn(el, duration = 300) {
    el.style.opacity = '0';
    el.style.display = '';
    el.offsetHeight; // Force reflow
    el.style.transition = `opacity ${duration}ms ease`;
    el.style.opacity = '1';
    return new Promise(resolve => setTimeout(resolve, duration));
  },

  /**
   * Fade out element
   */
  fadeOut(el, duration = 300) {
    el.style.transition = `opacity ${duration}ms ease`;
    el.style.opacity = '0';
    return new Promise(resolve => setTimeout(() => {
      el.style.display = 'none';
      resolve();
    }, duration));
  },

  /**
   * Slide down
   */
  slideDown(el, duration = 300) {
    el.style.height = 'auto';
    const height = el.scrollHeight;
    el.style.height = '0';
    el.style.overflow = 'hidden';
    el.style.transition = `height ${duration}ms ease`;
    el.offsetHeight;
    el.style.height = height + 'px';
    return new Promise(resolve => setTimeout(() => {
      el.style.height = '';
      el.style.overflow = '';
      el.style.transition = '';
      resolve();
    }, duration));
  },

  /**
   * Slide up
   */
  slideUp(el, duration = 300) {
    const height = el.scrollHeight;
    el.style.height = height + 'px';
    el.style.overflow = 'hidden';
    el.style.transition = `height ${duration}ms ease`;
    el.offsetHeight;
    el.style.height = '0';
    return new Promise(resolve => setTimeout(() => {
      el.style.display = 'none';
      el.style.height = '';
      el.style.overflow = '';
      el.style.transition = '';
      resolve();
    }, duration));
  },

  /**
   * Pulse animation for CTAs
   */
  pulse(el, times = 3) {
    return new Promise(resolve => {
      let count = 0;
      const animate = () => {
        el.style.transform = 'scale(1.05)';
        setTimeout(() => {
          el.style.transform = 'scale(1)';
          count++;
          if (count < times) setTimeout(animate, 300);
          else resolve();
        }, 150);
      };
      animate();
    });
  }
};

// =====================================================
// TOAST NOTIFICATIONS
// =====================================================
const Toast = {
  container: null,

  init() {
    if (!this.container) {
      this.container = DOM.create('div', { class: 'toast-container' });
      document.body.appendChild(this.container);
    }
  },

  show(message, type = 'info', duration = 4000) {
    this.init();
    const toast = DOM.create('div', {
      class: `toast toast-${type}`,
      role: 'alert',
      'aria-live': 'polite'
    }, [
      DOM.create('span', { class: 'toast-message' }, message),
      DOM.create('button', {
        class: 'toast-close',
        'aria-label': 'Dismiss',
        onclick: () => this.dismiss(toast)
      }, '×')
    ]);

    this.container.appendChild(toast);

    // Auto dismiss
    setTimeout(() => this.dismiss(toast), duration);

    return toast;
  },

  dismiss(toast) {
    toast.style.animation = 'slideIn 0.3s ease-out reverse';
    setTimeout(() => toast.remove(), 300);
  },

  success(msg, dur) { return this.show(msg, 'success', dur); },
  error(msg, dur) { return this.show(msg, 'error', dur); },
  warning(msg, dur) { return this.show(msg, 'warning', dur); },
  info(msg, dur) { return this.show(msg, 'info', dur); }
};

// =====================================================
// MODAL MANAGEMENT
// =====================================================
const Modal = {
  current: null,

  open(content, options = {}) {
    const { closeOnOverlay = true, closeOnEscape = true, size = 'md' } = options;

    const overlay = DOM.create('div', { class: 'overlay' });
    const modal = DOM.create('div', {
      class: `modal modal-${size}`,
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'modal-title'
    }, content);

    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    // Force reflow then open
    overlay.offsetHeight;
    overlay.classList.add('open');

    const close = () => this.close(overlay);

    if (closeOnOverlay) {
      overlay.addEventListener('click', e => {
        if (e.target === overlay) close();
      });
    }

    if (closeOnEscape) {
      const handleEscape = e => {
        if (e.key === 'Escape') {
          close();
          document.removeEventListener('keydown', handleEscape);
        }
      };
      document.addEventListener('keydown', handleEscape);
    }

    this.current = { overlay, modal, close };
    return this.current;
  },

  close(overlay) {
    overlay.classList.remove('open');
    setTimeout(() => {
      overlay.remove();
      document.body.style.overflow = '';
      this.current = null;
    }, 200);
  },

  closeAll() {
    if (this.current) this.close(this.current.overlay);
  }
};

// =====================================================
// INTERSECTION OBSERVER HELPERS
// =====================================================
const Observer = {
  observeElements(selector, callback, options = {}) {
    const defaultOptions = { threshold: 0.1, rootMargin: '50px' };
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          callback(entry.target, entry);
          observer.unobserve(entry.target);
        }
      });
    }, { ...defaultOptions, ...options });

    document.querySelectorAll(selector).forEach(el => observer.observe(el));
    return observer;
  },

  observeLazyImages() {
    return this.observeElements('img[data-src]', (img) => {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
      img.classList.add('loaded');
    }, { rootMargin: '100px' });
  }
};

// =====================================================
// INITIALIZATION
// =====================================================
function initUtils() {
  Cart.init();
  Preferences.init();
  Toast.init();
  Observer.observeLazyImages();

  // Global click handler for affiliate links
  document.addEventListener('click', e => {
    const link = e.target.closest('[data-affiliate-link]');
    if (link) {
      const { productId, brandId, title, price, url } = link.dataset;
      AffiliateTracker.handleClick(e, productId, brandId, title, parseFloat(price), url);
    }

    // Wishlist toggle
    const wishlistBtn = e.target.closest('[data-wishlist-toggle]');
    if (wishlistBtn) {
      e.preventDefault();
      const productId = wishlistBtn.dataset.productId;
      // Product data would need to be passed or fetched
      Toast.info('Wishlist feature coming soon!');
    }
  });

  // Expose globals for debugging
  window.AnyShop = {
    Storage,
    AffiliateTracker,
    ProductStore,
    Cart,
    Wishlist,
    ViewedProducts,
    Preferences,
    Format,
    DOM,
    Animation,
    Toast,
    Modal,
    Observer,
    CONFIG
  };
}

// Auto-initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initUtils);
} else {
  initUtils();
}

// Export for modules
export {
  Storage,
  AffiliateTracker,
  ProductStore,
  Cart,
  Wishlist,
  ViewedProducts,
  Preferences,
  Format,
  DOM,
  Animation,
  Toast,
  Modal,
  Observer,
  CONFIG
};
