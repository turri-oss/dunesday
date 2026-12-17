# Dunesday Pixel-Art Sprites

Each character is 1x1 pixel in its palette; `.` (or any unmapped character) is transparent.

## Skier, Santa Hat & HUD Life (`src/ui/sprites.ts`)

Palette:
- `g`: `#2f6b2a` (cloak green)
- `G`: `#1d4a1a` (dark green)
- `m`: `#9aa3ad` (metal)
- `M`: `#5c636b` (dark metal)
- `w`: `#f4f4f4`
- `k`: `#111111`
- `r`: `#c0392b`
- `e`: `#7cfc00` (eye glow)

`skierBase` (11x15):
```text
...GgggG...
..GgmmmgG..
..GmMmMmG..
..GmekemG..
..GmmmmmG..
..GmMkMmG..
.GgMmmmMgG.
GggmmmmmggG
GgmmMgMmmgG
GgmgggggmgG
GgmgGgGgmgG
.gmgGgGgmg.
..gMMgMMg..
..gMM.MMg..
..MM...MM..
```

Skis appended below `skierBase` (making 11x18):
- `down`:
```text
..rr...rr..
..rr...rr..
..rr...rr..
```
- `left`:
```text
rrr....rrr.
.rrr....rrr
...........
```
- `right`:
```text
.rrr....rrr
rrr....rrr.
...........
```

`crash` (11x11):
```text
...........
...........
..r.....r..
...r...r...
GgggmmmmggG
GgmmmekemgG
GgmMmmmMmgG
GgggMkMgggG
.GgggggggG.
..MM.r.MM..
.....r.....
```

`hat` (11x4, `HAT_OFFSET_Y = -3`, palette: `h` = resolved hat hex colour, `w` = `#f4f4f4`, cached up to 128 colours):
```text
.......ww..
.....hhhw..
...hhhhh...
..wwwwwww..
```

`life` (6x6, HUD life icon):
```text
.wwww.
wwwwww
wkwwkw
wwwwww
.wkkw.
.w.w..
```

## World Element Sprites (`src/ui/world/*/sprites.ts`)

### Cactus (`8x10`)
Palette: `c: '#3f8f3a'`, `C: '#26612a'`
```text
...cc...
..cCcc..
c.cccc..
cccccc.c
.cCccccc
..cccc..
..cCcc..
..cccc..
..cccc..
..CCCC..
```

### Coin (`5x5`)
Palette: `y: '#ffd23f'`, `Y: '#c99a00'`
```text
.yyy.
yYyYy
yYYYy
yYyYy
.yyy.
```

### Flag (`5x6`)
Palette: `k: '#111111'`, `g: '#2f6b2a'`, `G: '#1d4a1a'`
```text
kgggg
kgggG
kgg..
k....
k....
k....
```

### Ramp (`13x5`)
Palette: `o: '#e07b28'`, `b: '#6b3d1c'`
```text
..........ooo
.......ooooob
....oooooobbb
.oooooobbbbbb
oobbbbbbbbbbb
```

### Rock (`8x5`)
Palette: `s: '#bfa06a'`, `S: '#7d6a48'`
```text
..ssss..
.ssssSs.
sssSSsSs
sSSsSSSS
.SSSSSS.
```

### Sandworm (`22x24`, two alternating frames)
Palette: `b: '#6b3d1c'`, `B: '#3e2410'`, `o: '#e07b28'`, `w: '#f4f4f4'`, `k: '#111111'`, `r: '#c0392b'`, `s: '#bfa06a'`, `S: '#7d6a48'`

`worm1`:
```text
......BBBBBBBBBB......
....BBooooooooooBB....
...BoobbbbbbbbbbooB...
..BobbbwkkkkkkwbbboB..
..BobbwkrrrrrrkwbboB..
.BobbwkrkkkkkkrkwbboB.
.BobbkrkkwkkwkkrkbboB.
.BobbkrkkkkkkkkkrkbboB
.BobbkrkkwkkwkkrkbboB.
.BobbwkrkkkkkkrkwbboB.
..BobbwkrrrrrrkwbboB..
..BobbbwkkkkkkwbbboB..
...BoobbbbbbbbbbooB...
....BBooooooooooBB....
...BbbbbBBBBBBbbbbB...
..BoobbbbbbbbbbbbooB..
..BbbbbBBBBBBBBbbbbB..
.BoobbbbbbbbbbbbbbooB.
.BbbbbBBBBBBBBBBbbbbB.
.BoobbbbbbbbbbbbbbooB.
sSBBBBbbbbbbbbbbBBBBSs
ssSSSSBBBBBBBBBBSSSSss
.ssssSSSSSSSSSSSSssss.
...ssssssSSSSssssss...
```

`worm2`:
```text
......BBBBBBBBBB......
....BBooooooooooBB....
...BoobbbbbbbbbbooB...
..BobbbkwkkkkwkbbboB..
..BobbkrwrrrrwrkbbboB.
.BobbkrkwkkkkwkrkbboB.
.BobbkrkkkkkkkkkrkbboB
.BobbkrkkwkkwkkrkbboB.
.BobbkrkwkkkkwkrkbboB.
..BobbkrwrrrrwrkbboB..
..BobbbkwkkkkwkbbboB..
...BoobbbwkkwbbbbooB..
....BbbbbbbbbbbbboB...
....BBooooooooooBB....
..BbbbbBBBBBBBbbbbB...
.BoobbbbbbbbbbbbooB...
..BbbbbBBBBBBBBbbbbB..
..BoobbbbbbbbbbbbbbooB
.BbbbbBBBBBBBBBBbbbbB.
.BoobbbbbbbbbbbbbbooB.
SsBBBBbbbbbbbbbbBBBBsS
ssSSSSBBBBBBBBBBSSSSss
..sssSSSSSSSSSSSSsss..
....sssssSSSSsssss....
```

### Skull (`6x6`)
Palette: `w: '#f4f4f4'`, `k: '#111111'`
```text
.wwww.
wwwwww
wkwwkw
wwwwww
.wkkw.
.w.w..
```

### Tumbleweed (`7x7`)
Palette: `b: '#6b3d1c'`, `B: '#3e2410'`
```text
..bBb..
.b.B.b.
bB.b.Bb
B.bBb.B
bB.b.Bb
.b.B.b.
..bBb..
```
