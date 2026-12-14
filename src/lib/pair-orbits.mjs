/**
 * One viewBox for the page and the link preview. The circles are decorative.
 * The separate angle plate measures the actual distance between signs.
 * @param {string} a First sign slug
 * @param {string} b Second sign slug
 * @param {boolean} [inset] Keep the stars within the chat card.
 */
export function pairOrbits(a, b, inset = false) {
  const same = a === b;
  const discs = same ? [{ slug: a, cx: 400 }] : [{ slug: a, cx: 264 }, { slug: b, cx: 536 }];
  const radius = same ? 83 : 68;
  const dots = [0.25, 0.45, 0.7].map((opacity, k) => {
    let path = '';
    for (let i = 1; i <= 46; i++) {
      const x = Math.round(400 + Math.sin(i * 37 + k) * 514);
      const y = Math.round(192 + Math.sin(i * i + k) * 199);
      if (inset && (x < 2 || x > 798 || y < 2 || y > 382)) continue;
      path += `M${x} ${y}h.1`;
    }
    return `<path d="${path}" stroke="white" stroke-opacity="${opacity}" stroke-width="${1 + k * .36}" stroke-linecap="round"/>`;
  }).join('');
  const rings = discs.map(({ cx }, index) => `
    <g transform="translate(${cx} 192)" color="var(--${index ? 'b' : 'a'})">
      <circle r="190" fill="url(#po-halo-${index})"/>
      <circle r="168" stroke-opacity=".5"/>
      <circle r="158" stroke-dasharray="1 5.895" stroke-width="4" stroke-opacity=".45"/>
      <circle r="152" stroke-dasharray="1 78.587" stroke-width="13" stroke-opacity=".7"/>
      <circle r="136" stroke-opacity=".24"/>
      <circle r="${radius + 14}" stroke-opacity=".55"/>
      <circle r="${radius + 8}" stroke-opacity=".25"/>
      <circle cx="${index ? 136 : -136}" cy="${index ? -99 : 99}" r="5" fill="currentColor"/>
      <circle cx="${index ? -84 : 84}" cy="${index ? 145.5 : -145.5}" r="3" fill="currentColor"/>
    </g>`).join('');
  const glows = discs.map((_, i) => `
    <radialGradient id="po-halo-${i}" color="var(--${i ? 'b' : 'a'})">
      <stop stop-color="currentColor" stop-opacity=".65"/><stop stop-color="currentColor" offset=".42" stop-opacity=".19"/><stop stop-color="currentColor" offset="1" stop-opacity="0"/>
    </radialGradient>`).join('');
  const glints = (same ? [[400,24],[400,360]] : [[400,93.4],[400,290.6]]).map(([x,y]) =>
    `<path transform="translate(${x} ${y})" fill="#fff" d="M0-15Q1-1 11 0Q1 1 0 15Q-1 1-11 0Q-1-1 0-15"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 384" width="800" height="384" style="display:block;width:100%;height:auto;overflow:visible" aria-hidden="true">
    <defs>${glows}</defs>
    ${dots}
    <g fill="none" stroke="currentColor">
      <path stroke="#fff" stroke-opacity=".26" d="M${same ? 90 : 12} 192H${same ? 710 : 788}"/>
      ${rings}
    </g>
    ${glints}
  </svg>`;
  return {
    svg,
    discs: discs.map(({ slug, cx }) => ({
      slug, style: `position:absolute;top:50%;left:${cx / 8}%;width:${radius / 4}%;transform:translate(-50%,-50%);border-radius:50%`,
    })),
  };
}
