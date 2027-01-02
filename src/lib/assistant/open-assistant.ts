/**
 * Site-wide Guide drawer. Signed-out conversation state lives only in this
 * browser tab. Saved-chart birth inputs are used locally when houses need
 * recomputing; cloud requests contain placement lines, never birth details.
 */
import './assistant.css';
import { houseOf, wholeSignCusps } from '../engine/houses';
import { normalizeLocale as normalizeSiteLocale, type ReleasedLocale as Locale } from '../i18n/core';
import { PROFILE_KEY, type SavedChart } from '../profile/schema';
import { repairLegacyPolarChart } from '../profile/polar-repair';
import { profileAccessAllowed } from '../account-v2/profile-access-reader';
import {
  ACCOUNT_V2_LOCAL_OWNER_KEY,
  ACCOUNT_V2_STORAGE_PREFIX,
  isAccountV2Id,
} from '../account-v2/storage-identity';
import { degreeInSign, signForLongitude, signName } from '../signs';
import { dismissModalLayers, popLayer, pushLayer } from '../overlay-stack';
import { pageLevel } from '../level';
import type { BodyPosition } from '../engine/types';
import {
  MY_SIGN_COPY, asksAboutMySign, followUpsFor, guideWelcome, skyGreeting, waitLinks, withMySign,
} from './guide-conversation';
import { SIGN_SLUGS, readMySign, rememberMySign, type SignSlug } from '../my-sign';

export type AssistantLocale = Locale;

type GuideAuthor = 'user' | 'guide';

interface GuideGeneration {
  modelId: string;
  promptVersion: string;
  policyVersion: string;
  protocolSchema: 'zodiacs.guide.conversation.draft.v1';
  generatedAt: string;
}

interface GuideMessage {
  messageId: string;
  turnId: string;
  sequence: number;
  author: GuideAuthor;
  content: string;
  contextRevision: number;
  createdAt: string;
  generation: GuideGeneration | null;
}

interface StoredBody {
  body: string;
  lon: number;
  retrograde: boolean;
}

interface StoredChart {
  id: string;
  name: string;
  accountRevision: number;
  updatedAt: string;
  birth: {
    date: string;
    time: string | null;
    timeKnown: boolean;
    place: { lat: number; lon: number; tz: string } | null;
  };
  summary: {
    houseSystem: 'whole' | 'placidus';
    engineVersion: string;
    bodies: StoredBody[];
    angles: { asc: number; mc: number } | null;
    /** The chart's UTC instant, as saved. */
    utcISO: string | null;
  };
}

interface GuideSession {
  version: 1;
  authBoundary: string;
  localDate: string;
  timeZone: string;
  conversationId: string;
  localOwnerId: string;
  dailySessionId: string;
  disclosureId: string;
  consentPolicyVersion: string;
  cloudConsentGranted: boolean;
  revision: number;
  contextRevision: number;
  contextEpoch: number;
  nextSequence: number;
  modelHistoryStartSequence: number;
  lastPageSourceId: string | null;
  removedPageSourceIds: string[];
  todaySkyRemoved: boolean;
  messages: GuideMessage[];
}

interface PageInfo {
  sourceId: string;
  title: string;
  facts: string;
}

interface GuideContextSource {
  sourceId: string;
  kind: 'owner_chart' | 'site_page' | 'today_sky';
  sourceRevision: number;
  title: string;
  facts: string;
  subject: {
    boundary: 'root_user' | 'public_reference';
    subjectId: string;
    subjectName: string | null;
    subjectIsUser: boolean;
  };
  containsThirdPartyData: false;
  persistence: 'local_only';
  contentDigest: string;
}

interface Copy {
  title: string;
  open: string;
  close: string;
  clear: string;
  intro: string;
  log: string;
  input: string;
  placeholder: string;
  send: string;
  stop: string;
  retry: string;
  newline: string;
  context: string;
  pageSource: string;
  addPage: string;
  removeSource: string;
  chartOn: string;
  chartOff: string;
  skyOn: string;
  skyOff: string;
  chartReading: string;
  thinking: string;
  stopped: string;
  complete: string;
  empty: string;
  unavailable: string;
  disabled: string;
  rateLimited: string;
  user: string;
  assistant: string;
  privacy: string;
  cloudTitle: string;
  cloudBody: string;
  cloudConfirm: string;
  cloudCancel: string;
  /** One plain line shown first; the full cloudBody sits behind cloudDetails. */
  cloudSummary: string;
  cloudDetails: string;
  /** Shown under a failed answer, with two places to go while Guide is down. */
  waitHelp: string;
  waitHoroscope: string;
  waitChart: string;
  privacyLink: string;
  more: string;
  followUp: string;
  /** consentBody for a chart without a birth time. */
  sources: string;
  contextUpdated: string;
}

const COPY: Record<AssistantLocale, Copy> = {
  en: {
    title: 'Guide', open: 'Open Guide', close: 'Close Guide', clear: "Clear today's conversation",
    intro: 'Ask about this page, astrology, or your birth chart.',
    log: 'Guide conversation',
    input: 'Your question', placeholder: 'What would you like help with?', send: 'Send', stop: 'Stop', retry: 'Retry',
    newline: 'Shift + Enter for a new line', context: 'Visible sources', pageSource: 'This page',
    addPage: 'Use this page', removeSource: 'Remove source', chartOn: 'Using my chart', chartOff: 'Use my chart',
    skyOn: "Using today's sky", skyOff: "Use today's sky",
    chartReading: 'Reading the placements in your saved chart…', thinking: 'Guide is thinking…',
    stopped: 'Stopped.', complete: 'Answer complete.', empty: 'Write a question first.',
    unavailable: 'Guide is temporarily unavailable. Please try again later.',
    disabled: 'Guide is resting right now. The rest of Zodiacs.org still works.',
    rateLimited: 'Guide is busy or has reached a fair-use limit. Wait a minute; if it continues, come back tomorrow.',
    user: 'You', assistant: 'Guide',
    privacy: "Guide can be wrong.",
    cloudTitle: 'Before Guide answers',
    cloudBody: "Guide sends the questions you type, recent Guide messages, and enabled public page or sky context to our cloud service. It does not automatically attach your saved birth chart or personal chart placements. Avoid entering private birth details in Guide. Guide sends your question, recent Guide messages, and the visible sources above to Anthropic for an input safety check and to generate a draft reply. It then sends that generated draft reply back to Anthropic for a second safety check before showing it. This web Guide conversation stays only in this browser session, is not synced to your account, and is not stored as text by Zodiacs.org. Under Anthropic's standard API policy, submitted inputs and generated outputs are deleted within 30 days, except when longer retention is required by law or to enforce its usage policy.",
    cloudConfirm: "Continue", cloudCancel: "Not now",
    cloudSummary: "Your questions go to Anthropic, the AI company that writes and safety-checks Guide's answers. Zodiacs.org doesn't save them, and the conversation stays in this tab. Leave out private birth details.",
    cloudDetails: "Details",
    waitHelp: "Your question is back in the box, so you can send it again later. While you wait:",
    waitHoroscope: "Today's horoscopes", waitChart: "Your birth chart",
    privacyLink: "Privacy", more: "More", followUp: "Ask next",
    sources: 'From this site:',
    contextUpdated: 'Source removed. Earlier messages remain visible, but Guide will not use them in future answers.',
  },
  es: {
    title: 'Guide', open: 'Abrir Guide', close: 'Cerrar Guide', clear: 'Borrar la conversación de hoy',
    intro: 'Pregunta sobre esta página, astrología o tu carta natal.',
    log: 'Conversación con Guide',
    input: 'Tu pregunta', placeholder: '¿En qué te puedo ayudar?', send: 'Enviar', stop: 'Detener', retry: 'Reintentar',
    newline: 'Mayús + Intro para una línea nueva', context: 'Fuentes visibles', pageSource: 'Esta página',
    addPage: 'Usar esta página', removeSource: 'Quitar fuente', chartOn: 'Usando mi carta', chartOff: 'Usar mi carta',
    skyOn: 'Usando el cielo de hoy', skyOff: 'Usar el cielo de hoy',
    chartReading: 'Leyendo las posiciones de tu carta guardada…', thinking: 'Guide está pensando…',
    stopped: 'Detenido.', complete: 'Respuesta completa.', empty: 'Escribe una pregunta primero.',
    unavailable: 'Guide no está disponible temporalmente. Inténtalo de nuevo más tarde.',
    disabled: 'Guide está descansando ahora. El resto de Zodiacs.org sigue funcionando.',
    rateLimited: 'Guide está ocupado o alcanzó un límite de uso justo. Espera un minuto; si continúa, vuelve mañana.', user: 'Tú', assistant: 'Guide',
    privacy: "Guide puede equivocarse.",
    cloudTitle: 'Antes de que Guide responda',
    cloudBody: "Guide envía las preguntas que escribes, los mensajes recientes de Guide y el contexto público activado de la página o del cielo a nuestro servicio en la nube. No adjunta automáticamente tu carta natal guardada ni tus posiciones personales. Evita introducir datos de nacimiento privados en Guide. Guide envía tu pregunta, los mensajes recientes y las fuentes visibles a Anthropic para una revisión de seguridad de la entrada y para generar un borrador de respuesta. Después envía ese borrador de respuesta generado de nuevo a Anthropic para una segunda revisión de seguridad antes de mostrártelo. Esta conversación web permanece solo en esta sesión del navegador, no se sincroniza con tu cuenta y Zodiacs.org no almacena su texto. Según la política estándar de la API de Anthropic, las entradas enviadas y las respuestas generadas se eliminan en un plazo de 30 días, salvo que la ley o la aplicación de su política de uso exijan conservarlas más tiempo.",
    cloudConfirm: "Continuar", cloudCancel: "Ahora no",
    cloudSummary: "Tus preguntas van a Anthropic, la empresa de IA que redacta y revisa las respuestas de Guide. Zodiacs.org no las guarda, y la conversación se queda en esta pestaña. No escribas datos de nacimiento privados.",
    cloudDetails: "Detalles",
    waitHelp: "Tu pregunta sigue en el cuadro, así que puedes enviarla más tarde. Mientras tanto:",
    waitHoroscope: "Horóscopos de hoy", waitChart: "Tu carta natal",
    privacyLink: "Privacidad", more: "Más", followUp: "Pregunta después",
    sources: 'De este sitio:',
    contextUpdated: 'Fuente eliminada. Los mensajes anteriores siguen visibles, pero Guide no los usará en respuestas futuras.',
  },
  pt: {
    title: 'Guide', open: 'Abrir Guide', close: 'Fechar Guide', clear: 'Limpar a conversa de hoje',
    intro: 'Pergunte sobre esta página, astrologia ou seu mapa natal.',
    log: 'Conversa com o Guide',
    input: 'Sua pergunta', placeholder: 'Como posso ajudar?', send: 'Enviar', stop: 'Parar', retry: 'Tentar de novo',
    newline: 'Shift + Enter para uma nova linha', context: 'Fontes visíveis', pageSource: 'Esta página',
    addPage: 'Usar esta página', removeSource: 'Remover fonte', chartOn: 'Usando meu mapa', chartOff: 'Usar meu mapa',
    skyOn: 'Usando o céu de hoje', skyOff: 'Usar o céu de hoje',
    chartReading: 'Lendo as posições do seu mapa salvo…', thinking: 'Guide está pensando…',
    stopped: 'Interrompido.', complete: 'Resposta concluída.', empty: 'Escreva uma pergunta primeiro.',
    unavailable: 'O Guide está temporariamente indisponível. Tente novamente mais tarde.',
    disabled: 'O Guide está descansando agora. O restante do Zodiacs.org continua funcionando.',
    rateLimited: 'O Guide está ocupado ou atingiu um limite de uso justo. Espere um minuto; se continuar, volte amanhã.', user: 'Você', assistant: 'Guide',
    privacy: "O Guide pode errar.",
    cloudTitle: 'Antes de o Guide responder',
    cloudBody: "O Guide envia as perguntas que você digita, as mensagens recentes do Guide e o contexto público ativado da página ou do céu ao nosso serviço na nuvem. Ele não anexa automaticamente seu mapa natal salvo nem suas posições pessoais. Evite inserir dados de nascimento privados no Guide. O Guide envia sua pergunta, as mensagens recentes e as fontes visíveis à Anthropic para uma verificação de segurança da entrada e para gerar um rascunho de resposta. Depois, envia esse rascunho de resposta gerado de volta à Anthropic para uma segunda verificação de segurança antes de mostrá-lo. Esta conversa do Guide na web fica apenas nesta sessão do navegador, não é sincronizada com sua conta e não é armazenada como texto pelo Zodiacs.org. Pela política padrão da API da Anthropic, as entradas enviadas e as respostas geradas são excluídas em até 30 dias, exceto quando a lei ou a aplicação da política de uso exigir retenção por mais tempo.",
    cloudConfirm: "Continuar", cloudCancel: "Agora não",
    cloudSummary: "Suas perguntas vão para a Anthropic, a empresa de IA que escreve e verifica as respostas do Guide. O Zodiacs.org não as guarda, e a conversa fica nesta aba. Não escreva dados de nascimento privados.",
    cloudDetails: "Detalhes",
    waitHelp: "Sua pergunta voltou para a caixa, então você pode enviá-la mais tarde. Enquanto isso:",
    waitHoroscope: "Horóscopos de hoje", waitChart: "Seu mapa astral",
    privacyLink: "Privacidade", more: "Mais", followUp: "Pergunte em seguida",
    sources: 'Deste site:',
    contextUpdated: 'Fonte removida. As mensagens anteriores continuam visíveis, mas o Guide não as usará nas próximas respostas.',
  },
  fr: {
    title: 'Guide', open: 'Ouvrir Guide', close: 'Fermer Guide', clear: 'Effacer la conversation du jour',
    intro: 'Pose une question sur cette page, l’astrologie ou ton thème natal.',
    log: 'Conversation avec Guide',
    input: 'Ta question', placeholder: 'Comment puis-je aider ?', send: 'Envoyer', stop: 'Arrêter', retry: 'Réessayer',
    newline: 'Maj + Entrée pour aller à la ligne', context: 'Sources visibles', pageSource: 'Cette page',
    addPage: 'Utiliser cette page', removeSource: 'Retirer la source', chartOn: 'Avec mon thème', chartOff: 'Utiliser mon thème',
    skyOn: 'Avec le ciel du jour', skyOff: 'Utiliser le ciel du jour',
    chartReading: 'Lecture des positions de ton thème enregistré…', thinking: 'Guide réfléchit…',
    stopped: 'Interrompu.', complete: 'Réponse terminée.', empty: 'Écris d’abord une question.',
    unavailable: 'Guide est temporairement indisponible. Réessaie plus tard.',
    disabled: 'Guide se repose pour le moment. Le reste de Zodiacs.org fonctionne toujours.',
    rateLimited: 'Guide est occupé ou a atteint une limite d’utilisation équitable. Attends une minute ; si cela continue, reviens demain.', user: 'Toi', assistant: 'Guide',
    privacy: "Guide peut se tromper.",
    cloudTitle: 'Avant la réponse de Guide',
    cloudBody: "Guide envoie les questions que vous saisissez, les messages récents de Guide et le contexte public activé de la page ou du ciel à notre service cloud. Il ne joint pas automatiquement votre thème natal enregistré ni vos positions personnelles. Évitez de saisir des données de naissance privées dans Guide. Guide envoie ta question, les messages récents et les sources visibles à Anthropic pour un contrôle de sécurité de l’entrée et pour produire un brouillon de réponse. Guide renvoie ensuite ce brouillon de réponse généré à Anthropic pour un second contrôle de sécurité avant de te l’afficher. Cette conversation Guide web reste uniquement dans cette session du navigateur, n’est pas synchronisée avec ton compte et n’est pas stockée sous forme de texte par Zodiacs.org. Selon la politique standard de l’API d’Anthropic, les contenus envoyés et les réponses générées sont supprimés sous 30 jours, sauf si la loi ou l’application de sa politique d’utilisation exige une conservation plus longue.",
    cloudConfirm: "Continuer", cloudCancel: "Pas maintenant",
    cloudSummary: "Tes questions sont envoyées à Anthropic, l’entreprise d’IA qui rédige et vérifie les réponses de Guide. Zodiacs.org ne les garde pas, et la conversation reste dans cet onglet. N’écris pas de données de naissance privées.",
    cloudDetails: "Détails",
    waitHelp: "Ta question est toujours dans la zone de saisie, tu pourras la renvoyer plus tard. En attendant :",
    waitHoroscope: "Le ciel du jour", waitChart: "Ton thème natal",
    privacyLink: "Confidentialité", more: "Plus", followUp: "Ensuite",
    sources: 'Depuis ce site :',
    contextUpdated: 'Source retirée. Les anciens messages restent visibles, mais Guide ne les utilisera plus dans ses réponses.',
  },
  it: {
    title: 'Guide', open: 'Apri Guide', close: 'Chiudi Guide', clear: 'Cancella la conversazione di oggi',
    intro: 'Chiedi di questa pagina, astrologia o il tuo tema natale.',
    log: 'Conversazione con Guide',
    input: 'La tua domanda', placeholder: 'Come posso aiutarti?', send: 'Invia', stop: 'Interrompi', retry: 'Riprova',
    newline: 'Maiusc + Invio per andare a capo', context: 'Fonti visibili', pageSource: 'Questa pagina',
    addPage: 'Usa questa pagina', removeSource: 'Rimuovi fonte', chartOn: 'Con il mio tema', chartOff: 'Usa il mio tema',
    skyOn: 'Con il cielo di oggi', skyOff: 'Usa il cielo di oggi',
    chartReading: 'Lettura delle posizioni nel tuo tema salvato…', thinking: 'Guide sta pensando…',
    stopped: 'Interrotto.', complete: 'Risposta completata.', empty: 'Prima scrivi una domanda.',
    unavailable: 'Guide non è disponibile temporaneamente. Riprova più tardi.',
    disabled: 'Guide sta riposando. Il resto di Zodiacs.org continua a funzionare.',
    rateLimited: 'Guide è occupato o ha raggiunto un limite di utilizzo equo. Aspetta un minuto; se continua, torna domani.', user: 'Tu', assistant: 'Guide',
    privacy: "Guide può sbagliare.",
    cloudTitle: 'Prima che Guide risponda',
    cloudBody: "Guide invia le domande che scrivi, i messaggi recenti di Guide e il contesto pubblico attivato della pagina o del cielo al nostro servizio cloud. Non allega automaticamente il tema natale salvato o le tue posizioni personali. Evita di inserire dati di nascita privati in Guide. Guide invia la tua domanda, i messaggi recenti e le fonti visibili a Anthropic per un controllo di sicurezza dell’input e per generare una bozza di risposta. Poi invia di nuovo a Anthropic la bozza di risposta generata per un secondo controllo di sicurezza prima di mostrartela. Questa conversazione web con Guide resta soltanto in questa sessione del browser, non viene sincronizzata con il tuo account e non viene archiviata come testo da Zodiacs.org. Secondo la politica standard dell’API di Anthropic, i contenuti inviati e le risposte generate vengono eliminati entro 30 giorni, salvo quando la legge o l’applicazione della sua politica d’uso richiedono una conservazione più lunga.",
    cloudConfirm: "Continua", cloudCancel: "Non ora",
    cloudSummary: "Le tue domande vanno ad Anthropic, l’azienda di IA che scrive e controlla le risposte di Guide. Zodiacs.org non le conserva, e la conversazione resta in questa scheda. Non scrivere dati di nascita privati.",
    cloudDetails: "Dettagli",
    waitHelp: "La tua domanda è ancora nella casella, così puoi inviarla più tardi. Nel frattempo:",
    waitHoroscope: "Il cielo di oggi", waitChart: "Il tuo tema natale",
    privacyLink: "Privacy", more: "Altro", followUp: "Chiedi ancora",
    sources: 'Da questo sito:',
    contextUpdated: 'Fonte rimossa. I messaggi precedenti restano visibili, ma Guide non li userà nelle risposte future.',
  },
};

