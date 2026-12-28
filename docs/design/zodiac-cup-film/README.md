# The Zodiac Cup's stadium films and trophies

The source of the pictures in `public/assets/zodiac-cup/v1/film/` and
`trophy/`. They were drawn in Blender 5.3 (the `bpy` Python package) in
December 2026. Nothing here runs in a build: it is kept so the films can be
drawn again.

Every lit seat is one wallet that held the sign's token when `holders.json`
was read. The twelve stands stand in wheel order, with the leading sign at the
top.

- `stadium.py` draws the stadium, `layout.py` is its seating plan and
  `glyph-masks.json.gz` says which seats raise a card for the sign's symbol.
- `trophy.py` draws the glass trophy. `trophy_centre.py` is the small one that
  can stand on the pitch (the films leave it out).
- `signs.json` holds the twelve symbols and hues, as in `src/zodiac-cup/`.

With `pip install bpy==5.3.1 numpy fonttools`, run from an empty folder.
Pictures are written to `out/`, and finished frames are skipped.

```bash
F=<this folder>; s=leo
# a computer's film and last frame, 145 frames at 24 a second
python $F/stadium.py quick=1 lead=$s holder=none won=- frames=0:145:1 dir=$s/wide w=1280 h=800 spp=6
python $F/stadium.py quick=1 lead=$s holder=none won=- frames=144:145:1 dir=$s/wide-still w=2400 h=1500 spp=28
# the phone's
python $F/stadium.py quick=1 lead=$s holder=none won=- frames=0:145:1 dir=$s/tall tall=1 w=720 h=900 spp=6
python $F/stadium.py quick=1 lead=$s holder=none won=- frames=144:145:1 dir=$s/tall-still tall=1 w=1200 h=1500 spp=28
# the sign's own stand
python $F/stadium.py quick=1 lead=$s holder=none won=- frames=26:27:1 dir=$s/stand tall=1 w=1720 h=2150 crop=.16:.86:.27:.83 spp=24
# the trophy, and one month's mark on five sides of its base
mkdir -p out && python $F/trophy.py sign=$s tag=-bare w=1120 h=1400 spp=48
python $F/trophy.py sign=aquarius tag=-side-$s w=1120 h=1400 spp=48 won=$s.$s.$s.$s.$s turn=2 part=.2:.8:0:.34
```

The frames become H.264 with a soft glow on the brightest lights:

```bash
ffmpeg -framerate 24 -i out/$s/wide/%04d.png -filter_complex "format=gbrp,split[a][b];[b]curves=all='0/0 .78/0 1/.8',gblur=sigma=11[c];[a][c]blend=all_mode=screen,format=yuv420p" -c:v libx264 -preset veryslow -crf 28 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an $s.mp4
```

The site caches these files for a year, so new ones go in a new version folder
(`public/assets/zodiac-cup/v2/`, and `MEDIA` in `src/zodiac-cup/`).
