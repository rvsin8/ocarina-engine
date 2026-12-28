import type { Who } from '@gameplay/papa/stage';
/** Everyone who speaks. Invented people; the portraits are of sculpted characters, not of anyone's family. */
const w = (name: string, face: string): Who => ({ name, face });
export const W = {
  papa: w('Papa', 'orange-turban-elder'), boy: w('Chirra', 'papa-boy'), young: w('Papa', 'papa-young'), cab: w('Papa', 'papa-cab'), son: w('Puttar', 'son'),
  deepo: w('Deepo', 'sis-elder'), girl: w('Deepo', 'sis-girl'), bebe: w('Bebe', 'bebe'), bapu: w('Bapu ji', 'bapu'),
  preet: w('Preet', 'kid-red'), gagan: w('Gagan', 'kid-patka'), mithi: w('Mithi', 'kid-shawl'),
  banto: w('Banto Bhabi', 'aunty'), tari: w('Tari Chacha', 'farmer'), gian: w('Gian Seth', 'shopkeeper'), gyani: w('Gyani ji', 'granthi'), master: w('Masterji', 'masterji'), bittu: w('Bittu', 'pehlwan'), kala: w('Kala', 'rival'),
  jeeta: w('Jeeta', 'challenger'), lala: w('Lala ji', 'shopkeeper'), nambar: w('Nambardar', 'farmer'), vaid: w('Vaid ji', 'granthi'), photo: w('The photographer', 'masterji'), churi: w('Bangle seller', 'aunty'), dholi: w('Dholi', 'farmer'),
} as const;
