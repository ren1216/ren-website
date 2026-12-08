(function () {
  'use strict';
  var doc = document;

  /* ---------- 页脚年份 ---------- */
  doc.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------- 滚动进场 ---------- */
  var reveal = doc.querySelectorAll('[data-reveal]');
  if (reveal.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
      reveal.forEach(function (el) { io.observe(el); });
    } else {
      reveal.forEach(function (el) { el.classList.add('is-in'); });
    }
  }

  /* ---------- 兴趣营地：标签切换 ---------- */
  var tabs = doc.querySelectorAll('[data-tab]');
  var panels = doc.querySelectorAll('[data-panel]');
  if (tabs.length && panels.length) {
    var activate = function (key, updateHash) {
      if (!key) key = tabs[0].getAttribute('data-tab');
      var found = false;
      tabs.forEach(function (tab) {
        var on = tab.getAttribute('data-tab') === key;
        tab.classList.toggle('is-active', on);
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        if (on) found = true;
      });
      if (!found) return;
      panels.forEach(function (panel) {
        panel.classList.toggle('is-active', panel.getAttribute('data-panel') === key);
      });
      if (updateHash && history.replaceState) {
        history.replaceState(null, '', '#' + key);
      }
    };
    var fromHash = function () {
      activate((location.hash || '').replace(/^#/, ''), false);
    };
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function (e) {
        e.preventDefault();
        activate(tab.getAttribute('data-tab'), true);
      });
    });
    window.addEventListener('hashchange', fromHash);
    fromHash();
  }

  /* ---------- 摄影：滑动折叠画廊 ---------- */
  var gallery = doc.querySelector('[data-fold]');
  if (gallery) {
    var items = Array.prototype.slice.call(gallery.querySelectorAll('.fold-item'));
    var counter = doc.querySelector('[data-fold-count]');
    var setActive = function (el, scroll) {
      if (!el) return;
      items.forEach(function (it) {
        var on = it === el;
        it.classList.toggle('is-active', on);
        it.setAttribute('aria-expanded', on ? 'true' : 'false');
      });
      if (counter) counter.textContent = (items.indexOf(el) + 1) + ' / ' + items.length;
      if (scroll && el.scrollIntoView) {
        el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    };
    var step = function (delta) {
      var cur = items.indexOf(gallery.querySelector('.fold-item.is-active'));
      var next = (cur + delta + items.length) % items.length;
      setActive(items[next], true);
    };
    items.forEach(function (it) {
      it.addEventListener('click', function () { setActive(it, true); });
      it.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setActive(it, true); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      });
    });
    /* 悬停展开：只认真实鼠标移动，忽略滚动或布局变化带来的伪移动 */
    var hoverX = null, hoverY = null;
    if (window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      gallery.addEventListener('pointermove', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        var same = e.clientX === hoverX && e.clientY === hoverY;
        hoverX = e.clientX; hoverY = e.clientY;
        if (dragging || same) return;
        var it = e.target && e.target.closest ? e.target.closest('.fold-item') : null;
        if (it && !it.classList.contains('is-active')) setActive(it, true);
      });
    }
    var prevBtn = doc.querySelector('[data-fold-prev]');
    var nextBtn = doc.querySelector('[data-fold-next]');
    if (prevBtn) prevBtn.addEventListener('click', function () { step(-1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { step(1); });

    /* 鼠标左右拖动切换照片；触摸设备走原生横向滚动 */
    var dragging = false, moved = false, startX = 0, startLeft = 0;
    gallery.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      dragging = true; moved = false;
      startX = e.clientX; startLeft = gallery.scrollLeft;
      gallery.classList.add('is-drag');
      if (gallery.setPointerCapture) {
        try { gallery.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      }
    });
    gallery.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 5) moved = true;
      gallery.scrollLeft = startLeft - dx;
    });
    var stopDrag = function (e) {
      if (!dragging) return;
      dragging = false;
      gallery.classList.remove('is-drag');
      if (!e || e.type !== 'pointerup') return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
    };
    gallery.addEventListener('pointerup', stopDrag);
    gallery.addEventListener('pointercancel', stopDrag);
    /* 阻止浏览器原生的图片拖拽，否则会打断指针事件 */
    gallery.addEventListener('dragstart', function (e) { e.preventDefault(); });
    gallery.addEventListener('click', function (e) {
      if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; }
    }, true);

    setActive(gallery.querySelector('.fold-item.is-active') || items[0], false);
  }

  /* ---------- 回到顶部 ---------- */
  var toTop = doc.querySelector('.to-top');
  if (toTop) {
    var onScroll = function () {
      toTop.classList.toggle('is-show', window.scrollY > 320);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- 留言树屋：生成邮件草稿 ---------- */
  var form = doc.querySelector('#contact-form');
  if (form) {
    var status = doc.querySelector('.form-status');
    var mailLink = doc.querySelector('#mail-link');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.elements.name.value.trim();
      var email = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      var topic = form.elements.topic ? form.elements.topic.value.trim() : '';
      if (!name || !email || !message) {
        if (status) status.textContent = '请把称呼、邮箱和留言内容填写完整。';
        if (mailLink) mailLink.hidden = true;
        return;
      }
      var subject = '个人网站留言：' + (topic || '你好');
      var body = '称呼：' + name + '\n邮箱：' + email + '\n\n' + message;
      var href = 'mailto:2905556873@qq.com?subject=' + encodeURIComponent(subject) +
                 '&body=' + encodeURIComponent(body);
      if (mailLink) {
        mailLink.setAttribute('href', href);
        mailLink.hidden = false;
      }
      if (status) status.textContent = '纸条写好啦！点下面的按钮，用你的邮件客户端发给我。';
      if (mailLink) mailLink.click();
    });
  }
})();
