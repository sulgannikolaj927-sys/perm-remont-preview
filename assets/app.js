(function () {
  // Сохраняем UTM и рекламные метки в sessionStorage
  var utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "yclid", "gclid"];
  try {
    var params = new URLSearchParams(window.location.search);
    utmKeys.forEach(function (k) {
      var v = params.get(k);
      if (v) sessionStorage.setItem("lp_" + k, v.slice(0, 200));
    });
  } catch (e) {}

  function fillUtmFields(form) {
    utmKeys.forEach(function (k) {
      var input = form.querySelector('input[name="' + k + '"]');
      if (input) {
        try { input.value = sessionStorage.getItem("lp_" + k) || ""; } catch (e) {}
      }
    });
  }

  // Умная подгрузка Hero-видео (только десктоп, быстрая сеть, без prefers-reduced-motion)
  var reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isDesktop = window.matchMedia && window.matchMedia("(min-width: 900px)").matches;
  var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  var slowNet = !!(conn && (conn.saveData || (conn.effectiveType && /^(slow-2g|2g|3g)$/.test(conn.effectiveType))));

  if (isDesktop && !reducedMotion && !slowNet) {
    document.querySelectorAll("[data-hero-video]").forEach(function (box) {
      var mp4 = box.getAttribute("data-mp4");
      var webm = box.getAttribute("data-webm");
      var poster = box.getAttribute("data-poster");
      if (!mp4 && !webm) return;
      var video = document.createElement("video");
      video.autoplay = true;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.setAttribute("playsinline", "");
      video.setAttribute("muted", "");
      if (poster) video.poster = poster;
      if (webm) {
        var s1 = document.createElement("source");
        s1.src = webm;
        s1.type = "video/webm";
        video.appendChild(s1);
      }
      if (mp4) {
        var s2 = document.createElement("source");
        s2.src = mp4;
        s2.type = "video/mp4";
        video.appendChild(s2);
      }
      video.addEventListener("canplay", function () {
        var img = box.querySelector("img");
        if (img) img.style.display = "none";
      }, { once: true });
      box.appendChild(video);
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    });
  }

  // Интерактивный слайдер До/После
  document.querySelectorAll("[data-ba-slider]").forEach(function (slider) {
    var range = slider.querySelector("[data-ba-range]");
    var beforeWrap = slider.querySelector("[data-ba-before]");
    var handle = slider.querySelector("[data-ba-handle]");
    if (!range || !beforeWrap || !handle) return;
    function sync(val) {
      var pct = Math.max(0, Math.min(100, Number(val)));
      beforeWrap.style.clipPath = "inset(0 " + (100 - pct) + "% 0 0)";
      handle.style.left = pct + "%";
    }
    range.addEventListener("input", function () { sync(range.value); });
    sync(range.value || 50);
  });

  // Лёгкие анимации появления при скролле
  if (!reducedMotion && "IntersectionObserver" in window) {
    document.documentElement.classList.add("js-reveal");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: "120px 0px 120px 0px" });
    window.addEventListener("scroll", function () {
      document.querySelectorAll(".reveal:not(.is-visible)").forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight + 120) el.classList.add("is-visible");
      });
    }, { passive: true });
    document.querySelectorAll(".reveal").forEach(function (el) { io.observe(el); });
  }

  // Мобильное меню
  var burger = document.querySelector("[data-burger]");
  var mobileMenu = document.querySelector("[data-mobile-menu]");
  if (burger && mobileMenu) {
    burger.addEventListener("click", function () {
      var isOpen = mobileMenu.classList.toggle("open");
      burger.setAttribute("aria-expanded", String(isOpen));
    });
    mobileMenu.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        mobileMenu.classList.remove("open");
        burger.setAttribute("aria-expanded", "false");
      });
    });
  }

  // FAQ аккордеон
  document.querySelectorAll(".faq-q").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var item = btn.closest(".faq-item");
      if (!item) return;
      var open = item.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  // Квиз
  var quizRoot = document.querySelector("[data-quiz]");
  if (quizRoot) {
    var steps = Array.prototype.slice.call(quizRoot.querySelectorAll(".quiz-step"));
    var totalSteps = steps.length;
    var current = 0;
    var answers = {};
    var progressBar = quizRoot.querySelector("[data-quiz-progress]");
    var stepLabel = quizRoot.querySelector("[data-quiz-step-label]");
    var prevBtn = quizRoot.querySelector("[data-quiz-prev]");
    var nextBtn = quizRoot.querySelector("[data-quiz-next]");
    var summaryBox = quizRoot.querySelector("[data-quiz-summary]");
    var hiddenAnswers = quizRoot.querySelector("[data-quiz-answers-input]");

    function stepVisible(idx) {
      var cond = steps[idx] && steps[idx].getAttribute("data-show-if");
      if (!cond) return true;
      var firstQ = steps[0].getAttribute("data-question");
      return answers[firstQ] === cond;
    }
    function nextIdx(i) { var n = i + 1; while (n < totalSteps - 1 && !stepVisible(n)) n++; return n; }
    function prevIdx(i) { var n = i - 1; while (n > 0 && !stepVisible(n)) n--; return n; }
    function visibleCount() { var c = 0; for (var i = 0; i < totalSteps; i++) if (stepVisible(i)) c++; return c; }
    function visiblePos(i) { var c = 0; for (var k = 0; k <= i; k++) if (stepVisible(k)) c++; return c; }
    function updateView() {
      steps.forEach(function (el, idx) { el.classList.toggle("active", idx === current); });
      var vc = visibleCount(), vp = visiblePos(current);
      if (progressBar) progressBar.style.width = (vp / vc) * 100 + "%";
      if (stepLabel) stepLabel.textContent = "Шаг " + vp + " из " + vc;
      if (prevBtn) prevBtn.style.visibility = current === 0 ? "hidden" : "visible";
      if (nextBtn) nextBtn.style.display = current === totalSteps - 1 ? "none" : "inline-flex";
      if (current === totalSteps - 1 && summaryBox) {
        var parts = [];
        Object.keys(answers).forEach(function (k) { parts.push("<strong>" + k + ":</strong> " + answers[k]); });
        summaryBox.innerHTML = parts.length
          ? "Ваши параметры: " + parts.join(" · ")
          : "Заполните контакты — свяжемся и уточним детали.";
        if (hiddenAnswers) {
          hiddenAnswers.value = Object.keys(answers).map(function (k) { return k + ": " + answers[k]; }).join("; ");
        }
      }
    }

    quizRoot.querySelectorAll(".quiz-option").forEach(function (opt) {
      opt.addEventListener("click", function () {
        var stepEl = opt.closest(".quiz-step");
        if (!stepEl) return;
        stepEl.querySelectorAll(".quiz-option").forEach(function (o) {
          o.classList.remove("selected");
          o.setAttribute("aria-pressed", "false");
        });
        opt.classList.add("selected");
        opt.setAttribute("aria-pressed", "true");
        var key = stepEl.getAttribute("data-question") || "Параметр";
        answers[key] = opt.getAttribute("data-value") || opt.textContent.trim();
        if (current < totalSteps - 1) {
          setTimeout(function () { current = nextIdx(current); updateView(); }, 140);
        }
      });
    });

    if (prevBtn) prevBtn.addEventListener("click", function () { if (current > 0) { current = prevIdx(current); updateView(); } });
    if (nextBtn) nextBtn.addEventListener("click", function () { if (current < totalSteps - 1) { current = nextIdx(current); updateView(); } });
    updateView();
  }

  // AJAX-отправка форм в WordPress
  document.querySelectorAll("form[data-lead-form]").forEach(function (form) {
    fillUtmFields(form);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      fillUtmFields(form);

      var statusEl = form.querySelector("[data-form-status]");
      var phoneInput = form.querySelector('input[name="phone"]');
      var consentInput = form.querySelector('input[name="consent"]');
      var submitBtn = form.querySelector('button[type="submit"]');

      if (statusEl) { statusEl.textContent = ""; statusEl.className = "form-status"; }

      var phoneVal = phoneInput ? phoneInput.value.replace(/[^\d+]/g, "") : "";
      if (phoneVal.length < 10) {
        if (statusEl) { statusEl.textContent = "Укажите корректный номер телефона."; statusEl.className = "form-status error"; }
        if (phoneInput) phoneInput.focus();
        return;
      }
      if (consentInput && !consentInput.checked) {
        if (statusEl) { statusEl.textContent = "Нужно согласие на обработку персональных данных."; statusEl.className = "form-status error"; }
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      var formData = new FormData(form);
      var cfg = window.remontPermConfig || {};
      if (cfg.nonce && !formData.get("nonce")) formData.append("nonce", cfg.nonce);
      if (!formData.get("action")) formData.append("action", "remont_perm_lead");

      fetch(cfg.ajaxUrl || form.getAttribute("action") || "/wp-admin/admin-ajax.php", {
        method: "POST",
        body: formData,
        headers: { "X-Requested-With": "XMLHttpRequest" }
      })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (data && data.success) {
            window.location.href = (data.data && data.data.redirect) || cfg.thanksUrl || "/thanks/";
          } else {
            throw new Error((data && data.data && data.data.message) || "Не удалось отправить заявку.");
          }
        })
        .catch(function (err) {
          if (statusEl) { statusEl.textContent = err.message || "Не удалось отправить форму сейчас."; statusEl.className = "form-status error"; }
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  });
})();