const MAX_INPUT = 2_400;
const MAX_MESSAGES = 12;
const MAX_CHART_CONTEXT = 3_500;
const SESSION_KEY = 'zodiacs.guide.daily-session.v1';
const AUTH_BOUNDARY_KEY = 'zodiacs.guide.auth-boundary.v1';
const CONSENT_POLICY_VERSION = 'guide-cloud-processing-2026-10-20.1';
const STYLESHEET_HREF = '/assets/assistant-drawer.css?v=icon-guide-5';
const GUIDE_AVATAR_SRC = '/assets/guide-avatar.webp';
const STREAM_SCHEMA = 'zodiacs.guide.stream-event.draft.v1';
const GUIDE_LINK_PATHS = new Set([
  '/ask/',
  '/birth-chart/',
  '/moon-sign/',
  '/methodology/',
  '/transits/',
  '/compatibility/',
  '/learn/',
  '/horoscopes/',
  '/profile/',
]);
let stylesheetPromise: Promise<void> | null = null;

let root: HTMLDivElement | null = null;
let panel: HTMLDivElement | null = null;
let title: HTMLHeadingElement | null = null;
let closeButton: HTMLButtonElement | null = null;
let clearButton: HTMLButtonElement | null = null;
let expandButton: HTMLButtonElement | null = null;
let intro: HTMLParagraphElement | null = null;
let sourcesRegion: HTMLDivElement | null = null;
let pageSourceChip: HTMLDivElement | null = null;
let pageSourceText: HTMLSpanElement | null = null;
let pageSourceRemove: HTMLButtonElement | null = null;
let pageSourceAdd: HTMLButtonElement | null = null;
let transcript: HTMLDivElement | null = null;
let status: HTMLParagraphElement | null = null;
let form: HTMLFormElement | null = null;
let textarea: HTMLTextAreaElement | null = null;
let sendButton: HTMLButtonElement | null = null;
let stopButton: HTMLButtonElement | null = null;
let retryButton: HTMLButtonElement | null = null;
let chartButton: HTMLButtonElement | null = null;
let skyButton: HTMLButtonElement | null = null;
let newlineHint: HTMLSpanElement | null = null;
let privacy: HTMLParagraphElement | null = null;
let moreButton: HTMLButtonElement | null = null;
let moreMenu: HTMLDivElement | null = null;
let menuClearButton: HTMLButtonElement | null = null;
let launcher: HTMLButtonElement | null = null;
let opener: HTMLElement | null = null;
let activeRequest: AbortController | null = null;
let locale: AssistantLocale = 'en';
let session: GuideSession | null = null;
let currentPage: PageInfo | null = null;
let savedChart: StoredChart | null = null;
let chartEnabled = false;
let chartConsented = false;
let chartSourceId: string | null = null;
let chartSummaryPromise: Promise<string | null> | null = null;
let profileAccessGeneration = 0;
let interactionPending = false;
let hasUserOpened = false;
let pendingRetry: PendingTurn | null = null;
let authFencePromise: Promise<void> | null = null;
let authFenceCleanup: (() => void) | null = null;
let authFenceVersion = 0;

interface PendingTurn {
  body: Record<string, unknown>;
  question: string;
  requestHistory: GuideMessage[];
  userMessage: GuideMessage;
  turnId: string;
  attemptId: string;
  userArticle: HTMLElement;
  assistantArticle: HTMLElement;
  assistantBody: HTMLElement;
  chartAuthority: StoredChart | null;
}

class AssistantFailure extends Error {
  constructor(public code: string, public retryable = false, public accepted = false) {
    super(code);
  }
}

const currentCopy = () => COPY[locale];

function createGuideAvatar(className: string, size: number): HTMLImageElement {
  const image = document.createElement('img');
  image.className = `zguide-avatar ${className}`;
  image.src = GUIDE_AVATAR_SRC;
  image.alt = '';
  image.width = size;
  image.height = size;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.draggable = false;
  image.setAttribute('aria-hidden', 'true');
  image.setAttribute('fetchpriority', 'low');
  return image;
}

function ensureStylesheet(): Promise<void> {
  if (stylesheetPromise) return stylesheetPromise;
  const existing = document.querySelector<HTMLLinkElement>(`link[href="${STYLESHEET_HREF}"]`);
  const link = existing ?? document.createElement('link');
  if (!existing) {
    link.rel = 'stylesheet';
    link.href = STYLESHEET_HREF;
    link.dataset.assistantStyles = '';
  }
  stylesheetPromise = new Promise((resolve) => {
    if (link.sheet) return resolve();
    link.addEventListener('load', () => resolve(), { once: true });
    link.addEventListener('error', () => resolve(), { once: true });
  });
  if (!existing) document.head.appendChild(link);
  return stylesheetPromise;
}

function normalizeLocale(value?: string): AssistantLocale {
  return normalizeSiteLocale(value ?? document.documentElement.lang);
}

function track(name: string): void {
  (window as unknown as { zodiacsAnalytics?: { track?: (event: string) => void } })
    .zodiacsAnalytics?.track?.(name);
}

