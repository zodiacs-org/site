/**
 * The lockup's ring on a finished chart: it arrives as the brand's own ring,
 * Libra in front, and once the result has arrived it turns once to bring the
 * chart's Sun sign to the front, then rests (docs/MOTION.md, "The ring
 * turn"). `front` is ringFront()'s answer, so a Sun sign the chart does not
 * settle keeps the brand's ring and nothing moves. With reduced motion the
 * ring is drawn already turned.
 *
 * At rest the circles are exactly tiltedRingDots(front). The turn draws its
 * frames in a second group, beside the resting one, and removes it when done,
 * so the resting circles are never touched. Only SVG attributes change; the
 * svg keeps its size, so nothing around it moves.
 */
import { useLayoutEffect, useRef } from 'preact/hooks';
import { TILTED_RING_VIEWBOX, tiltedRingDots } from '../lib/brand-lockup.mjs';
import { ringTurnAngle, ringTurnDuration, ringTurnEase, ringTurnFrame } from '../lib/ring-turn';

/** Which sign the ring brings forward, carried here so the calculator fetches it with the ring. */
export { ringFront } from '../lib/ring-front';

const SVG = 'http://www.w3.org/2000/svg';
/** The longest the turn waits for the result's entrance before it starts anyway. */
const WAIT_CAP_MS = 1600;

interface Props {
  front: string | null;
  width: number;
  class?: string;
  /** An ancestor (a selector for closest()) whose entrance the turn waits for. */
  after?: string;
}

export default function RingTurn({ front, width, class: className, after }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const restRef = useRef<SVGGElement>(null);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const rest = restRef.current;
    const angle = ringTurnAngle(front);
    if (!svg || !rest || angle === null) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const moving = document.createElementNS(SVG, 'g');
    const circles = new Map<string, SVGCircleElement>();
    const draw = (turned: number) => {
      for (const dot of ringTurnFrame(turned)) {
        let circle = circles.get(dot.sign);
        if (!circle) {
          circle = document.createElementNS(SVG, 'circle');
          circle.setAttribute('fill', dot.fill);
          circles.set(dot.sign, circle);
        }
        circle.setAttribute('cx', String(dot.cx));
        circle.setAttribute('cy', String(dot.cy));
        circle.setAttribute('r', String(dot.r));
        circle.setAttribute('opacity', String(dot.opacity));
        moving.appendChild(circle);
      }
    };
    draw(0);
    rest.setAttribute('visibility', 'hidden');
    svg.appendChild(moving);
    svg.dataset.ringTurn = 'waiting';

    let frame = 0;
    let cancelled = false;
    const finish = () => {
      moving.remove();
      rest.removeAttribute('visibility');
      svg.dataset.ringTurn = 'rest';
    };
    const start = () => {
      if (cancelled) return;
      svg.dataset.ringTurn = 'turning';
      const duration = ringTurnDuration(angle);
      let began: number | null = null;
      const step = (now: number) => {
        if (cancelled) return;
        began ??= now;
        const time = Math.min(1, (now - began) / duration);
        if (time >= 1) { finish(); return; }
        draw(angle * ringTurnEase(time));
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    // Reading an ancestor's animations during the layout effect would
    // synchronously lay out the entire new result. Wait for its first paint.
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        if (!svg.getClientRects().length) { finish(); return; }
        const host = after ? svg.closest(after) : null;
        const entrance = host?.getAnimations?.({ subtree: true }) ?? [];
        if (entrance.length === 0) start();
        else {
          void Promise.race([
            Promise.allSettled(entrance.map((animation) => animation.finished)),
            new Promise((resolve) => setTimeout(resolve, WAIT_CAP_MS)),
          ]).then(start);
        }
      });
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      finish();
    };
  }, [front, after]);

  return (
    <svg
      ref={svgRef}
      class={className}
      viewBox={TILTED_RING_VIEWBOX}
      width={width}
      height={Math.round((width * 4) / 7)}
      fill="none"
      aria-hidden="true"
      focusable="false"
      // Set here rather than in a stylesheet: the calculator's stylesheet is
      // inlined in the page head, and the ring exists only after a result.
      style="position:absolute;right:20px;bottom:20px;pointer-events:none"
      data-ring-front={front ?? 'brand'}
    >
      <g ref={restRef}>
        {tiltedRingDots(front).map((dot) => (
          <circle key={dot.fill} cx={dot.cx} cy={dot.cy} r={dot.r} fill={dot.fill} opacity={dot.opacity} />
        ))}
      </g>
    </svg>
  );
}
