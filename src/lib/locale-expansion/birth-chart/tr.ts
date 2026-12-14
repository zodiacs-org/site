/**
 * Words of the held Turkish birth chart page, /tr/birth-chart/ (ZOD-533). An AI
 * draft in the copy deck's register (informal "sen", docs/i18n/staging/tr/
 * COPY-DECK.md), not yet read by a native speaker; the page is built only under
 * PUBLIC_LOCALE_EXPANSION_PREVIEW=tr and is noindex there.
 *
 * Sample sentences describe the sample chart of src/lib/sample-chart.ts (Güneş
 * Terazi'de 10. evde, Ay Koç'ta 4. evde, yükselen Oğlak), and tr.test.ts holds
 * them to it, so a change to the sample fails until these are rewritten.
 * Accuracy and privacy statements restate the reviewed English and Russian
 * pages' claims and nothing more (accuracy wording needs Dias's yes before
 * release).
 */
import { houseOrdinalTr, signInTr, signNameTr } from '../turkish-format';

export interface TurkishFaqItem {
  q: string;
  a: string;
  id?: string;
}

export const TURKISH_BIRTH_CHART_COPY = {
  title: 'Doğum haritası hesaplama: Güneş, Ay ve yükselen burcun',
  description: 'Doğum haritanı ücretsiz hesapla: Güneş, Ay, yükselen burç, gezegenler, evler ve anlamları. Tarayıcında hesaplanır, sade bir dille açıklanır.',
  imageAlt: 'Ücretsiz doğum haritası, Zodiacs.org',
  crumbs: 'Sayfa yolu',
  heading: 'Doğum haritanı ücretsiz çıkar.',
  lede: 'Doğum tarihini, saatini ve yerini gir: Güneş ve Ay burcunu, yükselen burcunu, gezegenlerini, evlerini ve ne anlama geldiklerini gör.',
  calculatedInBrowser: 'Tarayıcında hesaplanır. Hesap açman gerekmez.',
  formSeam: 'Hesaplama formu şimdilik yalnızca İngilizce.',
  noscript: 'Bu doğum haritası hesaplayıcısı JavaScript gerektirir. JavaScript\'i aç ve sayfayı yenile: Güneş, Ay, yükselen burç, gezegenler ve evler tarayıcında hesaplanır.',
  sample: 'Örnek sonuç',
  sampleWheel: 'Örnek doğum haritası çarkı',
  place: 'Chicago',
  proofLead: 'Gerçek bir hesaplama, bir çizim değil.',
  fullMoon: (hours: number) => `Bu kişi bir dolunaydan yaklaşık ${hours} saat sonra doğmuş; bu yüzden Güneş ve Ay çarkta neredeyse tam karşı karşıya duruyor.`,
  whatKicker: 'Ne elde edersin',
  whatTitle: 'Haritan, okudukça açıklanır',
  whatLede: 'Yukarıdaki örnek haritayı sonuç sayfanın gösterdiği sırayla görüyorsun: önce Güneş, Ay ve yükselen burç, sonra çark ve her konumun tam derecesi.',
  sunRole: 'kimlik',
  moonRole: 'duygular',
  risingRole: 'ilk izlenim',
  sunText: (house: number) => `Adalet, iş birliği ve denge duygusu bu kişinin merkezinde. Güneş ${houseOrdinalTr(house)}de olduğu için bu en çok iş hayatında ve topluluk önünde görünür.`,
  moonText: (slug: string, house: number) => `Duygular hızlı ve açık gelir. Ay ${signInTr(slug)} ve ${houseOrdinalTr(house)}de olunca sorulacak iyi bir soru şu: evde açıkça konuşmaya nerede yer var?`,
  risingText: (slug: string) => `Yükseleni ${signNameTr(slug)} olan biriyle tanışan kişi önce sağlam, becerikli ve biraz mesafeli birini görür, sıcaklığı sonra fark eder. Yükselen burç evlerin nereden başladığını da belirler.`,
  signLinkTitle: 'Burç rehberi',
  positions: 'Tam konumlar',
  degree: 'Derece',
  retrograde: 'retro',
  aspects: 'En dar açılar',
  more: (count: number) => `${count} açı daha`,
  notes: [
    ['Burçlar', 'On iki burç dış halkayı oluşturur. Her gezegen bunlardan birinde durur.'],
    ['Evler', 'Hayatın on iki alanı, yükselen burcundan başlayarak sayılır. Tüm Burç evlerinde her burç bir evdir.'],
    ['Gezegenler', 'Her biri kendi tam derecesinde. Güneş, Ay ve yükselen burç hikâyenin büyük kısmını anlatır.'],
    ['Açılar', 'Gezegenler arasındaki çizgiler bir konuşma gibi okunur: üçgenler akar, kareler zorlar, karşıtlar pazarlık eder.'],
  ] as const,
  ntKicker: 'Doğum saati',
  ntTitle: 'Doğum saatini bilmiyor musun? Haritanı yine de çıkarabilirsin.',
  ntLede: 'Pek çok kişi bilmiyor. Neyin değiştiği tam olarak şöyle, böylece haritanda hiçbir şey tahmin olarak kalmaz.',
  withTime: 'Saatle',
  withoutTime: 'Saatsiz',
  timeUnknown: 'saat bilinmiyor',
  moonAllDay: (slug: string) => `${signNameTr(slug)}, gün boyu`,
  moonTwo: 'İki olası burç',
  known: ['Biliyorum', 'Haritanın tamamı: yükselen burç, on iki ev ve tam derecesiyle Ay.'],
  rough: ['Aşağı yukarı biliyorum', 'En iyi tahminini gir. Gezegenler bir saatte çok az hareket eder; yükselen burç yaklaşık iki saatte bir değişir, bu yüzden ilk o oynayabilir.'],
  unknown: ['Bilmiyorum', "Güneş'ini, gezegenlerini ve açılarını öğle saatine göre alırsın. Yükselen burcu ve evleri göstermeyiz; Ay o gün burç değiştirdiyse iki olasılığı da gösteririz."],
  whereLabel: 'Nereye bakabilirsin:',
  whereText: 'doğum belgesi, bebeklik defteri, bir hastane kaydı ya da ailen. Saati sonra ekleyip haritanı yeniden hesaplayabilirsin.',
  trustTitle: 'Gizlilik baştan düşünüldü.',
  trustLede: 'Hesap yok, kayıt yok, sunucularımızda bir harita hizmeti yok.',
  trust: [
    ['Tarayıcında hesaplanır', 'Haritanın tamamı cihazında hesaplanır. Doğum bilgilerinin gönderileceği bir sunucu hizmeti yok.'],
    ['Bu cihazda kalır', 'Bir haritayı kaydedersen burada kalır. Bir hesapla eşitlemek ayrı bir seçimdir ve yalnızca giriş yaptıktan sonra olur.'],
    ['Gökyüzüyle karşılaştırılır', 'Konumlar NASA JPL referans verileriyle, tarihî saat dilimleri ve GeoNames yer verileriyle karşılaştırılır. Her sonuç hangi verilerle hesaplandığını söyler.'],
  ] as const,
  methodLink: 'Haritalar nasıl hesaplanır',
  faqHeading: 'Doğum haritası hakkında sorular',
  closeTitle: 'Haritan yaklaşık yirmi saniye sürer.',
  closeText: 'Doğum tarihi, saati ve yeri. Tarayıcında, sana özel.',
  closeAction: 'Ücretsiz doğum haritanı çıkar',
} as const;