function uuid(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function localDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function localTimeZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

export function guideDayAnchorMatches(
  storedDate: string,
  storedTimeZone: string,
  currentDate: string,
  currentTimeZone: string,
): boolean {
  return storedDate === currentDate && storedTimeZone === currentTimeZone;
}

function safeSessionGet(key: string): string | null {
  try { return sessionStorage.getItem(key); } catch { return null; }
}

function safeSessionSet(key: string, value: string): boolean {
  try { sessionStorage.setItem(key, value); return true; } catch { return false; }
}

function rememberedAuthBoundary(): string {
  const value = safeSessionGet(AUTH_BOUNDARY_KEY);
  return value && /^(?:signed_out|account:[0-9a-f-]{36}|blocked:[0-9a-f-]{36})$/u.test(value)
    ? value
    : 'signed_out';
}

function isGuideMessage(value: unknown): value is GuideMessage {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const message = value as Partial<GuideMessage>;
  return typeof message.messageId === 'string'
    && typeof message.turnId === 'string'
    && Number.isSafeInteger(message.sequence)
    && (message.author === 'user' || message.author === 'guide')
    && typeof message.content === 'string'
    && typeof message.contextRevision === 'number'
    && typeof message.createdAt === 'string';
}

function createSession(): GuideSession {
  return {
    version: 1,
    authBoundary: rememberedAuthBoundary(),
    localDate: localDate(),
    timeZone: localTimeZone(),
    conversationId: uuid(),
    localOwnerId: uuid(),
    dailySessionId: uuid(),
    disclosureId: uuid(),
    consentPolicyVersion: CONSENT_POLICY_VERSION,
    cloudConsentGranted: false,
    revision: 0,
    contextRevision: 0,
    contextEpoch: 0,
    nextSequence: 1,
    modelHistoryStartSequence: 1,
    lastPageSourceId: null,
    removedPageSourceIds: [],
    todaySkyRemoved: false,
    messages: [],
  };
}

function parseSession(raw: string | null): GuideSession | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<GuideSession>;
    if (value.version !== 1 || value.consentPolicyVersion !== CONSENT_POLICY_VERSION || value.authBoundary !== rememberedAuthBoundary()
      || value.localDate !== localDate() || value.timeZone !== localTimeZone()
      || typeof value.conversationId !== 'string' || typeof value.localOwnerId !== 'string'
      || typeof value.dailySessionId !== 'string' || typeof value.disclosureId !== 'string'
      || !Number.isSafeInteger(value.revision) || !Number.isSafeInteger(value.contextRevision)
      || !Number.isSafeInteger(value.contextEpoch) || !Number.isSafeInteger(value.nextSequence)
      || !Number.isSafeInteger(value.modelHistoryStartSequence) || !Array.isArray(value.messages)
      || !value.messages.every(isGuideMessage) || !Array.isArray(value.removedPageSourceIds)) return null;
    return {
      ...value,
      consentPolicyVersion: CONSENT_POLICY_VERSION,
      cloudConsentGranted: value.consentPolicyVersion === CONSENT_POLICY_VERSION
        && value.cloudConsentGranted === true,
      messages: value.messages.slice(-MAX_MESSAGES),
      removedPageSourceIds: value.removedPageSourceIds.filter((id): id is string => typeof id === 'string').slice(-20),
      todaySkyRemoved: value.todaySkyRemoved === true,
    } as GuideSession;
  } catch {
    return null;
  }
}

function saveSession(): void {
  if (!session) return;
  let serialized = JSON.stringify(session);
  while (new TextEncoder().encode(serialized).byteLength > 48_000 && session.messages.length > 2) {
    session.messages = session.messages.slice(2);
    serialized = JSON.stringify(session);
  }
  safeSessionSet(SESSION_KEY, serialized);
}

function getSession(): GuideSession {
  session ??= parseSession(safeSessionGet(SESSION_KEY)) ?? createSession();
  saveSession();
  return session;
}

export const PAGE_CATALOG = {
  guide: { title: 'Guide', facts: 'The current page is the canonical Guide home at /ask/.' },
  'birth-chart': { title: 'Birth chart', facts: 'The current page is part of the Zodiacs.org birth-chart calculator.' },
  'moon-sign': { title: 'Moon sign', facts: 'The current page is the canonical Zodiacs.org Moon-sign calculator and explanation at /moon-sign/.' },
  'astrology-method': { title: 'Astrology method', facts: 'The current page explains how Zodiacs.org separates astronomical calculation from astrological interpretation.' },
  transits: { title: 'Transits', facts: 'The current page is part of the Zodiacs.org current-sky and transit tools.' },
  compatibility: { title: 'Compatibility', facts: 'The current page is part of the Zodiacs.org chart-comparison and compatibility guides.' },
  learn: { title: 'Learn astrology', facts: 'The current page is part of the Zodiacs.org Learn astrology reference.' },
  horoscopes: { title: 'Horoscopes and Today', facts: 'The current page is part of the dated Zodiacs.org horoscope or Today editions.' },
  // The id stays `account`: the server picks its curated facts by `page:account`.
  account: { title: 'Your saved chart page', facts: 'The current page is the visitor’s saved chart page at /profile/.' },
} as const;

type PageCatalogId = keyof typeof PAGE_CATALOG;

export function approvedPageId(pathname: string): PageCatalogId | null {
  const path = pathname.replace(/^\/(?:es|pt|fr|it|ru)(?=\/|$)/, '') || '/';
  if (path === '/ask/' || path === '/ask') return 'guide';
  if (/^\/moon-sign(?:\/|$)/.test(path)) return 'moon-sign';
  if (/^\/(?:birth-chart|rising-sign|solar-return|saturn-return|baby-zodiac)(?:\/|$)/.test(path)) return 'birth-chart';
  if (/^\/methodology(?:\/|$)/.test(path)) return 'astrology-method';
  if (/^\/(?:transits|events|moon-phase|full-moon-calendar|eclipses|retrogrades|mercury-retrograde)(?:\/|$)/.test(path)) return 'transits';
  if (/^\/compatibility(?:\/|$)/.test(path)) return 'compatibility';
  if (/^\/learn(?:\/|$)/.test(path)) return 'learn';
  if (/^\/(?:horoscopes|today)(?:\/|$)/.test(path)) return 'horoscopes';
  if (/^\/(?:profile|account)(?:\/|$)/.test(path)) return 'account';
  return null;
}

function pageInfo(): PageInfo | null {
  // Only the pathname selects a fixed public catalog entry. Queries,
  // referrers, DOM text, and document titles are never read into context.
  const id = approvedPageId(location.pathname);
  if (!id) return null;
  const approved = PAGE_CATALOG[id];
  return { sourceId: `page:${id}`, title: approved.title, facts: approved.facts };
}

function clearPendingRetry(): void {
  pendingRetry = null;
  if (retryButton) retryButton.hidden = true;
}

function invalidateContext(cutOffHistory: boolean, renewCloudConsent = false): void {
  const state = getSession();
  state.revision += 1;
  state.contextRevision += 1;
  state.contextEpoch += 1;
  if (cutOffHistory) state.modelHistoryStartSequence = state.nextSequence;
  if (renewCloudConsent) state.cloudConsentGranted = false;
  clearPendingRetry();
  saveSession();
}

function syncPageBoundary(): void {
  currentPage = pageInfo();
  const state = getSession();
  if (!currentPage) {
    if (state.lastPageSourceId !== null) {
      state.lastPageSourceId = null;
      invalidateContext(true);
    }
    syncSourceControls();
    return;
  }
  if (state.lastPageSourceId === null) {
    state.lastPageSourceId = currentPage.sourceId;
    invalidateContext(false);
  } else if (state.lastPageSourceId !== currentPage.sourceId) {
    state.lastPageSourceId = currentPage.sourceId;
    invalidateContext(true, true);
  }
  syncSourceControls();
}

function pageSourceEnabled(): boolean {
  const state = getSession();
  return Boolean(currentPage && !state.removedPageSourceIds.includes(currentPage.sourceId));
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`).join(',')}}`;
}

async function sha256Hex(value: string): Promise<string> {
  if (!crypto.subtle) throw new AssistantFailure('unavailable');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function localSource(candidate: Omit<GuideContextSource, 'contentDigest'>): Promise<GuideContextSource> {
  const contentDigest = await sha256Hex(canonicalJson({
    domain: 'zodiacs.guide.source-content.draft.v1',
    kind: candidate.kind,
    sourceId: candidate.sourceId,
    sourceRevision: candidate.sourceRevision,
    title: candidate.title,
    facts: candidate.facts,
    subject: candidate.subject,
    containsThirdPartyData: candidate.containsThirdPartyData,
  }));
  return { ...candidate, contentDigest };
}

function sourceScope(source: GuideContextSource | null) {
  return source === null ? null : {
    kind: source.kind,
    sourceId: source.sourceId,
    sourceRevision: source.sourceRevision,
    contentDigest: source.contentDigest,
    subject: {
      boundary: source.subject.boundary,
      subjectId: source.subject.subjectId,
      subjectIsUser: source.subject.subjectIsUser,
    },
  };
}

async function contextScopeDigest(
  history: GuideMessage[],
  ownerChart: GuideContextSource | null,
  todaySky: GuideContextSource | null,
  attachments: GuideContextSource[],
): Promise<string> {
  const state = getSession();
  const historyProjection = await Promise.all(history.map(async (message) => ({
    sequence: message.sequence,
    messageId: message.messageId,
    author: message.author,
    contentDigest: await sha256Hex(message.content),
  })));
  return sha256Hex(canonicalJson({
    domain: 'zodiacs.guide.context-scope.draft.v1',
    conversationId: state.conversationId,
    contextEpoch: state.contextEpoch,
    modelHistoryStartSequence: state.modelHistoryStartSequence,
    history: historyProjection,
    base: [
      { slot: 'owner_chart', state: ownerChart ? 'active' : 'unavailable', source: sourceScope(ownerChart) },
      { slot: 'today_sky', state: todaySky ? 'active' : 'unavailable', source: sourceScope(todaySky) },
    ],
    attachments: attachments.map(sourceScope),
  }));
}

function finiteLongitude(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value < 360;
}

function parseStoredChart(value: unknown): StoredChart | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  // Match the profile reader's guarded local repair before projecting the
  // placement-only context. Account selection and attestation stay unchanged.
  const candidate = repairLegacyPolarChart(value as SavedChart) as unknown as Record<string, unknown>;
  const rawBirth = candidate.birth;
  const rawSummary = candidate.summary;
  if (!rawBirth || typeof rawBirth !== 'object' || Array.isArray(rawBirth)) return null;
  if (!rawSummary || typeof rawSummary !== 'object' || Array.isArray(rawSummary)) return null;
  const birth = rawBirth as Record<string, unknown>;
  const summary = rawSummary as Record<string, unknown>;
  const bodies = Array.isArray(summary.bodies) ? summary.bodies.flatMap((body): StoredBody[] => {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return [];
    const record = body as Record<string, unknown>;
    if (typeof record.body !== 'string' || !record.body.trim() || !finiteLongitude(record.lon)) return [];
    return [{ body: record.body.trim(), lon: record.lon, retrograde: record.retrograde === true }];
  }) : [];
  if (!bodies.length) return null;
  let angles: StoredChart['summary']['angles'] = null;
  if (summary.angles && typeof summary.angles === 'object' && !Array.isArray(summary.angles)) {
    const value = summary.angles as Record<string, unknown>;
    if (finiteLongitude(value.asc) && finiteLongitude(value.mc)) angles = { asc: value.asc, mc: value.mc };
  }
  let place: StoredChart['birth']['place'] = null;
  if (birth.place && typeof birth.place === 'object' && !Array.isArray(birth.place)) {
    const value = birth.place as Record<string, unknown>;
    if (typeof value.lat === 'number' && Number.isFinite(value.lat)
      && typeof value.lon === 'number' && Number.isFinite(value.lon)
      && typeof value.tz === 'string' && value.tz.trim()) {
      place = { lat: value.lat, lon: value.lon, tz: value.tz };
    }
  }
  return {
    id: typeof candidate.id === 'string' ? candidate.id : '',
    name: typeof candidate.name === 'string' ? candidate.name : '',
    accountRevision: -1,
    updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : '',
    birth: {
      date: typeof birth.date === 'string' ? birth.date : '',
      time: typeof birth.time === 'string' ? birth.time : null,
      timeKnown: birth.timeKnown === true,
      place,
    },
    summary: {
      houseSystem: summary.houseSystem === 'placidus' ? 'placidus' : 'whole',
      engineVersion: typeof summary.engineVersion === 'string' ? summary.engineVersion : '',
      bodies,
      angles,
      utcISO: typeof summary.utcISO === 'string' ? summary.utcISO : null,
    },
  };
}

function parseLocalOwner(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const owner = JSON.parse(raw) as Record<string, unknown>;
    return Object.keys(owner).length === 2 && owner.version === 1 && isAccountV2Id(owner.accountId)
      ? owner.accountId
      : null;
  } catch { return null; }
}

/** Resolve only the one chart explicitly selected under account-v2's self attestation. */
export function selectedSelfChartFromJson(
  profileRaw: string | null,
  ownerRaw: string | null,
  metadataRaw: string | null,
): StoredChart | null {
  if (!profileRaw || !metadataRaw) return null;
  const accountId = parseLocalOwner(ownerRaw);
  if (!accountId) return null;
  try {
    const profile = JSON.parse(profileRaw) as { version?: unknown; charts?: unknown };
    const metadata = JSON.parse(metadataRaw) as Record<string, unknown>;
    if (profile?.version !== 1 || !Array.isArray(profile.charts)
      || metadata.version !== 1 || metadata.accountId !== accountId
      || !Array.isArray(metadata.charts) || metadata.charts.length > 64) return null;
    const selected = metadata.charts.filter((entry): entry is Record<string, unknown> => (
      Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry)
      && isAccountV2Id((entry as Record<string, unknown>).chartId)
      && (entry as Record<string, unknown>).selectedForSync === true
      && Number.isSafeInteger((entry as Record<string, unknown>).serverRevision)
      && Number((entry as Record<string, unknown>).serverRevision) >= 0
    ));
    if (selected.length !== 1) return null;
    const selectedId = selected[0].chartId;
    const chart = profile.charts.map(parseStoredChart).find((candidate) => (
      candidate !== null && candidate.id === selectedId
      && isAccountV2Id(candidate.id) && candidate.name.trim().length > 0
    )) ?? null;
    return chart ? { ...chart, accountRevision: Number(selected[0].serverRevision) } : null;
  } catch { return null; }
}

