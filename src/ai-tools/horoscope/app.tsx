import type { ComponentChildren, CSSProperties } from 'preact';
import { Actions, artOf, Fold, Keepsake, Nameplate, NextSteps, PanelFooter } from '../card-kit/parts';
import { hueVars, hueOf } from '../card-kit/hue';
import { capital, list, plain } from '../card-kit/words';
import { horoscopeChips } from '../card-kit/chips';
import { ThemeContext, type HostTheme } from '../card-kit/theme';
import { FollowUpContext, type FollowUp } from '../card-kit/follow-up';
import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { HoroscopeBridge, type PanelToolResult } from './bridge';
import { HOROSCOPE_PICKER_MINOR, HOROSCOPE_PICKER_REQUEST, softenMinorPanel, type HoroscopeAnswer, type HoroscopeFocus, type HoroscopePanelData, type PanelReading } from './reading';
import { UNDER_13_REFUSAL } from '../child-refusal';
import { roundToMinute } from '../minute';
import './style.css';

declare const HOROSCOPE_SIGN_TABLE: { slug: string; name: string; dates: string }[];
declare const HOROSCOPE_ICONS: Record<string, string>;

const PANEL_KEY = 'zodiacs/horoscope';
const FOCUS_LABEL: Record<HoroscopeFocus, string> = { general: 'General', love: 'Love', career: 'Career' };
const FOCUSES: HoroscopeFocus[] = ['general', 'love', 'career'];
/**
 * One-tap questions under the sign picker (0.7.2, in the listing's words from ZOD-449): each is sent to the chat as the
 * person's own message. Comparing two charts is for two adults, so until the host has settled that the reading is not
 * for someone under 18, the third asks for the Sun-sign friendship reading instead.
 */
const TRY_ASKING = ['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', 'Can my friend and I compare our charts and find something to talk about?'] as const;
const TRY_ASKING_UNDER_18 = ['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', "How do my Sun sign and my friend's get along as friends?"] as const;

type View = { mode: 'day'; date: string; focus: HoroscopeFocus } | { mode: 'week' };

/**
 * How long the sign picker waits for the host to say whether the reading is for someone under 18 (0.7.4). A host that
 * sends a sign-less result and never says leaves the twelve signs locked; after this they open, and the reading still
 * comes back softened (no love reading, no copy), since nothing has settled that it is not for someone under 18.
 */
export const PICKER_GRACE_MS = 1200;

function deviceZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}
function dateIn(zone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map((type) => parts.find((part) => part.type === type)!.value).join('-');
}
function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
const noon = (date: string) => new Date(`${date}T12:00:00.000Z`);
const utcFormat = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(noon(date));
const dayName = (date: string) => utcFormat(date, { weekday: 'long', day: 'numeric', month: 'long' });
function weekName(from: string, through: string): string {
  const fromMonth = utcFormat(from, { month: 'long' });
  const throughMonth = utcFormat(through, { month: 'long' });
  const day = (date: string) => utcFormat(date, { day: 'numeric' });
  return fromMonth === throughMonth ? `Week of ${day(from)} to ${day(through)} ${throughMonth}` : `Week of ${day(from)} ${fromMonth} to ${day(through)} ${throughMonth}`;
}
// To the nearest minute, as every Zodiacs tool shows a sky event's time (../minute.ts).
const when = (at: string, zone: string) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(roundToMinute(at));
const placeName = (zone: string) => (zone === 'UTC' || zone === 'Etc/UTC' ? 'UTC' : (zone.split('/').pop() ?? zone).replaceAll('_', ' '));
const signInfo = (slug: string) => HOROSCOPE_SIGN_TABLE.find((sign) => sign.slug === slug);

function toolAnswer(reply: PanelToolResult): { answer?: HoroscopeAnswer; error?: string } {
  let content = reply.structuredContent;
  if (!content) {
    const text = reply.content?.find(item => item.type === 'text')?.text;
    if (!text) return {};
    try { content = JSON.parse(text); } catch { return {}; }
  }
  const result = content as { ok?: boolean; tool?: string; data?: HoroscopeAnswer; error?: { message?: string } } | undefined;
  if (!result || result.tool !== 'get_horoscope') return {};
  if (result.ok) return { answer: result.data };
  return { error: result.error?.message ?? 'That reading could not be opened.' };
}

function startView(panel: HoroscopePanelData, zone: string): View {
  if (panel.requested.period === 'week') return { mode: 'week' };
  return { mode: 'day', date: panel.requested.date ?? dateIn(zone), focus: panel.requested.focus };
}

