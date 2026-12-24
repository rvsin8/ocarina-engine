# Character references

Every person and dog in the supplied photographs has a character in the game: 41 people and 2 corgis, from 16 images.

The photographs are private. They are not in this repository, and nothing here identifies anyone. Ids describe an outfit or a role.

## Read this first

- **These are stylised sculpts, not likenesses.** They keep build, hair, facial hair, clothing and accessories. They do not reproduce a
  face, and none of them should be described as matching a photo.
- **One entry per person per photo.** The same person may appear twice under different clothes. Nobody was matched across photos by face.
- **Names are invented.** They are common names from Africa, South America and Asia, dealt out in list order. The hero is simply Papa. They are not the names of
  the people in the photos and say nothing about where anyone is from. This repository is public, so do not commit real names. To merge
  duplicates, delete an entry in `packages/world/npcs/cast.ts`.
- **There is one hero.** Everybody plays as Papa, the elder in the orange turban (`HERO` in `save.ts`). Everyone else is a villager.
- **Children are never fighters.** The two small children are friendly villagers.

## How they are made

Blender was not available, so `tools/sculpt/` builds characters in Python: a parametric body, face, hair and clothing as signed-distance
shapes, turned into a mesh, decimated, unwrapped, baked to textures, and skinned to one shared 27-joint skeleton. Output is GLB, typically
15 to 20 thousand triangles and 350 to 500 KB; the hero has a finer face and beard, 32 thousand and 600 KB. All of them share one library of original animations.

```sh
python -m venv tools/.venv && tools/.venv/bin/pip install numpy numba xatlas fast-simplification scikit-image pillow
tools/.venv/bin/python tools/sculpt/cast.py corgi-dad   # rebuild one
node tools/pack-models.mjs                              # compress
```

A character is one row in `tools/sculpt/cast.py`: height, build, hair, facial hair, garments, colours, accessories.

## Cast

Skin, hair and fabric colours were matched to the photo by eye unless noted.

| Setting in the photo | Id | What is kept |
|---|---|---|
| Limousine | `coral-gown` | Coral lace mermaid gown with open back, dark shoulder-length curls, sparkly headband |
| | `black-tux` | Black tuxedo, coral bow tie and vest, red boutonnière |
| Waterfront bench | `corgi-dad` | Shaved head, full dark beard, chunky cream pullover, grey sweatpants |
| | the two corgis | One red and white, one black tricolour. They follow the hero |
| Wooden blocks | `kid-blocks` (child) | Dark fringe, white sweatshirt with a red and yellow print over a navy turtleneck |
| | `teal-salwar` | Teal salwar, white cardigan, grey-blue scarf, tied-back hair |
| Lakeside portrait | `peach-turban` | Peach turban, neat full beard, black suit, open pale shirt |
| Car park | `cream-windbreaker` | Cream windbreaker with brown collar, tied-back hair, gold earrings |
| Graduation | `striped-dress` | Fitted striped dress, cross necklace |
| | `graduate` | Navy gown with white yoke, mortarboard, beard, folder |
| | `blue-shirt-elder` | Light blue shirt, navy trousers, black sneakers, receding hair |
| First birthday | `graphic-tee` | Tan graphic tee, light trousers, gold earrings |
| | `party-hat` | Party hat, moustache, multi-stripe shirt |
| | `birthday-baby` (child) | Blue and white overalls |
| Morning selfie | `orange-turban-elder` (**the hero**) | Soft orange turban wrapped close, full grey-white beard and moustache, bushy brows, brown plaid shirt. **Only his head and collar are visible, so the trousers and sandals are invented** |
| | `selfie-brows` | Shaved head, strong brows. **Only the top of the head is visible, so the face below and the outfit are invented** |
| Framed portrait | `ivory-headscarf`, `ivory-turban` | Headscarf and patterned outfit; light turban, dark beard, white kurta. **The photo is black and white, so every colour is a choice** |
| Evening toast | `toast-friend` | Long dark brown hair, taupe dress with a rhinestone strap, drop earrings |
| Patio | `white-shirt-host` | Shaved head, beard, pale lavender-white shirt, navy trousers |
| | `blue-polo-elder` | Royal blue polo, short grey beard, silver bracelet, flip-flops |
| Wedding group | `glasses-sherwani`, `salmon-kurta`, `mirror-vest`, `cream-kurta`, `gold-kurta`, `long-hair-kurta` | Cream and gold sherwani with glasses; salmon kurta; white kurta with mirror-work vest; cream kurta; gold kurta; tied long hair, long beard and white kurta |
| Night, black car | `red-lanyard`, `navy-tee-cap`, `track-pants` | Grey tee, red lanyard, ripped black jeans; navy tee, black cap, red socks; grey tee and striped track pants |
| Classroom snacks | `red-cap`, `striped-sweater`, `camo-sweater`, `navy-hoodie-cap`, `black-hoodie-glasses`, `blue-cardigan`, `red-hoodie` | Red cap and black hoodie; grey stripes; camo sweater with cross; navy zip hoodie, two-tone cap, gold sneakers; hood up with glasses; blue-grey cardigan and gold watch; red hoodie and purple headphones |
| Party, red cups | `black-sweater-khakis`, `black-shirt-shades` | Black sweater over white collar, khakis, silver watch; black shirt, sunglasses, gold chain |
| Bench by a fence | `sky-hoodie`, `black-hoodie-hightops`, `navy-hoodie-shy` | Light blue graphic hoodie; black hoodie and white high-tops; navy hoodie pulled over the face, red and black sneakers. **The third face is hidden in the photo, so it is invented** |

Brand logos and school names in the photos are replaced by abstract shapes.

## What still needs a professional modeller

- **Faces.** Recognisable likenesses need a sculptor working from several angles, with consent from the people shown.
- **Expressions.** Eyes blink and mouths are fixed. There are no speech shapes.
- **Cloth and hair movement.** Long garments follow the legs and long hair sways with speed. Nothing is physically simulated, and scarves
  are fixed to the body.
- **Hands.** Fingers move as a group, so grips are approximate.
- **Fine fabric.** Lace, mirror work and embroidery are painted patterns, not geometry.
