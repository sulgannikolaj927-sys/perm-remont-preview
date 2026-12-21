(function(){
  document.querySelectorAll('[data-gallery]').forEach(function(g){
    var all = [].slice.call(g.querySelectorAll('.gal__item'));
    if (!all.length) return;
    var sec = g.closest('.gal');
    var tabs = sec ? [].slice.call(sec.querySelectorAll('.gal__tab')) : [];
    var subWrap = sec ? sec.querySelector('[data-subtabs]') : null;
    var subTabs = subWrap ? [].slice.call(subWrap.querySelectorAll('.gal__subtab')) : [];
    var activeTab = tabs.find(function(t){ return t.classList.contains('is-active'); });
    var curCat = (activeTab && activeTab.dataset.filter) || 'all';
    var curMat = 'all';
    var items = all.filter(function(el){ return !el.hidden; });

    function applyFilter(){
      if (subWrap) subWrap.hidden = (curCat !== subWrap.dataset.subtabs);
      all.forEach(function(el){
        var catOk = (curCat === 'all' || el.dataset.cat === curCat);
        var matOk = (!subWrap || subWrap.hidden || curMat === 'all' || el.dataset.mat === curMat);
        el.hidden = !(catOk && matOk);
      });
      items = all.filter(function(el){ return !el.hidden; });
      g.scrollLeft = 0;
    }

    tabs.forEach(function(t){
      t.addEventListener('click', function(){
        tabs.forEach(function(b){
          var active = (b === t);
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        curCat = t.dataset.filter || 'all';
        curMat = 'all';
        subTabs.forEach(function(sb, idx){ sb.classList.toggle('is-active', idx === 0); });
        applyFilter();
      });
    });

    subTabs.forEach(function(sb){
      sb.addEventListener('click', function(){
        subTabs.forEach(function(b){ b.classList.toggle('is-active', b === sb); });
        curMat = sb.dataset.matFilter || 'all';
        applyFilter();
      });
    });

    var lb = null, img = null, mark = null, count = null, idx = 0, x0 = null;
    function ensureLb(){
      if (lb) return;
      lb = document.createElement('div');
      lb.className = 'gal-lb';
      lb.setAttribute('role', 'dialog');
      lb.setAttribute('aria-modal', 'true');
      lb.setAttribute('aria-label', 'Просмотр изображения');
      lb.innerHTML = '<span class="gal-lb__count"></span><div class="gal-lb__stage"><img alt=""><span class="gal__mark">3D-визуализация</span></div><button type="button" class="x" aria-label="Закрыть">×</button><button type="button" class="p" aria-label="Назад">‹</button><button type="button" class="n" aria-label="Вперёд">›</button>';
      document.body.appendChild(lb);
      img = lb.querySelector('img');
      mark = lb.querySelector('.gal__mark');
      count = lb.querySelector('.gal-lb__count');
      lb.querySelector('.x').addEventListener('click', close);
      lb.querySelector('.p').addEventListener('click', function(){ show(idx - 1); });
      lb.querySelector('.n').addEventListener('click', function(){ show(idx + 1); });
      lb.addEventListener('click', function(e){ if (e.target === lb) close(); });
      document.addEventListener('keydown', function(e){
        if (!lb || !lb.classList.contains('is-open')) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowLeft') show(idx - 1);
        if (e.key === 'ArrowRight') show(idx + 1);
      });
      lb.addEventListener('pointerdown', function(e){ if (e.target.tagName !== 'BUTTON') x0 = e.clientX; });
      lb.addEventListener('pointerup', function(e){
        if (x0 === null) return;
        var d = e.clientX - x0;
        x0 = null;
        if (Math.abs(d) > 45) show(d < 0 ? idx + 1 : idx - 1);
      });
      lb.addEventListener('touchstart', function(e){ if (e.touches.length === 1) x0 = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener('touchend', function(e){
        if (x0 === null || !e.changedTouches.length) return;
        var d = e.changedTouches[0].clientX - x0;
        x0 = null;
        if (Math.abs(d) > 45) show(d < 0 ? idx + 1 : idx - 1);
      }, { passive: true });
    }

    function show(k){
      if (!items.length) return;
      idx = (k + items.length) % items.length;
      img.src = items[idx].dataset.full;
      mark.style.display = items[idx].querySelector('.gal__mark') ? '' : 'none';
      count.textContent = (idx + 1) + ' / ' + items.length;
    }
    function open(k){
      ensureLb();
      show(k);
      lb.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }
    function close(){
      if (!lb) return;
      lb.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    all.forEach(function(el){
      el.addEventListener('click', function(){
        var k = items.indexOf(el);
        if (k >= 0) open(k);
      });
    });
  });
})();
