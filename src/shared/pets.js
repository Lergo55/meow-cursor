// Catalog of 22 built-in sticker animals across 5 categories, with tailored color presets & voice types.

const PET_CATEGORIES = [
  { id: 'cats', labelEn: 'Cats', labelZh: '猫咪' },
  { id: 'dogs', labelEn: 'Dogs', labelZh: '狗狗' },
  { id: 'spiders', labelEn: 'Spiders', labelZh: '蜘蛛' },
  { id: 'small', labelEn: 'Small pets', labelZh: '小宠' },
  { id: 'wild', labelEn: 'Wild', labelZh: '野生' }
];

const BUILTIN_PETS = [
  // ================= CATS (4) =================
  {
    id: 'shorthair',
    category: 'cats',
    archetype: 'cat',
    pattern: 'solid',
    voice: 'cat',
    pointerTheme: 'moon_bell',
    nameEn: 'Shorthair',
    nameZh: '短毛黑猫',
    defaultPrimary: '#1e1d22',
    defaultSecondary: '#34333d',
    defaultEyeRing: '#f2b838',
    presets: [
      { id: 'black', labelEn: 'Black', labelZh: '曜石黑', primary: '#1e1d22', secondary: '#34333d', eyeRing: '#f2b838' },
      { id: 'tuxedo', labelEn: 'Tuxedo', labelZh: '奶牛猫', primary: '#1a1b22', secondary: '#f6f5f1', eyeRing: '#76d472', pattern: 'tuxedo' },
      { id: 'grey', labelEn: 'Russian Blue', labelZh: '蓝猫', primary: '#636d7c', secondary: '#8b95a5', eyeRing: '#88e07c' },
      { id: 'white', labelEn: 'Snow', labelZh: '雪白猫', primary: '#f5f4ef', secondary: '#ffd3d8', eyeRing: '#6cc4f5' }
    ]
  },
  {
    id: 'tabby',
    category: 'cats',
    archetype: 'cat',
    pattern: 'tabby',
    voice: 'cat',
    pointerTheme: 'fish_treat',
    nameEn: 'Orange tabby',
    nameZh: '大橘猫',
    defaultPrimary: '#eb8b34',
    defaultSecondary: '#b85318',
    defaultEyeRing: '#2d1c10',
    presets: [
      { id: 'orange', labelEn: 'Ginger', labelZh: '经典橘', primary: '#eb8b34', secondary: '#b85318', eyeRing: '#2d1c10' },
      { id: 'silver', labelEn: 'Silver', labelZh: '美短银', primary: '#adb3bd', secondary: '#4d535e', eyeRing: '#7fd17a' },
      { id: 'peach', labelEn: 'Cream', labelZh: '奶油橘', primary: '#f3be7a', secondary: '#d48a46', eyeRing: '#3b2412' }
    ]
  },
  {
    id: 'calico',
    category: 'cats',
    archetype: 'cat',
    pattern: 'calico',
    voice: 'cat',
    pointerTheme: 'gold_coin',
    nameEn: 'Calico',
    nameZh: '三花猫',
    defaultPrimary: '#f5eee4',
    defaultSecondary: '#e87e28',
    defaultEyeRing: '#d9a432',
    presets: [
      { id: 'classic', labelEn: 'Classic', labelZh: '经典三花', primary: '#f5eee4', secondary: '#e87e28', eyeRing: '#d9a432' },
      { id: 'dilute', labelEn: 'Pastel', labelZh: '柔和三花', primary: '#fbf8f3', secondary: '#f0b27a', eyeRing: '#75b890' }
    ]
  },
  {
    id: 'siamese',
    category: 'cats',
    archetype: 'cat',
    pattern: 'siamese',
    voice: 'cat_high',
    pointerTheme: 'sapphire',
    nameEn: 'Siamese',
    nameZh: '暹罗猫',
    defaultPrimary: '#eddcc6',
    defaultSecondary: '#4b3124',
    defaultEyeRing: '#50aaf0',
    presets: [
      { id: 'seal', labelEn: 'Seal point', labelZh: '海豹重点', primary: '#eddcc6', secondary: '#4b3124', eyeRing: '#50aaf0' },
      { id: 'lilac', labelEn: 'Lilac', labelZh: '紫丁香', primary: '#f3eee8', secondary: '#8b7f8d', eyeRing: '#7cd0ff' }
    ]
  },

  // ================= DOGS (3) =================
  {
    id: 'corgi',
    category: 'dogs',
    archetype: 'dog',
    pattern: 'corgi',
    voice: 'dog',
    pointerTheme: 'heart_bread',
    nameEn: 'Corgi',
    nameZh: '小柯基',
    defaultPrimary: '#e59a45',
    defaultSecondary: '#fbf8f2',
    defaultEyeRing: '#2d1c10',
    presets: [
      { id: 'pembroke', labelEn: 'Golden', labelZh: '黄白柯基', primary: '#e59a45', secondary: '#fbf8f2', eyeRing: '#2d1c10' },
      { id: 'tricolor', labelEn: 'Tricolor', labelZh: '三色柯基', primary: '#2d2b30', secondary: '#fbf8f2', eyeRing: '#d48d44' }
    ]
  },
  {
    id: 'shiba',
    category: 'dogs',
    archetype: 'dog',
    pattern: 'shiba',
    voice: 'dog',
    pointerTheme: 'red_scarf',
    nameEn: 'Shiba Inu',
    nameZh: '柴犬',
    defaultPrimary: '#de8336',
    defaultSecondary: '#fdf6ea',
    defaultEyeRing: '#261810',
    presets: [
      { id: 'red', labelEn: 'Red', labelZh: '赤柴', primary: '#de8336', secondary: '#fdf6ea', eyeRing: '#261810' },
      { id: 'blacktan', labelEn: 'Black & Tan', labelZh: '黑柴', primary: '#2b2a2f', secondary: '#f2d0a2', eyeRing: '#e5a454' },
      { id: 'cream', labelEn: 'Cream', labelZh: '白柴', primary: '#f5e8d3', secondary: '#ffffff', eyeRing: '#2d2018' }
    ]
  },
  {
    id: 'dalmatian',
    category: 'dogs',
    archetype: 'dog',
    pattern: 'dalmatian',
    voice: 'dog',
    pointerTheme: 'bone',
    nameEn: 'Dalmatian',
    nameZh: '斑点狗',
    defaultPrimary: '#f7f7f5',
    defaultSecondary: '#222228',
    defaultEyeRing: '#e65252',
    presets: [
      { id: 'classic', labelEn: 'Classic', labelZh: '经典黑白', primary: '#f7f7f5', secondary: '#222228', eyeRing: '#e65252' },
      { id: 'liver', labelEn: 'Chocolate', labelZh: '可可斑点', primary: '#f8f5ef', secondary: '#6b422b', eyeRing: '#e69b3a' }
    ]
  },

  // ================= SPIDERS (2) =================
  {
    id: 'jumping_spider',
    category: 'spiders',
    archetype: 'spider',
    pattern: 'jumping',
    voice: 'spider',
    pointerTheme: 'magnifier',
    nameEn: 'Jumping spider',
    nameZh: '小跳蛛',
    defaultPrimary: '#262932',
    defaultSecondary: '#3fd4b0',
    defaultEyeRing: '#cfd8e4',
    presets: [
      { id: 'regal', labelEn: 'Regal', labelZh: '孔雀绿', primary: '#262932', secondary: '#3fd4b0', eyeRing: '#cfd8e4' },
      { id: 'peach', labelEn: 'Peach', labelZh: '蜜桃绒', primary: '#e3967a', secondary: '#fff1e6', eyeRing: '#322626' },
      { id: 'berry', labelEn: 'Berry', labelZh: '浆果紫', primary: '#56396b', secondary: '#f08db8', eyeRing: '#ffd9ec' }
    ]
  },
  {
    id: 'tarantula',
    category: 'spiders',
    archetype: 'spider',
    pattern: 'tarantula',
    voice: 'spider',
    pointerTheme: 'yarn',
    nameEn: 'Fuzzy spider',
    nameZh: '毛绒蜘蛛',
    defaultPrimary: '#7d4120',
    defaultSecondary: '#ba6832',
    defaultEyeRing: '#f4c06e',
    presets: [
      { id: 'chestnut', labelEn: 'Chestnut', labelZh: '栗棕毛绒', primary: '#7d4120', secondary: '#ba6832', eyeRing: '#f4c06e' },
      { id: 'redknee', labelEn: 'Orange knee', labelZh: '橘膝绒蛛', primary: '#3a2c38', secondary: '#ef9240', eyeRing: '#ffcf6e' },
      { id: 'cobalt', labelEn: 'Cobalt', labelZh: '钴蓝绒蛛', primary: '#233152', secondary: '#69b0ff', eyeRing: '#c4e2ff' }
    ]
  },

  // ================= SMALL PETS (4) =================
  {
    id: 'hamster',
    category: 'small',
    archetype: 'hamster',
    pattern: 'golden',
    voice: 'squeak',
    pointerTheme: 'seed',
    nameEn: 'Hamster',
    nameZh: '小仓鼠',
    defaultPrimary: '#e7a960',
    defaultSecondary: '#fdf5e6',
    defaultEyeRing: '#261a14',
    presets: [
      { id: 'golden', labelEn: 'Golden', labelZh: '布丁鼠', primary: '#e7a960', secondary: '#fdf5e6', eyeRing: '#261a14' },
      { id: 'pudding', labelEn: 'Silver', labelZh: '银狐鼠', primary: '#e6e8ec', secondary: '#ffffff', eyeRing: '#24262b' },
      { id: 'cinnamon', labelEn: 'Mocha', labelZh: '奶茶鼠', primary: '#b5845d', secondary: '#f6eadb', eyeRing: '#291a12' }
    ]
  },
  {
    id: 'bunny',
    category: 'small',
    archetype: 'bunny',
    pattern: 'solid',
    voice: 'squeak',
    pointerTheme: 'carrot',
    nameEn: 'Bunny',
    nameZh: '垂耳兔',
    defaultPrimary: '#eae4dc',
    defaultSecondary: '#ebb4be',
    defaultEyeRing: '#352229',
    presets: [
      { id: 'snow', labelEn: 'Snow', labelZh: '雪白兔', primary: '#eae4dc', secondary: '#ebb4be', eyeRing: '#352229' },
      { id: 'cocoa', labelEn: 'Caramel', labelZh: '焦糖兔', primary: '#c78c5d', secondary: '#f2c8bc', eyeRing: '#2e1d14' },
      { id: 'lavender', labelEn: 'Grey', labelZh: '烟灰兔', primary: '#a9acb8', secondary: '#f5b8c8', eyeRing: '#252630' }
    ]
  },
  {
    id: 'duck',
    category: 'small',
    archetype: 'duck',
    pattern: 'solid',
    voice: 'duck',
    pointerTheme: 'swim_ring',
    nameEn: 'Duckling',
    nameZh: '小黄鸭',
    defaultPrimary: '#f7cd3e',
    defaultSecondary: '#ef7b2d',
    defaultEyeRing: '#221c14',
    presets: [
      { id: 'yellow', labelEn: 'Sunny', labelZh: '小黄鸭', primary: '#f7cd3e', secondary: '#ef7b2d', eyeRing: '#221c14' },
      { id: 'white', labelEn: 'Call duck', labelZh: '柯尔鸭', primary: '#f9f8f3', secondary: '#f28b36', eyeRing: '#24201a' }
    ]
  },
  {
    id: 'hedgehog',
    category: 'small',
    archetype: 'hamster',
    pattern: 'hedgehog',
    voice: 'squeak',
    pointerTheme: 'apple',
    nameEn: 'Hedgehog',
    nameZh: '小刺猬',
    defaultPrimary: '#8a5a33',
    defaultSecondary: '#f3e2c7',
    defaultEyeRing: '#2e1d14',
    presets: [
      { id: 'classic', labelEn: 'Classic', labelZh: '经典棕刺', primary: '#8a5a33', secondary: '#f3e2c7', eyeRing: '#2e1d14' },
      { id: 'cream', labelEn: 'Cream', labelZh: '奶油刺', primary: '#c9a06b', secondary: '#fdf3e0', eyeRing: '#3a2718' }
    ]
  },

  // ================= WILD (9) =================
  {
    id: 'red_panda',
    category: 'wild',
    archetype: 'red_panda',
    pattern: 'ringtail',
    voice: 'squeak',
    pointerTheme: 'bamboo',
    nameEn: 'Red panda',
    nameZh: '小熊猫',
    defaultPrimary: '#ba441f',
    defaultSecondary: '#3b1e14',
    defaultEyeRing: '#fdf8f2',
    presets: [
      { id: 'red', labelEn: 'Red', labelZh: '经典红棕', primary: '#ba441f', secondary: '#3b1e14', eyeRing: '#fdf8f2' },
      { id: 'autumn', labelEn: 'Autumn', labelZh: '暖枫橘', primary: '#de7835', secondary: '#5e2e1d', eyeRing: '#fff8ef' }
    ]
  },
  {
    id: 'fox',
    category: 'wild',
    archetype: 'fox',
    pattern: 'fox',
    voice: 'dog',
    pointerTheme: 'maple_leaf',
    nameEn: 'Fox',
    nameZh: '小狐狸',
    defaultPrimary: '#e8762c',
    defaultSecondary: '#fbf7f0',
    defaultEyeRing: '#261710',
    presets: [
      { id: 'red', labelEn: 'Red fox', labelZh: '赤狐', primary: '#e8762c', secondary: '#fbf7f0', eyeRing: '#261710' },
      { id: 'arctic', labelEn: 'Arctic', labelZh: '北极狐', primary: '#f4f6fa', secondary: '#dbe5f4', eyeRing: '#4da6e8' },
      { id: 'fennec', labelEn: 'Fennec', labelZh: '耳廓狐', primary: '#e8c18b', secondary: '#fff8ec', eyeRing: '#2e2014' }
    ]
  },
  {
    id: 'crab',
    category: 'wild',
    archetype: 'crab',
    pattern: 'crab',
    voice: 'crab',
    pointerTheme: 'pearl',
    nameEn: 'Crab',
    nameZh: '小螃蟹',
    defaultPrimary: '#e84735',
    defaultSecondary: '#f8a586',
    defaultEyeRing: '#ffffff',
    presets: [
      { id: 'coral', labelEn: 'Coral', labelZh: '珊瑚红', primary: '#e84735', secondary: '#f8a586', eyeRing: '#ffffff' },
      { id: 'blue', labelEn: 'Ocean', labelZh: '海蓝蟹', primary: '#4794d9', secondary: '#9ed2f7', eyeRing: '#ffffff' },
      { id: 'gold', labelEn: 'Gold', labelZh: '黄金蟹', primary: '#e9ad32', secondary: '#f9da87', eyeRing: '#ffffff' }
    ]
  },
  {
    id: 'capybara',
    category: 'wild',
    archetype: 'capybara',
    pattern: 'capybara',
    voice: 'squeak',
    pointerTheme: 'onsen_towel',
    nameEn: 'Capybara',
    nameZh: '水豚卡皮',
    defaultPrimary: '#b67d4c',
    defaultSecondary: '#6d472b',
    defaultEyeRing: '#f48c20',
    presets: [
      { id: 'classic', labelEn: 'Yuzu', labelZh: '顶橘子', primary: '#b67d4c', secondary: '#6d472b', eyeRing: '#f48c20' },
      { id: 'latte', labelEn: 'Latte', labelZh: '拿铁棕', primary: '#ba916e', secondary: '#7a583d', eyeRing: '#68b849' }
    ]
  },
  {
    id: 'panda',
    category: 'wild',
    archetype: 'red_panda',
    pattern: 'panda',
    voice: 'squeak',
    pointerTheme: 'bamboo_shoot',
    nameEn: 'Giant panda',
    nameZh: '大熊猫',
    defaultPrimary: '#f7f4ec',
    defaultSecondary: '#2b2b30',
    defaultEyeRing: '#2b2b30',
    presets: [
      { id: 'classic', labelEn: 'Classic', labelZh: '经典黑白', primary: '#f7f4ec', secondary: '#2b2b30', eyeRing: '#2b2b30' },
      { id: 'brown', labelEn: 'Brown', labelZh: '棕色熊猫', primary: '#f3e9dc', secondary: '#7a4b2a', eyeRing: '#4a2c18' }
    ]
  },
  {
    id: 'tiger',
    category: 'wild',
    archetype: 'cat',
    pattern: 'tiger',
    voice: 'cat',
    pointerTheme: 'meat',
    nameEn: 'Tiger cub',
    nameZh: '小老虎',
    defaultPrimary: '#f08a2e',
    defaultSecondary: '#fdf6ea',
    defaultEyeRing: '#2d1c10',
    presets: [
      { id: 'orange', labelEn: 'Orange', labelZh: '经典虎纹', primary: '#f08a2e', secondary: '#fdf6ea', eyeRing: '#2d1c10' },
      { id: 'white', labelEn: 'White tiger', labelZh: '白虎', primary: '#f4f1ea', secondary: '#3a3a42', eyeRing: '#5aa7e8' }
    ]
  },
  {
    id: 'penguin',
    category: 'wild',
    archetype: 'duck',
    pattern: 'penguin',
    voice: 'duck',
    pointerTheme: 'snowball',
    nameEn: 'Penguin',
    nameZh: '小企鹅',
    defaultPrimary: '#33415e',
    defaultSecondary: '#ffffff',
    defaultEyeRing: '#f28b36',
    presets: [
      { id: 'classic', labelEn: 'Classic', labelZh: '经典企鹅', primary: '#33415e', secondary: '#ffffff', eyeRing: '#f28b36' },
      { id: 'grey', labelEn: 'Grey chick', labelZh: '灰毛雏鹅', primary: '#9aa3b2', secondary: '#f4f6fa', eyeRing: '#f2a03d' }
    ]
  },
  {
    id: 'frog',
    category: 'wild',
    archetype: 'crab',
    pattern: 'frog',
    voice: 'squeak',
    pointerTheme: 'lotus_leaf',
    nameEn: 'Frog',
    nameZh: '小青蛙',
    defaultPrimary: '#58b368',
    defaultSecondary: '#fdf6d8',
    defaultEyeRing: '#2e4a22',
    presets: [
      { id: 'green', labelEn: 'Green', labelZh: '经典绿蛙', primary: '#58b368', secondary: '#fdf6d8', eyeRing: '#2e4a22' },
      { id: 'mint', labelEn: 'Mint', labelZh: '薄荷蛙', primary: '#8fd6b4', secondary: '#ffffff', eyeRing: '#2c5a44' }
    ]
  },
  {
    id: 'owl',
    category: 'wild',
    archetype: 'duck',
    pattern: 'owl',
    voice: 'squeak',
    pointerTheme: 'star',
    nameEn: 'Owl',
    nameZh: '猫头鹰',
    defaultPrimary: '#9a6a3f',
    defaultSecondary: '#f3e2c7',
    defaultEyeRing: '#f2b838',
    presets: [
      { id: 'brown', labelEn: 'Brown', labelZh: '经典棕鸮', primary: '#9a6a3f', secondary: '#f3e2c7', eyeRing: '#f2b838' },
      { id: 'snowy', labelEn: 'Snowy', labelZh: '雪鸮', primary: '#f2efe8', secondary: '#8a8f9a', eyeRing: '#f2a03d' }
    ]
  }
];

function getPetById(id, customPets) {
  if (Array.isArray(customPets)) {
    const foundCustom = customPets.find((p) => p.id === id);
    if (foundCustom) return foundCustom;
  }
  return BUILTIN_PETS.find((p) => p.id === id) || BUILTIN_PETS[0];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { PET_CATEGORIES, BUILTIN_PETS, getPetById };
} else if (typeof window !== 'undefined') {
  window.MeowPets = { PET_CATEGORIES, BUILTIN_PETS, getPetById };
}