function sameSelfChartAuthority(left: StoredChart | null, right: StoredChart | null): boolean {
  return left !== null && right !== null
    && left.id === right.id
    && left.updatedAt === right.updatedAt
    && left.accountRevision === right.accountRevision;
}

function readSelectedSelfChart(): StoredChart | null {
  if (!profileAccessAllowed()) return null;
  try {
    const ownerRaw = localStorage.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY);
    const ownerId = parseLocalOwner(ownerRaw);
    if (!ownerId || getSession().authBoundary !== `account:${ownerId}`) return null;
    return selectedSelfChartFromJson(
      localStorage.getItem(PROFILE_KEY),
      ownerRaw,
      localStorage.getItem(`${ACCOUNT_V2_STORAGE_PREFIX}account.${ownerId}.v1`),
    );
  } catch { return null; }
}

function placementLabel(lon: number): string {
  const sign = signForLongitude(lon);
  const within = degreeInSign(lon);
  const minutes = Math.floor((within - Math.floor(within)) * 60 + 1e-7);
  return `${Math.floor(within)}°${String(minutes).padStart(2, '0')}′ ${sign.name}`;
}

/** An angle as a shared chart code keeps it: its sign and whole degree. */
function wholeDegreeLabel(lon: number): string {
  return `${Math.floor(degreeInSign(lon))}° ${signForLongitude(lon).name}`;
}

/**
 * The bodies Guide gets for a chart without a birth time: the sky at 12:00
 * UTC on the birth date (untimedSharedPositions), as a shared chart code
 * carries it. The chart itself is noon at the birthplace, an instant whose
 * bodies to the arcminute give its time zone, or before standard time its
 * longitude. Null when the date is not one.
 */
async function untimedPlacements(chart: StoredChart): Promise<StoredBody[] | null> {
  const [{ computeBodies }, { untimedSharedPositions }] = await Promise.all([
    import('../engine/full'),
    import('../share-positions-noon'),
  ]);
  const shared = untimedSharedPositions(chart.summary, chart.birth.date, computeBodies);
  // computeBodies' rows carry each body's motion too.
  return shared
    ? (shared.bodies as readonly BodyPosition[]).map(({ body, lon, retrograde }) => ({ body, lon, retrograde }))
    : null;
}

/**
 * The bodies Guide gets for a chart with a birth time: those at the chart's
 * UTC instant rounded to the whole minute (sharedTimedInstant), as a shared
 * chart code carries them. Before standard time a chart keeps the
 * birthplace's own mean time, so its instant has seconds that are the
 * longitude's; the bodies there, to the arcminute, fitted only 101 to 120 s
 * of instants, and with a link's minute put the birth within 14.5 s
 * (Rochester 1870). At the minute they say nothing a link does not. A chart
 * already on a whole minute keeps its own bodies; one without a valid
 * instant has none to send.
 */
async function timedPlacements(chart: StoredChart): Promise<StoredBody[] | null> {
  const utc = chart.summary.utcISO;
  if (utc === null) return null;
  const { onWholeMinute, sharedTimedInstant } = await import('../share-positions-noon');
  const minute = sharedTimedInstant(utc);
  if (!minute) return null;
  if (onWholeMinute(utc)) return chart.summary.bodies;
  const { computeBodies } = await import('../engine/full');
  const atMinute = new Map(computeBodies(minute).map((body) => [body.body as string, body]));
  return chart.summary.bodies.flatMap(({ body }) => {
    const shared = atMinute.get(body);
    return shared ? [{ body, lon: shared.lon, retrograde: shared.retrograde }] : [];
  });
}

/**
 * Resolve a saved chart to placement lines without returning birth inputs.
 * The bodies go to the arcminute at the chart's UTC instant rounded to the
 * whole minute, as in a shared chart code, which still gives the birth date
 * and time. The ascendant and midheaven go only to the whole degree, as in a
 * shared chart code: to the arcminute, with the bodies, they would give the
 * birthplace to about ten kilometres. House numbers are given only for
 * whole-sign houses, which follow from the ascendant's sign; Placidus
 * numbers would need the exact angles, so a Placidus chart has none. A chart
 * without a birth time goes as the sky at 12:00 UTC on its date, without the
 * Moon, whose sign is not known without a birth time.
 */
export async function placementSummaryForChart(chart: StoredChart): Promise<string | null> {
  const timed = chart.birth.timeKnown;
  const angles = timed ? chart.summary.angles : null;
  const cusps = angles && chart.summary.houseSystem === 'whole' ? wholeSignCusps(angles.asc) : null;
  const bodies = timed ? await timedPlacements(chart) : await untimedPlacements(chart);
  if (!bodies) return null;
  const lines = bodies.map(({ body, lon, retrograde }) => {
    if (!timed && body === 'Moon') return 'Moon: sign not known without a birth time';
    const house = cusps ? houseOf(lon, cusps) : null;
    return `${body}: ${placementLabel(lon)}${house ? ` · house ${house}` : ''}${retrograde ? ' · retrograde' : ''}`;
  });
  if (angles) {
    for (const [label, lon] of [['ASC', angles.asc], ['MC', angles.mc]] as const) {
      const house = cusps ? houseOf(lon, cusps) : null;
      lines.push(`${label}: ${wholeDegreeLabel(lon)}${house ? ` · house ${house}` : ''}`);
    }
  }
  if (!lines.length) return null;
  const heading = timed
    ? 'Tropical chart placements:'
    : 'Tropical chart placements at 12:00 UTC on the birth date (birth time not known):';
  return `${heading}\n${lines.join('\n')}`.slice(0, MAX_CHART_CONTEXT);
}

const MAX_SKY_CONTEXT = 1_600;
let todaySkyPromise: Promise<string | null> | null = null;
let todaySkyStamp = '';

/** Current tropical positions, computed on this device like saved-chart placements. */
export async function todaySkySummary(now = new Date()): Promise<string | null> {
  try {
    const { computeBodies } = await import('../engine/full');
    const lines = computeBodies(now).map(({ body, lon, retrograde }) => (
      `${body}: ${placementLabel(lon)}${retrograde ? ' · retrograde' : ''}`
    ));
    if (!lines.length) return null;
    const stamp = now.toISOString().slice(0, 16).replace('T', ' ');
    return `Current sky (tropical, geocentric), computed ${stamp} UTC:\n${lines.join('\n')}`
      .slice(0, MAX_SKY_CONTEXT);
  } catch {
    return null;
  }
}

/** One computation per minute; positions drift too slowly to matter within it. */
function cachedTodaySkySummary(): Promise<string | null> {
  const stamp = new Date().toISOString().slice(0, 16);
  if (!todaySkyPromise || todaySkyStamp !== stamp) {
    todaySkyStamp = stamp;
    todaySkyPromise = todaySkySummary();
  }
  return todaySkyPromise;
}

function todaySkyEnabled(): boolean {
  return !getSession().todaySkyRemoved;
}

export interface ParsedAssistantFrame {
  delta?: string;
  done?: boolean;
  error?: string;
  event?: Record<string, unknown>;
}

/** Parse one SSE frame without trusting or rendering server HTML. */
export function parseAssistantSseFrame(frame: string): ParsedAssistantFrame {
  const data = frame.split(/\r?\n/).filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).replace(/^ /, '')).join('\n');
  if (!data) return {};
  if (data === '[DONE]') return { done: true };
  try {
    const parsed = JSON.parse(data) as Record<string, unknown>;
    if (typeof parsed.error === 'string') return { error: parsed.error };
    if (typeof parsed.t === 'string') return { delta: parsed.t };
    if (typeof parsed.type === 'string') return { event: parsed };
  } catch { return { error: 'temporarily_unavailable' }; }
  return {};
}

interface StreamResult {
  message: GuideMessage;
  conversationRevision: number;
}

async function consumeGuideStream(
  response: Response,
  pending: PendingTurn,
  onDelta: (delta: string) => void,
): Promise<StreamResult> {
  if (!response.body) throw new AssistantFailure('temporarily_unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let expectedSequence = 0;
  let acceptedRevision: number | null = null;
  let completed: StreamResult | null = null;
  const consumeFrame = (frame: string): boolean => {
    const parsed = parseAssistantSseFrame(frame);
    if (parsed.error) throw new AssistantFailure(parsed.error, false, acceptedRevision !== null);
    const event = parsed.event;
    if (!event) return false;
    if (event.schema !== STREAM_SCHEMA || event.conversationId !== getSession().conversationId
      || event.turnId !== pending.turnId || event.attemptId !== pending.attemptId
      || event.eventSequence !== expectedSequence) {
      throw new AssistantFailure('invalid_response', false, acceptedRevision !== null);
    }
    expectedSequence += 1;
    if (event.type === 'accepted') {
      if (acceptedRevision !== null || event.conversationRevision !== getSession().revision + 1) {
        throw new AssistantFailure('invalid_response', false, true);
      }
      acceptedRevision = event.conversationRevision as number;
      return false;
    }
    if (acceptedRevision === null) throw new AssistantFailure('invalid_response');
    if (event.type === 'delta' && typeof event.delta === 'string') {
      onDelta(event.delta);
      return false;
    }
    if (event.type === 'error' && typeof event.code === 'string') {
      throw new AssistantFailure(event.code, false, true);
    }
    if (event.type === 'cancelled') throw new AssistantFailure('cancelled', false, true);
    if (event.type === 'completed') {
      const message = event.message;
      if (!isGuideMessage(message) || message.author !== 'guide' || message.turnId !== pending.turnId
        || message.sequence !== pending.userMessage.sequence + 1
        || event.conversationRevision !== acceptedRevision + 1) {
        throw new AssistantFailure('invalid_response', false, true);
      }
      completed = { message, conversationRevision: event.conversationRevision as number };
      return true;
    }
    throw new AssistantFailure('invalid_response', false, true);
  };
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let boundary = buffer.match(/\r?\n\r?\n/);
    while (boundary?.index !== undefined) {
      const frame = buffer.slice(0, boundary.index);
      buffer = buffer.slice(boundary.index + boundary[0].length);
      if (consumeFrame(frame)) {
        await reader.cancel().catch(() => {});
        return completed!;
      }
      boundary = buffer.match(/\r?\n\r?\n/);
    }
    if (done) break;
  }
  if (buffer.trim() && consumeFrame(buffer)) return completed!;
  throw new AssistantFailure('temporarily_unavailable', false, acceptedRevision !== null);
}

/** Legacy test helper retained while first-party callers move to Guide events. */
export async function consumeAssistantStream(response: Response, onDelta: (delta: string) => void): Promise<void> {
  if (!response.body) throw new AssistantFailure('temporarily_unavailable');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const consume = (frame: string) => {
    const parsed = parseAssistantSseFrame(frame);
    if (parsed.error) throw new AssistantFailure(parsed.error);
    if (parsed.delta) onDelta(parsed.delta);
    return parsed.done === true;
  };
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    let boundary = buffer.match(/\r?\n\r?\n/);
    while (boundary?.index !== undefined) {
      const frame = buffer.slice(0, boundary.index);
      buffer = buffer.slice(boundary.index + boundary[0].length);
      if (consume(frame)) { await reader.cancel().catch(() => {}); return; }
      boundary = buffer.match(/\r?\n\r?\n/);
    }
    if (done) break;
  }
  if (buffer.trim() && consume(buffer)) return;
  throw new AssistantFailure('temporarily_unavailable');
}

export type AssistantInline =
  | { kind: 'text'; text: string }
  | { kind: 'strong' | 'em'; children: AssistantInline[] }
  | { kind: 'link'; path: string; label: string };

export type AssistantBlock =
  | { kind: 'paragraph'; children: AssistantInline[] }
  | { kind: 'list'; ordered: boolean; items: AssistantInline[][] };

/** Same-site catalog paths only; trailing punctuation is not part of a path. */
export function assistantLinkPath(candidate: string): string | null {
  let path = candidate;
  while (/[.,!?;:)\]]$/.test(path)) path = path.slice(0, -1);
  if (!path || !path.startsWith('/') || path.startsWith('//')
    || path.includes('\\') || path.includes('?')) return null;
  try {
    const url = new URL(path, 'https://zodiacs.org');
    return url.search === '' && GUIDE_LINK_PATHS.has(`${url.pathname}${url.hash}`)
      ? path
      : null;
  } catch {
    return null;
  }
}

function pushInline(parts: AssistantInline[], part: AssistantInline): void {
  const last = parts[parts.length - 1];
  if (part.kind === 'text') {
    if (!part.text) return;
    if (last?.kind === 'text') {
      last.text += part.text;
      return;
    }
  }
  parts.push(part);
}

