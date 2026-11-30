// Clean rebuild — renders the archive from data.js. No dependencies, no build step.
(function () {
  "use strict";
  var A = window.ARCHIVE;
  var lang = "ar";
  var workFilter = "all";

  function t(bi) { return bi ? (bi[lang] || bi.ar || bi.en || "") : ""; }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function el(id) { return document.getElementById(id); }
  function catTitle(id) {
    var c = A.categories.filter(function (x) { return x.id === id; })[0];
    return c ? t(c.title) : id;
  }

  var NAV = [
    ["home", "home"], ["about", "about"], ["works", "works"],
    ["articles", "articles"], ["gatherings", "gatherings"],
    ["consult", "consult"], ["ask", "ask"]
  ];

  function renderChrome() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = lang === "ar"
      ? "الدكتور موسى نجيب موسى | قاص وروائي وباحث في الخدمة الاجتماعية"
      : "Dr. Moussa Naguib Moussa | Novelist, Storyteller & Social Work Scholar";
    el("side-badge").textContent = t(A.ui.badge);
    el("side-name").textContent = t(A.person.name);
    el("side-tagline").textContent = t(A.person.tagline);
    el("site-label").textContent = t(A.ui.siteLabel);
    el("index-label").textContent = t(A.ui.index);
    el("studio-label").textContent = t(A.ui.studio);
    el("lang-btn").textContent = lang === "ar" ? "EN" : "عربي";
    el("index-input").placeholder = t(A.ui.searchPlaceholder);
    el("main-nav").innerHTML = NAV.map(function (n) {
      return '<a href="#' + n[0] + '" data-sec="' + n[0] + '">' + esc(t(A.ui.nav[n[1]])) + "</a>";
    }).join("");
    document.querySelectorAll("[data-nav-label]").forEach(function (a) {
      a.textContent = t(A.ui.nav[a.getAttribute("data-nav-label")]);
    });
  }

  function renderHero() {
    el("hero-chips").innerHTML = A.person.heroChips.map(function (c) {
      return '<span class="chip">' + esc(t(c)) + "</span>";
    }).join("");
    el("hero-name").textContent = t(A.person.name);
    el("hero-intro").textContent = t(A.person.intro);
    el("hero-stats").innerHTML = A.person.stats.map(function (s) {
      return '<div class="card stat"><div class="n">' + esc(t(s.n)) + '</div><div class="l">' + esc(t(s.l)) + "</div></div>";
    }).join("");
    el("portrait-badge").textContent = t(A.person.portraitBadge);
    el("portrait-kicker").textContent = lang === "ar" ? "شارة" : "Honour";
    el("portrait-title").textContent = t(A.person.portraitTitle);
    el("portrait-subtitle").textContent = t(A.person.portraitSubtitle);
    var hp = el("hero-portrait");
    if (hp && A.person.heroPortraits && A.person.heroPortraits.length) {
      hp.src = A.person.heroPortraits[0];
      if (!renderHero._rot) {
        renderHero._rot = true; renderHero._i = 0;
        setInterval(function () {
          var img = el("hero-portrait"); if (!img) return;
          renderHero._i = (renderHero._i + 1) % A.person.heroPortraits.length;
          img.style.opacity = "0";
          setTimeout(function () { img.src = A.person.heroPortraits[renderHero._i]; img.style.opacity = "1"; }, 350);
        }, 4200);
      }
    }
  }

  function sectionHead(eyebrow, title, body) {
    return '<div class="section-head"><div class="eyebrow">' + esc(eyebrow) + "</div><h2>" +
      esc(title) + "</h2>" + (body ? "<p>" + esc(body) + "</p>" : "") + "</div>";
  }

  function renderAbout() {
    var edu = A.education.map(function (e) {
      return '<div class="row"><div class="year">' + esc(e.year) + "</div><div><strong>" +
        esc(t(e.title)) + "</strong><p>" + esc(t(e.detail)) + "</p></div></div>";
    }).join("");
    var awards = A.awards.map(function (a) {
      return '<div class="row"><div class="year">' + a.year + "</div><div>" + esc(t(a.title)) + "</div></div>";
    }).join("");
    var roles = A.roles.map(function (r) { return "<li>" + esc(t(r)) + "</li>"; }).join("");
    el("about").innerHTML =
      sectionHead(t(A.ui.nav.about), t(A.person.fullName), t(A.person.aboutBio)) +
      '<div class="grid two"><div class="card">' +
      (A.person.officeSection.image ? '<img class="card-img" src="' + esc(A.person.officeSection.image) + '" alt="" loading="lazy">' : "") +
      "<h3>" + esc(t(A.person.officeSection.title)) + "</h3><p>" +
      esc(t(A.person.officeSection.body)) + '</p></div>' +
      '<div class="card"><h3>' + esc(t(A.ui.roles)) + '</h3><ul class="clean">' + roles + "</ul></div></div>" +
      "<h3>" + esc(t(A.ui.education)) + '</h3><div class="timeline">' + edu + "</div>" +
      "<h3>" + esc(t(A.ui.awards)) + '</h3><div class="timeline">' + awards + "</div>";
  }

  function workCard(w) {
    var link = w.href ? '<p><a href="' + esc(w.href) + '" target="_blank" rel="noopener">' + esc(t(A.ui.original)) + "</a></p>" : "";
    var cover = w.cover
      ? '<div class="cover has-img"><img src="' + esc(w.cover) + '" alt="" loading="lazy"><span>' + w.year + "</span></div>"
      : '<div class="cover"><span>' + w.year + "</span></div>";
    return '<article class="card work" data-cat="' + w.category + '">' + cover + '<div class="cat">' + esc(catTitle(w.category)) + "</div><h3>" +
      esc(t(w.title)) + "</h3><div class=\"meta\">" + esc(t(w.publisher)) + "</div><p>" +
      esc(t(w.blurb)) + "</p>" + link + "</article>";
  }

  function renderWorks() {
    var filters = [{ id: "all", title: A.ui.all }].concat(A.categories);
    var chips = filters.map(function (f) {
      var label = f.id === "all" ? t(A.ui.all) : t(f.title);
      return '<button type="button" class="pill pill-quiet' + (workFilter === f.id ? " active" : "") +
        '" data-filter="' + f.id + '">' + esc(label) + "</button>";
    }).join("");
    var list = A.works.filter(function (w) { return workFilter === "all" || w.category === workFilter; });
    el("works").innerHTML =
      sectionHead(t(A.ui.nav.works), t(A.ui.nav.works) + " (" + A.works.length + ")", "") +
      '<div class="filters">' + chips + '</div><div class="grid works">' +
      list.map(workCard).join("") + "</div>";
    el("works").querySelectorAll("[data-filter]").forEach(function (b) {
      b.addEventListener("click", function () { workFilter = b.getAttribute("data-filter"); renderWorks(); });
    });
  }

  function renderArticles() {
    var cards = A.articles.map(function (a) {
      var body = a.body.map(function (p) { return "<p>" + esc(t(p)) + "</p>"; }).join("");
      var link = a.href ? '<p><a href="' + esc(a.href) + '" target="_blank" rel="noopener">' + esc(t(A.ui.original)) + "</a></p>" : "";
      return '<article class="card item"><div class="meta">' + esc(t(a.outlet)) + " · " + a.year +
        "</div><h3>" + esc(t(a.title)) + "</h3><p>" + esc(t(a.excerpt)) + "</p><details><summary>" +
        esc(t(A.ui.readMore)) + '</summary><div class="body">' + body + link + "</div></details></article>";
    }).join("");
    el("articles").innerHTML = sectionHead(t(A.ui.nav.articles), t(A.ui.nav.articles), "") +
      '<div class="grid two">' + cards + "</div>";
  }

  function renderGatherings() {
    var rows = A.gatherings.map(function (g) {
      return '<div class="row"><div class="year">' + g.year + "</div><div><strong>" + esc(t(g.title)) +
        "</strong> — " + esc(t(g.place)) + "<p>" + esc(t(g.summary)) + "</p></div></div>";
    }).join("");
    el("gatherings").innerHTML = sectionHead(t(A.ui.nav.gatherings), t(A.ui.nav.gatherings), "") +
      (A.gatheringsImage ? '<img class="section-img" src="' + esc(A.gatheringsImage) + '" alt="" loading="lazy">' : "") +
      '<div class="timeline">' + rows + "</div>";
  }

  function renderConsult() {
    var cards = A.services.map(function (s) {
      var fee = s.fee ? '<p class="fee">' + esc(t(A.ui.firstFee)) + ": " + s.fee + " " + esc(t(A.ui.currency)) + "</p>" : "";
      return '<article class="card item"><h3>' + esc(t(s.title)) + "</h3><p>" + esc(t(s.summary)) + "</p>" + fee + "</article>";
    }).join("");
    el("consult").innerHTML =
      sectionHead(t(A.person.centerSection.eyebrow), t(A.person.centerSection.title), t(A.person.centerSection.body)) +
      '<div class="grid two">' + cards + "</div><p>" + esc(t(A.ui.bookNote)) + "</p>";
  }

  // ---- Archive search (used by both "Ask the archive" and the index) ----
  function normalize(s) {
    return String(s || "").toLowerCase()
      .replace(/[ً-ٰٟ]/g, "")
      .replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[^a-z0-9\u0600-\u06FF ]/g, " ").replace(/\s+/g, " ").trim();
  }
  function haystack(parts) { return normalize(parts.join(" ")); }

  function searchArchive(query) {
    var q = normalize(query);
    if (!q) return [];
    var words = q.split(" ").filter(function (w) { return w.length > 1; });
    if (!words.length) words = [q];
    var scored = [];
    function score(text) {
      var h = normalize(text), s = 0;
      words.forEach(function (w) { if (h.indexOf(w) !== -1) s += 1; });
      if (h.indexOf(q) !== -1) s += 2;
      return s;
    }
    A.works.forEach(function (w) {
      var s = score([t(w.title), w.title.ar, w.title.en, t(w.blurb), t(w.publisher), catTitle(w.category), w.year].join(" "));
      if (s) scored.push({ s: s, kind: catTitle(w.category), title: t(w.title), text: w.year + " — " + t(w.blurb) });
    });
    A.articles.forEach(function (a) {
      var s = score([t(a.title), a.title.ar, a.title.en, t(a.excerpt), a.body.map(function (p) { return t(p); }).join(" "), a.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.nav.articles), title: t(a.title), text: t(a.excerpt) });
    });
    A.gatherings.forEach(function (g) {
      var s = score([t(g.title), g.title.ar, g.title.en, t(g.summary), g.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.nav.gatherings), title: t(g.title), text: t(g.summary) });
    });
    A.services.forEach(function (sv) {
      var s = score([t(sv.title), sv.title.ar, sv.title.en, t(sv.summary)].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.nav.consult), title: t(sv.title), text: t(sv.summary) });
    });
    A.awards.forEach(function (a) {
      var s = score([t(a.title), a.title.ar, a.title.en, a.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.awards), title: t(a.title), text: String(a.year) });
    });
    A.education.forEach(function (e) {
      var s = score([t(e.title), e.title.ar, e.title.en, t(e.detail), e.year].join(" "));
      if (s) scored.push({ s: s, kind: t(A.ui.education), title: t(e.title), text: t(e.detail) });
    });
    A.facts[lang].forEach(function (f) {
      var s = score(f);
      if (s >= Math.max(1, words.length - 1)) scored.push({ s: s, kind: t(A.ask.badge), title: "", text: f });
    });
    return scored.sort(function (x, y) { return y.s - x.s; }).slice(0, 8);
  }

  function resultCards(results) {
    return results.map(function (r) {
      return '<div class="card item"><div class="meta">' + esc(r.kind) + "</div>" +
        (r.title ? "<h3>" + esc(r.title) + "</h3>" : "") + "<p>" + esc(r.text) + "</p></div>";
    }).join("");
  }

  function renderAsk() {
    var prompts = A.ask.prompts[lang].map(function (p) {
      return '<button type="button" class="pill pill-quiet ask-prompt">' + esc(p) + "</button>";
    }).join("");
    el("ask").innerHTML =
      sectionHead(t(A.ask.badge), t(A.ask.title), t(A.ask.subtitle)) +
      '<form class="ask-box" id="ask-form"><input class="field" id="ask-input" type="text" placeholder="' +
      esc(t(A.ui.askPlaceholder)) + '"><button class="pill pill-sage" type="submit">' + esc(t(A.ui.askButton)) +
      '</button></form><div class="prompts">' + prompts + '</div><div class="ask-results" id="ask-results"></div>';
    function run(q) {
      var res = searchArchive(q);
      el("ask-results").innerHTML = res.length
        ? "<h3>" + esc(t(A.ui.askResults)) + "</h3>" + resultCards(res)
        : '<div class="card fact"><p>' + esc(t(A.ui.askNoResult)) + "</p></div>";
    }
    el("ask-form").addEventListener("submit", function (ev) { ev.preventDefault(); run(el("ask-input").value); });
    el("ask").querySelectorAll(".ask-prompt").forEach(function (b) {
      b.addEventListener("click", function () { el("ask-input").value = b.textContent; run(b.textContent); });
    });
  }

  function renderFooter() {
    var socials = A.socials.map(function (s) {
      return '<a class="pill pill-quiet" href="' + esc(s.href) + '" target="_blank" rel="noopener">' + esc(t(s.title)) + "</a>";
    }).join("");
    el("site-footer").innerHTML = '<div class="socials">' + socials + "</div><p>" + esc(t(A.person.footerNote)) + "</p>";
  }

  function renderAll() {
    renderChrome(); renderHero(); renderAbout(); renderWorks();
    renderArticles(); renderGatherings(); renderConsult(); renderAsk(); renderFooter();
  }

  el("lang-btn").addEventListener("click", function () {
    lang = lang === "ar" ? "en" : "ar";
    renderAll();
  });
  el("studio-btn").addEventListener("click", function () {
    var n = el("studio-note");
    n.textContent = t(A.ui.studioNote);
    n.classList.toggle("hidden");
  });
  el("index-btn").addEventListener("click", function () {
    el("index-panel").classList.toggle("hidden");
    el("index-input").focus();
  });
  el("index-input").addEventListener("input", function () {
    var q = el("index-input").value;
    var box = el("index-results");
    if (!q.trim()) { box.innerHTML = ""; return; }
    var res = searchArchive(q);
    box.innerHTML = res.length ? resultCards(res)
      : '<div class="card fact"><p>' + esc(t(A.ui.searchNoResult)) + "</p></div>";
  });

  renderAll();
})();
