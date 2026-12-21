# Party Board Hub M8.0

Built on the M7.0 React + Vite + Three.js branch at 31326dbc7a6b942f07725f5b0b73ec4f96cc645f. Keep the shared browser implementation while iterating on rules, artwork and camera framing. The same app can be tested on a phone and a Mac.

## Lessons from the reference

| Observation | Decision in this build |
| --- | --- |
| Nintendo describes a board turn followed by a shared coin challenge after the table has moved. The star converts short-term earnings into the main win condition. | Preserve M7's star economy, item choices and end-of-round challenges. Cut repeated announcements and offer seat order for quick matches. Keep the opening draft in Pro. |
| Board identity changes the routes a player can take. A tide closure changes the value of a shortcut. | Draw bridges and arrows from the actual directed graph. Show the gold path only when the current coins and board state allow it. Predict the landing effect only as far as the next decision. |
| The reference uses tight, contextual framing for a turn and wider views for navigation. | Give the active player a close camera, separate the introduction from the play area and move rankings off the centre. Use contrasting silhouettes, player colours, labels and a visible exact distance. |
| A standalone challenge selector makes practice possible between matches. Short challenges benefit from a single input rule. | All 16 games have illustrated instructions and independent practice. Ring Rush rewards anticipation and sustained accuracy. Snap Shore rewards recognition, with a dashed outline to distinguish the decoy in addition to colour. Local humans play the same sequence in succession. CPU results in the two new games use difficulty-weighted accuracy. |

## Gameplay and art handoff

* Skyline Spire has a two-level observatory, a paid lift, a conditional bridge and a choice of staying on the upper circuit or returning through the garden. Tidepool Atoll gains a battle route from the reef. The Gilded Express lounge battle and its potential star now have an entry from the shop.
* Party pieces, path surfaces, buildings, foliage and train are geometry in Three.js. The game covers, arcade tiles and distant scenery are original raster illustrations. The static scenery is batched by shape with InstancedMesh. The classics keep their original grids and win conditions.
* Party mode requests a compatible matchup first. If a selected pack has no game of that type, all packs of the same matchup become eligible. Two and three players draw free-for-alls. The classics use free-for-alls. The original fourteen games retain their scoring logic.
* The Pro vote now advances on a separate timer after votes have been locked. Previously a state change could cancel the transition to the introduction.
* The five-turn length is a quick format. Its last two turns unlock late shop and duel logic. The usual five-turn countdown ceremony remains reserved for longer matches.
* The default camera and board settings remain editable. The browser controls whether a fullscreen request hides system controls. Standalone launch and browser fullscreen are separate features.

## Checks and limitations

Run the build, lint, Node board tests and optional Playwright tests described in the README. The automated route tests cover every node pair with low/high tide, the surge, unaffordable lifts and valid party sizes. Chromium checks covered layout, WebGL startup, fullscreen, voting, the opening state of all arcade games and replay of the two additions. A complete balance pass, every branch of long matches, Safari on physical hardware, battery use and sustained frame rate remain unverified. Review the larger shared Three.js bundle before adding new models. Keep playtesting the readability of overlapping players and the rapidly changing CPU turns.

## Research links

