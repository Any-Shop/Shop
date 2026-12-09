/**
 * Any-Shop Floating AI Assistant
 * Persistent across pages, provides product recommendations, comparisons, deal alerts
 */

const AIAssistant = {
  // State
  isOpen: false,
  isMinimized: false,
  chatHistory: [],
  currentContext: null,
  typingIndicator: null,

  // DOM Elements
  elements: {},

  // Product knowledge base (synced from ProductStore)
  productKnowledge: null,

  // Response templates
  responses: {
    greetings: [
      "Hey there! 👋 I'm your personal shopping assistant. What are you hunting for today?",
      "Welcome to Any-Shop! 🛍️ I can help you find the best deals across 50+ brands. What's on your wishlist?",
      "Hi! 🎯 Need help finding something? I know all the hidden gems and flash deals across Flipkart, Amazon, Myntra & more!"
    ],
    fallback: [
      "I'm still learning! 🤔 Could you rephrase that? I'm great at finding products, comparing prices, and hunting deals.",
      "Hmm, I didn't quite catch that. Try asking me things like 'best phone under 30k' or 'show me Nike shoes on sale'!"
    ],
    thinking: [
      "Let me check the latest deals... 🔍",
      "Searching across all brands for you... ⚡",
      "Finding the best matches... 🎯"
    ]
  },

  // Intent patterns
  intents: {
    search: [
      /find|search|look for|show me|get me/i,
      /best|top|recommend|suggest/i
    ],
    compare: [
      /compare|versus|vs|difference|better/i
    ],
    price: [
      /price|cost|cheap|budget|under|below|less than/i
    ],
    category: [
      /phone|laptop|shoe|shirt|tv|watch|headphone|tablet|camera/i
    ],
    brand: [
      /flipkart|amazon|myntra|shopsy|meesho|ajio|jiomart|hp|dell|tanishq|nykaa|nike|adidas|samsung|apple|oneplus|xiaomi/i
    ],
    deal: [
      /deal|offer|discount|sale|coupon|promo|cashback/i
    ],
    help: [
      /help|how|what can you do|features/i
    ],
    cart: [
      /cart|buy|purchase|order|checkout/i
    ],
    wishlist: [
      /wishlist|save|favorite|heart|like/i
    ]
  },

  /**
   * Initialize the AI Assistant
   */
  async init() {
    this.loadHistory();
    this.createUI();
    this.bindEvents();
    this.loadProductKnowledge();
    this.showWelcomeMessage();
  },

  /**
   * Load chat history from storage
   */
  loadHistory() {
    this.chatHistory = window.AnyShop?.Storage?.get('anyShop_ai_chat', []) || [];
    // Keep last 50 messages
    if (this.chatHistory.length > 50) this.chatHistory = this.chatHistory.slice(-50);
  },

  /**
   * Save chat history to storage
   */
  saveHistory() {
    window.AnyShop?.Storage?.set('anyShop_ai_chat', this.chatHistory);
  },

  /**
   * Load product knowledge for contextual responses
   */
  async loadProductKnowledge() {
    try {
      const data = await window.AnyShop?.ProductStore?.loadProducts();
      if (data) this.productKnowledge = data;
    } catch (e) {
      console.warn('Failed to load product knowledge:', e);
    }
  },

  /**
   * Create the floating AI Assistant UI
   */
  createUI() {
    // Main container
    const container = document.createElement('div');
    container.id = 'ai-assistant';
    container.className = 'ai-assistant';
    container.innerHTML = `
      <!-- Floating Button -->
      <button class="ai-fab" id="aiFab" aria-label="Open AI Shopping Assistant" title="Shopping Assistant">
        <svg class="ai-fab-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="ai-fab-pulse"></span>
        <span class="ai-fab-badge" id="aiFabBadge" aria-live="polite"></span>
      </button>

      <!-- Chat Window -->
      <div class="ai-window" id="aiWindow" role="dialog" aria-label="AI Shopping Assistant" aria-hidden="true">
        <!-- Header -->
        <header class="ai-header">
          <div class="ai-header-info">
            <div class="ai-avatar">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                <path d="M8 21h8M12 17v4"></path>
              </svg>
            </div>
            <div>
              <h3 class="ai-title">Shopping Assistant</h3>
              <span class="ai-status">Online • Smart deals</span>
            </div>
          </div>
          <div class="ai-header-actions">
            <button class="ai-btn-icon" id="aiMinimize" aria-label="Minimize" title="Minimize">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </button>
            <button class="ai-btn-icon" id="aiClose" aria-label="Close" title="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
        </header>

        <!-- Messages Area -->
        <div class="ai-messages" id="aiMessages" role="log" aria-live="polite" aria-atomic="false">
          <!-- Messages will be inserted here -->
        </div>

        <!-- Quick Actions -->
        <div class="ai-quick-actions" id="aiQuickActions" role="group" aria-label="Quick actions">
          <!-- Dynamic quick action buttons -->
        </div>

        <!-- Input Area -->
        <div class="ai-input-area">
          <form class="ai-input-form" id="aiInputForm">
            <div class="ai-input-wrapper">
              <button type="button" class="ai-input-btn" id="aiVoiceBtn" aria-label="Voice input" title="Voice search">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                  <line x1="12" y1="19" x2="12" y2="22"></line>
                </svg>
              </button>
              <input
                type="text"
                class="ai-input"
                id="aiInput"
                placeholder="Ask me anything... (e.g., 'best phone under 30k')"
                autocomplete="off"
                aria-label="Your message"
                spellcheck="false"
              >
              <button type="button" class="ai-input-btn" id="aiAttachBtn" aria-label="Attach" title="Share product">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.49"></path>
                </svg>
              </button>
            </div>
            <button type="submit" class="ai-send-btn" id="aiSendBtn" aria-label="Send message" disabled>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
          <p class="ai-disclaimer">AI assistant • Data from 50+ brands • Your privacy matters</p>
        </div>
      </div>

      <!-- Minimized State -->
      <div class="ai-minimized" id="aiMinimized" role="dialog" aria-label="AI Assistant minimized" aria-hidden="true">
        <div class="ai-minimized-content">
          <span class="ai-minimized-text" id="aiMinimizedText">How can I help?</span>
          <button class="ai-minimized-close" id="aiMinimizedClose" aria-label="Close assistant">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(container);

    // Cache elements
    this.elements = {
      container,
      fab: container.querySelector('#aiFab'),
      fabBadge: container.querySelector('#aiFabBadge'),
      window: container.querySelector('#aiWindow'),
      minimized: container.querySelector('#aiMinimized'),
      minimizedText: container.querySelector('#aiMinimizedText'),
      messages: container.querySelector('#aiMessages'),
      quickActions: container.querySelector('#aiQuickActions'),
      inputForm: container.querySelector('#aiInputForm'),
      input: container.querySelector('#aiInput'),
      sendBtn: container.querySelector('#aiSendBtn'),
      voiceBtn: container.querySelector('#aiVoiceBtn'),
      attachBtn: container.querySelector('#aiAttachBtn'),
      minimizeBtn: container.querySelector('#aiMinimize'),
      closeBtn: container.querySelector('#aiClose'),
      minimizedCloseBtn: container.querySelector('#aiMinimizedClose')
    };

    // Restore state
    if (this.isMinimized) this.showMinimized();
    else if (this.isOpen) this.openWindow();
  },

  /**
   * Bind event listeners
   */
  bindEvents() {
    const { fab, window, minimized, inputForm, input, sendBtn, minimizeBtn, closeBtn, minimizedCloseBtn, voiceBtn, attachBtn } = this.elements;

    // FAB click - toggle window
    fab.addEventListener('click', () => this.toggleWindow());

    // Minimize button
    minimizeBtn.addEventListener('click', () => this.minimize());

    // Close buttons
    closeBtn.addEventListener('click', () => this.closeWindow());
    minimizedCloseBtn.addEventListener('click', () => this.closeCompletely());

    // Minimized click - restore
    minimized.addEventListener('click', () => this.restoreFromMinimized());

    // Form submit
    inputForm.addEventListener('submit', e => {
      e.preventDefault();
      this.sendMessage(input.value.trim());
    });

    // Input changes
    input.addEventListener('input', () => {
      sendBtn.disabled = !input.value.trim();
      this.updateQuickActions(input.value.trim());
    });

    // Voice button (placeholder)
    voiceBtn.addEventListener('click', () => this.handleVoiceInput());

    // Attach button (placeholder)
    attachBtn.addEventListener('click', () => this.handleAttach());

    // Keyboard shortcuts
    document.addEventListener('keydown', e => {
      // Ctrl/Cmd + Shift + A to toggle
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'A') {
        e.preventDefault();
        this.toggleWindow();
      }
      // Escape to close
      if (e.key === 'Escape' && this.isOpen) {
        this.closeWindow();
      }
    });

    // Click outside to close (optional)
    document.addEventListener('click', e => {
      if (this.isOpen && !window.contains(e.target) && !fab.contains(e.target)) {
        // Don't auto-close on outside click for better UX
      }
    });
  },

  /**
   * Toggle chat window
   */
  toggleWindow() {
    if (this.isOpen) this.closeWindow();
    else this.openWindow();
  },

  /**
   * Open chat window
   */
  openWindow() {
    this.isOpen = true;
    this.isMinimized = false;
    this.elements.window.hidden = false;
    this.elements.window.setAttribute('aria-hidden', 'false');
    this.elements.fab.setAttribute('aria-expanded', 'true');
    this.elements.minimized.hidden = true;
    this.elements.input.focus();
    this.renderMessages();
    this.updateQuickActions('');
    this.scrollToBottom();
  },

  /**
   * Close chat window
   */
  closeWindow() {
    this.isOpen = false;
    this.elements.window.hidden = true;
    this.elements.window.setAttribute('aria-hidden', 'true');
    this.elements.fab.setAttribute('aria-expanded', 'false');
  },

  /**
   * Minimize to floating bar
   */
  minimize() {
    this.isMinimized = true;
    this.isOpen = false;
    this.elements.window.hidden = true;
    this.elements.window.setAttribute('aria-hidden', 'true');
    this.elements.fab.setAttribute('aria-expanded', 'false');
    this.showMinimized();
  },

  /**
   * Show minimized state
   */
  showMinimized() {
    this.elements.minimized.hidden = false;
    this.elements.minimized.setAttribute('aria-hidden', 'false');
    // Show last message preview
    const lastUserMsg = [...this.chatHistory].reverse().find(m => m.role === 'user');
    if (lastUserMsg) {
      this.elements.minimizedText.textContent = lastUserMsg.content.slice(0, 30) + '...';
    }
  },

  /**
   * Restore from minimized
   */
  restoreFromMinimized() {
    this.isMinimized = false;
    this.openWindow();
  },

  /**
   * Close completely (hide FAB too)
   */
  closeCompletely() {
    this.isMinimized = false;
    this.isOpen = false;
    this.elements.minimized.hidden = true;
    this.elements.minimized.setAttribute('aria-hidden', 'true');
    // Optional: hide FAB after explicit close
    // this.elements.fab.hidden = true;
  },

  /**
   * Send user message
   */
  async sendMessage(text) {
    if (!text) return;

    const { input, sendBtn } = this.elements;

    // Add user message
    this.addMessage('user', text);
    input.value = '';
    sendBtn.disabled = true;
    this.updateQuickActions('');

    // Show typing indicator
    this.showTypingIndicator();

    // Process and respond
    try {
      const response = await this.generateResponse(text);
      this.hideTypingIndicator();
      this.addMessage('assistant', response);
    } catch (error) {
      this.hideTypingIndicator();
      this.addMessage('assistant', this.getRandomResponse(this.responses.fallback));
    }

    this.scrollToBottom();
  },

  /**
   * Add message to chat
   */
  addMessage(role, content, meta = {}) {
    const message = {
      role,
      content,
      timestamp: Date.now(),
      ...meta
    };

    this.chatHistory.push(message);
    this.saveHistory();

    if (this.isOpen) {
      this.renderMessage(message);
      this.scrollToBottom();
    } else if (!this.isMinimized) {
      // Show notification badge
      this.showNotificationBadge();
    }
  },

  /**
   * Render all messages
   */
  renderMessages() {
    this.elements.messages.innerHTML = '';
    this.chatHistory.forEach(msg => this.renderMessage(msg));
  },

  /**
   * Render single message
   */
  renderMessage(message) {
    const { messages } = this.elements;
    const isUser = message.role === 'user';

    const messageEl = document.createElement('div');
    messageEl.className = `ai-message ai-message-${isUser ? 'user' : 'assistant'}`;
    messageEl.dataset.timestamp = message.timestamp;

    let contentHTML = this.formatMessage(message.content);

    if (message.products && message.products.length) {
      contentHTML += this.renderProductCards(message.products);
    }

    if (message.quickReplies && message.quickReplies.length) {
      contentHTML += this.renderQuickReplies(message.quickReplies);
    }

    messageEl.innerHTML = `
      <div class="ai-message-avatar">
        ${isUser
          ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>'
          : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"></rect><path d="M8 21h8M12 17v4"></path></svg>'
        }
      </div>
      <div class="ai-message-content">
        <div class="ai-message-bubble">${contentHTML}</div>
        <span class="ai-message-time">${this.formatTime(message.timestamp)}</span>
      </div>
    `;

    messages.appendChild(messageEl);

    // Bind product card clicks
    messageEl.querySelectorAll('[data-affiliate-link]').forEach(link => {
      link.addEventListener('click', e => {
        const { productId, brandId, title, price, url } = link.dataset;
        window.AnyShop?.AffiliateTracker?.handleClick(e, productId, brandId, title, parseFloat(price), url);
      });
    });

    // Bind quick reply clicks
    messageEl.querySelectorAll('[data-quick-reply]').forEach(btn => {
      btn.addEventListener('click', () => this.sendMessage(btn.dataset.quickReply));
    });
  },

  /**
   * Format message content (basic markdown-like)
   */
  formatMessage(text) {
    return text
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  },

  /**
   * Render product cards in message
   */
  renderProductCards(products) {
    if (!products.length) return '';

    return `
      <div class="ai-product-carousel" role="list">
        ${products.map(p => `
          <article class="ai-product-card" role="listitem">
            <a href="${p.affiliateLink}" class="ai-product-link" data-affiliate-link
               data-product-id="${p.id}" data-brand-id="${p.brand}"
               data-title="${this.escapeHtml(p.title)}" data-price="${p.price}" data-url="${p.affiliateLink}"
               target="_blank" rel="noopener noreferrer">
              <div class="ai-product-image">
                <img src="${p.image}" alt="${this.escapeHtml(p.title)}" loading="lazy">
                ${p.discount ? `<span class="ai-product-badge">-${p.discount}%</span>` : ''}
              </div>
              <div class="ai-product-info">
                <p class="ai-product-brand">${this.escapeHtml(p.brand)}</p>
                <h4 class="ai-product-title">${this.escapeHtml(p.title)}</h4>
                <div class="ai-product-price">
                  <span class="ai-price-current">${window.AnyShop?.Format?.currency(p.price) || '₹' + p.price}</span>
                  ${p.originalPrice && p.originalPrice > p.price ? `
                    <span class="ai-price-original">${window.AnyShop?.Format?.currency(p.originalPrice) || '₹' + p.originalPrice}</span>
                  ` : ''}
                </div>
                <span class="ai-product-cta">View Deal →</span>
              </div>
            </a>
          </article>
        `).join('')}
      </div>
    `;
  },

  /**
   * Render quick reply buttons
   */
  renderQuickReplies(replies) {
    return `
      <div class="ai-quick-replies" role="group">
        ${replies.map(r => `
          <button type="button" class="ai-quick-reply" data-quick-reply="${this.escapeHtml(r)}">${this.escapeHtml(r)}</button>
        `).join('')}
      </div>
    `;
  },

  /**
   * Update quick action buttons based on input
   */
  updateQuickActions(inputValue) {
    const { quickActions } = this.elements;
    let actions = [];

    if (!inputValue) {
      // Default suggestions
      actions = [
        { text: '🔥 Trending Deals', query: 'show me trending deals' },
        { text: '📱 Best Phones', query: 'best phone under 30000' },
        { text: '👟 Running Shoes', query: 'nike running shoes deals' },
        { text: '💻 Laptops for Work', query: 'best laptop for office under 60000' },
        { text: '🎧 Headphones', query: 'wireless headphones with anc' },
        { text: '💄 Skincare', query: 'best niacinamide serum' }
      ];
    } else {
      // Contextual suggestions based on input
      const lower = inputValue.toLowerCase();
      if (lower.includes('phone') || lower.includes('mobile')) {
        actions = [
          { text: 'Under ₹20,000', query: 'best phone under 20000' },
          { text: 'Under ₹30,000', query: 'best phone under 30000' },
          { text: 'Camera Focus', query: 'best camera phone 2024' },
          { text: 'Gaming Phone', query: 'best gaming phone' },
          { text: 'iPhone Deals', query: 'iphone deals flipkart amazon' }
        ];
      } else if (lower.includes('laptop')) {
        actions = [
          { text: 'Under ₹50,000', query: 'best laptop under 50000' },
          { text: 'MacBook Deals', query: 'macbook air m2 m3 deals' },
          { text: 'Gaming Laptop', query: 'gaming laptop under 80000' },
          { text: 'Office/Student', query: 'best student laptop' }
        ];
      } else if (lower.includes('shoe') || lower.includes('sneaker')) {
        actions = [
          { text: 'Nike Deals', query: 'nike shoes sale' },
          { text: 'Adidas Running', query: 'adidas running shoes' },
          { text: 'Under ₹3000', query: 'shoes under 3000' },
          { text: 'Gym/Workout', query: 'best gym shoes' }
        ];
      } else {
        actions = [
          { text: 'Compare Prices', query: 'compare prices for ' + inputValue },
          { text: 'Find Coupons', query: 'coupons for ' + inputValue },
          { text: 'Best Seller', query: 'best selling ' + inputValue }
        ];
      }
    }

    quickActions.innerHTML = actions.map(a => `
      <button type="button" class="ai-quick-action" data-quick-action="${this.escapeHtml(a.query)}">${this.escapeHtml(a.text)}</button>
    `).join('');

    // Bind clicks
    quickActions.querySelectorAll('[data-quick-action]').forEach(btn => {
      btn.addEventListener('click', () => this.sendMessage(btn.dataset.quickAction));
    });
  },

  /**
   * Show typing indicator
   */
  showTypingIndicator() {
    const { messages } = this.elements;
    this.typingIndicator = document.createElement('div');
    this.typingIndicator.className = 'ai-message ai-message-assistant ai-typing-indicator';
    this.typingIndicator.innerHTML = `
      <div class="ai-message-avatar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="2" y="3" width="20" height="14" rx="2"></rect>
          <path d="M8 21h8M12 17v4"></path>
        </svg>
      </div>
      <div class="ai-message-content">
        <div class="ai-typing-bubble">
          <span></span><span></span><span></span>
        </div>
      </div>
    `;
    messages.appendChild(this.typingIndicator);
    this.scrollToBottom();
  },

  /**
   * Hide typing indicator
   */
  hideTypingIndicator() {
    if (this.typingIndicator) {
      this.typingIndicator.remove();
      this.typingIndicator = null;
    }
  },

  /**
   * Generate AI response based on user input
   */
  async generateResponse(userInput) {
    const lower = userInput.toLowerCase();

    // Check intents
    const intent = this.detectIntent(lower);

    switch (intent) {
      case 'help':
        return this.getHelpResponse();
      case 'search':
        return await this.handleSearchIntent(userInput);
      case 'compare':
        return await this.handleCompareIntent(userInput);
      case 'deal':
        return await this.handleDealIntent(userInput);
      case 'cart':
        return this.handleCartIntent();
      case 'wishlist':
        return this.handleWishlistIntent();
      default:
        return await this.handleGeneralQuery(userInput);
    }
  },

  /**
   * Detect user intent from input
   */
  detectIntent(input) {
    for (const [intent, patterns] of Object.entries(this.intents)) {
      if (patterns.some(pattern => pattern.test(input))) {
        return intent;
      }
    }
    return 'general';
  },

  /**
   * Handle search intent
   */
  async handleSearchIntent(query) {
    const thinkingMsg = this.getRandomResponse(this.responses.thinking);
    // We already showed typing, so just process

    // Extract keywords
    const products = await this.searchProducts(query);
    if (products.length) {
      const topProducts = products.slice(0, 3);
      const response = `Found ${products.length} matches! Here are the top deals:`;
      return {
        text: response,
        products: topProducts.map(p => ({
          id: p.id,
          title: p.title,
          brand: p.brand,
          price: p.price,
          originalPrice: p.originalPrice,
          discount: p.discount,
          image: p.images[0],
          affiliateLink: p.affiliateLink
        })),
        quickReplies: [
          'Show more options',
          'Compare top 3',
          'Filter by brand',
          'Sort by discount'
        ]
      };
    }

    return {
      text: `I couldn't find exact matches for "${query}". Try broader terms like "phone", "laptop", "shoes", or tell me your budget!`,
      quickReplies: ['Best phones under 20k', 'Laptops under 50k', 'Running shoes deals', 'Trending now']
    };
  },

  /**
   * Handle compare intent
   */
  async handleCompareIntent(query) {
    // Extract product names from query
    const products = await this.searchProducts(query);
    if (products.length >= 2) {
      const top2 = products.slice(0, 2);
      return {
        text: `Here's a quick comparison of the top 2 options:`,
        products: top2.map(p => ({
          id: p.id,
          title: p.title,
          brand: p.brand,
          price: p.price,
          originalPrice: p.originalPrice,
          discount: p.discount,
          image: p.images[0],
          affiliateLink: p.affiliateLink
        })),
        quickReplies: ['Show specs comparison', 'Which is better value?', 'More alternatives']
      };
    }
    return {
      text: `I need at least 2 products to compare. Try asking "compare iPhone 15 vs Samsung S24" or "compare Nike vs Adidas running shoes"`,
      quickReplies: ['iPhone 15 vs S24', 'MacBook Air vs Dell XPS', 'Nike vs Adidas shoes']
    };
  },

  /**
   * Handle deal intent
   */
  async handleDealIntent(query) {
    const products = await this.searchProducts(query);
    const dealProducts = products
      .filter(p => p.discount && p.discount >= 20)
      .sort((a, b) => b.discount - a.discount)
      .slice(0, 4);

    if (dealProducts.length) {
      return {
        text: `🔥 Found ${dealProducts.length} hot deals with 20%+ off!`,
        products: dealProducts.map(p => ({
          id: p.id,
          title: p.title,
          brand: p.brand,
          price: p.price,
          originalPrice: p.originalPrice,
          discount: p.discount,
          image: p.images[0],
          affiliateLink: p.affiliateLink
        })),
        quickReplies: ['More deals', 'Flash sales only', 'Bank offers', 'Coupons']
      };
    }
    return {
      text: `No major discounts on "${query}" right now. Want me to check trending deals across all categories?`,
      quickReplies: ['Trending deals', 'Flash sales', 'Bank offers', 'Clearance sale']
    };
  },

  /**
   * Handle cart intent
   */
  handleCartIntent() {
    const cart = window.AnyShop?.Cart?.get() || [];
    if (cart.length) {
      const total = window.AnyShop?.Cart?.getTotal() || 0;
      return {
        text: `You have ${cart.length} item(s) in your cart (${window.AnyShop?.Format?.currency(total) || '₹' + total}). Ready to checkout?`,
        quickReplies: ['View cart', 'Checkout now', 'Clear cart', 'Continue shopping']
      };
    }
    return {
      text: `Your cart is empty! 🛒 Let me help you find something amazing.`,
      quickReplies: ['Trending products', 'Best sellers', 'Deals under 1000', 'Gift ideas']
    };
  },

  /**
   * Handle wishlist intent
   */
  handleWishlistIntent() {
    const wishlist = window.AnyShop?.Wishlist?.get() || [];
    if (wishlist.length) {
      return {
        text: `You have ${wishlist.length} saved item(s) in your wishlist. Want to see them?`,
        quickReplies: ['Show wishlist', 'Move to cart', 'Share wishlist', 'Clear wishlist']
      };
    }
    return {
      text: `Your wishlist is empty! ❤️ Start saving products you love.`,
      quickReplies: ['Trending products', 'Best sellers', 'Gift ideas']
    };
  },

  /**
   * Handle general query
   */
  async handleGeneralQuery(query) {
    const products = await this.searchProducts(query);
    if (products.length) {
      return {
        text: `Here are some relevant options:`,
        products: products.slice(0, 3).map(p => ({
          id: p.id,
          title: p.title,
          brand: p.brand,
          price: p.price,
          originalPrice: p.originalPrice,
          discount: p.discount,
          image: p.images[0],
          affiliateLink: p.affiliateLink
        })),
        quickReplies: ['More options', 'Filter by price', 'Filter by brand', 'Best rated']
      };
    }
    return this.getRandomResponse(this.responses.fallback);
  },

  /**
   * Search products using ProductStore
   */
  async searchProducts(query) {
    if (!window.AnyShop?.ProductStore) return [];

    // Extract filters from query
    const filters = this.extractFilters(query);
    return await window.AnyShop.ProductStore.getProducts(filters);
  },

  /**
   * Extract filters from natural language query
   */
  extractFilters(query) {
    const lower = query.toLowerCase();
    const filters = {};

    // Price extraction
    const priceMatch = lower.match(/(?:under|below|less than|budget|max)\s*(?:rs\.?|₹)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(?:k|thousand)?/i);
    if (priceMatch) {
      let price = parseFloat(priceMatch[1].replace(/,/g, ''));
      if (lower.includes('k') || lower.includes('thousand')) price *= 1000;
      filters.maxPrice = price;
    }

    // Brand extraction
    const brands = ['flipkart', 'amazon', 'myntra', 'shopsy', 'meesho', 'ajio', 'jiomart', 'hp', 'dell', 'tanishq', 'nykaa'];
    for (const brand of brands) {
      if (lower.includes(brand)) {
        filters.brand = brand;
        break;
      }
    }

    // Category extraction
    const categories = {
      phone: 'electronics', mobile: 'electronics', smartphone: 'electronics',
      laptop: 'electronics', notebook: 'electronics', macbook: 'electronics',
      shoe: 'fashion', sneaker: 'fashion', footwear: 'fashion',
      shirt: 'fashion', tshirt: 'fashion', jeans: 'fashion', dress: 'fashion',
      tv: 'electronics', television: 'electronics',
      watch: 'electronics', smartwatch: 'electronics',
      headphone: 'electronics', earphone: 'electronics', earbuds: 'electronics',
      cream: 'beauty', serum: 'beauty', moisturizer: 'beauty', sunscreen: 'beauty',
      perfume: 'beauty', fragrance: 'beauty',
      jewellery: 'jewellery', jewelry: 'jewellery', gold: 'jewellery', diamond: 'jewellery'
    };

    for (const [keyword, category] of Object.entries(categories)) {
      if (lower.includes(keyword)) {
        filters.category = category;
        break;
      }
    }

    // Sort by relevance (discount for deal queries)
    if (lower.includes('deal') || lower.includes('discount') || lower.includes('sale') || lower.includes('offer')) {
      filters.sort = 'discount';
    } else if (lower.includes('cheap') || lower.includes('budget') || lower.includes('low price')) {
      filters.sort = 'price-asc';
    } else if (lower.includes('best') || lower.includes('top') || lower.includes('rating')) {
      filters.sort = 'rating';
    }

    return filters;
  },

  /**
   * Get help response
   */
  getHelpResponse() {
    return {
      text: `I'm your smart shopping assistant! 🤖 Here's what I can do:

**🔍 Find Products**
• "best phone under 30000"
• "nike running shoes deals"
• "macbook air m3 price"

**⚖️ Compare Options**
• "compare iPhone 15 vs Samsung S24"
• "macbook air vs dell xps"

**🔥 Find Deals**
• "trending deals today"
• "flash sale electronics"
• "bank offers on laptops"

**🛒 Cart & Wishlist**
• "show my cart"
• "what's in my wishlist"

**💡 Quick Actions**
Just tap the suggestion chips below!`,
      quickReplies: ['Trending deals', 'Best phones', 'Laptops on sale', 'Shoes under 3000']
    };
  },

  /**
   * Show welcome message on first visit
   */
  showWelcomeMessage() {
    const hasVisited = localStorage.getItem('anyShop_ai_welcomed');
    if (!hasVisited) {
      setTimeout(() => {
        this.addMessage('assistant', this.getRandomResponse(this.responses.greetings), {
          quickReplies: ['Trending deals 🔥', 'Best phones 📱', 'Laptops 💻', 'Shoes 👟']
        });
        localStorage.setItem('anyShop_ai_welcomed', 'true');
      }, 1000);
    }
  },

  /**
   * Show notification badge on FAB
   */
  showNotificationBadge() {
    const { fabBadge } = this.elements;
    const count = this.chatHistory.filter(m => m.role === 'assistant' && !m.read).length;
    if (count > 0) {
      fabBadge.textContent = count > 9 ? '9+' : count;
      fabBadge.style.display = 'flex';
    }
  },

  /**
   * Clear notification badge
   */
  clearNotificationBadge() {
    this.elements.fabBadge.style.display = 'none';
    this.chatHistory.forEach(m => m.read = true);
    this.saveHistory();
  },

  /**
   * Scroll messages to bottom
   */
  scrollToBottom() {
    const { messages } = this.elements;
    messages.scrollTop = messages.scrollHeight;
  },

  /**
   * Handle voice input (placeholder)
   */
  handleVoiceInput() {
    const { input } = this.elements;
    if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = false;

      recognition.onstart = () => {
        input.placeholder = 'Listening... 🎤';
        this.elements.voiceBtn.classList.add('listening');
      };

      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        input.value = transcript;
        this.elements.sendBtn.disabled = false;
      };

      recognition.onend = () => {
        input.placeholder = 'Ask me anything... (e.g., \'best phone under 30k\')';
        this.elements.voiceBtn.classList.remove('listening');
      };

      recognition.onerror = () => {
        input.placeholder = 'Ask me anything... (e.g., \'best phone under 30k\')';
        this.elements.voiceBtn.classList.remove('listening');
      };

      recognition.start();
    } else {
      window.AnyShop?.Toast?.info('Voice input not supported in this browser');
    }
  },

  /**
   * Handle attach/share product (placeholder)
   */
  handleAttach() {
    window.AnyShop?.Toast?.info('Share a product link or image to get recommendations!');
  },

  /**
   * Utility: Get random response from array
   */
  getRandomResponse(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  },

  /**
   * Utility: Escape HTML
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  /**
   * Utility: Format time
   */
  formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  },

  /**
   * Public API: Send message programmatically
   */
  send(message) {
    this.sendMessage(message);
  },

  /**
   * Public API: Open with context
   */
  openWithContext(context) {
    this.currentContext = context;
    this.openWindow();
    if (context?.message) {
      setTimeout(() => this.sendMessage(context.message), 300);
    }
  },

  /**
   * Public API: Recommend products
   */
  async recommend(category, options = {}) {
    const products = await window.AnyShop?.ProductStore?.getProducts({
      category,
      sort: options.sort || 'popular',
      ...options.filters
    });
    this.openWindow();
    if (products.length) {
      this.addMessage('assistant', `Here are my top picks for ${category}:`, {
        products: products.slice(0, 3).map(p => ({
          id: p.id,
          title: p.title,
          brand: p.brand,
          price: p.price,
          originalPrice: p.originalPrice,
          discount: p.discount,
          image: p.images[0],
          affiliateLink: p.affiliateLink
        }))
      });
    }
  }
};

