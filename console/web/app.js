(function () {
  'use strict';

  var STATS_URL = 'http://221.204.237.61/glmocr/stats.json';
  var CACHE_KEY = 'shiyi-console-cache-v1';
  var REFRESH_MS = 30000;

  var els = {
    livePill: document.getElementById('livePill'),
    liveText: document.getElementById('liveText'),
    refreshBtn: document.getElementById('refreshBtn'),
    updatedAt: document.getElementById('updatedAt'),
    refreshHint: document.getElementById('refreshHint'),
    notice: document.getElementById('notice'),
    noticeText: document.getElementById('noticeText'),
    noticeRetry: document.getElementById('noticeRetry'),
    today: document.getElementById('todayCount'),
    delta: document.getElementById('deltaText'),
    yesterdayInline: document.getElementById('yesterdayInline'),
    yesterday: document.getElementById('yesterdayCount'),
    last7: document.getElementById('last7Count'),
    last30: document.getElementById('last30Count'),
    total: document.getElementById('totalCount'),
    totalSub: document.getElementById('totalSub'),
    rangeChip: document.getElementById('rangeChip'),
    chart: document.getElementById('chart'),
    firstDate: document.getElementById('firstDate'),
    lastDate: document.getElementById('lastDate'),
    sourceUrl: document.getElementById('sourceUrl'),
  };

  var loading = false;
  var lastSuccessAt = 0;

  function fmt(n) {
    var value = Number(n);
    if (!isFinite(value)) return '—';
    return Math.max(0, Math.round(value)).toLocaleString('zh-CN');
  }

  function shortDate(date) {
    if (!date) return '—';
    return String(date).slice(5).replace('-', '/');
  }

  function fullDate(date) {
    return date ? String(date).replace(/-/g, '.') : '—';
  }

  function timeFromIso(iso) {
    if (!iso) return '—';
    var s = String(iso);
    var date = s.slice(5, 10).replace('-', '/');
    var time = s.slice(11, 19);
    return time ? date + ' ' + time : date;
  }

  function readCache() {
    try {
      var raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var payload = JSON.parse(raw);
      if (!payload || typeof payload.raw !== 'string') return null;
      return payload;
    } catch (err) {
      return null;
    }
  }

  function writeCache(raw) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ raw: raw, savedAt: new Date().toISOString() }));
    } catch (err) {
      /* storage quota / privacy mode: ignore */
    }
  }

  function fetchRawFromNative() {
    if (window.ShiyiConsole && typeof window.ShiyiConsole.fetchStats === 'function') {
      /* Android 的 JS Bridge 是同步阻塞调用：让「正在刷新」先绘制出来再取数 */
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          try {
            resolve(window.ShiyiConsole.fetchStats());
          } catch (err) {
            reject(err);
          }
        }, 30);
      });
    }
    return fetch(STATS_URL, { cache: 'no-store', headers: { Accept: 'application/json' } }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    });
  }

  function parseRaw(raw) {
    var data = JSON.parse(raw);
    if (data && data.__error) throw new Error(String(data.__error));
    if (!data || typeof data !== 'object' || !Array.isArray(data.recent)) {
      throw new Error('数据格式不正确');
    }
    return data;
  }

  function renderChart(recent, today) {
    var max = 1;
    recent.forEach(function (item) {
      if (Number(item.count) > max) max = Number(item.count);
    });
    var html = recent.map(function (item) {
      var count = Math.max(0, Number(item.count) || 0);
      var height = count === 0 ? 0 : Math.max(6, Math.round((count / max) * 100));
      var isToday = item.date === today;
      var cls = 'bar-col' + (isToday ? ' is-today' : '') + (count === 0 ? ' is-zero' : '');
      var tip = item.date + ' · ' + fmt(count) + ' 次';
      return (
        '<div class="' + cls + '" role="listitem" tabindex="0" aria-label="' + tip + '" title="' + tip + '">' +
          '<span class="bar-val">' + fmt(count) + '</span>' +
          '<span class="bar-track"><span class="bar-fill" style="height:' + height + '%"></span></span>' +
          '<span class="bar-date"><span class="d-full">' + shortDate(item.date) + '</span><span class="d-short">' + String(item.date || '').slice(8, 10) + '</span></span>' +
        '</div>'
      );
    }).join('');
    els.chart.innerHTML = html;
  }

  function setLive(state, text) {
    els.livePill.classList.remove('is-live', 'is-error');
    if (state === 'live') els.livePill.classList.add('is-live');
    if (state === 'error') els.livePill.classList.add('is-error');
    els.liveText.textContent = text;
  }

  function showNotice(text, isError) {
    els.notice.hidden = false;
    els.notice.classList.toggle('is-error', Boolean(isError));
    els.noticeText.textContent = text;
  }

  function hideNotice() {
    els.notice.hidden = true;
  }

  function renderStats(data) {
    var recent = data.recent || [];
    var today = data.today != null ? Number(data.today) : 0;
    var yesterdayItem = recent.length >= 2 ? recent[recent.length - 2] : null;
    var yesterday = yesterdayItem ? Number(yesterdayItem.count) || 0 : 0;
    var delta = today - yesterday;

    els.today.textContent = fmt(today);
    els.yesterday.textContent = fmt(yesterday);
    els.yesterdayInline.textContent = fmt(yesterday);
    els.last7.textContent = fmt(data.last7Days);
    els.last30.textContent = fmt(data.last30Days);
    els.total.textContent = fmt(data.total);

    if (delta > 0) els.delta.textContent = '较昨日 +' + fmt(delta);
    else if (delta < 0) els.delta.textContent = '较昨日 -' + fmt(Math.abs(delta));
    else els.delta.textContent = '与昨日持平';

    els.totalSub.textContent = data.firstDate ? '自 ' + fullDate(data.firstDate) + ' 起' : '自首次记录起';
    els.updatedAt.textContent = timeFromIso(data.updatedAt);
    els.firstDate.textContent = fullDate(data.firstDate);
    els.lastDate.textContent = fullDate(data.lastDate);
    els.sourceUrl.textContent = STATS_URL;

    if (recent.length) {
      els.rangeChip.textContent = shortDate(recent[0].date) + ' – ' + shortDate(recent[recent.length - 1].date);
    } else {
      els.rangeChip.textContent = '暂无数据';
    }
    renderChart(recent, data.updatedAt ? String(data.updatedAt).slice(0, 10) : '');
  }

  function setLoading(state) {
    loading = state;
    els.refreshBtn.classList.toggle('is-loading', state);
    els.refreshBtn.disabled = state;
  }

  function refresh() {
    if (loading) return Promise.resolve();
    setLoading(true);
    if (!lastSuccessAt) els.updatedAt.textContent = '正在获取…';

    return fetchRawFromNative()
      .then(function (raw) {
        var data = parseRaw(raw);
        lastSuccessAt = Date.now();
        writeCache(raw);
        renderStats(data);
        hideNotice();
        setLive('live', '实时数据');
        els.refreshHint.textContent = '每 30 秒自动刷新';
      })
      .catch(function (err) {
        var message = (err && err.message) ? err.message : '网络异常';
        var cache = readCache();
        if (cache) {
          try {
            var cached = parseRaw(cache.raw);
            renderStats(cached);
            showNotice('实时数据获取失败（' + message + '），当前显示上次成功获取的缓存（' + timeFromIso(cached.updatedAt) + '）。', true);
          } catch (parseErr) {
            showNotice('实时数据获取失败：' + message, true);
          }
        } else {
          showNotice('暂时无法连接 OCR 统计服务：' + message + '。请检查网络后重试。', true);
        }
        setLive('error', '连接失败');
        els.refreshHint.textContent = '自动刷新将在稍后重试';
      })
      .then(function () {
        setLoading(false);
      });
  }

  els.refreshBtn.addEventListener('click', function () { refresh(); });
  els.noticeRetry.addEventListener('click', function () { refresh(); });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    if (!lastSuccessAt || Date.now() - lastSuccessAt > 15000) refresh();
  });

  els.sourceUrl.textContent = STATS_URL;
  setLive('', '正在连接');
  refresh();
  setInterval(function () {
    if (!document.hidden) refresh();
  }, REFRESH_MS);
})();
