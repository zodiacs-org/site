# Portuguese weekly and monthly horoscopes: AI review, 2026-12-03 (ZOD-433, stage 1)

**Status: released on 2026-12-03 (ZOD-433 stage 2), AI reviewed.** Stage 1 fixed the copy; stage 2 released `horoscope-weekly` and `horoscope-monthly` for `pt` in `src/data/locale-expansion-publication.json` (reviewType `ai`, reviewedAt 2026-12-03). The love family and the other periods stay held. Publishing is covered by Dias's delegation (ZOD-416).

Reviewer: an AI review pass, reading as a demanding native editor would (Brazilian Portuguese with "você", as the live pages write it). It did not write the copy. This is not a review by a native speaker.

## What was read

The twenty-four Portuguese pages of the two families, every visible word, from the built HTML of a preview build (`PUBLIC_LOCALE_EXPANSION_PREVIEW=es,pt npm run build`) for the week of 30 November to 6 December 2026 and the month of December 2026: title, description, kicker, headings, body, the reading confidence line, the sky list, the method line, the link labels, the FAQ and the structured data. Each was read beside its English twin.

- `/pt/horoscopes/{aries, taurus, gemini, cancer, leo, virgo, libra, scorpio, sagittarius, capricorn, aquarius, pisces}/weekly/` beside `/horoscopes/{sign}/weekly/`
- `/pt/horoscopes/{sign}/monthly/` beside `/horoscopes/{sign}/monthly/`

There is no separate weekly or monthly hub: the period pages are reached from the sign's daily page (`/pt/horoscopes/{sign}/`, already live), whose "Semana" and "Mês" links point at the English pages, with the cue "Semana e mês, por enquanto em inglês", until these families are released; the links and the cue switch on their own then.

The pages change every week and every month, so the templates every edition can print were read as well. A script rendered the monthly and weekly writers (`src/lib/locale-expansion/horoscope/pt.ts`) for all twelve signs over synthetic months holding every event kind: each planet's ingress into every sign, retrograde and direct stations (Vênus included), new and full Moons, solar and lunar eclipses, and the five aspects with both bodies in one house and in two, with the Sun and the Moon as either body; and the weekly opening with and without a midweek Moon, in a week that starts on the first of the month. Every distinct sentence was read.

## Computed facts checked against the English twin

| Fact | English | Portuguese | Match |
|---|---|---|---|
| Week | 2026-11-30 to 2026-12-06 (Monday to Sunday, UTC) | de 30 de novembro a 6 de dezembro | yes |
| Moon through the week | noon-UTC positions: Leo (Mon 30 Nov), Libra (Thu 3 Dec), Scorpio (Sun 6 Dec); "moves through partners by Thursday, and closes on shared finances" | Leão; "na quinta-feira, ela já está em Libra"; "a semana termina com a Lua em Escorpião" | yes. These are snapshots, not ingresses: the Moon entered Libra on Wednesday 2 December, about 21:00 UTC, and Scorpio on Saturday 5 December, about 05:00 UTC, so the text names no day on which it enters or arrives (see the stage 2 correction below) |
| Sun trine Saturn | 30 Nov 2026, 06:05 UTC (NASA 06:05:38) | 30 de novembro, às 06:05 UTC | yes |
| Houses (weekly) | Aries: Moon 5, 7, 8; Sun trine Saturn joins 9 and 1 | Áries: casa 5, 7, 8; viagens e imagem | yes, and Touro, Virgem, Escorpião by hand |
| Month | December 2026 | dezembro de 2026 | yes |
| New Moon | 9 Dec, 00:51 UTC, Sagittarius | 9 de dezembro, às 00:51 UTC, Sagitário | yes |
| Full Moon | 24 Dec, 01:28 UTC, Cancer | 24 de dezembro, à 01:28 UTC, Câncer | yes |
| Stations | Saturn direct 10 Dec (Aries), Neptune direct 12 Dec (Aries), Jupiter retrograde 13 Dec (Leo) | the same days and signs; 23:31, 22:18, 00:56 UTC in the sky list | yes (NASA instants) |
| Ingresses | Venus into Scorpio 4 Dec, Mercury into Sagittarius 6 Dec, Sun into Capricorn 21 Dec, Mercury into Capricorn 25 Dec | the same | yes |
| Aspects in the sky list | thirteen in the month's transit catalog (`transitsFor`, NASA instants), which the English page is written from | the same thirteen at the same minutes | yes |

## Findings and changes

