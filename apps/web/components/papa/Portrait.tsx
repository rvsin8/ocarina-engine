/** One small contact sheet serves the whole family. Match by model, since
 * the same speaker can appear at several ages over the course of a journey. */
const faces = [
  'orange-turban-elder', 'papa-boy', 'papa-young', 'papa-cab',
  'son', 'sis-elder', 'sis-girl', 'bebe',
  'bapu', 'kid-red', 'kid-patka', 'kid-shawl',
  'aunty', 'farmer', 'shopkeeper', 'granthi',
  'masterji', 'pehlwan', 'rival', 'challenger',
];

export function Portrait({ id }: { id: string }) {
  const i = faces.indexOf(id);
  const tile = i < 0 ? { backgroundImage: `url("portraits/${id}.webp")`, backgroundSize: 'cover' }
    : { backgroundImage: 'url("paintings/portraits.webp")', backgroundSize: '400% 500%',
        backgroundPosition: `${i % 4 * 100 / 3}% ${Math.floor(i / 4) * 25}%` };
  return <span className="likeness" data-face={id} aria-hidden="true"><span style={tile} /></span>;
}
