/**
 * The host theme a panel has been told (0.7.4), for the parts that need it at render time: the hero art loads the
 * twin the theme shows at once and never fetches the hidden one. Empty until the host says.
 */
import { createContext } from 'preact';

export type HostTheme = 'light' | 'dark' | '';
export const ThemeContext = createContext<HostTheme>('');