function pushLinkifiedText(parts: AssistantInline[], text: string): void {
  const pattern = /(^|[\s([])(\/(?!\/)[^\s<>"`]+)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    const start = match.index + match[1].length;
    const path = assistantLinkPath(match[2]);
    if (!path) continue;
    pushInline(parts, { kind: 'text', text: text.slice(cursor, start) });
    pushInline(parts, { kind: 'link', path, label: path });
    cursor = start + path.length;
  }
  pushInline(parts, { kind: 'text', text: text.slice(cursor) });
}

function parseLinkifiedText(text: string): AssistantInline[] {
  const parts: AssistantInline[] = [];
  pushLinkifiedText(parts, text);
  return parts;
}

function parseInlineText(text: string): AssistantInline[] {
  const parts: AssistantInline[] = [];
  const marks = /\*\*([^*\n]+)\*\*|\*([^*\s][^*\n]*?)\*|\[([^\]\n]+)\]\(\s*(\/[^\s)]+)\s*\)/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = marks.exec(text)) !== null) {
    // A lone asterisk pair only reads as emphasis at a word boundary; "2*3*4"
    // and similar runs stay literal text.
    if (match[2] !== undefined && match.index > 0 && !/[\s([{'"«‹—–-]/.test(text[match.index - 1]!)) {
      continue;
    }
    pushLinkifiedText(parts, text.slice(cursor, match.index));
    if (match[1] !== undefined) {
      pushInline(parts, { kind: 'strong', children: parseLinkifiedText(match[1]) });
    } else if (match[2] !== undefined) {
      pushInline(parts, { kind: 'em', children: parseLinkifiedText(match[2]) });
    } else {
      const path = assistantLinkPath(match[4] ?? '');
      if (path) pushInline(parts, { kind: 'link', path, label: match[3] ?? path });
      else pushLinkifiedText(parts, match[0]);
    }
    cursor = match.index + match[0].length;
  }
  pushLinkifiedText(parts, text.slice(cursor));
  return parts;
}

const BULLET_LINE = /^[-*]\s+/;
const ORDERED_LINE = /^\d{1,2}[.)]\s+/;

/**
 * Parses model text into the small sanctioned subset — paragraphs, flat
 * lists, bold, italics, and same-site links. Anything outside the subset
 * stays literal text; markup never becomes HTML.
 */
export function parseAssistantMarkdown(text: string): AssistantBlock[] {
  const blocks: AssistantBlock[] = [];
  for (const rawBlock of text.replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/)) {
    const lines = rawBlock.split('\n').map((line) => line.trim()).filter(Boolean);
    let paragraph: string[] = [];
    let list: { ordered: boolean; items: AssistantInline[][] } | null = null;
    const flushParagraph = () => {
      if (!paragraph.length) return;
      // A heading outside the subset degrades to an ordinary lead-in line.
      const content = paragraph.join('\n').replace(/^#{1,4}\s+/, '');
      blocks.push({ kind: 'paragraph', children: parseInlineText(content) });
      paragraph = [];
    };
    const flushList = () => {
      if (!list) return;
      blocks.push({ kind: 'list', ordered: list.ordered, items: list.items });
      list = null;
    };
    for (const line of lines) {
      const marker = BULLET_LINE.test(line) ? BULLET_LINE : ORDERED_LINE.test(line) ? ORDERED_LINE : null;
      if (!marker) {
        flushList();
        paragraph.push(line);
        continue;
      }
      flushParagraph();
      const ordered = marker === ORDERED_LINE;
      if (!list || list.ordered !== ordered) {
        flushList();
        list = { ordered, items: [] };
      }
      list.items.push(parseInlineText(line.replace(marker, '')));
    }
    flushParagraph();
    flushList();
  }
  return blocks;
}

function appendInlineNodes(container: Node, parts: AssistantInline[]): void {
  for (const part of parts) {
    if (part.kind === 'text') {
      container.appendChild(document.createTextNode(part.text));
    } else if (part.kind === 'link') {
      const anchor = document.createElement('a');
      anchor.href = part.path;
      anchor.textContent = part.label;
      anchor.className = 'zassistant__link';
      container.appendChild(anchor);
    } else {
      const wrap = document.createElement(part.kind);
      appendInlineNodes(wrap, part.children);
      container.appendChild(wrap);
    }
  }
}

/** Model text always renders as DOM nodes built from the parsed subset — never HTML. */
export function renderAssistantText(container: HTMLElement, text: string): void {
  container.textContent = '';
  for (const block of parseAssistantMarkdown(text)) {
    if (block.kind === 'paragraph') {
      const paragraph = document.createElement('p');
      appendInlineNodes(paragraph, block.children);
      container.appendChild(paragraph);
      continue;
    }
    const list = document.createElement(block.ordered ? 'ol' : 'ul');
    for (const item of block.items) {
      const entry = document.createElement('li');
      appendInlineNodes(entry, item);
      list.appendChild(entry);
    }
    container.appendChild(list);
  }
}

function scrollTranscript(): void {
  requestAnimationFrame(() => { if (transcript) transcript.scrollTop = transcript.scrollHeight; });
}

function appendMessage(role: GuideAuthor, content: string): { article: HTMLElement; body: HTMLElement } {
  transcript?.querySelector('.zassistant__welcome')?.remove();
  const article = document.createElement('article');
  article.className = `zassistant__message zassistant__message--${role === 'guide' ? 'assistant' : 'user'}`;
  const label = document.createElement('span');
  label.className = 'zassistant__speaker mono';
  if (role === 'guide') {
    label.append(
      createGuideAvatar('zassistant__message-avatar', 20),
      document.createTextNode(currentCopy().assistant),
    );
  } else {
    label.textContent = currentCopy().user;
  }
  // Guide replies hold parsed block elements; a div keeps that valid HTML.
  const body = document.createElement('div');
  body.className = 'zassistant__message-body';
  body.textContent = content;
  article.append(label, body);
  transcript?.appendChild(article);
  if (intro) intro.hidden = true;
  scrollTranscript();
  return { article, body };
}

function renderTranscript(): void {
  transcript?.replaceChildren();
  if (getSession().messages.length === 0 && transcript) {
    const welcome = document.createElement('div');
    welcome.className = 'zassistant__welcome';
    const greeting = document.createElement('p');
    greeting.className = 'zassistant__greeting';
    greeting.append(createGuideAvatar('zassistant__message-avatar', 20));
    const greetingText = document.createElement('span');
    greetingText.textContent = currentCopy().intro;
    greeting.append(greetingText);
    welcome.append(greeting);
    // Read at every open, so a level switched since the last one counts.
    const offer = guideWelcome(locale, approvedPageId(location.pathname), pageLevel());
    void fillSkyGreeting(greetingText, offer.retrogrades);
    const mine = readMySign();
    if (mine) {
      const line = document.createElement('p');
      line.className = 'zassistant__mysign';
      line.append(document.createTextNode(`${MY_SIGN_COPY[locale].yours(signName(mine, locale))} · `));
      const change = document.createElement('button');
      change.type = 'button';
      change.textContent = MY_SIGN_COPY[locale].change;
      change.addEventListener('click', () => showSignPicker(null));
      line.append(change);
      welcome.append(line);
    }
    const starters = document.createElement('div');
    starters.className = 'zassistant__starters';
    for (const prompt of offer.starters) {
      starters.append(questionChip(prompt, 'zassistant__starter'));
    }
    welcome.append(starters);
    transcript.append(welcome);
  }
  const messages = getSession().messages;
  for (const message of messages) {
    const bubble = appendMessage(message.author, message.content);
    if (message.author === 'guide') {
      renderAssistantText(bubble.body, message.content);
      appendSourcesRow(bubble.body, message.content);
    }
  }
  const last = messages[messages.length - 1];
  if (last?.author === 'guide') showFollowUps(last.content);
  // The greeting inside the welcome replaces the separate intro line.
  if (intro) intro.hidden = true;
}

/** The sky right now, computed on this device. Display only: nothing is sent. */
async function fillSkyGreeting(target: HTMLElement, retrogrades: boolean): Promise<void> {
  try {
    const { computeBodies } = await import('../engine/full');
    const line = skyGreeting(locale, computeBodies(new Date()), retrogrades);
    if (line && target.isConnected) target.textContent = line;
  } catch {
    // The plain intro already in place is the fallback.
  }
}

/** A suggested question. Tapping it asks it, through the same consent step. */
function questionChip(prompt: string, className: string): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.dataset.prompt = prompt;
  button.textContent = withMySign(locale, prompt, readMySign());
  button.addEventListener('click', () => {
    const mine = readMySign();
    // A "my sign" question with no sign remembered asks which sign first.
    if (!mine && asksAboutMySign(locale, prompt)) { showSignPicker(prompt); return; }
    void askSuggested(withMySign(locale, prompt, mine));
  });
  return button;
}

/** Twelve sign buttons. Picking one remembers it on this device only. */
function showSignPicker(pendingPrompt: string | null): void {
  transcript?.querySelectorAll('.zassistant__signpick').forEach((node) => node.remove());
  if (!transcript) return;
  const picker = document.createElement('div');
  picker.className = 'zassistant__signpick';
  const text = document.createElement('p');
  text.textContent = MY_SIGN_COPY[locale].pick;
  const grid = document.createElement('div');
  grid.className = 'zassistant__signpick-grid';
  for (const slug of SIGN_SLUGS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = signName(slug, locale);
    button.addEventListener('click', () => chooseMySign(slug, pendingPrompt, picker));
    grid.append(button);
  }
  picker.append(text, grid);
  transcript.append(picker);
  scrollTranscript();
  (grid.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
}

function chooseMySign(slug: SignSlug, pendingPrompt: string | null, picker: HTMLElement): void {
  rememberMySign(slug);
  picker.remove();
  if (getSession().messages.length === 0) renderTranscript();
  else {
    transcript?.querySelectorAll<HTMLElement>('[data-prompt]').forEach((chip) => {
      chip.textContent = withMySign(locale, chip.dataset.prompt ?? '', slug);
    });
  }
  if (pendingPrompt) void askSuggested(withMySign(locale, pendingPrompt, slug));
  else textarea?.focus({ preventScroll: true });
}

/** Thumbs up or down under a fresh answer. Only the vote is sent. */
function appendFeedback(article: HTMLElement): void {
  const copy = MY_SIGN_COPY[locale];
  const row = document.createElement('div');
  row.className = 'zassistant__feedback';
  const label = document.createElement('span');
  label.textContent = copy.helpful;
  row.append(label);
  for (const [vote, symbol, name] of [['up', '👍', copy.up], ['down', '👎', copy.down]] as const) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = symbol;
    button.setAttribute('aria-label', name);
    button.title = name;
    button.addEventListener('click', () => {
      void fetch(`/v1/guide/feedback/${vote}`, { method: 'POST', keepalive: true, credentials: 'same-origin' })
        .catch(() => {});
      const thanks = document.createElement('span');
      thanks.setAttribute('role', 'status');
      thanks.textContent = copy.thanks;
      row.tabIndex = -1;
      row.replaceChildren(thanks);
      row.focus({ preventScroll: true });
    }, { once: true });
    row.append(button);
  }
  article.append(row);
}

async function askSuggested(prompt: string): Promise<void> {
  if (!textarea || activeRequest || interactionPending) return;
  const draft = textarea.value;
  textarea.value = prompt;
  syncTextareaHeight();
  syncSendState();
  await submitQuestion();
  // A question the visitor was already writing always comes back: once the
  // suggestion has gone out, and also when it did not (consent declined, or
  // Guide could not answer and put the suggestion back in the box).
  const leftover = textarea.value.trim();
  if (draft.trim() && (!leftover || leftover === prompt.trim())) {
    textarea.value = draft;
    syncTextareaHeight();
    syncSendState();
  }
}

function clearFollowUps(): void {
  transcript?.querySelectorAll('.zassistant__followups').forEach((row) => row.remove());
}

function showFollowUps(answer: string): void {
  clearFollowUps();
  if (!transcript) return;
  const row = document.createElement('div');
  row.className = 'zassistant__followups';
  row.setAttribute('aria-label', currentCopy().followUp);
  for (const prompt of followUpsFor(locale, answer)) row.append(questionChip(prompt, 'zassistant__followup'));
  transcript.append(row);
  scrollTranscript();
}

function clearWaitHelp(): void {
  transcript?.querySelectorAll('.zassistant__wait').forEach((note) => note.remove());
}

/** While Guide can't answer: the question goes back in the box, plus two places to go. */
function showWaitHelp(question: string): void {
  clearWaitHelp();
  if (textarea && !textarea.value.trim()) {
    textarea.value = question;
    syncTextareaHeight();
    syncSendState();
  }
  if (!transcript) return;
  const copy = currentCopy();
  const links = waitLinks(locale);
  const note = document.createElement('div');
  note.className = 'zassistant__wait';
  const text = document.createElement('p');
  text.textContent = copy.waitHelp;
  const row = document.createElement('div');
  row.className = 'zassistant__wait-links';
  for (const [href, label] of [[links.daily, copy.waitHoroscope], [links.chart, copy.waitChart]] as const) {
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.textContent = `${label} →`;
    row.append(anchor);
  }
  note.append(text, row);
  transcript.append(note);
  scrollTranscript();
}

const REDUCED_MOTION = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Paints an answer at reading pace. The safety check releases a reply in one
 * burst, so the text is revealed word by word on screen; the stored answer is
 * always the complete text the server sent.
 */
function createReveal(body: HTMLElement): {
  update(text: string): void;
  finish(text: string): Promise<void>;
  cancel(): void;
} {
  let target = '';
  let shown = 0;
  let frame = 0;
  let done: (() => void) | null = null;
  const paint = () => {
    frame = 0;
    if (shown < target.length) {
      const step = Math.max(3, Math.ceil(target.length / 90));
      let next = Math.min(target.length, shown + step);
      const space = target.indexOf(' ', next);
      next = space === -1 ? target.length : Math.min(space, next + 12);
      shown = next;
      renderAssistantText(body, target.slice(0, shown));
      scrollTranscript();
    }
    if (shown < target.length) frame = requestAnimationFrame(paint);
    else if (done) { const resolve = done; done = null; resolve(); }
  };
  return {
    update(text) {
      target = text;
      body.closest('.zassistant__message')?.classList.remove('is-waiting');
      if (REDUCED_MOTION()) { shown = target.length; renderAssistantText(body, target); scrollTranscript(); return; }
      if (!frame) frame = requestAnimationFrame(paint);
    },
    finish(text) {
      target = text;
      if (REDUCED_MOTION() || shown >= target.length) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        shown = target.length;
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        done = resolve;
        if (!frame) frame = requestAnimationFrame(paint);
      });
    },
    cancel() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (done) { const resolve = done; done = null; resolve(); }
    },
  };
}

