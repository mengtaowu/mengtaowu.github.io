/* ==========================================================================
   Rendering & Interactive Controller (v10.0 Refined Edition) — Mengtao Wu
   - 5-Tab Navigation: Home · Research · Publications · Openings · Journal Tiers
   - Pure English in English mode (zero Chinese characters on English pages) + One-Click EN/ZH Switch
   - Symmetric 7x3 = 21-Cover Journal Wall + Curated Top-Journal Main List + Full 95-Paper Modal
   - Unified Pure-White Academic Popup Modals for ALL `More` (`更多`) Buttons (Zero Passcode, Zero AI Shading)
   ========================================================================== */

(function () {
  const CFG = window.SITE_CONFIG;
  const DATA = window.SITE_DATA;
  const VALID_THEMES = ["gm", "site", "ssi"];

  /* ========================================================================
     Language & Session State
     ======================================================================== */
  function sanitizeLang(val) {
    return val === "zh" || val === "en" ? val : null;
  }

  function getInitialLang() {
    try {
      localStorage.removeItem("site_lang");
    } catch (e) {}
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLang = sanitizeLang(params.get("lang"));
      if (urlLang) return urlLang;
      if (CFG.enableChineseSwitch) {
        const saved = sanitizeLang(sessionStorage.getItem("site_lang"));
        if (saved) return saved;
      }
    } catch (e) {}
    return sanitizeLang(CFG.defaultLang) || "en";
  }

  let currentLang = getInitialLang();
  let lastFocusedTrigger = null;

  function t(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    return obj[currentLang] || obj.en || "";
  }

  function escapeAttr(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function withLangParam(href) {
    if (!href || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("#")) {
      return href;
    }
    try {
      const urlParamLang = sanitizeLang(new URLSearchParams(window.location.search).get("lang"));
      const activeParam = urlParamLang || (CFG.enableChineseSwitch && currentLang === "zh" ? "zh" : null);
      if (!activeParam) return href;

      const hashIdx = href.indexOf("#");
      const basePart = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
      const hashPart = hashIdx >= 0 ? href.slice(hashIdx) : "";
      const qIdx = basePart.indexOf("?");
      const pathOnly = qIdx >= 0 ? basePart.slice(0, qIdx) : basePart;
      const searchParams = new URLSearchParams(qIdx >= 0 ? basePart.slice(qIdx + 1) : "");
      searchParams.set("lang", activeParam);
      return `${pathOnly}?${searchParams.toString()}${hashPart}`;
    } catch (e) {
      return href;
    }
  }

  const ICONS = {
    sun: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.2M12 19.8V22M4.93 4.93l1.55 1.55M17.52 17.52l1.55 1.55M2 12h2.2M19.8 12H22M4.93 19.07l1.55-1.55M17.52 6.48l1.55-1.55"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.8 6.8 0 0 0 9.8 9.8Z"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="m3.5 6.5 8.5 6 8.5-6"/></svg>`,
    scholar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 8.5 12 14l10-5.5L12 3Z"/><path d="M6 10.8V16c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5.2"/></svg>`,
    orcid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 9.5v6M9 7.2h.01M12 15.5v-6h2.2a2.4 2.4 0 0 1 0 4.8H12"/></svg>`,
    scopus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>`,
    globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3.5 12h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>`,
    github: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.58 9.58 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>`
  };

  /* ========================================================================
     Cloud-Backed Academic Wish & Good-Vibes Board (Accepted / Grant / Defense / Converged)
     ======================================================================== */
  let wishStateCache = {
    total: 30,
    counts: { accept: 12, grant: 9, defense: 5, converge: 4 },
    recent: []
  };
  let wishFetchedOnce = false;

  const WISH_CARDS_META = [
    {
      key: "accept",
      stampZh: "录用",
      stampEn: "ACCEPT",
      titleZh: "顶刊论文 · Accepted!",
      titleEn: "Manuscript Accepted!",
      subZh: "审稿人心情愉悦 · Minor Revision直接录用",
      subEn: "Constructive reviewers · Direct acceptance",
      svg: `<svg viewBox="0 0 56 56" width="38" height="38" fill="none" aria-hidden="true">
              <rect x="9" y="6" width="32" height="42" rx="3.5" fill="#FDFBF7" stroke="#9E2A2B" stroke-width="1.6"/>
              <path d="M16 16h18M16 22h18M16 28h11" stroke="#5C6470" stroke-width="1.5" stroke-linecap="round"/>
              <circle cx="37" cy="37" r="11" fill="#9E2A2B"/>
              <path d="m32.2 37.2 3.2 3.2 6.6-6.8" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`,
      fortunesZh: [
        "【上上签 · 顶刊录用】Congratulations! Your paper has been accepted for publication — 零大修直通车！",
        "【柿柿如意 · 全员正面】Reviewer #1 & #2一致好评：Well-written and physically rigorous, Recommend Accept!",
        "【光速过审】Editor Decision: Accept As Is！排版校样一气呵成，早日Online见刊！"
      ],
      fortunesEn: [
        "Congratulations! Your manuscript has been accepted for publication — Reviewer #2 loved the physics!",
        "Editorial Decision: Accept As Is! Clean proofs and high citations ahead.",
        "Smooth peer review: Minor revision cleared in 48 hours -> Final Acceptance!"
      ]
    },
    {
      key: "grant",
      stampZh: "立项",
      stampEn: "FUNDED",
      titleZh: "基金中啦 · 指定立项",
      titleEn: "Grant Proposal Funded!",
      subZh: "“吉祥（鸡象）如意” · 马上立项 · 函评全优上会",
      subEn: "All-A panel ratings · NSFC / RGC grant approved",
      // Cute refined vector tribute to the classic "Rooster standing on Elephant" ("吉象/吉祥立项")!
      svg: `<svg viewBox="0 0 56 56" width="38" height="38" fill="none" aria-hidden="true">
              <ellipse cx="29" cy="39" rx="14" ry="9.5" fill="#E9E4DB" stroke="#23496D" stroke-width="1.5"/>
              <circle cx="17" cy="35" r="6.8" fill="#E9E4DB" stroke="#23496D" stroke-width="1.5"/>
              <path d="M11.5 36.5c-2.5 1.5-2.8 5.5-.5 6.8" stroke="#23496D" stroke-width="1.5" stroke-linecap="round"/>
              <circle cx="15.5" cy="33.8" r="1.1" fill="#23496D"/>
              <rect x="20" y="46" width="3.6" height="5" rx="1.2" fill="#E9E4DB" stroke="#23496D" stroke-width="1.3"/>
              <rect x="33" y="46" width="3.6" height="5" rx="1.2" fill="#E9E4DB" stroke="#23496D" stroke-width="1.3"/>
              <path d="M27 29.5c-3.2-1.5-4-5.8-1-8.2 2.2-1.8 5.8-1 6.8 1.5 2.4-.8 4.8.5 5.2 2.8-1.5 2.6-4.2 3.9-11 3.9Z" fill="#DF9A3B" stroke="#9E2A2B" stroke-width="1.4" stroke-linejoin="round"/>
              <path d="M26.5 19.8c0-1.6 1.5-2.6 2.6-1.4 1.1-1.2 2.6-.2 2.3 1.5" fill="#9E2A2B"/>
              <path d="M24 23.2l-2.3.9 2.2.8" fill="#C26B0F"/>
            </svg>`,
      fortunesZh: [
        "【基金立项 · 马上中标】国家自然科学基金 / 省部级基金 / 博后基金 —— 函评全A，会评全票立项！",
        "【本子必中】科学问题凝练精准，创新点直击评委心坎，今年科研经费直接拉满！",
        "【逢评必过】青年基金、面上项目、重点项目一路绿灯，立项通知书如期而至！"
      ],
      fortunesEn: [
        "Grant Approved! Top panel scores across all reviewers — full funding secured!",
        "Proposal crystal-clear and compelling: Priority funding recommended unanimously!",
        "Auspicious milestone: Research grant officially awarded!"
      ]
    },
    {
      key: "defense",
      stampZh: "上岸",
      stampEn: "PASS",
      titleZh: "盲审全优 · 顺利上岸",
      titleEn: "All-A Thesis & Smooth Defense",
      subZh: "心软的盲审专家 · 答辩秒过 · 理想教职Offer",
      subEn: "glowing external reviews · dream offer unlocked",
      svg: `<svg viewBox="0 0 56 56" width="38" height="38" fill="none" aria-hidden="true">
              <path d="M28 13 8 22.5 28 32l20-9.5L28 13Z" fill="#EAEFF5" stroke="#23496D" stroke-width="1.6" stroke-linejoin="round"/>
              <path d="M15.5 26.5v10.2c0 3.2 5.6 5.8 12.5 5.8s12.5-2.6 12.5-5.8V26.5" stroke="#23496D" stroke-width="1.6" stroke-linecap="round"/>
              <path d="M44.5 24v12.5" stroke="#C26B0F" stroke-width="1.6" stroke-linecap="round"/>
              <circle cx="44.5" cy="38" r="2" fill="#C26B0F"/>
            </svg>`,
      fortunesZh: [
        "【盲审全优】遇到神仙心软盲审专家，全优“同意答辩”，毕业授位与心仪Offer双丰收！",
        "【一战上岸】大论文逻辑丝滑，答辩委员会一致高度评价，前程似锦！",
        "【事事稳妥】开题、中期、盲审、答辩、入职一路畅通无阻！"
      ],
      fortunesEn: [
        "Unanimous distinction! Glowing thesis reviews and dream academic/industry offer unlocked!",
        "Smooth defense from start to finish — congratulations, Doctor!",
        "Every milestone cleared with flying colors!"
      ]
    },
    {
      key: "converge",
      stampZh: "收敛",
      stampEn: "ZERO BUG",
      titleZh: "算例收敛 · 曲线丝滑",
      titleEn: "Mesh Converged · Zero Bugs",
      subZh: "波场无反射 · 本构不发散 · 试验一次成功",
      subEn: "Clean absorbing boundaries · residual < 1e-8",
      svg: `<svg viewBox="0 0 56 56" width="38" height="38" fill="none" aria-hidden="true">
              <rect x="8" y="10" width="40" height="36" rx="4" fill="#F8FAF9" stroke="#3D6B58" stroke-width="1.5"/>
              <path d="M14 20c4 0 5 16 9.5 16s4.5-11 8.5-11 3.5 6 7 6 4-3 6-3" stroke="#3D6B58" stroke-width="1.8" stroke-linecap="round"/>
              <line x1="13" y1="28" x2="44" y2="28" stroke="#8C939D" stroke-width="0.9" stroke-dasharray="2.5 2.5"/>
            </svg>`,
      fortunesZh: [
        "【丝滑收敛】人工边界零杂波反射，非线性有效应力一步收敛，模拟与实测曲线严丝合缝！",
        "【算力全开】超算排队秒进，代码零报错，出图即顶刊封面水准！",
        "【数据显著】试验重复性满分，规律清晰漂亮，审稿人挑不出半点瑕疵！"
      ],
      fortunesEn: [
        "1st-try convergence! Residual dropped below 1e-10 with textbook agreement against benchmarks!",
        "Zero boundary reflections, zero NaNs, and publication-ready curves on the first run!",
        "Cluster queue empty, simulation 10× faster than expected!"
      ]
    }
  ];

  function updateAllWishCountersDom() {
    if (!wishStateCache) return;
    document.querySelectorAll("[data-wish-total]").forEach((el) => {
      el.textContent = Number(wishStateCache.total ?? 30).toLocaleString();
    });
    WISH_CARDS_META.forEach((m) => {
      const val = (wishStateCache.counts && wishStateCache.counts[m.key]) ?? 0;
      document.querySelectorAll(`[data-wish-count="${m.key}"]`).forEach((el) => {
        el.textContent = Number(val).toLocaleString();
      });
    });
  }

  function syncWishCountsFromCloud(forceRefresh) {
    if (wishFetchedOnce && !forceRefresh) {
      updateAllWishCountersDom();
      return;
    }
    wishFetchedOnce = true;
    fetch("https://api.mengtaowu.com/wish", { method: "GET", mode: "cors", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.total === "number") {
          wishStateCache = d;
          updateAllWishCountersDom();
        }
      })
      .catch(() => {});
  }

  function classifyCustomWishEasterEgg(targetText) {
    const raw = String(targetText || "").trim();
    if (!raw) return null;
    const s = raw.toLowerCase();
    // 1. Gentle safety guard against profanity, politics, or inappropriate words -> never echo raw text!
    if (/(傻逼|煞笔|操你|草泥马|妈的|他妈|fuck|shit|bitch|asshole|porn|赌博|色情|毒品|自杀|跳楼|退学|挂科)/i.test(s)) {
      return {
        safeGuard: true,
        sealZh: "静心",
        sealEn: "PEACE",
        zh: "【清风拂面 · 科研顺遂】科研路上难免遇到波折，深呼吸喝杯热茶，愿你烦恼清零、灵感常驻、平安顺遂！",
        en: "Take a deep breath — wishing you calm focus, smooth progress, and peace of mind!"
      };
    }
    // 2. Romance / finding a partner ("找对象 / 脱单 / 恋爱 / 男朋友 / 女朋友")
    if (/(对象|脱单|恋爱|男朋友|女朋友|女友|男友|老婆|老公|另一半|姻缘|桃花|结婚|表白|暗恋|crush|girlfriend|boyfriend|love|marry|dating|romance|single)/i.test(s)) {
      return {
        kind: "romance",
        cardKey: "accept",
        sealZh: "良缘",
        sealEn: "LOVE",
        fortunesZh: [
          "【天赐良缘 · 同频共振】根据土–结构相互作用原理，你与心仪对象的固有频率已完美匹配——爱情与顶刊今年双双Accepted！",
          "【桃花满枝 · 双向奔赴】零相位差同频共振！不仅审稿人对你温柔以待，那个对的人也正在向你加速传播而来！"
        ],
        fortunesEn: [
          "Resonance Unlocked! Natural frequencies matched with zero phase lag — both love and manuscripts Accepted this year!",
          "Constructive interference ahead: wishing you sweet romance and smooth peer reviews!"
        ]
      };
    }
    // 3. Wealth / salary / lottery ("暴富 / 发财 / 涨薪 / 奖金 / 彩票")
    if (/(暴富|发财|有钱|赚钱|涨薪|加薪|年终奖|奖学金|国奖|彩票|股票|基金大涨|rich|money|wealth|salary|scholarship)/i.test(s)) {
      return {
        kind: "wealth",
        cardKey: "grant",
        sealZh: "丰盈",
        sealEn: "BONUS",
        fortunesZh: [
          "【国奖加身 · 钱包鼓鼓】科研绩效与奖学金双双如近断层脉冲般强势放大，账户余额单调递增不发散！",
          "【财源广进 · 经费充沛】奖学金、劳务费与心仪高薪Offer全面丰收！"
        ],
        fortunesEn: [
          "Peak Amplification! Scholarships, stipends, and dream offers scaling monotonically upward!",
          "Abundant funding and generous rewards headed your way!"
        ]
      };
    }
    // 4. Health / hair / sleep / happiness ("不秃头 / 头发 / 睡眠 / 健康 / 减肥 / 开心")
    if (/(头发|秃|发际线|睡眠|失眠|不熬夜|早睡|健康|身体|不生病|减肥|瘦|开心|快乐|旅游|放假|hair|hairline|sleep|health|happy|vacation)/i.test(s)) {
      return {
        kind: "health",
        cardKey: "converge",
        sealZh: "安康",
        sealEn: "WELL",
        fortunesZh: [
          "【发量浓密 · 睡眠满分】高阻尼吸收一切焦虑杂波！愿你发际线稳如基岩场地，每晚八小时深度好眠，身心韧性拉满！",
          "【吃嘛嘛香 · 元气满满】代码白天一次跑通不熬夜，天天好心情、健康常相伴！"
        ],
        fortunesEn: [
          "100% Damping on Stress! Bedrock-solid health, 8 hours of restful sleep, and zero late-night debugging!",
          "High seismic resilience for body and mind — stay healthy, energetic, and happy!"
        ]
      };
    }
    // 5. Check if clearly academic (journals, papers, SCI, grants, thesis, solvers); if NOT, return a warm universal wish fortune!
    const isAcademic = /(sci|ei|ccf|cvpr|aaai|ijcai|neurips|icml|iclr|tpami|jcr|cas|nature|science|eesd|geotech|ocean|eng|struct|mechan|seism|earthq|tunn|rock|soil|bull|trans|lett|int\.|journal|paper|manuscript|review|accept|revis|nsfc|rgc|grf|grant|fund|thesis|defense|dissertation|phd|msc|offer|fem|sem|specfem|opensees|pinn|bug|mesh|converg|论文|期刊|投稿|审稿|录用|见刊|小修|大修|一区|二区|顶刊|顶会|基金|青基|面上|立项|重点|优青|杰青|博后|项目|课题|盲审|答辩|毕业|学位|上岸|教职|保研|直博|申博|复试|博士|硕士|收敛|算例|代码|网格|边界|模拟|仿真|实验|试验|曲线|专利|软著)/i.test(s);
    if (!isAcademic) {
      return {
        kind: "general",
        cardKey: "accept",
        sealZh: "如愿",
        sealEn: "WISH",
        fortunesZh: [
          "【心想事成 · 万事胜意】念念不忘，必有回响！愿你所求皆如愿，科研与生活同频顺遂、好运满格！",
          "【诸事顺遂 · 好运常伴】心愿已收入锦鲤福袋！愿前路坦荡、喜乐常驻，学业与生活双丰收！"
        ],
        fortunesEn: [
          "Wish Locked In! May everything you hope for come true — smooth sailing in both research and life!",
          "Good Vibes Sent! Wishing you joy, great fortune, and success in every endeavor!"
        ]
      };
    }
    return null;
  }

  function inferWishKindFromTarget(targetText) {
    const s = String(targetText || "").toLowerCase();
    if (!s) return "accept";
    if (/(基金|青基|面上|立项|重点|优青|杰青|博后|项目|资助|nsfc|rgc|grf|grant|fund)/i.test(s)) return "grant";
    if (/(盲审|答辩|毕业|学位|上岸|教职|offer|保研|直博|复试|博士|硕士|thesis|defense|dissertation|phd)/i.test(s)) return "defense";
    if (/(收敛|算例|代码|网格|边界|模拟|仿真|实验|试验|曲线|bug|mesh|converg|fem|sem|specfem|opensees)/i.test(s)) return "converge";
    return "accept";
  }

  function renderWishBoardHtml(variant) {
    const isZh = currentLang === "zh";
    const uid = variant === "modal" ? "Modal" : variant === "openings" ? "Openings" : "Inline";
    const total = Number((wishStateCache && wishStateCache.total) ?? 30).toLocaleString();
    const presets = isZh
      ? ["国家自然科学基金（青基/面上）", "Earthq. Eng. Struct. Dyn.", "Ocean Eng.", "Comput. Geotech.", "Eng. Struct.", "CCF-A (CVPR / AAAI / IJCAI)", "学位论文盲审全优", "发际线稳如基岩", "早日脱单", "奖学金"]
      : ["NSFC / RGC Grant", "Earthq. Eng. Struct. Dyn.", "Ocean Eng.", "Comput. Geotech.", "Eng. Struct.", "CCF-A (CVPR / AAAI / IJCAI)", "Ph.D. / M.Sc. Thesis", "Bedrock-Solid Hairline", "Sweet Romance", "Scholarship"];
    const subText = variant === "openings"
      ? (isZh
          ? "欢迎来访的各位老师、同行与同学！输入心愿按回车（Enter）或直接点击下方图标沾喜气（实时集气）"
          : "Welcome colleagues, faculty, students & visitors! Type a wish & press Enter, or tap an icon card below for good vibes")
      : (isZh
          ? "查完期刊分级沾沾喜气：输入目标按回车（Enter）或点击下方图标点亮好运签"
          : "Type a target journal/grant & press Enter, or tap an icon card below to claim good vibes");
    const marqueePhrases = isZh
      ? ["Accepted!", "基金立项!", "盲审5A!", "一投即中!"]
      : ["Accepted!", "Grant Funded!", "All-A Pass!", "Converged!"];

    return `
      <div class="wish-station ${variant === "modal" ? "is-modal" : ""} ${variant === "openings" ? "is-openings" : ""}" data-wish-board="${uid}">
        <div class="wish-station-head">
          <div class="wish-title-group">
            <span class="wish-seal-badge">${isZh ? "科研锦鲤" : "GOOD VIBES"}</span>
            <div>
              <h3 class="wish-station-title">${isZh ? "接论文Accepted · 基金指定立项 · 盲审全优祈福站" : "Academic Good-Vibes & Acceptance Station"}</h3>
              <p class="wish-station-sub">${subText}</p>
            </div>
          </div>
          <div class="wish-head-right">
            <div class="wish-hero-stamp" data-wish-hero aria-hidden="true">
              <div class="wish-hero-track">
                ${marqueePhrases.concat([marqueePhrases[0]]).map((w) => `<span class="wish-hero-word">${w}</span>`).join("")}
              </div>
            </div>
            <div class="wish-total-pill">
              <span class="wish-total-lbl">${isZh ? "已集好运" : "Good Vibes"}</span>
              <strong data-wish-total>${total}</strong>
            </div>
          </div>
        </div>

        <div class="wish-target-bar">
          <label class="wish-target-lbl" for="wishTargetInp${uid}">${isZh ? "心愿目标" : "Target"}</label>
          <div class="wish-input-group">
            <input class="wish-target-inp" id="wishTargetInp${uid}" type="text" maxlength="60" enterkeyhint="send"
                   placeholder="${isZh ? "输入心仪期刊/基金/心愿，按回车键许愿（如：国自然立项 / EESD）" : "Type journal / grant / wish & press Enter (e.g., EESD, NSFC)"}" />
            <button class="wish-submit-btn" type="button" data-wish-submit>${isZh ? "许愿 ↵" : "Wish ↵"}</button>
          </div>
          <div class="wish-preset-chips">
            ${presets.map((p) => `<button class="wish-preset-chip" type="button" data-wish-preset="${escapeAttr(p)}">${escapeAttr(p)}</button>`).join("")}
          </div>
        </div>

        <div class="wish-cards-grid">
          ${WISH_CARDS_META.map((c) => {
            const cnt = Number((wishStateCache.counts && wishStateCache.counts[c.key]) || 0).toLocaleString();
            return `
              <button class="wish-card" type="button" data-wish-action="${c.key}">
                <div class="wish-card-top">
                  <div class="wish-card-icon">${c.svg}</div>
                  <span class="wish-card-stamp">${isZh ? c.stampZh : c.stampEn}</span>
                </div>
                <div class="wish-card-title">${isZh ? c.titleZh : c.titleEn}</div>
                <div class="wish-card-desc">${isZh ? c.subZh : c.subEn}</div>
                <div class="wish-card-foot">
                  <span class="wish-tap-hint">${isZh ? "👏 点击沾喜气" : "👏 Claim vibe"}</span>
                  <span class="wish-card-cnt"><b data-wish-count="${c.key}">${cnt}</b></span>
                </div>
              </button>
            `;
          }).join("")}
        </div>

        <div class="wish-fortune-banner" id="wishFortune${uid}" aria-live="polite" hidden></div>

        <details class="wish-private-note"${variant === "openings" ? ' id="privateNote" style="scroll-margin-top:5.5rem;"' : ""} data-private-drawer>
          <summary class="wish-private-toggle">
            <span class="wish-private-toggle-left">
              ${ICONS.mail}
              <span>${isZh ? "给吴老师留句话（私密投递 · 仅吴老师本人可见，网页不公开）" : "Leave a Private Note to Dr. Wu (Direct & Confidential · Never Shown Publicly)"}</span>
            </span>
            <span class="wish-private-toggle-cta">${isZh ? "展开留言 ▾" : "Write note ▾"}</span>
          </summary>
          <form class="wish-private-form" data-private-form autocomplete="off">
            <input type="text" name="website_hp" class="wish-hp-field" tabindex="-1" autocomplete="off" aria-hidden="true" />
            <div class="wish-private-row">
              <div class="wish-private-col">
                <label>${isZh ? "您的称呼 / 学校专业（选填，可匿名）" : "Your Name / Affiliation (Optional)"}</label>
                <input type="text" name="name" maxlength="80" placeholder="${isZh ? "如：李同学 · 川大计算机大三 / 匿名" : "e.g., Alex · SCU Junior / Anonymous"}" />
              </div>
              <div class="wish-private-col">
                <label>${isZh ? "联系方式（选填，便于吴老师回复）" : "Email or WeChat (Optional, for reply)"}</label>
                <input type="text" name="contact" maxlength="100" placeholder="${isZh ? "邮箱或微信号" : "Email address or WeChat ID"}" />
              </div>
            </div>
            <div class="wish-private-col">
              <label>${isZh ? "私密留言内容（科研交流、大创/保研/读博咨询、工具建议或悄悄话）" : "Message (Research inquiry, prospective student note, feedback, etc.)"}</label>
              <textarea name="message" rows="3" maxlength="800" required placeholder="${isZh ? "写下想对吴老师说的话（最多800字）…" : "Write your private message to Dr. Wu (up to 800 characters)…"}"></textarea>
            </div>
            <div class="wish-private-foot" style="justify-content:flex-end;">
              <button class="wish-private-send" type="submit">${isZh ? "私密发送 →" : "Send Privately →"}</button>
            </div>
            <div class="wish-private-status" data-private-status aria-live="polite" hidden></div>
          </form>
        </details>
      </div>
    `;
  }

  function wireWishBoardContainer(containerEl) {
    if (!containerEl) return;
    syncWishCountsFromCloud();
    const boards = containerEl.querySelectorAll("[data-wish-board]");
    boards.forEach((board) => {
      const uid = board.getAttribute("data-wish-board");
      const inp = board.querySelector(`#wishTargetInp${uid}`);
      const submitBtn = board.querySelector("[data-wish-submit]");
      const heroEl = board.querySelector("[data-wish-hero]");
      const banner = board.querySelector(`#wishFortune${uid}`);

      function triggerBlessing(kind, sourceCardEl) {
        const targetVal = inp ? inp.value.trim() : "";
        const easter = classifyCustomWishEasterEgg(targetVal);

        // If inappropriate words were typed, show a gentle calm message locally without incrementing or storing!
        if (easter && easter.safeGuard) {
          if (banner) {
            const seal = currentLang === "zh" ? easter.sealZh : easter.sealEn;
            const msg = currentLang === "zh" ? easter.zh : easter.en;
            banner.innerHTML = `<span class="wish-fortune-seal">${seal}</span><span>${msg}</span>`;
            banner.hidden = false;
            banner.classList.remove("is-pop");
            void banner.offsetWidth;
            banner.classList.add("is-pop");
          }
          return;
        }

        const resolvedKind = !sourceCardEl && easter && easter.cardKey ? easter.cardKey : kind;
        const meta = WISH_CARDS_META.find((m) => m.key === resolvedKind) || WISH_CARDS_META[0];
        const cardBtn = sourceCardEl || board.querySelector(`[data-wish-action="${meta.key}"]`);

        const ownerExcludedNow = (() => {
          try { return localStorage.getItem(OWNER_STORE_KEY) === "1"; } catch (e) { return false; }
        })();
        if (!ownerExcludedNow) {
          wishStateCache.total = (wishStateCache.total ?? 30) + 1;
          if (!wishStateCache.counts) wishStateCache.counts = {};
          wishStateCache.counts[meta.key] = (wishStateCache.counts[meta.key] || 0) + 1;
          updateAllWishCountersDom();
        }

        if (heroEl) {
          heroEl.classList.remove("is-burst");
          void heroEl.offsetWidth;
          heroEl.classList.add("is-burst");
        }

        if (cardBtn) {
          cardBtn.classList.remove("just-blessed");
          void cardBtn.offsetWidth;
          cardBtn.classList.add("just-blessed");

          const floatStampZh = !sourceCardEl && easter ? easter.sealZh : meta.stampZh;
          const floatStampEn = !sourceCardEl && easter ? easter.sealEn : meta.stampEn;
          const floatEl = document.createElement("span");
          floatEl.className = "wish-float-plus";
          floatEl.textContent = ownerExcludedNow
            ? (currentLang === "zh" ? `${floatStampZh}预览（本人不计入）` : `${floatStampEn} (Owner preview)`)
            : (currentLang === "zh" ? `+1 ${floatStampZh}大吉!` : `+1 ${floatStampEn}!`);
          cardBtn.appendChild(floatEl);
          setTimeout(() => { if (floatEl.parentNode) floatEl.parentNode.removeChild(floatEl); }, 1150);
        }

        if (banner) {
          const useEasterPool = Boolean(easter && easter.fortunesZh);
          const pool = useEasterPool
            ? (currentLang === "zh" ? easter.fortunesZh : easter.fortunesEn)
            : (currentLang === "zh" ? meta.fortunesZh : meta.fortunesEn);
          const seed = (wishStateCache.total || 30) + (targetVal ? targetVal.length : 0);
          const pick = pool[seed % pool.length];
          const sealTxt = useEasterPool
            ? (currentLang === "zh" ? easter.sealZh : "♥")
            : (currentLang === "zh" ? meta.stampZh : "★");
          const targetPrefix = targetVal
            ? (currentLang === "zh" ? `🎯 已为「<strong>${escapeAttr(targetVal)}</strong>」锁定好运 · ` : `🎯 Locked in for <strong>${escapeAttr(targetVal)}</strong> · `)
            : "";
          const rankSuffix = ownerExcludedNow
            ? (currentLang === "zh" ? `（站长本人预览，不计入点赞总数）` : ` (Owner preview — excluded from count)`)
            : (currentLang === "zh"
                ? `（全站第<strong>${(wishStateCache.total || 30).toLocaleString()}</strong>次科研集气）`
                : ` (Blessing #<strong>${(wishStateCache.total || 30).toLocaleString()}</strong>)`);
          banner.innerHTML = `<span class="wish-fortune-seal">${sealTxt}</span><span>${targetPrefix}${pick}${rankSuffix}</span>`;
          banner.hidden = false;
          banner.classList.remove("is-pop");
          void banner.offsetWidth;
          banner.classList.add("is-pop");
        }

        // Note: never broadcast raw free-form text publicly; send sanitized kind only (or known academic label)
        const safeCloudTarget = easter ? easter.kind : targetVal.slice(0, 40);
        const qs = new URLSearchParams({ hit: "1", kind: meta.key, target: safeCloudTarget });
        if (ownerExcludedNow) qs.set("owner", "1");
        fetch(`https://api.mengtaowu.com/wish?${qs.toString()}`, {
          method: "POST",
          mode: "cors",
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hit: 1, kind: meta.key, target: safeCloudTarget, owner: ownerExcludedNow ? 1 : 0 })
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d && typeof d.total === "number") {
              wishStateCache = d;
              updateAllWishCountersDom();
            }
          })
          .catch(() => {});
      }

      if (inp) {
        inp.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" && !ev.isComposing) {
            ev.preventDefault();
            const val = inp.value.trim();
            const inferredKind = inferWishKindFromTarget(val);
            triggerBlessing(inferredKind, null);
          }
        });
      }

      if (submitBtn) {
        submitBtn.addEventListener("click", () => {
          const val = inp ? inp.value.trim() : "";
          const inferredKind = inferWishKindFromTarget(val);
          triggerBlessing(inferredKind, null);
        });
      }

      board.querySelectorAll("[data-wish-preset]").forEach((chip) => {
        chip.addEventListener("click", () => {
          const val = chip.getAttribute("data-wish-preset") || "";
          if (inp) inp.value = val;
          board.querySelectorAll("[data-wish-preset]").forEach((c) => c.classList.toggle("active", c === chip));
          const inferredKind = inferWishKindFromTarget(val);
          triggerBlessing(inferredKind, null);
        });
      });

      board.querySelectorAll("[data-wish-action]").forEach((cardBtn) => {
        cardBtn.addEventListener("click", () => {
          const kind = cardBtn.getAttribute("data-wish-action");
          triggerBlessing(kind, cardBtn);
        });
      });

      const pDrawer = board.querySelector("[data-private-drawer]");
      const pForm = board.querySelector("[data-private-form]");
      const pStatus = board.querySelector("[data-private-status]");
      if (pDrawer && uid === "Openings") {
        const autoOpenPrivateNote = () => {
          if (window.location.hash === "#privateNote") {
            pDrawer.open = true;
            setTimeout(() => {
              pDrawer.scrollIntoView({ behavior: "smooth", block: "center" });
              const msgBox = pForm && pForm.querySelector("textarea[name='message']");
              if (msgBox) msgBox.focus({ preventScroll: true });
            }, 80);
          }
        };
        autoOpenPrivateNote();
        window.addEventListener("hashchange", autoOpenPrivateNote);
      }
      if (pForm && pStatus) {
        pForm.addEventListener("submit", (ev) => {
          ev.preventDefault();
          const fd = new FormData(pForm);
          const msgTxt = String(fd.get("message") || "").trim();
          if (!msgTxt) return;
          const sendBtn = pForm.querySelector("button[type='submit']");
          if (sendBtn) sendBtn.disabled = true;
          pStatus.hidden = false;
          pStatus.className = "wish-private-status";
          pStatus.textContent = currentLang === "zh" ? "正在加密投递至吴老师信箱…" : "Sending privately to Dr. Wu…";

          fetch("https://api.mengtaowu.com/message", {
            method: "POST",
            mode: "cors",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: String(fd.get("name") || "").trim(),
              contact: String(fd.get("contact") || "").trim(),
              message: msgTxt,
              website_hp: String(fd.get("website_hp") || ""),
              lang: currentLang
            })
          })
            .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
            .then(({ ok, d }) => {
              if (ok && d && d.ok) {
                pForm.reset();
                pStatus.className = "wish-private-status is-ok";
                pStatus.textContent = currentLang === "zh"
                  ? "✓ 已私密送达吴老师川大信箱（网页不公开）！如留了联系方式，吴老师看到后会尽快回复您。"
                  : "✓ Delivered privately to Dr. Wu's inbox (never shown publicly)!";
              } else {
                pStatus.className = "wish-private-status is-err";
                pStatus.textContent = currentLang === "zh"
                  ? "投递频繁或网络繁忙，请稍后再试，或直接发邮件至mtwu@scu.edu.cn。"
                  : "Rate limit or network error — please try again later or email mtwu@scu.edu.cn.";
              }
            })
            .catch(() => {
              pStatus.className = "wish-private-status is-err";
              pStatus.textContent = currentLang === "zh"
                ? "网络异常，请直接发送邮件至mtwu@scu.edu.cn。"
                : "Network error — please email mtwu@scu.edu.cn directly.";
            })
            .finally(() => {
              if (sendBtn) sendBtn.disabled = false;
            });
        });
      }
    });
  }

  function openAcademicWishModal(triggerEl) {
    const isZh = currentLang === "zh";
    openAcademicModal({
      title: isZh ? "科研锦鲤 · 接论文Accepted与基金立项好运" : "Academic Good-Vibes · Manifest Acceptance & Funding",
      subtitle: isZh ? "愿世上再无刁难的审稿人，投出的论文早日Accept，申报的基金一击必中！" : "May Reviewer #2 be kind, your manuscripts be accepted, and your grants be funded!",
      wide: true,
      triggerEl: triggerEl,
      bodyHtml: renderWishBoardHtml("modal"),
      onMount: (mdEl, bodyEl) => {
        wireWishBoardContainer(bodyEl);
      }
    });
  }

  /* ========================================================================
     Accessible Figure Lightbox Modal
     ======================================================================== */
  function closeLightbox() {
    const lb = document.getElementById("imgLightbox");
    if (lb && lb.classList.contains("open")) {
      lb.classList.remove("open");
      document.body.style.overflow = "";
      if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === "function") {
        lastFocusedTrigger.focus();
      }
    }
  }

  function ensureLightbox() {
    let lb = document.getElementById("imgLightbox");
    if (!lb) {
      lb = document.createElement("div");
      lb.id = "imgLightbox";
      lb.className = "lightbox";
      lb.setAttribute("role", "dialog");
      lb.setAttribute("aria-modal", "true");
      lb.setAttribute("aria-label", "Enlarged research figure");
      lb.innerHTML = `
        <div class="lightbox-dialog" id="imgLightboxDialog">
          <button class="lightbox-close" id="imgLightboxClose" type="button" aria-label="Close figure preview">× Close</button>
          <img id="imgLightboxTarget" alt="Enlarged figure" />
          <p class="lightbox-caption" id="imgLightboxCaption"></p>
        </div>
      `;
      lb.addEventListener("click", (e) => {
        if (e.target === lb) closeLightbox();
      });
      document.body.appendChild(lb);
      document.getElementById("imgLightboxClose").addEventListener("click", closeLightbox);
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeLightbox();
      });
    }
    return lb;
  }

  function bindZoomables(root) {
    const lb = ensureLightbox();
    const target = document.getElementById("imgLightboxTarget");
    const capEl = document.getElementById("imgLightboxCaption");
    const closeBtn = document.getElementById("imgLightboxClose");
    root.querySelectorAll("[data-zoom-src]").forEach((el) => {
      el.addEventListener("click", (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest(".bento-anim-btn")) return;
        lastFocusedTrigger = el;
        target.src = el.getAttribute("data-zoom-src");
        target.alt = el.getAttribute("data-zoom-alt") || "Enlarged research figure";
        capEl.textContent = el.getAttribute("data-zoom-caption") || "";
        closeBtn.textContent = currentLang === "zh" ? "×关闭" : "× Close";
        lb.classList.add("open");
        document.body.style.overflow = "hidden";
        if (closeBtn) closeBtn.focus();
      });
    });
  }

  /* ========================================================================
     Unified Pure-White Academic Popup Modal (`More` / `更多` across All Pages)
     ======================================================================== */
  function closeAcademicModal() {
    const md = document.getElementById("academicModal");
    if (md && md.classList.contains("open")) {
      md.classList.remove("open");
      document.body.style.overflow = "";
      if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === "function") {
        lastFocusedTrigger.focus();
      }
    }
  }

  function openAcademicModal(opts) {
    if (!opts) return;
    lastFocusedTrigger = opts.triggerEl || null;
    let md = document.getElementById("academicModal");
    if (!md) {
      md = document.createElement("div");
      md.id = "academicModal";
      md.className = "lightbox";
      md.setAttribute("role", "dialog");
      md.setAttribute("aria-modal", "true");
      md.addEventListener("click", (e) => {
        if (e.target === md) closeAcademicModal();
      });
      document.body.appendChild(md);
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeAcademicModal();
      });
    }
    const isZh = currentLang === "zh";
    md.innerHTML = `
      <div class="reviewer-modal-dialog ${opts.wide ? "is-wide" : ""}">
        <div class="reviewer-modal-head">
          <div>
            <h3 class="reviewer-modal-title">${opts.title || ""}</h3>
            ${opts.subtitle ? `<div class="reviewer-modal-sub">${opts.subtitle}</div>` : ""}
          </div>
          <button class="lightbox-close reviewer-modal-close" id="academicModalClose" type="button">${isZh ? "×关闭" : "× Close"}</button>
        </div>
        ${opts.toolbarHtml ? `<div class="academic-modal-toolbar">${opts.toolbarHtml}</div>` : ""}
        <div class="reviewer-modal-body" id="academicModalBody">
          ${opts.bodyHtml || ""}
        </div>
      </div>
    `;
    md.classList.add("open");
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("academicModalClose");
    if (closeBtn) {
      closeBtn.addEventListener("click", closeAcademicModal);
      closeBtn.focus();
    }
    if (typeof opts.onMount === "function") {
      opts.onMount(md, document.getElementById("academicModalBody"));
    }
  }

  function openReviewerModal(venuesObj, triggerEl) {
    if (!venuesObj) return;
    const isZh = currentLang === "zh";
    const jList = (venuesObj.journals || []).map((j) => `<li><em>${escapeAttr(j)}</em></li>`).join("");
    const domArr = venuesObj.domesticJournals
      ? (isZh ? venuesObj.domesticJournals.zh : venuesObj.domesticJournals.en) || []
      : [];
    const domHtml = domArr.length
      ? `<div class="reviewer-group-label" style="margin-top:1.1rem;">${isZh ? "国内EI与核心期刊" : "Domestic EI & Core Journals"}</div>
         <ul class="reviewer-journal-grid">${domArr.map((d) => `<li>${isZh ? escapeAttr(d) : `<em>${escapeAttr(d)}</em>`}</li>`).join("")}</ul>`
      : "";
    const cList = (venuesObj.conferences || []).map((c) => `<li><em>${escapeAttr(c)}</em></li>`).join("");
    openAcademicModal({
      title: isZh ? "长期审稿学术期刊与顶级会议清单" : "Peer-Reviewed Academic Journals & Conferences",
      triggerEl: triggerEl,
      bodyHtml: `
        <div class="reviewer-group-label">${isZh ? `国际SCI学术期刊（${(venuesObj.journals || []).length}本，按首字母排序）` : `International SCI Journals (${(venuesObj.journals || []).length} Venues, Alphabetical)`}</div>
        <ul class="reviewer-journal-grid">${jList}</ul>
        ${domHtml}
        <div class="reviewer-group-label" style="margin-top:1.1rem;">${isZh ? "人工智能国际顶级会议（CCF-A）" : "International Top-Tier AI Conferences (CCF-A)"}</div>
        <ul class="reviewer-conf-list">${cList}</ul>
      `
    });
  }

  /* ========================================================================
     Clipboard & BibTeX Helpers
     ======================================================================== */
  function copyTextToClipboard(text, btn, doneLabel) {
    const orig = btn.textContent;
    const finish = () => {
      btn.textContent = doneLabel || (currentLang === "zh" ? "已复制✓" : "Copied ✓");
      btn.classList.add("copied");
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("copied");
      }, 1700);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(finish).catch(() => {});
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        finish();
      } catch (e) {}
      document.body.removeChild(ta);
    }
  }

  function buildBibtex(item) {
    const key = (item.id || `wu${item.year}`).replace(/[^a-zA-Z0-9_]/g, "");
    const parsedAuthors = parseAuthors(item.authors);
    const cleanAuthors = parsedAuthors.length
      ? parsedAuthors
          .map((a) =>
            a.zh
              ? `{${a.last}}`
              : `${a.last}${a.ini.length ? ", " + a.ini.map((c) => c + ".").join(" ") : ""}`
          )
          .join(" and ")
      : item.authors.replace(/\*/g, "");
    const V = parseVol(item.vol);
    const pg = V.pages ? V.pages.replace(/[–−]/g, "--").replace(/(?<!-)-(?!-)/g, "--") : "";
    const doiClean = (item.doi || "").replace(/^https?:\/\/doi\.org\//i, "");
    const fields = [
      ["author", cleanAuthors],
      ["title", decodeHtml(item.title)],
      ["journal", decodeHtml(item.venue)],
      V.vol ? ["volume", V.vol] : null,
      V.issue ? ["number", V.issue] : null,
      pg ? ["pages", pg] : null,
      ["year", String(item.year)],
      doiClean ? ["doi", doiClean] : null
    ].filter(Boolean);
    return `@article{${key},\n` + fields.map(([k, v]) => `  ${k.padEnd(7)} = {${v}}`).join(",\n") + `\n}`;
  }


  /* ========================================================================
     Cite popup (APA / MLA / Chicago / Harvard / Vancouver / GB/T 7714 + BibTeX / EndNote / RIS)
     ======================================================================== */
  function decodeHtml(str) {
    const d = document.createElement("div");
    d.innerHTML = String(str || "");
    return d.textContent || "";
  }

  function parseAuthors(raw) {
    const clean = decodeHtml(raw).replace(/\*/g, "").replace(/\s+/g, " ").trim();
    if (/[\u4e00-\u9fff]/.test(clean)) {
      return clean.split(/[,，、&]\s*|\s+and\s+/).map((x) => x.trim()).filter(Boolean).map((n) => ({ zh: true, last: n, ini: [] }));
    }
    const toks = clean.replace(/&/g, ",").split(",").map((x) => x.trim().replace(/^and\s+/i, "")).filter(Boolean);
    const out = [];
    for (let i = 0; i < toks.length; i += 2) {
      const last = toks[i];
      const ini = (toks[i + 1] || "").replace(/[^A-Za-z]/g, "").split("");
      out.push({ zh: false, last, ini });
    }
    return out;
  }

  function parseVol(vol) {
    const v = String(vol || "").trim();
    let m = v.match(/^(\d+)\s*(?:\(([A-Za-z0-9-]+)\))?\s*[,:：]\s*(.+)$/);
    if (m) return { vol: m[1], issue: m[2] || "", pages: m[3].trim() };
    m = v.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (m) return { vol: "", issue: "", pages: v };
    return { vol: v, issue: "", pages: "" };
  }

  function bookEntryHtml(book) {
    const zh = currentLang === "zh";
    const authors = book.authors.map((a) => {
      const name = escapeAttr(zh ? a.zh : a.given + " " + a.family);
      return a.highlight ? "<strong>" + name + "</strong>" : name;
    });
    const byline = zh ? authors.join(", ") : new Intl.ListFormat("en-US").format(authors);
    const title = escapeAttr(t(book.title));
    const link = `<a class="editorial-link" href="${escapeAttr(book.url)}" target="_blank" rel="noopener noreferrer">${zh ? "《" + title + "》" : "<em>" + title + "</em>"}</a>`;
    const imprint = zh ? book.city.zh + ": " + book.publisher.zh : book.publisher.en + ", " + book.city.en;
    return `${byline} (${book.year}). ${link}. ${escapeAttr(imprint)}. ISBN: ${escapeAttr(book.isbn)}. <button class="inline-bib" type="button" data-bib-id="${escapeAttr(book.id)}">${citeBtnInner()}</button>`;
  }

  function bookCiteFormats(book) {
    const {authors, year, publisher, city} = book;
    const full = authors.map((a) => a.given + " " + a.family);
    const inverted = authors[0].family + ", " + authors[0].given;
    const enList = new Intl.ListFormat("en-US");
    const initials = authors.map((a) => a.family + ", " + a.given[0] + ".");
    const apa = enList.format(initials).replace(/\band ([^&]*)$/, "& $1");
    const short = authors.map((a) => a.family + " " + a.given[0]).join(", ");
    const native = authors.map((a) => a.zh).join(", ");
    const title = "<i>" + escapeAttr(book.title.en) + "</i>";
    const mla = authors.length > 2 ? inverted + ", et al." : enList.format([inverted, ...full.slice(1)]) + ".";
    return [
      ["APA", `${apa} (${year}). ${title}. ${publisher.en}.`],
      ["MLA", `${mla} ${title}. ${publisher.en}, ${year}.`],
      ["Chicago", `${enList.format([inverted, ...full.slice(1)])}. ${title}. ${city.en}: ${publisher.en}, ${year}.`],
      ["Harvard", `${enList.format(initials)} (${year}) ${title}. ${city.en}: ${publisher.en}.`],
      ["Vancouver", `${short}. ${book.title.en}. ${city.en}: ${publisher.en}; ${year}.`],
      ["GB/T 7714", `${native}. ${book.title.zh}[M]. ${city.zh}: ${publisher.zh}, ${year}.`]
    ];
  }

  function citeFormats(item) {
    if (item.type === "book") return bookCiteFormats(item);
    const A = parseAuthors(item.authors);
    const V = parseVol(item.vol);
    const title = decodeHtml(item.title).replace(/\.$/, "");
    const venue = decodeHtml(item.venue);
    const y = item.year;
    const doi = item.doi ? (/^https?:/i.test(item.doi) ? item.doi : "https://doi.org/" + item.doi) : "";
    const isRange = /[-–]/.test(V.pages);
    const pg = V.pages.replace(/-/g, "–");
    const dots = (a) => a.ini.map((c) => c + ".").join(" ");
    const dotsTight = (a) => a.ini.map((c) => c + ".").join("");
    const nm = (a, st) => (a.zh ? a.last : st === "last-first" ? `${a.last}${a.ini.length ? ", " + dots(a) : ""}` : `${a.ini.length ? dots(a) + " " : ""}${a.last}`);
    const list = (arr, lastSep) => (arr.length <= 1 ? arr.join("") : arr.slice(0, -1).join(", ") + lastSep + arr[arr.length - 1]);
    const ital = (t) => `<i>${t}</i>`;
    const out = [];

    // APA
    {
      const names = A.map((a) => nm(a, "last-first"));
      const au = names.length <= 1 ? names.join("") : names.slice(0, -1).join(", ") + ", & " + names[names.length - 1];
      const vp = V.vol ? `, ${ital(V.vol)}${V.issue ? `(${V.issue})` : ""}${pg ? ", " + pg : ""}` : pg ? `, ${pg}` : "";
      out.push(["APA", `${au} (${y}). ${title}. ${ital(venue)}${vp}.${doi ? " " + doi : ""}`]);
    }
    // MLA
    {
      let au;
      if (A.length === 1) au = nm(A[0], "last-first");
      else if (A.length === 2) au = `${nm(A[0], "last-first")}, and ${nm(A[1], "first-last")}`;
      else au = `${nm(A[0], "last-first")}, et al`;
      const bits = [V.vol ? `vol. ${V.vol}` : "", V.issue ? `no. ${V.issue}` : "", String(y), pg ? (isRange ? `pp. ${pg}` : `article ${pg}`) : ""].filter(Boolean).join(", ");
      out.push(["MLA", `${au}. “${title}.” ${ital(venue)}, ${bits}.${doi ? " " + doi : ""}`]);
    }
    // Chicago
    {
      const names = A.map((a, i) => nm(a, i === 0 ? "last-first" : "first-last"));
      const au = names.length <= 1 ? names.join("") : names.slice(0, -1).join(", ") + ", and " + names[names.length - 1];
      const vp = `${V.vol ? " " + V.vol : ""}${V.issue ? ` (${V.issue})` : ""}${pg ? ": " + pg : ""}`;
      out.push(["Chicago", `${au}. ${y}. “${title}.” ${ital(venue)}${vp}.${doi ? " " + doi + "." : ""}`]);
    }
    // Harvard
    {
      const names = A.map((a) => nm(a, "last-first"));
      const au = names.length <= 1 ? names.join("") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
      const vp = `${V.vol ? ", " + V.vol : ""}${V.issue ? `(${V.issue})` : ""}${pg ? ", " + (isRange ? "pp. " : "") + pg : ""}`;
      out.push(["Harvard", `${au} (${y}) ‘${title}’, ${ital(venue)}${vp}.${doi ? " doi:" + doi.replace(/^https?:\/\/doi\.org\//i, "") + "." : ""}`]);
    }
    // Vancouver
    {
      const names = A.map((a) => (a.zh ? a.last : `${a.last} ${a.ini.join("")}`));
      const au = names.length > 6 ? names.slice(0, 6).join(", ") + ", et al" : names.join(", ");
      const vp = `${y}${V.vol ? ";" + V.vol : ""}${V.issue ? `(${V.issue})` : ""}${pg ? ":" + pg : ""}`;
      out.push(["Vancouver", `${au}. ${title}. ${venue}. ${vp}.${doi ? " doi:" + doi.replace(/^https?:\/\/doi\.org\//i, "") : ""}`]);
    }
    // GB/T 7714
    {
      const names = A.map((a) => (a.zh ? a.last : `${a.last.toUpperCase()} ${a.ini.join("")}`));
      const au = names.length > 3 ? names.slice(0, 3).join(", ") + (A[0].zh ? ", 等" : ", et al") : names.join(", ");
      const vp = `${y}${V.vol ? ", " + V.vol : ""}${V.issue ? `(${V.issue})` : ""}${pg ? ": " + pg : ""}`;
      out.push(["GB/T 7714", `${au}. ${title}[J]. ${venue}, ${vp}.`]);
    }
    return out;
  }

  function exportBook(book, fmt) {
    const zh = currentLang === "zh";
    const names = book.authors.map((a) => zh ? a.zh : a.family + ", " + a.given);
    const title = t(book.title);
    const publisher = t(book.publisher);
    const city = t(book.city);
    if (fmt === "bib") {
      const authors = (zh ? names.map((name) => "{" + name + "}") : names).join(" and ");
      const fields = {
        author: authors, title, year: book.year, publisher, address: city,
        isbn: book.isbn, url: book.url, language: "Chinese"
      };
      const entries = Object.entries(fields).map(([key, value]) => `  ${key} = {${value}}`);
      return {ext: "bib", text: `@book{${book.id},\n${entries.join(",\n")}\n}\n`};
    }
    if (fmt === "enw") {
      const lines = [
        "%0 Book", ...names.map((a) => "%A " + a), "%T " + title, "%D " + book.year,
        "%C " + city, "%I " + publisher, "%@ " + book.isbn, "%U " + book.url, "%G Chinese"
      ];
      return {ext: "enw", text: lines.join("\n") + "\n"};
    }
    const lines = [
      "TY  - BOOK", ...names.map((a) => "AU  - " + a), "TI  - " + title, "PY  - " + book.year,
      "CY  - " + city, "PB  - " + publisher, "SN  - " + book.isbn, "UR  - " + book.url,
      "LA  - Chinese", "ER  - "
    ];
    return {ext: "ris", text: lines.join("\n") + "\n"};
  }

  function exportEntry(item, fmt) {
    if (item.type === "book") return exportBook(item, fmt);
    const A = parseAuthors(item.authors);
    const V = parseVol(item.vol);
    const title = decodeHtml(item.title);
    const venue = decodeHtml(item.venue);
    const doi = item.doi ? item.doi.replace(/^https?:\/\/doi\.org\//i, "") : "";
    const nmFull = (a) => (a.zh ? a.last : `${a.last}${a.ini.length ? ", " + a.ini.map((c) => c + ".").join(" ") : ""}`);
    if (fmt === "bib") return { text: buildBibtex(item), ext: "bib" };
    if (fmt === "enw") {
      const L = ["%0 Journal Article", ...A.map((a) => "%A " + nmFull(a)), "%T " + title, "%J " + venue];
      if (V.vol) L.push("%V " + V.vol);
      if (V.issue) L.push("%N " + V.issue);
      if (V.pages) L.push("%P " + V.pages);
      L.push("%D " + item.year);
      if (doi) L.push("%R " + doi);
      return { text: L.join("\n") + "\n", ext: "enw" };
    }
    const L = ["TY  - JOUR", ...A.map((a) => "AU  - " + nmFull(a)), "TI  - " + title, "JO  - " + venue];
    if (V.vol) L.push("VL  - " + V.vol);
    if (V.issue) L.push("IS  - " + V.issue);
    if (V.pages) {
      const [sp, ep] = V.pages.split(/[-–]/);
      L.push("SP  - " + sp);
      if (ep) L.push("EP  - " + ep);
    }
    L.push("PY  - " + item.year);
    if (doi) L.push("DO  - " + doi);
    L.push("ER  - ");
    return { text: L.join("\n") + "\n", ext: "ris" };
  }

  function openCiteModal(item, triggerEl) {
    const isZh = currentLang === "zh";
    const fm = citeFormats(item);
    const rows = fm
      .map(
        ([label, html], i) => `
      <div class="cite-row">
        <div class="cite-label">${label}</div>
        <div class="cite-text" id="citeText${i}">${html}</div>
        <button class="cite-copy" type="button" data-cite-idx="${i}">${isZh ? "复制" : "Copy"}</button>
      </div>`
      )
      .join("");
    openAcademicModal({
      title: isZh ? "引用" : "Cite",
      subtitle: escapeAttr(decodeHtml(t(item.title))),
      triggerEl: triggerEl,
      bodyHtml: `
        ${rows}
        <div class="cite-export">
          <button class="cite-export-btn" type="button" data-exp="bib">BibTeX</button>
          <button class="cite-export-btn" type="button" data-exp="enw">EndNote</button>
          <button class="cite-export-btn" type="button" data-exp="ris">RefMan</button>
        </div>`,
      onMount: (md) => {
        md.querySelectorAll("[data-cite-idx]").forEach((b) => {
          b.addEventListener("click", () => {
            const el = document.getElementById("citeText" + b.getAttribute("data-cite-idx"));
            copyTextToClipboard(el ? el.textContent : "", b, isZh ? "已复制✓" : "Copied ✓");
          });
        });
        md.querySelectorAll("[data-exp]").forEach((b) => {
          b.addEventListener("click", () => {
            const f = b.getAttribute("data-exp");
            const ex = exportEntry(item, f === "ris" ? "ris" : f);
            const blob = new Blob([ex.text], { type: "text/plain;charset=utf-8" });
            const a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = `${(item.id || "paper").replace(/[^a-zA-Z0-9_]/g, "")}.${ex.ext}`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              URL.revokeObjectURL(a.href);
              a.remove();
            }, 400);
          });
        });
      }
    });
  }

  function citeBtnInner() {
    return `<svg viewBox="0 0 24 24" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M4 17.5c0-4.2 1.6-7.4 4.8-9.6l1.1 1.5C7.8 10.8 7 12.5 7 14h3v5H4v-1.5Zm10 0c0-4.2 1.6-7.4 4.8-9.6l1.1 1.5c-2.1 1.4-2.9 3.1-2.9 4.6h3v5h-6v-1.5Z"/></svg><span>${currentLang === "zh" ? "引用" : "Cite"}</span>`;
  }

  function renderArticleItemHtml(it, student) {
    const studentName = student && (it.lang === "zh" ? student.name.zh : student.citationName);
    const authors = highlightAuthor(it.authors, studentName);
    return `
      <li class="archive-item">
        <div class="archive-title">
          ${
            paperHref(it)
              ? `<a class="editorial-link" href="${escapeAttr(paperHref(it))}" target="_blank" rel="noopener">${it.title}</a>`
              : it.title
          }
          ${it.award ? `<span class="inline-award">${it.award}</span>` : ""}
        </div>
        <div class="archive-meta">
          ${currentLang === "zh" && it.lang === "zh"
            ? `${authors}（${it.year}）。<em>${it.venue}</em>${it.vol ? `，${it.vol}` : ""}。`
            : `${authors} (${it.year}). <em>${it.venue}</em>${it.vol ? `, ${it.vol}` : ""}.`}
          ${linkBadge(it)}
          <button class="inline-bib" type="button" data-bib-id="${escapeAttr(it.id)}">${citeBtnInner()}</button>
        </div>
      </li>
    `;
  }

  function paperHref(it) {
    return it.doi || it.url || "";
  }

  function linkBadge(it) {
    if (it.doi) return `<a class="inline-doi" href="${escapeAttr(it.doi)}" target="_blank" rel="noopener">DOI ↗</a>`;
    if (it.url) return `<a class="inline-doi" href="${escapeAttr(it.url)}" target="_blank" rel="noopener">${it.urlKind === "cnki" ? (currentLang === "zh" ? "知网" : "CNKI") : "Scholar"} ↗</a>`;
    return "";
  }

  function bindBibtexButtons(root, archiveMap) {
    root.querySelectorAll("[data-bib-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = archiveMap.get(btn.getAttribute("data-bib-id"));
        if (!item) return;
        openCiteModal(item, btn);
      });
    });
  }

  function highlightAuthor(authorsStr, studentName) {
    let authors = String(authorsStr || "");
    if (/[\u3400-\u9fff]/.test(authors)) {
      authors = authors.replace(/,\s*(?:&\s*)?/g, currentLang === "zh" ? "、" : ", ");
    }
    if (studentName) {
      return escapeAttr(authors).replace(escapeAttr(studentName), (name) => `<strong class="mentee-author">${name}</strong>`);
    }
    return authors
      .replace(/Wu,\s*M\.?T?\.?\*/g, "<span class='me'>Wu, M.*</span>")
      .replace(/Wu,\s*M\.(?!\*)/g, "<span class='me'>Wu, M.</span>")
      .replace(/吴孟桃\*/g, "<span class='me'>吴孟桃*</span>")
      .replace(/吴孟桃(?!\*)/g, "<span class='me'>吴孟桃</span>");
  }

  /* ========================================================================
     Header & Footer (4-Tab HKU Style: Home · Research · Publications · Openings)
     Pure English when currentLang === 'en' (zero Chinese characters!)
     ======================================================================== */
  function updatePageTitle(page) {
    const mapEn = {
      about: "Mengtao Wu | Sichuan University",
      research: "Research | Mengtao Wu — Sichuan University",
      publications: "Publications | Mengtao Wu — Sichuan University",
      opportunities: "Openings | Mengtao Wu — Sichuan University",
      resources: "Resources | Mengtao Wu — Sichuan University",
      journals: "Resources | Mengtao Wu — Sichuan University"
    };
    const mapZh = {
      about: "吴孟桃|四川大学个人学术主页",
      research: "研究方向|吴孟桃—四川大学",
      publications: "论著发表|吴孟桃—四川大学",
      opportunities: "加入我们|吴孟桃—四川大学",
      resources: "科研资源|吴孟桃—四川大学",
      journals: "科研资源|吴孟桃—四川大学"
    };
    try {
      document.title = (currentLang === "zh" ? mapZh : mapEn)[page] || mapEn.about;
    } catch (e) {}
  }

  function renderHeader() {
    const page = document.body.dataset.page || "about";
    updatePageTitle(page);
    const navLabels = DATA.nav[currentLang] || DATA.nav.en;
    const isDark = document.documentElement.classList.contains("dark");
    const hasValidUrlLang = Boolean(sanitizeLang(new URLSearchParams(window.location.search).get("lang")));
    const showLangBtn = CFG.enableChineseSwitch || hasValidUrlLang;

    const navItems = [
      { key: "about", href: "index.html", label: navLabels.about },
      { key: "research", href: "research.html", label: navLabels.research },
      { key: "publications", href: "publications.html", label: navLabels.publications },
      { key: "opportunities", href: "opportunities.html", label: navLabels.opportunities },
      { key: "resources", href: "resources.html", label: navLabels.resources || navLabels.journals }
    ];

    const brandHtml =
      currentLang === "zh"
        ? `<span class="brand-en">${DATA.profile.nameCn}</span><span class="brand-cn">${DATA.profile.nameEn}</span>`
        : `<span class="brand-en">${DATA.profile.nameEn}</span>`;

    const zhBtnLabel = currentLang === "zh" ? "中文" : "ZH";

    const headerEl = document.getElementById("siteHeader");
    headerEl.innerHTML = `
      <div class="container header-inner">
        <a class="brand" href="${escapeAttr(withLangParam("index.html"))}">${brandHtml}</a>
        <div class="nav-cluster">
          <nav class="site-nav" id="siteNav" aria-label="Primary Navigation">
            ${navItems
              .map(
                (item) =>
                  `<a class="nav-link ${page === item.key ? "active" : ""}" href="${escapeAttr(withLangParam(item.href))}">${item.label}</a>`
              )
              .join("")}
          </nav>
          <div class="header-tools">
            ${
              showLangBtn
                ? `<button class="lang-switch-pill" id="langToggle" type="button" title="${
                    currentLang === "en" ? "Switch language (EN / ZH)" : "切换语言（中文/EN）"
                  }">
                    <span class="${currentLang === "en" ? "active" : ""}">EN</span>
                    <span class="lang-sep">/</span>
                    <span class="${currentLang === "zh" ? "active" : ""}">${zhBtnLabel}</span>
                  </button>`
                : ""
            }
            <button class="icon-btn" id="themeToggle" type="button" aria-label="Toggle color theme" title="Toggle light/dark theme">
              ${isDark ? ICONS.sun : ICONS.moon}
            </button>
            <button class="icon-btn menu-btn" id="menuToggle" type="button" aria-label="Toggle navigation menu">
              ${ICONS.menu}
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById("themeToggle").addEventListener("click", () => {
      const nextDark = !document.documentElement.classList.contains("dark");
      document.documentElement.classList.toggle("dark", nextDark);
      try {
        localStorage.setItem("theme", nextDark ? "dark" : "light");
      } catch (e) {}
      renderHeader();
      if ((document.body.dataset.page || "about") === "about") {
        mountVisitorMap(document.getElementById("pageRoot"));
      }
    });

    const langBtn = document.getElementById("langToggle");
    if (langBtn) {
      langBtn.addEventListener("click", () => {
        closeAcademicModal();
        currentLang = currentLang === "en" ? "zh" : "en";
        try {
          sessionStorage.setItem("site_lang", currentLang);
          const url = new URL(window.location.href);
          if (currentLang === "zh") {
            url.searchParams.set("lang", "zh");
          } else {
            url.searchParams.delete("lang");
          }
          if (window.location.protocol === "http:" || window.location.protocol === "https:") {
            window.history.replaceState({}, "", url.toString());
          }
        } catch (e) {}
        document.documentElement.lang = currentLang === "zh" ? "zh-CN" : "en";
        renderAll();
      });
    }

    const menuBtn = document.getElementById("menuToggle");
    if (menuBtn) {
      menuBtn.addEventListener("click", () => {
        document.getElementById("siteNav").classList.toggle("open");
      });
    }
  }

  function renderFooter() {
    const footerEl = document.getElementById("siteFooter");
    const isZh = currentLang === "zh";
    const pageKey = document.body.dataset.page || "about";
    const hideFooterWishBar = pageKey === "opportunities";
    const webSpan = CFG.links.website
      ? ` · <a class="editorial-link" href="${escapeAttr(CFG.links.website)}" target="_blank" rel="noopener">${escapeAttr(CFG.links.websiteDisplay || "mengtaowu.com")}</a>`
      : "";
    const footerLabelsZh = {
      accept: "论文Accepted",
      grant: "基金立项",
      defense: "盲审全优",
      converge: "算例收敛"
    };
    const footerLabelsEn = {
      accept: "Paper Accepted",
      grant: "Grant Funded",
      defense: "All-A Defense",
      converge: "Zero-Bug Mesh"
    };
    const inlineFooterBar = hideFooterWishBar
      ? ""
      : `
      <div class="footer-wish-bar" data-wish-board="Footer">
        <div class="footer-wish-head">
          <span class="footer-wish-seal">${isZh ? "吉" : "★"}</span>
          <span class="footer-wish-lead">${isZh ? "科研好运沾喜气（直接点击图标点亮）：" : "Academic Good-Vibes (tap an icon directly):"}</span>
        </div>
        <div class="footer-wish-items">
          ${WISH_CARDS_META.map((c) => {
            const cnt = Number((wishStateCache.counts && wishStateCache.counts[c.key]) ?? 0).toLocaleString();
            const shortLbl = isZh ? footerLabelsZh[c.key] : footerLabelsEn[c.key];
            return `
              <button class="footer-wish-chip" type="button" data-wish-action="${c.key}" title="${escapeAttr(isZh ? c.subZh : c.subEn)}">
                <span class="footer-wish-icon">${c.svg}</span>
                <span class="footer-wish-name">${shortLbl}</span>
                <span class="footer-wish-num" data-wish-count="${c.key}">${cnt}</span>
              </button>
            `;
          }).join("")}
        </div>
        <div class="wish-fortune-banner footer-wish-fortune" id="wishFortuneFooter" aria-live="polite" hidden></div>
      </div>
    `;
    if (isZh) {
      footerEl.innerHTML = `
        <div class="container">
          ${inlineFooterBar}
          <div class="footer-inner">
            <span class="footer-owner-tap" style="touch-action:manipulation;-webkit-tap-highlight-color:transparent;">© ${new Date().getFullYear()} ${DATA.profile.nameCn}（${DATA.profile.nameEn}） · 四川大学土木工程系${webSpan}<strong id="footerOwnerNotice" style="margin-left:0.5rem;font-weight:600;"></strong></span>
            <span class="footer-right-cluster"><span>最近更新：${t(CFG.lastUpdated)}</span></span>
          </div>
        </div>
      `;
    } else {
      footerEl.innerHTML = `
        <div class="container">
          ${inlineFooterBar}
          <div class="footer-inner">
            <span class="footer-owner-tap" style="touch-action:manipulation;-webkit-tap-highlight-color:transparent;">© ${new Date().getFullYear()} ${DATA.profile.nameEn} · Department of Civil Engineering, Sichuan University${webSpan}<strong id="footerOwnerNotice" style="margin-left:0.5rem;font-weight:600;"></strong></span>
            <span class="footer-right-cluster"><span>Last updated ${t(CFG.lastUpdated)}</span></span>
          </div>
        </div>
      `;
    }
    wireFooterOwnerTap(footerEl);
    wireWishBoardContainer(footerEl);
  }

  /* ========================================================================
     Tab 1: Home Page (`index.html`)
     ======================================================================== */
  function renderAbout(root) {
    const p = DATA.profile;
    const themes = DATA.research.themes;
    const bioParas = (p.bio[currentLang] || p.bio.en).map((para) => `<p class="hero-bio">${para}</p>`).join("");

    const labels =
      currentLang === "zh"
        ? {
            themes: "核心研究方向",
            themesSub: "查看机理示意、动态波场与代表作 →",
            appt: "学术与工作经历",
            apptSub: "博士阶段起",
            news: "近期动态",
            newsSub: "近期科研与学术进展",
            honors: "代表性奖励与荣誉",
            honorsSub: "科技奖励与学术荣誉",
            service: "学术兼职与审稿服务",
            serviceSub: "期刊编委、专委会与审稿",
            officeTitle: "办公地址"
          }
        : {
            themes: "Core Research Themes",
            themesSub: "Explore Schematics, Wavefield Animations & Papers →",
            appt: "Academic Appointments & Education",
            apptSub: "Since Ph.D.",
            news: "Selected News",
            newsSub: "Recent Highlights",
            honors: "Selected Honors & Awards",
            honorsSub: "Science, Technology & Academic Recognition",
            service: "Professional Service & Peer Review",
            serviceSub: "Editorial Boards, Committees & Venues",
            officeTitle: "Office"
          };

    const heroHeading =
      currentLang === "zh"
        ? `<h1 class="hero-name"><span>${p.nameCn}</span><span class="hero-name-cn">${p.nameEn}</span></h1>`
        : `<h1 class="hero-name"><span>${p.nameEn}</span></h1>`;

    root.innerHTML = `
      <section class="hero-grid">
        <aside class="hero-side">
          <div class="portrait-card">
            <div class="portrait-frame">
              <img src="${p.portrait}" alt="${p.nameEn}" />
            </div>
          </div>
          <nav class="side-links" aria-label="Profiles">
            <a class="side-link" href="mailto:${CFG.links.email}">${ICONS.mail}<span>${CFG.links.email}</span></a>
            ${CFG.links.website ? `<a class="side-link side-link-web" href="${escapeAttr(CFG.links.website)}" target="_blank" rel="noopener">${ICONS.globe}<span class="brand-mark brand-web">mengtaowu<i>.com</i></span></a>` : ""}
            ${(CFG.links.github || CFG.links.githubIo) ? `<a class="side-link side-link-gh" href="${escapeAttr(CFG.links.github || CFG.links.githubIo)}" target="_blank" rel="noopener">${ICONS.github}<span class="brand-mark brand-gh">github.com<i>/mengtaowu</i></span></a>` : ""}
            <a class="side-link" href="${CFG.links.scholar}" target="_blank" rel="noopener"><span class="brand-mark brand-gs"><i>G</i><i>o</i><i>o</i><i>g</i><i>l</i><i>e</i> <b>Scholar</b></span></a>
            <a class="side-link" href="${CFG.links.orcid}" target="_blank" rel="noopener"><span class="brand-mark brand-orcid">ORC<i>iD</i></span></a>
            <a class="side-link" href="${CFG.links.scopus}" target="_blank" rel="noopener"><span class="brand-mark brand-scopus">Scopus</span></a>
            <a class="side-link" href="${CFG.links.institution}" target="_blank" rel="noopener"><span class="brand-mark brand-scu">${currentLang === "zh" ? "川大官方主页" : "SCU Faculty Page"}</span></a>
          </nav>
          <div class="portrait-caption">
            <strong>${labels.officeTitle}</strong>${currentLang === "zh" ? "" : " "}${t(p.officeShort)}
          </div>
        </aside>
        <div>
          ${heroHeading}
          <p class="hero-role">${t(p.role)}</p>
          <p class="hero-affil">${t(p.affiliation)}</p>
          ${bioParas}
        </div>
      </section>

      <div class="metrics-strip">
        ${p.metrics
          .map(
            (m) => `
          <div class="metric-card">
            <div class="metric-value">${m.value}</div>
            <div class="metric-label">${t(m)}</div>
          </div>`
          )
          .join("")}
      </div>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">${labels.themes}</h2>
          <div class="themes-head-actions">
            <div class="seismic-audio-bar" id="homeSeismicAudio" role="group" aria-label="${currentLang === "zh" ? "地震波可听化声学对比" : "Seismic waveform audification"}">
              <span class="seismic-audio-tag">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
                <span>${currentLang === "zh" ? "听见地震波" : "Seismic Audio"}</span>
              </span>
              <button class="seismic-audio-btn" type="button" data-wave-sound="pulse" title="${currentLang === "zh" ? "点击聆听：近断层速度脉冲波（60×倍频声学映射）" : "Click to listen: Near-fault directivity pulse (60× pitch-shifted audification)"}">${currentLang === "zh" ? "近断层脉冲" : "Near-Fault Pulse"}</button>
              <button class="seismic-audio-btn" type="button" data-wave-sound="basin" title="${currentLang === "zh" ? "点击聆听：沉积盆地长周期色散尾波（60×倍频声学映射）" : "Click to listen: Sedimentary basin dispersive coda (60× pitch-shifted audification)"}">${currentLang === "zh" ? "盆地长周期尾波" : "Basin Dispersive Coda"}</button>
            </div>
            <a class="editorial-link section-sub" href="${escapeAttr(withLangParam("research.html"))}">${labels.themesSub}</a>
          </div>
        </div>
        <div class="home-themes-grid">
          ${themes
            .map(
              (th) => `
            <a class="home-theme-card" href="${escapeAttr(withLangParam(`research.html#${th.id}`))}">
              <div class="home-theme-img">
                <img src="${escapeAttr(th.cardImage || th.image)}" alt="${escapeAttr(t(th.title))}" loading="lazy" />
              </div>
              <div class="home-theme-body">
                <div class="home-theme-tag">${th.eyebrow}</div>
                <h3 class="home-theme-title">${t(th.title)}</h3>
                <p class="home-theme-desc">${t(th.shortDesc)}</p>
              </div>
            </a>`
            )
            .join("")}
        </div>
      </section>

      <div class="two-col-section">
        <section>
          <div class="section-header">
            <h2 class="section-title">${labels.appt}</h2>
            <span class="section-sub">${labels.apptSub}</span>
          </div>
          <div class="timeline">
            ${p.appointments
              .map(
                (a) => `
              <div class="timeline-item">
                <div class="timeline-period">${t(a.period)}</div>
                <div class="timeline-role">${t(a.role)}</div>
                <div class="timeline-org">${t(a.org)}</div>
                ${t(a.note) ? `<div class="timeline-note">${t(a.note)}</div>` : ""}
              </div>`
              )
              .join("")}
          </div>
        </section>

        <section>
          <div class="section-header">
            <h2 class="section-title">${labels.news}</h2>
            <span class="section-sub">${labels.newsSub}</span>
          </div>
          <ul class="news-list">
            ${p.news
              .map(
                (n) => `
              <li class="news-item">
                <span class="news-date">${n.date}</span>
                <span class="news-text">${t(n)}</span>
              </li>`
              )
              .join("")}
          </ul>
        </section>
      </div>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">${labels.honors}</h2>
          <span class="section-sub">${labels.honorsSub}</span>
        </div>
        <ul class="compact-list">
          ${p.honors
            .map(
              (h) => `
            <li class="compact-item">
              <span class="compact-year">${h.year}</span>
              <span class="compact-body">${t(h)}</span>
            </li>`
            )
            .join("")}
        </ul>
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">${labels.service}</h2>
          <span class="section-sub">${labels.serviceSub}</span>
        </div>
        <div class="service-grid">
          ${p.service
            .map(
              (s, sIdx) => `
            <div class="service-card">
              <div class="service-card-head">
                <div class="service-label">${t(s.label)}</div>
                ${
                  s.allVenues
                    ? `<button class="card-more-btn" type="button" data-service-idx="${sIdx}">${currentLang === "zh" ? "更多" : "More"}</button>`
                    : ""
                }
              </div>
              <p class="service-text">${t(s.text)}</p>
            </div>`
            )
            .join("")}
        </div>
      </section>
      ${renderVisitorMap()}
    `;

    root.querySelectorAll("[data-service-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-service-idx"));
        const svc = p.service[idx];
        if (svc && svc.allVenues) openReviewerModal(svc.allVenues, btn);
      });
    });
    wireHomeSeismicAudio(root);
    mountVisitorMap(root);
  }

  let sharedSeismicAudioCtx = null;
  let activeSeismicAudioSource = null;
  let activeSeismicAudioBtn = null;

  function stopActiveSeismicAudio() {
    if (activeSeismicAudioSource) {
      try { activeSeismicAudioSource.stop(); } catch (e) {}
      activeSeismicAudioSource = null;
    }
    if (activeSeismicAudioBtn) {
      activeSeismicAudioBtn.classList.remove("is-playing");
      activeSeismicAudioBtn = null;
    }
  }

  function wireHomeSeismicAudio(root) {
    const btns = root.querySelectorAll("[data-wave-sound]");
    if (!btns.length) return;
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.getAttribute("data-wave-sound");
        if (activeSeismicAudioBtn === btn) {
          stopActiveSeismicAudio();
          return;
        }
        stopActiveSeismicAudio();
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!sharedSeismicAudioCtx) sharedSeismicAudioCtx = new AudioCtx();
        if (sharedSeismicAudioCtx.state === "suspended") sharedSeismicAudioCtx.resume();

        const sr = sharedSeismicAudioCtx.sampleRate;
        const dur = kind === "pulse" ? 2.6 : 4.2;
        const len = Math.floor(sr * dur);
        const buf = sharedSeismicAudioCtx.createBuffer(1, len, sr);
        const ch = buf.getChannelData(0);

        // Physics-based 60x pitch-shifted elastodynamic seismic waveform audification:
        //   - 'pulse': P-arrival crackle + strong forward-directivity Mavroeidis-Papageorgiou velocity pulse (~1.1 Hz * 60 = 66 Hz thump + harmonics)
        //   - 'basin': Impulsive bedrock arrival followed by trapped multi-mode sedimentary basin Love/Rayleigh dispersive coda (1.2-3.5 Hz * 60 = 72-210 Hz reverberant beat)
        let seed = kind === "pulse" ? 20080512 : 19850919;
        const nextRand = () => {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          return (seed / 4294967296) * 2 - 1;
        };
        let lpState = 0;
        let peak = 1e-6;
        for (let i = 0; i < len; i++) {
          const t = i / sr; // audified seconds (1 s audio = 60 s real seismic time, or compact 18x physical time compression)
          const wn = nextRand();
          lpState = 0.90 * lpState + 0.10 * wn;
          let val = 0;
          if (kind === "pulse") {
            // Early high-freq P-wave onset at t = 0.12 s, then massive S/fling directivity pulse at t = 0.72 s
            const pEnv = t > 0.08 ? Math.exp(-Math.pow((t - 0.22) / 0.14, 2)) * 0.24 : 0;
            const tau = (t - 0.76) / 0.21;
            const gabor = Math.exp(-tau * tau) * Math.cos(2 * Math.PI * 68 * (t - 0.76) - 0.35);
            const subHarm = Math.exp(-Math.pow((t - 0.80) / 0.28, 2)) * Math.sin(2 * Math.PI * 112 * (t - 0.80));
            const coda = t > 0.65 ? Math.exp(-(t - 0.65) / 0.52) * lpState * 0.55 : 0;
            val = pEnv * (lpState * 1.4 + 0.35 * Math.sin(2 * Math.PI * 195 * t)) + 0.92 * gabor + 0.36 * subHarm + coda;
          } else {
            // Basin dispersive wave packet: normal dispersion (high freq arrives first, long-period airy phase & beating surface waves linger!)
            const envMain = t > 0.10 ? Math.pow((t - 0.10) / 0.85, 1.35) * Math.exp(-(t - 0.10) / 1.05) : 0;
            const fChirp = 185 - 108 * Math.min(1, t / 3.6); // dispersive sweep from 185 Hz down to 77 Hz
            const beat = 0.68 + 0.32 * Math.cos(2 * Math.PI * 2.1 * t);
            const mode1 = Math.sin(2 * Math.PI * (82 * t + 18 * Math.log(1 + t)));
            const mode2 = 0.58 * Math.sin(2 * Math.PI * (128 * t - 9 * t * t * 0.08) + 0.8);
            const mode3 = 0.34 * Math.sin(2 * Math.PI * fChirp * t * 0.62);
            val = envMain * beat * (0.62 * mode1 + 0.45 * mode2 + 0.32 * mode3 + 0.42 * lpState);
          }
          // Smooth fade-in/out envelope
          const fade = Math.min(1, t / 0.04) * Math.min(1, (dur - t) / 0.18);
          ch[i] = val * fade;
          if (Math.abs(ch[i]) > peak) peak = Math.abs(ch[i]);
        }
        const gainNorm = 0.55 / peak;
        for (let i = 0; i < len; i++) ch[i] *= gainNorm;

        const src = sharedSeismicAudioCtx.createBufferSource();
        src.buffer = buf;
        src.connect(sharedSeismicAudioCtx.destination);
        activeSeismicAudioSource = src;
        activeSeismicAudioBtn = btn;
        btn.classList.add("is-playing");
        src.onended = () => {
          if (activeSeismicAudioBtn === btn) {
            btn.classList.remove("is-playing");
            activeSeismicAudioBtn = null;
            activeSeismicAudioSource = null;
          }
        };
        src.start();
      });
    });
  }

  /* ========================================================================
     Tab 2: Research Page
     ======================================================================== */
  function renderResearch(root) {
    const r = DATA.research;
    const allPubsSource = DATA.publications.fullArchive || DATA.publications.archive;
    const archiveMap = new Map(allPubsSource.map((item) => [item.id, item]));
    const prefersReducedMotion =
      typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const labels =
      currentLang === "zh"
        ? {
            selPubs: "代表性论文",
            seeAll: "查看该方向论文 →",
            zoomHint: "放大完整高清图板 ↗",
            pauseBtn: "暂停",
            playBtn: "播放",
            replayBtn: "重播",
            resetBtn: "复位",
            dragHint: "拖拽旋转 · 滚轮缩放",
            campusLabel: "四川大学望江校区",
            dsTitle: "破坏等级",
            dsItems: [
              ["#16347a", "基本完好"],
              ["#84a3c8", "轻微破坏"],
              ["#d0ba9e", "中等破坏"],
              ["#cc8d5e", "严重破坏"],
              ["#b45248", "完全破坏"]
            ],
            pi: "主持科研项目",
            piSub: "国家自然科学基金面上/青年项目、国家资助博士后研究人员计划及省市、行业项目（13项）",
            piModalTitle: "主持科研项目清单（13项）",
            moreBtn: "更多",
            collab: "任务负责及国际合作研究项目",
            collabSub: "国家自然科学基金联合基金重点项目与香港研究资助局优配研究金项目（3项）",
            teachingGrants: "主持教学改革项目",
            teachingGrantsSub: "高等教育科学研究与课程教学改革",
            grantsNav: "科研项目"
          }
        : {
            selPubs: "Selected Publications",
            seeAll: "See publications in this theme →",
            zoomHint: "Enlarge full plate ↗",
            pauseBtn: "Pause",
            playBtn: "Play",
            replayBtn: "Replay",
            resetBtn: "Reset",
            dragHint: "Drag to rotate · Scroll to zoom",
            campusLabel: "SCU Wangjiang Campus",
            dsTitle: "Damage State",
            dsItems: [
              ["#16347a", "None"],
              ["#84a3c8", "Slight"],
              ["#d0ba9e", "Moderate"],
              ["#cc8d5e", "Extensive"],
              ["#b45248", "Complete"]
            ],
            pi: "Research Grants (as Principal Investigator)",
            piSub: "NSFC General & Young Scientists, National Postdoctoral Program, Provincial, Municipal & Industry Grants (13)",
            piModalTitle: "Research Grants as Principal Investigator (13 Grants)",
            moreBtn: "More",
            collab: "Task-PI & International Collaborative Research Grants",
            collabSub: "NSFC Joint Key Program & Hong Kong RGC GRF (3 Grants)",
            teachingGrants: "Educational & Teaching Reform Grants",
            teachingGrantsSub: "Higher Education Research & Curriculum Reform",
            grantsNav: "Funded Grants"
          };

    const renderGrantItem = (g) => `
      <div class="grant-item">
        <div class="grant-period">${g.period}</div>
        <div>
          <div class="grant-title"${currentLang === "zh" && g.title.en && !g.title.zh ? ' lang="en"' : ""}>${t(g.title)}</div>
          <div class="grant-meta">
            <span>${t(g.agency)}</span>
            ${g.code ? `<span>·</span><span class="grant-code">${g.code}</span>` : ""}
            <span>·</span>
            <span>${t(g.role)}</span>
          </div>
        </div>
      </div>
    `;

    const renderLiveBento = (th) => {
      const tilesHtml = (th.bentoPanels || [])
        .map((pn, idx) => {
          const isGif = pn.kind === "gif";
          const isPhoto = pn.kind === "photo";
          const initSrc = isGif && prefersReducedMotion ? pn.poster : pn.src;
          const alt = t(pn.alt);
          return `
            <div class="bento-tile bento-tile-${idx + 1} ${isPhoto ? "is-photo" : "is-diagram"} ${isGif ? "is-live" : ""}"
                 data-zoom-src="${escapeAttr(isGif ? initSrc : th.image)}"
                 data-zoom-alt="${escapeAttr(alt || t(th.title))}"
                 data-zoom-caption="${escapeAttr(t(th.caption))}">
              <img src="${escapeAttr(initSrc)}" alt="${escapeAttr(alt)}" loading="lazy" />
              <span class="bento-corner-tag">${pn.tag}</span>
              ${
                isGif
                  ? `<div class="bento-live-bar">
                      <span class="bento-live-pill"><span class="bento-pulse"></span>${t(pn.liveLabel)}</span>
                      <button class="bento-anim-btn" type="button"
                              data-gif-src="${escapeAttr(pn.src)}"
                              data-poster-src="${escapeAttr(pn.poster)}"
                              data-paused="${prefersReducedMotion ? "1" : "0"}">
                        ${prefersReducedMotion ? labels.playBtn : labels.pauseBtn}
                      </button>
                    </div>`
                  : ""
              }
            </div>`;
        })
        .join("");

      return `
        <div class="live-bento-showcase">
          <div class="live-bento-grid ${escapeAttr(th.bentoLayout || "")}">
            ${tilesHtml}
          </div>
          <div class="mosaic-caption">
            <span>${t(th.caption)}</span>
            <button class="bento-zoom-btn" type="button"
                    data-zoom-src="${escapeAttr(th.image)}"
                    data-zoom-alt="${escapeAttr(t(th.title))}"
                    data-zoom-caption="${escapeAttr(t(th.caption))}">
              ${labels.zoomHint}
            </button>
          </div>
        </div>
      `;
    };

    const renderSecondaryAnim = (th) => {
      if (!th.anim) return "";
      const a = th.anim;
      const isPausedInit = prefersReducedMotion;
      if (a.type === "webgl-city") {
        return `
          <div class="anim-card anim-card-3d">
            <div class="anim-topbar">
              <span class="anim-badge"><span class="anim-dot"></span>${t(a.badge)}</span>
              <div class="anim-actions">
                <button class="anim-toggle city-reset-btn" type="button">${labels.resetBtn}</button>
                <button class="anim-toggle" type="button" data-anim-kind="webgl" data-paused="${isPausedInit ? "1" : "0"}">
                  ${isPausedInit ? labels.playBtn : labels.pauseBtn}
                </button>
              </div>
            </div>
            <div class="anim-stage anim-stage-3d">
              <canvas class="city-webgl-canvas" data-poster="${escapeAttr(a.poster)}" aria-label="${escapeAttr(t(a.badge))}"></canvas>
              <div class="city-ds-vertical" aria-label="${escapeAttr(labels.dsTitle)}">
                <div class="city-ds-title">${labels.dsTitle}</div>
                ${labels.dsItems
                  .map(
                    ([hex, name]) =>
                      `<div class="city-ds-item"><i class="city-ds-swatch" style="background:${hex};"></i><span>${name}</span></div>`
                  )
                  .join("")}
              </div>
              <svg class="city-campus-svg" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path class="campus-ring-halo" fill="none" stroke="rgba(255,255,255,0.95)" stroke-width="4.2" stroke-dasharray="8.5 4.2" stroke-linejoin="round" stroke-linecap="round" />
                <path class="campus-ring-stroke" fill="none" stroke="#b81d24" stroke-width="1.85" stroke-dasharray="8.5 4.2" stroke-linejoin="round" stroke-linecap="round" />
                <path class="campus-leader-halo" fill="none" stroke="rgba(255,255,255,0.95)" stroke-width="3.2" />
                <path class="campus-leader-arc" fill="none" stroke="#b81d24" stroke-width="1.35" stroke-dasharray="4.5 2.6" />
                <polygon class="campus-leader-arrow" fill="#b81d24" />
                <circle class="campus-anchor-dot" r="2.5" fill="#b81d24" stroke="#ffffff" stroke-width="1.1" />
                <text class="campus-leader-text" font-family="Inter, 'Noto Sans SC', sans-serif" font-size="11.4" font-weight="600" fill="#b81d24" style="paint-order:stroke;stroke:#ffffff;stroke-width:3.2px;">${labels.campusLabel}</text>
              </svg>
              <span class="city-drag-hint">${labels.dragHint}</span>
            </div>
            <p class="anim-caption">${t(a.caption)}</p>
          </div>
        `;
      }
      if (a.type === "mp4") {
        return `
          <div class="anim-card">
            <div class="anim-topbar">
              <span class="anim-badge"><span class="anim-dot"></span>${t(a.badge)}</span>
              <button class="anim-toggle" type="button" data-anim-kind="video" data-paused="${isPausedInit ? "1" : "0"}">
                ${isPausedInit ? labels.playBtn : labels.pauseBtn}
              </button>
            </div>
            <div class="anim-stage">
              <video class="slow-mp4" ${isPausedInit ? "" : "autoplay"} loop muted playsinline preload="metadata" poster="${escapeAttr(a.poster)}">
                <source src="${escapeAttr(a.src)}" type="video/mp4" />
              </video>
            </div>
            <p class="anim-caption">${t(a.caption)}</p>
          </div>
        `;
      }
      return "";
    };

    root.innerHTML = `
      <div class="page-intro">
        <p class="page-eyebrow">${t(r.intro.eyebrow)}</p>
        <h1 class="page-title">${t(r.intro.title)}</h1>
        <p class="page-lead">${t(r.intro.lead)}</p>
      </div>

      <div class="anchor-nav">
        ${r.themes
          .map((th, idx) => {
            const chipPrefix = currentLang === "zh" ? `方向${["一", "二", "三"][idx] || idx + 1}` : th.eyebrow;
            return `<a class="anchor-chip" href="#${th.id}"><strong>${chipPrefix}${currentLang === "zh" ? "：" : ":"}</strong>${currentLang === "zh" ? "" : " "}${t(th.title)}</a>`;
          })
          .join("")}
        <a class="anchor-chip" href="#grants">${labels.grantsNav}</a>
      </div>

      <div class="theme-showcase-list">
        ${r.themes
          .map((th) => {
            const selectedItems = (th.selectedPubIds || [])
              .map((pid) => archiveMap.get(pid))
              .filter(Boolean);
            const hasExtraAnim = Boolean(th.anim);
            return `
          <section class="theme-block" id="${th.id}">
            <div class="theme-header">
              <div class="theme-eyebrow">${th.eyebrow}</div>
              <h2 class="theme-heading">${t(th.title)}</h2>
            </div>

            <p class="theme-lead">${t(th.lead)}</p>

            ${renderLiveBento(th)}

            ${
              hasExtraAnim
                ? `<div class="theme-media-pillars">
                    ${renderSecondaryAnim(th)}
                    <div class="pillars-stack">
                      ${th.pillars
                        .map(
                          (pl) => `
                        <div class="pillar-box">
                          <h3 class="pillar-title">${t(pl.title)}</h3>
                          <p class="pillar-desc">${t(pl.desc)}</p>
                        </div>`
                        )
                        .join("")}
                    </div>
                  </div>`
                : `<div class="pillars-grid">
                    ${th.pillars
                      .map(
                        (pl) => `
                      <div class="pillar-box">
                        <h3 class="pillar-title">${t(pl.title)}</h3>
                        <p class="pillar-desc">${t(pl.desc)}</p>
                      </div>`
                      )
                      .join("")}
                  </div>`
            }

            <div class="theme-pubs-box">
              <div class="theme-pubs-header">
                <h3 class="theme-pubs-title">${labels.selPubs}</h3>
                <a class="theme-pubs-more" href="${escapeAttr(withLangParam(`publications.html?theme=${th.topicKey}`))}">${labels.seeAll}</a>
              </div>
              <ul class="theme-pub-list">
                ${selectedItems
                  .map(
                    (sp) => `
                  <li class="theme-pub-item">
                    ${highlightAuthor(sp.authors)} (${sp.year}). ${
                      paperHref(sp)
                        ? `<a class="editorial-link" href="${escapeAttr(paperHref(sp))}" target="_blank" rel="noopener">${sp.title}</a>`
                        : sp.title
                    }. <em>${sp.venue}</em>${sp.vol ? `, ${sp.vol}` : ""}.
                    ${sp.award ? `<span class="inline-award">${sp.award}</span>` : ""}
                    ${linkBadge(sp)}
                    <button class="inline-bib" type="button" data-bib-id="${escapeAttr(sp.id)}">${citeBtnInner()}</button>
                  </li>`
                  )
                  .join("")}
              </ul>
            </div>
          </section>`;
          })
          .join("")}
      </div>

      <section class="section" id="grants" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <div>
            <h2 class="section-title">${labels.pi}</h2>
            <div class="section-sub" style="margin-top:0.18rem;">${labels.piSub}</div>
          </div>
          ${
            r.grantsPI.length > 4
              ? `<button class="section-more-btn" id="openPiGrantsModalBtn" type="button">${labels.moreBtn}</button>`
              : ""
          }
        </div>
        <div class="grant-list">
          ${r.grantsPI.slice(0, 4).map(renderGrantItem).join("")}
        </div>
      </section>

      <section class="section">
        <div class="section-header">
          <h2 class="section-title">${labels.collab}</h2>
          <span class="section-sub">${labels.collabSub}</span>
        </div>
        <div class="grant-list">
          ${r.grantsCollab.map(renderGrantItem).join("")}
        </div>
      </section>

      ${
        (r.grantsTeaching || []).length
          ? `<section class="section" id="teaching-grants" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <h2 class="section-title">${labels.teachingGrants}</h2>
          <span class="section-sub">${labels.teachingGrantsSub}</span>
        </div>
        <div class="grant-list">
          ${r.grantsTeaching.map(renderGrantItem).join("")}
        </div>
      </section>`
          : ""
      }

      ${
        r.mediaCredits
          ? `<section class="section" style="padding-top:0.4rem;">
        <details class="media-credits" id="media-credits" style="scroll-margin-top:5rem;">
          <summary>${t(r.mediaCredits.summary)}</summary>
          <div class="media-credits-body">
            <p class="media-credits-note">${t(r.mediaCredits.note)}</p>
            <div class="credits-table-wrap">
              <table class="credits-table">
                <thead>
                  <tr>
                    <th>${currentLang === "zh" ? "位置" : "Panel"}</th>
                    <th>${currentLang === "zh" ? "拍摄内容" : "Subject"}</th>
                    <th>${currentLang === "zh" ? "摄影署名" : "Photographer"}</th>
                    <th>${currentLang === "zh" ? "原图出处" : "Source"}</th>
                    <th>${currentLang === "zh" ? "许可协议" : "License"}</th>
                  </tr>
                </thead>
                <tbody>
                  ${r.mediaCredits.photos
                    .map(
                      (ph) => `
                    <tr>
                      <td class="mono-cell">${ph.panel}</td>
                      <td>${t(ph.subject)}</td>
                      <td>${ph.author}</td>
                      <td><a href="${escapeAttr(ph.sourceUrl)}" target="_blank" rel="noopener">${ph.sourceTitle} ↗</a></td>
                      <td><a href="${escapeAttr(ph.licenseUrl)}" target="_blank" rel="noopener">${ph.license}</a> · ${t(ph.changes)}</td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>
          </div>
        </details>
      </section>`
          : ""
      }
    `;

    bindZoomables(root);
    bindBibtexButtons(root, archiveMap);

    const openPiGrantsBtn = document.getElementById("openPiGrantsModalBtn");
    if (openPiGrantsBtn) {
      openPiGrantsBtn.addEventListener("click", () => {
        openAcademicModal({
          title: labels.piModalTitle,
          subtitle: labels.piSub,
          wide: true,
          triggerEl: openPiGrantsBtn,
          bodyHtml: `<div class="grant-list">${r.grantsPI.map(renderGrantItem).join("")}</div>`
        });
      });
    }

    root.querySelectorAll("video.slow-mp4").forEach((v) => {
      const applySlow = () => {
        v.playbackRate = 0.55;
      };
      applySlow();
      v.addEventListener("loadedmetadata", applySlow);
      v.addEventListener("play", applySlow);
    });

    root.querySelectorAll(".bento-anim-btn").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const tile = btn.closest(".bento-tile");
        const img = tile ? tile.querySelector("img") : null;
        if (!img) return;
        const paused = btn.getAttribute("data-paused") === "1";
        if (paused) {
          img.src = btn.getAttribute("data-gif-src");
          btn.setAttribute("data-paused", "0");
          btn.textContent = labels.pauseBtn;
        } else {
          img.src = btn.getAttribute("data-poster-src");
          btn.setAttribute("data-paused", "1");
          btn.textContent = labels.playBtn;
        }
        tile.dataset.zoomSrc = img.getAttribute("src");
      });
    });

    root.querySelectorAll(".anim-card-3d").forEach((card) => {
      if (typeof window.mountCityCluster3D === "function") {
        const toggleBtn = card.querySelector('.anim-toggle[data-anim-kind="webgl"]');
        card._city3d = window.mountCityCluster3D(card, {
          paused: prefersReducedMotion,
          onComplete() {
            if (toggleBtn) {
              toggleBtn.setAttribute("data-finished", "1");
              toggleBtn.setAttribute("data-paused", "1");
              toggleBtn.textContent = labels.replayBtn;
            }
          }
        });
      }
    });

    root.querySelectorAll(".anim-toggle[data-anim-kind]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.getAttribute("data-anim-kind");
        const card = btn.closest(".anim-card");
        const isPaused = btn.getAttribute("data-paused") === "1";
        if (kind === "webgl") {
          const ctrl = card && card._city3d;
          if (!ctrl) return;
          if (btn.getAttribute("data-finished") === "1" || ctrl.isFinished()) {
            btn.removeAttribute("data-finished");
            ctrl.replay();
            btn.setAttribute("data-paused", "0");
            btn.textContent = labels.pauseBtn;
            return;
          }
          if (isPaused) {
            ctrl.setPaused(false);
            btn.setAttribute("data-paused", "0");
            btn.textContent = labels.pauseBtn;
          } else {
            ctrl.setPaused(true);
            btn.setAttribute("data-paused", "1");
            btn.textContent = labels.playBtn;
          }
          return;
        }
        const vid = card ? card.querySelector("video") : null;
        if (!vid) return;
        if (isPaused) {
          vid.playbackRate = 0.55;
          vid.play().catch(() => {});
          btn.setAttribute("data-paused", "0");
          btn.textContent = labels.pauseBtn;
        } else {
          vid.pause();
          btn.setAttribute("data-paused", "1");
          btn.textContent = labels.playBtn;
        }
      });
    });
  }

  /* ========================================================================
     Tab 3: Publications Page
       - Symmetric 7x3 = 21-Cover Journal Wall
       - Curated Top-Journal Main List (Zero Passcode!)
       - Popup Modals for `More` on Articles, Data & Code, and Patents/Software
     ======================================================================== */
  function renderPublications(root) {
    const pub = DATA.publications;
    const dc = DATA.dataAndCode;
    const fullPubs = pub.fullArchive || pub.archive;
    const fullArchiveMap = new Map(fullPubs.map((item) => [item.id, item]));
    const params = new URLSearchParams(window.location.search);
    const rawTheme = params.get("theme") || "all";
    const initialTheme = VALID_THEMES.includes(rawTheme) ? rawTheme : "all";

    const labels =
      currentLang === "zh"
        ? {
            chipJournals: "代表性期刊墙",
            chipBooks: "专著与标准",
            chipArticles: "期刊论文目录",
            chipData: "伴随数据与代码",
            chipIp: "专利与软著",
            wallTitle: "代表性发表期刊",
            wallSub: "点击封面访问期刊主页",
            wallHint: "涵盖地球物理、地震工程、岩土力学、地下空间与海洋工程等领域代表性SCI期刊",
            coverVisit: "期刊主页",
            clearJournal: "清除期刊筛选×",
            books: "学术专著与参编标准",
            booksSub: "学术专著与行业标准",
            articles: "学术论文目录",
            byYear: "按年份",
            byTheme: "按方向",
            allThemes: "全部方向",
            tGm: "方向一·跨尺度波动与地震动",
            tSite: "方向二·复杂地质与岩土震害",
            tSsi: "方向三·陆地地下与海洋工程",
            rAll: "全部作者身份（90+）",
            rFirst: "一作/通讯*（46）",
            rSecond: "导师一作·本人第二作者（16）",
            rCo: "合作发表（35）",
            langEnOnly: "仅英文期刊（60+）",
            langAll95: "包含中文期刊论文（90+）",
            searchPlaceholder: "搜索论文题目、期刊或合作者...",
            moreBtn: "更多",
            fullPubsModalTitle: "完整学术论文目录",
            fullPubsModalSub: "支持按作者身份与关键词检索 · 点击“引用”可复制多格式引文或导出BibTeX / EndNote / RIS（*通讯作者）",
            dataTitle: "论文伴随数据与可复现代码",
            dataModalTitle: "论文伴随数据与可复现代码清单",
            reqBtn: "邮件申请获取",
            ip: "授权专利与软件著作权",
            ipSub: "美国发明专利1件·中国授权专利14件·软件著作权8项",
            ipModalTitle: "授权专利与计算机软件著作权清单（23项）"
          }
        : {
            chipJournals: "Selected Journals",
            chipBooks: "Monograph & Standard",
            chipArticles: "Journal Articles",
            chipData: "Data & Code",
            chipIp: "Patents & Software",
            wallTitle: "Selected Journals",
            wallSub: "Click a cover to visit the journal homepage",
            wallHint: "Representative SCI journals across geophysics, earthquake engineering, geomechanics, underground space, and ocean engineering",
            coverVisit: "Journal homepage",
            clearJournal: "Clear journal filter ×",
            books: "Monograph & Technical Standard",
            booksSub: "Academic Book & Industry Standard",
            articles: "Peer-Reviewed Journal Articles",
            byYear: "By Year",
            byTheme: "By Theme",
            allThemes: "All Themes",
            tGm: "Theme I · Wave & Ground Motion",
            tSite: "Theme II · Geo-Environments & Hazards",
            tSsi: "Theme III · Onshore–Offshore Infrastructure",
            rAll: "All Roles (90+)",
            rFirst: "First / Corr.* (46)",
            rSecond: "Second Author (Advisor First, 16)",
            rCo: "Co-Authored (35)",
            langEnOnly: "English Venues Only (60+)",
            langAll95: "Include Chinese-Journal Articles (90+)",
            searchPlaceholder: "Search title, journal, or author...",
            moreBtn: "More",
            fullPubsModalTitle: "Complete Peer-Reviewed Bibliography",
            fullPubsModalSub: "Filter by author role or keyword · Click 'Cite' for formatted references or BibTeX / EndNote / RIS export (* corresponding author)",
            dataTitle: "Companion Datasets & Reproducible Code",
            dataModalTitle: "Companion Datasets & Reproducible Code Packages",
            reqBtn: "Request via Email",
            ip: "Patents & Simulation Software",
            ipSub: "1 US Patent · 14 Granted CN Patents · 8 Software Copyrights",
            ipModalTitle: "Patents & Registered Simulation Software (23 Items)"
          };

    const renderDataItemHtml = (pkg) => `
      <div class="data-clean-item" id="${escapeAttr(pkg.slug)}">
        <div class="data-clean-main">
          <div class="data-clean-title">${t(pkg.title)}</div>
          <div class="data-clean-cite">${t(pkg.citation)}</div>
        </div>
        <a class="req-email-btn" href="mailto:${CFG.links.email}?subject=${encodeURIComponent(
          (currentLang === "zh" ? "申请论文伴随数据/代码: " : "Dataset/Code Request: ") + (pkg.title.en || pkg.slug)
        )}">${labels.reqBtn}</a>
      </div>
    `;

    const featuredDataPkgs = dc ? (dc.packages || []).filter((pkg) => pkg.featured) : [];
    const hasMoreData = dc && (dc.packages || []).length > featuredDataPkgs.length;
    const dataSectionHtml = dc
      ? `
      <section class="section" id="data" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <h2 class="section-title">${labels.dataTitle}</h2>
          ${
            hasMoreData
              ? `<button class="section-more-btn" id="openDataModalBtn" type="button">${labels.moreBtn}</button>`
              : ""
          }
        </div>
        <div class="data-clean-list">
          ${featuredDataPkgs.map(renderDataItemHtml).join("")}
        </div>
      </section>`
      : "";

    const books = pub.monographs.filter((entry) => entry.book).map((entry) => entry.book);
    const coverBook = books[0];
    const featuredIpItems = (pub.patentsAndSoftware || []).filter((ip) => ip.featured);
    const hasMoreIp = (pub.patentsAndSoftware || []).length > featuredIpItems.length;

    root.innerHTML = `
      <div class="page-intro">
        <p class="page-eyebrow">${t(pub.intro.eyebrow)}</p>
        <h1 class="page-title">${t(pub.intro.title)}</h1>
        <p class="page-lead">${t(pub.intro.lead)}</p>
      </div>

      <div class="anchor-nav">
        <a class="anchor-chip" href="#journalsSection">${labels.chipJournals}</a>
        <a class="anchor-chip" href="#booksSection">${labels.chipBooks}</a>
        <a class="anchor-chip" href="#articlesSection">${labels.chipArticles}</a>
        <a class="anchor-chip" href="#data"><strong>${labels.chipData}</strong></a>
        <a class="anchor-chip" href="#ipSection">${labels.chipIp}</a>
      </div>

      <section id="journalsSection" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <h2 class="section-title">${labels.wallTitle}</h2>
        </div>
        <div class="cover-wall-plate">
          <div class="cover-wall-grid" id="coverWallGrid">
            ${pub.journalWall
              .map(
                (j) => `
              <a class="journal-cover-btn is-link" href="${escapeAttr(j.url || "#")}" target="_blank" rel="noopener noreferrer"
                 title="${escapeAttr(j.name)} · ${escapeAttr(labels.coverVisit)}" aria-label="${escapeAttr(j.name)} (${escapeAttr(labels.coverVisit)})">
                <img src="${escapeAttr(j.img)}" alt="${escapeAttr(j.name)}" loading="lazy" />
                <span class="cover-tooltip">${j.name}<span class="cover-tooltip-go">${labels.coverVisit} ↗</span></span>
              </a>`
              )
              .join("")}
          </div>
          <div class="cover-wall-footer">
            <span id="wallStatusText">${labels.wallHint}</span>
            <button class="clear-journal-btn" id="clearJournalBtnTop" type="button" style="display:none;">${labels.clearJournal}</button>
          </div>
        </div>
      </section>

      <section class="section" id="booksSection" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <h2 class="section-title">${labels.books}</h2>
          <span class="section-sub">${labels.booksSub}</span>
        </div>
        <div class="monograph-showcase">
          ${coverBook ? `<a class="book-cover-wrap" href="${escapeAttr(coverBook.url)}" target="_blank" rel="noopener noreferrer">
            <img src="${escapeAttr(pub.monographCover)}" alt="${escapeAttr(t(coverBook.title))}" />
          </a>` : `<div class="book-cover-wrap"><img src="${escapeAttr(pub.monographCover)}" alt="Monograph Cover" /></div>`}
          <ul class="compact-list">
            ${pub.monographs
              .map(
                (m) => `
              <li class="compact-item">
                <span class="compact-year">${t(m.year)}</span>
                <span class="compact-body">${m.book ? bookEntryHtml(m.book) : t(m)}</span>
              </li>`
              )
              .join("")}
          </ul>
        </div>
      </section>

      <section class="section" id="articlesSection" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <div>
            <h2 class="section-title">${labels.articles}</h2>
            <div class="archive-status-wrap" style="margin-top:0.18rem;">
              <span class="section-sub" id="archiveCount"></span>
              <button class="clear-journal-btn" id="clearJournalBtnInline" type="button" style="display:none;"></button>
            </div>
          </div>
          <button class="section-more-btn" id="openFullPubsHeaderBtn" type="button">${labels.moreBtn}</button>
        </div>

        <div class="filter-bar">
          <div class="filter-group">
            <div class="view-switch">
              <button class="view-btn ${initialTheme !== "all" ? "" : "active"}" id="viewByYear" type="button">${labels.byYear}</button>
              <button class="view-btn ${initialTheme !== "all" ? "active" : ""}" id="viewByTheme" type="button">${labels.byTheme}</button>
            </div>
            <button class="filter-pill ${initialTheme === "all" ? "active" : ""}" data-theme="all" type="button">${labels.allThemes}</button>
            <button class="filter-pill ${initialTheme === "gm" ? "active" : ""}" data-theme="gm" type="button">${labels.tGm}</button>
            <button class="filter-pill ${initialTheme === "site" ? "active" : ""}" data-theme="site" type="button">${labels.tSite}</button>
            <button class="filter-pill ${initialTheme === "ssi" ? "active" : ""}" data-theme="ssi" type="button">${labels.tSsi}</button>
          </div>
          <input class="search-input" id="pubSearch" type="search" placeholder="${escapeAttr(labels.searchPlaceholder)}" />
        </div>

        <div id="archiveContainer"></div>
      </section>

      ${dataSectionHtml}

      <section class="section" id="ipSection" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <div>
            <h2 class="section-title">${labels.ip}</h2>
            <div class="section-sub" style="margin-top:0.18rem;">${labels.ipSub}</div>
          </div>
          ${
            hasMoreIp
              ? `<button class="section-more-btn" id="openIpModalBtn" type="button">${labels.moreBtn}</button>`
              : ""
          }
        </div>
        <div class="grant-list">
          ${featuredIpItems
            .map(
              (ip) => `
            <div class="grant-item ip-item">
              <div class="grant-period">${ip.code}</div>
              <div class="compact-body">${t(ip)}</div>
            </div>`
            )
            .join("")}
        </div>
      </section>
    `;

    bindBibtexButtons(root.querySelector("#booksSection"), new Map(books.map((book) => [book.id, book])));
    let groupMode = initialTheme !== "all" ? "theme" : "year";
    let activeTheme = initialTheme;
    let activeJournal = "";
    let query = "";

    const wallStatusText = document.getElementById("wallStatusText");
    const clearBtnTop = document.getElementById("clearJournalBtnTop");
    const clearBtnInline = document.getElementById("clearJournalBtnInline");

    // Popup Modal 2: Complete 95-Paper Bibliography (`More` on `#articlesSection` or any year/theme heading)
    function openFullPubsModal(opts) {
      let mRole = "all";
      let mTheme = (opts && opts.theme && opts.theme !== "all") ? opts.theme : "all";
      let mQuery = "";
      let mIncludeCn = currentLang === "zh";

      const toolbarHtml = `
        <div class="modal-filter-row">
          <div class="modal-pill-group">
            <button class="filter-pill active" data-mrole="all" type="button">${labels.rAll}</button>
            <button class="filter-pill" data-mrole="first_corr" type="button">${labels.rFirst}</button>
            <button class="filter-pill" data-mrole="second" type="button">${labels.rSecond}</button>
            <button class="filter-pill" data-mrole="coauthor" type="button">${labels.rCo}</button>
            ${
              currentLang === "en"
                ? `<button class="filter-pill" id="modalCnToggle" type="button">${labels.langAll95}</button>`
                : ""
            }
          </div>
          <input class="search-input modal-search-input" id="modalPubSearch" type="search" placeholder="${escapeAttr(labels.searchPlaceholder)}" />
        </div>
      `;

      openAcademicModal({
        title: labels.fullPubsModalTitle,
        subtitle: labels.fullPubsModalSub,
        toolbarHtml: toolbarHtml,
        wide: true,
        triggerEl: opts && opts.triggerEl,
        bodyHtml: `<div id="modalPubListRoot"></div>`,
        onMount: (mdEl, bodyEl) => {
          const listRoot = document.getElementById("modalPubListRoot");
          const searchInp = document.getElementById("modalPubSearch");
          const cnToggle = document.getElementById("modalCnToggle");

          const renderModalList = () => {
            const base = currentLang === "en" && !mIncludeCn
              ? fullPubs.filter((x) => x.lang !== "zh")
              : fullPubs;

            const filtered = base.filter((it) => {
              const okRole = mRole === "all" || it.role === mRole;
              const okTheme = mTheme === "all" || it.theme === mTheme;
              const hay = `${it.title} ${it.authors} ${it.venue} ${it.year}`.toLowerCase();
              const okQuery = !mQuery || hay.includes(mQuery);
              return okRole && okTheme && okQuery;
            });

            if (!filtered.length) {
              listRoot.innerHTML = `<p style="color:var(--fg-subtle);font-size:0.9rem;">${
                currentLang === "zh" ? "当前筛选条件下暂无匹配论文。" : "No matching articles found."
              }</p>`;
              return;
            }

            const yGroups = new Map();
            filtered.forEach((it) => {
              const yk = it.year <= 2020 ? (currentLang === "zh" ? "2020及更早" : "2020 & Earlier") : String(it.year);
              if (!yGroups.has(yk)) yGroups.set(yk, []);
              yGroups.get(yk).push(it);
            });

            listRoot.innerHTML = Array.from(yGroups.entries())
              .map(
                ([yk, arr]) => `
                <div class="pub-group modal-pub-group" data-modal-group="${escapeAttr(yk)}">
                  <h4 class="pub-group-heading"><span>${yk}</span><span class="modal-group-count">${arr.length}</span></h4>
                  <ol class="archive-list">
                    ${arr.map((paper) => renderArticleItemHtml(paper)).join("")}
                  </ol>
                </div>`
              )
              .join("");

            bindBibtexButtons(listRoot, fullArchiveMap);
          };

          renderModalList();

          mdEl.querySelectorAll("[data-mrole]").forEach((pill) => {
            pill.addEventListener("click", () => {
              mdEl.querySelectorAll("[data-mrole]").forEach((p) => p.classList.remove("active"));
              pill.classList.add("active");
              mRole = pill.getAttribute("data-mrole");
              renderModalList();
            });
          });

          if (cnToggle) {
            cnToggle.addEventListener("click", () => {
              mIncludeCn = !mIncludeCn;
              cnToggle.classList.toggle("active", mIncludeCn);
              cnToggle.textContent = mIncludeCn ? labels.langEnOnly : labels.langAll95;
              renderModalList();
            });
          }

          if (searchInp) {
            searchInp.addEventListener("input", (e) => {
              mQuery = e.target.value.trim().toLowerCase();
              renderModalList();
            });
          }

          if (opts && opts.focusGroup) {
            const targetGrp = Array.from(bodyEl.querySelectorAll("[data-modal-group]")).find(
              (el) => el.getAttribute("data-modal-group") === opts.focusGroup
            );
            if (targetGrp) {
              setTimeout(() => {
                targetGrp.scrollIntoView({ behavior: "smooth", block: "start" });
              }, 60);
            }
          }
        }
      });
    }

    // Popup Modal 3: Complete Companion Datasets & Reproducible Code (`More` on `#data`)
    function openFullDataModal(triggerEl) {
      if (!dc || !dc.packages) return;
      openAcademicModal({
        title: labels.dataModalTitle,
        wide: true,
        triggerEl: triggerEl,
        bodyHtml: `
          <div class="data-clean-list">
            ${dc.packages.map(renderDataItemHtml).join("")}
          </div>
        `
      });
    }

    // Popup Modal 4: Complete 23 Patents & Software Copyrights (`More` on `#ipSection`)
    function openFullIpModal(triggerEl) {
      openAcademicModal({
        title: labels.ipModalTitle,
        subtitle: labels.ipSub,
        wide: true,
        triggerEl: triggerEl,
        bodyHtml: `
          <div class="grant-list">
            ${(pub.patentsAndSoftware || [])
              .map(
                (ip) => `
              <div class="grant-item ip-item">
                <div class="grant-period">${ip.code}</div>
                <div class="compact-body">${t(ip)}</div>
              </div>`
              )
              .join("")}
          </div>
        `
      });
    }

    function syncJournalChips() {
      if (activeJournal) {
        wallStatusText.innerHTML =
          currentLang === "zh"
            ? `当前筛选期刊：<strong>${escapeAttr(activeJournal)}</strong>`
            : `Filtered by journal: <strong>${escapeAttr(activeJournal)}</strong>`;
        clearBtnTop.style.display = "inline-block";
        clearBtnInline.style.display = "inline-block";
        clearBtnInline.textContent = `${activeJournal} ×`;
      } else {
        wallStatusText.textContent = labels.wallHint;
        clearBtnTop.style.display = "none";
        clearBtnInline.style.display = "none";
      }
    }

    function clearJournalFilter() {
      activeJournal = "";
      root.querySelectorAll(".journal-cover-btn").forEach((b) => b.classList.remove("selected"));
      syncJournalChips();
      updateArchive();
    }

    function getMainSourceList() {
      // When filtering by a specific journal cover or search query, search across all eligible papers!
      if (activeJournal || query) {
        return currentLang === "en" ? fullPubs.filter((x) => x.lang !== "zh") : fullPubs;
      }
      return pub.archive;
    }

    function updateArchive() {
      const sourceList = getMainSourceList();
      const filtered = sourceList.filter((item) => {
        const matchTheme = activeTheme === "all" || item.theme === activeTheme;
        const matchJournal = !activeJournal || item.venue.toLowerCase().includes(activeJournal.toLowerCase());
        const hay = `${item.title} ${item.authors} ${item.venue} ${item.year}`.toLowerCase();
        const matchQuery = !query || hay.includes(query);
        return matchTheme && matchJournal && matchQuery;
      });

      const countEl = document.getElementById("archiveCount");
      countEl.textContent =
        currentLang === "zh"
          ? "代表性期刊论文（*为通讯作者；点击右上角“更多”查看全部90+篇）"
          : "Selected journal articles (* corresponding author; click 'More' for the full 90+ bibliography)";

      const groups = new Map();
      if (groupMode === "theme") {
        const tNames = pub.themeNames[currentLang] || pub.themeNames.en;
        VALID_THEMES.forEach((tk) => {
          const sub = filtered.filter((x) => x.theme === tk);
          if (sub.length) groups.set(tNames[tk], { items: sub, themeKey: tk, yearKey: "" });
        });
      } else {
        filtered.forEach((item) => {
          const yKey = item.year <= 2020 ? (currentLang === "zh" ? "2020及更早" : "2020 & Earlier") : String(item.year);
          if (!groups.has(yKey)) groups.set(yKey, { items: [], themeKey: "all", yearKey: yKey });
          groups.get(yKey).items.push(item);
        });
      }

      const container = document.getElementById("archiveContainer");
      if (filtered.length === 0) {
        container.innerHTML = `<p style="color:var(--fg-subtle);font-size:0.92rem;">${
          currentLang === "zh" ? "当前筛选条件下暂无匹配论文。" : "No matching articles in the current subset."
        }</p>`;
        return;
      }

      container.innerHTML = Array.from(groups.entries())
        .map(
          ([gTitle, meta]) => `
          <div class="pub-group">
            <h3 class="pub-group-heading">
              <span>${gTitle}</span>
              <button class="pub-group-more" type="button"
                      data-open-pubs-year="${escapeAttr(meta.yearKey)}"
                      data-open-pubs-theme="${escapeAttr(meta.themeKey)}">${labels.moreBtn}</button>
            </h3>
            <ol class="archive-list">
              ${meta.items.map((paper) => renderArticleItemHtml(paper)).join("")}
            </ol>
          </div>`
        )
        .join("");

      bindBibtexButtons(container, fullArchiveMap);
      container.querySelectorAll("[data-open-pubs-year]").forEach((btn) => {
        btn.addEventListener("click", () => {
          openFullPubsModal({
            focusGroup: btn.getAttribute("data-open-pubs-year") || "",
            theme: btn.getAttribute("data-open-pubs-theme") || "all",
            triggerEl: btn
          });
        });
      });
    }

    clearBtnTop.addEventListener("click", clearJournalFilter);
    clearBtnInline.addEventListener("click", clearJournalFilter);

    const btnYear = document.getElementById("viewByYear");
    const btnTheme = document.getElementById("viewByTheme");
    btnYear.addEventListener("click", () => {
      groupMode = "year";
      btnYear.classList.add("active");
      btnTheme.classList.remove("active");
      updateArchive();
    });
    btnTheme.addEventListener("click", () => {
      groupMode = "theme";
      btnTheme.classList.add("active");
      btnYear.classList.remove("active");
      updateArchive();
    });

    root.querySelectorAll("[data-theme]").forEach((pill) => {
      pill.addEventListener("click", () => {
        root.querySelectorAll("[data-theme]").forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        activeTheme = pill.getAttribute("data-theme");
        updateArchive();
      });
    });

    document.getElementById("pubSearch").addEventListener("input", (e) => {
      query = e.target.value.trim().toLowerCase();
      updateArchive();
    });

    const fullHeaderBtn = document.getElementById("openFullPubsHeaderBtn");
    if (fullHeaderBtn) {
      fullHeaderBtn.addEventListener("click", () => openFullPubsModal({ triggerEl: fullHeaderBtn }));
    }
    const openDataBtn = document.getElementById("openDataModalBtn");
    if (openDataBtn) {
      openDataBtn.addEventListener("click", () => openFullDataModal(openDataBtn));
    }
    const openIpBtn = document.getElementById("openIpModalBtn");
    if (openIpBtn) {
      openIpBtn.addEventListener("click", () => openFullIpModal(openIpBtn));
    }

    syncJournalChips();
    updateArchive();
  }

  /* ========================================================================
     Tab 4: Openings Page (`opportunities.html`)
     ======================================================================== */
  function renderOpportunities(root) {
    const opp = DATA.opportunities;
    const colon = currentLang === "zh" ? "：" : ": ";
    const labels =
      currentLang === "zh"
        ? {
            tracks: "招收与指导方向",
            tracksSub: "研究生培养与跨学科本科生科研训练",
            mentoring: "研究生指导",
            awards: "指导学生获奖与育人成果",
            awardsSub: "竞赛获奖、优秀论文与深造去向",
            moreStudents: "更多",
            mentoringSub: "点击条目展开课题成果",
            jointPapers: "代表成果",
            teaching: "本科与研究生教学与指导",
            teachingSub: "课程教学、班主任与大创指导",
            contact: "联系方式与办公地点",
            contactSub: "欢迎邮件交流",
            emailLbl: "电子邮箱",
            addrLbl: "办公地址",
            affilLbl: "所属单位"
          }
        : {
            tracks: "Research & Mentorship Tracks",
            tracksSub: "Graduate Research & Undergraduate Projects",
            mentoring: "Graduate Mentoring",
            awards: "Mentorship & Student Achievements",
            awardsSub: "Awards, Theses & Student Placements",
            moreStudents: "More",
            mentoringSub: "Click a student to view joint outcomes",
            jointPapers: "Selected Work",
            teaching: "Teaching & Academic Advising",
            teachingSub: "Courses & Advising",
            contact: "Contact & Office",
            contactSub: "Direct Academic Inquiries",
            emailLbl: "Email",
            addrLbl: "Office",
            affilLbl: "Affiliation"
          };

    const mentoring = opp.studentMentoring;
    const papers = new Map(DATA.publications.fullArchive.map((paper) => [paper.id, paper]));
    function studentRow(student) {
      const publications = student.pubIds.map((id) => papers.get(id));
      return `<li><details class="mentee-entry">
        <summary class="mentee-row">
          <span class="mentee-person"><strong>${escapeAttr(t(student.name))}</strong><small>${escapeAttr(t(student.stage))}</small></span>
          <span class="mentee-direction">${escapeAttr(t(student.topic))}</span>
          <span class="mentee-toggle">${labels.jointPapers}</span>
        </summary>
        <ol class="archive-list">${publications.map((paper) => renderArticleItemHtml(paper, student)).join("")}</ol>
      </details></li>`;
    }

    root.innerHTML = `
      <div class="page-intro">
        <h1 class="page-title">${t(opp.intro.title)}</h1>
        <p class="page-lead">${t(opp.intro.lead)}</p>
      </div>

      ${renderWishBoardHtml("openings")}

      <div class="callout-banner">
        <h2 class="callout-title">${t(opp.callout.title)}</h2>
        <p class="callout-text">${t(opp.callout.text)}</p>
      </div>

      <section>
        <div class="section-header">
          <h2 class="section-title">${labels.tracks}</h2>
          <span class="section-sub">${labels.tracksSub}</span>
        </div>
        <div class="track-grid">
          ${opp.tracks
            .map(
              (tr) => `
            <div class="track-card">
              <h3>${t(tr.title)}</h3>
              <p>${t(tr.desc)}</p>
              <ul class="bullet-list">
                ${(tr.bullets[currentLang] || tr.bullets.en).map((b) => `<li>${b}</li>`).join("")}
              </ul>
            </div>`
            )
            .join("")}
        </div>
      </section>

      <section class="section" id="mentoring">
        <div class="section-header">
          <h2 class="section-title">${labels.mentoring}</h2>
          <span class="section-sub">${labels.mentoringSub}</span>
        </div>
        <ul class="mentee-list">${mentoring.students.map(studentRow).join("")}</ul>
        <button class="section-more-btn mentee-more" type="button" disabled>${labels.moreStudents}</button>
      </section>

      <section class="section" id="mentoring-awards">
        <div class="section-header">
          <h2 class="section-title">${labels.awards}</h2>
          <span class="section-sub">${labels.awardsSub}</span>
        </div>
        <ul class="compact-list">
          ${(opp.mentoringHighlights || mentoring.graduateAwards || []).map((award) => `
            <li class="compact-item">
              <span class="compact-year">${escapeAttr(t(award.year))}</span>
              <span class="compact-body">${t(award)}</span>
            </li>`).join("")}
        </ul>
      </section>

      <div class="two-col-section">
        <section>
          <div class="section-header">
            <h2 class="section-title">${labels.teaching}</h2>
            <span class="section-sub">${labels.teachingSub}</span>
          </div>
          <div class="service-card">
            <p class="service-text">${t(opp.teachingSummary)}</p>
          </div>
        </section>

        <section>
          <div class="section-header">
            <h2 class="section-title">${labels.contact}</h2>
            <span class="section-sub">${labels.contactSub}</span>
          </div>
          <div class="service-card">
            <p class="service-text" style="margin-bottom:0.45rem;">
              <strong>${labels.emailLbl}${colon}</strong><a class="editorial-link" href="mailto:${CFG.links.email}">${CFG.links.email}</a>
            </p>
            <p class="service-text" style="margin-bottom:0.45rem;">
              <strong>${labels.addrLbl}${colon}</strong>${t(DATA.profile.office)}
            </p>
            <p class="service-text">
              <strong>${labels.affilLbl}${colon}</strong>${t(DATA.profile.affiliation)}
            </p>
          </div>
        </section>
      </div>
    `;
    bindBibtexButtons(root.querySelector("#mentoring"), papers);
    wireWishBoardContainer(root);
  }

  /* ========================================================================
     Tab 5: Resources (`resources.html`) — Web Calculators · Benchmarks · Journal Tiers · Portals
     ======================================================================== */
  function loadSeismicTools(cb) {
    if (window.SEISMIC_TOOLS) return cb(window.SEISMIC_TOOLS);
    const sc = document.createElement("script");
    sc.src = "assets/js/seismic-tools.js?v=20261228d";
    sc.onload = () => cb(window.SEISMIC_TOOLS);
    sc.onerror = () => cb(null);
    document.head.appendChild(sc);
  }

  const JOURNAL_API_BASE = "https://api.mengtaowu.com";
  let _journalMetaCache = null;
  let _journalCuratedCache = {};

  function loadJournalMeta(cb) {
    if (_journalMetaCache) return cb(_journalMetaCache);
    fetch(`${JOURNAL_API_BASE}/meta`, { method: "GET", mode: "cors" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        _journalMetaCache = d;
        cb(d);
      })
      .catch(() => cb(null));
  }

  function loadJournalCurated(kind, cb) {
    if (_journalCuratedCache[kind]) return cb(_journalCuratedCache[kind]);
    fetch(`${JOURNAL_API_BASE}/curated?kind=${encodeURIComponent(kind)}`, { method: "GET", mode: "cors" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        _journalCuratedCache[kind] = d;
        cb(d);
      })
      .catch(() => cb(null));
  }

  function stripHtmlTags(htmlStr) {
    return String(htmlStr || "")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .trim();
  }

  function renderJournals(root) {
    const isZh = currentLang === "zh";
    const dc = DATA.dataAndCode || { communityPortals: [] };
    const portals = dc.communityPortals || [];

    const L = isZh
      ? {
          eyebrow: "期刊分区检索、自主开发计算工具与学术导航",
          title: "科研资源",
          lead: "本栏目提供：覆盖9,185种科技期刊的中科院、新锐、JCR分区与川大分级检索；课题组自主开发的9项地震工程、波动力学、多尺度建模与风电结构在线计算工具（含实时动力演示与原始数据下载）；以及全球强震动数据库、经典开源程序与风电、人工智能防灾资源导航。",
          chipTier: "期刊分区与分级检索",
          chipCalc: "自主开发在线工具",
          chipPortals: "数据库与开源程序导航",
          calcTitle: "地震工程、波动力学与风电结构在线计算工具（自主开发）",
          calcBadge: "SELF-DEVELOPED",
          calcSub: '9项工具均在浏览器本地运行并支持导出原始数据，涵盖反应谱与调幅、多格式强震动互转与滤波旋转、Ricker子波生成、规范设计谱、一维场地传递函数、风机SSI与1P/3P共振、震源沙滩球、FK/谱元/有限元多坐标系转换，以及弹性波模量、阻尼Q/αβ与网格边界（工具集不定期持续更新；如有新工具或功能需求，欢迎<a class="editorial-link" href="opportunities.html?lang=zh#privateNote">点此给我私密留言 →</a>）',
          portalsTitle: "强震动数据库、经典开源程序与风电/AI防灾导航",
          portalsSub: "涵盖全球强震动数据库、朱露培教授gCAP反演程序包、H.-H. Tsang教授国际岩土隔震网络（GSI）、NREL风电基准模型、物理引导AI及Seismo-Learn开源手册",
          fieldRow: "按领域快捷浏览",
          fieldLink: "地震、土木、力学与水利相关期刊分级",
          fieldSub: (n, m) => `川大分级期刊${n}本（按B→C→D→E排列）· 另附相关中文EI源刊${m}本（川大不分级）`,
          fieldTh: ["期刊", "中科院2025", "新锐2026", "JCR 2025"],
          cnEiTitle: "附：相关中文EI收录源刊（川大不分级）",
          cnEiBadge: "中文EI",
          cnEiNote: "说明：四川大学高质量科技期刊分级参考方案（A–E）主要针对SCI/SSCI国际期刊及少数指定国内领军/重点中文期刊（如上方已列出的《工程科学与技术》[C类]、《中国科学：技术科学/物理学 力学 天文学》[D类]、《建筑结构学报》《水利学报》《力学进展》[E类]，以及地球科学类《地球物理学报》[SCIE/EI，D类]）。其余国内土木、岩土、力学、水利、防灾与交通领域核心中文EI（Compendex）源刊在川大A–E方案中均不单独分级，整理如下供投稿参考。",
          cnEiTh: ["ISSN", "期刊（中英文刊名）", "细分领域", "数据库收录", "川大分级"],
          cnEiStatus: "川大不分级",
          aiLink: "计算机与人工智能相关期刊会议分级",
          aiSub: (n, m) => `期刊${n}本（按川大分级B→E）·CCF推荐会议${m}个`,
          aiTh: ["期刊", "CCF", "中科院2025", "JCR 2025"],
          aiJ: "期刊",
          aiC: "CCF推荐国际学术会议",
          aiCTh: ["会议", "全称", "方向", "川大认定（主会长文）"],
          aiNote: "按川大方案：CCF-A主会长文对应B类，CCF-A主会短文与CCF-B主会长文对应C类。CCF目录为2026版。",
          ccfEq: (c) => (c === "A" ? "B类" : "C类"),
          defSummary: "查看四川大学期刊分级定义（A–E）与数据来源说明",
          qTitle: "中科院 · 新锐 · JCR期刊分区与川大分级检索",
          qSub: "9,185本期刊 · 中科院2025 / 新锐2026 / JCR 2025分区 × 川大A–E分级",
          casRuleNote: "认定说明：四川大学现行期刊分级目录仍沿用2022年修订版《高质量科技期刊及学术会议分级参考方案（暂行）》；自2025年起，相关评审与考核按就高原则执行，中科院期刊分区（升级版）大类1区、2区期刊分别按川大B类、C类期刊认定。",
          ph: "输入刊名、简称或ISSN，例如Engineering Geology或0013-7952",
          searchTag: "期刊检索",
          kbdHint: "按/键快速定位搜索框",
          allTiers: "全部川大分级",
          allCats: "全部学科大类",
          jcrAny: "JCR分区不限",
          casAny: "中科院分区不限",
          xrAny: "新锐分区不限",
          zone: (n) => `${n}区`,
          th: ["ISSN", "期刊", "学科大类", "中科院2025", "新锐2026", "JCR 2025", "川大分级"],
          count: (n, shownN) => (n > shownN ? `共匹配${n.toLocaleString()}本（显示前${shownN}本，请输入关键词精确检索）` : `共${n.toLocaleString()}本期刊`),
          more: "显示更多",
          none: "未找到符合条件的期刊。",
          loading: "正在检索云端期刊库…",
          journals: "本",
          note: "数据来源：四川大学图书馆期刊分级查询系统（《高质量科技期刊及学术会议分级参考方案（暂行）》2022年6月修订版目录，现仍沿用；自2025年起相关评审按就高原则将中科院升级版大类1区、2区期刊分别按川大B类、C类认定）；中科院分区为2025年升级版大类分区（含Top期刊标记），新锐分区为2026年版大类分区，JCR影响因子与分区为2025年版（多类别取最优分区），均按ISSN关联，整理自开源数据集hitfyd/ShowJCR（GPL-3.0）。仅供参考，以各官方查询系统为准。",
          defs: [
            ["A", "业界公认的具有特别重大影响力的国际顶级期刊，如Science、Nature、Cell（均为正刊）。"],
            ["A-", "业界公认的具有重大影响力的国际顶级期刊，如Nature、Science系列期刊、数学四大期刊等。"],
            ["B", "具有重要影响力的国际顶级期刊，如中科院期刊分区（升级版）大类1区（约学科前5%）期刊；及具有重要国际影响力的国内领军期刊。"],
            ["C", "具有较重要影响力的国际重要期刊，如中科院期刊分区大类2区（约学科前5%–20%）期刊。"],
            ["D", "具有较大影响力的重要期刊，如中科院期刊分区大类3区（约学科前20%–50%）期刊。"],
            ["E", "具有一定国际影响力的重要期刊，如中科院期刊分区大类4区（约学科50%–100%）期刊。"]
          ]
        }
      : {
          eyebrow: "Journal Quartiles, Self-Developed Calculators & Open-Science Portals",
          title: "Resources",
          lead: "Searchable CAS, Xinrui, and JCR quartile & SCU tier query across 9,185 scientific journals, nine self-developed interactive calculators with real-time physics schematics and raw-data export for earthquake, wave-mechanics, multiscale modeling, and wind-turbine engineering, and curated community databases and open-source software portals.",
          chipTier: "Journal Quartiles & Tiers",
          chipCalc: "Self-Developed Calculators",
          chipPortals: "Databases & Open-Source",
          calcTitle: "Self-Developed Earthquake, Wave-Mechanics & Wind-Turbine Calculators",
          calcBadge: "SELF-DEVELOPED",
          calcSub: '9 browser-native engineering solvers with raw CSV/solver export · Response spectra · Multi-format record converter & 3C rotation · Ricker wavelet · GB 50011 / ASCE 7 · 1D site transfer · Wind-turbine SSI · Source beachball · FK/SEM/FEM coordinates · Wave moduli, Q/Rayleigh damping & boundary (Updated periodically — new tool or feature requests are welcome via <a class="editorial-link" href="opportunities.html#privateNote">Private Note →</a>)',
          portalsTitle: "Strong-Motion Databases, Classic Solvers & Wind / AI-for-Hazard Toolkits",
          portalsSub: "Global strong-motion databases, Prof. Lupei Zhu's gCAP packages, Prof. H.-H. Tsang's GSI Global Network, NREL/IEA wind-turbine models, physics-guided AI & Seismo-Learn manuals",
          fieldRow: "Browse by field",
          fieldLink: "Journals in Earthquake, Civil, Mechanics & Hydraulic Engineering",
          fieldSub: (n, m) => `${n} SCU-graded journals (B → C → D → E) · plus ${m} related Chinese EI journals (ungraded in SCU A–E)`,
          fieldTh: ["Journal", "CAS 2025", "Xinrui 2026", "JCR 2025"],
          cnEiTitle: "Appendix: Related Chinese EI Compendex Journals (Ungraded in SCU A–E)",
          cnEiBadge: "CN-EI",
          cnEiNote: "Note: The Sichuan University A–E journal grading scheme primarily covers SCI/SSCI international journals alongside a few designated Chinese journals already listed above (e.g., Advanced Engineering Sciences [Tier C], Scientia Sinica Technologica / Phys. Mech. Astron. [Tier D], Journal of Building Structures, Journal of Hydraulic Engineering, and Advances in Mechanics [Tier E], plus Chinese Journal of Geophysics [SCIE/EI, Tier D]). Other core Chinese EI Compendex source journals in civil, geotechnical, earthquake, mechanics, hydraulic, and transportation engineering are not assigned SCU A–E tiers and are compiled below for reference.",
          cnEiTh: ["ISSN", "Journal (Chinese / English Title)", "Subfield", "Indexing", "SCU Grading"],
          cnEiStatus: "Ungraded (SCU A–E)",
          aiLink: "Journals & Conferences in Computer Science and AI",
          aiSub: (n, m) => `${n} journals (SCU tier B → E) · ${m} CCF-recommended conferences`,
          aiTh: ["Journal", "CCF", "CAS 2025", "JCR 2025"],
          aiJ: "Journals",
          aiC: "CCF-Recommended International Conferences",
          aiCTh: ["Conference", "Full name", "Area", "SCU tier (main-track long paper)"],
          aiNote: "Under the SCU scheme, a CCF-A main-track long paper counts as Tier B; a CCF-A main-track short paper or a CCF-B main-track long paper counts as Tier C. CCF list: 2026 edition.",
          ccfEq: (c) => (c === "A" ? "Tier B" : "Tier C"),
          defSummary: "View SCU Tier Definitions (A–E) & Data Provenance Notes",
          qTitle: "CAS · Xinrui · JCR Journal Quartiles & SCU Tiers Query",
          qSub: "9,185 journals · CAS 2025 / Xinrui 2026 / JCR 2025 quartiles × SCU A–E tiers",
          casRuleNote: "Recognition rule: Sichuan University currently retains its 2022-edition journal grading catalog; starting in 2025, under the higher-tier recognition policy, CAS Upgraded Edition Major-Category Zone 1 and Zone 2 journals are recognized as SCU Tier B and Tier C, respectively.",
          ph: "Title, abbreviation, or ISSN, e.g. Engineering Geology or 0013-7952",
          searchTag: "Search",
          kbdHint: "Press / to jump to the search box",
          allTiers: "All SCU tiers",
          allCats: "All disciplines",
          jcrAny: "Any JCR quartile",
          casAny: "Any CAS zone",
          xrAny: "Any Xinrui zone",
          zone: (n) => `Zone ${n}`,
          th: ["ISSN", "Journal", "Discipline", "CAS 2025", "Xinrui 2026", "JCR 2025", "SCU Tier"],
          count: (n, shownN) => (n > shownN ? `${n.toLocaleString()} matches (showing top ${shownN}; refine query to narrow down)` : `${n.toLocaleString()} journals`),
          more: "Show more",
          none: "No journals match the current query.",
          loading: "Querying cloud journal index…",
          journals: "journals",
          note: "Sources: Sichuan University Library journal grading system (Provisional Reference Scheme for High-Quality Scientific Journals and Academic Conferences, June 2022 catalog still in force; starting in 2025, CAS Upgraded Major-Category Zone 1 and Zone 2 journals are recognized as SCU Tier B and Tier C under the higher-tier rule). CAS zones are the 2025 upgraded-edition major-category zones (with the Top-journal flag), Xinrui zones are the 2026 major-category zones, and JCR impact factors and quartiles are the 2025 edition (best quartile across categories), all joined by ISSN from the open dataset hitfyd/ShowJCR (GPL-3.0). For reference only; the official systems prevail.",
          defs: [
            ["A", "Internationally recognized top journals of exceptional influence, e.g., Science, Nature, and Cell (main journals)."],
            ["A-", "Internationally recognized top journals of major influence, e.g., the Nature and Science families and the four leading mathematics journals."],
            ["B", "Top journals of important influence, e.g., Major-Category Zone 1 of the CAS Upgraded journal ranking (about the top 5% of a field), and leading domestic journals with international impact."],
            ["C", "Important international journals, e.g., CAS Zone 2 (about the top 5%–20%)."],
            ["D", "Journals of considerable influence, e.g., CAS Zone 3 (about the top 20%–50%)."],
            ["E", "Journals with some international influence, e.g., CAS Zone 4 (about 50%–100%)."]
          ]
        };

    root.innerHTML = `
      <div class="page-intro">
        <p class="page-eyebrow">${L.eyebrow}</p>
        <h1 class="page-title">${L.title}</h1>
        <p class="page-lead">${L.lead}</p>
      </div>

      <div class="anchor-nav">
        <a class="anchor-chip" href="#tierQuery"><strong>01 ·</strong> ${L.chipTier}</a>
        <a class="anchor-chip" href="#calculators"><strong>02 ·</strong> ${L.chipCalc}</a>
        <a class="anchor-chip" href="#resources"><strong>03 ·</strong> ${L.chipPortals}</a>
      </div>

      <section id="tierQuery" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <div>
            <h2 class="section-title">${L.qTitle}</h2>
            <div class="section-sub" style="margin-top:0.18rem;">${L.qSub}</div>
          </div>
        </div>
        <div class="field-link-row" style="margin-top:0;">
          <span class="field-link-label">${L.fieldRow}</span>
          <div class="field-links">
            <button class="field-link" id="fieldListBtn" type="button">${L.fieldLink} →</button>
            <button class="field-link" id="aiListBtn" type="button">${L.aiLink} →</button>
          </div>
        </div>
        <p class="tier-note" style="margin:0.55rem 0 0 0;">${L.casRuleNote}</p>
        <label class="tier-searchbox" for="tierSearch" style="margin-top:0.8rem;">
          <svg class="tier-searchbox-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          <span class="tier-searchbox-tag">${L.searchTag}</span>
          <input class="tier-search" id="tierSearch" type="search" autocomplete="off" spellcheck="false" placeholder="${escapeAttr(L.ph)}" />
          <kbd class="tier-searchbox-kbd" title="${escapeAttr(L.kbdHint)}">/</kbd>
        </label>
        <div class="filter-bar tier-pill-bar">
          <div class="filter-group" id="tierPills"></div>
        </div>
        <div class="tier-filter-row">
          <select class="tier-select" id="tierCat" aria-label="${escapeAttr(L.allCats)}"></select>
          <select class="tier-select" id="casSel" aria-label="CAS"></select>
          <select class="tier-select" id="xrSel" aria-label="Xinrui"></select>
          <select class="tier-select" id="jcrSel" aria-label="JCR"></select>
          <span class="section-sub" id="tierCount"></span>
        </div>
        <div class="tier-table-wrap">
          <table class="tier-table">
            <thead><tr>${L.th.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
            <tbody id="tierBody"><tr><td colspan="7" class="tier-empty">…</td></tr></tbody>
          </table>
        </div>
        <div class="tier-more-wrap"><button class="section-more-btn" id="tierMore" type="button" style="display:none;">${L.more}</button></div>

        <details class="tier-defs-collapse" id="tierDefs">
          <summary>${L.defSummary}</summary>
          <div class="tier-defs-body">
            <ul class="compact-list" id="tierDefList">
              ${L.defs.map((d) => `<li class="compact-item"><span class="compact-year">${d[0]}</span><span class="compact-body">${d[1]} <span class="tier-def-count" data-tier="${d[0]}"></span></span></li>`).join("")}
            </ul>
            <p class="tier-note">${L.note}</p>
          </div>
        </details>
      </section>

      <section class="section" id="calculators" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <div>
            <h2 class="section-title">${L.calcTitle}</h2>
            <div class="section-sub" style="margin-top:0.18rem;">${L.calcSub}</div>
          </div>
          <span class="self-dev-pill">${L.calcBadge}</span>
        </div>
        <div class="gh-companion-row">
          <span class="gh-companion-label">${ICONS.github}<span>${isZh ? "配套开源脚本" : "Open-Source Python"}</span></span>
          <div class="gh-companion-pills">
            <a class="gh-code-pill" href="https://github.com/mengtaowu/seismic-design-spectra" target="_blank" rel="noopener noreferrer">${isZh ? "规范反应谱与一维场地" : "Design Spectra & 1D Site"}</a>
            <a class="gh-code-pill" href="https://github.com/mengtaowu/wind-turbine-ssi-impedance" target="_blank" rel="noopener noreferrer">${isZh ? "风电基础阻抗与SSI" : "Wind-Turbine SSI"}</a>
            <a class="gh-code-pill" href="https://github.com/mengtaowu/pile-barrier-bragg-calculator" target="_blank" rel="noopener noreferrer">${isZh ? "周期排桩布拉格带隙" : "Periodic Pile Bandgap"}</a>
            <a class="gh-code-pill" href="https://github.com/mengtaowu" target="_blank" rel="noopener noreferrer">${isZh ? "GitHub主页" : "GitHub Profile"}</a>
          </div>
        </div>
        <div id="seismicToolsMount"></div>
      </section>

      <section class="section" id="resources" style="scroll-margin-top:5rem;">
        <div class="section-header">
          <div>
            <h2 class="section-title">${L.portalsTitle}</h2>
            <div class="section-sub" style="margin-top:0.18rem;">${L.portalsSub}</div>
          </div>
        </div>
        <div class="service-grid portals-grid">
          ${portals
            .map(
              (grp) => `
            <div class="service-card portal-card">
              <div class="service-card-head">
                <div class="service-label">${t(grp.label)}</div>
              </div>
              <ul class="portal-link-list">
                ${(grp.links || [])
                  .map(
                    (lk) => `
                  <li class="portal-link-item">
                    <a class="portal-link-name" href="${escapeAttr(lk.url)}" target="_blank" rel="noopener noreferrer">${escapeAttr(lk.name)} ↗</a>
                    <span class="portal-link-desc">${t(lk.desc)}</span>
                  </li>`
                  )
                  .join("")}
              </ul>
            </div>`
            )
            .join("")}
        </div>
      </section>
    `;

    // Mount interactive self-developed calculators
    loadSeismicTools((ST) => {
      const mountEl = document.getElementById("seismicToolsMount");
      if (ST && mountEl) ST.mount(mountEl, currentLang);
    });

    loadJournalMeta((META) => {
      const body = document.getElementById("tierBody");
      const moreBtn = document.getElementById("tierMore");
      if (moreBtn) moreBtn.style.display = "none";
      if (!META) {
        body.innerHTML = `<tr><td colspan="7" class="tier-empty">${L.none}</td></tr>`;
        return;
      }
      const catNames = META.cats[isZh ? "zh" : "en"];
      const tiers = META.tiers;
      const tierCounts = META.tierCounts || [];

      const CN_EI_JOURNALS = [
        // 土木、结构、岩土、地下与防灾
        ["1000-131X", "土木工程学报", "China Civil Engineering Journal", "土木与结构工程", "Civil & Structural Eng."],
        ["1000-4548", "岩土工程学报", "Chinese Journal of Geotechnical Engineering", "岩土与地震工程", "Geotechnical & Earthquake Eng."],
        ["1000-6915", "岩石力学与工程学报", "Chinese Journal of Rock Mechanics and Engineering", "岩石力学与地下工程", "Rock Mechanics & Underground Eng."],
        ["1000-7598", "岩土力学", "Rock and Soil Mechanics", "岩土与地下工程", "Rock & Soil Mechanics"],
        ["1009-6582", "现代隧道技术", "Modern Tunnelling Technology", "隧道与地下工程", "Tunnelling & Underground Space"],
        ["0253-9993", "煤炭学报", "Journal of China Coal Society", "深地岩体力学与矿山工程", "Deep Rock Mechanics & Mining"],
        ["1673-3363", "采矿与安全工程学报", "Journal of Mining & Safety Engineering", "深部岩体与地下工程", "Deep Underground & Safety Eng."],
        ["1000-1964", "中国矿业大学学报", "Journal of China University of Mining & Technology", "深地岩土与矿山力学", "Geomechanics & Mining Eng."],
        // 力学、振动、波动与冲击动力学
        ["0459-1879", "力学学报", "Chinese Journal of Theoretical and Applied Mechanics", "理论与应用力学", "Theoretical & Applied Mechanics"],
        ["1000-4750", "工程力学", "Engineering Mechanics", "工程与结构防灾力学", "Engineering & Structural Mechanics"],
        ["0254-7805", "固体力学学报", "Chinese Journal of Solid Mechanics", "固体力学", "Solid Mechanics"],
        ["1007-4708", "计算力学学报", "Chinese Journal of Computational Mechanics", "计算力学与数值模拟", "Computational Mechanics"],
        ["1000-0887", "应用数学和力学", "Applied Mathematics and Mechanics (Chinese Edition)", "应用数学与波动/连续介质力学", "Applied Math. & Wave Mechanics"],
        ["1004-4523", "振动工程学报", "Journal of Vibration Engineering", "结构动力学与振动控制", "Structural Dynamics & Vibration"],
        ["1000-3835", "振动与冲击", "Journal of Vibration and Shock", "地震动、振动与冲击响应", "Seismic Vibration & Shock"],
        ["1001-1455", "爆炸与冲击", "Explosion and Shock Waves", "应力波与冲击动力学", "Stress Waves & Impact Dynamics"],
        // 水利、海工风电与交通基础设施
        ["1001-6791", "水科学进展", "Advances in Water Science", "水利与水文科学", "Water Science & Hydraulics"],
        ["1003-1243", "水力发电学报", "Journal of Hydroelectric Engineering", "水工结构与水电抗震", "Hydroelectric & Dam Engineering"],
        ["1000-4874", "水动力学研究与进展A辑", "Chinese Journal of Hydrodynamics", "水动力学与波浪载荷", "Hydrodynamics & Wave Loads"],
        ["0254-0096", "太阳能学报", "Acta Energiae Solaris Sinica", "风力发电与海上风电结构", "Wind Energy & Offshore Wind"],
        ["1001-7372", "中国公路学报", "China Journal of Highway and Transport", "道路、桥梁与隧道工程", "Highway, Bridge & Tunnel Eng."],
        ["1671-1637", "交通运输工程学报", "Journal of Traffic and Transportation Engineering", "交通与轨道基础设施", "Transportation Infrastructure"],
        ["1001-8360", "铁道学报", "Journal of the China Railway Society", "轨道交通与桥隧工程", "Railway, Bridge & Tunnel Eng."],
        ["1672-7029", "铁道科学与工程学报", "Journal of Railway Science and Engineering", "铁道与土木工程", "Railway & Civil Engineering"],
        ["1003-4722", "桥梁建设", "Bridge Construction", "桥梁结构与抗震抗风", "Bridge Engineering & Seismic Design"],
        // 土木、力学与水利常投重点工科高校学报（EI源刊）
        ["1000-0054", "清华大学学报（自然科学版）", "Journal of Tsinghua University (Science and Technology)", "综合工程与土木水利", "Multidisciplinary & Civil/Hydraulic"],
        ["0253-374X", "同济大学学报（自然科学版）", "Journal of Tongji University (Natural Science)", "土木、防灾与交通工程", "Civil, Disaster & Transport Eng."],
        ["1008-973X", "浙江大学学报（工学版）", "Journal of Zhejiang University (Engineering Science)", "综合工学与岩土结构", "Engineering & Geotech./Structures"],
        ["0367-6234", "哈尔滨工业大学学报", "Journal of Harbin Institute of Technology", "结构、防灾与工程力学", "Structures, Hazard & Mechanics"],
        ["1001-0505", "东南大学学报（自然科学版）", "Journal of Southeast University (Natural Science Edition)", "土木、交通与结构工程", "Civil, Transport & Structural Eng."],
        ["0493-2137", "天津大学学报（自然科学与工程技术版）", "Journal of Tianjin University (Science and Technology)", "水利、海工与土木工程", "Hydraulic, Offshore & Civil Eng."],
        ["1674-2974", "湖南大学学报（自然科学版）", "Journal of Hunan University (Natural Sciences)", "土木、风工程与结构抗震", "Civil, Wind & Seismic Engineering"],
        ["0258-2724", "西南交通大学学报", "Journal of Southwest Jiaotong University", "轨道交通、桥隧与岩土抗震", "Rail Transit, Bridge/Tunnel & Geotech."],
        ["1672-7207", "中南大学学报（自然科学版）", "Journal of Central South University (Science and Technology)", "土木、铁道与深地岩土", "Civil, Railway & Deep Rock/Soil"],
        ["1671-4512", "华中科技大学学报（自然科学版）", "Journal of Huazhong University of Science and Technology (Nat. Sci.)", "综合工学与土木力学", "Engineering & Civil Mechanics"],
        ["1005-3026", "东北大学学报（自然科学版）", "Journal of Northeastern University (Natural Science)", "深部岩石力学与工程", "Rock Mechanics & Engineering"],
        ["0254-0037", "北京工业大学学报", "Journal of Beijing University of Technology", "土木与城市防灾抗震", "Civil Eng. & Urban Seismic Resilience"]
      ];

      const fieldBtn = document.getElementById("fieldListBtn");
      if (fieldBtn) {
        fieldBtn.addEventListener("click", () => {
          loadJournalCurated("field", (payload) => {
            const fr = (payload && payload.rows) || [];
            const zoneTxt = (z) => (z ? L.zone(z) : "—");
            const groups = [2, 3, 4, 5]
              .map((ti) => {
                const g = fr.filter((r) => r[4] === ti).sort((a, b) => b[5] - a[5] || a[0].localeCompare(b[0]));
                if (!g.length) return "";
                return `
                  <div class="field-group">
                    <h4 class="field-group-head"><span class="tier-badge tier-${tiers[ti]}">${tiers[ti]}</span><span class="field-group-count">${g.length}</span></h4>
                    <table class="tier-table field-table">
                      <thead><tr>${L.fieldTh.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
                      <tbody>
                        ${g
                          .map(
                            (r) => `<tr>
                          <td><div class="tier-title">${escapeAttr(r[0])}</div></td>
                          <td class="tier-zone">${zoneTxt(r[7])}${r[8] ? ` <span class="tier-top">Top</span>` : ""}</td>
                          <td class="tier-zone">${zoneTxt(r[9])}</td>
                          <td class="mono-cell">${r[5] ? `IF ${r[5].toFixed(1)}` : "—"}${r[6] ? ` · Q${r[6]}` : ""}</td>
                        </tr>`
                          )
                          .join("")}
                      </tbody>
                    </table>
                  </div>`;
              })
              .join("");

            const cnEiBlock = `
              <h3 class="field-section-title" style="margin-top:1.5rem;">${L.cnEiTitle}</h3>
              <p class="tier-note" style="margin:0 0 0.75rem 0;">${L.cnEiNote}</p>
              <div class="field-group">
                <h4 class="field-group-head"><span class="tier-badge tier-E">${L.cnEiBadge}</span><span class="field-group-count">${CN_EI_JOURNALS.length}</span></h4>
                <table class="tier-table field-table">
                  <thead><tr>${L.cnEiTh.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
                  <tbody>
                    ${CN_EI_JOURNALS.map(
                      (item) => `<tr>
                        <td class="mono-cell">${escapeAttr(item[0])}</td>
                        <td><div class="tier-title">${escapeAttr(isZh ? item[1] : item[2])}</div><div class="tier-abbr">${escapeAttr(isZh ? item[2] : item[1])}</div></td>
                        <td class="tier-cat">${escapeAttr(isZh ? item[3] : item[4])}</td>
                        <td class="mono-cell">EI Compendex</td>
                        <td class="tier-zone">${L.cnEiStatus}</td>
                      </tr>`
                    ).join("")}
                  </tbody>
                </table>
              </div>`;

            openAcademicModal({
              title: L.fieldLink,
              subtitle: L.fieldSub(fr.length, CN_EI_JOURNALS.length),
              wide: true,
              triggerEl: fieldBtn,
              bodyHtml: `<p class="tier-note" style="margin:0 0 0.85rem 0;">${L.casRuleNote}</p>` + (groups || `<p class="tier-note">${L.none}</p>`) + cnEiBlock
            });
          });
        });
      }

      const aiBtn = document.getElementById("aiListBtn");
      if (aiBtn) {
        aiBtn.addEventListener("click", () => {
          loadJournalCurated("ai", (AI) => {
            const jr = (AI && AI.journals) || [];
            const confs = (AI && AI.confs) || [];
            const zoneTxt = (z) => (z ? L.zone(z) : "—");
            const jGroups = [2, 3, 4, 5]
              .map((ti) => {
                const g = jr.filter((x) => x.row && x.row[4] === ti).sort((a, b) => b.row[5] - a.row[5] || a.row[0].localeCompare(b.row[0]));
                if (!g.length) return "";
                return `
                  <div class="field-group">
                    <h4 class="field-group-head"><span class="tier-badge tier-${tiers[ti]}">${tiers[ti]}</span><span class="field-group-count">${g.length}</span></h4>
                    <table class="tier-table field-table">
                      <thead><tr>${L.aiTh.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
                      <tbody>${g
                        .map((x) => {
                          const r = x.row;
                          return `<tr>
                          <td><div class="tier-title">${escapeAttr(r[0])}</div></td>
                          <td class="tier-zone">${x.ccf ? "CCF-" + escapeAttr(x.ccf) : "—"}</td>
                          <td class="tier-zone">${zoneTxt(r[7])}${r[8] ? ` <span class="tier-top">Top</span>` : ""}</td>
                          <td class="mono-cell">${r[5] ? `IF ${r[5].toFixed(1)}` : "—"}${r[6] ? ` · Q${r[6]}` : ""}</td>
                        </tr>`;
                        })
                        .join("")}</tbody>
                    </table>
                  </div>`;
              })
              .join("");
            const cGroups = ["A", "B"]
              .map((cl) => {
                const g = confs.filter((c) => c[2] === cl);
                if (!g.length) return "";
                return `
                  <div class="field-group">
                    <h4 class="field-group-head"><span class="tier-badge tier-B">CCF-${cl}</span><span class="field-group-count">${g.length}</span></h4>
                    <table class="tier-table field-table conf-table">
                      <thead><tr>${L.aiCTh.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
                      <tbody>${g
                        .map((c) => `<tr>
                          <td><div class="tier-title">${escapeAttr(c[0])}</div></td>
                          <td class="tier-cat">${escapeAttr(c[1])}</td>
                          <td class="tier-cat">${escapeAttr(isZh ? c[4] : c[3])}</td>
                          <td class="tier-zone">${L.ccfEq(cl)}</td>
                        </tr>`)
                        .join("")}</tbody>
                    </table>
                  </div>`;
              })
              .join("");
            openAcademicModal({
              title: L.aiLink,
              subtitle: L.aiSub(jr.length, confs.length),
              wide: true,
              triggerEl: aiBtn,
              bodyHtml: `<h3 class="field-section-title">${L.aiC}</h3><p class="tier-note" style="margin:0 0 0.8rem 0;">${L.aiNote}</p>${cGroups}<h3 class="field-section-title">${L.aiJ}</h3>${jGroups}`
            });
          });
        });
      }

      root.querySelectorAll(".tier-def-count").forEach((el) => {
        const idx = tiers.indexOf(el.getAttribute("data-tier"));
        if (idx >= 0 && tierCounts[idx] != null) {
          el.textContent = isZh ? `（${tierCounts[idx].toLocaleString()}本）` : `(${tierCounts[idx].toLocaleString()} ${L.journals})`;
        }
      });

      let activeTier = -1;
      let activeQ = 0;
      let activeCas = 0;
      let activeXr = 0;
      let activeCat = -1;
      let query = "";
      let reqSeq = 0;
      let debounceTimer = null;
      try {
        const q0 = new URLSearchParams(window.location.search).get("q");
        if (q0) query = q0.trim().toLowerCase();
      } catch (e) {}

      const pills = document.getElementById("tierPills");
      pills.innerHTML =
        `<button class="filter-pill active" data-tier-idx="-1" type="button">${L.allTiers}</button>` +
        tiers.map((tn, i) => `<button class="filter-pill" data-tier-idx="${i}" type="button">${tn}</button>`).join("");
      const casSel = document.getElementById("casSel");
      const xrSel = document.getElementById("xrSel");
      const jcrSel = document.getElementById("jcrSel");
      casSel.innerHTML = `<option value="0">${L.casAny}</option>` + [1, 2, 3, 4].map((n) => `<option value="${n}">${isZh ? "中科院" : "CAS "}${L.zone(n)}</option>`).join("");
      xrSel.innerHTML = `<option value="0">${L.xrAny}</option>` + [1, 2, 3, 4].map((n) => `<option value="${n}">${isZh ? "新锐" : "Xinrui "}${L.zone(n)}</option>`).join("");
      jcrSel.innerHTML = `<option value="0">${L.jcrAny}</option>` + [1, 2, 3, 4].map((n) => `<option value="${n}">JCR Q${n}</option>`).join("");
      const sel = document.getElementById("tierCat");
      sel.innerHTML =
        `<option value="-1">${L.allCats}</option>` + catNames.map((n, i) => `<option value="${i}">${escapeAttr(n)}</option>`).join("");
      const inp = document.getElementById("tierSearch");
      inp.value = query;

      function draw() {
        const seq = ++reqSeq;
        const qs = new URLSearchParams();
        if (query) qs.set("q", query);
        if (activeTier >= 0) qs.set("tier", String(activeTier));
        if (activeCat >= 0) qs.set("cat", String(activeCat));
        if (activeQ > 0) qs.set("jcr", String(activeQ));
        if (activeCas > 0) qs.set("cas", String(activeCas));
        if (activeXr > 0) qs.set("xr", String(activeXr));

        fetch(`${JOURNAL_API_BASE}/search?${qs.toString()}`, { method: "GET", mode: "cors" })
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
          .then((res) => {
            if (seq !== reqSeq) return;
            const list = (res && res.items) || [];
            const total = (res && typeof res.total === "number") ? res.total : list.length;
            const countEl = document.getElementById("tierCount");
            if (countEl) countEl.textContent = L.count(total, list.length);
            if (!list.length) {
              body.innerHTML = `<tr><td colspan="7" class="tier-empty">${L.none}</td></tr>`;
              return;
            }
            body.innerHTML = list
              .map(
                (r) => `
              <tr>
                <td class="mono-cell">${escapeAttr(r[2])}</td>
                <td><div class="tier-title">${escapeAttr(r[0])}</div>${r[1] ? `<div class="tier-abbr">${escapeAttr(r[1])}</div>` : ""}</td>
                <td class="tier-cat">${escapeAttr(catNames[r[3]])}</td>
                <td class="tier-zone">${r[7] ? `${L.zone(r[7])}${r[8] ? ` <span class="tier-top">Top</span>` : ""}` : "—"}</td>
                <td class="tier-zone">${r[9] ? L.zone(r[9]) : "—"}</td>
                <td class="mono-cell">${r[5] ? `IF ${r[5].toFixed(1)}` : "—"}${r[6] ? ` · Q${r[6]}` : ""}</td>
                <td><span class="tier-badge tier-${tiers[r[4]].replace("-", "m")}">${tiers[r[4]]}</span></td>
              </tr>`
              )
              .join("");
          })
          .catch(() => {
            if (seq !== reqSeq) return;
            body.innerHTML = `<tr><td colspan="7" class="tier-empty">${L.none}</td></tr>`;
          });
      }

      pills.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tier-idx]");
        if (!b) return;
        pills.querySelectorAll(".filter-pill").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        activeTier = Number(b.getAttribute("data-tier-idx"));
        draw();
      });
      const bindZone = (el, setter) => el.addEventListener("change", () => { setter(Number(el.value)); draw(); });
      bindZone(casSel, (v) => (activeCas = v));
      bindZone(xrSel, (v) => (activeXr = v));
      bindZone(jcrSel, (v) => (activeQ = v));
      sel.addEventListener("change", () => {
        activeCat = Number(sel.value);
        draw();
      });
      document.addEventListener("keydown", (e) => {
        if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag)) return;
        e.preventDefault();
        inp.focus();
        inp.select();
      });
      inp.addEventListener("input", (e) => {
        query = e.target.value.trim().toLowerCase();
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(draw, 140);
      });
      draw();
    });
  }

  /* Visitor analytics & real-time geographic dashboard (all IDs live in SITE_CONFIG.analytics). */
  const COUNTRY_ZH = {
    CN: "中国", HK: "中国香港", TW: "中国台湾", MO: "中国澳门",
    US: "美国", GB: "英国", CA: "加拿大", AU: "澳大利亚", SG: "新加坡",
    JP: "日本", KR: "韩国", DE: "德国", FR: "法国", IT: "意大利",
    CH: "瑞士", NL: "荷兰", SE: "瑞典", NO: "挪威", DK: "丹麦",
    ES: "西班牙", NZ: "新西兰", IN: "印度", AE: "阿联酋", LT: "立陶宛",
    PL: "波兰", FI: "芬兰", AT: "奥地利", BE: "比利时", PT: "葡萄牙",
    IE: "爱尔兰", GR: "希腊", CZ: "捷克", HU: "匈牙利", RO: "罗马尼亚",
    EE: "爱沙尼亚", LV: "拉脱维亚", RU: "俄罗斯", TR: "土耳其", IL: "以色列",
    SA: "沙特阿拉伯", TH: "泰国", MY: "马来西亚", ID: "印度尼西亚", VN: "越南",
    PH: "菲律宾", BR: "巴西", MX: "墨西哥", CL: "智利", AR: "阿根廷", ZA: "南非"
  };

  const COUNTRY_NAME_TO_ISO = {
    "republic of lithuania": "LT", "lithuania": "LT",
    "republic of korea": "KR", "south korea": "KR",
    "united states": "US", "united states of america": "US",
    "united kingdom": "GB", "people's republic of china": "CN", "china": "CN",
    "hong kong": "HK", "taiwan": "TW", "macao": "MO", "macau": "MO",
    "japan": "JP", "singapore": "SG", "germany": "DE", "france": "FR",
    "canada": "CA", "australia": "AU", "netherlands": "NL", "switzerland": "CH",
    "italy": "IT", "spain": "ES", "sweden": "SE", "norway": "NO",
    "republic of poland": "PL", "poland": "PL", "republic of estonia": "EE", "republic of latvia": "LV"
  };

  const CITY_ZH = {
    "Tokyo": "东京", "Osaka": "大阪", "Kyoto": "京都", "Yokohama": "横滨",
    "Chengdu": "成都", "Beijing": "北京", "Shanghai": "上海", "Tianjin": "天津",
    "Guangzhou": "广州", "Shenzhen": "深圳", "Wuhan": "武汉", "Xi'an": "西安",
    "Chongqing": "重庆", "Hangzhou": "杭州", "Nanjing": "南京", "Harbin": "哈尔滨",
    "Hong Kong": "香港", "Taipei": "台北", "Singapore": "新加坡", "Seoul": "首尔",
    "Vilnius": "维尔纽斯", "Kaunas": "考纳斯", "Los Angeles": "洛杉矶", "San Jose": "圣何塞",
    "San Francisco": "旧金山", "New York": "纽约", "Seattle": "西雅图", "Chicago": "芝加哥",
    "Boston": "波士顿", "Dallas": "达拉斯", "Ashburn": "阿什本", "London": "伦敦",
    "Frankfurt": "法兰克福", "Frankfurt am Main": "法兰克福", "Paris": "巴黎", "Amsterdam": "阿姆斯特丹",
    "Zurich": "苏黎世", "Sydney": "悉尼", "Melbourne": "墨尔本", "Toronto": "多伦多", "Vancouver": "温哥华"
  };

  let _intlRegionZh = null;
  let _intlRegionEn = null;
  try {
    if (typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function") {
      _intlRegionZh = new Intl.DisplayNames(["zh-CN"], { type: "region" });
      _intlRegionEn = new Intl.DisplayNames(["en"], { type: "region" });
    }
  } catch (e) {}

  function resolveCountryName(rawCode, rawNameEn, isZh) {
    let code = String(rawCode || "").trim().toUpperCase();
    const normEn = String(rawNameEn || "").trim();
    if (!/^[A-Z]{2}$/.test(code) && normEn) {
      code = COUNTRY_NAME_TO_ISO[normEn.toLowerCase()] || "";
    }
    if (isZh) {
      if (code && COUNTRY_ZH[code]) return COUNTRY_ZH[code];
      const byName = COUNTRY_NAME_TO_ISO[normEn.toLowerCase()];
      if (byName && COUNTRY_ZH[byName]) return COUNTRY_ZH[byName];
      const useCode = code || byName;
      if (useCode && _intlRegionZh) {
        try {
          const translated = _intlRegionZh.of(useCode);
          if (translated && translated.toUpperCase() !== useCode) return translated;
        } catch (e) {}
      }
      return normEn.replace(/^Republic of\s+/i, "") || code || "未知地区";
    }
    if (/^Republic of\s+/i.test(normEn)) {
      if (code && _intlRegionEn) {
        try {
          const cleanEn = _intlRegionEn.of(code);
          if (cleanEn) return cleanEn;
        } catch (e) {}
      }
      return normEn.replace(/^Republic of\s+/i, "");
    }
    return normEn || (code && _intlRegionEn ? _intlRegionEn.of(code) : code);
  }

  function isoToFlag(cc) {
    const code = String(cc || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) return "🌐";
    return String.fromCodePoint(code.charCodeAt(0) + 127397, code.charCodeAt(1) + 127397);
  }

  const OWNER_STORE_KEY = "mtwu_owner_exclude_v1";

  function hasOwnerExcludeCookie() {
    try {
      return /(?:^|;\s*)mtwu_owner_exclude_v1=1(?:;|$)/.test(document.cookie || "");
    } catch (e) {
      return false;
    }
  }

  function persistOwnerExclude(enable) {
    try {
      if (enable) localStorage.setItem(OWNER_STORE_KEY, "1");
      else localStorage.removeItem(OWNER_STORE_KEY);
    } catch (e) {}
    try {
      const maxAge = enable ? 315360000 : 0;
      const secure = window.location.protocol === "https:" ? "; Secure" : "";
      const base = `${OWNER_STORE_KEY}=${enable ? "1" : ""}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
      document.cookie = base;
      if (/\.?mengtaowu\.com$/i.test(window.location.hostname || "")) {
        document.cookie = `${base}; Domain=.mengtaowu.com`;
      }
    } catch (e) {}
  }

  function resolveOwnerExcludeFlag() {
    let raw = null;
    let hadHashFlag = false;
    try {
      const params = new URLSearchParams(window.location.search);
      raw = params.get("owner");
      const h = (window.location.hash || "").toLowerCase();
      if (h === "#owner" || h === "#owner=1") {
        raw = "1";
        hadHashFlag = true;
      } else if (h === "#owner=0") {
        raw = "0";
        hadHashFlag = true;
      }
      if (raw === "1" || raw === "true") {
        persistOwnerExclude(true);
      } else if (raw === "0" || raw === "false") {
        persistOwnerExclude(false);
      }
      if ((raw !== null || hadHashFlag) && (window.location.protocol === "http:" || window.location.protocol === "https:")) {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("owner");
        if (hadHashFlag) cleanUrl.hash = "";
        window.history.replaceState({}, "", cleanUrl.toString());
      }
    } catch (e) {}
    let hasLs = false;
    try {
      hasLs = localStorage.getItem(OWNER_STORE_KEY) === "1";
    } catch (e) {}
    const hasCk = hasOwnerExcludeCookie();
    if (hasLs || hasCk) {
      persistOwnerExclude(true);
      return true;
    }
    try {
      if (navigator.webdriver) return true;
    } catch (e) {}
    return false;
  }

  function wireFooterOwnerTap(footerEl) {
    if (!footerEl) return;
    const tapTarget = footerEl.querySelector(".footer-owner-tap");
    if (!tapTarget) return;
    let tapTimes = [];
    let hideTimer = null;
    let lastTouchTs = 0;

    const handleTap = (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest("a")) return;
      const now = Date.now();
      tapTimes = tapTimes.filter((t0) => now - t0 < 1800);
      tapTimes.push(now);
      if (tapTimes.length < 3) return;
      tapTimes = [];
      try {
        if (ev.cancelable) ev.preventDefault();
      } catch (e) {}
      try {
        if (window.getSelection) window.getSelection().removeAllRanges();
      } catch (e) {}
      visitorState.ownerExcluded = true;
      persistOwnerExclude(true);
      updateVisitorStatsDom();
      const noticeEl = footerEl.querySelector("#footerOwnerNotice");
      if (noticeEl) {
        const zh = currentLang === "zh";
        noticeEl.textContent = zh ? "（✓ 本机免计已开启）" : "(✓ Owner-exclude active)";
        if (hideTimer) clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
          noticeEl.textContent = "";
        }, 6000);
      }
    };

    let touchX0 = 0;
    let touchY0 = 0;
    let touchT0 = 0;

    tapTarget.addEventListener(
      "touchstart",
      (ev) => {
        if (ev.touches && ev.touches.length === 1) {
          touchX0 = ev.touches[0].clientX;
          touchY0 = ev.touches[0].clientY;
          touchT0 = Date.now();
        }
      },
      { passive: true }
    );

    tapTarget.addEventListener(
      "touchend",
      (ev) => {
        if (!ev.changedTouches || ev.changedTouches.length !== 1) return;
        const dx = ev.changedTouches[0].clientX - touchX0;
        const dy = ev.changedTouches[0].clientY - touchY0;
        if (Math.hypot(dx, dy) > 20 || Date.now() - touchT0 > 450) return;
        lastTouchTs = Date.now();
        handleTap(ev);
      },
      { passive: false }
    );

    tapTarget.addEventListener("click", (ev) => {
      if (Date.now() - lastTouchTs < 650) return;
      handleTap(ev);
    });
  }

  const isOwnerExcluded = resolveOwnerExcludeFlag();

  const visitorState = {
    pv: null,
    uv: null,
    mmvPv: null,
    regions: new Map(),
    cloudCountries: new Map(),
    cloudMarkers: [],
    cloudRequested: false,
    sessionGeo: null,
    jsonpLoaded: false,
    ownerExcluded: isOwnerExcluded
  };

  function renderVisitorMap() {
    const A = CFG.analytics || {};
    if (!A.mapmyvisitorsId && !A.clustrmapsId) return "";
    const zh = currentLang === "zh";
    if (A.mapmyvisitorsId) {
      const id = encodeURIComponent(A.mapmyvisitorsId);
      const webUrl = A.mapmyvisitorsWeb || "https://mapmyvisitors.com/";
      const projId = A.mapmyvisitorsProjectId || "";
      return `
        <section class="section visitor-map-section">
          <div class="section-header">
            <h2 class="section-title">${zh ? "全球访客与访问统计" : "Global Reach & Visitor Analytics"}</h2>
            <span class="section-sub">${zh ? "按国家与地区实时统计" : "Real-time traffic & geographic distribution"}</span>
          </div>
          <div class="visitor-dashboard">
            <div class="visitor-map-pane">
              <div class="visitor-pane-head">
                <span class="visitor-pane-eyebrow"><span class="visitor-live-dot"></span>${zh ? "全球访客实时分布图" : "WORLDWIDE VISITOR DISTRIBUTION"}</span>
                <a class="card-more-btn" href="${escapeAttr(webUrl)}" target="_blank" rel="noopener noreferrer">${zh ? "详细统计 ↗" : "Full Report ↗"}</a>
              </div>
              <div class="visitor-map-stage">
                <div class="visitor-map" id="visitorMapSlot" data-mmv-id="${escapeAttr(id)}" data-mmv-pid="${escapeAttr(projId)}" data-mmv-web="${escapeAttr(webUrl)}">
                  <noscript>
                    <a href="${escapeAttr(webUrl)}" target="_blank" rel="noopener noreferrer" title="${zh ? "查看访客统计" : "View visitor statistics"}">
                      <img src="https://mapmyvisitors.com/map.png?d=${id}&cl=cfd8e3&co=ffffff&ct=1d3f69" alt="${zh ? "网站访客分布图" : "Visitor map"}" />
                    </a>
                  </noscript>
                </div>
              </div>
              <div class="visitor-map-legend">
                <span><i class="vdot vdot-recent"></i>${zh ? "当前/近期活跃访问" : "Active / recent session"}</span>
                <span><i class="vdot vdot-hist"></i>${zh ? "历史来访节点" : "Recorded locations"}</span>
                <span class="visitor-legend-hint">${zh ? "悬停红点查看城市与地区" : "Hover markers for city / region"}</span>
              </div>
            </div>
            <div class="visitor-stats-pane">
              <div class="visitor-pane-head">
                <span class="visitor-pane-eyebrow">${zh ? "全站访问概览" : "SITE TRAFFIC OVERVIEW"}</span>
                <span class="visitor-since">${zh ? "2026.12起" : "Since Dec 2026"}</span>
              </div>
              <div class="visitor-kpi-grid">
                <div class="visitor-kpi">
                  <div class="visitor-kpi-val" id="vkpiPv">—</div>
                  <div class="visitor-kpi-lbl">${zh ? "总浏览量PV" : "Total Pageviews"}</div>
                </div>
                <div class="visitor-kpi">
                  <div class="visitor-kpi-val" id="vkpiUv">—</div>
                  <div class="visitor-kpi-lbl">${zh ? "独立访客UV" : "Unique Visitors"}</div>
                </div>
                <div class="visitor-kpi">
                  <div class="visitor-kpi-val" id="vkpiCountries">—</div>
                  <div class="visitor-kpi-lbl">${zh ? "国家与地区" : "Countries / Regions"}</div>
                </div>
              </div>
              <div class="visitor-regions-block">
                <div class="visitor-regions-title">${zh ? "累计来访国家与地区" : "Cumulative Visitor Countries & Regions"}</div>
                <ul class="visitor-region-list" id="visitorRegionList">
                  <li class="visitor-region-empty">${zh ? "正在同步实时地域分布…" : "Loading live regional data…"}</li>
                </ul>
              </div>
              <div class="visitor-session-foot" id="visitorSessionFoot">
                <span>${zh ? "统计范围：全站5个页面实时累计" : "Scope: Live count across all 5 site pages"}</span>
              </div>
            </div>
          </div>
        </section>`;
    }
    const id = encodeURIComponent(A.clustrmapsId);
    return `
      <section class="section visitor-map-section">
        <div class="section-header">
          <h2 class="section-title">${zh ? "访客分布" : "Visitors"}</h2>
          <span class="section-sub">${zh ? "按国家与地区统计" : "By country and region"}</span>
        </div>
        <a class="visitor-map" href="https://clustrmaps.com/site/${id}" target="_blank" rel="noopener noreferrer" title="${zh ? "查看访客统计" : "View visitor statistics"}">
          <img src="https://clustrmaps.com/map_v2.png?cl=24292f&w=a&t=n&d=${id}&co=ffffff&ct=1d3f69" alt="${zh ? "网站访客分布图" : "Visitor map"}" loading="lazy" />
        </a>
      </section>`;
  }

  function updateVisitorStatsDom() {
    const zh = currentLang === "zh";
    const pvEl = document.getElementById("vkpiPv");
    const uvEl = document.getElementById("vkpiUv");
    const ctEl = document.getElementById("vkpiCountries");
    const listEl = document.getElementById("visitorRegionList");
    const footEl = document.getElementById("visitorSessionFoot");
    if (!pvEl || !listEl) return;

    const merged = new Map();
    visitorState.cloudCountries.forEach((hits, cc) => {
      merged.set(cc, { code: cc, nameEn: "", hits: Number(hits) || 1 });
    });
    visitorState.regions.forEach((val, key) => {
      const prev = merged.get(key);
      if (prev) {
        prev.hits = Math.max(prev.hits, val.hits);
        if (!prev.nameEn && val.nameEn) prev.nameEn = val.nameEn;
      } else {
        merged.set(key, { code: val.code, nameEn: val.nameEn, hits: val.hits });
      }
    });
    if (visitorState.sessionGeo && visitorState.sessionGeo.code) {
      const g = visitorState.sessionGeo;
      const prev = merged.get(g.code);
      if (prev) {
        prev.hits = Math.max(prev.hits, 1);
      } else {
        merged.set(g.code, { code: g.code, nameEn: g.country, hits: 1 });
      }
    }

    const sorted = Array.from(merged.values()).sort((a, b) => b.hits - a.hits);
    const sumHits = sorted.reduce((acc, r) => acc + r.hits, 0);
    const bestPv = visitorState.pv ? Math.max(visitorState.pv, sumHits) : Math.max(visitorState.mmvPv || 0, sumHits, 1);
    const bestUv = Math.max(visitorState.uv || 0, sorted.length, 1);
    const countryCount = Math.max(sorted.length, 1);

    pvEl.textContent = bestPv.toLocaleString();
    uvEl.textContent = bestUv.toLocaleString();
    ctEl.textContent = countryCount.toLocaleString();

    if (sorted.length) {
      const totalForPct = Math.max(sumHits, 1);
      listEl.innerHTML = sorted
        .slice(0, 5)
        .map((r) => {
          const label = resolveCountryName(r.code, r.nameEn, zh);
          const pct = Math.max(8, Math.round((r.hits / totalForPct) * 100));
          return `
            <li class="visitor-region-row">
              <div class="visitor-region-head">
                <span class="visitor-region-name"><span class="visitor-flag">${isoToFlag(r.code)}</span>${escapeAttr(label)}</span>
                <span class="visitor-region-count">${zh ? `${r.hits}次` : `${r.hits} ${r.hits === 1 ? "visit" : "visits"}`}</span>
              </div>
              <div class="visitor-bar-track"><div class="visitor-bar-fill" style="width:${Math.min(100, pct)}%"></div></div>
            </li>`;
        })
        .join("");
    } else {
      listEl.innerHTML = `<li class="visitor-region-empty">${zh ? "已开启全球访客地域记录，新访客到达后自动汇总国家与城市。" : "Global region tracking is active; countries populate automatically as visitors arrive."}</li>`;
    }

    if (footEl) {
      const ownerBadge = visitorState.ownerExcluded
        ? ` · <span>${zh ? "本机免计已开启" : "Owner-exclude active"}</span>`
        : "";
      if (visitorState.sessionGeo && visitorState.sessionGeo.country) {
        const g = visitorState.sessionGeo;
        const cName = resolveCountryName(g.code, g.country, zh);
        const cityStr = zh ? (CITY_ZH[g.city] || g.city) : g.city;
        const locStr = cityStr && cityStr !== g.country && cityStr !== cName
          ? (zh && /[\u4e00-\u9fff]/.test(cityStr) ? `${cName}·${cityStr}` : `${cityStr}, ${cName}`)
          : cName;
        footEl.innerHTML = `<span>${zh ? "当前访问位置：" : "Current session: "}<strong>${isoToFlag(g.code)} ${escapeAttr(locStr)}</strong></span>${ownerBadge}`;
      } else {
        footEl.innerHTML = `<span>${zh ? "统计范围：全站5个页面实时累计" : "Scope: Live count across all 5 site pages"}</span>${ownerBadge}`;
      }
    }
  }

  const ROB_X = [1.0000, 0.9986, 0.9954, 0.9900, 0.9822, 0.9730, 0.9600, 0.9427, 0.9216, 0.8962, 0.8679, 0.8350, 0.7986, 0.7597, 0.7186, 0.6732, 0.6213, 0.5722, 0.5322];
  const ROB_Y = [0.0000, 0.0620, 0.1240, 0.1860, 0.2480, 0.3100, 0.3720, 0.4340, 0.4958, 0.5571, 0.6176, 0.6769, 0.7346, 0.7903, 0.8435, 0.8936, 0.9394, 0.9761, 1.0000];

  function projectRobinson(lon, lat) {
    const cLon = Math.max(-180, Math.min(180, Number(lon) || 0));
    const cLat = Math.max(-89.9, Math.min(89.9, Number(lat) || 0));
    const alat = Math.abs(cLat);
    const idx = Math.min(17, Math.floor(alat / 5));
    const f = (alat - idx * 5) / 5;
    const rx = ROB_X[idx] + f * (ROB_X[idx + 1] - ROB_X[idx]);
    let ry = ROB_Y[idx] + f * (ROB_Y[idx + 1] - ROB_Y[idx]);
    if (cLat < 0) ry = -ry;
    return [380 + (cLon / 180) * rx * 366, 160 - ry * 148];
  }

  let worldMapLoading = false;
  let worldMapWaiters = [];
  function ensureWorldMapData(cb) {
    if (Array.isArray(window.WORLD_MAP_PATHS)) {
      cb(window.WORLD_MAP_PATHS);
      return;
    }
    worldMapWaiters.push(cb);
    if (worldMapLoading) return;
    worldMapLoading = true;
    const sc = document.createElement("script");
    sc.src = "assets/js/world-map-data.js?v=20261221b";
    sc.async = true;
    sc.onload = () => {
      worldMapLoading = false;
      const q = worldMapWaiters.slice();
      worldMapWaiters = [];
      q.forEach((fn) => fn(window.WORLD_MAP_PATHS || []));
    };
    sc.onerror = () => {
      worldMapLoading = false;
      worldMapWaiters = [];
    };
    document.head.appendChild(sc);
  }

  function collectMergedCountryHits() {
    const merged = new Map();
    visitorState.cloudCountries.forEach((hits, cc) => {
      merged.set(cc, (merged.get(cc) || 0) + (Number(hits) || 1));
    });
    visitorState.regions.forEach((val, key) => {
      merged.set(key, Math.max(merged.get(key) || 0, Number(val.hits) || 1));
    });
    if (visitorState.sessionGeo && visitorState.sessionGeo.code) {
      const cc = visitorState.sessionGeo.code;
      merged.set(cc, Math.max(merged.get(cc) || 0, 1));
    }
    return merged;
  }

  function syncLiveMapMarkers() {
    const slot = document.getElementById("visitorMapSlot");
    if (!slot) return false;
    const svg = slot.querySelector(".visitor-world-svg");
    if (!svg) return false;
    const zh = currentLang === "zh";

    // 1. Highlight visited countries with 3-tier academic blue choropleth
    const hitsByIso = collectMergedCountryHits();
    // Map HK / MO / TW visits to highlight China polygon cleanly as well
    const cnTotal = (hitsByIso.get("CN") || 0) + (hitsByIso.get("HK") || 0) + (hitsByIso.get("MO") || 0) + (hitsByIso.get("TW") || 0);
    let maxHits = 1;
    hitsByIso.forEach((v) => { if (v > maxHits) maxHits = v; });
    if (cnTotal > maxHits) maxHits = cnTotal;

    svg.querySelectorAll(".vmap-country").forEach((pathEl) => {
      const cc = pathEl.getAttribute("data-iso") || "";
      const hits = cc === "CN" ? cnTotal : (hitsByIso.get(cc) || 0);
      pathEl.classList.remove("is-visited-low", "is-visited-mid", "is-visited-high");
      if (hits > 0) {
        const ratio = hits / maxHits;
        const tierCls = ratio >= 0.45 ? "is-visited-high" : ratio >= 0.12 ? "is-visited-mid" : "is-visited-low";
        pathEl.classList.add(tierCls);
        pathEl.setAttribute("data-hits", String(hits));
      } else {
        pathEl.removeAttribute("data-hits");
      }
    });

    // 2. Render cumulative city markers + active current session pulse marker
    const markersGroup = svg.querySelector(".vmap-markers-layer");
    if (!markersGroup) return false;

    const g = visitorState.sessionGeo;
    const hasSessionCoords = Boolean(g && typeof g.lat === "number" && !Number.isNaN(g.lat) && typeof g.lon === "number" && !Number.isNaN(g.lon));
    const markerItems = [];

    if (Array.isArray(visitorState.cloudMarkers)) {
      visitorState.cloudMarkers.forEach((m) => {
        if (typeof m.lat !== "number" || typeof m.lon !== "number" || Number.isNaN(m.lat) || Number.isNaN(m.lon)) return;
        // Skip Atlantic [28, -68] unknown artifact if any
        if (Math.abs(m.lat - 28) < 1 && Math.abs(m.lon + 68) < 1) return;
        if (hasSessionCoords && Math.abs(m.lat - g.lat) < 0.35 && Math.abs(m.lon - g.lon) < 0.35) return;
        const [cx, cy] = projectRobinson(m.lon, m.lat);
        const cName = resolveCountryName(m.code, "", zh);
        const rawCity = m.city || m.region || "";
        const cityStr = zh ? (CITY_ZH[rawCity] || rawCity) : rawCity;
        const locLabel = cityStr && cityStr !== cName
          ? (zh && /[\u4e00-\u9fff]/.test(cityStr) ? `${cName}·${cityStr}` : `${cityStr}, ${cName}`)
          : cName;
        const hits = Number(m.hits) || 1;
        const r = Math.min(5.2, 3.2 + Math.log2(hits + 1) * 0.55);
        markerItems.push(
          `<g class="vmap-marker" data-tip="${escapeAttr(locLabel)}" data-hits="${hits}" data-flag="${escapeAttr(isoToFlag(m.code))}">` +
            `<circle class="vmap-marker-hist" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(2)}" />` +
          `</g>`
        );
      });
    }

    if (hasSessionCoords) {
      const [sx, sy] = projectRobinson(g.lon, g.lat);
      const cName = resolveCountryName(g.code, g.country, zh);
      const rawCity = g.city || "";
      const cityStr = zh ? (CITY_ZH[rawCity] || rawCity) : rawCity;
      const locLabel = cityStr && cityStr !== cName && cityStr !== g.country
        ? (zh && /[\u4e00-\u9fff]/.test(cityStr) ? `${cName}·${cityStr}` : `${cityStr}, ${cName}`)
        : cName;
      markerItems.push(
        `<g class="vmap-marker is-current" data-tip="${escapeAttr(locLabel)}" data-active="1" data-flag="${escapeAttr(isoToFlag(g.code))}">` +
          `<circle class="vmap-pulse-ring" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="5.2" />` +
          `<circle class="vmap-marker-active" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="4.6" />` +
        `</g>`
      );
    }

    markersGroup.innerHTML = markerItems.join("");
    return true;
  }

  function isOwnerProxyGeo(code, city) {
    return String(code || "").trim().toUpperCase() === "SG" && /queenstown/i.test(String(city || ""));
  }

  function activateOwnerProxyExclude() {
    visitorState.ownerExcluded = true;
    visitorState.sessionGeo = null;
    persistOwnerExclude(true);
    try {
      sessionStorage.removeItem("visitor_geo_v1");
    } catch (e) {}
  }

  const CHENGDU_SELF_TEST_HITS = 5;
  const CHENGDU_SELF_TEST_UV = 3;

  function syncCloudVisitorStats() {
    if (visitorState.cloudRequested || !window.fetch || window.location.protocol === "file:") return;
    visitorState.cloudRequested = true;
    const host = window.location.hostname;
    const isLocal = !host || host === "localhost" || host === "127.0.0.1";
    const page = document.body.dataset.page || "about";
    const hitParam = isLocal || visitorState.ownerExcluded ? "0" : "1";
    const ownerParam = visitorState.ownerExcluded ? "&owner=1" : "";
    let tz = "";
    try {
      tz = (Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || "";
    } catch (e) {}
    const ul = (typeof navigator !== "undefined" && navigator.language) || "";
    const hintParams = `&tz=${encodeURIComponent(tz)}&ul=${encodeURIComponent(ul)}&ui=${encodeURIComponent(currentLang || "en")}`;
    fetch(`https://api.mengtaowu.com/visitor?hit=${hitParam}${ownerParam}&page=${encodeURIComponent(page)}${hintParams}`, {
      method: "GET",
      mode: "cors",
      cache: "no-store"
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        let proxySelfHits = 0;
        let proxySelfUv = 0;
        let chengduSelfHits = 0;
        if (Array.isArray(d.markers)) {
          const cleanMarkers = [];
          d.markers.forEach((m) => {
            if (m && isOwnerProxyGeo(m.code, m.city || m.key)) {
              proxySelfHits += Math.max(0, Number(m.hits) || 0);
              proxySelfUv += 1;
            } else if (m && String(m.code || "").toUpperCase() === "CN" && /^chengdu$/i.test(String(m.city || ""))) {
              const rawHits = Math.max(0, Number(m.hits) || 0);
              chengduSelfHits = Math.min(CHENGDU_SELF_TEST_HITS, Math.max(0, rawHits - 1));
              const adjHits = rawHits - chengduSelfHits;
              if (adjHits > 0) cleanMarkers.push({ ...m, hits: adjHits });
            } else if (m) {
              cleanMarkers.push(m);
            }
          });
          visitorState.cloudMarkers = cleanMarkers;
        }
        const totalSelfHits = proxySelfHits + chengduSelfHits;
        const totalSelfUv = proxySelfUv + (chengduSelfHits > 0 ? CHENGDU_SELF_TEST_UV : 0);
        const cleanPv = Math.max(0, (Number(d.pv) || 0) - totalSelfHits);
        const cleanUv = Math.max(0, (Number(d.uv) || 0) - totalSelfUv);
        if (cleanPv > 0) visitorState.pv = Math.max(visitorState.pv || 0, cleanPv);
        if (cleanUv > 0) visitorState.uv = Math.max(visitorState.uv || 0, cleanUv);
        if (d.countries && typeof d.countries === "object") {
          Object.keys(d.countries).forEach((cc) => {
            const code = String(cc || "").trim().toUpperCase();
            let n = Number(d.countries[cc]) || 0;
            if (code === "SG" && proxySelfHits > 0) {
              n = Math.max(0, n - proxySelfHits);
            } else if (code === "CN" && chengduSelfHits > 0) {
              n = Math.max(0, n - chengduSelfHits);
            }
            if (/^[A-Z]{2}$/.test(code) && n > 0) {
              visitorState.cloudCountries.set(code, Math.max(visitorState.cloudCountries.get(code) || 0, n));
            }
          });
        }
        if (d.geo && d.geo.code) {
          const g = d.geo;
          if (isOwnerProxyGeo(g.code, g.city || g.region)) {
            activateOwnerProxyExclude();
          } else if (!visitorState.sessionGeo) {
            visitorState.sessionGeo = {
              code: String(g.code).toUpperCase(),
              country: resolveCountryName(g.code, "", false) || g.code,
              city: g.city || g.region || "",
              lat: Number.isFinite(Number(g.lat)) ? Number(g.lat) : null,
              lon: Number.isFinite(Number(g.lon)) ? Number(g.lon) : null
            };
            try {
              sessionStorage.setItem("visitor_geo_v1", JSON.stringify(visitorState.sessionGeo));
            } catch (e) {}
          }
        }
        updateVisitorStatsDom();
        syncLiveMapMarkers();
      })
      .catch(() => {});
  }

  function fetchLiveVisitorFeeds(projId) {
    // 1. First-party permanent cumulative stats & Cloudflare edge geolocation (never resets daily)
    syncCloudVisitorStats();

    // 2. Fallback session geolocation if not yet resolved
    if (!visitorState.sessionGeo) {
      try {
        const cached = sessionStorage.getItem("visitor_geo_v1");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && isOwnerProxyGeo(parsed.code, parsed.city)) {
            activateOwnerProxyExclude();
          } else {
            visitorState.sessionGeo = parsed;
          }
        }
      } catch (e) {}
    }
    if (!visitorState.sessionGeo && !visitorState.ownerExcluded && window.fetch) {
      const applyGeo = (code, country, city, lat, lon) => {
        if (!code) return false;
        if (isOwnerProxyGeo(code, city)) {
          activateOwnerProxyExclude();
          updateVisitorStatsDom();
          syncLiveMapMarkers();
          return true;
        }
        visitorState.sessionGeo = {
          code: String(code).toUpperCase(),
          country: country || code,
          city: city || "",
          lat: Number.isFinite(lat) ? lat : null,
          lon: Number.isFinite(lon) ? lon : null
        };
        try {
          sessionStorage.setItem("visitor_geo_v1", JSON.stringify(visitorState.sessionGeo));
        } catch (e) {}
        updateVisitorStatsDom();
        syncLiveMapMarkers();
        return true;
      };
      fetch("https://get.geojs.io/v1/ip/geo.json")
        .then((r) => r.json())
        .then((d) => {
          if (!d || !applyGeo(d.country_code, d.country, d.city || d.region, parseFloat(d.latitude), parseFloat(d.longitude))) {
            throw new Error("fallback");
          }
        })
        .catch(() => {});
    }

    if (visitorState.jsonpLoaded) {
      updateVisitorStatsDom();
      return;
    }
    visitorState.jsonpLoaded = true;

    // 3. MapMyVisitors live country/location breakdown via JSONP (merged monotonically with cloud totals)
    if (projId && window.location.protocol !== "file:") {
      const mmvCb = "MmvFeedCb_" + Math.floor(Math.random() * 1e6);
      window[mmvCb] = function (payload) {
        const str = String(payload || "");
        const re = /addRealtimeVisitors\(\s*\d+\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"(\d+)"\s*,\s*"([^"]*)"\s*\)/g;
        let m;
        while ((m = re.exec(str)) !== null) {
          const loc = (m[1] || "").trim();
          const hits = Number(m[4]) || 1;
          const cc = (m[5] || m[2] || "").trim().toUpperCase();
          if (!loc || loc.toLowerCase() === "unknown location" || !cc) continue;
          const prev = visitorState.regions.get(cc);
          if (prev) {
            prev.hits += hits;
          } else {
            visitorState.regions.set(cc, { code: cc, nameEn: loc, hits });
          }
        }
        updateVisitorStatsDom();
        syncLiveMapMarkers();
        try { delete window[mmvCb]; } catch (e) {}
      };
      const msc = document.createElement("script");
      msc.async = true;
      msc.src = `https://mapmyvisitors.com/ajax/map?callback=${mmvCb}&id=${encodeURIComponent(projId)}&initial=true&mapType=widget`;
      document.head.appendChild(msc);
    }
  }

  function mountVisitorMap(root) {
    const slot = root && root.querySelector("#visitorMapSlot");
    if (!slot) return;
    const id = slot.getAttribute("data-mmv-id");
    const projId = slot.getAttribute("data-mmv-pid") || "";
    const zh = currentLang === "zh";

    updateVisitorStatsDom();
    fetchLiveVisitorFeeds(projId);

    // Optional background beacon to keep MapMyVisitors external report updated without blocking or blanking UI
    if (id && !visitorState.ownerExcluded && window.location.protocol !== "file:") {
      const host = window.location.hostname;
      if (host && host !== "localhost" && host !== "127.0.0.1") {
        const beacon = new Image();
        beacon.referrerPolicy = "no-referrer-when-downgrade";
        beacon.src = `https://mapmyvisitors.com/map.png?d=${encodeURIComponent(id)}&cl=cfd8e3&co=ffffff`;
      }
    }

    slot.innerHTML = "";
    ensureWorldMapData((paths) => {
      if (!paths || !paths.length) return;
      const eqLeft = projectRobinson(-180, 0);
      const eqRight = projectRobinson(180, 0);
      const trNLeft = projectRobinson(-180, 23.44);
      const trNRight = projectRobinson(180, 23.44);
      const trSLeft = projectRobinson(-180, -23.44);
      const trSRight = projectRobinson(180, -23.44);

      const countriesSvg = paths
        .map(([cc, d]) => `<path class="vmap-country" data-iso="${escapeAttr(cc)}" d="${d}"></path>`)
        .join("");

      slot.innerHTML = `
        <div class="vmap-zoom-controls" role="group" aria-label="${zh ? "地图缩放控制" : "Map zoom controls"}">
          <button class="vmap-zoom-btn" type="button" data-vmap-zoom="in" title="${zh ? "放大地图" : "Zoom in"}" aria-label="${zh ? "放大地图" : "Zoom in"}">+</button>
          <button class="vmap-zoom-btn" type="button" data-vmap-zoom="out" title="${zh ? "缩小地图" : "Zoom out"}" aria-label="${zh ? "缩小地图" : "Zoom out"}" disabled>−</button>
          <button class="vmap-zoom-btn vmap-zoom-reset" type="button" data-vmap-zoom="reset" title="${zh ? "复位全图" : "Reset view"}" aria-label="${zh ? "复位全图" : "Reset view"}" hidden>↺</button>
        </div>
        <svg class="visitor-world-svg" viewBox="8 12 744 256" role="img" aria-label="${zh ? "全球访客实时分布矢量地图" : "Worldwide visitor distribution vector map"}">
          <g class="vmap-graticule-layer">
            <line class="vmap-graticule" x1="${eqLeft[0].toFixed(1)}" y1="${eqLeft[1].toFixed(1)}" x2="${eqRight[0].toFixed(1)}" y2="${eqRight[1].toFixed(1)}" />
            <line class="vmap-graticule" x1="${trNLeft[0].toFixed(1)}" y1="${trNLeft[1].toFixed(1)}" x2="${trNRight[0].toFixed(1)}" y2="${trNRight[1].toFixed(1)}" />
            <line class="vmap-graticule" x1="${trSLeft[0].toFixed(1)}" y1="${trSLeft[1].toFixed(1)}" x2="${trSRight[0].toFixed(1)}" y2="${trSRight[1].toFixed(1)}" />
          </g>
          <g class="vmap-countries-layer">${countriesSvg}</g>
          <g class="vmap-markers-layer"></g>
        </svg>
        <div class="vmap-tooltip" id="vmapTooltip" aria-hidden="true"></div>
      `;

      syncLiveMapMarkers();

      const tipEl = slot.querySelector("#vmapTooltip");
      const svgEl = slot.querySelector(".visitor-world-svg");
      if (!tipEl || !svgEl) return;

      // Lightweight viewBox zoom & pan (keeps countries, borders & markers 100% vector-sharp)
      const BASE_VB = { x: 8, y: 12, w: 744, h: 256 };
      const MAX_ZOOM = 5;
      let zoomScale = 1;
      let vbX = BASE_VB.x;
      let vbY = BASE_VB.y;
      const btnIn = slot.querySelector('[data-vmap-zoom="in"]');
      const btnOut = slot.querySelector('[data-vmap-zoom="out"]');
      const btnReset = slot.querySelector('[data-vmap-zoom="reset"]');

      const applyViewBox = () => {
        const curW = BASE_VB.w / zoomScale;
        const curH = BASE_VB.h / zoomScale;
        vbX = Math.max(BASE_VB.x, Math.min(BASE_VB.x + BASE_VB.w - curW, vbX));
        vbY = Math.max(BASE_VB.y, Math.min(BASE_VB.y + BASE_VB.h - curH, vbY));
        svgEl.setAttribute("viewBox", `${vbX.toFixed(2)} ${vbY.toFixed(2)} ${curW.toFixed(2)} ${curH.toFixed(2)}`);
        svgEl.style.setProperty("--vmap-inv-scale", (1 / Math.sqrt(zoomScale)).toFixed(3));
        svgEl.classList.toggle("is-zoomed", zoomScale > 1.01);
        if (btnIn) btnIn.disabled = zoomScale >= MAX_ZOOM - 0.01;
        if (btnOut) btnOut.disabled = zoomScale <= 1.01;
        if (btnReset) btnReset.hidden = zoomScale <= 1.01;
      };

      const zoomAt = (nextScale, clientX, clientY) => {
        const clamped = Math.max(1, Math.min(MAX_ZOOM, nextScale));
        if (Math.abs(clamped - zoomScale) < 0.001) return;
        const rect = svgEl.getBoundingClientRect();
        const curW = BASE_VB.w / zoomScale;
        const curH = BASE_VB.h / zoomScale;
        const fx = rect.width > 0 && clientX != null ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) : 0.5;
        const fy = rect.height > 0 && clientY != null ? Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)) : 0.5;
        const focusX = vbX + fx * curW;
        const focusY = vbY + fy * curH;
        zoomScale = clamped;
        const nextW = BASE_VB.w / zoomScale;
        const nextH = BASE_VB.h / zoomScale;
        vbX = focusX - fx * nextW;
        vbY = focusY - fy * nextH;
        applyViewBox();
      };

      if (btnIn) btnIn.addEventListener("click", () => zoomAt(zoomScale * 1.45, null, null));
      if (btnOut) btnOut.addEventListener("click", () => zoomAt(zoomScale / 1.45, null, null));
      if (btnReset) {
        btnReset.addEventListener("click", () => {
          zoomScale = 1;
          vbX = BASE_VB.x;
          vbY = BASE_VB.y;
          applyViewBox();
        });
      }

      svgEl.addEventListener("dblclick", (ev) => {
        ev.preventDefault();
        if (zoomScale >= MAX_ZOOM - 0.1) {
          zoomScale = 1;
          vbX = BASE_VB.x;
          vbY = BASE_VB.y;
          applyViewBox();
        } else {
          zoomAt(zoomScale * 1.65, ev.clientX, ev.clientY);
        }
      });

      svgEl.addEventListener("wheel", (ev) => {
        // Only intercept wheel when already zoomed in or holding Ctrl/Meta so normal page scrolling never gets trapped
        if (zoomScale <= 1.01 && !ev.ctrlKey && !ev.metaKey) return;
        ev.preventDefault();
        const factor = ev.deltaY < 0 ? 1.22 : 1 / 1.22;
        zoomAt(zoomScale * factor, ev.clientX, ev.clientY);
      }, { passive: false });

      let dragState = null;
      svgEl.addEventListener("pointerdown", (ev) => {
        if (zoomScale <= 1.01 || ev.button !== 0) return;
        dragState = { startX: ev.clientX, startY: ev.clientY, origVbX: vbX, origVbY: vbY, pointerId: ev.pointerId };
        svgEl.classList.add("is-dragging");
        tipEl.classList.remove("is-visible");
        try { svgEl.setPointerCapture(ev.pointerId); } catch (e) {}
      });
      svgEl.addEventListener("pointermove", (ev) => {
        if (!dragState) return;
        const rect = svgEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const curW = BASE_VB.w / zoomScale;
        const curH = BASE_VB.h / zoomScale;
        vbX = dragState.origVbX - ((ev.clientX - dragState.startX) / rect.width) * curW;
        vbY = dragState.origVbY - ((ev.clientY - dragState.startY) / rect.height) * curH;
        applyViewBox();
      });
      const endDrag = (ev) => {
        if (!dragState) return;
        try { svgEl.releasePointerCapture(dragState.pointerId); } catch (e) {}
        dragState = null;
        svgEl.classList.remove("is-dragging");
      };
      svgEl.addEventListener("pointerup", endDrag);
      svgEl.addEventListener("pointercancel", endDrag);

      const positionTip = (ev) => {
        const rect = slot.getBoundingClientRect();
        const x = Math.max(48, Math.min(rect.width - 48, ev.clientX - rect.left));
        const y = Math.max(24, ev.clientY - rect.top);
        tipEl.style.left = `${x}px`;
        tipEl.style.top = `${y}px`;
      };

      svgEl.addEventListener("mousemove", (ev) => {
        const mk = ev.target.closest && ev.target.closest(".vmap-marker");
        if (mk) {
          const lbl = mk.getAttribute("data-tip") || "";
          const flag = mk.getAttribute("data-flag") || "";
          const isAct = mk.getAttribute("data-active") === "1";
          const hits = Number(mk.getAttribute("data-hits")) || 1;
          const badge = isAct
            ? (zh ? "当前会话" : "Active now")
            : (zh ? `${hits}次访问` : `${hits} ${hits === 1 ? "visit" : "visits"}`);
          tipEl.innerHTML = `${flag ? `${flag} ` : ""}${escapeAttr(lbl)}<span class="vmap-tooltip-hits">· ${escapeAttr(badge)}</span>`;
          positionTip(ev);
          tipEl.classList.add("is-visible");
          return;
        }
        const cp = ev.target.closest && ev.target.closest(".vmap-country");
        if (cp && cp.getAttribute("data-hits")) {
          const cc = cp.getAttribute("data-iso") || "";
          if (cc && cc !== "XX") {
            const hits = Number(cp.getAttribute("data-hits")) || 1;
            const cName = resolveCountryName(cc, "", zh);
            const badge = zh ? `累计${hits}次` : `${hits} ${hits === 1 ? "visit" : "visits"}`;
            tipEl.innerHTML = `${isoToFlag(cc)} ${escapeAttr(cName)}<span class="vmap-tooltip-hits">· ${escapeAttr(badge)}</span>`;
            positionTip(ev);
            tipEl.classList.add("is-visible");
            return;
          }
        }
        tipEl.classList.remove("is-visible");
      });

      svgEl.addEventListener("mouseleave", () => {
        tipEl.classList.remove("is-visible");
      });
    });
  }

  let analyticsLoaded = false;
  function initAnalytics() {
    if (analyticsLoaded) return;
    analyticsLoaded = true;
    const A = CFG.analytics || {};
    const host = window.location.hostname;
    if (!host || host === "localhost" || host === "127.0.0.1") return;
    const page = document.body.dataset.page || "about";
    if (A.enableSiteCounter !== false) {
      syncCloudVisitorStats();
    }
    // Skip third-party tracking beacons & Baidu Tongji on owner-excluded devices
    if (visitorState.ownerExcluded) return;
    // Record subpage visits on MapMyVisitors too (not just Home)
    if (page !== "about" && A.mapmyvisitorsId) {
      const beacon = new Image();
      beacon.referrerPolicy = "no-referrer-when-downgrade";
      beacon.src = `https://mapmyvisitors.com/map.png?d=${encodeURIComponent(A.mapmyvisitorsId)}&cl=cfd8e3&co=ffffff`;
    }
    if (A.goatcounterCode) {
      const gc = document.createElement("script");
      gc.async = true;
      gc.src = "https://gc.zgo.at/count.js";
      gc.setAttribute("data-goatcounter", `https://${A.goatcounterCode}.goatcounter.com/count`);
      document.body.appendChild(gc);
    }
    if (A.baiduTongjiId && !document.querySelector('script[src*="hm.baidu.com/hm.js"]')) {
      window._hmt = window._hmt || [];
      const hm = document.createElement("script");
      hm.async = true;
      hm.src = `https://hm.baidu.com/hm.js?${encodeURIComponent(A.baiduTongjiId)}`;
      document.body.appendChild(hm);
    }
  }

  function renderAll() {
    renderHeader();
    const root = document.getElementById("pageRoot");
    const page = document.body.dataset.page || "about";
    if (page === "about") renderAbout(root);
    else if (page === "research") renderResearch(root);
    else if (page === "publications") renderPublications(root);
    else if (page === "opportunities") renderOpportunities(root);
    else if (page === "resources" || page === "journals") renderJournals(root);
    renderFooter();
    initAnalytics();
  }

  document.documentElement.lang = currentLang === "zh" ? "zh-CN" : "en";
  renderAll();
})();
