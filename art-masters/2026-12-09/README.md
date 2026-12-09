# Art masters, 2026-12-09

Full-size originals of the twelve sign paintings, the homepage hero picture and
film, and the assistant cards' daylight clock face, published on 2026-12-09.
The pictures are WebP at quality 93 at the size they were generated; the film
is the generated clip as delivered.

This branch is storage only. It is never merged into `main` and never deployed.
Cut page-sized copies from these files; do not enlarge the published copies.
`docs/platform/zodiacs-ai/CARD-ART.md` on `main` has each prompt and setting.

The build scripts read PNG files under their own names, so convert a file back
to PNG under the name in the last column before running one. The job id finds
the exact generated file on Higgsfield again.

| File | What it is | Higgsfield job | Script, and the name it reads |
|---|---|---|---|
| sign-plate.webp | The photographed clock face with its hand, Libra on the middle disc | 590ba50e-80ec-4815-9a03-386e895b9a10 | `scripts/build-sign-art.mjs --masters`, `plate.png` |
| sign-figure-aries.webp | Aries's sculpted figure on a plain ground | 1c587991-80a2-439d-9a4a-bc173aebc3ad | same, `fig-aries.png` |
| sign-figure-taurus.webp | Taurus | 78db2dab-712b-4cc3-9726-9d458632bc60 | same, `fig-taurus.png` |
| sign-figure-gemini.webp | Gemini | 219664ae-c2e5-4cc1-8fc3-9d51a900674f | same, `fig-gemini.png` |
| sign-figure-cancer.webp | Cancer | e9a23979-7dc1-4bae-9208-3f26204bbc3a | same, `fig-cancer.png` |
| sign-figure-leo.webp | Leo | 6159d065-1e4b-46da-a1b1-ea6ca0ddfa5b | same, `fig-leo.png` |
| sign-figure-virgo.webp | Virgo | cb01273e-33ee-41a9-8d11-eb443f4e5fec | same, `fig-virgo.png` |
| sign-figure-libra.webp | Libra, scales alone | d56a6b70-5515-4927-b2e7-6d29fdda2130 | same, `fig-libra.png` |
| sign-figure-scorpio.webp | Scorpio | 946df1af-1a9f-4a1b-b985-5146924eed20 | same, `fig-scorpio.png` |
| sign-figure-sagittarius.webp | Sagittarius | 647c79e8-7669-448d-abae-a9704011358e | same, `fig-sagittarius.png` |
| sign-figure-capricorn.webp | Capricorn | 74d4a46b-2570-4955-9d0c-e939b4b6ea4c | same, `fig-capricorn.png` |
| sign-figure-aquarius.webp | Aquarius | a0b0a79b-ddfc-4e61-8e85-6a8d5724a726 | same, `fig-aquarius.png` |
| sign-figure-pisces.webp | Pisces | e5c6d796-f453-4ebc-9bc8-ca037cc68a4f | same, `fig-pisces.png` |
| hero-picture.webp | The homepage clock, before the ornament between its discs | 7a70eecb-a9ee-44df-ab2e-c9cd409bf5ca | `scripts/build-hero-picture.mjs --picture` |
| hero-ornament.webp | The ornament laid between the discs | asset 66f87eb5-1cd6-4eb2-8f85-1babd58ee653 | `scripts/build-hero-picture.mjs --ornament` |
| hero-film-source.mp4 | The five-second clip the hero film is cut from | e50a3bc1-8ced-4f28-9d43-e2ab47698965 | `scripts/build-hero-film.mjs --source` |
| assistant-daylight-clockface.webp | The daylight clock face behind the assistant cards' light twins | d96e36ce-82bd-4648-b7ca-aea69dea0c20 | `scripts/build-card-art.mjs --sign-twins` |