function typingIndicator(): HTMLElement {
  const dots = document.createElement('span');
  dots.className = 'zassistant__typing';
  dots.setAttribute('aria-hidden', 'true');
  dots.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
  return dots;
}

function setStatus(message = ''): void { if (status) status.textContent = message; }

function syncTextareaHeight(): void {
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.min(textarea.scrollHeight, 144)}px`;
}

function syncSendState(): void {
  if (!sendButton || !textarea) return;
  sendButton.disabled = Boolean(activeRequest) || interactionPending || !textarea.value.trim();
}

function syncChartButton(): void {
  if (!chartButton) return;
  chartButton.hidden = true;
  chartButton.disabled = Boolean(activeRequest) || interactionPending;
  chartButton.setAttribute('aria-pressed', String(chartEnabled));
  chartButton.classList.toggle('is-active', chartEnabled);
  chartButton.textContent = chartEnabled ? currentCopy().chartOn : currentCopy().chartOff;
}

function syncSkyButton(): void {
  if (!skyButton) return;
  const enabled = todaySkyEnabled();
  skyButton.disabled = Boolean(activeRequest) || interactionPending;
  skyButton.setAttribute('aria-pressed', String(enabled));
  skyButton.classList.toggle('is-active', enabled);
  skyButton.textContent = enabled ? currentCopy().skyOn : currentCopy().skyOff;
}

function syncSourceControls(): void {
  const enabled = pageSourceEnabled();
  if (pageSourceChip) pageSourceChip.hidden = !enabled;
  if (pageSourceText && currentPage) pageSourceText.textContent = `${currentCopy().pageSource}: ${currentPage.title}`;
  if (pageSourceAdd) pageSourceAdd.hidden = enabled;
  if (pageSourceRemove) pageSourceRemove.disabled = Boolean(activeRequest) || interactionPending;
  if (pageSourceAdd) pageSourceAdd.disabled = Boolean(activeRequest) || interactionPending;
  syncChartButton();
  syncSkyButton();
}

function setBusy(busy: boolean): void {
  activeRequest = busy ? activeRequest : null;
  panel?.setAttribute('aria-busy', String(busy));
  if (stopButton) stopButton.hidden = !busy;
  syncSendState();
  syncSourceControls();
}

function refreshSavedChart(): void {
  dismissPendingConsent?.();
  const next = null;
  if (chartEnabled) invalidateContext(true);
  savedChart = next;
  chartEnabled = false;
  chartConsented = false;
  chartSourceId = null;
  chartSummaryPromise = null;
  syncSourceControls();
}

function friendlyFailure(code: string): string {
  if (code === 'rate_limited' || code === 'limit' || code === '429') return currentCopy().rateLimited;
  if (code === 'disabled') return currentCopy().disabled;
  if (code === 'cancelled') return currentCopy().stopped;
  return currentCopy().unavailable;
}

async function failure(response: Response): Promise<AssistantFailure> {
  try {
    const data = await response.json() as { code?: unknown; error?: unknown; retryable?: unknown };
    const code = typeof data.code === 'string' ? data.code
      : typeof data.error === 'string' ? data.error : String(response.status);
    return new AssistantFailure(code, data.retryable === true, false);
  } catch {
    return new AssistantFailure(response.status === 429 ? 'rate_limited' : 'temporarily_unavailable', response.status >= 500);
  }
}

let activeReveal: { cancel(): void } | null = null;

function abortRequest(): void {
  activeRequest?.abort();
  // Stop and Clear also end an answer still being revealed on screen.
  activeReveal?.cancel();
}

let dismissPendingConsent: (() => void) | null = null;
let dismissPendingCloudConsent: (() => void) | null = null;

function currentProfileAccessGeneration(generation: number): boolean {
  return generation === profileAccessGeneration;
}

function replaceWithFreshSession(): void {
  session = createSession();
  syncPageBoundary();
  saveSession();
}

function clearAssistantForProfileRevocation(): void {
  abortRequest();
  dismissPendingConsent?.();
  dismissPendingCloudConsent?.();
  dismissPendingConsent = null;
  dismissPendingCloudConsent = null;
  savedChart = null;
  chartSummaryPromise = null;
  chartConsented = false;
  chartEnabled = false;
  chartSourceId = null;
  pendingRetry = null;
  replaceWithFreshSession();
  transcript?.replaceChildren();
  if (intro) intro.hidden = false;
  if (textarea) { textarea.value = ''; syncTextareaHeight(); }
  if (retryButton) retryButton.hidden = true;
  setStatus();
  setBusy(false);
}

function rotateGuideDayIfNeeded(): boolean {
  const state = getSession();
  if (guideDayAnchorMatches(state.localDate, state.timeZone, localDate(), localTimeZone())) return false;
  profileAccessGeneration += 1;
  clearAssistantForProfileRevocation();
  return true;
}

function applyGuideAuthBoundary(next: string, invalidateEpoch: boolean): void {
  const state = getSession();
  const changed = state.authBoundary !== next;
  if (invalidateEpoch || changed) profileAccessGeneration += 1;
  if (!changed) return;
  safeSessionSet(AUTH_BOUNDARY_KEY, next);
  clearAssistantForProfileRevocation();
}

/** Resolve account identity only when Guide is opened; the generic welcome stays lightweight. */
async function ensureGuideAuthFence(): Promise<void> {
  authFencePromise ??= (async () => {
    const fenceVersion = authFenceVersion;
    try {
      const { getSupabaseClient } = await import('../supabase/client');
      if (fenceVersion !== authFenceVersion) return;
      const client = getSupabaseClient();
      if (!client) {
        applyGuideAuthBoundary('signed_out', false);
        return;
      }
      let authEventVersion = 0;
      const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
        if (fenceVersion !== authFenceVersion) return;
        authEventVersion += 1;
        const accountId = nextSession?.user?.id;
        applyGuideAuthBoundary(
          isAccountV2Id(accountId) ? `account:${accountId}` : 'signed_out',
          false,
        );
      });
      if (fenceVersion !== authFenceVersion) {
        subscription.unsubscribe();
        return;
      }
      authFenceCleanup = () => subscription.unsubscribe();
      const snapshotVersion = authEventVersion;
      const { data, error } = await client.auth.getSession();
      if (fenceVersion !== authFenceVersion || snapshotVersion !== authEventVersion) return;
      if (error) {
        applyGuideAuthBoundary(`blocked:${uuid()}`, true);
        return;
      }
      const accountId = data.session?.user?.id;
      applyGuideAuthBoundary(
        isAccountV2Id(accountId) ? `account:${accountId}` : 'signed_out',
        false,
      );
    } catch {
      if (fenceVersion !== authFenceVersion) return;
      applyGuideAuthBoundary(`blocked:${uuid()}`, true);
    }
  })();
  await authFencePromise;
}

function suspendGuideForPageCache(): void {
  profileAccessGeneration += 1;
  authFenceVersion += 1;
  authFenceCleanup?.();
  authFenceCleanup = null;
  authFencePromise = null;
  abortRequest();
  dismissPendingConsent?.();
  dismissPendingCloudConsent?.();
  dismissPendingConsent = null;
  dismissPendingCloudConsent = null;
  savedChart = null;
  chartSummaryPromise = null;
  chartConsented = false;
  chartEnabled = false;
  chartSourceId = null;
  clearPendingRetry();
  interactionPending = false;
  transcript?.replaceChildren();
  if (intro) intro.hidden = false;
  if (textarea) { textarea.value = ''; syncTextareaHeight(); }
  if (root) root.hidden = true;
  popLayer('guide', { focus: false });
  launcher?.removeAttribute('aria-expanded');
  opener = null;
  setStatus();
  setBusy(false);
}

function restoreGuideAfterPageCache(event: PageTransitionEvent): void {
  if (!event.persisted) return;
  // The private drawer remains hidden until a fresh auth snapshot resolves.
  void ensureGuideAuthFence();
}

function onProfileAccessChange(): void {
  profileAccessGeneration += 1;
  if (profileAccessAllowed()) {
    if (hasUserOpened) refreshSavedChart();
    return;
  }
  clearAssistantForProfileRevocation();
}

function onProfileDataChange(): void {
  profileAccessGeneration += 1;
  clearPendingRetry();
  abortRequest();
  dismissPendingConsent?.();
  dismissPendingConsent = null;
  if (hasUserOpened) refreshSavedChart();
}

function onGuideStorageChange(event: StorageEvent): void {
  try {
    if (event.storageArea !== localStorage) return;
    if (event.key === null || event.key === PROFILE_KEY || event.key === ACCOUNT_V2_LOCAL_OWNER_KEY
      || event.key?.startsWith(`${ACCOUNT_V2_STORAGE_PREFIX}account.`)) onProfileDataChange();
  } catch {
    onProfileDataChange();
  }
}

function consentCard(
  headingText: string,
  bodyText: string,
  confirmText: string,
  cancelText: string,
  previewText?: string,
  summary?: { text: string; detailsLabel: string },
): { card: HTMLElement; promise: Promise<boolean>; dismiss: () => void } {
  const card = document.createElement('section');
  card.className = 'zassistant__consent';
  const heading = document.createElement('h3');
  heading.textContent = headingText;
  const body = document.createElement('p');
  body.textContent = bodyText;
  if (summary) {
    // One plain line first; the complete disclosure stays one tap away.
    const lead = document.createElement('p');
    lead.className = 'zassistant__consent-lead';
    lead.textContent = summary.text;
    const details = document.createElement('details');
    details.className = 'zassistant__consent-details';
    const toggle = document.createElement('summary');
    toggle.textContent = summary.detailsLabel;
    details.append(toggle, body);
    card.append(heading, lead, details);
  } else {
    card.append(heading, body);
  }
  if (previewText) {
    const preview = document.createElement('pre');
    preview.className = 'zassistant__consent-preview';
    preview.textContent = previewText;
    card.append(preview);
  }
  const actions = document.createElement('div');
  actions.className = 'zassistant__consent-actions';
  const confirm = document.createElement('button');
  confirm.type = 'button';
  confirm.className = 'zassistant__consent-confirm';
  confirm.textContent = confirmText;
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'zassistant__consent-cancel';
  cancel.textContent = cancelText;
  actions.append(confirm, cancel);
  card.append(actions);
  transcript?.append(card);
  scrollTranscript();
  let settle!: (value: boolean) => void;
  const promise = new Promise<boolean>((resolve) => { settle = resolve; });
  let settled = false;
  const finish = (value: boolean) => {
    if (settled) return;
    settled = true;
    card.remove();
    settle(value);
  };
  confirm.addEventListener('click', () => finish(true));
  cancel.addEventListener('click', () => finish(false));
  confirm.focus();
  return { card, promise, dismiss: () => finish(false) };
}

async function requestCloudConsent(): Promise<boolean> {
  const state = getSession();
  if (state.cloudConsentGranted && state.consentPolicyVersion === CONSENT_POLICY_VERSION) return true;
  const copy = currentCopy();
  const card = consentCard(
    copy.cloudTitle, copy.cloudBody, copy.cloudConfirm, copy.cloudCancel, undefined,
    { text: copy.cloudSummary, detailsLabel: copy.cloudDetails },
  );
  dismissPendingCloudConsent = card.dismiss;
  const granted = await card.promise;
  if (dismissPendingCloudConsent === card.dismiss) dismissPendingCloudConsent = null;
  if (granted) {
    state.cloudConsentGranted = true;
    state.consentPolicyVersion = CONSENT_POLICY_VERSION;
    saveSession();
  }
  return granted;
}

function appendSourcesRow(container: HTMLElement, text: string): void {
  const paths = [...new Set([...text.matchAll(/(?:^|[\s([])(\/(?!\/)[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?)/g)]
    .map((match) => match[1].endsWith('/') ? match[1] : `${match[1]}/`)
    .filter((path) => GUIDE_LINK_PATHS.has(path)))].slice(0, 4);
  if (!paths.length) return;
  const row = document.createElement('span');
  row.className = 'zassistant__sources';
  row.append(document.createTextNode(`${currentCopy().sources} `));
  paths.forEach((path, index) => {
    if (index) row.append(document.createTextNode(' · '));
    const anchor = document.createElement('a');
    anchor.href = path;
    anchor.textContent = path;
    row.append(anchor);
  });
  container.append(row);
}

function questionRequestsMyChart(question: string): boolean {
  const normalized = question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /\b(?:my (?:birth )?chart|mi carta(?: natal)?|meu mapa(?: natal)?|mon theme(?: natal)?|mio tema(?: natale)?)\b/.test(normalized);
}

async function buildTurnBody(
  question: string,
  ids: { turnId: string; operationId: string; attemptId: string; messageId: string },
  retryOfAttemptId: string | null,
): Promise<{ body: Record<string, unknown>; history: GuideMessage[]; userMessage: GuideMessage }> {
  const state = getSession();
  const history = state.messages.filter((message) => message.sequence >= state.modelHistoryStartSequence).slice(-11);
  const attachments: GuideContextSource[] = [];
  if (currentPage && pageSourceEnabled()) {
    attachments.push(await localSource({
      sourceId: currentPage.sourceId,
      kind: 'site_page', sourceRevision: 1, title: currentPage.title, facts: currentPage.facts,
      subject: { boundary: 'public_reference', subjectId: currentPage.sourceId, subjectName: null, subjectIsUser: false },
      containsThirdPartyData: false, persistence: 'local_only',
    }));
  }
  // Personal natal data and derived positions are never attached to cloud requests.
  const ownerChart = null;
  const skyFacts = todaySkyEnabled() ? await cachedTodaySkySummary() : null;
  const skySourceId = `sky:${localDate()}`;
  const todaySky = skyFacts ? await localSource({
    sourceId: skySourceId,
    kind: 'today_sky', sourceRevision: 1, title: "Today's sky", facts: skyFacts,
    subject: { boundary: 'public_reference', subjectId: skySourceId, subjectName: null, subjectIsUser: false },
    containsThirdPartyData: false, persistence: 'local_only',
  }) : null;
  const digest = await contextScopeDigest(history, ownerChart, todaySky, attachments);
  const now = new Date().toISOString();
  const userMessage: GuideMessage = {
    messageId: ids.messageId, turnId: ids.turnId, sequence: state.nextSequence,
    author: 'user', content: question, contextRevision: state.contextRevision,
    createdAt: now, generation: null,
  };
  return {
    history,
    userMessage,
    body: {
      schema: 'zodiacs.guide.ephemeral-turn.draft.v1',
      mode: 'ephemeral',
      conversationId: state.conversationId,
      turnId: ids.turnId,
      operationId: ids.operationId,
      attemptId: ids.attemptId,
      retryOfAttemptId,
      baseRevision: state.revision,
      contextEpoch: state.contextEpoch,
      clientAuthEpoch: 0,
      userMessage: { messageId: ids.messageId, content: question },
      consent: {
        purpose: 'guide_cloud_processing',
        policyVersion: CONSENT_POLICY_VERSION,
        consentRevision: 1,
        disclosureId: state.disclosureId,
        disclosedContextEpoch: state.contextEpoch,
        contextScopeDigest: digest,
      },
      ephemeralContext: {
        baseContext: {
          ownerChart: { slot: 'owner_chart', state: ownerChart ? 'active' : 'unavailable', source: ownerChart },
          todaySky: { slot: 'today_sky', state: todaySky ? 'active' : 'unavailable', source: todaySky },
        },
        attachments,
        history,
        modelHistoryStartSequence: state.modelHistoryStartSequence,
      },
    },
  };
}

async function runTurn(pending: PendingTurn): Promise<void> {
  // Consent, chart calculation, or a queued retry may have remained open over
  // local midnight or a time-zone change. Never send an old Guide-day body.
  if (rotateGuideDayIfNeeded()) {
    pending.userArticle.remove();
    pending.assistantArticle.remove();
    return;
  }
  if (pending.chartAuthority && !sameSelfChartAuthority(
    pending.chartAuthority,
    readSelectedSelfChart(),
  )) {
    pending.userArticle.remove();
    pending.assistantArticle.remove();
    refreshSavedChart();
    setStatus(currentCopy().contextUpdated);
    return;
  }
  const expectedGeneration = profileAccessGeneration;
  const request = new AbortController();
  activeRequest = request;
  pendingRetry = null;
  if (retryButton) retryButton.hidden = true;
  setBusy(true);
  pending.assistantArticle.setAttribute('aria-busy', 'true');
  if (!pending.assistantArticle.isConnected) transcript?.append(pending.assistantArticle);
  pending.assistantBody.replaceChildren(typingIndicator());
  pending.assistantArticle.classList.remove('is-partial', 'is-error');
  pending.assistantArticle.classList.add('is-waiting');
  clearFollowUps();
  clearWaitHelp();
  setStatus(currentCopy().thinking);
  let answer = '';
  const reveal = createReveal(pending.assistantBody);
  activeReveal = reveal;
  const requestIsCurrent = () => currentProfileAccessGeneration(expectedGeneration) && activeRequest === request;
  const authorityTimer = pending.chartAuthority ? window.setInterval(() => {
    if (!sameSelfChartAuthority(pending.chartAuthority, readSelectedSelfChart())) onProfileDataChange();
  }, 250) : 0;
  try {
    const response = await fetch('/v1/guide/turn', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(pending.body), signal: request.signal,
    });
    if (!requestIsCurrent()) { await response.body?.cancel().catch(() => {}); return; }
    if (!response.ok) throw await failure(response);
    const completed = await consumeGuideStream(response, pending, (delta) => {
      if (!requestIsCurrent()) return;
      answer += delta;
      reveal.update(answer);
    });
    if (!requestIsCurrent()) return;
    if (!completed.message.content.trim() || (answer && answer !== completed.message.content)) {
      throw new AssistantFailure('invalid_response', false, true);
    }
    // Keep the answer before the on-screen reveal, so leaving the page
    // mid-reveal never loses it.
    const state = getSession();
    state.messages = [...state.messages, pending.userMessage, completed.message].slice(-MAX_MESSAGES);
    state.nextSequence = completed.message.sequence + 1;
    state.revision = completed.conversationRevision;
    saveSession();
    await reveal.finish(completed.message.content);
    if (activeReveal === reveal) activeReveal = null;
    // Cleared while it was being revealed: the conversation it belonged to is gone.
    if (!requestIsCurrent() || !pending.assistantArticle.isConnected) return;
    pending.assistantArticle.classList.remove('is-waiting');
    renderAssistantText(pending.assistantBody, completed.message.content);
    appendSourcesRow(pending.assistantBody, completed.message.content);
    appendFeedback(pending.assistantArticle);
    showFollowUps(completed.message.content);
    pending.assistantArticle.removeAttribute('aria-busy');
    setStatus(currentCopy().complete);
    track('guide_reply');
  } catch (error) {
    if (!requestIsCurrent()) return;
    pending.assistantArticle.removeAttribute('aria-busy');
    pending.assistantArticle.classList.remove('is-waiting');
    reveal.cancel();
    const aborted = error instanceof DOMException && error.name === 'AbortError';
    const guideFailure = error instanceof AssistantFailure ? error : new AssistantFailure('temporarily_unavailable');
    if (!answer) pending.assistantArticle.remove();
    else {
      renderAssistantText(pending.assistantBody, answer);
      pending.assistantArticle.classList.add('is-partial');
    }
    setStatus(aborted ? currentCopy().stopped : friendlyFailure(guideFailure.code));
    if (!aborted && !answer) showWaitHelp(pending.question);
    if (!aborted && guideFailure.retryable && !guideFailure.accepted && !answer) {
      pendingRetry = pending;
      if (retryButton) retryButton.hidden = false;
    }
  } finally {
    if (authorityTimer) window.clearInterval(authorityTimer);
    if (activeRequest === request) setBusy(false);
    if (currentProfileAccessGeneration(expectedGeneration) && root && !root.hidden) textarea?.focus();
  }
}

async function submitQuestion(): Promise<void> {
  if (!textarea || activeRequest || interactionPending) return;
  if (rotateGuideDayIfNeeded()) return;
  const question = textarea.value.trim();
  if (!question) { setStatus(currentCopy().empty); return; }
  interactionPending = true;
  syncSendState();
  syncSourceControls();
  const expectedGeneration = profileAccessGeneration;
  try {
    if (!await requestCloudConsent()) return;
    if (rotateGuideDayIfNeeded()) return;
    if (!currentProfileAccessGeneration(expectedGeneration)) return;
    const chartAuthority = null;
    if (rotateGuideDayIfNeeded()) return;
    if (!currentProfileAccessGeneration(expectedGeneration)) return;
    const ids = { turnId: uuid(), operationId: uuid(), attemptId: uuid(), messageId: uuid() };
    const built = await buildTurnBody(question, ids, null);
    const user = appendMessage('user', question);
    const guide = appendMessage('guide', '');
    textarea.value = '';
    syncTextareaHeight();
    const pending: PendingTurn = {
      body: built.body, question, requestHistory: built.history, userMessage: built.userMessage,
      turnId: ids.turnId, attemptId: ids.attemptId, userArticle: user.article,
      assistantArticle: guide.article, assistantBody: guide.body,
      chartAuthority,
    };
    interactionPending = false;
    await runTurn(pending);
  } catch (error) {
    setStatus(friendlyFailure(error instanceof AssistantFailure ? error.code : 'temporarily_unavailable'));
  } finally {
    interactionPending = false;
    syncSendState();
    syncSourceControls();
  }
}

async function retryTurn(): Promise<void> {
  if (rotateGuideDayIfNeeded()) return;
  const prior = pendingRetry;
  if (!prior || activeRequest) return;
  const state = getSession();
  if (prior.body.contextEpoch !== state.contextEpoch || prior.body.baseRevision !== state.revision) {
    clearPendingRetry();
    setStatus(currentCopy().contextUpdated);
    return;
  }
  const nextAttemptId = uuid();
  const body = { ...prior.body, attemptId: nextAttemptId, retryOfAttemptId: prior.attemptId };
  await runTurn({ ...prior, body, attemptId: nextAttemptId });
}

/**
 * Where Tab wraps to inside the open drawer, or null to let the browser move
 * on: forward from the last control to the first, and back from the first
 * control, or from the dialog itself (which takes focus when the drawer
 * opens), to the last. Focus never leaves the drawer for the page behind it.
 */
export function wrappedFocus<T>(controls: readonly T[], active: unknown, back: boolean, dialog: unknown): T | null {
  if (!controls.length) return null;
  const first = controls[0];
  const last = controls[controls.length - 1];
  if (back) return active === first || (active != null && active === dialog) ? last : null;
  return active === last ? first : null;
}

function focusableControls(): HTMLElement[] {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>('button:not([hidden]):not([disabled]), textarea:not([disabled]), a[href]')]
    .filter((element) => element.getClientRects().length > 0);
}

function closeAssistant(restoreFocus = true): void {
  if (!root || root.hidden) return;
  abortRequest();
  dismissPendingConsent?.();
  dismissPendingCloudConsent?.();
  if (moreMenu && !moreMenu.hidden) toggleMoreMenu(false);
  root.hidden = true;
  launcher?.removeAttribute('aria-expanded');
  // A hidden opener (a search question, or a question carried across the
  // private reload) cannot take focus; the launcher does instead. The overlay
  // stack restores the page's scroll and returns focus without scrolling,
  // bringing the control into view only if it is off screen.
  const back = restoreFocus
    ? (opener && opener.isConnected && !opener.hidden && opener.getClientRects().length > 0 ? opener : launcher)
    : null;
  if (!popLayer('guide', { focus: back ?? false }) && back) back.focus({ preventScroll: true });
  opener = null;
}

/**
 * Escape, from the page's one overlay listener: an open more-menu closes
 * first, then Guide itself.
 */
function onGuideEscape(): void {
  if (moreMenu && !moreMenu.hidden) { toggleMoreMenu(false); moreButton?.focus(); return; }
  closeAssistant();
}

const PANEL_COPY = {
  en: { hide: 'Hide', expand: 'Expand Guide', compact: 'Make Guide smaller' },
  es: { hide: 'Ocultar', expand: 'Ampliar Guide', compact: 'Reducir Guide' },
  pt: { hide: 'Ocultar', expand: 'Ampliar Guide', compact: 'Reduzir Guide' },
  fr: { hide: 'Masquer', expand: 'Agrandir Guide', compact: 'Réduire Guide' },
  it: { hide: 'Nascondi', expand: 'Espandi Guide', compact: 'Riduci Guide' },
};

function syncGuideViewport(): void {
  if (!root || root.hidden) return;
  const viewport = window.visualViewport;
  const availableHeight = viewport?.height ?? window.innerHeight;
  root.style.height = `${availableHeight}px`;
  root.style.top = `${viewport?.offsetTop ?? 0}px`;
  root.toggleAttribute('data-keyboard-visible', document.activeElement === textarea && availableHeight < 520);
}

function applyPanelCopy(): void {
  const copy = PANEL_COPY[locale];
  if (closeButton) closeButton.textContent = `${copy.hide} ⌄`;
  const expanded = root?.hasAttribute('data-expanded') ?? false;
  expandButton?.setAttribute('aria-label', expanded ? copy.compact : copy.expand);
  expandButton?.setAttribute('aria-pressed', String(expanded));
  if (expandButton) { expandButton.textContent = locale === 'en' ? (expanded ? 'Smaller' : 'Expand') : (expanded ? '↙' : '↗'); expandButton.title = expanded ? copy.compact : copy.expand; }
}

function toggleMoreMenu(open?: boolean): void {
  if (!moreMenu || !moreButton) return;
  const next = open ?? moreMenu.hidden;
  moreMenu.hidden = !next;
  moreButton.setAttribute('aria-expanded', String(next));
}

function clearConversation(): void {
  abortRequest();
  const state = getSession();
  state.messages = [];
  state.nextSequence = 1;
  state.modelHistoryStartSequence = 1;
  state.revision += 1;
  state.contextRevision += 1;
  state.contextEpoch += 1;
  pendingRetry = null;
  saveSession();
  renderTranscript();
  setStatus();
  if (retryButton) retryButton.hidden = true;
}

function applyCopy(): void {
  const copy = currentCopy();
  applyPanelCopy();
  if (title) title.textContent = copy.title;
  launcher?.setAttribute('aria-label', copy.open);
  if (closeButton) closeButton.setAttribute('aria-label', copy.close);
  if (clearButton) { clearButton.setAttribute('aria-label', copy.clear); clearButton.title = copy.clear; clearButton.textContent = locale === 'en' ? 'Clear' : '⌫'; }
  if (intro) intro.textContent = copy.intro;
  if (sourcesRegion) sourcesRegion.setAttribute('aria-label', copy.context);
  if (pageSourceRemove) pageSourceRemove.setAttribute('aria-label', `${copy.removeSource}: ${copy.pageSource}`);
  if (pageSourceAdd) pageSourceAdd.textContent = `＋ ${copy.addPage}`;
  if (transcript) transcript.setAttribute('aria-label', copy.log);
  if (textarea) { textarea.setAttribute('aria-label', copy.input); textarea.placeholder = copy.placeholder; }
  if (sendButton) sendButton.textContent = copy.send;
  if (stopButton) stopButton.textContent = copy.stop;
  if (retryButton) retryButton.textContent = copy.retry;
  if (newlineHint) newlineHint.textContent = copy.newline;
  if (privacy) {
    const link = document.createElement('a');
    link.href = waitLinks(locale).privacy;
    link.textContent = copy.privacyLink;
    privacy.replaceChildren(document.createTextNode(`${copy.privacy} · `), link);
  }
  if (moreButton) { moreButton.setAttribute('aria-label', copy.more); moreButton.title = copy.more; }
  if (menuClearButton) menuClearButton.textContent = copy.clear;
  syncSourceControls();
}

function removePageSource(): void {
  if (!currentPage || activeRequest || interactionPending) return;
  const state = getSession();
  if (!state.removedPageSourceIds.includes(currentPage.sourceId)) {
    state.removedPageSourceIds.push(currentPage.sourceId);
    state.removedPageSourceIds = state.removedPageSourceIds.slice(-20);
    invalidateContext(true);
  }
  syncSourceControls();
  setStatus(currentCopy().contextUpdated);
}

function addPageSource(): void {
  if (!currentPage || activeRequest || interactionPending) return;
  const state = getSession();
  state.removedPageSourceIds = state.removedPageSourceIds.filter((id) => id !== currentPage!.sourceId);
  invalidateContext(false, true);
  syncSourceControls();
  setStatus();
}

function toggleTodaySky(): void {
  if (activeRequest || interactionPending) return;
  const state = getSession();
  state.todaySkyRemoved = !state.todaySkyRemoved;
  // Removing cuts the source's influence on later answers, like other source
  // removals; re-adding widens the visible scope, so cloud consent renews.
  if (state.todaySkyRemoved) invalidateContext(true);
  else invalidateContext(false, true);
  syncSourceControls();
  setStatus(state.todaySkyRemoved ? currentCopy().contextUpdated : '');
}

function toggleChart(): void {
  // Retired. Keeping this local seam cannot attach a personal chart.
  chartEnabled = false;
  syncSourceControls();
}

function build(): void {
  root = document.createElement('div');
  root.className = 'zassistant';
  root.hidden = true;
  root.addEventListener('click', (event) => { if (event.target === root) closeAssistant(); });
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const to = wrappedFocus(focusableControls(), document.activeElement, event.shiftKey, panel);
    if (to) { event.preventDefault(); to.focus(); }
  });
  panel = document.createElement('div');
  panel.className = 'zassistant__panel';
  panel.tabIndex = -1;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', 'zassistant-title');
  const header = document.createElement('header');
  header.className = 'zassistant__head';
  const headerIdentity = document.createElement('div');
  headerIdentity.className = 'zassistant__identity';
  title = document.createElement('h2');
  title.id = 'zassistant-title';
  title.className = 'zassistant__title';
  headerIdentity.append(createGuideAvatar('zassistant__avatar', 38), title);
  const headerActions = document.createElement('div');
  headerActions.className = 'zassistant__head-actions';
  clearButton = document.createElement('button');
  clearButton.type = 'button';
  clearButton.className = 'zassistant__clear';
  clearButton.textContent = '⌫';
  clearButton.addEventListener('click', clearConversation);
  closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'zassistant__close';
  closeButton.textContent = '✕';
  closeButton.addEventListener('click', () => closeAssistant());
  expandButton = document.createElement('button');
  expandButton.type = 'button';
  expandButton.className = 'zassistant__expand';
  expandButton.addEventListener('click', () => {
    root?.toggleAttribute('data-expanded');
    applyPanelCopy();
  });
  // Phones fold Clear into one small menu; the sheet is already full screen,
  // so Expand is not offered there (see assistant.css).
  moreButton = document.createElement('button');
  moreButton.type = 'button';
  moreButton.className = 'zassistant__more';
  moreButton.textContent = '⋯';
  moreButton.setAttribute('aria-haspopup', 'true');
  moreButton.setAttribute('aria-expanded', 'false');
  moreMenu = document.createElement('div');
  moreMenu.className = 'zassistant__menu';
  moreMenu.hidden = true;
  menuClearButton = document.createElement('button');
  menuClearButton.type = 'button';
  menuClearButton.addEventListener('click', () => { toggleMoreMenu(false); clearConversation(); });
  moreMenu.append(menuClearButton);
  moreButton.addEventListener('click', () => toggleMoreMenu());
  headerActions.append(clearButton, expandButton, moreButton, closeButton, moreMenu);
  header.append(headerIdentity, headerActions);
  intro = document.createElement('p');
  intro.className = 'zassistant__intro';
  sourcesRegion = document.createElement('div');
  sourcesRegion.className = 'zassistant__context';
  pageSourceChip = document.createElement('div');
  pageSourceChip.className = 'zassistant__source-chip';
  pageSourceText = document.createElement('span');
  pageSourceRemove = document.createElement('button');
  pageSourceRemove.type = 'button';
  pageSourceRemove.className = 'zassistant__source-remove';
  pageSourceRemove.textContent = '×';
  pageSourceRemove.addEventListener('click', removePageSource);
  pageSourceChip.append(pageSourceText, pageSourceRemove);
  pageSourceAdd = document.createElement('button');
  pageSourceAdd.type = 'button';
  pageSourceAdd.className = 'zassistant__source-add';
  pageSourceAdd.addEventListener('click', addPageSource);
  chartButton = document.createElement('button');
  chartButton.type = 'button';
  chartButton.className = 'zassistant__chart-chip';
  chartButton.hidden = true;
  chartButton.addEventListener('click', toggleChart);
  skyButton = document.createElement('button');
  skyButton.type = 'button';
  skyButton.className = 'zassistant__sky-chip';
  skyButton.addEventListener('click', toggleTodaySky);
  sourcesRegion.append(pageSourceChip, pageSourceAdd, skyButton, chartButton);
  transcript = document.createElement('div');
  transcript.className = 'zassistant__log';
  transcript.setAttribute('role', 'log');
  transcript.setAttribute('aria-live', 'polite');
  transcript.setAttribute('aria-relevant', 'additions text');
  status = document.createElement('p');
  status.className = 'zassistant__status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');
  form = document.createElement('form');
  form.className = 'zassistant__form';
  form.addEventListener('submit', (event) => { event.preventDefault(); void submitQuestion(); });
  textarea = document.createElement('textarea');
  textarea.addEventListener('focus', syncGuideViewport);
  textarea.addEventListener('blur', syncGuideViewport);
  textarea.className = 'zassistant__input';
  textarea.rows = 2;
  textarea.maxLength = MAX_INPUT;
  textarea.autocomplete = 'off';
  textarea.spellcheck = true;
  textarea.addEventListener('input', () => { syncTextareaHeight(); syncSendState(); });
  textarea.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault(); form?.requestSubmit();
    }
  });
  const actions = document.createElement('div');
  actions.className = 'zassistant__actions';
  newlineHint = document.createElement('span');
  newlineHint.className = 'zassistant__hint mono';
  retryButton = document.createElement('button');
  retryButton.type = 'button';
  retryButton.className = 'zassistant__retry';
  retryButton.hidden = true;
  retryButton.addEventListener('click', () => void retryTurn());
  sendButton = document.createElement('button');
  sendButton.type = 'submit';
  sendButton.className = 'zassistant__send';
  sendButton.disabled = true;
  stopButton = document.createElement('button');
  stopButton.type = 'button';
  stopButton.className = 'zassistant__stop';
  stopButton.hidden = true;
  stopButton.addEventListener('click', abortRequest);
  actions.append(newlineHint, retryButton, sendButton, stopButton);
  form.append(textarea, actions);
  privacy = document.createElement('p');
  privacy.className = 'zassistant__privacy';
  const reading = document.createElement('div');
  reading.className = 'zassistant__reading';
  reading.append(intro, sourcesRegion, transcript, status);
  panel.append(header, reading, form, privacy);
  root.append(panel);
  document.body.append(root);
  const shellLauncher = document.querySelector<HTMLButtonElement>('[data-guide-launcher]');
  if (shellLauncher) {
    // The privacy-neutral shell owns this listener and node. Adopting it keeps
    // the visible control stable and preserves focus restoration after the
    // drawer is loaded on demand.
    launcher = shellLauncher;
  } else {
    launcher = document.createElement('button');
    launcher.type = 'button';
    launcher.className = 'zguide-launcher';
    launcher.dataset.guideLauncher = '';
    launcher.setAttribute('aria-label', currentCopy().open);
    const name = document.createElement('span');
    name.className = 'zguide-launcher__label';
    name.setAttribute('aria-hidden', 'true');
    name.textContent = 'Guide';
    launcher.append(createGuideAvatar('zguide-launcher__avatar', 32), name);
    launcher.addEventListener('click', () => void openAssistant(undefined, launcher));
    document.body.append(launcher);
  }
  window.addEventListener('zodiacs:profile', onProfileDataChange);
  window.addEventListener('zodiacs:profile-access', onProfileAccessChange);
  window.addEventListener('storage', onGuideStorageChange);
  window.addEventListener('pagehide', suspendGuideForPageCache);
  window.addEventListener('pageshow', restoreGuideAfterPageCache);
  window.visualViewport?.addEventListener('resize', syncGuideViewport);
  window.visualViewport?.addEventListener('scroll', syncGuideViewport);
  window.addEventListener('resize', syncGuideViewport);
}

/** Mount the default-visible launcher; Guide opens only on deliberate action. */
export async function bootstrapGuide(requestedLocale?: string): Promise<void> {
  await ensureStylesheet();
  locale = normalizeLocale(requestedLocale);
  getSession();
  if (!root) build();
  syncPageBoundary();
  applyCopy();
}

/** Open the Guide drawer. Safe to call repeatedly on the same page. */
export async function openAssistant(requestedLocale?: string, from?: HTMLElement | null): Promise<void> {
  await bootstrapGuide(requestedLocale);
  rotateGuideDayIfNeeded();
  await ensureGuideAuthFence();
  hasUserOpened = true;
  applyCopy();
  refreshSavedChart();
  renderTranscript();
  const opening = root!.hidden;
  if (opening) opener = from ?? (document.activeElement as HTMLElement | null);
  root!.hidden = false;
  // One modal at a time, one counted scroll lock and one Escape listener for
  // the page (../overlay-stack); Guide no longer writes the page's overflow.
  if (opening) {
    dismissModalLayers('guide');
    pushLayer({ id: 'guide', modal: true, opener, onEscape: onGuideEscape, onReset: () => closeAssistant(false) });
  }
  const keyboardOpen = from?.matches(':focus-visible') ?? false;
  root!.toggleAttribute('data-keyboard-open', keyboardOpen);
  syncGuideViewport();
  launcher?.setAttribute('aria-expanded', 'true');
  setStatus();
  prefillFromOpener(from);
  // A touch open shows the conversation first, without summoning the phone
  // keyboard or scrolling the underlying page. Typing remains one tap away.
  if (window.matchMedia('(max-width: 560px)').matches && !keyboardOpen) panel!.focus({ preventScroll: true });
  else textarea!.focus({ preventScroll: true });
  track('guide_open');
}

/**
 * A quick-prompt opener may carry `data-assistant-prompt`. The text lands in
 * the visitor's own composer as an editable draft and nothing else: it is not
 * sent, not added to the page context, and never read from the URL or page
 * text (see `syncPageBoundary`). An existing draft is left alone.
 */
function prefillFromOpener(from?: HTMLElement | null): void {
  const prompt = from?.dataset?.assistantPrompt?.trim();
  // A hidden holder made only to carry a question is not needed afterwards.
  if (from?.hidden) from.remove();
  if (!prompt || !textarea || textarea.value.trim()) return;
  textarea.value = prompt.slice(0, 280);
  syncTextareaHeight();
  syncSendState();
}