/** The reviewed answers' Turkish draft; the page's FAQPage JSON-LD restates the same list. */
export const TURKISH_BIRTH_CHART_FAQ: readonly TurkishFaqItem[] = [
  {
    q: 'Doğum haritası nedir?',
    a: 'Doğum haritası, doğduğun anda ve doğduğun yerde gezegenlerin Dünya\'dan bakıldığında nerede olduğunu gösteren bir çizimdir. Güneş\'i, Ay\'ı, yükselen burcu, Merkür\'den Plüton\'a gezegenleri ve on iki evi gösterir.',
  },
  {
    q: 'Doğum saatimi tam olarak bilmem gerekir mi?',
    a: 'Yükselen burç ve evler için evet: yükselen burç yaklaşık iki saatte bir değişir. Saat bilinmiyorsa konumlar için yerel saatle 12:00\'yi esas alırız ve yükselen burcu, köşe noktalarını ve evleri göstermeyiz. Ay bir gün içinde burç değiştirebilir; Ay gün boyu tek burçta kaldıysa sonuç o burcu söyler, o gün burç değiştirdiyse iki burcu da gösterir. En iyi kaynaklar doğum belgesi, bir hastane kaydı ya da ailendir.',
  },
  {
    q: 'Hesaplama ne kadar doğru?',
    a: 'Gezegen konumları bir astronomi motoruyla hesaplanır ve NASA JPL referans verileriyle derecenin yüzde biri düzeyinde karşılaştırılır. 1970\'ten beri saat değişiklikleri tarayıcının ya da cihazın sağladığı IANA geçmişinden alınır; daha öncekiler ise sabitlenmiş bir IANA sürümünden, saatleri sonradan başka bir şehrinkiyle aynı olan yerler için veri tabanının ayrı tuttuğu eski kayıtlarla birlikte alınır. Veri tabanını hazırlayanlar bu kayıtları daha az güvenilir sayar. Bölge saatinden önceki doğumlar için doğum yerinin boylamından hesaplanan yerel ortalama saat kullanılır.',
  },
  {
    q: 'Doğum bilgilerime ne oluyor?',
    a: 'Haritanın tamamı tarayıcında hesaplanır: hesaplayıcı haritalar için bir sunucu hizmetine başvurmaz ve hesap gerekmez. Kaydettiğin bir harita önce bu cihazda kalır. İsteğe bağlı eşitleme yalnızca seçtiğin kayıtlı haritaları ve yalnızca giriş yaptıktan sonra gönderir.',
  },
  {
    q: 'Tüm Burç evleri mi, Placidus mu?',
    a: 'Tüm Burç sistemi daha eski ve okunması daha kolaydır: her ev bir burcun tamamını kaplar. Placidus evleri yükselme zamanlarına göre böler, bu yüzden büyüklükleri değişir. İkisini de dene: gezegenler yerinden oynamaz, yalnızca evlerin sınırları değişir.',
    id: 'houses',
  },
];

/** Every visible string of the page, for the copy checks in tr.test.ts. */
export function turkishBirthChartStrings(sample: { sunHouse: number; moonSlug: string; moonHouse: number; risingSlug: string; hoursAfterFullMoon: number | null }): string[] {
  const c = TURKISH_BIRTH_CHART_COPY;
  const flat: string[] = [];
  for (const value of Object.values(c)) {
    if (typeof value === 'string') flat.push(value);
  }
  for (const [title, text] of c.notes) flat.push(title, text);
  for (const [title, text] of c.trust) flat.push(title, text);
  flat.push(...c.known, ...c.rough, ...c.unknown);
  flat.push(c.sunText(sample.sunHouse), c.moonText(sample.moonSlug, sample.moonHouse), c.risingText(sample.risingSlug));
  flat.push(c.moonAllDay(sample.moonSlug), c.more(12));
  if (sample.hoursAfterFullMoon !== null) flat.push(c.fullMoon(sample.hoursAfterFullMoon));
  for (const { q, a } of TURKISH_BIRTH_CHART_FAQ) flat.push(q, a);
  return flat;
}
