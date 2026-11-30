// Archive frontend renderer — dynamically merges server-published overrides & renders all sections.
(function () {
  "use strict";

  var BASE_ARCHIVE = window.ARCHIVE;
  var A = window.mergeArchiveOverride(BASE_ARCHIVE, window.__SITE_OVERRIDE__ || null);
  var lang = "ar";
  var workFilter = "all";
  var worksExpanded = false;
  var heroIdx = 0;
  var heroTimer = null;

  // Consultation booking state
  var selectedServiceSlug = "";
  var bookingState = {
    name: "",
    email: "",
    phone: "",
    whatsapp: "",
    sameAsPhone: true,
    preferredApp: "WhatsApp",
    preferredDate: new Date().toISOString().slice(0, 10),
    preferredTime: "",
    notes: "",
    pending: false,
    error: "",
    result: null,
  };

  var TIME_SLOTS = [
    { id: "morning", ar: "صباحاً (10:00 ص – 1:00 م)", en: "Morning (10:00 AM – 1:00 PM)" },
    { id: "afternoon", ar: "ظهراً (1:00 م – 4:00 م)", en: "Afternoon (1:00 PM – 4:00 PM)" },
    { id: "evening", ar: "مساءً (5:00 م – 9:00 م)", en: "Evening (5:00 PM – 9:00 PM)" },
    { id: "night", ar: "ليلاً (9:00 م – 11:00 م)", en: "Late evening (9:00 PM – 11:00 PM)" },
  ];

  function t(bi) {
    if (!bi) return "";
    if (typeof bi === "string") return bi;
    return bi[lang] || bi.ar || bi.en || "";
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    var s = String(url || "").trim();
    if (!s) return "";
    if (/^https?:\/\//i.test(s) || /^data:image\/(png|jpeg|jpg|webp|gif|avif|svg\+xml);base64,/i.test(s)) {
      return s;
    }
    if (s.startsWith("/")) return s;
    if (/^(uploads|public|assets)\//i.test(s)) return "/" + s;
    return "";
  }

  function el(id) {
    return document.getElementById(id);
  }

  function catTitle(id) {
    var c = (A.categories || []).filter(function (x) {
      return x.id === id;
    })[0];
    return c ? t(c.title) : id;
  }

  function frameStyle(frame, fallbackFit) {
    var f = frame || {};
    var x = typeof f.x === "number" ? Math.max(0, Math.min(100, f.x)) : 50;
    var y = typeof f.y === "number" ? Math.max(0, Math.min(100, f.y)) : 20;
    var scale = typeof f.scale === "number" ? Math.max(1, Math.min(2.5, f.scale)) : 1;
    var fit = f.fit === "contain" ? "contain" : fallbackFit || "cover";
    var parts = [
      "object-fit:" + fit,
      "object-position:" + x + "% " + y + "%",
      "transform-origin:" + x + "% " + y + "%",
    ];
    if (scale !== 1) {
      parts.push("transform:scale(" + scale.toFixed(2) + ")");
    }
    return parts.join(";");
  }

  function applyThemeAndBrand() {
    var b = A.brand || {};
    var c = b.colors || {};
    var root = document.documentElement;
    if (c.primary) root.style.setProperty("--umber", c.primary);
    if (c.secondary) root.style.setProperty("--sage", c.secondary);
    if (c.canvas) root.style.setProperty("--canvas", c.canvas);
    if (c.paper) root.style.setProperty("--paper", c.paper);
    if (c.ink) root.style.setProperty("--ink", c.ink);
    if (c.muted) root.style.setProperty("--muted", c.muted);
    if (c.line) root.style.setProperty("--line", c.line);

    var radius = "1.75rem";
    if (b.cardRadius === "classic") radius = "0.9rem";
    else if (b.cardRadius === "sharp") radius = "0.35rem";
    root.style.setProperty("--radius-card", radius);

    // Update document title & description on language change
    var seoTitle = A.seo && A.seo.metaTitle ? t(A.seo.metaTitle) : "";
    document.title =
      seoTitle ||
      (lang === "ar"
        ? "الدكتور موسى نجيب موسى | قاص وروائي وباحث في الخدمة الاجتماعية"
        : "Dr. Moussa Naguib Moussa | Novelist, Storyteller & Social Work Scholar");

    var fav = safeUrl(b.favicon) || "/public/assets/aistudio/icon_76793ea4.jpg";
    var favLink = document.querySelector('link[rel="icon"]');
    if (favLink) favLink.setAttribute("href", fav.startsWith("data:") ? "/api/site-icon" : fav);

    var sideLogo = el("side-logo");
    var topLogo = el("top-logo");
    var showLogo = Boolean(b.showLogoInHeader && safeUrl(b.logoUrl));
    [sideLogo, topLogo].forEach(function (img) {
      if (!img) return;
      if (showLogo) {
        img.src = safeUrl(b.logoUrl);
        img.setAttribute("style", frameStyle(b.logoFrame, "cover"));
        img.classList.remove("hidden");
      } else {
        img.classList.add("hidden");
      }
    });
  }

  var SECTION_TARGET = {
    hero: "home",
    about: "about",
    works: "works",
    articles: "articles",
    gatherings: "gatherings",
    consult: "consult",
    ask: "ask",
  };

  var SECTION_NAV_KEY = {
    hero: "home",
    about: "about",
    works: "works",
    articles: "articles",
    gatherings: "gatherings",
    consult: "consult",
    ask: "ask",
  };

  function getOrderedSections() {
    var list = Array.isArray(A.homeSections) && A.homeSections.length
      ? A.homeSections
      : [
          { id: "hero", visible: true },
          { id: "about", visible: true },
          { id: "works", visible: true },
          { id: "articles", visible: true },
          { id: "gatherings", visible: true },
          { id: "consult", visible: true },
          { id: "ask", visible: true },
        ];
    return list;
  }

  function applySectionOrder() {
    var root = el("sections-root");
    if (!root) return;
    var ordered = getOrderedSections();
    ordered.forEach(function (sec) {
      var domId = SECTION_TARGET[sec.id];
      var node = domId ? el(domId) : null;
      if (!node) return;
      if (sec.visible === false) {
        node.classList.add("hidden");
      } else {
        node.classList.remove("hidden");
      }
      root.appendChild(node);
    });
  }

  function renderChrome() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    applyThemeAndBrand();

    var b = A.brand || {};
    var badgeTxt = t(b.siteBadge || A.ui.badge);
    el("side-badge").textContent = badgeTxt;
    if (el("top-badge")) el("top-badge").textContent = badgeTxt;
    el("side-name").textContent = t(b.siteName || A.person.name);
    el("side-tagline").textContent = t(b.siteTagline || A.person.tagline);
    el("site-label").textContent = t(b.headerLabel || A.ui.siteLabel);
    el("index-label").textContent = t(A.ui.searchShort) || (lang === "ar" ? "بحث" : "Search");
    if (el("lang-label")) {
      el("lang-label").textContent = lang === "ar" ? "EN" : "عربي";
    } else {
      el("lang-btn").textContent = lang === "ar" ? "EN" : "عربي";
    }
    el("index-input").placeholder = t(A.ui.searchPlaceholder);

    var ordered = getOrderedSections().filter(function (s) {
      return s.visible !== false && s.id !== "ask";
    });
    el("main-nav").innerHTML = ordered
      .map(function (s) {
        var domId = SECTION_TARGET[s.id];
        var navKey = SECTION_NAV_KEY[s.id];
        return (
          '<a href="#' +
          domId +
          '" data-sec="' +
          domId +
          '">' +
          esc(t(A.ui.nav[navKey])) +
          "</a>"
        );
      })
      .join("");

    document.querySelectorAll("[data-nav-label]").forEach(function (a) {
      a.textContent = t(A.ui.nav[a.getAttribute("data-nav-label")]);
    });
  }

  function getSlides() {
    if (Array.isArray(A.heroSlides) && A.heroSlides.length) {
      return A.heroSlides;
    }
    return (A.person.heroPortraits || ["/public/portraits/portrait.jpg"]).map(function (src) {
      return {
        src: src,
        alt: A.person.name,
        frame: { x: 50, y: 15, scale: 1, fit: "cover" },
      };
    });
  }

  function updateHeroSlideVisuals() {
    var slides = getSlides();
    if (!slides.length) return;
    heroIdx = heroIdx % slides.length;
    var slide = slides[heroIdx];
    var overlay = A.heroOverlay || {};

    document.querySelectorAll("#hero-slides .hero-slide").forEach(function (node, i) {
      node.classList.toggle("is-active", i === heroIdx);
    });
    document.querySelectorAll("#hero-dots .hero-dot").forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === heroIdx);
    });

    var wrap = el("hero-overlay-wrap");
    var card = el("hero-overlay-card");
    if (!wrap || !card) return;

    var badgeText = (slide.badge && t(slide.badge).trim()) || t(overlay.badge);
    var titleText = (slide.title && t(slide.title).trim()) || t(overlay.title);
    var subText = (slide.subtitle && t(slide.subtitle).trim()) || t(overlay.subtitle);

    var hasContent = Boolean(badgeText || titleText || subText);
    if (overlay.visible === false || !hasContent) {
      wrap.classList.add("hidden");
      return;
    }
    wrap.classList.remove("hidden");
    wrap.classList.toggle("no-dots", slides.length <= 1);

    var opacity = typeof overlay.opacity === "number" ? Math.max(0, Math.min(100, overlay.opacity)) : 65;
    var alpha = opacity / 100;
    card.style.backgroundColor = "rgb(44 40 36 / " + alpha.toFixed(2) + ")";
    card.style.borderColor = "rgb(255 255 255 / " + (alpha * 0.25).toFixed(2) + ")";
    card.classList.toggle("has-blur", opacity > 5);
    card.classList.toggle("low-bg", opacity < 40);

    el("portrait-badge").textContent = badgeText;
    el("portrait-badge").classList.toggle("hidden", !badgeText);
    el("portrait-title").textContent = titleText;
    el("portrait-title").classList.toggle("hidden", !titleText);
    el("portrait-subtitle").textContent = subText;
    el("portrait-subtitle").classList.toggle("hidden", !subText);
  }

  function renderHero() {
    el("hero-chips").innerHTML = (A.person.heroChips || [])
      .map(function (c) {
        return '<span class="chip">' + esc(t(c)) + "</span>";
      })
      .join("");
    el("hero-name").textContent = t(A.person.name);
    el("hero-intro").textContent = t(A.person.intro);
    el("hero-stats").innerHTML = (A.person.stats || [])
      .map(function (s) {
        return (
          '<div class="card stat"><div class="n">' +
          esc(t(s.n)) +
          '</div><div class="l">' +
          esc(t(s.l)) +
          "</div></div>"
        );
      })
      .join("");

    var slides = getSlides();
    var slidesBox = el("hero-slides");
    var dotsBox = el("hero-dots");
    if (slidesBox) {
      slidesBox.innerHTML = slides
        .map(function (s, i) {
          var src = safeUrl(s.src) || "/public/portraits/portrait.jpg";
          return (
            '<div class="hero-slide' +
            (i === heroIdx ? " is-active" : "") +
            '"><img class="hero-img" src="' +
            esc(src) +
            '" alt="' +
            esc(t(s.alt) || t(A.person.name)) +
            '" style="' +
            esc(frameStyle(s.frame, "cover")) +
            '"></div>'
          );
        })
        .join("");
    }
    if (dotsBox) {
      if (slides.length > 1) {
        dotsBox.classList.remove("hidden");
        dotsBox.innerHTML = slides
          .map(function (_, i) {
            return (
              '<button type="button" class="hero-dot' +
              (i === heroIdx ? " is-active" : "") +
              '" data-slide-idx="' +
              i +
              '" aria-label="Slide ' +
              (i + 1) +
              '"></button>'
            );
          })
          .join("");
        dotsBox.querySelectorAll("[data-slide-idx]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            heroIdx = Number(btn.getAttribute("data-slide-idx")) || 0;
            updateHeroSlideVisuals();
            startHeroTimer();
          });
        });
      } else {
        dotsBox.classList.add("hidden");
        dotsBox.innerHTML = "";
      }
    }

    updateHeroSlideVisuals();
    startHeroTimer();
  }

  function startHeroTimer() {
    if (heroTimer) {
      clearInterval(heroTimer);
      heroTimer = null;
    }
    var slides = getSlides();
    if (slides.length <= 1) return;
    heroTimer = setInterval(function () {
      var currentSlides = getSlides();
      if (!currentSlides.length) return;
      heroIdx = (heroIdx + 1) % currentSlides.length;
      updateHeroSlideVisuals();
    }, 4500);
  }

  function sectionHead(eyebrow, title, body) {
    return (
      '<div class="section-head"><div class="eyebrow">' +
      esc(eyebrow) +
      "</div><h2>" +
      esc(title) +
      "</h2>" +
      (body ? "<p>" + esc(body) + "</p>" : "") +
      "</div>"
    );
  }

  function renderAbout() {
    var edu = (A.education || [])
      .map(function (e) {
        return (
          '<div class="row"><div class="year">' +
          esc(e.year) +
          "</div><div><strong>" +
          esc(t(e.title)) +
          "</strong><p>" +
          esc(t(e.detail)) +
          "</p></div></div>"
        );
      })
      .join("");
    var awards = (A.awards || [])
      .map(function (a) {
        return '<div class="row"><div class="year">' + esc(a.year) + "</div><div>" + esc(t(a.title)) + "</div></div>";
      })
      .join("");
    var roles = (A.roles || [])
      .map(function (r) {
        return "<li>" + esc(t(r)) + "</li>";
      })
      .join("");

    var officeImgSrc = safeUrl(A.person.officeSection && A.person.officeSection.image);
    var officeImgHtml = officeImgSrc
      ? '<div class="img-frame-wrap"><img class="card-img" src="' +
        esc(officeImgSrc) +
        '" alt="' +
        esc(t(A.person.officeSection.title)) +
        '" loading="lazy" style="' +
        esc(frameStyle(A.person.officeSection.imageFrame, "cover")) +
        '"></div>'
      : "";

    el("about").innerHTML =
      sectionHead(t(A.ui.nav.about), t(A.person.fullName), t(A.person.aboutBio)) +
      '<div class="grid two"><div class="card">' +
      officeImgHtml +
      "<h3>" +
      esc(t(A.person.officeSection.title)) +
      "</h3><p>" +
      esc(t(A.person.officeSection.body)) +
      '</p></div>' +
      '<div class="card"><h3>' +
      esc(t(A.ui.roles)) +
      '</h3><ul class="clean">' +
      roles +
      "</ul></div></div>" +
      "<h3>" +
      esc(t(A.ui.education)) +
      '</h3><div class="timeline">' +
      edu +
      "</div>" +
      "<h3>" +
      esc(t(A.ui.awards)) +
      '</h3><div class="timeline">' +
      awards +
      "</div>";
  }

  function workCard(w) {
    var dlHref = safeUrl(w.downloadUrl || w.href);
    var isPdf = dlHref && (dlHref.indexOf("/uploads/pdfs/") !== -1 || /\.pdf(\?|$)/i.test(dlHref));
    var dlLabel = isPdf
      ? t(A.ui.downloadPdf) || (lang === "ar" ? "تحميل نسخة PDF" : "Download PDF")
      : t(A.ui.downloadBook) || (lang === "ar" ? "تحميل الكتاب" : "Download book");
    var link = dlHref
      ? '<p><a class="pill pill-quiet work-dl" href="' +
        esc(dlHref) +
        '"' +
        (isPdf ? ' download="' + esc(w.pdfName || (w.slug || "book") + ".pdf") + '"' : ' target="_blank" rel="noopener"') +
        ">⬇ " +
        esc(dlLabel) +
        "</a></p>"
      : "";
    var coverSrc = safeUrl(w.cover);
    var cover = coverSrc
      ? '<div class="cover has-img"><img src="' +
        esc(coverSrc) +
        '" alt="' +
        esc(t(w.title)) +
        '" loading="lazy" style="' +
        esc(frameStyle(w.coverFrame, "contain")) +
        '"><span>' +
        esc(w.year) +
        "</span></div>"
      : '<div class="cover"><span>' + esc(w.year) + "</span></div>";
    return (
      '<article class="card work" data-cat="' +
      esc(w.category) +
      '">' +
      cover +
      '<div class="cat">' +
      esc(catTitle(w.category)) +
      "</div><h3>" +
      esc(t(w.title)) +
      '</h3><div class="meta">' +
      esc(t(w.publisher)) +
      "</div><p>" +
      esc(t(w.blurb)) +
      "</p>" +
      link +
      "</article>"
    );
  }

  function renderWorks() {
    var filters = [{ id: "all", title: A.ui.all }].concat(A.categories || []);
    var chips = filters
      .map(function (f) {
        var label = f.id === "all" ? t(A.ui.all) : t(f.title);
        return (
          '<button type="button" class="pill pill-quiet' +
          (workFilter === f.id ? " active" : "") +
          '" data-filter="' +
          esc(f.id) +
          '">' +
          esc(label) +
          "</button>"
        );
      })
      .join("");

    var allWorks = A.works || [];
    var hasOnHomeFlag = allWorks.some(function (w) {
      return typeof w.onHome === "boolean";
    });
    var visibleList = [];
    var hasMore = false;
    var remaining = 0;

    if (workFilter === "all") {
      var homeWorks = hasOnHomeFlag
        ? allWorks.filter(function (w) { return w.onHome === true; })
        : allWorks.slice(0, typeof A.homeWorksLimit === "number" ? A.homeWorksLimit : 8);
      var otherWorks = hasOnHomeFlag
        ? allWorks.filter(function (w) { return w.onHome !== true; })
        : allWorks.slice(homeWorks.length);

      hasMore = otherWorks.length > 0;
      remaining = otherWorks.length;
      visibleList = !hasMore || worksExpanded ? homeWorks.concat(otherWorks) : homeWorks;
    } else {
      visibleList = allWorks
        .filter(function (w) { return w.category === workFilter; })
        .sort(function (a, b) {
          return (b.onHome ? 1 : 0) - (a.onHome ? 1 : 0);
        });
    }

    var moreBtnHtml = "";
    if (hasMore) {
      var moreLabel = worksExpanded
        ? t(A.ui.lessWorks) || (lang === "ar" ? "عرض أقل" : "Show less")
        : (t(A.ui.moreWorks) || (lang === "ar" ? "المزيد" : "More")) + " (" + remaining + ")";
      moreBtnHtml =
        '<div class="works-more-wrap"><button type="button" class="pill pill-primary" id="works-more-btn">' +
        esc(moreLabel) +
        "</button></div>";
    }

    el("works").innerHTML =
      sectionHead(t(A.ui.nav.works), t(A.ui.nav.works) + " (" + allWorks.length + ")", "") +
      '<div class="filters">' +
      chips +
      '</div><div class="grid works">' +
      visibleList.map(workCard).join("") +
      "</div>" +
      moreBtnHtml;

    el("works")
      .querySelectorAll("[data-filter]")
      .forEach(function (b) {
        b.addEventListener("click", function () {
          workFilter = b.getAttribute("data-filter");
          worksExpanded = false;
          renderWorks();
        });
      });

    var moreBtn = el("works-more-btn");
    if (moreBtn) {
      moreBtn.addEventListener("click", function () {
        worksExpanded = !worksExpanded;
        renderWorks();
      });
    }
  }

  function renderArticles() {
    var cards = (A.articles || [])
      .map(function (a) {
        var body = (a.body || [])
          .map(function (p) {
            return "<p>" + esc(t(p)) + "</p>";
          })
          .join("");
        var extHref = safeUrl(a.href);
        var link = extHref
          ? '<p><a href="' + esc(extHref) + '" target="_blank" rel="noopener">' + esc(t(A.ui.original)) + "</a></p>"
          : "";
        return (
          '<article class="card item"><div class="meta">' +
          esc(t(a.outlet)) +
          " · " +
          esc(a.year) +
          "</div><h3>" +
          esc(t(a.title)) +
          "</h3><p>" +
          esc(t(a.excerpt)) +
          "</p><details><summary>" +
          esc(t(A.ui.readMore)) +
          '</summary><div class="body">' +
          body +
          link +
          "</div></details></article>"
        );
      })
      .join("");
    el("articles").innerHTML =
      sectionHead(t(A.ui.nav.articles), t(A.ui.nav.articles), "") + '<div class="grid two">' + cards + "</div>";
  }

  function renderGatherings() {
    var rows = (A.gatherings || [])
      .map(function (g) {
        return (
          '<div class="row"><div class="year">' +
          esc(g.year) +
          "</div><div><strong>" +
          esc(t(g.title)) +
          "</strong> — " +
          esc(t(g.place)) +
          "<p>" +
          esc(t(g.summary)) +
          "</p></div></div>"
        );
      })
      .join("");

    var imgSrc = A.showGatheringsImage !== false ? safeUrl(A.gatheringsImage) : "";
    var imgHtml = imgSrc
      ? '<div class="section-img-wrap"><img class="section-img" src="' +
        esc(imgSrc) +
        '" alt="' +
        esc(t(A.ui.nav.gatherings)) +
        '" loading="lazy" style="' +
        esc(frameStyle(A.gatheringsImageFrame, "cover")) +
        '"></div>'
      : "";

    el("gatherings").innerHTML =
      sectionHead(t(A.ui.nav.gatherings), t(A.ui.nav.gatherings), "") +
      imgHtml +
      '<div class="timeline">' +
      rows +
      "</div>";
  }

  function renderConsult() {
    var services = A.services || [];
    if (selectedServiceSlug && !services.some(function (s) { return s.slug === selectedServiceSlug; })) {
      selectedServiceSlug = "";
    }
    var selectedService = services.filter(function (s) {
      return s.slug === selectedServiceSlug;
    })[0];

    if (!bookingState.preferredTime) {
      bookingState.preferredTime = lang === "ar" ? TIME_SLOTS[2].ar : TIME_SLOTS[2].en;
    }

    // IMPORTANT: Do NOT display any fee/price on the main service cards!
    var cards = services
      .map(function (s) {
        var active = s.slug === selectedServiceSlug;
        var ctaLabel = active
          ? lang === "ar"
            ? "تم الاختيار — أكمل الحجز أدناه ↓"
            : "Selected — complete booking below ↓"
          : lang === "ar"
            ? "اختر هذه الاستشارة للحجز"
            : "Select to book consultation";
        return (
          '<button type="button" class="card service-card' +
          (active ? " is-selected" : "") +
          '" data-service-slug="' +
          esc(s.slug) +
          '"><div><h3>' +
          esc(t(s.title)) +
          "</h3><p>" +
          esc(t(s.summary)) +
          '</p></div><div class="service-cta">' +
          esc(ctaLabel) +
          "</div></button>"
        );
      })
      .join("");

    // Fee box: ONLY displays fee when the visitor has selected a service to book!
    var feeBoxHtml = selectedService
      ? '<div class="consult-fee-box"><div class="consult-fee-label">' +
        esc(t(A.ui.firstFee)) +
        '</div><div class="consult-fee-val">' +
        esc(
          typeof selectedService.fee === "number"
            ? selectedService.fee + " " + (selectedService.currency || t(A.ui.currency) || "EGP")
            : lang === "ar"
              ? "يُحدد عند التواصل"
              : "Confirmed on contact"
        ) +
        "</div></div>"
      : '<div class="consult-fee-box is-empty"><div class="consult-fee-label">' +
        esc(
          lang === "ar"
            ? "تظهر قيمة الاستشارة الأولى عند اختيار الخدمة وبدء الحجز"
            : "First consultation fee appears when selecting a service to book"
        ) +
        "</div></div>";

    var serviceOptions =
      '<option value="">' +
      esc(lang === "ar" ? "— اختر نوع الاستشارة —" : "— Select consultation type —") +
      "</option>" +
      services
        .map(function (s) {
          return (
            '<option value="' +
            esc(s.slug) +
            '"' +
            (s.slug === selectedServiceSlug ? " selected" : "") +
            ">" +
            esc(t(s.title)) +
            "</option>"
          );
        })
        .join("");

    var timeOptions = TIME_SLOTS.map(function (slot) {
      var val = lang === "ar" ? slot.ar : slot.en;
      return (
        '<option value="' +
        esc(val) +
        '"' +
        (bookingState.preferredTime === val ? " selected" : "") +
        ">" +
        esc(val) +
        "</option>"
      );
    }).join("");

    var appButtons = [
      { id: "WhatsApp", label: "WhatsApp" },
      { id: "Imo", label: "Imo" },
      { id: "Botim", label: "Botim" },
      { id: "Phone", label: lang === "ar" ? "اتصال هاتفي" : "Phone" },
    ]
      .map(function (ap) {
        return (
          '<button type="button" class="app-btn' +
          (bookingState.preferredApp === ap.id ? " is-active" : "") +
          '" data-app-id="' +
          ap.id +
          '">' +
          esc(ap.label) +
          "</button>"
        );
      })
      .join("");

    var resultHtml = "";
    if (bookingState.result) {
      var r = bookingState.result;
      var mailBtn = r.recipientEmail
        ? '<p style="margin-top:0.85rem"><a class="pill pill-sage" href="mailto:' +
          encodeURIComponent(r.recipientEmail) +
          "?subject=" +
          encodeURIComponent((lang === "ar" ? "حجز استشارة: " : "Consultation booking: ") + r.serviceTitle) +
          "&body=" +
          encodeURIComponent(r.summaryText) +
          '">' +
          esc(lang === "ar" ? "إرسال نسخة عبر البريد الإلكتروني" : "Send copy via email") +
          "</a></p>"
        : "";
      resultHtml =
        '<div class="consult-result"><h4>' +
        esc(
          lang === "ar"
            ? "تم تسجيل طلب الحجز بنجاح (" + r.id + ")"
            : "Booking request recorded (" + r.id + ")"
        ) +
        "</h4><p>" +
        esc(r.message) +
        "</p><pre>" +
        esc(r.summaryText) +
        "</pre>" +
        mailBtn +
        "</div>";
    }

    el("consult").innerHTML =
      sectionHead(t(A.person.centerSection.eyebrow), t(A.person.centerSection.title), t(A.person.centerSection.body)) +
      '<div class="grid two">' +
      cards +
      "</div>" +
      '<form class="card consult-form" id="consult-booking-form">' +
      '<div class="consult-form-head"><div><div class="eyebrow" style="color:var(--sage);font-weight:800;font-size:0.85rem">' +
      esc(lang === "ar" ? "استمارة حجز جلسة استشارية" : "Consultation Booking Form") +
      "</div><h3 style=\"margin:0.2rem 0 0;font-size:1.35rem\">" +
      esc(lang === "ar" ? "احجز موعد استشارتك الآن" : "Book your consultation session") +
      "</h3></div>" +
      feeBoxHtml +
      "</div>" +
      '<div class="form-grid-2">' +
      '<label class="form-field"><span>' +
      esc(lang === "ar" ? "الاسم الكامل" : "Full name") +
      '</span><input class="field" id="c-name" required value="' +
      esc(bookingState.name) +
      '" placeholder="' +
      esc(lang === "ar" ? "الاسم ثلاثي أو رباعي" : "Your full name") +
      '"></label>' +
      '<label class="form-field"><span>' +
      esc(lang === "ar" ? "نوع الاستشارة" : "Consultation type") +
      '</span><select class="field" id="c-service" required>' +
      serviceOptions +
      "</select></label>" +
      "</div>" +
      '<div class="form-grid-2">' +
      '<label class="form-field"><span>' +
      esc(lang === "ar" ? "التاريخ المفضل للتواصل" : "Preferred date") +
      '</span><input class="field" id="c-date" type="date" required value="' +
      esc(bookingState.preferredDate) +
      '"></label>' +
      '<label class="form-field"><span>' +
      esc(lang === "ar" ? "الموعد المفضل للتواصل" : "Preferred time") +
      '</span><select class="field" id="c-time">' +
      timeOptions +
      "</select></label>" +
      "</div>" +
      '<div class="form-grid-2">' +
      '<label class="form-field"><span>' +
      esc(lang === "ar" ? "البريد الإلكتروني" : "Email address") +
      '</span><input class="field" id="c-email" type="email" dir="ltr" required value="' +
      esc(bookingState.email) +
      '" placeholder="name@example.com"></label>' +
      '<label class="form-field"><span>' +
      esc(lang === "ar" ? "رقم الهاتف" : "Phone number") +
      '</span><input class="field" id="c-phone" type="tel" dir="ltr" required value="' +
      esc(bookingState.phone) +
      '" placeholder="+20 1..."></label>' +
      "</div>" +
      '<div class="form-grid-2">' +
      '<div class="form-field"><div class="form-field-row"><span>' +
      esc(lang === "ar" ? "رقم واتساب" : "WhatsApp number") +
      '</span><label class="check-inline"><input type="checkbox" id="c-same"' +
      (bookingState.sameAsPhone ? " checked" : "") +
      "><span>" +
      esc(lang === "ar" ? "نفس رقم الهاتف" : "Same as phone") +
      '</span></label></div><input class="field" id="c-whatsapp" type="tel" dir="ltr"' +
      (bookingState.sameAsPhone ? " disabled" : " required") +
      ' value="' +
      esc(bookingState.sameAsPhone ? bookingState.phone : bookingState.whatsapp) +
      '" placeholder="+20 1..."></div>' +
      '<div class="form-field"><span>' +
      esc(lang === "ar" ? "تطبيق المراسلة المفضل" : "Preferred messaging app") +
      '</span><div class="app-picker">' +
      appButtons +
      "</div></div>" +
      "</div>" +
      '<label class="form-field"><span>' +
      esc(lang === "ar" ? "وصف موجز للموضوع أو الحالة (سرّي)" : "Brief case notes (confidential)") +
      '</span><textarea class="field" id="c-notes" rows="3" placeholder="' +
      esc(lang === "ar" ? "اكتب بإيجاز المشكلة أو الاستشارة المطلوبة…" : "Briefly describe your inquiry…") +
      '">' +
      esc(bookingState.notes) +
      "</textarea></label>" +
      (bookingState.error ? '<p class="form-error">' + esc(bookingState.error) + "</p>" : "") +
      '<div><button type="submit" class="pill pill-primary" id="c-submit"' +
      (bookingState.pending ? " disabled" : "") +
      ">" +
      esc(
        bookingState.pending
          ? lang === "ar"
            ? "جارٍ إرسال الطلب…"
            : "Submitting…"
          : lang === "ar"
            ? "تأكيد وإرسال طلب الاستشارة"
            : "Submit consultation request"
      ) +
      "</button></div>" +
      resultHtml +
      "</form>";

    // Wire service card clicks
    el("consult")
      .querySelectorAll("[data-service-slug]")
      .forEach(function (btn) {
        btn.addEventListener("click", function () {
          selectedServiceSlug = btn.getAttribute("data-service-slug") || "";
          bookingState.error = "";
          renderConsult();
          var formEl = el("consult-booking-form");
          if (formEl) formEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      });

    // Wire form fields
    var svcSel = el("c-service");
    if (svcSel) {
      svcSel.addEventListener("change", function () {
        selectedServiceSlug = svcSel.value;
        bookingState.error = "";
        renderConsult();
      });
    }
    var nameIn = el("c-name");
    if (nameIn) nameIn.addEventListener("input", function () { bookingState.name = nameIn.value; });
    var emailIn = el("c-email");
    if (emailIn) emailIn.addEventListener("input", function () { bookingState.email = emailIn.value; });
    var phoneIn = el("c-phone");
    var waIn = el("c-whatsapp");
    if (phoneIn) {
      phoneIn.addEventListener("input", function () {
        bookingState.phone = phoneIn.value;
        if (bookingState.sameAsPhone && waIn) waIn.value = phoneIn.value;
      });
    }
    if (waIn) waIn.addEventListener("input", function () { bookingState.whatsapp = waIn.value; });
    var sameChk = el("c-same");
    if (sameChk) {
      sameChk.addEventListener("change", function () {
        bookingState.sameAsPhone = sameChk.checked;
        if (waIn) {
          waIn.disabled = bookingState.sameAsPhone;
          waIn.required = !bookingState.sameAsPhone;
          if (bookingState.sameAsPhone) waIn.value = bookingState.phone;
          else waIn.value = bookingState.whatsapp;
        }
      });
    }
    var dateIn = el("c-date");
    if (dateIn) dateIn.addEventListener("change", function () { bookingState.preferredDate = dateIn.value; });
    var timeSel = el("c-time");
    if (timeSel) timeSel.addEventListener("change", function () { bookingState.preferredTime = timeSel.value; });
    var notesIn = el("c-notes");
    if (notesIn) notesIn.addEventListener("input", function () { bookingState.notes = notesIn.value; });

    el("consult")
      .querySelectorAll("[data-app-id]")
      .forEach(function (btn) {
        btn.addEventListener("click", function () {
          bookingState.preferredApp = btn.getAttribute("data-app-id") || "WhatsApp";
          el("consult")
            .querySelectorAll("[data-app-id]")
            .forEach(function (b) {
              b.classList.toggle("is-active", b === btn);
            });
        });
      });

    var form = el("consult-booking-form");
    if (form) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (bookingState.pending) return;
        var svc = (A.services || []).filter(function (s) {
          return s.slug === selectedServiceSlug;
        })[0];
        if (!svc) {
          bookingState.error =
            lang === "ar" ? "يرجى اختيار نوع الاستشارة المطلوبة أولاً." : "Please select a consultation type first.";
          renderConsult();
          return;
        }
        var effectiveWa = bookingState.sameAsPhone ? bookingState.phone.trim() : bookingState.whatsapp.trim();
        if (!bookingState.name.trim() || !bookingState.email.trim() || !bookingState.phone.trim() || !effectiveWa) {
          bookingState.error =
            lang === "ar"
              ? "يرجى استكمال الاسم والبريد الإلكتروني ورقم الهاتف ورقم واتساب."
              : "Please complete your name, email, phone, and WhatsApp number.";
          renderConsult();
          return;
        }

        bookingState.pending = true;
        bookingState.error = "";
        bookingState.result = null;
        renderConsult();

        fetch("/api/consultations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: bookingState.name.trim(),
            email: bookingState.email.trim(),
            phone: bookingState.phone.trim(),
            whatsapp: effectiveWa,
            preferredApp: bookingState.preferredApp,
            serviceSlug: svc.slug,
            serviceTitle: t(svc.title),
            firstFee: typeof svc.fee === "number" ? svc.fee : null,
            currency: svc.currency || "EGP",
            preferredDate: bookingState.preferredDate,
            preferredTime: bookingState.preferredTime,
            notes: bookingState.notes.trim(),
            fallbackRecipientEmail: A.consultationEmail || "",
          }),
        })
          .then(function (res) {
            return res.json().then(function (data) {
              return { ok: res.ok, data: data };
            });
          })
          .then(function (resp) {
            if (!resp.ok || !resp.data.ok) {
              throw new Error("submit_failed");
            }
            var feeVal =
              typeof resp.data.firstFee === "number"
                ? resp.data.firstFee + " " + (resp.data.currency || "EGP")
                : typeof svc.fee === "number"
                  ? svc.fee + " " + (svc.currency || "EGP")
                  : lang === "ar"
                    ? "يُحدد عند التواصل"
                    : "Confirmed upon contact";
            var summaryText = [
              lang === "ar"
                ? "طلب حجز استشارة — مركز الدكتور موسى نجيب موسى"
                : "Consultation Booking Request — Dr. Moussa Naguib Moussa Center",
              (lang === "ar" ? "الاسم: " : "Name: ") + bookingState.name.trim(),
              (lang === "ar" ? "نوع الاستشارة: " : "Type: ") + t(svc.title),
              (lang === "ar" ? "قيمة الاستشارة الأولى: " : "First fee: ") + feeVal,
              (lang === "ar" ? "الموعد المفضل: " : "Preferred time: ") +
                bookingState.preferredDate +
                " (" +
                bookingState.preferredTime +
                ")",
              (lang === "ar" ? "البريد الإلكتروني: " : "Email: ") + bookingState.email.trim(),
              (lang === "ar" ? "الهاتف: " : "Phone: ") + bookingState.phone.trim(),
              (lang === "ar" ? "واتساب: " : "WhatsApp: ") + effectiveWa,
              (lang === "ar" ? "التطبيق المفضل: " : "Preferred app: ") + bookingState.preferredApp,
              (lang === "ar" ? "الملاحظات: " : "Notes: ") + (bookingState.notes.trim() || "—"),
            ].join("\n");

            var msg = resp.data.recipientEmail
              ? resp.data.emailSent
                ? lang === "ar"
                  ? "تم إرسال تفاصيل الاستشارة إلى البريد الإلكتروني المعتمد: " + resp.data.recipientEmail
                  : "Details were sent to the configured email: " + resp.data.recipientEmail
                : lang === "ar"
                  ? "تم حفظ الطلب في سجل الاستشارات الموجّه إلى (" + resp.data.recipientEmail + "). يمكنك أيضاً إرسال نسخة عبر البريد بالأسفل."
                  : "Request saved for (" + resp.data.recipientEmail + "). You can also send a copy via email below."
              : lang === "ar"
                ? "تم حفظ الطلب في سجل الاستشارات بلوحة التحكم. سيتواصل معك المختص في الموعد المحدد."
                : "Request saved in the center log. You will be contacted at your preferred time.";

            bookingState.result = {
              id: resp.data.id,
              recipientEmail: resp.data.recipientEmail || "",
              serviceTitle: t(svc.title),
              message: msg,
              summaryText: summaryText,
            };
          })
          .catch(function () {
            bookingState.error =
              lang === "ar"
                ? "تعذر إرسال طلب الحجز. يرجى مراجعة البيانات والمحاولة مرة أخرى."
                : "Could not submit the booking request. Please check your details and try again.";
          })
          .finally(function () {
            bookingState.pending = false;
            renderConsult();
          });
      });
    }
  }

  // ---- Archive search (used by both "Ask the archive" and the index) ----
  function normalize(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[ً-ٰٟ]/g, "")
      .replace(/[إأآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[^a-z0-9\u0600-\u06FF ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function searchArchive(query) {
    var q = normalize(query);
    if (!q) return [];
    var words = q.split(" ").filter(function (w) {
      return w.length > 1;
    });
    if (!words.length) words = [q];
    var scored = [];
    function score(text) {
      var h = normalize(text);
      var s = 0;
      words.forEach(function (w) {
        if (h.indexOf(w) !== -1) s += 1;
      });
      if (h.indexOf(q) !== -1) s += 2;
      return s;
    }
    (A.works || []).forEach(function (w) {
      var s = score([t(w.title), w.title.ar, w.title.en, t(w.blurb), t(w.publisher), catTitle(w.category), w.year].join(" "));
      if (s) scored.push({ s: s, kind: catTitle(w.category), title: t(w.title), text: w.year + " — " + t(w.blurb) });
    });
    (A.articles || []).forEach(function (a) {
      var s = score([t(a.title), a.title.ar, a.title.en, t(a.excerpt), (a.body || []).map(function (p) { return t(p); }).join(" "), a.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.nav.articles), title: t(a.title), text: t(a.excerpt) });
    });
    (A.gatherings || []).forEach(function (g) {
      var s = score([t(g.title), g.title.ar, g.title.en, t(g.summary), g.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.nav.gatherings), title: t(g.title), text: t(g.summary) });
    });
    (A.services || []).forEach(function (sv) {
      var s = score([t(sv.title), sv.title.ar, sv.title.en, t(sv.summary)].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.nav.consult), title: t(sv.title), text: t(sv.summary) });
    });
    (A.awards || []).forEach(function (a) {
      var s = score([t(a.title), a.title.ar, a.title.en, a.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.awards), title: t(a.title), text: String(a.year) });
    });
    (A.education || []).forEach(function (e) {
      var s = score([t(e.title), e.title.ar, e.title.en, t(e.detail), e.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.education), title: t(e.title), text: t(e.detail) });
    });
    ((A.facts && A.facts[lang]) || []).forEach(function (f) {
      var s = score(f);
      if (s >= Math.max(1, words.length - 1)) scored.push({ s: s, kind: t(A.ask.badge), title: "", text: f });
    });
    return scored
      .sort(function (x, y) {
        return y.s - x.s;
      })
      .slice(0, 8);
  }

  function resultCards(results) {
    return results
      .map(function (r) {
        return (
          '<div class="card item"><div class="meta">' +
          esc(r.kind) +
          "</div>" +
          (r.title ? "<h3>" + esc(r.title) + "</h3>" : "") +
          "<p>" +
          esc(r.text) +
          "</p></div>"
        );
      })
      .join("");
  }

  function renderAsk() {
    var prompts = ((A.ask && A.ask.prompts && A.ask.prompts[lang]) || [])
      .map(function (p) {
        return '<button type="button" class="pill pill-quiet ask-prompt">' + esc(p) + "</button>";
      })
      .join("");
    el("ask").innerHTML =
      sectionHead(t(A.ask.badge), t(A.ask.title), t(A.ask.subtitle)) +
      '<form class="ask-box" id="ask-form"><input class="field" id="ask-input" type="text" placeholder="' +
      esc(t(A.ui.askPlaceholder)) +
      '"><button class="pill pill-sage" type="submit">' +
      esc(t(A.ui.askButton)) +
      '</button></form><div class="prompts">' +
      prompts +
      '</div><div class="ask-results" id="ask-results"></div>';
    function run(q) {
      var res = searchArchive(q);
      el("ask-results").innerHTML = res.length
        ? "<h3>" + esc(t(A.ui.askResults)) + "</h3>" + resultCards(res)
        : '<div class="card fact"><p>' + esc(t(A.ui.askNoResult)) + "</p></div>";
    }
    el("ask-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      run(el("ask-input").value);
    });
    el("ask")
      .querySelectorAll(".ask-prompt")
      .forEach(function (b) {
        b.addEventListener("click", function () {
          el("ask-input").value = b.textContent;
          run(b.textContent);
        });
      });
  }

  function renderFooter() {
    var socials = (A.socials || [])
      .map(function (s) {
        var href = safeUrl(s.href);
        if (!href) return "";
        return (
          '<a class="pill pill-quiet" href="' +
          esc(href) +
          '" target="_blank" rel="noopener">' +
          esc(t(s.title)) +
          "</a>"
        );
      })
      .join("");
    var footerNote = (A.brand && A.brand.footerNote) || A.person.footerNote;
    el("site-footer").innerHTML =
      '<div class="socials">' + socials + "</div><p>" + esc(t(footerNote)) + "</p>";
  }

  function renderAll() {
    applySectionOrder();
    renderChrome();
    renderHero();
    renderAbout();
    renderWorks();
    renderArticles();
    renderGatherings();
    renderConsult();
    renderAsk();
    renderFooter();
  }

  el("lang-btn").addEventListener("click", function () {
    lang = lang === "ar" ? "en" : "ar";
    bookingState.preferredTime = lang === "ar" ? TIME_SLOTS[2].ar : TIME_SLOTS[2].en;
    renderAll();
  });

  el("index-btn").addEventListener("click", function () {
    el("index-panel").classList.toggle("hidden");
    el("index-input").focus();
  });

  el("index-input").addEventListener("input", function () {
    var q = el("index-input").value;
    var box = el("index-results");
    if (!q.trim()) {
      box.innerHTML = "";
      return;
    }
    var res = searchArchive(q);
    box.innerHTML = res.length
      ? resultCards(res)
      : '<div class="card fact"><p>' + esc(t(A.ui.searchNoResult)) + "</p></div>";
  });

  renderAll();

  if (typeof window.__SITE_OVERRIDE__ === "undefined") {
    fetch("/api/site")
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && data.override) {
          A = window.mergeArchiveOverride(BASE_ARCHIVE, data.override);
          renderAll();
        }
      })
      .catch(function () {});
  }
})();
