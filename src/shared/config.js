// Shared default settings, i18n strings, and action definitions

const DEFAULT_SETTINGS = {
  enabled: true,
  language: 'zh', // 'zh' | 'en'
  animalId: 'shorthair',
  customPets: [], // Array of imported .catcursor or image pet objects

  // Appearance
  primaryColor: '#16161a',
  secondaryColor: '#2c2c34',
  eyeRingColor: '#f2c144',
  shading: true,
  outlineEnabled: true,
  outlineWidth: 3.5,
  scale: 1.0, // 0.55 .. 1.8

  // Cursor marker
  pointerMode: 'dot', // 'paw' | 'dot' | 'own'
  pointerColor: '#16161a',
  pointerSize: 1.0, // 0.6 .. 1.8
  alwaysInFront: true,
  showEverywhere: false,
  showInScreenshots: false,

  // Individual actions
  actions: {
    move: true,
    click: true,
    drag: true,
    scroll: true,
    shake: true,
    rest: true,
    volume: true
  },

  // General
  sounds: true,
  volume: 0.6,
  startWithWindows: false,
  hotkey: 'Alt+Shift+C'
};

const I18N = {
  zh: {
    appName: 'MeowCursor',
    heroTitlePrefix: '你的指针是',
    heroDesc: '小圆点或猫爪印标记你的精确点击位置。点击右上角头像可切换动物、颜色、尺寸与轮廓。',
    heroDescOwn: '当前保留系统原生指针，宠物会乖乖跟在指针旁边互动。',
    toggleActiveReplace: '已开启 · 替换系统指针',
    toggleActiveOwn: '已开启 · 跟随系统指针',
    togglePaused: '已暂停 · 使用系统指针',
    cursorSuffix: '指针',
    trayHint: '关闭此窗口后，宠物仍会继续留在桌面陪伴你。点击右下角托盘图标可随时重新打开。',
    quitApp: '退出 MeowCursor',
    allStates: '全部动作',
    settings: '设置',
    chooseAnimal: '选择你的动物',
    dropHint: '拖入 .catcursor 或图片文件',
    addFile: '添加文件',
    exportFile: '导出 .catcursor',
    shadingTitle: '柔和光影',
    shadingDesc: '关闭后呈现扁平贴纸风格',
    outlineTitle: '贴纸白边',
    outlineDesc: '白色模切轮廓与柔和投影',
    outlineWidthTitle: '白边粗细',
    sizeTitle: '宠物尺寸',
    eyeRingTitle: '眼圈颜色',
    coloursSuffix: '配色',
    customColour: '自定义',
    pointerColour: '标记颜色',
    pointerSize: '标记大小',
    tabCursor: '指针',
    tabActions: '动作',
    tabGeneral: '通用',
    cursorIntro: '标记你精确点击的位置',
    alwaysInFrontTitle: '始终置顶于前方',
    alwaysInFrontDesc: '宠物永远不会遮挡点击标记',
    showEverywhereTitle: '在输入框中也显示',
    showEverywhereDesc: '悬停文字输入框时仍显示在光标旁',
    showInScreenshotsTitle: '在截屏和录屏中显示',
    showInScreenshotsDesc: '默认在截屏、录屏和屏幕共享中自动隐藏',
    modePaw: '猫爪印',
    modeDot: '小圆点',
    modeOwn: '系统原指针',
    actionsIntro: '按需关闭不想要的互动动作',
    soundsTitle: '动物音效',
    soundsDesc: '点击、互动和音量键时的可爱叫声',
    volumeTitle: '音量大小',
    startWithWinTitle: '开机自动启动',
    startWithWinDesc: '登录 Windows 时自动运行',
    hotkeyTitle: '全局快捷键',
    hotkeyDesc: '一键暂停/恢复（开会或游戏前很方便）',
    hotkeyRecording: '请按下组合键...',
    languageTitle: '界面语言',
    languageDesc: '切换中文或 English',
    restoreCursorBtn: '立即恢复系统指针',
    stageHint: '在黄垫上移动、点击、滚轮或快速晃动即可预览互动',
    importSuccess: '已导入自定义宠物',
    importError: '无法读取该文件，请使用 .catcursor / .png / .webp / .gif',
    exportSuccess: '已导出 .catcursor 宠物配置',
    states: {
      move: { label: '移动', desc: '跟着鼠标迈步小跑' },
      click: { label: '点击', desc: '点击时伸爪拍打' },
      drag: { label: '拖拽', desc: '拖动文件时紧紧扒住' },
      scroll: { label: '滚轮', desc: '滚动页面时蜷成球翻滚' },
      shake: { label: '晃动', desc: '快速甩鼠标会头晕翻肚皮' },
      rest: { label: '休息', desc: '静置片刻后蜷缩打盹 Zzz' },
      volume: { label: '音量键', desc: '按键盘音量键时兴奋跳起' }
    },
    categories: {
      cats: '猫咪',
      dogs: '狗狗',
      spiders: '蜘蛛',
      small: '小宠',
      wild: '野生',
      custom: '自定义'
    }
  },
  en: {
    appName: 'MeowCursor',
    heroTitlePrefix: 'Your pointer is a ',
    heroDesc: 'The marker shows the exact spot you click. To change the animal, its colour or size, click the avatar at the top right.',
    heroDescOwn: 'Keeping your standard OS pointer while your animal walks happily right beside it.',
    toggleActiveReplace: 'On, in place of your pointer',
    toggleActiveOwn: 'On, walking beside your pointer',
    togglePaused: 'Paused, using your normal pointer',
    cursorSuffix: 'cursor',
    trayHint: 'Close this window and the pet keeps going. The icon near the clock brings this window back.',
    quitApp: 'Quit MeowCursor',
    allStates: 'All states',
    settings: 'Settings',
    chooseAnimal: 'Choose your animal',
    dropHint: 'Drop a .catcursor or image file here',
    addFile: 'Add file',
    exportFile: 'Export .catcursor',
    shadingTitle: 'Shading',
    shadingDesc: 'Soft light and shadow — turn off for a flat look',
    outlineTitle: 'Sticker outline',
    outlineDesc: 'White die-cut border and soft drop shadow',
    outlineWidthTitle: 'Outline width',
    sizeTitle: 'Pet size',
    eyeRingTitle: 'Eye ring',
    coloursSuffix: 'colours',
    customColour: 'Custom',
    pointerColour: 'Marker colour',
    pointerSize: 'Marker size',
    tabCursor: 'Cursor',
    tabActions: 'Actions',
    tabGeneral: 'General',
    cursorIntro: 'Marks the exact spot you click',
    alwaysInFrontTitle: 'Always in front',
    alwaysInFrontDesc: 'Your animal never covers the click marker',
    showEverywhereTitle: 'Show everywhere',
    showEverywhereDesc: 'Also over text fields, beside the text cursor',
    showInScreenshotsTitle: 'Show in screenshots',
    showInScreenshotsDesc: 'Also in recordings and shared screens',
    modePaw: 'Paw print',
    modeDot: 'Dot',
    modeOwn: 'Your own',
    actionsIntro: 'Switch off any move you do not want',
    soundsTitle: 'Sounds',
    soundsDesc: 'The noises your animal makes',
    volumeTitle: 'Volume',
    startWithWinTitle: 'Start with Windows',
    startWithWinDesc: 'Opens automatically when you sign in',
    hotkeyTitle: 'Hotkey',
    hotkeyDesc: 'Turns it on and off instantly',
    hotkeyRecording: 'Press shortcut...',
    languageTitle: 'Language',
    languageDesc: 'Switch between Chinese and English',
    restoreCursorBtn: 'Restore OS cursor now',
    stageHint: 'Move, click, scroll, or shake over the mat to test reactions',
    importSuccess: 'Imported custom pet',
    importError: 'Unsupported file. Use .catcursor, .png, .webp, or .gif',
    exportSuccess: 'Exported .catcursor preset',
    states: {
      move: { label: 'Move', desc: 'Walks after your mouse' },
      click: { label: 'Click', desc: 'Swats when you click' },
      drag: { label: 'Drag', desc: 'Holds on while you drag' },
      scroll: { label: 'Scroll', desc: 'Curls into a ball and rolls' },
      shake: { label: 'Shake', desc: 'Gets dizzy and falls belly-up' },
      rest: { label: 'Rest', desc: 'Curls up and naps with Zzz' },
      volume: { label: 'Volume keys', desc: 'Jumps when you press volume keys' }
    },
    categories: {
      cats: 'Cats',
      dogs: 'Dogs',
      spiders: 'Spiders',
      small: 'Small pets',
      wild: 'Wild',
      custom: 'Custom'
    }
  }
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DEFAULT_SETTINGS, I18N };
} else if (typeof window !== 'undefined') {
  window.MeowConfig = { DEFAULT_SETTINGS, I18N };
}