* [Nintendo mode and board guide](https://www.nintendo.com/ph/switch/a7hl/sugoroku/index.html) covers the turn loop, board-specific events, allies and items.
* [Nintendo Australia overview](https://www.nintendo.com/au/news-and-articles/super-mario-party-jamboree-heres-a-quick-overview-of-the-game/) covers strategic decisions and rules.
* [CGMagazine review and gameplay imagery](https://www.cgmagonline.com/review/game/super-mario-party-jamboree-switch/) was used to study camera framing and how much of the screen the interface occupies.

The implementation uses original characters, environments and layouts. No external game artwork, sound or models were imported from the reference.

## Production art

Built-in ImageGen produced three original sheets. The atlas panels were separated and encoded locally as WebP in public/worlds and public/arcade. The source prompts follow.

### Mode and board illustrations

Use case: stylized-concept. Single game asset sheet. Landscape 3:2 image. An exact 3 column by 2 row grid, SIX equal square full bleed cover illustrations, no gutters, no borders, absolutely NO typography or text. Each square is a separate glossy toy-like richly lit 3D game world, premium console family game box art. All meticulously crafted, joyful, chunky, vibrant colour contrast, close up, large bold central subjects, detailed with glossy chunky highlights, shallow depth of field, atmospheric lighting. Row 1 left: cheering original coral toy otter aviator in brown flight goggles and red scarf jumping with a gleaming gold five point star and ivory dice on a rich blue sky and bright pink confetti, with tiny colourful board path below. Row 1 middle: smiling friendly teal green snake curled around a big orange wooden ladder, lush tropical lime jungle, turquoise sky. Row 1 right: classic four shiny red, yellow, blue and green Ludo pawns racing on a classic Ludo board exploding with purple magic sparks against an indigo sky. Row 2 left: a huge golden art deco astronomical observatory with telescope and a floating elevated plaza, lanterns and elegant blue spires against pink golden hour sky. Row 2 middle: miniature tropical coral atoll archipelago with tall red striped lighthouse on a green island, wooden boardwalks, azure turquoise water, bright blue summer sky. Row 2 right: grand scarlet steam train with gold filigree and teal cab in 3/4 view facing viewer, crossing a viaduct in a mountain pass, dramatic golden sunset. Single clean centred subject composition within each square. No existing characters or brands. No marks, letters, numbers or text of any kind. 3 across x 2 down.

### Backgrounds

Use case: stylized-concept. Asset: a single square texture sheet of FOUR landscape backgrounds for an original 3D family party game, arranged precisely 2 columns x 2 rows of perfectly equal squares, absolutely NO divider lines, no margins, no writing. Each of the four squares is a bird's-eye view from 50 degrees ABOVE, rendered in spectacular premium 3D art. Glossy charming stylized round forms, rich saturated colours, sunshine, beautiful tiny details, soft atmospheric glow, detailed but clean, bright welcoming atmosphere. These are BACKGROUNDS. Each scene has roughly empty area through CENTER, beautiful scenery at the outer edges. No board, no UI, no characters, no text. Upper left square: floating astronomy city in the warm pink and amber puffy clouds at a golden sunset, art deco domes in turquoise at the edges, open luminous mauve blue misty pink clouds center. Upper right square: turquoise blue lagoon water in center with sparkling fine wave ripples, small tropical lush islands, rocks, palm trees, beaches around outside edges. Bottom left square: lush green alpine valley from above, undulating green hills with clusters of conifers, distant snowcapped mountains, warm golden light, winding blue river and small wooden cabins. Bottom right square: vibrant whimsical lavender candy landscape with rolling pastel purple hills, lollipop trees, puffy pink cotton clouds, little colorful balloons. Strong depth, painterly high quality cinematic toy render, family game background texture atlas, exactly 2 by 2 square panels.

### Arcade illustrations

Create a texture atlas of exactly SIXTEEN square collectible arcade game illustration covers arranged in a strict 4 by 4 grid of equal squares, total image SQUARE. Edge-to-edge, no spacing, no borders, ABSOLUTELY NO TEXT NO WRITING OR LETTERS OR NUMBERS, each square has a single very legible iconic playful glossy toy prop big in dead centre, surrounded by its own rich saturated vibrant color action explosion with tiny stars or speed trails. The style is super high quality charming 3D animated film, vibrant bouncy vinyl miniature toys, dramatic specular lighting, luminous rim, detailed materials. Row one: 1 golden lightning bolt against blue; 2 red rocket with flame against violet; 3 four glowing coloured square pads against blue; 4 bold red and white archery target with arrow against aqua. Row two: 1 green and pink plus and multiply math symbols; 2 horizontal red meter with gold needle on green zone; 3 shower of gold coins against turquoise; 4 spinning golden jigsaw piece against purple. Row three: 1 five splashes of paint rainbow colors; 2 steel combination safe vault dial with gold trim; 3 two relay race batons in motion on green; 4 two matching glowing pink hearts aqua background. Row four: 1 crossed theatrical purple spotlights shining down; 2 brown heist loot bag of gold coins blue; 3 bright red propeller plane racing through golden ring blue sky; 4 bright orange smiling crab holding up its two pincers in a tropical lagoon. Keep every object entirely inside its own square. Exact neat straight rows, 4 columns. No overlay, no branding, no people.
