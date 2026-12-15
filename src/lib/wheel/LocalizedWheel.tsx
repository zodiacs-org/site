/**
 * The chart wheel with its sign discs named in the page's language.
 *
 * `Wheel` writes each sign disc's accessible name (an SVG <title>) in
 * English, and it is bundled byte for byte into the AI chart studio panel,
 * so it is left as it is. This wrapper draws the same wheel and swaps only
 * those twelve title strings. Without a locale, or in English, the tree is
 * exactly the wheel's own.
 */
import { cloneElement, isValidElement, type ComponentChildren, type VNode } from 'preact';
import Wheel, { type WheelProps } from './Wheel';
import { wheelSignNames } from './sign-labels';

export interface LocalizedWheelProps extends WheelProps {
  /** A catalogue locale, or a staged one (`de`, `tr`). English when omitted. */
  locale?: string;
}

function relabel(node: ComponentChildren, names: Map<string, string>): ComponentChildren {
  if (Array.isArray(node)) return node.map((child) => relabel(child, names));
  if (!isValidElement(node)) return node;
  const vnode = node as VNode<{ children?: ComponentChildren }>;
  const children = vnode.props.children;
  if (vnode.type === 'title') {
    const local = typeof children === 'string' ? names.get(children) : undefined;
    return local ? cloneElement(vnode, { children: local }) : vnode;
  }
  if (children == null || typeof children === 'string' || typeof children === 'number') return vnode;
  return cloneElement(vnode, { children: relabel(children, names) });
}

export default function LocalizedWheel({ locale, ...props }: LocalizedWheelProps) {
  const tree = Wheel(props);
  const names = wheelSignNames(locale);
  return names.size === 0 ? tree : (relabel(tree, names) as typeof tree);
}
