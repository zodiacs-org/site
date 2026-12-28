# The one plan of the stadium: 74 rows, one seat for each wallet that held
# the sign's token on 22 December 2026 (holders.json).
import json, math, os
ROWS, LOW, PITCH = 74, 34, .0862; HALF = math.radians(15 - 1.15)
def row(k):
    if k < LOW: return 10.4 + k * .155, .9 + k * .075
    j = k - LOW; return 10.4 + LOW * .155 + .55 + j * .155, .9 + LOW * .075 + .9 + j * .125
def cols(k): return int(2 * row(k)[0] * HALF / PITCH)
def rnd(n):
    n = (n ^ 61) ^ (n >> 16); n = (n * 9) & 0xffffffff; n ^= n >> 4; n = (n * 0x27d4eb2d) & 0xffffffff; n ^= n >> 15; return n / 4294967296
SEATS = []
for k in range(ROWS):
    c = cols(k)
    for i in range(c): u = (i + .5) / c * 2 - 1; SEATS.append((k + u * u * 1.6 + rnd(k * 997 + i * 31 + 7) * 1.9, k, u))
SEATS.sort()
data = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/holders.json'))['signs']; signs = json.load(open(os.path.dirname(os.path.abspath(__file__)) + '/signs.json'))
if __name__ == '__main__':
    print('seats per stand', len(SEATS)); 
    for s in signs: n = data[s['slug']]['holders']; print(s['slug'], n, 'reaches row', SEATS[min(n, len(SEATS)) - 1][1])
