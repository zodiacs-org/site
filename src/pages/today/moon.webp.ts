import type { APIRoute } from 'astro';
import { moonPicture } from '../../lib/today/moon-picture';

export const prerender = true;

export const GET: APIRoute = () => moonPicture(false);
