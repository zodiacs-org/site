import type { Visit } from './visit-chart';

export function installVisitNavigation(): void;
export function rememberVisit(visit: Visit): void;
export function visitReading(): Visit | null;
export function resumeChart(id?: string | null): boolean;
export function forgetVisit(): void;
