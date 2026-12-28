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
/** Pictures the player took are kept beside the save, on this device only. */
export const photo = { put(slot: number, id: string, url: string) { try { localStorage.setItem(at(slot, id), url); } catch { /* no room: the staged picture is shown instead */ } }, get(slot: number, id: string) { try { return localStorage.getItem(at(slot, id)); } catch { return null; } } };
