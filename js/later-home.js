/* ==========================================================================
   后来の小破站 · 首页交互
   1) 置顶推荐轮播（自动播放 / 箭头 / 圆点 / 悬停暂停 / 触摸滑动）
   2) 樱花花瓣粒子（Canvas，固定在背景与玻璃卡片之间）
   3) Live2D 看板娘（Koharu，本地自托管）+ 对话气泡
   ========================================================================== */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------------------------------------------------------------
     1) 置顶推荐轮播
     --------------------------------------------------------------------- */
  function initCarousel() {
    var root = document.querySelector('[data-later-carousel]');
    if (!root) return;
    var slides = Array.prototype.slice.call(root.querySelectorAll('.later-slide'));
    var dots = Array.prototype.slice.call(root.querySelectorAll('[data-later-dot]'));
    if (slides.length < 2) return;

    var index = 0;
    var timer = null;
    var visible = true;
    var INTERVAL = 6500;

    function show(next) {
      var total = slides.length;
      index = ((next % total) + total) % total;
      slides.forEach(function (slide, i) {
        var active = i === index;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
        if (active) {
          // 当前激活的 tab 可访问性
          slide.removeAttribute('inert');
        } else {
          slide.setAttribute('inert', '');
        }
      });
      dots.forEach(function (dot, i) {
        dot.classList.toggle('is-active', i === index);
        dot.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
    }

    function stop() {
      if (timer) { clearInterval(timer); timer = null; }
    }
    function start() {
      stop();
      if (reduceMotion || !visible || document.hidden || slides.length < 2) return;
      timer = setInterval(function () { show(index + 1); }, INTERVAL);
    }

    var prevBtn = root.querySelector('[data-later-prev]');
    var nextBtn = root.querySelector('[data-later-next]');
    if (prevBtn) prevBtn.addEventListener('click', function () { show(index - 1); start(); });
    if (nextBtn) nextBtn.addEventListener('click', function () { show(index + 1); start(); });
    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () { show(i); start(); });
    });

    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', function (e) {
      if (!root.contains(e.relatedTarget)) start();
    });
    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { show(index - 1); start(); }
      if (e.key === 'ArrowRight') { show(index + 1); start(); }
    });

    // 移动端左右滑动
    var touchX = 0, touchY = 0;
    root.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }
    }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (!e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        show(index + (dx < 0 ? 1 : -1));
        start();
      }
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.12 });
      io.observe(root);
    }

    show(0);
    start();
  }

  /* ---------------------------------------------------------------------
     2) 樱花花瓣粒子
     --------------------------------------------------------------------- */
  function initSakura() {
    if (reduceMotion) return;
    if (document.getElementById('later-sakura')) return;
    var canvas = document.createElement('canvas');
    canvas.id = 'later-sakura';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.insertBefore(canvas, document.body.firstChild);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var COLORS = [
      'rgba(255, 183, 197, 0.85)',
      'rgba(255, 205, 218, 0.8)',
      'rgba(255, 158, 178, 0.78)',
      'rgba(255, 236, 242, 0.82)',
      'rgba(255, 170, 190, 0.7)'
    ];
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, petals = [];

    function rand(min, max) { return min + Math.random() * (max - min); }

    function makePetal(reset) {
      var size = rand(7, 15) * (W < 768 ? 0.8 : 1);
      return {
        x: reset ? rand(-40, W + 40) : (Math.random() < 0.7 ? rand(-80, W * 0.55) : rand(-W * 0.1, W)),
        y: reset ? rand(-60, -10) : rand(-H * 0.25, H),
        w: size,
        h: size * rand(0.58, 0.78),
        vy: rand(0.35, 0.95),
        vx: rand(0.15, 0.55),
        sway: rand(0.35, 1.1),
        phase: rand(0, Math.PI * 2),
        rot: rand(0, Math.PI * 2),
        vr: rand(-0.018, 0.018),
        flip: rand(0.6, 1),
        flipSpeed: rand(0.006, 0.018),
        color: COLORS[Math.floor(Math.random() * COLORS.length)]
      };
    }

    function resize() {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var count = W < 640 ? 14 : W < 1024 ? 24 : 36;
      petals = [];
      for (var i = 0; i < count; i++) petals.push(makePetal(false));
    }

    function drawPetal(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(p.flip, 1);
      ctx.fillStyle = p.color;
      var w = p.w, h = p.h;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(w * 0.62, -h * 0.12, w * 0.86, h * 0.55, 0, h);
      ctx.bezierCurveTo(-w * 0.86, h * 0.55, -w * 0.62, -h * 0.12, 0, 0);
      ctx.fill();
      // 花瓣中间的小缺口
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.ellipse(0, h * 0.02, w * 0.1, h * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    }

    var t = 0;
    function tick() {
      t += 0.016;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < petals.length; i++) {
        var p = petals[i];
        p.y += p.vy;
        p.x += p.vx + Math.sin(t * 1.1 + p.phase) * p.sway * 0.55;
        p.rot += p.vr + Math.sin(t + p.phase) * 0.004;
        p.flip = Math.cos(t * 1.6 + p.phase) * 0.45 + 0.55;
        if (p.y > H + 24 || p.x > W + 60) {
          petals[i] = makePetal(true);
          // 从左上/上方重新飘入
          petals[i].y = rand(-50, -8);
          petals[i].x = rand(-60, W * 0.75);
        }
        if (p.x < -80) p.x = W + 40;
        drawPetal(p);
      }
      window.requestAnimationFrame(tick);
    }

    resize();
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 180);
    });
    tick();
  }

  /* ---------------------------------------------------------------------
     3) Live2D 看板娘
     --------------------------------------------------------------------- */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.body.appendChild(s);
    });
  }

  function initMascot() {
    // 只在桌面端显示，移动端隐藏（避免遮挡阅读）
    if (window.innerWidth < 900) return;
    if (document.getElementById('live2d-widget')) return;
    if (sessionStorage.getItem('later-mascot-hidden') === '1') return;
    if (typeof window.L2Dwidget === 'undefined') return;

    var TIPS = [
      '欢迎来到后来の小破站～ 今天也要元气满满！',
      '遇到不会的题？先深呼吸，再慢慢看～',
      '试试右上角的搜索，说不定有你要的笔记哦～',
      '看不懂的代码就多跑几遍，慢慢来比较快。',
      '学习之余也要记得喝水、保护眼睛呀！',
      '点点看推荐的封面，说不定有新的发现～',
      '慢慢写，慢慢看，后来，故事都写在这里。'
    ];
    var tipIndex = Math.floor(Math.random() * TIPS.length);

    try {
      window.L2Dwidget.init({
        model: {
          jsonPath: '/live2d/models/koharu/koharu.model.json',
          scale: 1.08
        },
        display: {
          superSample: 2,
          width: 176,
          height: 352,
          position: 'right',
          hOffset: -6,
          vOffset: -14
        },
        mobile: { show: false },
        name: { canvas: 'live2dcanvas', div: 'live2d-widget' },
        react: { opacity: 0.96 },
        dev: { border: false },
        dialog: { enable: false }
      });
    } catch (err) {
      return;
    }

    // 自定义对话气泡 & 隐藏按钮
    var wrap = document.createElement('div');
    wrap.id = 'later-mascot-ui';
    wrap.innerHTML =
      '<div class="later-mascot-bubble" role="status" aria-live="polite">' +
        '<span class="later-mascot-text"></span>' +
      '</div>' +
      '<button class="later-mascot-close" type="button" aria-label="隐藏看板娘" title="暂时隐藏看板娘">×</button>';
    document.body.appendChild(wrap);
    var textEl = wrap.querySelector('.later-mascot-text');
    var bubbleEl = wrap.querySelector('.later-mascot-bubble');
    var bubbleTimer = null;

    function say(text, persist) {
      bubbleEl.classList.remove('is-show');
      window.setTimeout(function () {
        textEl.textContent = text;
        bubbleEl.classList.add('is-show');
      }, 160);
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(function () {
        bubbleEl.classList.remove('is-show');
      }, persist ? 9000 : 6000);
    }

    window.setTimeout(function () { say(TIPS[tipIndex]); }, 2600);

    // 点击看板娘：换一句
    document.addEventListener('click', function (e) {
      var t = e.target;
      if (t && t.id === 'live2dcanvas') {
        tipIndex = (tipIndex + 1) % TIPS.length;
        say(TIPS[tipIndex], true);
      }
    });

    // 周期换话
    var cycle = setInterval(function () {
      if (document.hidden) return;
      if (bubbleEl.classList.contains('is-show')) return;
      tipIndex = (tipIndex + 1) % TIPS.length;
      say(TIPS[tipIndex]);
    }, 17000);

    wrap.querySelector('.later-mascot-close').addEventListener('click', function () {
      sessionStorage.setItem('later-mascot-hidden', '1');
      wrap.classList.add('is-hidden');
      var widget = document.getElementById('live2d-widget');
      if (widget) widget.classList.add('is-hidden');
      clearInterval(cycle);
      clearTimeout(bubbleTimer);
    });
  }

  /* ---------------------------------------------------------------------
     4) 每日一言：首页副标题下方随机展示一条名言 / 诗词
     --------------------------------------------------------------------- */
  function initDailyQuote() {
    var info = document.getElementById('site-info');
    var subtitle = document.getElementById('site-subtitle');
    if (!info || !subtitle) return;
    if (document.getElementById('later-quote')) return;

    var dataEl = document.getElementById('later-quote-data');
    if (!dataEl) return;
    var list;
    try {
      list = JSON.parse(dataEl.textContent || '[]');
    } catch (err) {
      return;
    }
    if (!Array.isArray(list) || !list.length) return;

    // 刷新时不重复上一条（同一浏览器会话内记住上一次的索引）
    var last = -1;
    try {
      last = parseInt(window.localStorage.getItem('later-quote-last'), 10);
    } catch (err) { /* 隐私模式下无法读取存储时退化为纯随机 */ }
    if (isNaN(last) || last < 0 || last >= list.length) last = -1;

    var idx = Math.floor(Math.random() * (list.length - (last >= 0 ? 1 : 0)));
    if (last >= 0 && idx >= last) idx += 1;

    var item = list[idx] || {};
    if (!item.text) return;
    try {
      window.localStorage.setItem('later-quote-last', String(idx));
    } catch (err) { /* ignore */ }

    var box = document.createElement('div');
    box.className = 'later-daily-quote';
    box.id = 'later-quote';
    box.setAttribute('role', 'note');
    box.setAttribute('aria-label', '每日一言');
    box.title = item.text + (item.author ? ' —— ' + item.author : '');

    var tag = document.createElement('span');
    tag.className = 'later-quote-tag';
    tag.textContent = '✦ 每日一言';

    var body = document.createElement('span');
    body.className = 'later-quote-body';

    var text = document.createElement('span');
    text.className = 'later-quote-text';
    text.textContent = '“' + item.text + '”';
    body.appendChild(text);

    if (item.author) {
      var author = document.createElement('span');
      author.className = 'later-quote-author';
      author.textContent = '— ' + item.author;
      body.appendChild(author);
    }

    box.appendChild(tag);
    box.appendChild(body);

    // 放在「后来，故事都写在这里。」正下方
    subtitle.insertAdjacentElement('afterend', box);
  }

  function initAll() {
    initCarousel();
    initSakura();
    initDailyQuote();
    // Live2D 运行时稍后加载，避免阻塞首屏
    if (window.innerWidth >= 900 && sessionStorage.getItem('later-mascot-hidden') !== '1') {
      loadScript('/live2d/L2Dwidget.min.js')
        .then(function () {
          if (document.readyState === 'complete') initMascot();
          else window.addEventListener('load', initMascot, { once: true });
        })
        .catch(function () { /* 看板娘加载失败不影响页面其他功能 */ });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
