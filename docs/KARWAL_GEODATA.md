# Karwal at one to one: what is surveyed, what is not

Karwal (Abadi Talibpur), Dinanagar tehsil, Gurdaspur district, Punjab. Local frame: metres east and north of 32.0542 N, 75.4945 E, WGS 84.
Grid north is true north. In the game 36 units are one metre, `+x` is east and `−z` is north.

**The 1:1 claim covers** the lane centrelines, the bends and junctions, the 233 building footprints and the canal's course inside the area drawn below. **It does not cover**
wall heights and facades, courtyards inside plots, the gurdwara, field boundaries, the width of the canal, anything in Talibpur, or any person or house in the story.

![Survey over the built village](evidence/karwal-1to1/overlay.png)

*Filled shapes are roofs hit by probes dropped into the running game every half metre. The lines are the sources. No source imagery is in this picture or in the repository.*

## Sources

| What | Source | Read on | Rights | Confidence |
|---|---|---|---|---|
| Roads, lanes, gallis, paths, canal course | OpenStreetMap, digitised from the published map at zoom 18, 17 (and 16 for the Talibpur road) | 28 Dec 2026 | ODbL 1.0, © OpenStreetMap contributors | ±0.6 m at z18, ±1.2 m at z17, ±2.5 m at z16, plus OSM's own error, which nobody has measured here |
| Building footprints and heights | Google Open Buildings 2.5D Temporal, 2023 layer | 28 Dec 2026 | CC BY 4.0 | 4 m effective resolution. Outlines are rectangles fitted to a raster. Heights are ±1.5 m at best |
| Shape of the settled area, field pattern | Sentinel-2 cloudless 2016 by EOX | 28 Dec 2026 | CC BY 4.0, contains modified Copernicus Sentinel data | 10 m pixels: enough to see square holdings, not enough to place one |
| Government Primary School position, one block, four classrooms, pucca boundary wall | Public school record on icbse.com, with its DIGIPIN | 28 Dec 2026 | Facts only | The code names a cell about 3.8 m across |
| Point for the village name | Gazetteer point 32.05474 N, 75.49549 E | 28 Dec 2026 | Fact only | It falls on houses 265 m from the school, inside the same settlement |
| The name itself | villageinfo.in lists "Karwal Abadi" as the gram panchayat for Talabpur, Dinanagar tehsil | 28 Dec 2026 | Fact only | Confirms the pairing of the two names |

The map captures the vectors were traced from contain basemap pixels that are not ours to publish. They stay out of Git; only the derived metric vectors are committed
(`packages/world/karwal/karwal.json`). No family photograph, address or document was used or committed.

## Built against surveyed

`tools/karwal/compare.ts` probes the collision world a player walks on. It does not read the file the village was made from. Raw output: [`compare.json`](evidence/karwal-1to1/compare.json).

| Measure | Result |
|---|---|
| Fitted footprints against the source raster | IoU 0.833 (35,356 m² fitted, 35,283 m² in the raster) |
| Built walls against the fitted footprints, in a 430 × 390 m window | IoU 0.996 |
| Footprints standing in the present-day village | 233 of 233; one of them is the family courtyard, so it is open in the middle |
| Building in the game where the survey has none | 0.0% of built area |
| Lanes and roads whose surveyed centre line is clear and level | 11 of 11, every 2 to 3 m along 5.36 km |
| School code to school wall | 1.2 m |

The first run of this comparison found a fault. The canal had been drawn 15 m across, which put 270 m of the surveyed canal road in the water. No open source gives the canal's width,
but the road does limit it: its centre comes within 5.5 m of the canal's centre and needs 2 m for itself. The canal is now 7 m from lip to lip, the widest the survey allows, and the road is dry.

### Walking distances

| From | To | Straight | Walked in the game |
|---|---|---|---|
| Bus bend, main road (stand-in) | Family gate (fiction, on a surveyed plot) | 180 m | 212 m |
| Family gate (fiction, on a surveyed plot) | School door (surveyed) | 193 m | 238 m |
| Family gate (fiction, on a surveyed plot) | North lane, west corner (surveyed) | 79 m | 89 m |
| North lane, west corner (surveyed) | South-west corner (surveyed) | 172 m | 172 m |
| Family gate (fiction, on a surveyed plot) | Canal lane meets canal (surveyed) | 667 m | 716 m |
| Family gate (fiction, on a surveyed plot) | Talibpur road, last point (surveyed ±2.5 m) | 956 m | 1001 m |

## Labelled stand-ins and gaps

| Place | Status |
|---|---|
| Gurdwara | **Stand-in.** No open source marks it. The tallest surveyed footprint carries it. Nobody fights, sells or plays a minigame there |
| Family home | **Fiction** on a surveyed 15 m plot |
| Banyan, bus bend, Lohri ground | **Stand-ins** on ground the footprints show to be open |
| Canal width, depth and lining | **Unknown**, bounded as described above |
| Fields | The square killa grid (220 × 198 ft) and its north alignment follow the district's consolidated pattern. Which crop stands where, and each boundary, is invented |
| Tubewell, flour mill, well on the Talibpur road | **Fiction** |
| Talibpur school | **Stand-in** at the end of the surveyed road |
| Revenue (shamlat / lal lakir) boundary | Not found. The settled edge drawn is the outline of the building raster, 5.18 ha |
| Trees | Species are the district's (tahli, safeda, kikar, neem, bohr). Positions are invented |

What would close most of these: a walk round the village with a phone recording a track, the gurdwara's position, and the family's word on which plot is home.

## Three kinds of place

1. **Present day** (`k-lohri`, `k-return`, `k-last`): the survey above.
2. **Reconstruction** (`k-then`, `k-leave`): the same lanes with 1970s building stock. Which houses stood then is a guess drawn from distance to the old core. Mud plaster, no power lines, dirt lanes.
3. **Invented** (`k-mela`, `k-cab`, `k-room`, the `gate-*` memory, Lantern Cove, Amber Downs, the Hollow): not Karwal, and never captioned as Karwal.

## Reproduce

```sh
python3 tools/karwal/extract.py <captures> packages/world/karwal/karwal.json     # needs your own captures of the sources
npx tsx tools/karwal/compare.ts compare.json grid.bin
python3 tools/karwal/figure.py grid.bin compare.json overlay.png [mask.npz]
```

## Dressing is not survey

Everything left outside the houses (vehicles, animals, cots, washing, fires) is invented. It is placed only on the strip between a wall and its lane, so it narrows no surveyed way and is no part of any 1:1 claim.