function Reading({ reading, heading, extras }: { reading: PanelReading; heading: string; extras?: HoroscopePanelData['extras'] }) {
  return <>
    <p class="when">{heading}</p>
    <div class="prose">{reading.paragraphs.map((paragraph, index) => <div key={index}>{paragraph.heading && <h3>{paragraph.heading}</h3>}<p>{plain(paragraph.text)}</p></div>)}</div>
    {extras && (extras.skyAlert || extras.preview) && <div class="day-notes">
      {extras.skyAlert && <p class="sky-alert">{plain(extras.skyAlert)}</p>}
      {extras.preview && <p class="preview">{plain(extras.preview)}</p>}
    </div>}
  </>;
}

/** The sky behind a reading, in the card's fold since 0.7.4: the note, the dated facts, the houses and how Zodiacs writes horoscopes. */
function Why({ reading, zone, note }: { reading: PanelReading; zone: string; note: string }) {
  return <>
    <p class="quiet">{note}</p>
    {reading.facts.length > 0 && <ul class="facts-list">{reading.facts.map((fact) => <li key={fact.text + fact.at}><span>{plain(fact.text)}</span><span class="quiet">{when(fact.at, zone)}</span></li>)}</ul>}
    {reading.houses.length > 0 && <ul class="houses">{reading.houses.map((house) => <li key={house}>{plain(house)}</li>)}</ul>}
    <a class="method" href="https://zodiacs.org/methodology/" target="_blank" rel="noreferrer">How we write horoscopes</a>
  </>;
}