// CSS for AI Assistant (injected via JS)
const AIAssistantStyles = `
<style id="ai-assistant-styles">
.ai-assistant {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 9999;
  font-family: inherit;
}

/* FAB */
.ai-fab {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: linear-gradient(135deg, #e94560 0%, #c73659 100%);
  box-shadow: 0 4px 20px rgba(233, 69, 96, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: none;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  z-index: 10000;
}
.ai-fab:hover {
  transform: scale(1.05);
  box-shadow: 0 6px 28px rgba(233, 69, 96, 0.5);
}
.ai-fab:active { transform: scale(0.95); }
.ai-fab:focus-visible { outline: 2px solid #e94560; outline-offset: 3px; }
.ai-fab-icon { color: white; }
.ai-fab-pulse {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  border: 2px solid rgba(233, 69, 96, 0.4);
  animation: aiPulse 2s ease-out infinite;
}
@keyframes aiPulse {
  0% { transform: scale(1); opacity: 0.6; }
  100% { transform: scale(1.5); opacity: 0; }
}
.ai-fab-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 20px;
  height: 20px;
  background: #fff;
  color: #e94560;
  border: 2px solid #e94560;
  border-radius: 10px;
  font-size: 11px;
  font-weight: 700;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 0 5px;
}

/* Window */
.ai-window {
  position: absolute;
  bottom: 72px;
  right: 0;
  width: 380px;
  max-width: calc(100vw - 48px);
  height: 580px;
  max-height: calc(100vh - 120px);
  background: white;
  border-radius: 20px;
  box-shadow: 0 20px 60px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transform-origin: bottom right;
  animation: aiWindowIn 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
@keyframes aiWindowIn {
  from { opacity: 0; transform: scale(0.95) translateY(20px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
.ai-window[hidden] { display: none !important; }

/* Header */
.ai-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  background: linear-gradient(135deg, #fafafa 0%, #fff 100%);
  border-bottom: 1px solid #f0f0f0;
}
.ai-header-info { display: flex; align-items: center; gap: 10px; }
.ai-avatar {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: linear-gradient(135deg, #e94560 0%, #c73659 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
}
.ai-title { font-size: 15px; font-weight: 600; color: #1a1a2e; }
.ai-status { font-size: 11px; color: #27ae60; font-weight: 500; }
.ai-header-actions { display: flex; gap: 4px; }
.ai-btn-icon {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  transition: all 0.15s;
}
.ai-btn-icon:hover { background: #f1f5f9; color: #1a1a2e; }
.ai-btn-icon:active { transform: scale(0.9); }

/* Messages */
.ai-messages {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #fafafa;
}
.ai-message { display: flex; gap: 8px; animation: aiMsgIn 0.3s ease-out; }
@keyframes aiMsgIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
.ai-message-user { flex-direction: row-reverse; }
.ai-message-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}
.ai-message-assistant .ai-message-avatar {
  background: linear-gradient(135deg, #e94560 0%, #c73659 100%);
  color: white;
}
.ai-message-user .ai-message-avatar {
  background: #e2e8f0;
  color: #475569;
}
.ai-message-content { max-width: 80%; }
.ai-message-user .ai-message-content { text-align: right; }
.ai-message-bubble {
  padding: 10px 14px;
  border-radius: 16px;
  font-size: 13.5px;
  line-height: 1.5;
  word-wrap: break-word;
}
.ai-message-assistant .ai-message-bubble {
  background: white;
  color: #1e293b;
  border: 1px solid #f0f0f0;
  border-bottom-left-radius: 4px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.04);
}
.ai-message-user .ai-message-bubble {
  background: linear-gradient(135deg, #e94560 0%, #c73659 100%);
  color: white;
  border-bottom-right-radius: 4px;
}
.ai-message-bubble strong { font-weight: 600; }
.ai-message-bubble em { font-style: italic; }
.ai-message-bubble code {
  background: #f1f5f9;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
  font-family: monospace;
}
.ai-message-user .ai-message-bubble code { background: rgba(255,255,255,0.2); }
.ai-message-time {
  font-size: 10px;
  color: #94a3b8;
  margin-top: 4px;
  display: block;
}
.ai-message-user .ai-message-time { text-align: right; }

/* Typing Indicator */
.ai-typing-indicator .ai-message-content { max-width: 60px; }
.ai-typing-bubble {
  background: white !important;
  padding: 12px 16px !important;
  display: flex;
  gap: 3px;
}
.ai-typing-bubble span {
  width: 6px;
  height: 6px;
  background: #e94560;
  border-radius: 50%;
  animation: aiTyping 1.4s ease-in-out infinite both;
}
.ai-typing-bubble span:nth-child(2) { animation-delay: 0.2s; }
.ai-typing-bubble span:nth-child(3) { animation-delay: 0.4s; }
@keyframes aiTyping {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
  30% { transform: translateY(-6px); opacity: 1; }
}

/* Product Cards in Chat */
.ai-product-carousel {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding: 4px 4px 8px;
  margin-top: 8px;
  scroll-snap-type: x mandatory;
  -webkit-overflow-scrolling: touch;
}
.ai-product-card {
  flex: 0 0 160px;
  scroll-snap-align: start;
  background: white;
  border-radius: 12px;
  border: 1px solid #f0f0f0;
  overflow: hidden;
  transition: all 0.2s;
}
.ai-product-card:hover { box-shadow: 0 4px 16px rgba(0,0,0,0.08); transform: translateY(-2px); }
.ai-product-link { display: block; text-decoration: none; color: inherit; }
.ai-product-image {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  background: #f8fafc;
}
.ai-product-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.3s;
}
.ai-product-card:hover .ai-product-image img { transform: scale(1.05); }
.ai-product-badge {
  position: absolute;
  top: 6px;
  left: 6px;
  background: #e94560;
  color: white;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}
.ai-product-info { padding: 10px; }
.ai-product-brand {
  font-size: 10px;
  font-weight: 600;
  color: #e94560;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 2px;
}
.ai-product-title {
  font-size: 12px;
  font-weight: 500;
  color: #1e293b;
  margin-bottom: 6px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ai-product-price { display: flex; align-items: baseline; gap: 6px; margin-bottom: 8px; }
.ai-price-current { font-size: 14px; font-weight: 700; color: #1a1a2e; }
.ai-price-original { font-size: 11px; color: #94a3b8; text-decoration: line-through; }
.ai-product-cta {
  display: inline-block;
  font-size: 11px;
  font-weight: 600;
  color: #e94560;
  padding: 4px 10px;
  background: rgba(233, 69, 96, 0.1);
  border-radius: 6px;
  transition: all 0.15s;
}
.ai-product-card:hover .ai-product-cta { background: #e94560; color: white; }

/* Quick Replies */
.ai-quick-replies {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.ai-quick-reply {
  font-size: 11px;
  padding: 6px 12px;
  background: #f1f5f9;
  color: #475569;
  border-radius: 20px;
  border: 1px solid #e2e8f0;
  transition: all 0.15s;
}
.ai-quick-reply:hover { background: #e94560; color: white; border-color: #e94560; }

/* Quick Actions */
.ai-quick-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0 16px 12px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.ai-quick-action {
  flex: 0 0 auto;
  font-size: 12px;
  padding: 8px 14px;
  background: white;
  color: #475569;
  border: 1px solid #e2e8f0;
  border-radius: 24px;
  white-space: nowrap;
  transition: all 0.15s;
}
.ai-quick-action:hover { background: #e94560; color: white; border-color: #e94560; }

/* Input Area */
.ai-input-area {
  padding: 12px 16px 16px;
  background: white;
  border-top: 1px solid #f0f0f0;
}
.ai-input-form { display: flex; gap: 8px; }
.ai-input-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 24px;
  padding: 0 12px;
  transition: all 0.15s;
}
.ai-input-wrapper:focus-within {
  border-color: #e94560;
  box-shadow: 0 0 0 3px rgba(233, 69, 96, 0.1);
  background: white;
}
.ai-input-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  background: transparent;
  transition: all 0.15s;
}
.ai-input-btn:hover { background: #e2e8f0; color: #1a1a2e; }
.ai-input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: 14px;
  color: #1e293b;
  outline: none;
  min-width: 0;
}
.ai-input::placeholder { color: #94a3b8; }
.ai-send-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, #e94560 0%, #c73659 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  flex-shrink: 0;
}
.ai-send-btn:hover:not(:disabled) { transform: scale(1.05); box-shadow: 0 4px 16px rgba(233, 69, 96, 0.4); }
.ai-send-btn:active:not(:disabled) { transform: scale(0.95); }
.ai-send-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.ai-disclaimer {
  font-size: 10px;
  color: #94a3b8;
  text-align: center;
  margin-top: 8px;
}

/* Minimized State */
.ai-minimized {
  position: absolute;
  bottom: 72px;
  right: 0;
  background: white;
  border-radius: 24px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.12);
  padding: 10px 16px;
  display: none;
  animation: aiMinIn 0.2s ease-out;
}
@keyframes aiMinIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
.ai-minimized[hidden] { display: none !important; }
.ai-minimized-content { display: flex; align-items: center; gap: 12px; white-space: nowrap; }
.ai-minimized-text { font-size: 13px; color: #475569; font-weight: 500; max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
.ai-minimized-close {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #94a3b8;
  transition: all 0.15s;
}
.ai-minimized-close:hover { background: #f1f5f9; color: #1a1a2e; }

/* Responsive */
@media (max-width: 480px) {
  .ai-assistant { bottom: 16px; right: 16px; left: 16px; }
  .ai-fab { position: fixed; bottom: 16px; right: 16px; }
  .ai-window { width: 100%; right: 0; left: 0; bottom: 72px; height: calc(100vh - 100px); max-height: calc(100vh - 100px); border-radius: 20px 20px 0 0; }
  .ai-minimized { left: 16px; right: 16px; bottom: 72px; border-radius: 16px; }
}

/* Reduced Motion */
@media (prefers-reduced-motion: reduce) {
  .ai-fab-pulse { animation: none; }
  .ai-window, .ai-message, .ai-minimized { animation: none; }
  .ai-typing-bubble span { animation: none; opacity: 1; }
}
</style>
`;

// Inject styles
if (!document.getElementById('ai-assistant-styles')) {
  document.head.insertAdjacentHTML('beforeend', AIAssistantStyles);
}

// Auto-initialize
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => AIAssistant.init());
} else {
  AIAssistant.init();
}

// Export
window.AIAssistant = AIAssistant;
export default AIAssistant;
