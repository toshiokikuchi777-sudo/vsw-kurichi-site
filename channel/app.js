(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const video = $('#movie'), start = $('#start'), problem = $('#problem');
  const like = $('#like'), auto = $('#continuous'), query = $('#query'), items = $('#items');
  const notice = $('.notice'), shareLink = $('#shareLink');
  const episodes = window.episodes;
  const two = n => String(n).padStart(2, '0');
  const format = n => '第' + n + '話';
  const href = n => '?v=' + two(n);
  const poster = n => 'art/' + two(n) + '.webp';
  const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s/g, '')
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 96));
  const searchIndex = episodes.map(([n, title, ...lines]) =>
    normalize(two(n) + format(n) + title + lines.join('')));
  const key = 'vsw:ny-kurichi:channel:1';
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
  const watched = new Set(Array.isArray(stored.watched) ? stored.watched : []);
  const likes = new Set(Array.isArray(stored.likes) ? stored.likes : []);
  let continuous = stored.continuous !== false, filter = 'all', index = 0, timer, attempt = 0;
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ watched: [...watched], likes: [...likes], continuous }));
    } catch { /* The in-memory collection also works with storage disabled. */ }
  }
  function notify(text) {
    clearTimeout(timer);
    notice.textContent = text;
    notice.hidden = false;
    timer = setTimeout(() => { notice.hidden = true; }, 2100);
  }
  function pointer() {
    const n = Number(new URL(location.href).searchParams.get('v'));
    return Math.max(0, episodes.findIndex(row => row[0] === n));
  }
  function relative(delta) {
    return (index + delta + episodes.length) % episodes.length;
  }
  function card(row, eager = false) {
    const [n, title] = row;
    const link = document.createElement('a');
    link.className = 'clip';
    link.href = href(n);
    link.dataset.episode = n;
    link.setAttribute('aria-label', format(n) + ' ' + title + 'を再生');
    link.innerHTML = '<span class="poster"><img width="360" height="640" alt=""><b></b>' +
      '<time datetime="PT12S">0:12</time><span class="state" hidden><svg aria-hidden="true"><use/></svg></span>' +
      '</span><span class="caption"></span>';
    const img = link.querySelector('img');
    img.loading = eager ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.src = poster(n);
    link.querySelector('b').textContent = two(n);
    link.querySelector('.caption').textContent = title;
    return link;
  }
  const cards = episodes.map(row => card(row));
  items.append(...cards);
  function refresh() {
    const n = episodes[index][0];
    const text = normalize(query.value);
    const number = /^(第)?\d+話?$/.test(text) ? Number(text.replace(/\D/g, '')) : null;
    let count = 0;
    cards.forEach((link, i) => {
      const id = episodes[i][0];
      const match = number === null ? searchIndex[i].includes(text) : id === number;
      link.hidden = !match || (filter === 'saved' && !likes.has(id)) || (filter === 'fresh' && watched.has(id));
      if (!link.hidden) count++;
      if (id === n) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
      const type = id === n ? 'selected' : likes.has(id) ? 'saved' : watched.has(id) ? 'played' : '';
      const badge = link.querySelector('.state');
      badge.hidden = !type;
      badge.className = 'state ' + type;
      if (type) {
        badge.querySelector('use').setAttribute('href', { selected: '#play', saved: '#heart', played: '#check' }[type]);
        badge.title = { selected: '選択中', saved: 'お気に入り', played: '視聴済み' }[type];
      }
    });
    $('#count').textContent = count;
    $('.empty').hidden = count !== 0;
    if (!count) {
      $('#help').textContent = text ? '一致する動画が見つかりませんでした。' :
        filter === 'fresh' ? '全話見終わりました！' : '気に入ったお話は、ハートを押してここに保存できます。';
    }
    like.setAttribute('aria-pressed', likes.has(n));
  }
  function selectFilter(value) {
    filter = value;
    document.querySelectorAll('[data-filter]').forEach(button => {
      button.setAttribute('aria-pressed', button.dataset.filter === filter);
    });
    refresh();
  }
  function resetPlay(label, failed = false) {
    video.controls = false;
    start.hidden = false;
    start.querySelector('span').textContent = label;
    problem.hidden = !failed;
  }
  function play() {
    const seq = ++attempt;
    if (video.error) video.load();
    if (video.ended) video.currentTime = 0;
    video.controls = true;
    start.hidden = true;
    problem.hidden = true;
    video.play().catch(error => {
      if (seq !== attempt || error.name === 'AbortError') return;
      const failed = error.name !== 'NotAllowedError';
      resetPlay(failed ? '再試行' : '再生する', failed);
    });
  }
  function select(i, mode, playNow = false) {
    ++attempt;
    index = i;
    const [n, title] = episodes[i];
    if (mode) history[mode + 'State'](null, '', href(n));
    document.title = format(n) + '「' + title + '」｜NY #クリチ チャンネル・Vsw';
    video.pause();
    video.setAttribute('aria-label', format(n) + ' ' + title);
    video.poster = poster(n);
    video.src = 'v/' + two(n) + '.mp4';
    video.load();
    resetPlay('再生する');
    $('#number').textContent = format(n);
    $('#title').textContent = title;
    $('#prev').title = '前の話「' + episodes[relative(-1)][1] + '」';
    $('#forward').title = '次の話「' + episodes[relative(1)][1] + '」';
    shareLink.hidden = true;
    $('#upcoming').replaceChildren(...[1, 2, 3, 4].map(d => card(episodes[relative(d)], true)));
    refresh();
    if (playNow) play();
  }
  start.addEventListener('click', play);
  video.addEventListener('click', () => { if (!video.controls) play(); });
  video.addEventListener('error', () => { if (video.error) resetPlay('再試行', true); });
  video.addEventListener('ended', () => {
    watched.add(episodes[index][0]);
    save();
    if (continuous && index < episodes.length - 1) select(index + 1, 'replace', true);
    else { resetPlay('もう一度'); refresh(); }
  });
  function choose(target) {
    select(target, 'push', true);
    if (video.getBoundingClientRect().top < 0) window.scrollTo(0, 0);
  }
  $('#prev').addEventListener('click', () => choose(relative(-1)));
  $('#forward').addEventListener('click', () => choose(relative(1)));
  auto.setAttribute('aria-checked', continuous);
  auto.addEventListener('click', () => {
    continuous = !continuous;
    auto.setAttribute('aria-checked', continuous);
    save();
  });
  like.addEventListener('click', () => {
    const n = episodes[index][0];
    if (likes.has(n)) likes.delete(n);
    else likes.add(n);
    save();
    refresh();
    notify(likes.has(n) ? 'お気に入りに追加しました' : 'お気に入りから外しました');
  });
  $('#copy').addEventListener('click', async () => {
    const selected = index;
    const link = new URL(href(episodes[selected][0]), location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      notify('この話のリンクをコピーしました');
    } catch {
      if (selected !== index) return;
      shareLink.hidden = false;
      shareLink.value = link;
      shareLink.select();
      notify('このURLをコピーしてください');
    }
  });
  query.addEventListener('input', refresh);
  $('.picks').addEventListener('click', e => {
    const button = e.target.closest('[data-filter]');
    if (button) selectFilter(button.dataset.filter);
  });
  $('#reset').addEventListener('click', () => {
    query.value = '';
    selectFilter('all');
    query.focus();
  });
  document.addEventListener('click', e => {
    const link = e.target.closest('a[data-episode]');
    if (!link || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const id = Number(link.dataset.episode);
    choose(episodes.findIndex(row => row[0] === id));
    video.focus({ preventScroll: true });
  });
  window.addEventListener('popstate', () => {
    const target = pointer();
    if (target !== index) select(target);
  });
  select(pointer());
})();
