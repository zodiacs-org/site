import { buildSkyWeatherIcs, skyWeatherIcsFilename, type SkyWeatherDay } from '../../lib/today/sky-weather';

/**
 * A day of the saved-chart reading as a calendar file (FocusDeck, "Add this
 * day to my calendar"). TodayBrief loads this module with the saved-chart
 * comparison, so neither the file nor its arithmetic is in the page's first
 * script.
 */
export { buildPersonalSkyWeather } from '../../lib/today/sky-weather';

/** Saves the day's calendar file through a local blob link: no request leaves the page. */
export function saveCalendarFile(day: SkyWeatherDay): boolean {
  try {
    const href = URL.createObjectURL(new Blob([buildSkyWeatherIcs(day)], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = href;
    link.download = skyWeatherIcsFilename(day);
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    // Some browsers read the blob after click() returns; free it once the save has started.
    window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
    return true;
  } catch {
    return false;
  }
}