function App() {
  const bridge = useRef<HoroscopeBridge | null>(null);
  const [receivedPanel, setPanel] = useState<HoroscopePanelData | null>(null);
  const [picking, setPicking] = useState(false);
  const [view, setView] = useState<View | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [theme, setTheme] = useState('');
  // The latest answer's next step, for the one-tap questions under the reading (0.7.4).
  const [nextStep, setNextStep] = useState<string | undefined>(undefined);
  // The picker's grace period (PICKER_GRACE_MS): started when a sign-less result arrives with the minor question unsettled.
  const [graceOver, setGraceOver] = useState(false);
  const graceTimer = useRef<ReturnType<typeof setTimeout>>();
  function startGrace() {
    clearTimeout(graceTimer.current);
    setGraceOver(false);
    graceTimer.current = setTimeout(() => setGraceOver(true), PICKER_GRACE_MS);
  }
  // A reading is usually on its way when the panel opens. Show a quiet line until it
  // arrives, and the sign picker only if nothing comes (the panel can open without a call).
  const [waiting, setWaiting] = useState(true);
  // Once the person has chosen something here, a host repeating the turn's result must not undo it.
  const touched = useRef(false);
  const pick = (value: boolean) => { touched.current = true; setPicking(value); };
  const show = (next: View) => { touched.current = true; setView(next); };

  // A panel opened for a birth date under 18 stays that way: another sign picked here asks for no love reading,
  // and the panel that comes back is softened the same way, since the sign switch carries no birth date.
  const [minor, setMinor] = useState<boolean | undefined>(undefined);
  const childRefused = useRef(false);
  const minorDisclosure = useRef<string>();
  const pendingDisclosure = useRef<{ sign: string; text: string }>();
  const pickerRequest = useRef<HoroscopePanelData['requested']>();
  // A sign-only follow-up cannot establish the opening's eligibility. Until the host
  // settles it, even a standalone picker can show only the restricted rendering.
  const panel = useMemo(() => receivedPanel && minor !== false && !receivedPanel.minor
    ? softenMinorPanel(receivedPanel) : receivedPanel, [receivedPanel, minor]);

  function accept(result: PanelToolResult, fromHost = false) {
    if (childRefused.current) return;
    const { answer, error } = toolAnswer(result);
    if (error === UNDER_13_REFUSAL) {
      childRefused.current = true;
      pickerRequest.current = undefined;
      setPanel(null);
      setView(null);
      setPicking(false);
      setBusy(false);
      setMessage(error);
      return;
    }
    const data = answer?.status === 'choose-sign' ? undefined : result._meta?.[PANEL_KEY] as HoroscopePanelData | undefined;
    const marker = result._meta?.[HOROSCOPE_PICKER_MINOR];
    if (marker === true || data?.minor) setMinor(true);
    else if (fromHost && (marker === false || (data && !touched.current))) setMinor(previous => previous ?? false);
    if (fromHost && touched.current) return;
    if (data) {
      pickerRequest.current = undefined;
      if (answer) setNextStep((answer as { nextStep?: string }).nextStep);
      const pending = pendingDisclosure.current;
      pendingDisclosure.current = undefined;
      const disclosure = answer?.disclosure ?? (pending?.sign === data.sign ? pending.text : data.disclosure);
      if (data.minor) minorDisclosure.current = disclosure;
      setPanel({ ...data, disclosure: minorDisclosure.current ?? disclosure });
      setView(startView(data, data.requested.zone ?? deviceZone()));
      setPicking(false);
      setMessage('');
      setWaiting(false);
    } else if (answer?.status === 'choose-sign' || typeof marker === 'boolean') {
      const requested = result._meta?.[HOROSCOPE_PICKER_REQUEST] as HoroscopePanelData['requested'] | undefined;
      if (answer?.status === 'choose-sign' && typeof marker !== 'boolean' && !pickerRequest.current) {
        setMinor(previous => previous === true ? true : undefined);
      }
      if (requested) pickerRequest.current = requested;
      else if (answer && !pickerRequest.current) pickerRequest.current = {
        period: answer.period, focus: answer.focus,
        ...(answer.date ? { date: answer.date } : {}),
        ...(answer.zoneSource === 'default' ? {} : { zone: answer.zone }),
      };
      setView(null);
      setPanel(null);
      setPicking(true);
      setWaiting(false);
      if (typeof marker !== 'boolean') startGrace();
    } else if (answer?.sign && answer.disclosure) {
      // ChatGPT can deliver the signed answer before or after its panel metadata.
      const { sign, disclosure } = answer;
      pendingDisclosure.current = { sign, text: disclosure };
      setNextStep((answer as { nextStep?: string }).nextStep);
      setPanel(previous => {
        if (previous?.sign !== sign) return previous;
        if (previous.minor) minorDisclosure.current = disclosure;
        return { ...previous, disclosure: minorDisclosure.current ?? disclosure };
      });
    } else if (error) {
      setMessage(error);
      setWaiting(false);
    }
  }

  useEffect(() => {
    const link = new HoroscopeBridge((result) => accept(result, true), (value) => setTheme(value === 'dark' || value === 'light' ? value : ''));
    bridge.current = link;
    link.connect();
    return () => { link.dispose(); clearTimeout(graceTimer.current); };
  }, []);

  useEffect(() => { const timer = setTimeout(() => setWaiting(false), 1500); return () => clearTimeout(timer); }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme || ''; }, [theme]);
  useEffect(() => { setStatus(''); }, [panel, view]);

  // The "Try asking" chips: what was sent, or the words to type when no host can take them.
  const [asked, setAsked] = useState('');
  const [asking, setAsking] = useState(false);
  async function ask(text: string) {
    if (asking || childRefused.current) return;
    setAsking(true); setAsked('');
    try {
      const sent = bridge.current ? await bridge.current.sendPrompt(text) : 'unavailable';
      if (sent === 'sent') { setAsked(`Sent to the chat: “${text}”`); return; }
    } catch { /* the host did not take it: offer the words instead */ }
    finally { setAsking(false); }
    if (childRefused.current) return;
    try { await navigator.clipboard.writeText(text); setAsked(`Copied. Paste it into the chat: “${text}”`); }
    catch { setAsked(`Type this in the chat: “${text}”`); }
  }

  const awaitingPicker = picking && !receivedPanel && minor === undefined;
  // Locked only for the grace period: a host that never says opens the signs after it, in the softened rendering.
  const locked = awaitingPicker && !graceOver;
  async function choose(slug: string) {
    if (childRefused.current || locked) return;
    const name = signInfo(slug)?.name ?? slug;
    if (!bridge.current?.canCall()) { setMessage(`Ask in the chat for another sign, for example “Show the ${name} horoscope”.`); return; }
    touched.current = true;
    setBusy(true); setMessage('');
    try {
      const requested = pickerRequest.current ?? panel?.requested;
      const period = view?.mode ?? requested?.period ?? 'day';
      const chosen = view?.mode === 'day' ? view.focus : requested?.focus ?? 'general';
      const focus = period === 'week' || (minor !== false && chosen === 'love') ? 'general' : chosen;
      const date = view?.mode === 'day' ? view.date : view?.mode === 'week' ? weekDate : requested?.date;
      accept(await bridge.current.callTool({
        sign: slug, period, focus, zone: requested?.zone ?? deviceZone(), ...(date ? { date } : {}),
      }));
    } catch {
      if (childRefused.current) return;
      setMessage(`That reading could not be opened here. Ask in the chat: “Show the ${name} horoscope”.`);
    } finally { setBusy(false); }
  }

  const zone = panel?.requested.zone ?? deviceZone();
  const today = dateIn(zone);
  const weekDate = panel?.requested.period === 'week' ? panel.requested.date ?? today : today;
  const showGrid = picking || !panel;
  // The host theme picks which twin of the hero art loads at once, and a one-tap question goes through this panel's host (0.7.4).
  const followUp = useRef<FollowUp>((text) => (childRefused.current || !bridge.current ? Promise.resolve('unavailable') : bridge.current.sendPrompt(text))).current;
  const provide = (children: ComponentChildren) => <ThemeContext.Provider value={theme as HostTheme}><FollowUpContext.Provider value={followUp}>{children}</FollowUpContext.Provider></ThemeContext.Provider>;

  if (childRefused.current) return provide(<main><p role="alert" class="notice">{UNDER_13_REFUSAL}</p></main>);

  if (waiting && !panel && !picking && !message) {
    return provide(<main>
      <div class="shell"><Nameplate href="https://zodiacs.org/horoscopes/"/><p role="status" class="quiet">Opening your horoscope…</p></div>
    </main>);
  }

  if (showGrid) {
    return provide(<main>
      <div class="shell">
        <Nameplate href="https://zodiacs.org/horoscopes/"/>
        <header class="card-head"><div class="card-head-text"><p class="kicker">Horoscopes</p><h1>Your horoscope</h1><p class="meta">Choose your sign. Not sure? It follows your birthday.</p></div></header>
        <nav class="grid" aria-label="Choose your Sun sign">{HOROSCOPE_SIGN_TABLE.map((sign) => <button key={sign.slug} disabled={busy || locked} aria-pressed={panel?.sign === sign.slug} onClick={() => choose(sign.slug)}>
          <img src={HOROSCOPE_ICONS[sign.slug]} alt="" width="44" height="44"/><span class="name">{sign.name}</span><span class="quiet">{plain(sign.dates)}</span>
        </button>)}</nav>
        {busy && <p role="status" class="quiet">Opening the reading…</p>}
        {message && <p role="alert" class="notice">{message}</p>}
        {panel && <button class="text" onClick={() => pick(false)}>Back to {panel.signName}</button>}
        <section class="try" aria-labelledby="try-asking">
          <h2 id="try-asking" class="try-head">Try asking…</h2>
          <div class="try-chips">{(minor === false ? TRY_ASKING : TRY_ASKING_UNDER_18).map((text) => <button key={text} type="button" class="try-chip" disabled={asking} onClick={() => ask(text)}>{text}</button>)}</div>
          <p role="status" aria-live="polite" class="try-status quiet">{asked}</p>
        </section>
      </div>
      <PanelFooter>Your choices stay on this screen. If you ask the assistant about a reading, it sees that reading.</PanelFooter>
    </main>);
  }

  const current = view ?? { mode: 'day', date: today, focus: 'general' as HoroscopeFocus };
  const days = panel.days.map((day) => day.date);
  const dayChoices = [today, addDays(today, 1)].filter((date) => days.includes(date));
  if (current.mode === 'day' && !dayChoices.includes(current.date)) dayChoices.push(current.date);
  const dayLabel = (date: string) => (date === today ? 'Today' : date === addDays(today, 1) ? 'Tomorrow' : dayName(date));
  const week = panel.weeks.find((item) => item.from <= weekDate && weekDate <= item.through);
  const weekTitle = week ? weekName(week.from, week.through) : dayName(weekDate);
  const weekTab = weekDate === today || (week && week.from <= today && today <= week.through) ? 'This week' : weekTitle;
  const reading = current.mode === 'week' ? week : panel.days.find((day) => day.date === current.date)?.focuses[current.focus];
  const heading = current.mode === 'week'
    ? `${weekTitle}, times for ${placeName(zone)}`
    : `${dayName(current.date)}, times for ${placeName(zone)}`;
  const missing = current.mode === 'day' && !reading
    ? (current.date > days[days.length - 1] ? `The reading for ${dayName(current.date)} isn't published yet. Each day's reading appears the day before.` : `The reading for ${dayName(current.date)} is no longer kept here. Recent readings are on zodiacs.org.`)
    : current.mode === 'week' ? `There's no weekly reading for ${panel.signName} for ${dayName(weekDate)}.` : '';

  const more = { label: 'More on zodiacs.org', href: `https://zodiacs.org/horoscopes/${panel.sign}/` };

  async function copy() {
    if (childRefused.current || minor === undefined || !reading || reading.status !== 'available') return;
    const label = current.mode === 'week' ? weekTitle : `${dayName(current.date)}${current.focus === 'general' ? '' : `, ${FOCUS_LABEL[current.focus]}`}`;
    const text = `${panel!.signName}: ${label}\n\n${reading.paragraphs.map((paragraph) => plain(paragraph.text)).join('\n\n')}\n\n${panel!.disclosure}\nhttps://zodiacs.org/horoscopes/${panel!.sign}/`;
    try { await navigator.clipboard.writeText(text); setStatus('Reading copied.'); }
    catch { setStatus('Copying isn’t allowed here. Select the text to copy it.'); }
  }

  // The reading's "Reading confidence NN%" label, from its own disclosure, bold in the meta line as on every forecast card (0.7.4).
  const confidence = /Reading confidence \d+%/u.exec(panel.disclosure)?.[0] ?? null;
  const available = !!reading && reading.status === 'available';
  const hasWhy = available && (reading!.facts.length > 0 || reading!.houses.length > 0);
  // Copying waits until the host has said whether the reading is for someone under 18, as before.
  const canCopy = available && minor !== undefined;

  return provide(<main>
    <article class="card horoscope" style={hueVars(hueOf(panel.sign)) as CSSProperties}>
      <Nameplate href="https://zodiacs.org/horoscopes/" front={panel.sign}/>
      <Keepsake kicker="Your horoscope" title={panel.signName} art={[{ src: artOf(panel.sign) }]} signs={[HOROSCOPE_ICONS[panel.sign]]}
        meta={<>{plain(signInfo(panel.sign)?.dates ?? '')}{confidence && <>. <strong>{confidence}</strong></>} <button class="text" onClick={() => pick(true)}>Change sign</button></>}/>
      <div class="controls">
        <div class="pills" role="group" aria-label="Day or week">
          {dayChoices.map((date) => <button key={date} aria-pressed={current.mode === 'day' && current.date === date} onClick={() => show({ mode: 'day', date, focus: current.mode === 'day' ? current.focus : 'general' })}>{dayLabel(date)}</button>)}
          <button aria-pressed={current.mode === 'week'} onClick={() => show({ mode: 'week' })}>{weekTab}</button>
        </div>
        {current.mode === 'day' && <div class="pills focus" role="group" aria-label="Focus">
          {FOCUSES.map((focus) => <button key={focus} aria-pressed={current.focus === focus} onClick={() => show({ ...current, focus })}>{FOCUS_LABEL[focus]}</button>)}
        </div>}
      </div>
      <section class="reading" aria-live="polite">
        {available
          ? <Reading reading={reading!} heading={heading} extras={current.mode === 'day' && panel.extras?.date === current.date ? panel.extras : undefined}/>
          : <p class="notice">{missing || `There's no ${current.mode === 'day' && current.focus !== 'general' ? `${current.focus} ` : ''}reading for ${panel.signName} here yet.`}</p>}
      </section>
      {available && <NextSteps chips={horoscopeChips(nextStep, minor)}/>}
      {(hasWhy || canCopy) && <Fold label="Why this reading?" hint={capital(list([hasWhy && 'the sky behind it', canCopy && 'a copy of the reading'].filter((part): part is string => !!part)))}>
        {hasWhy && <Why reading={reading!} zone={zone} note={panel.note}/>}
        {canCopy && <div class="copy-block">
          <button type="button" class="copy" onClick={copy}>Copy reading</button>
          <p role="status" class="status">{status}</p>
        </div>}
      </Fold>}
      {canCopy && <Actions primary={reading!.shareUrl ? { label: 'Share the reading', href: reading!.shareUrl } : more} secondary={reading!.shareUrl && more}/>}
      <p class="fine">{panel.disclosure}</p>
    </article>
    {message && <p role="alert" class="notice">{message}</p>}
    <PanelFooter>Your choices stay on this screen. If you ask the assistant about a reading, it sees that reading.</PanelFooter>
  </main>);
}

render(<App/>, document.getElementById('horoscopes')!);