| # | Text as built | Problem | Change (at the source) |
|---|---|---|---|
| 1 | New Moon (template): "Bom momento para plantar algo novo nas viagens, nos estudos e nas suas crenças."; "É um bom começo para o dinheiro compartilhado, as dívidas e a confiança íntima." | "Plantar algo novo nas dívidas", "um bom começo para as dívidas": the house list cannot take the verb | "Bom momento para começar algo novo no que diz respeito ao dinheiro compartilhado, às dívidas e à confiança íntima."; "Boa data para dar o primeiro passo em relação às viagens, aos estudos e às suas crenças." |
| 2 | Full Moon: "Algo que vinha amadurecendo no lar, na família e na sua vida privada chega ao ponto." | "Chegar ao ponto" is "get to the point" | "… chega ao auge." |
| 3 | Monthly opening: "Nos horóscopos mensais, o seu signo solar vale como casa 1; por essa conta, dezembro de 2026 gira em torno das viagens …" | States a rule about every monthly horoscope; "por essa conta" is loose | "Dezembro de 2026 para Áries. As casas são contadas a partir do seu signo solar, que vale como casa 1. Por essa contagem, o mês gira em torno das viagens …" (matches the Spanish opening) |
| 4 | "Leão brilha mais quando o conteúdo está pronto antes de subir ao palco." | Reads as if the content goes on stage | "Leão brilha mais quando sobe ao palco com o conteúdo já pronto." (`KEY.leo`, also on the tomorrow and 2027 pages) |
| 5 | FAQ: "Serve se eu não sei a minha hora de nascimento?" | A condition about the reader takes the future subjunctive | "Serve se eu não souber a minha hora de nascimento?" (every period page) |
| 6 | Kicker on a week or day that starts on the first of a month: "1 de fevereiro de 2027" | Brazilian Portuguese writes "1º de" (the body already did) | "1º de fevereiro de 2027": `dayMonth` and `dayMonthYear` in `horoscope/format.ts` now write "1º de" for Portuguese, as they write "1er" for French |
| 7 | Monthly kicker "Mês", under a breadcrumb that already ends in "Mês" | Says nothing; the weekly kicker gives the dates | The month: "Dezembro de 2026" (`LocalizedHoroscopePeriod.astro`, every locale's monthly page) |

"Você" throughout, Brazilian vocabulary ("ligações", "e-mails", "no dia a dia", "meio-termo"), the contractions in every template ("no", "à", "às", "pelo"), "Vênus retrógrada", "à 01:28" against "às 00:51", "Lua cheia" and "Lua nova" as the released full Moon page writes them, "faz quadratura com", "faz trígono com", "faz oposição a" and "fica retrógrado", and "1º" in the body, the titles and the description are right. No dashes, no leftover English in the copy; nothing about money advice, betting, health or guarantees (the second and eighth houses name resources and debts as life areas); nothing romantic aimed at minors. Every one of the twenty-four pages carries "Confiança da leitura 40%".

## Stage 2 correction (independent review of #1348)

The Portuguese weekly opening read "…; por volta de quinta-feira, passa para os relacionamentos…; no fim da semana, chega ao dinheiro compartilhado…"; the Spanish one, after stage 1, "y el domingo llega a Escorpio". The weekly opening rests on the Moon's noon-UTC positions for Monday, Thursday and Sunday, not on its ingresses: the Moon entered Libra on Wednesday 2 December (about 21:00 UTC) and Scorpio on Saturday 5 December (about 05:00 UTC), so naming a day on which the Moon passes or arrives was not supported by the data, and the same error would have recurred every week. The opening now says no more than the English ("moves through … by Thursday, and closes on …"): "Na quinta-feira, ela já está em Libra, no terreno …, e a semana termina com a Lua em Escorpião, no terreno …." It now names all three signs, as the Spanish does. The Spanish, French, Italian and Russian openings, built from the same snapshots, had the same weakness ("por volta de quinta-feira, passa para", "no fim da semana, chega", "Vers jeudi, elle passe", "verso giovedì si sposta", "Ближе к четвергу Луна переходит", "К концу недели Луна приходит") and now read "já está", "est déjà", "entro giovedì si è già spostata", "К четвергу Луна уже". `horoscope/weekly-opening.test.ts` holds every locale and sign to it: the opening never names the day of the last snapshot, and a weekday it names comes with "already".

The same review also changed the fifth house's first step from "Separe um tempo para algo que você faz só por gosto" to "… algo que você faça só por gosto": an indefinite "algo" takes the subjunctive.

## Correction after release (ZOD-447, 2026-12-04)

The independent review of #1358 found the same repeats on the live Portuguese monthly pages: "Há atrito entre as duas áreas; ajuste uma antes de forçar a outra." twice under "Aspectos exatos" (two squares), and the frame "De um lado, …; do outro, …" on every aspect. The meaning of an event was chosen with no memory of the page (the page remembered finished sentences, so the same mold with another house passed, and when a set ran out it fell back to its first line). The Portuguese writer now keeps track of what a page has said, by wording rather than house (`src/lib/locale-expansion/horoscope/fresh.ts`), with more wordings for fast ingresses, lunations, aspect frames and aspect tones; the first event of each kind keeps the wording it had, and the dated fact always stays. `horoscope/no-repeats.test.ts` now renders every catalog month from 2026 to 2030 for all twelve signs in es, pt, fr, it and ru, with the monthly writer and with weeks cut from the same catalog for the weekly writer, and fails if a page says a sentence twice or a paragraph opens two undated sentences with the same three words.

Leo, December 2026, "Aspectos exatos", as built: "No dia 4 de dezembro, às 07:02 UTC, Mercúrio faz quadratura com Júpiter. De um lado, o lar, a família e a sua vida privada; do outro, a sua imagem, os seus começos e a impressão que você causa. Há atrito; ajuste uma coisa antes de forçar outra. No dia 4 de dezembro, às 19:28 UTC, Marte faz quadratura com Urano. O aspecto liga os seus recursos, o que você valoriza e o que traz estabilidade às amizades, aos grupos e aos planos para o futuro. Uma tensão pede um ajuste, não um empurrão. No dia 7 de dezembro, às 10:15 UTC, Mercúrio faz trígono com Netuno. A ligação passa pelo prazer e pelas viagens. As coisas fluem; bom momento para avançar sem forçar. No dia 8 de dezembro, às 10:29 UTC, Mercúrio faz oposição a Urano. Entram em jogo o prazer, o romance e o que você cria por gosto, por um lado, e as amizades, os grupos e os planos para o futuro, por outro. Há dois puxões em sentidos opostos; procure o meio-termo."

A second independent review (B3) found that a first draft of the third frame, "Ficam ligados …", put a masculine participle before two feminine themes ("Ficam ligados as viagens e a sua imagem", 107 times over 2026 to 2030). The frame now reads "A ligação passa pelo …, pelas …", which agrees with nothing, and `no-repeats.test.ts` renders every frame of every locale for every pair of houses and fails on a participle that would have to agree with them.

## Found and not changed

For the owner (disclaimer wording, not changed here):

- The confidence note reads "O número diz o quanto são específicos os dados em que a leitura se apoia (aqui, só o signo solar), e não a chance de algo acontecer." The word order is stiff; "O número indica o quanto os dados da leitura são detalhados (…)" would read more naturally. The same wording is live on other Portuguese pages, and how the label is explained is Dias's to approve. **Stage 2, owner-approved (ZOD-416, 3 December 2026):** "o quanto são específicos" became "o quanto são detalhados", nothing else in the note changed, on these period pages and on the Portuguese full and new Moon pages, which share the sentence (`horoscope/pt.ts`, `lunation/pt.ts`); the released `/pt/full-moon/2026-12-24/` changes with it. The year sky and seasons pages word their notes differently and keep them.

For stage 2 or a later job:

- The monthly "Aspectos exatos" section writes only the month's first four aspects (this December, 4 to 8 December), while the sky list holds all thirteen. Nothing it says is wrong, but the heading reads as the whole list; a heading such as "Primeiros aspectos exatos do mês", or a choice by weight rather than by date, is a structural change left for a decision.
- If the English weekly's opening passage ever rests on fewer than two Moon positions, the Portuguese writer would open with its midweek line ("No meio da semana, …"). It does not happen in the current program; a guard would be a small change in `weekly`.
- The Astrofolio navigation description (`src/components/SiteNav.astro`) contains an em dash; owner-approved navigation copy, already live.

Live pages: none of these changes reaches a released page. The Portuguese "1º" in `format.ts` is also used by the released `/pt/learn/zodiac-dates/` page and by the full and new Moon pages. The visible text of every built Spanish and Portuguese zodiac dates, full Moon and new Moon page was compared before and after: the released ones (`/pt/learn/zodiac-dates/`, `/pt/full-moon/2026-12-24/`) are unchanged; nine held Portuguese Moon previews that print a first of the month (for example `/pt/full-moon/2026-02-01/`, "1 de fevereiro de 2026") now read "1º de", which a later Moon release gets for free.

## What an AI review cannot catch

An AI reading AI copy catches grammar, agreement, contractions and calques, and can check every number. It does not reliably catch tone, or what a reader in São Paulo or Recife would find stiff or too European. Templated copy also repeats: a reader who follows the week and the month for one sign will meet the same advice lines often. The first reader report of odd wording should be fixed at the source.
