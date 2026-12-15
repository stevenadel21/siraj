/* خريطة فيديوهات التفسير — أبونا لوقا ماهر
   الملف: data/luka.json
   الشكل:
   {
     "channel": { "name": "...", "url": "https://www.youtube.com/@..." },
     "books": {
       "GEN": {
         "name": "التكوين",
         "playlist": { "url": "...", "title": "...", "count": 50 },
         "more": [ { "url": "...", "title": "...", "count": 14 } ],
         "note": "ملاحظة اختيارية للسفر",
         "chapters": {
           "1": { "url": "https://www.youtube.com/watch?v=...", "title": "...", "covers": [1] },
           "17": { "url": "...", "title": "...", "covers": [17, 18], "cov": "grouped" }
         }
       }
     }
   }
   "covers" = الإصحاحات اللي الفيديو بيغطيها فعلًا (ممكن يكون أكتر من واحد).
   أي إصحاح مش موجود بيرجع لبحث القناة — مفيش رابط مخترع. */

const YT = /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i;
const VIDEO_ID = /^[\w-]{11}$/;
const PLAYLIST_ID = /^(PL|UU|OL|FL|RD)[\w-]{10,}$/;

let cache = null;
let loading = null;

const empty = () => ({ videos: new Map(), playlists: new Map(), channel: null, notes: new Map() });

function str(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : '';
}

function asVideoUrl(v) {
  if (!v) return '';
  if (typeof v === 'string') {
    const s = v.trim();
    if (VIDEO_ID.test(s)) return `https://www.youtube.com/watch?v=${s}`;
    if (YT.test(s)) return s;
    return '';
  }
  if (typeof v === 'object') {
    return asVideoUrl(v.url || v.link || v.video || v.id || v.videoId || '');
  }
  return '';
}

function asPlaylistUrl(v) {
  if (!v) return '';
  if (typeof v === 'string') {
    const s = v.trim();
    if (PLAYLIST_ID.test(s)) return `https://www.youtube.com/playlist?list=${s}`;
    if (YT.test(s)) return s;
    return '';
  }
  if (typeof v === 'object') {
    return asPlaylistUrl(v.url || v.link || v.playlist || v.id || '');
  }
  return '';
}

function titleOf(v) {
  if (v && typeof v === 'object') return str(v.title || v.name || v.label);
  return '';
}

const SKIP = new Set(['channel', 'meta', 'version', 'note', 'notes', 'updated', 'source', 'generated']);

function coversOf(v, fallback) {
  const list = Array.isArray(v && v.covers) ? v.covers.map(Number).filter(n => n >= 1 && n <= 200) : [];
  return list.length ? list : [fallback];
}

function normalize(raw) {
  const out = empty();
  if (!raw || typeof raw !== 'object') return out;

  const ch = raw.channel;
  if (ch && typeof ch === 'object') {
    const url = typeof ch.url === 'string' && /^https:\/\//i.test(ch.url) ? ch.url.trim() : '';
    out.channel = { name: str(ch.name), url: url.replace(/\/+$/, '') };
  }

  const books = raw.books && typeof raw.books === 'object' ? raw.books : raw;

  for (const [key, val] of Object.entries(books)) {
    if (SKIP.has(String(key).toLowerCase())) continue;

    // إدخال مسطح: "GEN.1": "url" أو "GEN:1"
    const flat = /^([0-9A-Za-z]{2,3})[.:\s]+(\d{1,3})$/.exec(key);
    if (flat) {
      const url = asVideoUrl(val);
      if (url) out.videos.set(`${flat[1].toUpperCase()}.${Number(flat[2])}`, { url, title: titleOf(val), covers: [Number(flat[2])] });
      continue;
    }

    if (!/^[0-9A-Za-z]{2,3}$/.test(key)) continue;
    const book = key.toUpperCase();

    // "GEN": "playlist-url"
    if (typeof val === 'string') {
      const pl = asPlaylistUrl(val);
      if (pl) out.playlists.set(book, { url: pl, title: '', count: 0, more: [] });
      continue;
    }
    if (!val || typeof val !== 'object') continue;

    const plUrl = asPlaylistUrl(val.playlist || val.playlistUrl || val.playlist_url || val.series);
    if (plUrl) {
      out.playlists.set(book, {
        url: plUrl,
        title: str(val.playlistTitle) || titleOf(val.playlist) || '',
        count: Number(val.playlist && val.playlist.count) || 0,
        more: (Array.isArray(val.more) ? val.more : []).map(m => ({ url: asPlaylistUrl(m), title: titleOf(m), count: Number(m && m.count) || 0 })).filter(m => m.url),
      });
    }
    if (str(val.note)) out.notes.set(book, str(val.note));

    const chapters = val.chapters || val.videos || val.episodes || val.items || null;
    const source = chapters && typeof chapters === 'object' ? chapters : val;
    for (const [ck, cv] of Object.entries(source)) {
      if (SKIP.has(String(ck).toLowerCase())) continue;
      const n = parseInt(ck, 10);
      if (!n || n < 1 || n > 200) continue;
      const url = asVideoUrl(cv);
      if (url) out.videos.set(`${book}.${n}`, { url, title: titleOf(cv), covers: coversOf(cv, n), whole: !!(cv && cv.cov === 'whole_book') });
    }
  }
  return out;
}

export async function loadLuka() {
  if (cache) return cache;
  if (loading) return loading;
  loading = (async () => {
    try {
      const res = await fetch('data/luka.json', { cache: 'force-cache' });
      cache = res && res.ok ? normalize(await res.json()) : empty();
    } catch (e) {
      cache = empty();
    }
    return cache;
  })();
  return loading;
}

export function channelUrl(map) {
  return (map && map.channel && map.channel.url) || 'https://www.youtube.com/@frlukamaher';
}

export function searchUrl(map, bookName, ch) {
  const q = `${bookName} ${ch}`.trim();
  return `${channelUrl(map)}/search?query=${encodeURIComponent(q)}`;
}

/* بيرجع: { video, playlist, more, note, search, channelName } — video/playlist ممكن يكونوا null */
export async function lukaFor(bookId, ch, bookName) {
  const map = await loadLuka();
  const book = String(bookId).toUpperCase();
  const pl = map.playlists.get(book) || null;
  return {
    video: map.videos.get(`${book}.${Number(ch)}`) || null,
    playlist: pl,
    more: (pl && pl.more) || [],
    note: map.notes.get(book) || '',
    search: searchUrl(map, bookName || bookId, ch),
    channelName: (map.channel && map.channel.name) || 'أبونا لوقا ماهر',
  };
}
