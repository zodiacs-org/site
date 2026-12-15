import { pairOrbits } from '../../lib/pair-orbits.mjs';
import { signName } from '../card-kit/words';
import './chart-art.css';

declare const READINGS_ICONS: Record<string, string>;

export function ChartSigns({ signs, possibleMoon }: { signs: (string | null)[]; possibleMoon: string[] }) {
  return <dl class="chart-signs">
    {signs.map((slug, index) => <div>
      <dt>{['Sun', 'Moon', 'Rising'][index]}</dt>
      <dd>
        <span aria-hidden="true">{slug && READINGS_ICONS[slug]
          ? <img alt="" src={READINGS_ICONS[slug]} width="56" height="56"/>
          : '?'}</span>
        {slug ? signName(slug) : index === 1 && possibleMoon.length > 1 ? possibleMoon.map(signName).join(' or ') : 'Unknown'}
      </dd>
    </div>)}
  </dl>;
}

export function SignPair({ a, b }: { a: string; b: string }) {
  // pairOrbits only inserts fixed geometry into its SVG. The slugs select icons separately.
  const { svg, discs } = pairOrbits(a, b, true);
  return <div class="chat-orbits" aria-hidden="true">
    <div dangerouslySetInnerHTML={{ __html: svg }}/>
    {discs.map(({slug, style}) => <img key={slug} src={READINGS_ICONS[slug]} alt="" style={style}/>)}
  </div>;
}
