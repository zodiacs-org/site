/**
 * A month's pace as a short bar from 0 to 10, with a notch at 5, the pace of
 * an ordinary month. It repeats the number printed beside it, so it is hidden
 * from assistive technology, and paper keeps the number alone
 * (src/styles/yearbook-plate.css).
 */
export default function PaceMeter({ score }: { score: number }) {
  const width = Math.round(Math.max(0, Math.min(10, score)) * 100) / 10;
  return <span class="yb-meter" aria-hidden="true"><i style={`width:${width}%`} /></span>;
}
