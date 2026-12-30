// Per-pet signature cursor interactions (v2.3): each of the 22 animals plays
// with the mouse cursor in its own way. Definitions only — the state machine
// decides WHEN (trigger/cooldown), the renderer decides HOW it looks
// (motion transform + effect), reusing existing pose sprites.
//
// trigger: 'stillNear'     cursor rests near the pet -> pet acts on it
//          'fastPass'      cursor sweeps past fast near the pet -> pet reacts
//          'idleProactive' pet starts it on its own while idle near cursor
// Every interaction ALSO fires when the user clicks the pet's own body.
// pose:    existing sprite mode to reuse (idle/move/click/drag/scroll/shake/rest)
// motion:  exaggerated deformation kind understood by petRenderer
// effect:  particle/connector kind understood by petRenderer
// approach:'close' pet lunges in | 'hold' stays put | 'retreat' backs off

const SPECIAL_INTERACTIONS = [
  {
    petId: 'shorthair', kind: 'pounce', trigger: 'stillNear',
    labelZh: '扑光标', labelEn: 'Cursor pounce',
    descZh: '光标静止靠近时压低扭屁股蓄势，猛扑上去按住',
    descEn: 'Crouches, wiggles, then pounces on a resting cursor',
    duration: 0.92, cooldownMs: 7000, pose: 'click', motion: 'pounce', effect: 'pawStars', approach: 'close'
  },
  {
    petId: 'tabby', kind: 'rollHug', trigger: 'idleProactive',
    labelZh: '翻滚抱扑', labelEn: 'Roll & hug',
    descZh: '闲置时圆滚滚地翻个跟头，抱住光标蹭',
    descEn: 'Rolls over while idle and hugs the cursor',
    duration: 1.15, cooldownMs: 9000, pose: 'scroll', motion: 'roll', effect: 'hearts', approach: 'close'
  },
  {
    petId: 'calico', kind: 'swatHook', trigger: 'fastPass',
    labelZh: '伸爪勾拍', labelEn: 'Hook swat',
    descZh: '光标快速划过时伸爪连勾两下想把它勾回来',
    descEn: 'Hooks a fast-passing cursor with two quick swats',
    duration: 0.78, cooldownMs: 5200, pose: 'click', motion: 'swat', effect: 'fishSplash', approach: 'hold'
  },
  {
    petId: 'siamese', kind: 'nuzzleBell', trigger: 'stillNear',
    labelZh: '蹭铃铛', labelEn: 'Bell nuzzle',
    descZh: '光标停下时凑过去左右蹭头，铃铛叮当响',
    descEn: 'Nuzzles a resting cursor until the bell chimes',
    duration: 1.25, cooldownMs: 8000, pose: 'idle', motion: 'nuzzle', effect: 'musicNotes', approach: 'close'
  },
  {
    petId: 'corgi', kind: 'buttWiggle', trigger: 'idleProactive',
    labelZh: '扭屁股拱', labelEn: 'Butt wiggle',
    descZh: '闲置时转过身扭着蜜桃臀往光标上拱',
    descEn: 'Turns around and wiggles its butt into the cursor',
    duration: 1.3, cooldownMs: 8500, pose: 'move', motion: 'buttWiggle', effect: 'hearts', approach: 'close'
  },
  {
    petId: 'shiba', kind: 'earplanePounce', trigger: 'stillNear',
    labelZh: '飞机耳扑', labelEn: 'Airplane-ear pounce',
    descZh: '光标停下时飞机耳压平、尾巴狂摇，扑上去蹭',
    descEn: 'Flattens its ears, wags hard and pounces to nuzzle',
    duration: 1.0, cooldownMs: 7500, pose: 'click', motion: 'pounce', effect: 'hearts', approach: 'close'
  },
  {
    petId: 'dalmatian', kind: 'chaseBite', trigger: 'fastPass',
    labelZh: '追咬摇尾', labelEn: 'Chase & nip',
    descZh: '光标快速划过时冲刺追咬，急停摇尾巴',
    descEn: 'Sprints after a fast cursor, nips and wags',
    duration: 0.95, cooldownMs: 5500, pose: 'move', motion: 'chase', effect: 'motionStars', approach: 'close'
  },
  {
    petId: 'jumping_spider', kind: 'jumpPounce', trigger: 'stillNear',
    labelZh: '跳扑光标', labelEn: 'Jump pounce',
    descZh: '盯住静止的光标，拖着丝线高高跃起扑上去',
    descEn: 'Locks onto a still cursor and leaps on a silk line',
    duration: 0.9, cooldownMs: 7000, pose: 'click', motion: 'jumpArc', effect: 'silkThread', approach: 'close'
  },
  {
    petId: 'tarantula', kind: 'webPull', trigger: 'idleProactive',
    labelZh: '织网拉光标', labelEn: 'Web pull',
    descZh: '闲置时织出一张网，一下下把光标往自己这边拉',
    descEn: 'Weaves a web while idle and tugs the cursor closer',
    duration: 1.5, cooldownMs: 10000, pose: 'idle', motion: 'webPull', effect: 'webNet', approach: 'retreat'
  },
  {
    petId: 'hamster', kind: 'cheekStuff', trigger: 'stillNear',
    labelZh: '抱光标塞颊囊', labelEn: 'Cheek stuffing',
    descZh: '光标停下时抱住它往颊囊里塞，脸颊鼓成球',
    descEn: 'Hugs a resting cursor and stuffs it in its cheeks',
    duration: 1.3, cooldownMs: 8000, pose: 'click', motion: 'hug', effect: 'seeds', approach: 'close'
  },
  {
    petId: 'bunny', kind: 'kick', trigger: 'fastPass',
    labelZh: '蹬腿后跳', labelEn: 'Kick & hop back',
    descZh: '光标快速划过时受惊蹬出双腿，后跳躲开',
    descEn: 'Startles at a fast cursor, kicks and hops back',
    duration: 0.85, cooldownMs: 5500, pose: 'drag', motion: 'kick', effect: 'carrotCrumbs', approach: 'retreat'
  },
  {
    petId: 'duck', kind: 'peck', trigger: 'stillNear',
    labelZh: '啄光标', labelEn: 'Peck',
    descZh: '光标停下时凑过去连啄三下，水花四溅',
    descEn: 'Waddles up and pecks a resting cursor three times',
    duration: 1.05, cooldownMs: 7000, pose: 'click', motion: 'peck', effect: 'droplets', approach: 'close'
  },
  {
    petId: 'red_panda', kind: 'standWave', trigger: 'idleProactive',
    labelZh: '举爪投降扑', labelEn: 'Stand & wave',
    descZh: '闲置时站起来举起双爪威吓，然后扑向光标',
    descEn: 'Stands up with paws raised, then flops at the cursor',
    duration: 1.35, cooldownMs: 9000, pose: 'drag', motion: 'stand', effect: 'bambooLeaves', approach: 'close'
  },
  {
    petId: 'fox', kind: 'snowPounce', trigger: 'stillNear',
    labelZh: '扑雪式扑', labelEn: 'Snow pounce',
    descZh: '侧耳听准静止的光标，高高跃起头朝下扎下去',
    descEn: 'Listens, then dives headfirst like into snow',
    duration: 1.05, cooldownMs: 8000, pose: 'click', motion: 'snowDive', effect: 'snowPuffs', approach: 'close'
  },
  {
    petId: 'crab', kind: 'clawSnap', trigger: 'fastPass',
    labelZh: '钳夹光标', labelEn: 'Claw snap',
    descZh: '光标快速划过时横移追上，钳子咔嚓咔嚓夹',
    descEn: 'Scuttles sideways after a fast cursor, snapping claws',
    duration: 0.95, cooldownMs: 5500, pose: 'click', motion: 'claw', effect: 'bubbles', approach: 'hold'
  },
  {
    petId: 'capybara', kind: 'nuzzleSoak', trigger: 'idleProactive',
    labelZh: '蹭光标泡澡', labelEn: 'Soak & nuzzle',
    descZh: '闲置时慢悠悠蹭光标，像泡在温泉里一样放松',
    descEn: 'Slowly nuzzles the cursor like soaking in a hot spring',
    duration: 1.6, cooldownMs: 10000, pose: 'rest', motion: 'soak', effect: 'ripples', approach: 'close'
  },
  {
    petId: 'hedgehog', kind: 'curlRoll', trigger: 'fastPass',
    labelZh: '蜷刺球滚', labelEn: 'Curl & roll',
    descZh: '光标快速划过时蜷成刺球，骨碌碌滚开',
    descEn: 'Curls into a spiky ball and rolls away from a fast cursor',
    duration: 1.0, cooldownMs: 6000, pose: 'scroll', motion: 'roll', effect: 'motionStars', approach: 'retreat'
  },
  {
    petId: 'panda', kind: 'bambooHug', trigger: 'idleProactive',
    labelZh: '抱竹笋打滚', labelEn: 'Bamboo roll',
    descZh: '闲置时抱着竹笋往光标方向打个滚',
    descEn: 'Hugs its bamboo shoot and rolls toward the cursor while idle',
    duration: 1.4, cooldownMs: 9500, pose: 'scroll', motion: 'roll', effect: 'bambooLeaves', approach: 'close'
  },
  {
    petId: 'tiger', kind: 'tigerPounce', trigger: 'stillNear',
    labelZh: '虎扑光标', labelEn: 'Tiger pounce',
    descZh: '光标静止靠近时压低身子，奶凶地虎扑上去',
    descEn: 'Crouches low and tiger-pounces on a resting cursor',
    duration: 0.95, cooldownMs: 7000, pose: 'click', motion: 'pounce', effect: 'pawStars', approach: 'close'
  },
  {
    petId: 'penguin', kind: 'bellySlide', trigger: 'fastPass',
    labelZh: '肚皮滑行', labelEn: 'Belly slide',
    descZh: '光标快速划过时扑倒肚皮滑行追上去',
    descEn: 'Flops onto its belly and slides after a fast cursor',
    duration: 1.05, cooldownMs: 6000, pose: 'drag', motion: 'chase', effect: 'snowPuffs', approach: 'close'
  },
  {
    petId: 'frog', kind: 'tongueSnap', trigger: 'stillNear',
    labelZh: '舌头粘光标', labelEn: 'Tongue snap',
    descZh: '光标停下时舌头弹射粘住它，往回拽',
    descEn: 'Shoots its tongue at a resting cursor and tugs it back',
    duration: 0.9, cooldownMs: 6500, pose: 'click', motion: 'webPull', effect: 'droplets', approach: 'hold'
  },
  {
    petId: 'owl', kind: 'headTilt', trigger: 'idleProactive',
    labelZh: '歪头盯光标', labelEn: 'Head tilt stare',
    descZh: '闲置时歪着头大眼睛盯住光标，凑近看',
    descEn: 'Tilts its head and stares at the cursor while idle',
    duration: 1.35, cooldownMs: 9000, pose: 'idle', motion: 'nuzzle', effect: 'musicNotes', approach: 'close'
  }
];

const SPECIAL_BY_PET_ID = {};
SPECIAL_INTERACTIONS.forEach((def) => {
  SPECIAL_BY_PET_ID[def.petId] = def;
});

// Custom/imported pets fall back to their archetype's signature move.
const SPECIAL_BY_ARCHETYPE = {
  cat: 'shorthair',
  dog: 'dalmatian',
  spider: 'jumping_spider',
  hamster: 'hamster',
  bunny: 'bunny',
  duck: 'duck',
  crab: 'crab',
  capybara: 'capybara',
  fox: 'fox',
  red_panda: 'red_panda'
};

function getSpecialInteraction(petId, archetype) {
  if (petId && SPECIAL_BY_PET_ID[petId]) return SPECIAL_BY_PET_ID[petId];
  const fallbackId = archetype && SPECIAL_BY_ARCHETYPE[archetype];
  return fallbackId ? SPECIAL_BY_PET_ID[fallbackId] : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SPECIAL_INTERACTIONS, SPECIAL_BY_PET_ID, getSpecialInteraction };
} else if (typeof window !== 'undefined') {
  window.MeowInteractions = { SPECIAL_INTERACTIONS, SPECIAL_BY_PET_ID, getSpecialInteraction };
}
