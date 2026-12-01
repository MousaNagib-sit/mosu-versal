// Supervisor Control Panel & Editorial Studio — authenticates via /api/auth/login (in-memory Bearer token).
(function () {
  "use strict";

  var BASE = window.ARCHIVE;
  var root = document.getElementById("studio-app");

  var authToken = null;
  var authUsername = "";
  var draft = window.cloneArchive(BASE);
  var activeTab = "hero";
  var selectedWorkIdx = 0;
  var selectedArticleIdx = 0;
  var selectedGatheringIdx = 0;
  var selectedServiceIdx = 0;
  var bookings = [];
  var bookingsFilter = "all";
  var bookingsLoaded = false;
  var dirty = false;
  var busy = false;
  var statusText = "";
  var statusIsWarn = false;
  var serpLang = "ar";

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

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function normalizeFrame(f) {
    var obj = f || {};
    return {
      x: typeof obj.x === "number" ? Math.max(0, Math.min(100, obj.x)) : 50,
      y: typeof obj.y === "number" ? Math.max(0, Math.min(100, obj.y)) : 20,
      scale: typeof obj.scale === "number" ? Math.max(1, Math.min(2.4, obj.scale)) : 1,
      fit: obj.fit === "contain" ? "contain" : "cover",
    };
  }

  function frameCss(f) {
    var n = normalizeFrame(f);
    return (
      "object-fit:" + n.fit +
      ";object-position:" + n.x + "% " + n.y + "%" +
      ";transform-origin:" + n.x + "% " + n.y + "%" +
      (n.scale !== 1 ? ";transform:scale(" + n.scale.toFixed(2) + ")" : "")
    );
  }

  function markDirty(msg) {
    dirty = true;
    if (msg !== undefined) {
      statusText = msg;
      statusIsWarn = false;
    }
    var badge = document.getElementById("dirty-indicator");
    if (badge) {
      badge.textContent = "تعديلات غير منشورة";
      badge.className = "status-msg is-warn";
    }
  }

  function setStatus(msg, isWarn) {
    statusText = msg;
    statusIsWarn = Boolean(isWarn);
    var el = document.getElementById("studio-status");
    if (el) {
      el.textContent = msg;
      el.className = "status-msg" + (isWarn ? " is-warn" : "");
    }
  }

  function apiFetch(url, options) {
    var opts = options || {};
    var headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (authToken) {
      headers["Authorization"] = "Bearer " + authToken;
    }
    return fetch(url, Object.assign({}, opts, { headers: headers })).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { status: res.status, ok: res.ok, data: data };
      });
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("file read failed")); };
      reader.readAsDataURL(file);
    });
  }

  function compressImageFile(file, maxDim, quality) {
    return readFileAsDataUrl(file).then(function (rawUrl) {
      return new Promise(function (resolve, reject) {
        var img = new Image();
        img.onload = function () {
          var natW = img.naturalWidth || img.width || maxDim;
          var natH = img.naturalHeight || img.height || maxDim;
          var scale = Math.min(1, maxDim / Math.max(1, natW, natH));
          var canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(natW * scale));
          canvas.height = Math.max(1, Math.round(natH * scale));
          var ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve({
              dataUrl: rawUrl,
              origKb: Math.max(1, Math.round(file.size / 1024)),
              compKb: Math.max(1, Math.round((rawUrl.length * 0.75) / 1024)),
              width: natW,
              height: natH,
            });
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          var keepAlpha = file.type === "image/png" || file.type === "image/webp" || file.type === "image/svg+xml";
          var outMime = keepAlpha ? "image/png" : "image/jpeg";
          var dataUrl = outMime === "image/png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality);
          resolve({
            dataUrl: dataUrl,
            origKb: Math.max(1, Math.round(file.size / 1024)),
            compKb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)),
            width: canvas.width,
            height: canvas.height,
          });
        };
        img.onerror = function () {
          if (/^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,/i.test(rawUrl) && rawUrl.length < 4 * 1024 * 1024) {
            resolve({
              dataUrl: rawUrl,
              origKb: Math.max(1, Math.round(file.size / 1024)),
              compKb: Math.max(1, Math.round((rawUrl.length * 0.75) / 1024)),
              width: maxDim,
              height: maxDim,
            });
            return;
          }
          reject(new Error("image load failed"));
        };
        img.src = rawUrl;
      });
    });
  }

  function verifyImageUrlLoads(url) {
    return new Promise(function (resolve) {
      var probe = new Image();
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; resolve(false); }
      }, 6000);
      probe.onload = function () {
        if (!done) { done = true; clearTimeout(timer); resolve(true); }
      };
      probe.onerror = function () {
        if (!done) { done = true; clearTimeout(timer); resolve(false); }
      };
      probe.src = url;
    });
  }

  // ---- Reusable Interactive Image Frame & Compression Editor ----
  function mountImageEditor(container, opts) {
    if (!container) return;
    var label = opts.label || "الصورة";
    var aspect = opts.aspect || "default"; // default | portrait | wide | square
    var src = safeUrl(opts.src || "") || (opts.src || "");
    var frame = normalizeFrame(opts.frame);
    var maxDim = opts.maxDim || 960;
    var quality = opts.quality || 0.78;
    var compInfo = "";
    var errInfo = "";

    function emit(meta) {
      if (opts.onChange) opts.onChange(src, clone(frame), meta || {});
    }

    function draw() {
      var aspectCls =
        aspect === "portrait"
          ? " aspect-portrait"
          : aspect === "wide"
            ? " aspect-wide"
            : aspect === "square"
              ? " aspect-square"
              : "";
      var safeSrc = safeUrl(src);
      container.innerHTML =
        '<div class="img-editor">' +
        '<div class="img-editor-head">' +
        "<strong>" + esc(label) + "</strong>" +
        '<div class="row-actions">' +
        '<label class="btn-sm is-sage" style="cursor:pointer">رفع صورة للموقع / ضبط<input type="file" accept="image/*" class="hidden" data-ie-file></label>' +
        (src ? '<button type="button" class="btn-sm is-danger" data-ie-clear>إزالة</button>' : "") +
        "</div>" +
        "</div>" +
        (safeSrc
          ? '<div class="img-preview-box' + aspectCls + '" data-ie-box>' +
            '<img src="' + esc(safeSrc) + '" alt="' + esc(label) + '" style="' + esc(frameCss(frame)) + '" data-ie-img>' +
            '<div class="img-drag-tip">اسحب الصورة لتحريكها يميناً ويساراً أو للأعلى والأسفل</div>' +
            "</div>"
          : '<div class="sub-box"><span class="s-hint">لا توجد صورة حالياً. يمكنك رفع صورة وضغطها أو إدخال رابط.</span></div>') +
        '<div class="grid-2">' +
        '<label class="s-field"><span>أقصى أبعاد للضغط (px)</span><select class="field" data-ie-max>' +
        '<option value="640"' + (maxDim === 640 ? " selected" : "") + '>640px (ضغط عالٍ)</option>' +
        '<option value="960"' + (maxDim === 960 ? " selected" : "") + '>960px (متوازن)</option>' +
        '<option value="1280"' + (maxDim === 1280 ? " selected" : "") + '>1280px (دقة عالية)</option>' +
        "</select></label>" +
        '<label class="s-field"><span>جودة الضغط (JPEG)</span><select class="field" data-ie-qual>' +
        '<option value="0.6"' + (quality === 0.6 ? " selected" : "") + '>60% (حجم أصغر)</option>' +
        '<option value="0.78"' + (quality === 0.78 ? " selected" : "") + '>78% (موصى به)</option>' +
        '<option value="0.88"' + (quality === 0.88 ? " selected" : "") + '>88% (جودة فائقة)</option>' +
        "</select></label>" +
        "</div>" +
        (compInfo ? '<div class="s-hint" data-ie-info style="color:var(--sage);font-weight:700">' + esc(compInfo) + "</div>" : "") +
        (errInfo ? '<div class="s-hint" data-ie-err style="color:#a12626;font-weight:700">' + esc(errInfo) + "</div>" : "") +
        '<label class="s-field"><span>رابط الصورة المباشر (أو مسار من public)</span>' +
        '<input class="field" dir="ltr" data-ie-url value="' + esc(src.startsWith("data:") ? "" : src) + '" placeholder="/public/portraits/... أو https://..."></label>' +
        (safeSrc
          ? '<div class="img-controls-grid">' +
            '<div class="row-actions">' +
            '<button type="button" class="btn-sm" data-ie-nudge="-8">◄ تحريك يميناً</button>' +
            '<button type="button" class="btn-sm" data-ie-center>توسيط</button>' +
            '<button type="button" class="btn-sm" data-ie-nudge="8">تحريك يساراً ►</button>' +
            '<button type="button" class="btn-sm" data-ie-fit>' + (frame.fit === "contain" ? "ملء الإطار (Cover)" : "احتواء كامل (Contain)") + "</button>" +
            '<button type="button" class="btn-sm" data-ie-reset>إعادة ضبط</button>' +
            "</div>" +
            '<div class="grid-3">' +
            '<label class="s-field"><span>أفقي (يمين/يسار): <span class="tabular" data-ie-xv>' + frame.x + '%</span></span><input type="range" min="0" max="100" step="1" value="' + frame.x + '" data-ie-x></label>' +
            '<label class="s-field"><span>رأسي (أعلى/أسفل): <span class="tabular" data-ie-yv>' + frame.y + '%</span></span><input type="range" min="0" max="100" step="1" value="' + frame.y + '" data-ie-y></label>' +
            '<label class="s-field"><span>التكبير: <span class="tabular" data-ie-sv>' + frame.scale.toFixed(2) + '×</span></span><input type="range" min="1" max="2.4" step="0.05" value="' + frame.scale + '" data-ie-s></label>' +
            "</div>" +
            "</div>"
          : "") +
        "</div>";

      var liveImg = container.querySelector("[data-ie-img]");
      if (liveImg) {
        liveImg.addEventListener("error", function () {
          errInfo = "تعذر تحميل عرض الصورة من المسار الحالي — يمكنك رفع الصورة مباشرة من جهازك.";
          var errEl = container.querySelector("[data-ie-err]");
          if (errEl) errEl.textContent = errInfo;
        });
      }

      var fileIn = container.querySelector("[data-ie-file]");
      if (fileIn) {
        fileIn.addEventListener("change", function () {
          var f = fileIn.files && fileIn.files[0];
          if (!f) return;
          errInfo = "";
          compInfo = "جارٍ تجهيز الصورة وضغطها…";
          draw();
          compressImageFile(f, maxDim, quality)
            .then(function (res) {
              // Show compressed image immediately so preview never fails
              src = res.dataUrl;
              compInfo = "تم تجهيز الصورة (" + res.compKb + " KB) — جارٍ حفظها على الخادم…";
              emit({ uploaded: true });
              draw();

              return apiFetch("/api/upload/image", {
                method: "POST",
                body: JSON.stringify({ filename: f.name, dataUrl: res.dataUrl }),
              }).then(function (up) {
                if (up.ok && up.data && up.data.url) {
                  return verifyImageUrlLoads(up.data.url).then(function (loads) {
                    if (loads) {
                      src = up.data.url;
                      compInfo = "تم رفع الصورة وعرضها بنجاح: " + res.origKb + " KB ← " + (up.data.sizeKb || res.compKb) + " KB (" + res.width + "×" + res.height + ")";
                      emit({ uploaded: true });
                      draw();
                    } else {
                      src = res.dataUrl;
                      compInfo = "تم ضغط الصورة وعرضها بنجاح (" + res.compKb + " KB).";
                      emit({ uploaded: true });
                      draw();
                    }
                  });
                }
                src = res.dataUrl;
                compInfo = "تم ضغط الصورة وعرضها (" + res.compKb + " KB) — سيتم نشرها عند الحفظ.";
                emit({ uploaded: true });
                draw();
              });
            })
            .catch(function () {
              compInfo = "";
              errInfo = "تعذر قراءة ملف الصورة. تأكد من أن الملف صورة صالحة (JPG / PNG / WEBP).";
              setStatus("تعذر قراءة ملف الصورة.", true);
              draw();
            });
        });
      }

      var maxSel = container.querySelector("[data-ie-max]");
      if (maxSel) maxSel.addEventListener("change", function () { maxDim = Number(maxSel.value) || 960; });
      var qualSel = container.querySelector("[data-ie-qual]");
      if (qualSel) qualSel.addEventListener("change", function () { quality = Number(qualSel.value) || 0.78; });

      var clearBtn = container.querySelector("[data-ie-clear]");
      if (clearBtn) {
        clearBtn.addEventListener("click", function () {
          src = "";
          compInfo = "";
          errInfo = "";
          emit({ cleared: true });
          draw();
        });
      }

      var urlIn = container.querySelector("[data-ie-url]");
      if (urlIn) {
        urlIn.addEventListener("input", function () {
          src = safeUrl(urlIn.value.trim()) || urlIn.value.trim();
          compInfo = "";
          errInfo = "";
          emit();
        });
        urlIn.addEventListener("change", function () {
          src = safeUrl(urlIn.value.trim()) || "";
          emit();
          draw();
        });
      }

      function syncLiveImg() {
        var img = container.querySelector("[data-ie-img]");
        if (img) img.setAttribute("style", frameCss(frame));
        var xv = container.querySelector("[data-ie-xv]");
        var yv = container.querySelector("[data-ie-yv]");
        var sv = container.querySelector("[data-ie-sv]");
        if (xv) xv.textContent = frame.x + "%";
        if (yv) yv.textContent = frame.y + "%";
        if (sv) sv.textContent = frame.scale.toFixed(2) + "×";
      }

      var xRange = container.querySelector("[data-ie-x]");
      var yRange = container.querySelector("[data-ie-y]");
      var sRange = container.querySelector("[data-ie-s]");
      if (xRange) xRange.addEventListener("input", function () { frame.x = Number(xRange.value); syncLiveImg(); emit(); });
      if (yRange) yRange.addEventListener("input", function () { frame.y = Number(yRange.value); syncLiveImg(); emit(); });
      if (sRange) sRange.addEventListener("input", function () { frame.scale = Number(sRange.value); syncLiveImg(); emit(); });

      container.querySelectorAll("[data-ie-nudge]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var delta = Number(btn.getAttribute("data-ie-nudge")) || 0;
          frame.x = Math.max(0, Math.min(100, frame.x + delta));
          if (xRange) xRange.value = String(frame.x);
          syncLiveImg();
          emit();
        });
      });

      var centerBtn = container.querySelector("[data-ie-center]");
      if (centerBtn) {
        centerBtn.addEventListener("click", function () {
          frame.x = 50;
          frame.y = 50;
          if (xRange) xRange.value = "50";
          if (yRange) yRange.value = "50";
          syncLiveImg();
          emit();
        });
      }

      var fitBtn = container.querySelector("[data-ie-fit]");
      if (fitBtn) {
        fitBtn.addEventListener("click", function () {
          frame.fit = frame.fit === "contain" ? "cover" : "contain";
          emit();
          draw();
        });
      }

      var resetBtn = container.querySelector("[data-ie-reset]");
      if (resetBtn) {
        resetBtn.addEventListener("click", function () {
          frame = { x: 50, y: 20, scale: 1, fit: "cover" };
          emit();
          draw();
        });
      }

      // Pointer drag to pan
      var box = container.querySelector("[data-ie-box]");
      if (box) {
        var drag = null;
        box.addEventListener("pointerdown", function (e) {
          box.setPointerCapture(e.pointerId);
          drag = { sx: e.clientX, sy: e.clientY, ox: frame.x, oy: frame.y };
        });
        box.addEventListener("pointermove", function (e) {
          if (!drag) return;
          var rect = box.getBoundingClientRect();
          var dx = ((e.clientX - drag.sx) / Math.max(1, rect.width)) * -100;
          var dy = ((e.clientY - drag.sy) / Math.max(1, rect.height)) * -100;
          frame.x = Math.round(Math.max(0, Math.min(100, drag.ox + dx)));
          frame.y = Math.round(Math.max(0, Math.min(100, drag.oy + dy)));
          if (xRange) xRange.value = String(frame.x);
          if (yRange) yRange.value = String(frame.y);
          syncLiveImg();
          emit();
        });
        box.addEventListener("pointerup", function () { drag = null; });
        box.addEventListener("pointercancel", function () { drag = null; });
      }
    }

    draw();
  }

  // ---- Login Screen ----
  function renderLogin(errorMsg) {
    root.innerHTML =
      '<div class="login-shell">' +
      '<form class="card login-card" id="login-form">' +
      '<div class="login-brand">' +
      '<img src="/public/assets/aistudio/icon_76793ea4.jpg" alt="أيقونة الموقع">' +
      '<div><span class="chip">بوابة المشرف</span><h1 style="margin:0.35rem 0 0;font-size:1.45rem">تسجيل دخول لوحة التحكم</h1></div>' +
      "</div>" +
      '<p style="margin:0;color:var(--muted);font-size:0.9rem">أدخل اسم المستخدم وكلمة المرور الخاصة بالمشرف لإدارة محتوى الموقع والصور وSEO والحجوزات.</p>' +
      '<label class="s-field"><span>اسم المستخدم</span><input class="field" id="login-user" dir="ltr" required autocomplete="username" placeholder="اسم المستخدم"></label>' +
      '<label class="s-field"><span>كلمة المرور</span><input class="field" id="login-pass" type="password" dir="ltr" required autocomplete="current-password" placeholder="••••••••"></label>' +
      (errorMsg ? '<p class="form-error">' + esc(errorMsg) + "</p>" : "") +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap">' +
      '<button type="submit" class="pill pill-primary" id="login-submit">دخول إلى لوحة التحكم</button>' +
      '<a class="pill pill-quiet" href="/">الرجوع للموقع</a>' +
      "</div>" +
      "</form>" +
      "</div>";

    var form = document.getElementById("login-form");
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var u = document.getElementById("login-user").value.trim();
      var p = document.getElementById("login-pass").value;
      var btn = document.getElementById("login-submit");
      btn.disabled = true;
      btn.textContent = "جارٍ التحقق…";

      apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username: u, password: p }),
      })
        .then(function (resp) {
          if (!resp.ok || !resp.data.ok || !resp.data.token) {
            renderLogin("اسم المستخدم أو كلمة المرور غير صحيحة.");
            return;
          }
          authToken = resp.data.token;
          authUsername = resp.data.username || u;
          loadInitialDashboardData();
        })
        .catch(function () {
          renderLogin("تعذر الاتصال بالخادم للتحقق من البيانات.");
        });
    });
  }

  function loadInitialDashboardData() {
    Promise.all([apiFetch("/api/site"), apiFetch("/api/consultations")])
      .then(function (results) {
        var siteRes = results[0];
        var consultRes = results[1];
        if (siteRes.ok && siteRes.data && siteRes.data.override) {
          draft = window.mergeArchiveOverride(BASE, siteRes.data.override);
        } else {
          draft = window.cloneArchive(BASE);
        }
        if (consultRes.ok && Array.isArray(consultRes.data.rows)) {
          bookings = consultRes.data.rows;
          bookingsLoaded = true;
        }
        dirty = false;
        renderDashboard();
      })
      .catch(function () {
        draft = window.cloneArchive(BASE);
        renderDashboard();
      });
  }

  // ---- Save / Publish / Restore ----
  function buildPublishPayload() {
    return {
      person: draft.person,
      heroOverlay: draft.heroOverlay,
      heroSlides: draft.heroSlides,
      homeSections: draft.homeSections,
      homeWorksLimit: draft.homeWorksLimit,
      consultationEmail: draft.consultationEmail,
      gatheringsImage: draft.gatheringsImage,
      gatheringsImageFrame: draft.gatheringsImageFrame,
      showGatheringsImage: draft.showGatheringsImage,
      works: draft.works,
      articles: draft.articles,
      gatherings: draft.gatherings,
      services: draft.services,
      awards: draft.awards,
      education: draft.education,
      roles: draft.roles,
      socials: draft.socials,
      facts: draft.facts,
      ask: draft.ask,
      ui: draft.ui,
      seo: draft.seo,
      brand: draft.brand,
    };
  }

  function publishToServer() {
    if (busy || !authToken) return;
    busy = true;
    setStatus("جارٍ الحفظ والنشر للموقع…", false);
    apiFetch("/api/site", {
      method: "PUT",
      body: JSON.stringify({ data: buildPublishPayload() }),
    })
      .then(function (resp) {
        if (resp.status === 401) {
          authToken = null;
          renderLogin("انتهت صلاحية الجلسة. أعد تسجيل الدخول.");
          return;
        }
        if (!resp.ok || !resp.data.ok) {
          setStatus("تعذر حفظ التعديلات على الخادم.", true);
          return;
        }
        dirty = false;
        setStatus("تم الحفظ والنشر للزوّار بنجاح.", false);
        var badge = document.getElementById("dirty-indicator");
        if (badge) {
          badge.textContent = "منشور ومحدّث";
          badge.className = "status-msg";
        }
      })
      .catch(function () {
        setStatus("حدث خطأ أثناء الاتصال بالخادم.", true);
      })
      .finally(function () {
        busy = false;
      });
  }

  // ---- Site-Wide Automatic Bilingual Translation ----
  function collectTranslationSlots(obj, fromLang, toLang, overwriteAll) {
    var slots = [];

    function pushBi(targetObj, key) {
      if (!targetObj || typeof targetObj !== "object") return;
      if (key !== undefined) {
        var holder = targetObj[key];
        if (!holder || typeof holder !== "object") return;
        targetObj = holder;
      }
      var src = String(targetObj[fromLang] || "").trim();
      var dst = String(targetObj[toLang] || "").trim();
      if (!src) return;
      if (!overwriteAll && dst) return;
      slots.push({
        text: src,
        apply: function (translated) {
          targetObj[toLang] = translated;
        },
      });
    }

    function pushParallelArray(objPair) {
      if (!objPair || !Array.isArray(objPair[fromLang])) return;
      if (!Array.isArray(objPair[toLang])) objPair[toLang] = [];
      objPair[fromLang].forEach(function (srcRaw, idx) {
        var src = String(srcRaw || "").trim();
        var dst = String(objPair[toLang][idx] || "").trim();
        if (!src) return;
        if (!overwriteAll && dst) return;
        slots.push({
          text: src,
          apply: function (translated) {
            objPair[toLang][idx] = translated;
          },
        });
      });
    }

    if (obj.person) {
      ["name", "fullName", "tagline", "intro", "aboutBio", "footerNote", "portraitBadge", "portraitTitle", "portraitSubtitle"].forEach(function (k) {
        pushBi(obj.person, k);
      });
      if (obj.person.officeSection) {
        ["eyebrow", "title", "body"].forEach(function (k) { pushBi(obj.person.officeSection, k); });
      }
      if (obj.person.centerSection) {
        ["eyebrow", "title", "body"].forEach(function (k) { pushBi(obj.person.centerSection, k); });
      }
      (obj.person.heroChips || []).forEach(function (chip) { pushBi(chip); });
      (obj.person.stats || []).forEach(function (st) {
        pushBi(st.n);
        pushBi(st.l);
      });
    }

    if (obj.heroOverlay) {
      ["badge", "title", "subtitle"].forEach(function (k) { pushBi(obj.heroOverlay, k); });
    }
    (obj.heroSlides || []).forEach(function (s) {
      ["alt", "badge", "title", "subtitle"].forEach(function (k) { pushBi(s, k); });
    });
    (obj.categories || []).forEach(function (c) { pushBi(c.title); });
    (obj.works || []).forEach(function (w) {
      ["title", "publisher", "blurb"].forEach(function (k) { pushBi(w, k); });
    });
    (obj.articles || []).forEach(function (a) {
      ["title", "outlet", "excerpt"].forEach(function (k) { pushBi(a, k); });
      (a.body || []).forEach(function (p) { pushBi(p); });
    });
    (obj.gatherings || []).forEach(function (g) {
      ["title", "place", "summary"].forEach(function (k) { pushBi(g, k); });
    });
    (obj.services || []).forEach(function (sv) {
      ["title", "summary"].forEach(function (k) { pushBi(sv, k); });
    });
    (obj.awards || []).forEach(function (aw) { pushBi(aw.title); });
    (obj.education || []).forEach(function (ed) {
      pushBi(ed.title);
      pushBi(ed.detail);
    });
    (obj.roles || []).forEach(function (r) { pushBi(r); });
    (obj.socials || []).forEach(function (sc) { pushBi(sc.title); });

    if (obj.ask) {
      ["badge", "title", "subtitle"].forEach(function (k) { pushBi(obj.ask, k); });
      pushParallelArray(obj.ask.prompts);
    }
    if (obj.facts) {
      pushParallelArray(obj.facts);
    }

    if (obj.seo) {
      ["metaTitle", "titleTemplate", "metaDescription"].forEach(function (k) { pushBi(obj.seo, k); });
      pushParallelArray(obj.seo.keywords);
      if (obj.seo.schema) {
        ["personName", "jobTitle", "locality", "country"].forEach(function (k) { pushBi(obj.seo.schema, k); });
        pushParallelArray(obj.seo.schema.knowsAbout);
      }
    }

    if (obj.brand) {
      ["siteName", "siteBadge", "siteTagline", "headerLabel", "footerNote", "ogImageAlt", "ogTitle", "ogDescription"].forEach(function (k) {
        pushBi(obj.brand, k);
      });
    }

    if (obj.ui) {
      Object.keys(obj.ui).forEach(function (k) {
        if (k === "nav" && obj.ui.nav) {
          Object.keys(obj.ui.nav).forEach(function (nk) { pushBi(obj.ui.nav[nk]); });
        } else {
          pushBi(obj.ui, k);
        }
      });
    }

    return slots;
  }

  function openTranslateModal() {
    var existing = document.getElementById("translate-modal-backdrop");
    if (existing) existing.remove();

    var backdrop = document.createElement("div");
    backdrop.id = "translate-modal-backdrop";
    backdrop.className = "studio-modal-backdrop";
    backdrop.innerHTML =
      '<div class="studio-modal" role="dialog" aria-modal="true" aria-labelledby="tr-modal-title">' +
      '<div class="panel-head"><h3 id="tr-modal-title" style="margin:0">ترجمة محتوى الموقع وتسكينه تلقائياً</h3>' +
      '<button type="button" class="btn-sm" id="tr-close">إغلاق</button></div>' +
      '<p class="panel-sub" style="margin:0">تترجم هذه الأداة جميع نصوص الموقع (الهيرو، السيرة، المؤلفات، المقالات، المؤتمرات، الاستشارات، الـ SEO، وبطاقة المشاركة) وتضع كل نص مترجم في موضعه الدقيق.</p>' +
      '<label class="s-field"><span>اتجاه الترجمة</span>' +
      '<select class="field" id="tr-dir">' +
      '<option value="ar-en">من العربية إلى الإنجليزية (تسكين النصوص الإنجليزية)</option>' +
      '<option value="en-ar">من الإنجليزية إلى العربية (تسكين النصوص العربية)</option>' +
      "</select></label>" +
      '<label class="s-field"><span>نطاق الترجمة</span>' +
      '<select class="field" id="tr-mode">' +
      '<option value="all">ترجمة وتحديث كافة محتويات الموقع بالكامل</option>' +
      '<option value="empty">ترجمة الحقول الفارغة فقط</option>' +
      "</select></label>" +
      '<div class="s-hint" id="tr-count-hint"></div>' +
      '<div id="tr-progress-wrap" class="hidden" style="display:grid;gap:0.45rem">' +
      '<div class="studio-progress-track"><div class="studio-progress-bar" id="tr-progress-bar"></div></div>' +
      '<div class="s-hint" id="tr-progress-text" style="font-weight:700;color:var(--sage)"></div>' +
      "</div>" +
      '<div class="row-actions" style="justify-content:flex-end">' +
      '<button type="button" class="pill pill-quiet" id="tr-cancel">إلغاء</button>' +
      '<button type="button" class="pill pill-sage" id="tr-start">بدء ترجمة الموقع وتسكين المحتوى</button>' +
      "</div>" +
      "</div>";

    document.body.appendChild(backdrop);

    var dirSel = document.getElementById("tr-dir");
    var modeSel = document.getElementById("tr-mode");
    var countHint = document.getElementById("tr-count-hint");
    var startBtn = document.getElementById("tr-start");
    var closeBtn = document.getElementById("tr-close");
    var cancelBtn = document.getElementById("tr-cancel");
    var progWrap = document.getElementById("tr-progress-wrap");
    var progBar = document.getElementById("tr-progress-bar");
    var progText = document.getElementById("tr-progress-text");
    var running = false;

    function getParams() {
      var fromLang = dirSel.value === "en-ar" ? "en" : "ar";
      var toLang = fromLang === "ar" ? "en" : "ar";
      var overwriteAll = modeSel.value === "all";
      return { fromLang: fromLang, toLang: toLang, overwriteAll: overwriteAll };
    }

    function refreshPreviewCount() {
      var p = getParams();
      var slots = collectTranslationSlots(draft, p.fromLang, p.toLang, p.overwriteAll);
      if (!slots.length) {
        countHint.textContent = "جميع الحقول في الاتجاه المحدد مترجمة بالفعل.";
        startBtn.disabled = true;
      } else {
        countHint.textContent = "سيتم ترجمة وتسكين " + slots.length + " نصاً في جميع أقسام الموقع.";
        startBtn.disabled = false;
      }
    }

    dirSel.addEventListener("change", refreshPreviewCount);
    modeSel.addEventListener("change", refreshPreviewCount);
    refreshPreviewCount();

    function closeModal() {
      if (running) return;
      backdrop.remove();
    }
    closeBtn.addEventListener("click", closeModal);
    cancelBtn.addEventListener("click", closeModal);
    backdrop.addEventListener("click", function (e) {
      if (e.target === backdrop) closeModal();
    });

    startBtn.addEventListener("click", async function () {
      if (running) return;
      var p = getParams();
      var slots = collectTranslationSlots(draft, p.fromLang, p.toLang, p.overwriteAll);
      if (!slots.length) return;

      running = true;
      startBtn.disabled = true;
      dirSel.disabled = true;
      modeSel.disabled = true;
      closeBtn.disabled = true;
      cancelBtn.disabled = true;
      progWrap.classList.remove("hidden");
      progWrap.style.display = "grid";

      // Deduplicate identical strings so each unique phrase is translated once
      var uniqueMap = Object.create(null);
      var uniqueList = [];
      slots.forEach(function (sl) {
        if (!(sl.text in uniqueMap)) {
          uniqueMap[sl.text] = uniqueList.length;
          uniqueList.push(sl.text);
        }
      });

      var translatedUnique = new Array(uniqueList.length);
      var batchSize = 35;
      var lastEngine = "";
      try {
        for (var start = 0; start < uniqueList.length; start += batchSize) {
          var batch = uniqueList.slice(start, start + batchSize);
          var pctBefore = Math.round((start / uniqueList.length) * 100);
          progBar.style.width = pctBefore + "%";
          progText.textContent = "جارٍ الترجمة: " + start + " من " + uniqueList.length + " نص فريد…";

          var resp = await apiFetch("/api/translate", {
            method: "POST",
            body: JSON.stringify({ texts: batch, from: p.fromLang, to: p.toLang }),
          });
          if (resp.status === 401) {
            running = false;
            backdrop.remove();
            authToken = null;
            renderLogin("انتهت صلاحية الجلسة. أعد تسجيل الدخول.");
            return;
          }
          if (!resp.ok || !resp.data || !Array.isArray(resp.data.translations)) {
            throw new Error("translation_failed");
          }
          lastEngine = resp.data.engine || lastEngine;
          for (var k = 0; k < batch.length; k++) {
            translatedUnique[start + k] = resp.data.translations[k] || batch[k];
          }
        }

        // Apply every translated string to its exact target slot in draft
        slots.forEach(function (sl) {
          var idx = uniqueMap[sl.text];
          sl.apply(translatedUnique[idx]);
        });

        progBar.style.width = "100%";
        var engineLabel = lastEngine === "gemini" ? "Gemini AI" : lastEngine === "mymemory" ? "MyMemory" : "المترجم الآلي";
        progText.textContent = "تمت ترجمة وتسكين " + slots.length + " موضع بنجاح (" + engineLabel + ").";
        running = false;
        markDirty("تمت ترجمة المحتوى وتسكينه — اضغط «حفظ ونشر للزوّار» لاعتمادها على الموقع.");
        setTimeout(function () {
          backdrop.remove();
          renderDashboard();
        }, 650);
      } catch {
        running = false;
        startBtn.disabled = false;
        dirSel.disabled = false;
        modeSel.disabled = false;
        closeBtn.disabled = false;
        cancelBtn.disabled = false;
        progText.style.color = "#a12626";
        progText.textContent = "تعذر إتمام بعض طلبات الترجمة. تحقق من الاتصال ثم حاول مجدداً.";
      }
    });
  }

  // ---- Dashboard Navigation ----
  var TABS = [
    { id: "hero", label: "الهيرو والصور المتحركة" },
    { id: "sections", label: "ترتيب أقسام الرئيسية" },
    { id: "about", label: "السيرة والمكتب والصور" },
    { id: "works", label: "المؤلفات والعرض بالرئيسية" },
    { id: "articles", label: "المقالات" },
    { id: "gatherings", label: "المؤتمرات" },
    { id: "consult", label: "المركز والاستشارات والحجوزات" },
    { id: "ask", label: "اسأل الـ AI" },
    { id: "share", label: "صورة المشاركة والروابط" },
    { id: "seo", label: "SEO وتحسين البحث" },
    { id: "brand", label: "الهوية والأيقونة والألوان" },
  ];

  function tabCount(id) {
    if (id === "hero") return (draft.heroSlides || []).length;
    if (id === "works") return (draft.works || []).length;
    if (id === "articles") return (draft.articles || []).length;
    if (id === "gatherings") return (draft.gatherings || []).length;
    if (id === "consult") return (draft.services || []).length + (bookings.length ? " · " + bookings.length : "");
    return "";
  }

  function renderDashboard() {
    var iconSrc = safeUrl(draft.brand && draft.brand.favicon) || "/public/assets/aistudio/icon_76793ea4.jpg";
    var navHtml = TABS.map(function (tb) {
      var cnt = tabCount(tb.id);
      return (
        '<button type="button" class="studio-tab' + (activeTab === tb.id ? " is-active" : "") + '" data-tab="' + tb.id + '">' +
        "<span>" + esc(tb.label) + "</span>" +
        (cnt !== "" ? '<span class="count-num">' + esc(cnt) + "</span>" : "") +
        "</button>"
      );
    }).join("");

    root.innerHTML =
      '<div class="studio-shell">' +
      '<aside class="studio-sidebar">' +
      '<div class="studio-brand">' +
      '<img src="' + esc(iconSrc) + '" alt="أيقونة الموقع">' +
      "<div><h2>لوحة التحكم</h2><p>المشرف: " + esc(authUsername) + "</p></div>" +
      "</div>" +
      '<nav class="studio-nav">' + navHtml + "</nav>" +
      "</aside>" +
      '<div class="studio-main">' +
      '<header class="studio-topbar">' +
      '<div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap">' +
      '<span id="dirty-indicator" class="status-msg' + (dirty ? " is-warn" : "") + '">' + (dirty ? "تعديلات غير منشورة" : "متزامن مع الموقع") + "</span>" +
      '<span id="studio-status" class="status-msg' + (statusIsWarn ? " is-warn" : "") + '">' + esc(statusText) + "</span>" +
      "</div>" +
      '<div class="studio-topbar-actions">' +
      '<a class="pill pill-quiet" href="/" target="_blank" rel="noopener">معاينة الموقع ↗</a>' +
      '<button type="button" class="pill pill-primary" id="btn-translate">ترجمة الموقع</button>' +
      '<button type="button" class="pill pill-sage" id="btn-publish">حفظ ونشر للزوّار</button>' +
      '<button type="button" class="pill pill-quiet" id="btn-logout">خروج</button>' +
      "</div>" +
      "</header>" +
      '<div class="studio-body" id="studio-panel"></div>' +
      "</div>" +
      "</div>";

    root.querySelectorAll("[data-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTab = btn.getAttribute("data-tab") || "hero";
        renderDashboard();
      });
    });

    document.getElementById("btn-translate").addEventListener("click", openTranslateModal);
    document.getElementById("btn-publish").addEventListener("click", publishToServer);
    document.getElementById("btn-logout").addEventListener("click", function () {
      authToken = null;
      authUsername = "";
      renderLogin("");
    });

    var panel = document.getElementById("studio-panel");
    if (activeTab === "hero") renderHeroTab(panel);
    else if (activeTab === "sections") renderSectionsTab(panel);
    else if (activeTab === "about") renderAboutTab(panel);
    else if (activeTab === "works") renderWorksTab(panel);
    else if (activeTab === "articles") renderArticlesTab(panel);
    else if (activeTab === "gatherings") renderGatheringsTab(panel);
    else if (activeTab === "consult") renderConsultTab(panel);
    else if (activeTab === "ask") renderAskTab(panel);
    else if (activeTab === "share") renderShareTab(panel);
    else if (activeTab === "seo") renderSeoTab(panel);
    else if (activeTab === "brand") renderBrandTab(panel);
  }

  // ---- TAB 1: Hero & Animated Slides ----
  function renderHeroTab(panel) {
    var ov = draft.heroOverlay || { visible: true, opacity: 65, badge: { ar: "", en: "" }, title: { ar: "", en: "" }, subtitle: { ar: "", en: "" } };
    var slides = draft.heroSlides || [];
    var chips = draft.person.heroChips || [];
    var stats = draft.person.stats || [];

    var alpha = (typeof ov.opacity === "number" ? ov.opacity : 65) / 100;
    var firstSlideSrc = (slides[0] && safeUrl(slides[0].src)) || "/public/portraits/portrait.jpg";

    panel.innerHTML =
      '<div class="panel-head"><div><h1>الهيرو والصور المتحركة والنص السفلي</h1><p class="panel-sub">تحكم كامل في الاسم، المقدمة، الشرائح المتحركة، ونص الخلفية الشفاف الذي يتبدل مع كل صورة.</p></div></div>' +
      '<div class="studio-card"><h3>بيانات الهيرو الأساسية</h3>' +
      '<div class="grid-2">' +
      '<label class="s-field"><span>الاسم الرئيسي (عربي)</span><input class="field" id="h-name-ar" value="' + esc(draft.person.name.ar) + '"></label>' +
      '<label class="s-field"><span>الاسم الرئيسي (إنجليزي)</span><input class="field" dir="ltr" id="h-name-en" value="' + esc(draft.person.name.en) + '"></label>' +
      '<label class="s-field"><span>النص التعريفي (عربي)</span><textarea class="field" rows="3" id="h-intro-ar">' + esc(draft.person.intro.ar) + '</textarea></label>' +
      '<label class="s-field"><span>النص التعريفي (إنجليزي)</span><textarea class="field" dir="ltr" rows="3" id="h-intro-en">' + esc(draft.person.intro.en) + '</textarea></label>' +
      "</div>" +
      '<div class="sub-box"><div class="panel-head"><strong>وسوم التعريف أعلى الاسم</strong><button type="button" class="btn-sm" id="h-add-chip">+ إضافة وسم</button></div>' +
      '<div id="h-chips-list">' +
      chips.map(function (c, i) {
        return (
          '<div class="row-item"><div class="grid-2" style="flex:1">' +
          '<input class="field" data-chip-ar="' + i + '" value="' + esc(c.ar) + '" placeholder="عربي">' +
          '<input class="field" dir="ltr" data-chip-en="' + i + '" value="' + esc(c.en) + '" placeholder="English">' +
          '</div><button type="button" class="btn-sm is-danger" data-chip-del="' + i + '">حذف</button></div>'
        );
      }).join("") +
      "</div></div>" +
      '<div class="sub-box"><div class="panel-head"><strong>أرقام وإحصاءات الهيرو (3 بطاقات)</strong><button type="button" class="btn-sm" id="h-add-stat">+ إضافة بطاقة</button></div>' +
      '<div id="h-stats-list">' +
      stats.map(function (st, i) {
        return (
          '<div class="row-item"><div class="grid-2" style="flex:1">' +
          '<input class="field" data-stat-nar="' + i + '" value="' + esc(st.n.ar) + '" placeholder="الرقم (عربي)">' +
          '<input class="field" dir="ltr" data-stat-nen="' + i + '" value="' + esc(st.n.en) + '" placeholder="Number (EN)">' +
          '<input class="field" data-stat-lar="' + i + '" value="' + esc(st.l.ar) + '" placeholder="الوصف (عربي)">' +
          '<input class="field" dir="ltr" data-stat-len="' + i + '" value="' + esc(st.l.en) + '" placeholder="Label (EN)">' +
          '</div><button type="button" class="btn-sm is-danger" data-stat-del="' + i + '">حذف</button></div>'
        );
      }).join("") +
      "</div></div>" +
      "</div>" +

      '<div class="studio-card"><h3>بطاقة النص أسفل صور الهيرو ودرجة شفافية الخلفية</h3>' +
      '<div class="grid-2" style="align-items:start">' +
      '<div style="display:grid;gap:0.85rem">' +
      '<label class="check-inline"><input type="checkbox" id="ov-visible"' + (ov.visible !== false ? " checked" : "") + '><span>إظهار بطاقة النص أسفل صور الهيرو</span></label>' +
      '<label class="s-field"><span>درجة شفافية الخلفية: <span class="tabular" id="ov-opacity-val">' + (ov.opacity ?? 65) + '%</span></span>' +
      '<input type="range" id="ov-opacity" min="0" max="100" step="1" value="' + (ov.opacity ?? 65) + '">' +
      '<span class="s-hint">0% خلفية شفافة تماماً · 65% متوازن · 100% معتم بالكامل</span></label>' +
      '<div class="grid-2">' +
      '<label class="s-field"><span>الشارة الافتراضية (عربي)</span><input class="field" id="ov-badge-ar" value="' + esc(ov.badge.ar) + '"></label>' +
      '<label class="s-field"><span>Default Badge (EN)</span><input class="field" dir="ltr" id="ov-badge-en" value="' + esc(ov.badge.en) + '"></label>' +
      '<label class="s-field"><span>العنوان الافتراضي (عربي)</span><input class="field" id="ov-title-ar" value="' + esc(ov.title.ar) + '"></label>' +
      '<label class="s-field"><span>Default Title (EN)</span><input class="field" dir="ltr" id="ov-title-en" value="' + esc(ov.title.en) + '"></label>' +
      '<label class="s-field"><span>النص الفرعي (عربي)</span><input class="field" id="ov-sub-ar" value="' + esc(ov.subtitle.ar) + '"></label>' +
      '<label class="s-field"><span>Subtitle (EN)</span><input class="field" dir="ltr" id="ov-sub-en" value="' + esc(ov.subtitle.en) + '"></label>' +
      "</div></div>" +
      '<div><p class="s-hint" style="margin:0 0 0.5rem">معاينة حية لمظهر النص أسفل الصورة:</p>' +
      '<div class="hero-mini-preview"><img id="ov-mini-preview-img" src="' + esc(firstSlideSrc) + '" alt="معاينة">' +
      '<div class="hero-mini-card" id="ov-mini-card" style="background:rgb(44 40 36 / ' + alpha.toFixed(2) + ');border:1px solid rgb(255 255 255 / ' + (alpha * 0.25).toFixed(2) + ');backdrop-filter:blur(6px)">' +
      '<div style="font-size:0.72rem;opacity:0.9" id="ov-mini-badge">' + esc((slides[0] && slides[0].badge && slides[0].badge.ar) || ov.badge.ar) + "</div>" +
      '<div style="font-weight:800;font-size:1rem;margin-top:0.15rem" id="ov-mini-title">' + esc((slides[0] && slides[0].title && slides[0].title.ar) || ov.title.ar) + "</div>" +
      '<div style="font-size:0.75rem;opacity:0.9;margin-top:0.15rem" id="ov-mini-sub">' + esc((slides[0] && slides[0].subtitle && slides[0].subtitle.ar) || ov.subtitle.ar) + "</div>" +
      "</div></div></div>" +
      "</div></div>" +

      '<div class="studio-card"><div class="panel-head"><div><h3>شرائح صور الهيرو المتحركة (' + slides.length + ')</h3><p class="panel-sub">كل صورة لها نصها الخاص الذي يتغير تلقائياً مع حركة الصور، مع تحكم كامل بالضغط والتحريك يميناً ويساراً.</p></div>' +
      '<button type="button" class="pill pill-primary" id="h-add-slide">+ إضافة صورة شريحة</button></div>' +
      '<div id="h-slides-list" style="display:grid;gap:1rem">' +
      slides.map(function (s, i) {
        return (
          '<div class="sub-box">' +
          '<div class="panel-head"><strong>شريحة #' + (i + 1) + '</strong><div class="row-actions">' +
          (i > 0 ? '<button type="button" class="btn-sm" data-sl-up="' + i + '">▲ للأعلى</button>' : "") +
          (i < slides.length - 1 ? '<button type="button" class="btn-sm" data-sl-dn="' + i + '">▼ للأسفل</button>' : "") +
          (slides.length > 1 ? '<button type="button" class="btn-sm is-danger" data-sl-del="' + i + '">حذف الشريحة</button>' : "") +
          "</div></div>" +
          '<div data-sl-img="' + i + '"></div>' +
          '<div class="grid-2">' +
          '<label class="s-field"><span>الشارة على هذه الصورة (عربي)</span><input class="field" data-sl-bar="' + i + '" value="' + esc((s.badge && s.badge.ar) || "") + '" placeholder="تُترك فارغة لاستخدام الافتراضي"></label>' +
          '<label class="s-field"><span>Badge (EN)</span><input class="field" dir="ltr" data-sl-ben="' + i + '" value="' + esc((s.badge && s.badge.en) || "") + '"></label>' +
          '<label class="s-field"><span>العنوان على هذه الصورة (عربي)</span><input class="field" data-sl-tar="' + i + '" value="' + esc((s.title && s.title.ar) || "") + '"></label>' +
          '<label class="s-field"><span>Title (EN)</span><input class="field" dir="ltr" data-sl-ten="' + i + '" value="' + esc((s.title && s.title.en) || "") + '"></label>' +
          '<label class="s-field"><span>النص الفرعي (عربي)</span><input class="field" data-sl-sar="' + i + '" value="' + esc((s.subtitle && s.subtitle.ar) || "") + '"></label>' +
          '<label class="s-field"><span>Subtitle (EN)</span><input class="field" dir="ltr" data-sl-sen="' + i + '" value="' + esc((s.subtitle && s.subtitle.en) || "") + '"></label>' +
          '<label class="s-field"><span>وصف الصورة Alt (عربي)</span><input class="field" data-sl-aar="' + i + '" value="' + esc((s.alt && s.alt.ar) || "") + '"></label>' +
          '<label class="s-field"><span>Alt (EN)</span><input class="field" dir="ltr" data-sl-aen="' + i + '" value="' + esc((s.alt && s.alt.en) || "") + '"></label>' +
          "</div></div>"
        );
      }).join("") +
      "</div></div>";

    document.getElementById("h-name-ar").addEventListener("input", function (e) { draft.person.name.ar = e.target.value; markDirty(); });
    document.getElementById("h-name-en").addEventListener("input", function (e) { draft.person.name.en = e.target.value; markDirty(); });
    document.getElementById("h-intro-ar").addEventListener("input", function (e) { draft.person.intro.ar = e.target.value; markDirty(); });
    document.getElementById("h-intro-en").addEventListener("input", function (e) { draft.person.intro.en = e.target.value; markDirty(); });

    document.getElementById("h-add-chip").addEventListener("click", function () {
      draft.person.heroChips.push({ ar: "وسم جديد", en: "New tag" });
      markDirty();
      renderHeroTab(panel);
    });
    panel.querySelectorAll("[data-chip-ar]").forEach(function (inp) {
      inp.addEventListener("input", function () { draft.person.heroChips[Number(inp.getAttribute("data-chip-ar"))].ar = inp.value; markDirty(); });
    });
    panel.querySelectorAll("[data-chip-en]").forEach(function (inp) {
      inp.addEventListener("input", function () { draft.person.heroChips[Number(inp.getAttribute("data-chip-en"))].en = inp.value; markDirty(); });
    });
    panel.querySelectorAll("[data-chip-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        draft.person.heroChips.splice(Number(btn.getAttribute("data-chip-del")), 1);
        markDirty();
        renderHeroTab(panel);
      });
    });

    document.getElementById("h-add-stat").addEventListener("click", function () {
      draft.person.stats.push({ n: { ar: "٠", en: "0" }, l: { ar: "عنوان", en: "Label" } });
      markDirty();
      renderHeroTab(panel);
    });
    panel.querySelectorAll("[data-stat-nar]").forEach(function (inp) { inp.addEventListener("input", function () { draft.person.stats[Number(inp.getAttribute("data-stat-nar"))].n.ar = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-stat-nen]").forEach(function (inp) { inp.addEventListener("input", function () { draft.person.stats[Number(inp.getAttribute("data-stat-nen"))].n.en = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-stat-lar]").forEach(function (inp) { inp.addEventListener("input", function () { draft.person.stats[Number(inp.getAttribute("data-stat-lar"))].l.ar = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-stat-len]").forEach(function (inp) { inp.addEventListener("input", function () { draft.person.stats[Number(inp.getAttribute("data-stat-len"))].l.en = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-stat-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        draft.person.stats.splice(Number(btn.getAttribute("data-stat-del")), 1);
        markDirty();
        renderHeroTab(panel);
      });
    });

    function syncOverlayMini() {
      var mini = document.getElementById("ov-mini-card");
      if (!mini) return;
      var op = Number(document.getElementById("ov-opacity").value);
      var a = op / 100;
      mini.style.display = draft.heroOverlay.visible === false ? "none" : "block";
      mini.style.background = "rgb(44 40 36 / " + a.toFixed(2) + ")";
      mini.style.borderColor = "rgb(255 255 255 / " + (a * 0.25).toFixed(2) + ")";
      document.getElementById("ov-opacity-val").textContent = op + "%";
    }

    document.getElementById("ov-visible").addEventListener("change", function (e) { draft.heroOverlay.visible = e.target.checked; markDirty(); syncOverlayMini(); });
    document.getElementById("ov-opacity").addEventListener("input", function (e) { draft.heroOverlay.opacity = Number(e.target.value); markDirty(); syncOverlayMini(); });
    document.getElementById("ov-badge-ar").addEventListener("input", function (e) { draft.heroOverlay.badge.ar = e.target.value; markDirty(); });
    document.getElementById("ov-badge-en").addEventListener("input", function (e) { draft.heroOverlay.badge.en = e.target.value; markDirty(); });
    document.getElementById("ov-title-ar").addEventListener("input", function (e) { draft.heroOverlay.title.ar = e.target.value; markDirty(); });
    document.getElementById("ov-title-en").addEventListener("input", function (e) { draft.heroOverlay.title.en = e.target.value; markDirty(); });
    document.getElementById("ov-sub-ar").addEventListener("input", function (e) { draft.heroOverlay.subtitle.ar = e.target.value; markDirty(); });
    document.getElementById("ov-sub-en").addEventListener("input", function (e) { draft.heroOverlay.subtitle.en = e.target.value; markDirty(); });

    document.getElementById("h-add-slide").addEventListener("click", function () {
      draft.heroSlides.push({
        src: "/public/portraits/portrait.jpg",
        alt: { ar: "صورة جديدة", en: "New photo" },
        frame: { x: 50, y: 20, scale: 1, fit: "cover" },
        badge: { ar: "", en: "" },
        title: { ar: "", en: "" },
        subtitle: { ar: "", en: "" },
      });
      markDirty();
      renderHeroTab(panel);
    });

    slides.forEach(function (s, i) {
      var box = panel.querySelector('[data-sl-img="' + i + '"]');
      mountImageEditor(box, {
        label: "صورة الشريحة #" + (i + 1),
        aspect: "portrait",
        src: s.src,
        frame: s.frame,
        onChange: function (nextSrc, nextFrame) {
          draft.heroSlides[i].src = nextSrc;
          draft.heroSlides[i].frame = nextFrame;
          if (i === 0) {
            var miniImg = document.getElementById("ov-mini-preview-img");
            if (miniImg && safeUrl(nextSrc)) {
              miniImg.src = safeUrl(nextSrc);
              miniImg.setAttribute("style", frameCss(nextFrame));
            }
          }
          markDirty();
        },
      });
    });

    panel.querySelectorAll("[data-sl-up]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-sl-up"));
        var tmp = draft.heroSlides[idx - 1];
        draft.heroSlides[idx - 1] = draft.heroSlides[idx];
        draft.heroSlides[idx] = tmp;
        markDirty();
        renderHeroTab(panel);
      });
    });
    panel.querySelectorAll("[data-sl-dn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = Number(btn.getAttribute("data-sl-dn"));
        var tmp = draft.heroSlides[idx + 1];
        draft.heroSlides[idx + 1] = draft.heroSlides[idx];
        draft.heroSlides[idx] = tmp;
        markDirty();
        renderHeroTab(panel);
      });
    });
    panel.querySelectorAll("[data-sl-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        draft.heroSlides.splice(Number(btn.getAttribute("data-sl-del")), 1);
        markDirty();
        renderHeroTab(panel);
      });
    });

    function bindSlideField(attr, field, langKey) {
      panel.querySelectorAll("[" + attr + "]").forEach(function (inp) {
        inp.addEventListener("input", function () {
          var i = Number(inp.getAttribute(attr));
          if (!draft.heroSlides[i][field]) draft.heroSlides[i][field] = { ar: "", en: "" };
          draft.heroSlides[i][field][langKey] = inp.value;
          markDirty();
        });
      });
    }
    bindSlideField("data-sl-bar", "badge", "ar");
    bindSlideField("data-sl-ben", "badge", "en");
    bindSlideField("data-sl-tar", "title", "ar");
    bindSlideField("data-sl-ten", "title", "en");
    bindSlideField("data-sl-sar", "subtitle", "ar");
    bindSlideField("data-sl-sen", "subtitle", "en");
    bindSlideField("data-sl-aar", "alt", "ar");
    bindSlideField("data-sl-aen", "alt", "en");
  }

  // ---- TAB 2: Home Sections Ordering ----
  function renderSectionsTab(panel) {
    var names = {
      hero: "البداية والهيرو (Hero)",
      about: "السيرة الذاتية والمكتب والجوائز (About)",
      works: "المؤلفات والكتب (Works)",
      articles: "المقالات (Articles)",
      gatherings: "المؤتمرات والندوات (Conferences)",
      consult: "المركز والاستشارات والحجز (Consultations)",
      ask: "اسأل الـ AI (Ask AI)",
    };
    var list = draft.homeSections || [];

    panel.innerHTML =
      '<div class="panel-head"><div><h1>ترتيب أقسام الصفحة الرئيسية</h1><p class="panel-sub">غيّر ترتيب ظهور الأقسام على الصفحة الرئيسية وقائمة التنقل الجانبية، أو أخفِ أي قسم مؤقتاً.</p></div></div>' +
      '<div class="studio-card">' +
      list.map(function (sec, i) {
        return (
          '<div class="row-item">' +
          '<div><strong>' + (i + 1) + ". " + esc(names[sec.id] || sec.id) + "</strong></div>" +
          '<div class="row-actions">' +
          '<label class="check-inline"><input type="checkbox" data-sec-vis="' + i + '"' + (sec.visible !== false ? " checked" : "") + '><span>ظاهر على الرئيسية</span></label>' +
          (i > 0 ? '<button type="button" class="btn-sm" data-sec-up="' + i + '">▲ للأعلى</button>' : "") +
          (i < list.length - 1 ? '<button type="button" class="btn-sm" data-sec-dn="' + i + '">▼ للأسفل</button>' : "") +
          "</div></div>"
        );
      }).join("") +
      "</div>";

    panel.querySelectorAll("[data-sec-vis]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        draft.homeSections[Number(chk.getAttribute("data-sec-vis"))].visible = chk.checked;
        markDirty();
      });
    });
    panel.querySelectorAll("[data-sec-up]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = Number(btn.getAttribute("data-sec-up"));
        var tmp = draft.homeSections[i - 1];
        draft.homeSections[i - 1] = draft.homeSections[i];
        draft.homeSections[i] = tmp;
        markDirty();
        renderSectionsTab(panel);
      });
    });
    panel.querySelectorAll("[data-sec-dn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = Number(btn.getAttribute("data-sec-dn"));
        var tmp = draft.homeSections[i + 1];
        draft.homeSections[i + 1] = draft.homeSections[i];
        draft.homeSections[i] = tmp;
        markDirty();
        renderSectionsTab(panel);
      });
    });
  }

  // ---- TAB 3: About, Office Photo, Roles, Education, Awards ----
  function renderAboutTab(panel) {
    panel.innerHTML =
      '<div class="panel-head"><div><h1>السيرة الذاتية وصورة المكتب والمؤهلات</h1><p class="panel-sub">تعديل الاسم الكامل، السيرة، صورة المكتب وضبطها، الأدوار، المؤهلات، والجوائز.</p></div></div>' +
      '<div class="studio-card"><h3>السيرة الأساسية</h3>' +
      '<div class="grid-2">' +
      '<label class="s-field"><span>الاسم الكامل (عربي)</span><input class="field" id="ab-fn-ar" value="' + esc(draft.person.fullName.ar) + '"></label>' +
      '<label class="s-field"><span>Full Name (EN)</span><input class="field" dir="ltr" id="ab-fn-en" value="' + esc(draft.person.fullName.en) + '"></label>' +
      '<label class="s-field"><span>نبذة السيرة (عربي)</span><textarea class="field" rows="3" id="ab-bio-ar">' + esc(draft.person.aboutBio.ar) + '</textarea></label>' +
      '<label class="s-field"><span>About Bio (EN)</span><textarea class="field" dir="ltr" rows="3" id="ab-bio-en">' + esc(draft.person.aboutBio.en) + '</textarea></label>' +
      "</div></div>" +

      '<div class="studio-card"><h3>قسم المكتب وصورته</h3>' +
      '<div id="ab-office-img"></div>' +
      '<div class="grid-2">' +
      '<label class="s-field"><span>عنوان المكتب (عربي)</span><input class="field" id="ab-ot-ar" value="' + esc(draft.person.officeSection.title.ar) + '"></label>' +
      '<label class="s-field"><span>Office Title (EN)</span><input class="field" dir="ltr" id="ab-ot-en" value="' + esc(draft.person.officeSection.title.en) + '"></label>' +
      '<label class="s-field"><span>وصف المكتب (عربي)</span><textarea class="field" rows="3" id="ab-ob-ar">' + esc(draft.person.officeSection.body.ar) + '</textarea></label>' +
      '<label class="s-field"><span>Office Body (EN)</span><textarea class="field" dir="ltr" rows="3" id="ab-ob-en">' + esc(draft.person.officeSection.body.en) + '</textarea></label>' +
      "</div></div>" +

      '<div class="studio-card"><div class="panel-head"><h3>أدوار وعضويات (' + draft.roles.length + ')</h3><button type="button" class="btn-sm" id="ab-add-role">+ إضافة دور</button></div>' +
      draft.roles.map(function (r, i) {
        return (
          '<div class="row-item"><div class="grid-2" style="flex:1">' +
          '<input class="field" data-role-ar="' + i + '" value="' + esc(r.ar) + '">' +
          '<input class="field" dir="ltr" data-role-en="' + i + '" value="' + esc(r.en) + '">' +
          '</div><button type="button" class="btn-sm is-danger" data-role-del="' + i + '">حذف</button></div>'
        );
      }).join("") +
      "</div>" +

      '<div class="studio-card"><div class="panel-head"><h3>المؤهلات العلمية (' + draft.education.length + ')</h3><button type="button" class="btn-sm" id="ab-add-edu">+ إضافة مؤهل</button></div>' +
      draft.education.map(function (ed, i) {
        return (
          '<div class="sub-box"><div class="panel-head"><strong>مؤهل #' + (i + 1) + '</strong><button type="button" class="btn-sm is-danger" data-edu-del="' + i + '">حذف</button></div>' +
          '<div class="grid-3">' +
          '<label class="s-field"><span>السنة</span><input class="field" data-edu-yr="' + i + '" value="' + esc(ed.year) + '"></label>' +
          '<label class="s-field"><span>الدرجة (عربي)</span><input class="field" data-edu-tar="' + i + '" value="' + esc(ed.title.ar) + '"></label>' +
          '<label class="s-field"><span>Degree (EN)</span><input class="field" dir="ltr" data-edu-ten="' + i + '" value="' + esc(ed.title.en) + '"></label>' +
          '</div><div class="grid-2">' +
          '<label class="s-field"><span>التفاصيل (عربي)</span><input class="field" data-edu-dar="' + i + '" value="' + esc(ed.detail.ar) + '"></label>' +
          '<label class="s-field"><span>Details (EN)</span><input class="field" dir="ltr" data-edu-den="' + i + '" value="' + esc(ed.detail.en) + '"></label>' +
          "</div></div>"
        );
      }).join("") +
      "</div>" +

      '<div class="studio-card"><div class="panel-head"><h3>الجوائز والتكريمات (' + draft.awards.length + ')</h3><button type="button" class="btn-sm" id="ab-add-aw">+ إضافة جائزة</button></div>' +
      draft.awards.map(function (aw, i) {
        return (
          '<div class="row-item"><div class="grid-3" style="flex:1">' +
          '<input class="field" type="number" data-aw-yr="' + i + '" value="' + esc(aw.year) + '">' +
          '<input class="field" data-aw-ar="' + i + '" value="' + esc(aw.title.ar) + '">' +
          '<input class="field" dir="ltr" data-aw-en="' + i + '" value="' + esc(aw.title.en) + '">' +
          '</div><button type="button" class="btn-sm is-danger" data-aw-del="' + i + '">حذف</button></div>'
        );
      }).join("") +
      "</div>";

    mountImageEditor(document.getElementById("ab-office-img"), {
      label: "صورة المكتب",
      aspect: "default",
      src: draft.person.officeSection.image,
      frame: draft.person.officeSection.imageFrame,
      onChange: function (src, frame) {
        draft.person.officeSection.image = src;
        draft.person.officeSection.imageFrame = frame;
        markDirty();
      },
    });

    document.getElementById("ab-fn-ar").addEventListener("input", function (e) { draft.person.fullName.ar = e.target.value; markDirty(); });
    document.getElementById("ab-fn-en").addEventListener("input", function (e) { draft.person.fullName.en = e.target.value; markDirty(); });
    document.getElementById("ab-bio-ar").addEventListener("input", function (e) { draft.person.aboutBio.ar = e.target.value; markDirty(); });
    document.getElementById("ab-bio-en").addEventListener("input", function (e) { draft.person.aboutBio.en = e.target.value; markDirty(); });
    document.getElementById("ab-ot-ar").addEventListener("input", function (e) { draft.person.officeSection.title.ar = e.target.value; markDirty(); });
    document.getElementById("ab-ot-en").addEventListener("input", function (e) { draft.person.officeSection.title.en = e.target.value; markDirty(); });
    document.getElementById("ab-ob-ar").addEventListener("input", function (e) { draft.person.officeSection.body.ar = e.target.value; markDirty(); });
    document.getElementById("ab-ob-en").addEventListener("input", function (e) { draft.person.officeSection.body.en = e.target.value; markDirty(); });

    document.getElementById("ab-add-role").addEventListener("click", function () { draft.roles.push({ ar: "", en: "" }); markDirty(); renderAboutTab(panel); });
    panel.querySelectorAll("[data-role-ar]").forEach(function (inp) { inp.addEventListener("input", function () { draft.roles[Number(inp.getAttribute("data-role-ar"))].ar = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-role-en]").forEach(function (inp) { inp.addEventListener("input", function () { draft.roles[Number(inp.getAttribute("data-role-en"))].en = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-role-del]").forEach(function (btn) { btn.addEventListener("click", function () { draft.roles.splice(Number(btn.getAttribute("data-role-del")), 1); markDirty(); renderAboutTab(panel); }); });

    document.getElementById("ab-add-edu").addEventListener("click", function () { draft.education.push({ year: "2024", title: { ar: "", en: "" }, detail: { ar: "", en: "" } }); markDirty(); renderAboutTab(panel); });
    panel.querySelectorAll("[data-edu-yr]").forEach(function (inp) { inp.addEventListener("input", function () { draft.education[Number(inp.getAttribute("data-edu-yr"))].year = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-edu-tar]").forEach(function (inp) { inp.addEventListener("input", function () { draft.education[Number(inp.getAttribute("data-edu-tar"))].title.ar = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-edu-ten]").forEach(function (inp) { inp.addEventListener("input", function () { draft.education[Number(inp.getAttribute("data-edu-ten"))].title.en = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-edu-dar]").forEach(function (inp) { inp.addEventListener("input", function () { draft.education[Number(inp.getAttribute("data-edu-dar"))].detail.ar = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-edu-den]").forEach(function (inp) { inp.addEventListener("input", function () { draft.education[Number(inp.getAttribute("data-edu-den"))].detail.en = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-edu-del]").forEach(function (btn) { btn.addEventListener("click", function () { draft.education.splice(Number(btn.getAttribute("data-edu-del")), 1); markDirty(); renderAboutTab(panel); }); });

    document.getElementById("ab-add-aw").addEventListener("click", function () { draft.awards.push({ year: 2024, title: { ar: "", en: "" } }); markDirty(); renderAboutTab(panel); });
    panel.querySelectorAll("[data-aw-yr]").forEach(function (inp) { inp.addEventListener("input", function () { draft.awards[Number(inp.getAttribute("data-aw-yr"))].year = Number(inp.value) || 2024; markDirty(); }); });
    panel.querySelectorAll("[data-aw-ar]").forEach(function (inp) { inp.addEventListener("input", function () { draft.awards[Number(inp.getAttribute("data-aw-ar"))].title.ar = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-aw-en]").forEach(function (inp) { inp.addEventListener("input", function () { draft.awards[Number(inp.getAttribute("data-aw-en"))].title.en = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-aw-del]").forEach(function (btn) { btn.addEventListener("click", function () { draft.awards.splice(Number(btn.getAttribute("data-aw-del")), 1); markDirty(); renderAboutTab(panel); }); });
  }

  // ---- TAB 4: Works (Two-Zone Drag & Drop + PDF Upload) ----
  function renderWorksTab(panel) {
    var works = draft.works || [];
    var hasOnHomeFlag = works.some(function (item) { return typeof item.onHome === "boolean"; });
    if (!hasOnHomeFlag && works.length) {
      works.forEach(function (item, idx) {
        item.onHome = idx < (draft.homeWorksLimit || 8);
      });
    }
    if (selectedWorkIdx >= works.length) selectedWorkIdx = Math.max(0, works.length - 1);
    var w = works[selectedWorkIdx];

    var homeItems = [];
    var catalogItems = [];
    works.forEach(function (item, idx) {
      if (item.onHome) homeItems.push({ item: item, idx: idx });
      else catalogItems.push({ item: item, idx: idx });
    });

    function renderDndItem(entry, isHome) {
      var item = entry.item;
      var i = entry.idx;
      var hasPdf = Boolean(item.downloadUrl || item.href);
      return (
        '<div class="work-dnd-item' + (i === selectedWorkIdx ? " is-selected" : "") + '" draggable="true" data-wk-drag="' + i + '" data-wk-zone="' + (isHome ? "home" : "catalog") + '">' +
        '<div class="work-dnd-title" data-wk-pick="' + i + '">' +
        "<strong>" + esc(item.title.ar) + "</strong>" +
        '<span>' + esc(item.year) + (hasPdf ? " · متاح للتحميل" : "") + "</span>" +
        "</div>" +
        '<div class="work-dnd-checks" data-no-drag="1">' +
        '<label class="work-dnd-chk" title="إظهار زر تحميل الكتاب"><input type="checkbox" data-wk-dl-chk="' + i + '"' + (item.showDownload !== false ? " checked" : "") + '><span>تحميل</span></label>' +
        '<label class="work-dnd-chk" title="إظهار زر طلب الكتاب"><input type="checkbox" data-wk-ord-chk="' + i + '"' + (item.showOrder !== false ? " checked" : "") + '><span>طلب</span></label>' +
        "</div>" +
        '<div class="row-actions">' +
        (isHome
          ? '<button type="button" class="btn-sm" data-wk-move-cat="' + i + '" title="إزالة من الرئيسية">← للمؤلفات</button>'
          : '<button type="button" class="btn-sm is-sage" data-wk-move-home="' + i + '" title="عرض على الرئيسية">+ للرئيسية</button>') +
        "</div>" +
        "</div>"
      );
    }

    var dlVal = (w && (w.downloadUrl || w.href)) || "";
    var isPdfUpload = Boolean(w && w.pdfName);
    var dlEnabledCount = works.filter(function (x) { return x.showDownload !== false; }).length;
    var ordEnabledCount = works.filter(function (x) { return x.showOrder !== false; }).length;
    var allDlChecked = works.length > 0 && dlEnabledCount === works.length;
    var allOrdChecked = works.length > 0 && ordEnabledCount === works.length;

    panel.innerHTML =
      '<div class="panel-head"><div><h1>المؤلفات والعرض على الصفحة الرئيسية</h1><p class="panel-sub">اسحب وأفلت الكتب بين منطقة «العرض على الرئيسية» ومنطقة «المؤلفات»، وتحكم في أزرار «تحميل الكتاب» و«طلب الكتاب» اختيارياً.</p></div>' +
      '<button type="button" class="pill pill-primary" id="wk-add">+ إضافة كتاب / دراسة</button></div>' +

      '<div class="studio-card">' +
      '<div class="work-btns-bar">' +
      '<strong>أزرار المؤلفات (لجميع الكتب):</strong>' +
      '<label class="check-inline"><input type="checkbox" id="wk-all-dl"' + (allDlChecked ? " checked" : "") + '><span>إظهار زر «تحميل الكتاب»</span></label>' +
      '<label class="check-inline"><input type="checkbox" id="wk-all-ord"' + (allOrdChecked ? " checked" : "") + '><span>إظهار زر «طلب الكتاب»</span></label>' +
      '<span class="s-hint">أو حدّد لكل كتاب على حدة من القائمة أو من محرر الكتاب أدناه.</span>' +
      "</div>" +
      '<div class="dnd-zones">' +
      '<div class="drop-zone is-home-zone" data-drop-zone="home">' +
      '<div class="drop-zone-head"><strong>العرض على الرئيسية (' + homeItems.length + ')</strong><span class="s-hint">تظهر مباشرة قبل زر المزيد</span></div>' +
      (homeItems.length
        ? homeItems.map(function (entry) { return renderDndItem(entry, true); }).join("")
        : '<div class="s-hint" style="padding:1.25rem;text-align:center">اسحب الكتب هنا لعرضها مباشرة على الصفحة الرئيسية</div>') +
      "</div>" +
      '<div class="drop-zone" data-drop-zone="catalog">' +
      '<div class="drop-zone-head"><strong>المؤلفات (' + catalogItems.length + ')</strong><span class="s-hint">تظهر عند الضغط على «المزيد»</span></div>' +
      (catalogItems.length
        ? catalogItems.map(function (entry) { return renderDndItem(entry, false); }).join("")
        : '<div class="s-hint" style="padding:1.25rem;text-align:center">جميع المؤلفات معروضة حالياً على الرئيسية</div>') +
      "</div>" +
      "</div>" +
      '<div class="grid-2">' +
      '<label class="s-field"><span>نص زر المزيد (عربي)</span><input class="field" id="wk-more-ar" value="' + esc((draft.ui.moreWorks && draft.ui.moreWorks.ar) || "المزيد") + '"></label>' +
      '<label class="s-field"><span>More Button (EN)</span><input class="field" dir="ltr" id="wk-more-en" value="' + esc((draft.ui.moreWorks && draft.ui.moreWorks.en) || "More") + '"></label>' +
      "</div></div>" +

      '<div class="studio-card"><h3>تحرير الكتاب المحدد (' + works.length + ')</h3>' +
      '<select class="field" id="wk-select">' +
      works.map(function (item, i) {
        return '<option value="' + i + '"' + (i === selectedWorkIdx ? " selected" : "") + ">" + esc((item.onHome ? "★ " : "") + item.title.ar + " (" + item.year + ")") + "</option>";
      }).join("") +
      "</select>" +
      (w
        ? '<div class="sub-box">' +
          '<div class="panel-head"><strong>تحرير: ' + esc(w.title.ar) + '</strong><div class="row-actions">' +
          (selectedWorkIdx > 0 ? '<button type="button" class="btn-sm" id="wk-up">▲ تقديم</button>' : "") +
          (selectedWorkIdx < works.length - 1 ? '<button type="button" class="btn-sm" id="wk-dn">▼ تأخير</button>' : "") +
          (works.length > 1 ? '<button type="button" class="btn-sm is-danger" id="wk-del">حذف الكتاب</button>' : "") +
          "</div></div>" +
          '<div id="wk-cover-editor"></div>' +
          '<div class="grid-3">' +
          '<label class="s-field"><span>التصنيف</span><select class="field" id="wk-cat">' +
          (draft.categories || []).map(function (c) {
            return '<option value="' + esc(c.id) + '"' + (w.category === c.id ? " selected" : "") + ">" + esc(c.title.ar) + "</option>";
          }).join("") +
          "</select></label>" +
          '<label class="s-field"><span>سنة النشر</span><input class="field tabular" type="number" id="wk-year" value="' + esc(w.year) + '"></label>' +
          '<label class="check-inline" style="align-self:center"><input type="checkbox" id="wk-on-home"' + (w.onHome ? " checked" : "") + "><span>يعرض على الصفحة الرئيسية</span></label>" +
          "</div>" +
          '<div class="work-btns-bar">' +
          '<strong>أزرار هذا الكتاب:</strong>' +
          '<label class="check-inline"><input type="checkbox" id="wk-show-dl"' + (w.showDownload !== false ? " checked" : "") + "><span>إظهار زر «تحميل الكتاب»</span></label>" +
          '<label class="check-inline"><input type="checkbox" id="wk-show-ord"' + (w.showOrder !== false ? " checked" : "") + "><span>إظهار زر «طلب الكتاب»</span></label>" +
          "</div>" +
          '<div class="grid-2">' +
          '<label class="s-field"><span>العنوان (عربي)</span><input class="field" id="wk-tar" value="' + esc(w.title.ar) + '"></label>' +
          '<label class="s-field"><span>Title (EN)</span><input class="field" dir="ltr" id="wk-ten" value="' + esc(w.title.en) + '"></label>' +
          '<label class="s-field"><span>دار النشر / السلسلة (عربي)</span><input class="field" id="wk-par" value="' + esc(w.publisher.ar) + '"></label>' +
          '<label class="s-field"><span>Publisher (EN)</span><input class="field" dir="ltr" id="wk-pen" value="' + esc(w.publisher.en) + '"></label>' +
          '<label class="s-field"><span>النبذة (عربي)</span><textarea class="field" rows="3" id="wk-bar">' + esc(w.blurb.ar) + '</textarea></label>' +
          '<label class="s-field"><span>Blurb (EN)</span><textarea class="field" dir="ltr" rows="3" id="wk-ben">' + esc(w.blurb.en) + '</textarea></label>' +
          "</div>" +
          '<div class="pdf-upload-box">' +
          '<div class="panel-head"><strong>رابط التحميل ونسخة PDF للكتاب</strong><div class="row-actions">' +
          '<label class="btn-sm is-sage" style="cursor:pointer">رفع ملف PDF على الموقع<input type="file" accept="application/pdf,.pdf" class="hidden" id="wk-pdf-file"></label>' +
          (dlVal ? '<a class="btn-sm" href="' + esc(safeUrl(dlVal)) + '" target="_blank" rel="noopener">معاينة / تنزيل ↗</a>' : "") +
          (dlVal ? '<button type="button" class="btn-sm is-danger" id="wk-pdf-clear">إزالة الرابط</button>' : "") +
          "</div></div>" +
          (isPdfUpload ? '<div class="s-hint" style="color:var(--sage);font-weight:700">ملف PDF مرفوع: ' + esc(w.pdfName) + "</div>" : "") +
          '<div id="wk-pdf-status" class="s-hint"></div>' +
          '<label class="s-field"><span>رابط التحميل المباشر (يمتلئ تلقائياً عند رفع PDF أو أدخل رابطاً مباشراً)</span>' +
          '<input class="field" dir="ltr" id="wk-href" value="' + esc(dlVal) + '" placeholder="/uploads/pdfs/... أو https://..."></label>' +
          "</div>" +
          "</div>"
        : "") +
      "</div>";

    // Wire Two-Zone Drag & Drop
    var draggedIdx = null;
    function moveWork(fromIdx, targetZone, beforeIdx) {
      if (fromIdx == null || fromIdx < 0 || fromIdx >= works.length) return;
      var moving = works[fromIdx];
      moving.onHome = targetZone === "home";
      if (typeof beforeIdx === "number" && beforeIdx >= 0 && beforeIdx !== fromIdx && beforeIdx < works.length) {
        works.splice(fromIdx, 1);
        var insertAt = fromIdx < beforeIdx ? beforeIdx - 1 : beforeIdx;
        works.splice(insertAt, 0, moving);
        selectedWorkIdx = insertAt;
      } else {
        works.splice(fromIdx, 1);
        works.push(moving);
        selectedWorkIdx = works.length - 1;
      }
      draft.homeWorksLimit = works.filter(function (x) { return x.onHome; }).length || 1;
      markDirty();
      renderWorksTab(panel);
    }

    panel.querySelectorAll("[data-wk-drag]").forEach(function (card) {
      card.addEventListener("dragstart", function (e) {
        draggedIdx = Number(card.getAttribute("data-wk-drag"));
        card.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", String(draggedIdx));
        }
      });
      card.addEventListener("dragend", function () {
        card.classList.remove("is-dragging");
        panel.querySelectorAll(".is-drop-target,.is-drag-over").forEach(function (el) {
          el.classList.remove("is-drop-target", "is-drag-over");
        });
      });
      card.addEventListener("dragover", function (e) {
        e.preventDefault();
        card.classList.add("is-drop-target");
      });
      card.addEventListener("dragleave", function () {
        card.classList.remove("is-drop-target");
      });
      card.addEventListener("drop", function (e) {
        e.preventDefault();
        e.stopPropagation();
        var from = draggedIdx != null ? draggedIdx : Number(e.dataTransfer && e.dataTransfer.getData("text/plain"));
        var targetIdx = Number(card.getAttribute("data-wk-drag"));
        var zone = card.getAttribute("data-wk-zone");
        moveWork(from, zone, targetIdx);
      });
    });

    panel.querySelectorAll("[data-drop-zone]").forEach(function (zoneEl) {
      zoneEl.addEventListener("dragover", function (e) {
        e.preventDefault();
        zoneEl.classList.add("is-drag-over");
      });
      zoneEl.addEventListener("dragleave", function () {
        zoneEl.classList.remove("is-drag-over");
      });
      zoneEl.addEventListener("drop", function (e) {
        e.preventDefault();
        zoneEl.classList.remove("is-drag-over");
        var from = draggedIdx != null ? draggedIdx : Number(e.dataTransfer && e.dataTransfer.getData("text/plain"));
        var zone = zoneEl.getAttribute("data-drop-zone");
        moveWork(from, zone, null);
      });
    });

    panel.querySelectorAll("[data-wk-pick]").forEach(function (el) {
      el.addEventListener("click", function () {
        selectedWorkIdx = Number(el.getAttribute("data-wk-pick")) || 0;
        renderWorksTab(panel);
      });
    });
    panel.querySelectorAll("[data-wk-move-home]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var idx = Number(btn.getAttribute("data-wk-move-home"));
        works[idx].onHome = true;
        draft.homeWorksLimit = works.filter(function (x) { return x.onHome; }).length || 1;
        markDirty();
        renderWorksTab(panel);
      });
    });
    panel.querySelectorAll("[data-wk-move-cat]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        var idx = Number(btn.getAttribute("data-wk-move-cat"));
        works[idx].onHome = false;
        draft.homeWorksLimit = works.filter(function (x) { return x.onHome; }).length || 1;
        markDirty();
        renderWorksTab(panel);
      });
    });

    document.getElementById("wk-more-ar").addEventListener("input", function (e) { draft.ui.moreWorks.ar = e.target.value; markDirty(); });
    document.getElementById("wk-more-en").addEventListener("input", function (e) { draft.ui.moreWorks.en = e.target.value; markDirty(); });

    document.getElementById("wk-add").addEventListener("click", function () {
      draft.works.unshift({
        slug: "work-" + Date.now(),
        year: new Date().getFullYear(),
        category: "stories",
        onHome: true,
        showDownload: true,
        showOrder: true,
        title: { ar: "كتاب جديد", en: "New Book" },
        publisher: { ar: "", en: "" },
        blurb: { ar: "", en: "" },
      });
      selectedWorkIdx = 0;
      markDirty();
      renderWorksTab(panel);
    });

    document.getElementById("wk-select").addEventListener("change", function (e) {
      selectedWorkIdx = Number(e.target.value) || 0;
      renderWorksTab(panel);
    });

    function syncMasterBtnCheckboxes() {
      var allDl = document.getElementById("wk-all-dl");
      var allOrd = document.getElementById("wk-all-ord");
      var dlC = works.filter(function (x) { return x.showDownload !== false; }).length;
      var ordC = works.filter(function (x) { return x.showOrder !== false; }).length;
      if (allDl) {
        allDl.checked = works.length > 0 && dlC === works.length;
        allDl.indeterminate = dlC > 0 && dlC < works.length;
      }
      if (allOrd) {
        allOrd.checked = works.length > 0 && ordC === works.length;
        allOrd.indeterminate = ordC > 0 && ordC < works.length;
      }
    }
    syncMasterBtnCheckboxes();

    var masterDlEl = document.getElementById("wk-all-dl");
    if (masterDlEl) {
      masterDlEl.addEventListener("change", function (e) {
        var nextVal = Boolean(e.target.checked);
        works.forEach(function (item) { item.showDownload = nextVal; });
        markDirty();
        renderWorksTab(panel);
      });
    }
    var masterOrdEl = document.getElementById("wk-all-ord");
    if (masterOrdEl) {
      masterOrdEl.addEventListener("change", function (e) {
        var nextVal = Boolean(e.target.checked);
        works.forEach(function (item) { item.showOrder = nextVal; });
        markDirty();
        renderWorksTab(panel);
      });
    }

    panel.querySelectorAll("[data-no-drag]").forEach(function (box) {
      box.addEventListener("click", function (e) { e.stopPropagation(); });
      box.addEventListener("mousedown", function (e) { e.stopPropagation(); });
      box.addEventListener("dragstart", function (e) { e.preventDefault(); e.stopPropagation(); });
    });

    panel.querySelectorAll("[data-wk-dl-chk]").forEach(function (chk) {
      chk.addEventListener("change", function (e) {
        e.stopPropagation();
        var idx = Number(chk.getAttribute("data-wk-dl-chk"));
        if (!works[idx]) return;
        works[idx].showDownload = Boolean(chk.checked);
        if (idx === selectedWorkIdx) {
          var ed = document.getElementById("wk-show-dl");
          if (ed) ed.checked = works[idx].showDownload;
        }
        syncMasterBtnCheckboxes();
        markDirty();
      });
    });

    panel.querySelectorAll("[data-wk-ord-chk]").forEach(function (chk) {
      chk.addEventListener("change", function (e) {
        e.stopPropagation();
        var idx = Number(chk.getAttribute("data-wk-ord-chk"));
        if (!works[idx]) return;
        works[idx].showOrder = Boolean(chk.checked);
        if (idx === selectedWorkIdx) {
          var ed = document.getElementById("wk-show-ord");
          if (ed) ed.checked = works[idx].showOrder;
        }
        syncMasterBtnCheckboxes();
        markDirty();
      });
    });

    if (w) {
      mountImageEditor(document.getElementById("wk-cover-editor"), {
        label: "غلاف الكتاب (رفع صورة وضبطها يميناً ويساراً)",
        aspect: "portrait",
        src: w.cover || "",
        frame: w.coverFrame || { x: 50, y: 50, scale: 1, fit: "contain" },
        onChange: function (src, frame) {
          w.cover = src;
          w.coverFrame = frame;
          markDirty();
        },
      });
      document.getElementById("wk-cat").addEventListener("change", function (e) { w.category = e.target.value; markDirty(); });
      document.getElementById("wk-year").addEventListener("input", function (e) { w.year = Number(e.target.value) || 2024; markDirty(); });
      document.getElementById("wk-on-home").addEventListener("change", function (e) {
        w.onHome = e.target.checked;
        draft.homeWorksLimit = works.filter(function (x) { return x.onHome; }).length || 1;
        markDirty();
        renderWorksTab(panel);
      });
      document.getElementById("wk-show-dl").addEventListener("change", function (e) {
        w.showDownload = Boolean(e.target.checked);
        var listChk = panel.querySelector('[data-wk-dl-chk="' + selectedWorkIdx + '"]');
        if (listChk) listChk.checked = w.showDownload;
        syncMasterBtnCheckboxes();
        markDirty();
      });
      document.getElementById("wk-show-ord").addEventListener("change", function (e) {
        w.showOrder = Boolean(e.target.checked);
        var listChk = panel.querySelector('[data-wk-ord-chk="' + selectedWorkIdx + '"]');
        if (listChk) listChk.checked = w.showOrder;
        syncMasterBtnCheckboxes();
        markDirty();
      });
      document.getElementById("wk-tar").addEventListener("input", function (e) { w.title.ar = e.target.value; markDirty(); });
      document.getElementById("wk-ten").addEventListener("input", function (e) { w.title.en = e.target.value; markDirty(); });
      document.getElementById("wk-par").addEventListener("input", function (e) { w.publisher.ar = e.target.value; markDirty(); });
      document.getElementById("wk-pen").addEventListener("input", function (e) { w.publisher.en = e.target.value; markDirty(); });
      document.getElementById("wk-bar").addEventListener("input", function (e) { w.blurb.ar = e.target.value; markDirty(); });
      document.getElementById("wk-ben").addEventListener("input", function (e) { w.blurb.en = e.target.value; markDirty(); });
      document.getElementById("wk-href").addEventListener("input", function (e) {
        var val = e.target.value.trim();
        w.downloadUrl = val;
        w.href = val;
        if (!val) delete w.pdfName;
        markDirty();
      });

      var pdfFileIn = document.getElementById("wk-pdf-file");
      if (pdfFileIn) {
        pdfFileIn.addEventListener("change", function () {
          var f = pdfFileIn.files && pdfFileIn.files[0];
          if (!f) return;
          if (f.size > 17 * 1024 * 1024) {
            setStatus("حجم ملف PDF يتجاوز الحد المسموح (17 ميجابايت).", true);
            return;
          }
          var st = document.getElementById("wk-pdf-status");
          if (st) st.textContent = "جارٍ رفع ملف PDF إلى الموقع…";
          var reader = new FileReader();
          reader.onload = function () {
            apiFetch("/api/upload/pdf", {
              method: "POST",
              body: JSON.stringify({ filename: f.name, dataUrl: String(reader.result || "") }),
            })
              .then(function (up) {
                if (!up.ok || !up.data || !up.data.url) {
                  if (st) st.textContent = "تعذر رفع ملف PDF. تأكد من أنه ملف PDF صالح.";
                  setStatus("تعذر رفع ملف PDF.", true);
                  return;
                }
                w.downloadUrl = up.data.url;
                w.href = up.data.url;
                w.pdfName = up.data.filename + " (" + up.data.sizeKb + " KB)";
                markDirty();
                setStatus("تم رفع نسخة PDF للكتاب بنجاح.", false);
                renderWorksTab(panel);
              })
              .catch(function () {
                if (st) st.textContent = "حدث خطأ أثناء رفع ملف PDF.";
                setStatus("حدث خطأ أثناء رفع ملف PDF.", true);
              });
          };
          reader.readAsDataURL(f);
        });
      }

      var pdfClear = document.getElementById("wk-pdf-clear");
      if (pdfClear) {
        pdfClear.addEventListener("click", function () {
          delete w.downloadUrl;
          delete w.href;
          delete w.pdfName;
          markDirty();
          renderWorksTab(panel);
        });
      }

      var up = document.getElementById("wk-up");
      if (up) up.addEventListener("click", function () {
        var t = works[selectedWorkIdx - 1]; works[selectedWorkIdx - 1] = works[selectedWorkIdx]; works[selectedWorkIdx] = t;
        selectedWorkIdx--; markDirty(); renderWorksTab(panel);
      });
      var dn = document.getElementById("wk-dn");
      if (dn) dn.addEventListener("click", function () {
        var t = works[selectedWorkIdx + 1]; works[selectedWorkIdx + 1] = works[selectedWorkIdx]; works[selectedWorkIdx] = t;
        selectedWorkIdx++; markDirty(); renderWorksTab(panel);
      });
      var del = document.getElementById("wk-del");
      if (del) del.addEventListener("click", function () {
        works.splice(selectedWorkIdx, 1);
        selectedWorkIdx = Math.max(0, selectedWorkIdx - 1);
        markDirty(); renderWorksTab(panel);
      });
    }
  }

  // ---- TAB 5: Articles ----
  function renderArticlesTab(panel) {
    var list = draft.articles || [];
    if (selectedArticleIdx >= list.length) selectedArticleIdx = Math.max(0, list.length - 1);
    var a = list[selectedArticleIdx];

    panel.innerHTML =
      '<div class="panel-head"><div><h1>المقالات والمواد الأرشيفية</h1><p class="panel-sub">إضافة وتعديل وحذف المقالات والروابط الأصلية.</p></div>' +
      '<button type="button" class="pill pill-primary" id="ar-add">+ إضافة مقال</button></div>' +
      '<div class="studio-card"><select class="field" id="ar-select">' +
      list.map(function (it, i) { return '<option value="' + i + '"' + (i === selectedArticleIdx ? " selected" : "") + ">" + esc(it.title.ar + " (" + it.year + ")") + "</option>"; }).join("") +
      "</select>" +
      (a
        ? '<div class="sub-box"><div class="panel-head"><strong>تحرير: ' + esc(a.title.ar) + '</strong>' +
          (list.length > 1 ? '<button type="button" class="btn-sm is-danger" id="ar-del">حذف المقال</button>' : "") + "</div>" +
          '<div class="grid-3">' +
          '<label class="s-field"><span>السنة</span><input class="field tabular" type="number" id="ar-yr" value="' + esc(a.year) + '"></label>' +
          '<label class="s-field"><span>المنصة / المصدر (عربي)</span><input class="field" id="ar-oar" value="' + esc(a.outlet.ar) + '"></label>' +
          '<label class="s-field"><span>Outlet (EN)</span><input class="field" dir="ltr" id="ar-oen" value="' + esc(a.outlet.en) + '"></label>' +
          "</div>" +
          '<div class="grid-2">' +
          '<label class="s-field"><span>العنوان (عربي)</span><input class="field" id="ar-tar" value="' + esc(a.title.ar) + '"></label>' +
          '<label class="s-field"><span>Title (EN)</span><input class="field" dir="ltr" id="ar-ten" value="' + esc(a.title.en) + '"></label>' +
          '<label class="s-field"><span>المقتطف (عربي)</span><textarea class="field" rows="2" id="ar-ear">' + esc(a.excerpt.ar) + '</textarea></label>' +
          '<label class="s-field"><span>Excerpt (EN)</span><textarea class="field" dir="ltr" rows="2" id="ar-een">' + esc(a.excerpt.en) + '</textarea></label>' +
          "</div>" +
          '<label class="s-field"><span>رابط المقال الأصلي (اختياري)</span><input class="field" dir="ltr" id="ar-href" value="' + esc(a.href || "") + '"></label>' +
          '<div class="panel-head"><strong>فقرات المقال</strong><button type="button" class="btn-sm" id="ar-add-p">+ إضافة فقرة</button></div>' +
          (a.body || []).map(function (p, pi) {
            return (
              '<div class="row-item"><div class="grid-2" style="flex:1">' +
              '<textarea class="field" rows="2" data-arp-ar="' + pi + '">' + esc(p.ar) + "</textarea>" +
              '<textarea class="field" dir="ltr" rows="2" data-arp-en="' + pi + '">' + esc(p.en) + "</textarea>" +
              '</div><button type="button" class="btn-sm is-danger" data-arp-del="' + pi + '">حذف</button></div>'
            );
          }).join("") +
          "</div>"
        : "") +
      "</div>";

    document.getElementById("ar-add").addEventListener("click", function () {
      list.unshift({ slug: "art-" + Date.now(), year: new Date().getFullYear(), title: { ar: "مقال جديد", en: "New Article" }, outlet: { ar: "مادة الأرشيف", en: "Archive" }, excerpt: { ar: "", en: "" }, body: [{ ar: "", en: "" }] });
      selectedArticleIdx = 0; markDirty(); renderArticlesTab(panel);
    });
    document.getElementById("ar-select").addEventListener("change", function (e) { selectedArticleIdx = Number(e.target.value) || 0; renderArticlesTab(panel); });
    if (a) {
      document.getElementById("ar-yr").addEventListener("input", function (e) { a.year = Number(e.target.value) || 2024; markDirty(); });
      document.getElementById("ar-oar").addEventListener("input", function (e) { a.outlet.ar = e.target.value; markDirty(); });
      document.getElementById("ar-oen").addEventListener("input", function (e) { a.outlet.en = e.target.value; markDirty(); });
      document.getElementById("ar-tar").addEventListener("input", function (e) { a.title.ar = e.target.value; markDirty(); });
      document.getElementById("ar-ten").addEventListener("input", function (e) { a.title.en = e.target.value; markDirty(); });
      document.getElementById("ar-ear").addEventListener("input", function (e) { a.excerpt.ar = e.target.value; markDirty(); });
      document.getElementById("ar-een").addEventListener("input", function (e) { a.excerpt.en = e.target.value; markDirty(); });
      document.getElementById("ar-href").addEventListener("input", function (e) { a.href = e.target.value.trim(); markDirty(); });
      document.getElementById("ar-add-p").addEventListener("click", function () { a.body.push({ ar: "", en: "" }); markDirty(); renderArticlesTab(panel); });
      panel.querySelectorAll("[data-arp-ar]").forEach(function (t) { t.addEventListener("input", function () { a.body[Number(t.getAttribute("data-arp-ar"))].ar = t.value; markDirty(); }); });
      panel.querySelectorAll("[data-arp-en]").forEach(function (t) { t.addEventListener("input", function () { a.body[Number(t.getAttribute("data-arp-en"))].en = t.value; markDirty(); }); });
      panel.querySelectorAll("[data-arp-del]").forEach(function (b) { b.addEventListener("click", function () { a.body.splice(Number(b.getAttribute("data-arp-del")), 1); markDirty(); renderArticlesTab(panel); }); });
      var del = document.getElementById("ar-del");
      if (del) del.addEventListener("click", function () { list.splice(selectedArticleIdx, 1); selectedArticleIdx = Math.max(0, selectedArticleIdx - 1); markDirty(); renderArticlesTab(panel); });
    }
  }

  // ---- TAB 6: Gatherings ----
  function renderGatheringsTab(panel) {
    var list = draft.gatherings || [];
    if (selectedGatheringIdx >= list.length) selectedGatheringIdx = Math.max(0, list.length - 1);
    var g = list[selectedGatheringIdx];

    panel.innerHTML =
      '<div class="panel-head"><div><h1>المؤتمرات والندوات وصورة القسم</h1><p class="panel-sub">إدارة صورة قسم المؤتمرات وتفاصيل المشاركات.</p></div>' +
      '<button type="button" class="pill pill-primary" id="ga-add">+ إضافة مؤتمر</button></div>' +
      '<div class="studio-card"><label class="check-inline"><input type="checkbox" id="ga-img-vis"' + (draft.showGatheringsImage !== false ? " checked" : "") + '><span>إظهار صورة قسم المؤتمرات</span></label>' +
      '<div id="ga-img-editor"></div></div>' +
      '<div class="studio-card"><select class="field" id="ga-select">' +
      list.map(function (it, i) { return '<option value="' + i + '"' + (i === selectedGatheringIdx ? " selected" : "") + ">" + esc(it.title.ar + " (" + it.year + ")") + "</option>"; }).join("") +
      "</select>" +
      (g
        ? '<div class="sub-box"><div class="panel-head"><strong>تحرير: ' + esc(g.title.ar) + '</strong>' +
          (list.length > 1 ? '<button type="button" class="btn-sm is-danger" id="ga-del">حذف</button>' : "") + "</div>" +
          '<div class="grid-3">' +
          '<label class="s-field"><span>السنة</span><input class="field tabular" type="number" id="ga-yr" value="' + esc(g.year) + '"></label>' +
          '<label class="s-field"><span>المكان / الجهة (عربي)</span><input class="field" id="ga-par" value="' + esc(g.place.ar) + '"></label>' +
          '<label class="s-field"><span>Place (EN)</span><input class="field" dir="ltr" id="ga-pen" value="' + esc(g.place.en) + '"></label>' +
          "</div>" +
          '<div class="grid-2">' +
          '<label class="s-field"><span>العنوان (عربي)</span><input class="field" id="ga-tar" value="' + esc(g.title.ar) + '"></label>' +
          '<label class="s-field"><span>Title (EN)</span><input class="field" dir="ltr" id="ga-ten" value="' + esc(g.title.en) + '"></label>' +
          '<label class="s-field"><span>الملخص (عربي)</span><textarea class="field" rows="3" id="ga-sar">' + esc(g.summary.ar) + '</textarea></label>' +
          '<label class="s-field"><span>Summary (EN)</span><textarea class="field" dir="ltr" rows="3" id="ga-sen">' + esc(g.summary.en) + '</textarea></label>' +
          "</div></div>"
        : "") +
      "</div>";

    mountImageEditor(document.getElementById("ga-img-editor"), {
      label: "صورة قسم المؤتمرات",
      aspect: "wide",
      src: draft.gatheringsImage || "",
      frame: draft.gatheringsImageFrame || { x: 50, y: 20, scale: 1, fit: "cover" },
      onChange: function (src, frame) {
        draft.gatheringsImage = src;
        draft.gatheringsImageFrame = frame;
        markDirty();
      },
    });
    document.getElementById("ga-img-vis").addEventListener("change", function (e) { draft.showGatheringsImage = e.target.checked; markDirty(); });
    document.getElementById("ga-add").addEventListener("click", function () {
      list.unshift({ slug: "g-" + Date.now(), year: new Date().getFullYear(), title: { ar: "مؤتمر جديد", en: "New Conference" }, place: { ar: "", en: "" }, summary: { ar: "", en: "" } });
      selectedGatheringIdx = 0; markDirty(); renderGatheringsTab(panel);
    });
    document.getElementById("ga-select").addEventListener("change", function (e) { selectedGatheringIdx = Number(e.target.value) || 0; renderGatheringsTab(panel); });
    if (g) {
      document.getElementById("ga-yr").addEventListener("input", function (e) { g.year = Number(e.target.value) || 2024; markDirty(); });
      document.getElementById("ga-par").addEventListener("input", function (e) { g.place.ar = e.target.value; markDirty(); });
      document.getElementById("ga-pen").addEventListener("input", function (e) { g.place.en = e.target.value; markDirty(); });
      document.getElementById("ga-tar").addEventListener("input", function (e) { g.title.ar = e.target.value; markDirty(); });
      document.getElementById("ga-ten").addEventListener("input", function (e) { g.title.en = e.target.value; markDirty(); });
      document.getElementById("ga-sar").addEventListener("input", function (e) { g.summary.ar = e.target.value; markDirty(); });
      document.getElementById("ga-sen").addEventListener("input", function (e) { g.summary.en = e.target.value; markDirty(); });
      var del = document.getElementById("ga-del");
      if (del) del.addEventListener("click", function () { list.splice(selectedGatheringIdx, 1); selectedGatheringIdx = Math.max(0, selectedGatheringIdx - 1); markDirty(); renderGatheringsTab(panel); });
    }
  }

  // ---- TAB 7: Center, Services (Hidden Fee until Booking) & Bookings Inbox ----
  function renderConsultTab(panel) {
    var services = draft.services || [];
    if (selectedServiceIdx >= services.length) selectedServiceIdx = Math.max(0, services.length - 1);
    var sv = services[selectedServiceIdx];

    var filteredBookings = bookings.filter(function (b) {
      return bookingsFilter === "all" || b.status === bookingsFilter;
    });

    panel.innerHTML =
      '<div class="panel-head"><div><h1>المركز والاستشارات والحجوزات</h1><p class="panel-sub">لا تظهر أي أسعار على الصفحة الرئيسية، وتظهر قيمة الاستشارة الأولى فقط عند قيام الزائر بالاختيار والحجز.</p></div>' +
      '<button type="button" class="pill pill-primary" id="sv-add">+ إضافة خدمة استشارية</button></div>' +

      '<div class="studio-card"><h3>تفاصيل المركز وبريد استقبال الحجوزات</h3>' +
      '<div class="grid-2">' +
      '<label class="s-field"><span>التصنيف العلوي (عربي)</span><input class="field" id="ce-ey-ar" value="' + esc(draft.person.centerSection.eyebrow.ar) + '"></label>' +
      '<label class="s-field"><span>Eyebrow (EN)</span><input class="field" dir="ltr" id="ce-ey-en" value="' + esc(draft.person.centerSection.eyebrow.en) + '"></label>' +
      '<label class="s-field"><span>عنوان المركز (عربي)</span><input class="field" id="ce-ti-ar" value="' + esc(draft.person.centerSection.title.ar) + '"></label>' +
      '<label class="s-field"><span>Center Title (EN)</span><input class="field" dir="ltr" id="ce-ti-en" value="' + esc(draft.person.centerSection.title.en) + '"></label>' +
      '<label class="s-field"><span>وصف المركز (عربي)</span><textarea class="field" rows="2" id="ce-bo-ar">' + esc(draft.person.centerSection.body.ar) + '</textarea></label>' +
      '<label class="s-field"><span>Center Body (EN)</span><textarea class="field" dir="ltr" rows="2" id="ce-bo-en">' + esc(draft.person.centerSection.body.en) + '</textarea></label>' +
      "</div>" +
      '<label class="s-field"><span>البريد الإلكتروني لاستقبال طلبات الحجز</span><input class="field" type="email" dir="ltr" id="ce-email" value="' + esc(draft.consultationEmail || "") + '" placeholder="center@example.com"></label>' +
      "</div>" +

      '<div class="studio-card"><h3>إدارة أنواع الاستشارات وقيمة أول استشارة</h3>' +
      '<select class="field" id="sv-select">' +
      services.map(function (item, i) {
        return '<option value="' + i + '"' + (i === selectedServiceIdx ? " selected" : "") + ">" + esc(item.title.ar + " (" + (item.fee != null ? item.fee + " " + (item.currency || "EGP") : "غير محدد") + ")") + "</option>";
      }).join("") +
      "</select>" +
      (sv
        ? '<div class="sub-box"><div class="panel-head"><strong>تحرير: ' + esc(sv.title.ar) + '</strong>' +
          (services.length > 1 ? '<button type="button" class="btn-sm is-danger" id="sv-del">حذف الخدمة</button>' : "") + "</div>" +
          '<div class="grid-2">' +
          '<label class="s-field"><span>اسم الاستشارة (عربي)</span><input class="field" id="sv-tar" value="' + esc(sv.title.ar) + '"></label>' +
          '<label class="s-field"><span>Title (EN)</span><input class="field" dir="ltr" id="sv-ten" value="' + esc(sv.title.en) + '"></label>' +
          '<label class="s-field"><span>وصف الخدمة (عربي)</span><textarea class="field" rows="2" id="sv-sar">' + esc(sv.summary.ar) + '</textarea></label>' +
          '<label class="s-field"><span>Summary (EN)</span><textarea class="field" dir="ltr" rows="2" id="sv-sen">' + esc(sv.summary.en) + '</textarea></label>' +
          '<label class="s-field"><span>قيمة الاستشارة الأولى (تظهر عند الحجز فقط)</span><input class="field tabular" type="number" min="0" id="sv-fee" value="' + esc(sv.fee != null ? sv.fee : "") + '" placeholder="مثال: 300"></label>' +
          '<label class="s-field"><span>العملة</span><input class="field" dir="ltr" id="sv-cur" value="' + esc(sv.currency || "EGP") + '"></label>' +
          "</div></div>"
        : "") +
      "</div>" +

      '<div class="studio-card"><div class="panel-head"><div><h3>سجل حجوزات الاستشارات (' + bookings.length + ')</h3><p class="panel-sub">الطلبات المرسلة من الزوّار عبر استمارة الحجز.</p></div>' +
      '<div class="row-actions">' +
      '<button type="button" class="btn-sm' + (bookingsFilter === "all" ? " is-primary" : "") + '" data-bk-f="all">الكل (' + bookings.length + ")</button>" +
      '<button type="button" class="btn-sm' + (bookingsFilter === "new" ? " is-primary" : "") + '" data-bk-f="new">جديد</button>' +
      '<button type="button" class="btn-sm' + (bookingsFilter === "reviewed" ? " is-primary" : "") + '" data-bk-f="reviewed">تمت المراجعة</button>' +
      '<button type="button" class="btn-sm" id="bk-refresh">تحديث</button>' +
      "</div></div>" +
      (!bookingsLoaded
        ? '<p class="s-hint">جارٍ تحميل الحجوزات…</p>'
        : filteredBookings.length === 0
          ? '<p class="s-hint">لا توجد طلبات حجز مسجلة في هذا التصنيف حالياً.</p>'
          : filteredBookings.map(function (b) {
              return (
                '<div class="sub-box">' +
                '<div class="panel-head">' +
                "<div><strong>" + esc(b.name || b.whatsapp || "زائر") + "</strong> — <span>" + esc(b.service_title || "استشارة عامة") + '</span> <span class="s-hint tabular">(' + esc(b.id) + ")</span></div>" +
                '<div class="row-actions">' +
                '<span class="btn-sm ' + (b.status === "reviewed" ? "is-sage" : "is-primary") + '">' + (b.status === "reviewed" ? "تمت المراجعة" : "طلب جديد") + "</span>" +
                '<button type="button" class="btn-sm" data-bk-toggle="' + esc(b.id) + '" data-bk-next="' + (b.status === "reviewed" ? "new" : "reviewed") + '">' + (b.status === "reviewed" ? "إعادة كجديد" : "تمييز كمراجع") + "</button>" +
                '<button type="button" class="btn-sm is-danger" data-bk-del="' + esc(b.id) + '">حذف</button>' +
                "</div></div>" +
                '<div class="grid-3 s-hint" style="color:var(--ink)">' +
                "<div>الموعد: <strong class='tabular'>" + esc(b.preferred_date || "—") + "</strong> · " + esc(b.preferred_time || "—") + "</div>" +
                "<div>الهاتف: <strong dir='ltr'>" + esc(b.phone || "—") + "</strong> · واتساب: <strong dir='ltr'>" + esc(b.whatsapp || "—") + "</strong></div>" +
                "<div>التطبيق: <strong>" + esc(b.preferred_app || "—") + "</strong> · القيمة: <strong class='tabular'>" + (b.first_fee != null ? esc(b.first_fee + " " + (b.currency || "EGP")) : "—") + "</strong></div>" +
                "</div>" +
                '<div class="s-hint">البريد: ' + esc(b.email || "—") + " · الملاحظات: " + esc(b.notes || "—") + "</div>" +
                "</div>"
              );
            }).join("")) +
      "</div>";

    document.getElementById("ce-ey-ar").addEventListener("input", function (e) { draft.person.centerSection.eyebrow.ar = e.target.value; markDirty(); });
    document.getElementById("ce-ey-en").addEventListener("input", function (e) { draft.person.centerSection.eyebrow.en = e.target.value; markDirty(); });
    document.getElementById("ce-ti-ar").addEventListener("input", function (e) { draft.person.centerSection.title.ar = e.target.value; markDirty(); });
    document.getElementById("ce-ti-en").addEventListener("input", function (e) { draft.person.centerSection.title.en = e.target.value; markDirty(); });
    document.getElementById("ce-bo-ar").addEventListener("input", function (e) { draft.person.centerSection.body.ar = e.target.value; markDirty(); });
    document.getElementById("ce-bo-en").addEventListener("input", function (e) { draft.person.centerSection.body.en = e.target.value; markDirty(); });
    document.getElementById("ce-email").addEventListener("input", function (e) { draft.consultationEmail = e.target.value.trim(); markDirty(); });

    document.getElementById("sv-add").addEventListener("click", function () {
      services.push({ slug: "svc-" + Date.now(), title: { ar: "استشارة جديدة", en: "New Consultation" }, summary: { ar: "", en: "" }, fee: 300, currency: "EGP" });
      selectedServiceIdx = services.length - 1; markDirty(); renderConsultTab(panel);
    });
    document.getElementById("sv-select").addEventListener("change", function (e) { selectedServiceIdx = Number(e.target.value) || 0; renderConsultTab(panel); });
    if (sv) {
      document.getElementById("sv-tar").addEventListener("input", function (e) { sv.title.ar = e.target.value; markDirty(); });
      document.getElementById("sv-ten").addEventListener("input", function (e) { sv.title.en = e.target.value; markDirty(); });
      document.getElementById("sv-sar").addEventListener("input", function (e) { sv.summary.ar = e.target.value; markDirty(); });
      document.getElementById("sv-sen").addEventListener("input", function (e) { sv.summary.en = e.target.value; markDirty(); });
      document.getElementById("sv-fee").addEventListener("input", function (e) { sv.fee = e.target.value === "" ? null : Number(e.target.value); markDirty(); });
      document.getElementById("sv-cur").addEventListener("input", function (e) { sv.currency = e.target.value.trim() || "EGP"; markDirty(); });
      var del = document.getElementById("sv-del");
      if (del) del.addEventListener("click", function () { services.splice(selectedServiceIdx, 1); selectedServiceIdx = Math.max(0, selectedServiceIdx - 1); markDirty(); renderConsultTab(panel); });
    }

    panel.querySelectorAll("[data-bk-f]").forEach(function (b) {
      b.addEventListener("click", function () { bookingsFilter = b.getAttribute("data-bk-f") || "all"; renderConsultTab(panel); });
    });
    document.getElementById("bk-refresh").addEventListener("click", function () {
      apiFetch("/api/consultations").then(function (r) {
        if (r.ok && Array.isArray(r.data.rows)) bookings = r.data.rows;
        renderConsultTab(panel);
      });
    });
    panel.querySelectorAll("[data-bk-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-bk-toggle");
        var next = b.getAttribute("data-bk-next");
        apiFetch("/api/consultations/" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ status: next }) })
          .then(function () {
            bookings = bookings.map(function (x) { return x.id === id ? Object.assign({}, x, { status: next }) : x; });
            renderConsultTab(panel);
          });
      });
    });
    panel.querySelectorAll("[data-bk-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-bk-del");
        apiFetch("/api/consultations/" + encodeURIComponent(id), { method: "DELETE" })
          .then(function () {
            bookings = bookings.filter(function (x) { return x.id !== id; });
            renderConsultTab(panel);
          });
      });
    });
  }

  // ---- TAB 8: Ask AI ----
  function renderAskTab(panel) {
    var ask = draft.ask;
    var facts = draft.facts;
    panel.innerHTML =
      '<div class="panel-head"><div><h1>قسم «اسأل الـ AI» والحقائق الموثقة</h1><p class="panel-sub">تحكم في نصوص المساعد والأسئلة المقترحة والحقائق المرجعية.</p></div></div>' +
      '<div class="studio-card"><h3>عناوين القسم</h3><div class="grid-2">' +
      '<label class="s-field"><span>الشارة (عربي)</span><input class="field" id="ak-bar" value="' + esc(ask.badge.ar) + '"></label>' +
      '<label class="s-field"><span>Badge (EN)</span><input class="field" dir="ltr" id="ak-ben" value="' + esc(ask.badge.en) + '"></label>' +
      '<label class="s-field"><span>العنوان (عربي)</span><input class="field" id="ak-tar" value="' + esc(ask.title.ar) + '"></label>' +
      '<label class="s-field"><span>Title (EN)</span><input class="field" dir="ltr" id="ak-ten" value="' + esc(ask.title.en) + '"></label>' +
      '<label class="s-field"><span>الوصف (عربي)</span><textarea class="field" rows="2" id="ak-sar">' + esc(ask.subtitle.ar) + '</textarea></label>' +
      '<label class="s-field"><span>Subtitle (EN)</span><textarea class="field" dir="ltr" rows="2" id="ak-sen">' + esc(ask.subtitle.en) + '</textarea></label>' +
      "</div></div>" +
      '<div class="studio-card"><div class="panel-head"><h3>الأسئلة المقترحة</h3><button type="button" class="btn-sm" id="ak-add-pr">+ إضافة سؤال</button></div>' +
      (ask.prompts.ar || []).map(function (p, i) {
        return (
          '<div class="row-item"><div class="grid-2" style="flex:1">' +
          '<input class="field" data-pr-ar="' + i + '" value="' + esc(p) + '">' +
          '<input class="field" dir="ltr" data-pr-en="' + i + '" value="' + esc((ask.prompts.en && ask.prompts.en[i]) || "") + '">' +
          '</div><button type="button" class="btn-sm is-danger" data-pr-del="' + i + '">حذف</button></div>'
        );
      }).join("") +
      "</div>" +
      '<div class="studio-card"><div class="panel-head"><h3>الحقائق المرجعية لمساعد AI</h3><button type="button" class="btn-sm" id="ak-add-fc">+ إضافة حقيقة</button></div>' +
      (facts.ar || []).map(function (f, i) {
        return (
          '<div class="row-item"><div class="grid-2" style="flex:1">' +
          '<textarea class="field" rows="2" data-fc-ar="' + i + '">' + esc(f) + "</textarea>" +
          '<textarea class="field" dir="ltr" rows="2" data-fc-en="' + i + '">' + esc((facts.en && facts.en[i]) || "") + "</textarea>" +
          '</div><button type="button" class="btn-sm is-danger" data-fc-del="' + i + '">حذف</button></div>'
        );
      }).join("") +
      "</div>";

    document.getElementById("ak-bar").addEventListener("input", function (e) { ask.badge.ar = e.target.value; markDirty(); });
    document.getElementById("ak-ben").addEventListener("input", function (e) { ask.badge.en = e.target.value; markDirty(); });
    document.getElementById("ak-tar").addEventListener("input", function (e) { ask.title.ar = e.target.value; markDirty(); });
    document.getElementById("ak-ten").addEventListener("input", function (e) { ask.title.en = e.target.value; markDirty(); });
    document.getElementById("ak-sar").addEventListener("input", function (e) { ask.subtitle.ar = e.target.value; markDirty(); });
    document.getElementById("ak-sen").addEventListener("input", function (e) { ask.subtitle.en = e.target.value; markDirty(); });

    document.getElementById("ak-add-pr").addEventListener("click", function () { ask.prompts.ar.push(""); ask.prompts.en.push(""); markDirty(); renderAskTab(panel); });
    panel.querySelectorAll("[data-pr-ar]").forEach(function (inp) { inp.addEventListener("input", function () { ask.prompts.ar[Number(inp.getAttribute("data-pr-ar"))] = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-pr-en]").forEach(function (inp) { inp.addEventListener("input", function () { ask.prompts.en[Number(inp.getAttribute("data-pr-en"))] = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-pr-del]").forEach(function (b) { b.addEventListener("click", function () { var idx = Number(b.getAttribute("data-pr-del")); ask.prompts.ar.splice(idx, 1); ask.prompts.en.splice(idx, 1); markDirty(); renderAskTab(panel); }); });

    document.getElementById("ak-add-fc").addEventListener("click", function () { facts.ar.push(""); facts.en.push(""); markDirty(); renderAskTab(panel); });
    panel.querySelectorAll("[data-fc-ar]").forEach(function (t) { t.addEventListener("input", function () { facts.ar[Number(t.getAttribute("data-fc-ar"))] = t.value; markDirty(); }); });
    panel.querySelectorAll("[data-fc-en]").forEach(function (t) { t.addEventListener("input", function () { facts.en[Number(t.getAttribute("data-fc-en"))] = t.value; markDirty(); }); });
    panel.querySelectorAll("[data-fc-del]").forEach(function (b) { b.addEventListener("click", function () { var idx = Number(b.getAttribute("data-fc-del")); facts.ar.splice(idx, 1); facts.en.splice(idx, 1); markDirty(); renderAskTab(panel); }); });
  }

  // ---- TAB 9: Social Share Card (OG Image) & Social Links ----
  function renderShareTab(panel) {
    var b = draft.brand;
    var ogSrc = safeUrl(b.ogImage) || "/public/dr-mousa-share-card.jpg";
    panel.innerHTML =
      '<div class="panel-head"><div><h1>صورة المشاركة في مواقع التواصل والأخبار وروابط الحسابات</h1><p class="panel-sub">الصورة والعنوان والوصف التي تظهر تلقائياً عند مشاركة رابط الموقع على فيسبوك وواتساب وإكس والمنصات الإخبارية.</p></div></div>' +
      '<div class="studio-card"><h3>بطاقة المشاركة الاجتماعية (Open Graph / Twitter Card)</h3>' +
      '<div class="grid-2" style="align-items:start">' +
      '<div style="display:grid;gap:0.85rem">' +
      '<div id="og-img-editor"></div>' +
      '<div class="grid-2">' +
      '<label class="s-field"><span>عنوان البطاقة (عربي)</span><input class="field" id="og-tar" value="' + esc(b.ogTitle.ar) + '"></label>' +
      '<label class="s-field"><span>Share Title (EN)</span><input class="field" dir="ltr" id="og-ten" value="' + esc(b.ogTitle.en) + '"></label>' +
      '<label class="s-field"><span>وصف البطاقة (عربي)</span><textarea class="field" rows="2" id="og-dar">' + esc(b.ogDescription.ar) + '</textarea></label>' +
      '<label class="s-field"><span>Share Description (EN)</span><textarea class="field" dir="ltr" rows="2" id="og-den">' + esc(b.ogDescription.en) + '</textarea></label>' +
      '<label class="s-field"><span>نمط بطاقة X / Twitter</span><select class="field" id="og-tw">' +
      '<option value="summary_large_image"' + (b.twitterCard !== "summary" ? " selected" : "") + '>صورة كبيرة بارزة (Large Image)</option>' +
      '<option value="summary"' + (b.twitterCard === "summary" ? " selected" : "") + '>بطاقة مصغرة (Summary)</option>' +
      "</select></label>" +
      '<label class="s-field"><span>Facebook App ID (اختياري)</span><input class="field" dir="ltr" id="og-fb" value="' + esc(b.fbAppId || "") + '"></label>' +
      "</div></div>" +
      '<div><p class="s-hint" style="margin:0 0 0.5rem">معاينة حية عند نشر رابط الموقع:</p>' +
      '<div class="og-preview-card">' +
      '<div class="og-preview-img-wrap"><img id="og-prev-img" src="' + esc(ogSrc) + '" alt="صورة المشاركة" style="' + esc(frameCss(b.ogImageFrame || { x: 50, y: 50, scale: 1, fit: "cover" })) + '"></div>' +
      '<div class="og-preview-body">' +
      '<div class="og-preview-domain">mosu-nagib.vercel.app</div>' +
      '<div class="og-preview-title" id="og-prev-title">' + esc(b.ogTitle.ar) + "</div>" +
      '<div class="og-preview-desc" id="og-prev-desc">' + esc(b.ogDescription.ar) + "</div>" +
      "</div></div></div>" +
      "</div></div>" +

      '<div class="studio-card"><div class="panel-head"><h3>روابط المنصات والحسابات (' + draft.socials.length + ')</h3><button type="button" class="btn-sm" id="soc-add">+ إضافة رابط</button></div>' +
      draft.socials.map(function (s, i) {
        return (
          '<div class="row-item"><div class="grid-3" style="flex:1">' +
          '<input class="field" data-soc-ar="' + i + '" value="' + esc(s.title.ar) + '" placeholder="الاسم (عربي)">' +
          '<input class="field" dir="ltr" data-soc-en="' + i + '" value="' + esc(s.title.en) + '" placeholder="Name (EN)">' +
          '<input class="field" dir="ltr" data-soc-href="' + i + '" value="' + esc(s.href) + '" placeholder="https://...">' +
          '</div><button type="button" class="btn-sm is-danger" data-soc-del="' + i + '">حذف</button></div>'
        );
      }).join("") +
      "</div>";

    mountImageEditor(document.getElementById("og-img-editor"), {
      label: "الصورة المعبرة عن الموقع في المشاركة والأخبار",
      aspect: "wide",
      maxDim: 1280,
      src: b.ogImage || "/public/dr-mousa-share-card.jpg",
      frame: b.ogImageFrame || { x: 50, y: 50, scale: 1, fit: "cover" },
      onChange: function (src, frame) {
        b.ogImage = src;
        b.ogImageFrame = frame;
        var prev = document.getElementById("og-prev-img");
        if (prev && safeUrl(src)) {
          prev.src = safeUrl(src);
          prev.setAttribute("style", frameCss(frame));
        }
        markDirty();
      },
    });

    document.getElementById("og-tar").addEventListener("input", function (e) { b.ogTitle.ar = e.target.value; document.getElementById("og-prev-title").textContent = e.target.value; markDirty(); });
    document.getElementById("og-ten").addEventListener("input", function (e) { b.ogTitle.en = e.target.value; markDirty(); });
    document.getElementById("og-dar").addEventListener("input", function (e) { b.ogDescription.ar = e.target.value; document.getElementById("og-prev-desc").textContent = e.target.value; markDirty(); });
    document.getElementById("og-den").addEventListener("input", function (e) { b.ogDescription.en = e.target.value; markDirty(); });
    document.getElementById("og-tw").addEventListener("change", function (e) { b.twitterCard = e.target.value; markDirty(); });
    document.getElementById("og-fb").addEventListener("input", function (e) { b.fbAppId = e.target.value.trim(); markDirty(); });

    document.getElementById("soc-add").addEventListener("click", function () { draft.socials.push({ id: "soc-" + Date.now(), title: { ar: "منصة جديدة", en: "New Link" }, href: "https://" }); markDirty(); renderShareTab(panel); });
    panel.querySelectorAll("[data-soc-ar]").forEach(function (inp) { inp.addEventListener("input", function () { draft.socials[Number(inp.getAttribute("data-soc-ar"))].title.ar = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-soc-en]").forEach(function (inp) { inp.addEventListener("input", function () { draft.socials[Number(inp.getAttribute("data-soc-en"))].title.en = inp.value; markDirty(); }); });
    panel.querySelectorAll("[data-soc-href]").forEach(function (inp) { inp.addEventListener("input", function () { draft.socials[Number(inp.getAttribute("data-soc-href"))].href = inp.value.trim(); markDirty(); }); });
    panel.querySelectorAll("[data-soc-del]").forEach(function (b) { b.addEventListener("click", function () { draft.socials.splice(Number(b.getAttribute("data-soc-del")), 1); markDirty(); renderShareTab(panel); }); });
  }

  // ---- TAB 10: Professional SEO ----
  function renderSeoTab(panel) {
    var seo = draft.seo;
    var sugs = draft.keywordSuggestions || { ar: [], en: [] };

    panel.innerHTML =
      '<div class="panel-head"><div><h1>تحسين محركات البحث (SEO) والبيانات المنظمة</h1><p class="panel-sub">إعداد عناوين وأوصاف جوجل، الكلمات المفتاحية، Canonical، خريطة الموقع، وبيانات Schema.org.</p></div></div>' +

      '<div class="studio-card"><div class="panel-head"><h3>معاينة نتيجة البحث في جوجل (Google SERP)</h3>' +
      '<div class="row-actions"><button type="button" class="btn-sm' + (serpLang === "ar" ? " is-primary" : "") + '" id="serp-ar">عربي</button>' +
      '<button type="button" class="btn-sm' + (serpLang === "en" ? " is-primary" : "") + '" id="serp-en">English</button></div></div>' +
      '<div class="serp-preview" dir="' + (serpLang === "ar" ? "rtl" : "ltr") + '">' +
      '<div class="serp-url">' + esc(seo.canonicalUrl || "https://mosu-nagib.vercel.app/") + "</div>" +
      '<div class="serp-title" id="serp-prev-title">' + esc(seo.metaTitle[serpLang]) + "</div>" +
      '<p class="serp-desc" id="serp-prev-desc">' + esc(seo.metaDescription[serpLang]) + "</p>" +
      "</div>" +
      '<div class="grid-2">' +
      '<label class="s-field"><span>عنوان البحث Meta Title (عربي) · <span class="tabular" id="seo-t-ar-c">' + seo.metaTitle.ar.length + '/60</span></span><input class="field" id="seo-t-ar" value="' + esc(seo.metaTitle.ar) + '"></label>' +
      '<label class="s-field"><span>Meta Title (EN) · <span class="tabular" id="seo-t-en-c">' + seo.metaTitle.en.length + '/60</span></span><input class="field" dir="ltr" id="seo-t-en" value="' + esc(seo.metaTitle.en) + '"></label>' +
      '<label class="s-field"><span>وصف البحث Meta Description (عربي) · <span class="tabular" id="seo-d-ar-c">' + seo.metaDescription.ar.length + '/160</span></span><textarea class="field" rows="3" id="seo-d-ar">' + esc(seo.metaDescription.ar) + '</textarea></label>' +
      '<label class="s-field"><span>Meta Description (EN) · <span class="tabular" id="seo-d-en-c">' + seo.metaDescription.en.length + '/160</span></span><textarea class="field" dir="ltr" rows="3" id="seo-d-en">' + esc(seo.metaDescription.en) + '</textarea></label>' +
      "</div></div>" +

      '<div class="studio-card"><h3>الكلمات المفتاحية (Keywords)</h3>' +
      '<div class="grid-2">' +
      '<div class="sub-box"><strong>الكلمات العربية (' + seo.keywords.ar.length + ')</strong>' +
      '<div class="kw-chips">' + seo.keywords.ar.map(function (k, i) { return '<span class="kw-chip">' + esc(k) + '<button type="button" data-kw-del-ar="' + i + '">×</button></span>'; }).join("") + "</div>" +
      '<div style="display:flex;gap:0.5rem"><input class="field" id="kw-in-ar" placeholder="أضف كلمة مفتاحية…"><button type="button" class="btn-sm is-sage" id="kw-add-ar">إضافة</button></div>' +
      '<div class="s-hint">اقتراحات سريعة:</div><div class="kw-chips">' +
      sugs.ar.map(function (s, i) { return '<button type="button" class="btn-sm" data-kwsug-ar="' + i + '">+ ' + esc(s) + "</button>"; }).join("") +
      "</div></div>" +
      '<div class="sub-box"><strong>English Keywords (' + seo.keywords.en.length + ')</strong>' +
      '<div class="kw-chips">' + seo.keywords.en.map(function (k, i) { return '<span class="kw-chip">' + esc(k) + '<button type="button" data-kw-del-en="' + i + '">×</button></span>'; }).join("") + "</div>" +
      '<div style="display:flex;gap:0.5rem"><input class="field" dir="ltr" id="kw-in-en" placeholder="Add keyword…"><button type="button" class="btn-sm is-sage" id="kw-add-en">Add</button></div>' +
      '<div class="s-hint">Quick suggestions:</div><div class="kw-chips">' +
      sugs.en.map(function (s, i) { return '<button type="button" class="btn-sm" data-kwsug-en="' + i + '">+ ' + esc(s) + "</button>"; }).join("") +
      "</div></div>" +
      "</div></div>" +

      '<div class="studio-card"><h3>الفهرسة والرابط الأساسي و Schema.org</h3>' +
      '<div class="grid-3">' +
      '<label class="s-field"><span>توجيهات عناكب البحث (Robots)</span><select class="field" dir="ltr" id="seo-robots">' +
      ["index, follow", "index, nofollow", "noindex, follow", "noindex, nofollow"].map(function (r) {
        return '<option value="' + r + '"' + (seo.robots === r ? " selected" : "") + ">" + r + "</option>";
      }).join("") +
      "</select></label>" +
      '<label class="s-field"><span>الرابط الأساسي (Canonical URL)</span><input class="field" dir="ltr" id="seo-canon" value="' + esc(seo.canonicalUrl || "") + '" placeholder="https://mosu-nagib.vercel.app"></label>' +
      '<label class="s-field"><span>تحقق Google Search Console</span><input class="field" dir="ltr" id="seo-gsv" value="' + esc(seo.googleSiteVerification || "") + '" placeholder="verification code"></label>' +
      "</div>" +
      '<label class="check-inline"><input type="checkbox" id="seo-sch-on"' + (seo.schema.enabled !== false ? " checked" : "") + '><span>تفعيل البيانات المنظمة Schema.org (JSON-LD Person) لمحركات البحث</span></label>' +
      '<div class="grid-2">' +
      '<label class="s-field"><span>الاسم في Schema (عربي)</span><input class="field" id="sch-nar" value="' + esc(seo.schema.personName.ar) + '"></label>' +
      '<label class="s-field"><span>Schema Name (EN)</span><input class="field" dir="ltr" id="sch-nen" value="' + esc(seo.schema.personName.en) + '"></label>' +
      '<label class="s-field"><span>الصفة المهنية (عربي)</span><input class="field" id="sch-jar" value="' + esc(seo.schema.jobTitle.ar) + '"></label>' +
      '<label class="s-field"><span>Job Title (EN)</span><input class="field" dir="ltr" id="sch-jen" value="' + esc(seo.schema.jobTitle.en) + '"></label>' +
      '<label class="s-field"><span>المدينة (عربي)</span><input class="field" id="sch-lar" value="' + esc(seo.schema.locality.ar) + '"></label>' +
      '<label class="s-field"><span>الدولة (عربي)</span><input class="field" id="sch-car" value="' + esc(seo.schema.country.ar) + '"></label>' +
      "</div>" +
      '<div class="row-actions"><a class="btn-sm" href="/robots.txt" target="_blank" rel="noopener">عرض robots.txt ↗</a><a class="btn-sm" href="/sitemap.xml" target="_blank" rel="noopener">عرض sitemap.xml ↗</a></div>' +
      "</div>";

    document.getElementById("serp-ar").addEventListener("click", function () { serpLang = "ar"; renderSeoTab(panel); });
    document.getElementById("serp-en").addEventListener("click", function () { serpLang = "en"; renderSeoTab(panel); });

    document.getElementById("seo-t-ar").addEventListener("input", function (e) {
      seo.metaTitle.ar = e.target.value;
      document.getElementById("seo-t-ar-c").textContent = e.target.value.length + "/60";
      if (serpLang === "ar") document.getElementById("serp-prev-title").textContent = e.target.value;
      markDirty();
    });
    document.getElementById("seo-t-en").addEventListener("input", function (e) {
      seo.metaTitle.en = e.target.value;
      document.getElementById("seo-t-en-c").textContent = e.target.value.length + "/60";
      if (serpLang === "en") document.getElementById("serp-prev-title").textContent = e.target.value;
      markDirty();
    });
    document.getElementById("seo-d-ar").addEventListener("input", function (e) {
      seo.metaDescription.ar = e.target.value;
      document.getElementById("seo-d-ar-c").textContent = e.target.value.length + "/160";
      if (serpLang === "ar") document.getElementById("serp-prev-desc").textContent = e.target.value;
      markDirty();
    });
    document.getElementById("seo-d-en").addEventListener("input", function (e) {
      seo.metaDescription.en = e.target.value;
      document.getElementById("seo-d-en-c").textContent = e.target.value.length + "/160";
      if (serpLang === "en") document.getElementById("serp-prev-desc").textContent = e.target.value;
      markDirty();
    });

    document.getElementById("kw-add-ar").addEventListener("click", function () {
      var v = document.getElementById("kw-in-ar").value.trim();
      if (v && seo.keywords.ar.indexOf(v) === -1) { seo.keywords.ar.push(v); markDirty(); renderSeoTab(panel); }
    });
    document.getElementById("kw-add-en").addEventListener("click", function () {
      var v = document.getElementById("kw-in-en").value.trim();
      if (v && seo.keywords.en.indexOf(v) === -1) { seo.keywords.en.push(v); markDirty(); renderSeoTab(panel); }
    });
    panel.querySelectorAll("[data-kw-del-ar]").forEach(function (b) { b.addEventListener("click", function () { seo.keywords.ar.splice(Number(b.getAttribute("data-kw-del-ar")), 1); markDirty(); renderSeoTab(panel); }); });
    panel.querySelectorAll("[data-kw-del-en]").forEach(function (b) { b.addEventListener("click", function () { seo.keywords.en.splice(Number(b.getAttribute("data-kw-del-en")), 1); markDirty(); renderSeoTab(panel); }); });
    panel.querySelectorAll("[data-kwsug-ar]").forEach(function (b) {
      b.addEventListener("click", function () {
        var val = sugs.ar[Number(b.getAttribute("data-kwsug-ar"))];
        if (val && seo.keywords.ar.indexOf(val) === -1) { seo.keywords.ar.push(val); markDirty(); renderSeoTab(panel); }
      });
    });
    panel.querySelectorAll("[data-kwsug-en]").forEach(function (b) {
      b.addEventListener("click", function () {
        var val = sugs.en[Number(b.getAttribute("data-kwsug-en"))];
        if (val && seo.keywords.en.indexOf(val) === -1) { seo.keywords.en.push(val); markDirty(); renderSeoTab(panel); }
      });
    });

    document.getElementById("seo-robots").addEventListener("change", function (e) { seo.robots = e.target.value; markDirty(); });
    document.getElementById("seo-canon").addEventListener("input", function (e) { seo.canonicalUrl = e.target.value.trim(); markDirty(); });
    document.getElementById("seo-gsv").addEventListener("input", function (e) { seo.googleSiteVerification = e.target.value.trim(); markDirty(); });
    document.getElementById("seo-sch-on").addEventListener("change", function (e) { seo.schema.enabled = e.target.checked; markDirty(); });
    document.getElementById("sch-nar").addEventListener("input", function (e) { seo.schema.personName.ar = e.target.value; markDirty(); });
    document.getElementById("sch-nen").addEventListener("input", function (e) { seo.schema.personName.en = e.target.value; markDirty(); });
    document.getElementById("sch-jar").addEventListener("input", function (e) { seo.schema.jobTitle.ar = e.target.value; markDirty(); });
    document.getElementById("sch-jen").addEventListener("input", function (e) { seo.schema.jobTitle.en = e.target.value; markDirty(); });
    document.getElementById("sch-lar").addEventListener("input", function (e) { seo.schema.locality.ar = e.target.value; markDirty(); });
    document.getElementById("sch-car").addEventListener("input", function (e) { seo.schema.country.ar = e.target.value; markDirty(); });
  }

  // ---- TAB 11: Brand, Site Icon, Colors, JSON Backup ----
  function renderBrandTab(panel) {
    var b = draft.brand;
    var presets = draft.themePresets || [];
    var c = b.colors;

    panel.innerHTML =
      '<div class="panel-head"><div><h1>الهوية البصرية والأيقونة والألوان والنسخ الاحتياطي</h1><p class="panel-sub">تغيير اسم الموقع، الشعار، الأيقونة، لوحة الألوان، واستيراد/تصدير نسخة احتياطية.</p></div></div>' +

      '<div class="studio-card"><h3>نصوص الهوية العامة</h3><div class="grid-2">' +
      '<label class="s-field"><span>اسم الموقع (عربي)</span><input class="field" id="br-sn-ar" value="' + esc(b.siteName.ar) + '"></label>' +
      '<label class="s-field"><span>Site Name (EN)</span><input class="field" dir="ltr" id="br-sn-en" value="' + esc(b.siteName.en) + '"></label>' +
      '<label class="s-field"><span>الشارة الجانبية (عربي)</span><input class="field" id="br-sb-ar" value="' + esc(b.siteBadge.ar) + '"></label>' +
      '<label class="s-field"><span>Side Badge (EN)</span><input class="field" dir="ltr" id="br-sb-en" value="' + esc(b.siteBadge.en) + '"></label>' +
      '<label class="s-field"><span>الوصف المختصر (عربي)</span><input class="field" id="br-tg-ar" value="' + esc(b.siteTagline.ar) + '"></label>' +
      '<label class="s-field"><span>Tagline (EN)</span><input class="field" dir="ltr" id="br-tg-en" value="' + esc(b.siteTagline.en) + '"></label>' +
      '<label class="s-field"><span>عنوان الشريط العلوي (عربي)</span><input class="field" id="br-hl-ar" value="' + esc(b.headerLabel.ar) + '"></label>' +
      '<label class="s-field"><span>Header Label (EN)</span><input class="field" dir="ltr" id="br-hl-en" value="' + esc(b.headerLabel.en) + '"></label>' +
      '<label class="s-field"><span>نص التذييل (عربي)</span><textarea class="field" rows="2" id="br-ft-ar">' + esc(b.footerNote.ar) + '</textarea></label>' +
      '<label class="s-field"><span>Footer Note (EN)</span><textarea class="field" dir="ltr" rows="2" id="br-ft-en">' + esc(b.footerNote.en) + '</textarea></label>' +
      "</div></div>" +

      '<div class="studio-card"><h3>أيقونة الموقع (Favicon) وشعار الرأس</h3>' +
      '<div class="grid-2">' +
      '<div id="br-fav-editor"></div>' +
      '<div style="display:grid;gap:0.75rem;align-content:start">' +
      '<label class="check-inline"><input type="checkbox" id="br-show-logo"' + (b.showLogoInHeader ? " checked" : "") + '><span>عرض شعار دائري في الشريط الجانبي والعلوي</span></label>' +
      '<div id="br-logo-editor"></div>' +
      "</div></div></div>" +

      '<div class="studio-card"><h3>الألوان واستدارة البطاقات</h3>' +
      '<div class="row-actions">' +
      presets.map(function (p, i) {
        return '<button type="button" class="btn-sm" data-preset="' + i + '">' + esc(p.title.ar) + "</button>";
      }).join("") +
      "</div>" +
      '<div class="grid-3">' +
      [
        ["primary", "اللون الرئيسي (Umber)"],
        ["secondary", "اللون الثانوي (Sage)"],
        ["canvas", "خلفية الصفحة (Canvas)"],
        ["paper", "خلفية البطاقات (Paper)"],
        ["ink", "لون النص الأساسي (Ink)"],
        ["muted", "لون النص الثانوي (Muted)"],
      ].map(function (pair) {
        return (
          '<label class="s-field"><span>' + pair[1] + '</span><div class="color-row"><input type="color" data-col="' + pair[0] + '" value="' + esc(c[pair[0]]) + '"><span dir="ltr" class="s-hint">' + esc(c[pair[0]]) + "</span></div></label>"
        );
      }).join("") +
      "</div>" +
      '<label class="s-field" style="max-width:280px"><span>نمط زوايا البطاقات</span><select class="field" id="br-rad">' +
      '<option value="rounded"' + (b.cardRadius === "rounded" ? " selected" : "") + '>دائري ناعم (Rounded)</option>' +
      '<option value="classic"' + (b.cardRadius === "classic" ? " selected" : "") + '>كلاسيكي معتدل (Classic)</option>' +
      '<option value="sharp"' + (b.cardRadius === "sharp" ? " selected" : "") + '>حواف حادة (Sharp)</option>' +
      "</select></label></div>" +

      '<div class="studio-card"><h3>النسخ الاحتياطي والاستيراد (JSON Backup)</h3>' +
      '<p class="panel-sub">حمّل نسخة كاملة من محتوى الموقع وإعداداته كملف JSON أو استعدها لاحقاً.</p>' +
      '<div class="row-actions">' +
      '<button type="button" class="pill pill-quiet" id="br-export">تصدير نسخة احتياطية JSON</button>' +
      '<label class="pill pill-sage" style="cursor:pointer">استيراد ملف JSON<input type="file" accept="application/json" class="hidden" id="br-import"></label>' +
      "</div></div>";

    document.getElementById("br-sn-ar").addEventListener("input", function (e) { b.siteName.ar = e.target.value; markDirty(); });
    document.getElementById("br-sn-en").addEventListener("input", function (e) { b.siteName.en = e.target.value; markDirty(); });
    document.getElementById("br-sb-ar").addEventListener("input", function (e) { b.siteBadge.ar = e.target.value; markDirty(); });
    document.getElementById("br-sb-en").addEventListener("input", function (e) { b.siteBadge.en = e.target.value; markDirty(); });
    document.getElementById("br-tg-ar").addEventListener("input", function (e) { b.siteTagline.ar = e.target.value; markDirty(); });
    document.getElementById("br-tg-en").addEventListener("input", function (e) { b.siteTagline.en = e.target.value; markDirty(); });
    document.getElementById("br-hl-ar").addEventListener("input", function (e) { b.headerLabel.ar = e.target.value; markDirty(); });
    document.getElementById("br-hl-en").addEventListener("input", function (e) { b.headerLabel.en = e.target.value; markDirty(); });
    document.getElementById("br-ft-ar").addEventListener("input", function (e) { b.footerNote.ar = e.target.value; markDirty(); });
    document.getElementById("br-ft-en").addEventListener("input", function (e) { b.footerNote.en = e.target.value; markDirty(); });

    mountImageEditor(document.getElementById("br-fav-editor"), {
      label: "أيقونة المتصفح والموقع (Favicon)",
      aspect: "square",
      maxDim: 640,
      src: b.favicon || "/public/assets/aistudio/icon_76793ea4.jpg",
      frame: { x: 50, y: 50, scale: 1, fit: "cover" },
      onChange: function (src) {
        b.favicon = src;
        b.appleTouchIcon = src;
        markDirty();
      },
    });

    document.getElementById("br-show-logo").addEventListener("change", function (e) { b.showLogoInHeader = e.target.checked; markDirty(); });
    mountImageEditor(document.getElementById("br-logo-editor"), {
      label: "شعار الرأس والشريط الجانبي",
      aspect: "square",
      maxDim: 640,
      src: b.logoUrl || "/public/assets/aistudio/icon_76793ea4.jpg",
      frame: b.logoFrame || { x: 50, y: 50, scale: 1, fit: "cover" },
      onChange: function (src, frame, meta) {
        b.logoUrl = src;
        b.logoFrame = frame;
        if (meta && meta.uploaded && src) {
          b.showLogoInHeader = true;
          var chk = document.getElementById("br-show-logo");
          if (chk) chk.checked = true;
        }
        markDirty();
      },
    });

    panel.querySelectorAll("[data-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var p = presets[Number(btn.getAttribute("data-preset"))];
        if (!p) return;
        b.colors = clone(p.colors);
        markDirty();
        renderBrandTab(panel);
      });
    });

    panel.querySelectorAll("[data-col]").forEach(function (inp) {
      inp.addEventListener("input", function () {
        b.colors[inp.getAttribute("data-col")] = inp.value;
        markDirty();
      });
    });

    document.getElementById("br-rad").addEventListener("change", function (e) { b.cardRadius = e.target.value; markDirty(); });

    document.getElementById("br-export").addEventListener("click", function () {
      var blob = new Blob([JSON.stringify(buildPublishPayload(), null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "mosu-archive-backup-" + new Date().toISOString().slice(0, 10) + ".json";
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("br-import").addEventListener("change", function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result || "{}"));
          draft = window.mergeArchiveOverride(BASE, parsed);
          markDirty("تم استيراد النسخة الاحتياطية — اضغط «حفظ ونشر للزوّار» لاعتمادها.");
          renderDashboard();
        } catch {
          setStatus("ملف JSON غير صالح.", true);
        }
      };
      reader.readAsText(f);
    });
  }

  // Boot: always start at Supervisor Login Gate!
  renderLogin("");
})();
