/** What is written under each picture in the album. The pictures are staged and photographed in the game itself. */
export const MEMORIES: Record<string, [string, string]> = {
  'photo-boy': ['ਸਾਈਕਲ, ਮੇਰੇ ਨਾਲੋਂ ਵੱਡਾ', 'The bicycle, bigger than I was'], pump: ['ਨਲਕਾ, ਸੱਤ ਗੇੜੇ', 'Seven pulls for the first water'], lassi: ['ਭਾਬੀ ਦੀ ਲੱਸੀ', 'Lassi for Bhabi'], water: ['ਪਾਣੀ ਨੂੰ ਰਾਹ ਵਿਖਾ', 'Show water the way'],
  's-tubewell': ['ਟਿਊਬਵੈੱਲ ਦੀ ਆਵਾਜ਼', 'Kept: the tubewell'], 's-chakki': ['ਆਟਾ ਚੱਕੀ, ਟੁਕ ਟੁਕ', 'Kept: the flour mill'], 's-safeda': ['ਸਫ਼ੈਦਿਆਂ ਚ ਹਵਾ', 'Kept: wind in the eucalyptus'], 'p-mustard': ['ਸਰ੍ਹੋਂ, ਧੁੰਦ ਤੱਕ', 'Mustard, as far as the haze'], 'p-sparrows': ['ਖੂਹ ਤੇ ਚਿੜੀਆਂ', 'Every sparrow in the district'],
  masterji: ['ਅੱਜ ਦਾ ਸਬਕ', 'The day I gave the lesson'], six: ['ਛੱਕਾ', 'Over the houses'], sparrow: ['ਇੱਥੇ ਰਾਹ ਏ', 'A way through'], canal: ['ਨਹਿਰ, ਪੰਜ ਬੂਹੇ', 'Five gates, and who held them'],
  akhara: ['ਅਖਾੜਾ', 'Bittu, before the mela'], friends: ['ਪਰਦੇ ਅੱਗੇ', 'Neither of us smiled'], mala: ['ਗੇਂਦੇ ਦਾ ਹਾਰ', 'The garland'], dust: ['ਮਿੱਟੀ', 'What the earth tastes of'], carried: ['ਮੇਲੇ ਦੇ ਦੂਜੇ ਸਿਰੇ', 'The far end of the fair'],
  ticket: ['ਨੀਲਾ ਕਾਗਜ਼', 'Thin blue paper'], cot: ['ਚਾਰੇ ਇੱਕੋ ਮੰਜੇ ਤੇ', 'Four of us on one cot'], cap: ['ਅੱਧੀ ਲਾਲਟੈਣ', 'Half a lantern'], river: ['ਮੀਟਰ ਬੰਦ', 'Meter off'], saag: ['ਲੂਣ ਠੀਕ ਸੀ', 'The salt was right'], logbook: ['ਪਿਛਲੇ ਪਾਸਿਓਂ', 'Written from the back'],
  page: ['ਆਖ਼ਰੀ ਸਫ਼ਾ', 'The last page'], charpai: ['ਪਹਿਲਾਂ ਪਾਣੀ ਸੁਣਿਆ', 'First I listened for water'], lamp: ['ਪੂਰੀ ਲਾਲਟੈਣ', 'The whole lantern'],
};
export const CHAPTER_NAMES: [string, string, string][] = [['੧', 'ਵਾਪਸੀ', 'The Return'], ['੨', 'ਪਾਪਾ ਬਣਨ ਤੋਂ ਪਹਿਲਾਂ', 'Before He Was Papa'], ['੩', 'ਨਹਿਰ', 'The Canal'], ['੪', 'ਮੇਲਾ', 'The Mela'], ['੫', 'ਫ਼ੈਸਲਾ', 'The Decision'], ['੬', 'ਸਮੁੰਦਰੋਂ ਪਾਰ', 'Across the Ocean'], ['੭', 'ਜੋ ਉਹਨੇ ਕਦੇ ਨਹੀਂ ਕਿਹਾ', 'The Things He Never Said'], ['੮', 'ਆਖ਼ਰੀ ਚਾਨਣ', 'The Last Light']];
const at = (slot: number, id: string) => `ocarina-engine/photo/${slot}/${id}`;
// A second tab may replace or erase the source journey. The album we opened
// belongs to this playthrough, even if we need to save it to a different slot.
const prints = new Map<string, string>();
const photos = Object.keys(MEMORIES).filter((id) => id.startsWith('p-'));
export const photo = {
  open(slot: number, album: string[]) {
    prints.clear();
    for (const id of photos) if (album.includes(id)) {
      try {
        const key = at(slot, id), url = localStorage.getItem(key);
        if (url?.startsWith('data:image/')) prints.set(key, url);
      } catch { /* the staged picture is shown instead */ }
    }
  },
  clear(slot: number) {
    for (const id of photos) {
      prints.delete(at(slot, id));
      try { localStorage.removeItem(at(slot, id)); } catch { /* storage disabled */ }
    }
  },
  copy(from: number, to: number) {
    this.clear(to);
    for (const id of photos) {
      const url = this.get(from, id);
      if (url) this.put(to, id, url);
    }
  },
  put(slot: number, id: string, url: string, persist = true) {
    const key = at(slot, id);
    prints.set(key, url);
    if (persist) try { localStorage.setItem(key, url); } catch { /* keep this tab's copy */ }
  },
  get(slot: number, id: string) { return prints.get(at(slot, id)) ?? null; },
};
