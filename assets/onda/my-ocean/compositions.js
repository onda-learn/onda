// The four My Ocean reef compositions: the single source for `pack.html` and for `npm run build:scenes`.
// A scene is [name, top, middle and deep sea colours, seabed, items], items back to front on a 640 x 400 canvas.
// An item is [file, centre x, bottom y, width, slot?]. A negative width flips the drawing horizontally.
// With a slot number the piece grows when that lesson is finished; without one it is there from the start.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- a plain script: pack.html and scripts/scene-svg-builder.ts read it
const scenes = [
  ['Turtle Bay', '5bece2', '048dba', '084375', 'sunlit', [
    ['rock-twins',75,318,184],['rock-spire',566,326,170],['ribbon',131,311,154,6],['eelgrass',480,312,124,12],
    ['antler',60,246,115,9],['shelves',126,271,93,2],['fingers',560,237,111,5],['blossom',492,282,96,1],
    ['rock-shelf',96,338,213],['rock-steps',565,349,194],['fern',18,352,154,16],['trumpets',94,339,101,13],
    ['rosebud',166,345,84,17],['sunburst',597,331,108,7],['cups',498,354,88,10],['antler',431,356,87,3],
    ['rock-shelf',221,349,85],['eelgrass',217,337,60,20],['pebbles',35,368,75],['starfish',278,372,51,14],
    ['scallop',350,344,34,18],['crab',556,377,81,8],['turtle',294,202,153,11],['fish-1',410,219,-78],
    ['fish-1',459,178,-53,4],['fish-3',178,131,71],['fish-3',121,97,48,19],['fish-5',331,265,55,15]
  ]],
  ['Moonlit Passage', '797dec', '3450ae', '141349', 'moon', [
    ['grape',82,317,170,3],['paddle',545,317,167,6],['rock-arch',313,331,287],['lightning',303,126,91,1],
    ['pearls',366,145,80,9],['trumpets',246,159,85,2],['anemone',417,241,83,5],['rock-spire',161,342,160],
    ['rock-ridge',490,338,153],['ribbon',30,355,156,20],['grape',616,351,180,12],['blossom',147,249,83,7],
    ['cups',493,237,89,10],['rock-shelf',115,371,172],['rock-shelf',546,369,182],['pearls',83,352,108,16],
    ['anemone',178,358,99,13],['lightning',572,350,105,18],['rosebud',490,352,83,14],['urchin',222,370,55,17],
    ['clam',386,364,65,19],['pearls-small',427,379,34,21],['jelly',503,145,115,15],['jelly',581,182,67,4],
    ['ray',145,146,123,11],['fish-5',294,249,80],['fish-6',353,290,53],['fish-6',233,279,45,8]
  ]],
  ['Peach Cove', '70e3f3', '488ada', '543886', 'rose', [
    ['flame',91,307,191,3],['rock-ridge',42,337,171],['rock-cairn',515,325,218],['fern',600,354,182,8],
    ['fingers',536,165,102,15],['shelves',449,236,99,5],['rosebud',69,238,113,12],['sunburst',592,256,93,6],
    ['rock-boulder',170,338,156],['antler',168,252,119,2],['chimneys',224,306,92,9],['rock-steps',402,348,123],
    ['flame',360,329,88,13],['blossom',418,310,90,1],['eelgrass',13,355,134,11],['trumpets',96,357,104,16],
    ['shelves',160,352,85,19],['pebbles',235,368,84],['octopus',495,349,118,10],['antler',609,357,124,18],
    ['conch',314,365,53,17],['sun-star',556,381,46,20],['seahorse',298,240,100,7],['fish-4',371,118,-86],
    ['fish-4',429,76,-57,14],['fish-8',182,112,85,4],['fish-7',100,145,60]
  ]],
  ['Mint Gardens', '7bffdd', '16bcb5', '07506e', 'mint', [
    ['rock-spire',105,327,211],['rock-twins',538,333,192],['paddle',373,319,151,3],['rock-boulder',316,342,146],
    ['grape',121,204,115,13],['ribbon',488,290,153,6],['fern',595,242,125,11],['eelgrass',35,335,193,16],
    ['pearls',302,269,91,2],['shelves',531,269,118,1],['chimneys',160,288,103,5],['rock-steps',208,353,124],
    ['rock-shelf',61,354,131],['rock-shelf',545,358,166],['sunburst',112,347,114,8],['cups',185,347,75,7],
    ['fern',261,355,83,17],['ribbon',584,362,123,19],['fingers',495,351,93,12],['pebbles',350,361,71],
    ['starfish',417,377,49,14],['scallop',55,373,45,18],['turtle',420,178,-121,10],['fish-2',218,154,100],
    ['fish-2',160,94,61,4],['fish-7',340,95,-57,9],['fish-1',404,281,-68],['fish-5',561,98,-71,15]
  ]]
]
