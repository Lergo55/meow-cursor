// Main MeowCursor Settings & Interactive Pet Studio UI

(function () {
  const { DEFAULT_SETTINGS, I18N } = window.MeowConfig;
  const { PET_CATEGORIES, BUILTIN_PETS, getPetById } = window.MeowPets;
  const { StickerBuffer, renderPetSticker, renderClickMarker, renderPropInteraction } = window.MeowRenderer;

  let settings = Object.assign({}, DEFAULT_SETTINGS);
  let activeCategory = 'cats';
  let activeDrawer = null; // 'animal' | 'settings' | null
  let isAllStatesOpen = false;
  let recordingHotkey = false;

  // Interactive demo state for the main yellow-mat stage
  let forcedStageMode = null;
  let forcedStageUntil = 0;
  let stagePointerX = 0;
  let stagePointerY = 0;
  let stageHovering = false;
  let stageLastX = 0;
  let stageLastDxSign = 0;
  let stageReversals = [];
  let stageClickPulse = 0;
  let stagePropTimer = 0;
  let stagePropSpin = 0;
  let stagePropSpinVel = 0;
  let stagePropWiggle = 0;
  let stageRollAngle = 0;
  let stageWalkPhase = 0;
  let stagePetX = 0;
  let stagePetY = 0;
  let stagePetVx = 0;
  let stageFacing = 1;
  let stageVisualFacing = 1;
  let stageTurnBounce = 0;
  let stageLandingSquash = 0;
  let stageMode = 'idle';
  let stagePrevMode = 'idle';
  let stagePoseBlend = 1;
  let stagePosePop = 0;
  let stageBodyBendX = 0;
  let stageBodyBendVelX = 0;
  let stageDragSwing = 0;
  let stageDragSwingVel = 0;
  let stageWalkBlend = 0;
  let stageRestBlend = 0;
  let stageIsDown = false;
  let stageDownX = 0;
  let stageDownY = 0;
  let stageIsDragging = false;
  let stageVolumeKind = 'up';

  const stageBuffer = new StickerBuffer(280);
  const avatarBuffer = new StickerBuffer(110);
  const thumbBuffers = new Map();

  const HOME_STATES = ['move', 'click', 'scroll', 'shake', 'rest', 'volume'];
  const ALL_STATES = ['move', 'click', 'drag', 'scroll', 'shake', 'rest', 'volume', 'play', 'special'];
  const QUICK_PICK_IDS = ['shorthair', 'tabby', 'corgi', 'red_panda', 'capybara'];

  const EYE_RING_SWATCHES = ['#f2c144', '#67c3ff', '#76d472', '#f2788a', '#ffffff', '#221c18'];
  const POINTER_COLOR_SWATCHES = ['#16161a', '#e9b53a', '#e5544d', '#3b82f6', '#10b981', '#ffffff'];

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function t() {
    return I18N[settings.language] || I18N.zh;
  }

  function petDisplayName(pet) {
    return settings.language === 'zh' ? pet.nameZh || pet.nameEn : pet.nameEn || pet.nameZh;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function patchSettings(partial) {
    settings = Object.assign({}, settings, partial);
    if (partial.actions) {
      settings.actions = Object.assign({}, settings.actions, partial.actions);
    }
    if (partial.specialActions) {
      settings.specialActions = Object.assign({}, settings.specialActions, partial.specialActions);
      partial = Object.assign({}, partial, { specialActions: settings.specialActions });
    }
    if (window.meowAPI) {
      window.meowAPI.updateSettings(partial);
    }
    syncUI();
  }

  // ==================== DRAWERS & MODAL ====================
  function setDrawer(name) {
    activeDrawer = activeDrawer === name ? null : name;
    $('appShell').classList.toggle('drawer-open', activeDrawer !== null);
    $('animalDrawer').classList.toggle('open', activeDrawer === 'animal');
    $('settingsDrawer').classList.toggle('open', activeDrawer === 'settings');
    $('btnAnimalDrawer').classList.toggle('active', activeDrawer === 'animal');
    $('btnSettings').classList.toggle('active', activeDrawer === 'settings');
    if (activeDrawer === 'animal') {
      renderAnimalGrid();
      renderColorPresets();
    }
  }

  function setAllStatesModal(open) {
    isAllStatesOpen = open;
    $('allStatesModal').classList.toggle('open', open);
    if (open) buildAllStatesModal();
  }

  // ==================== BUILD DYNAMIC UI SECTIONS ====================
  function drawBrandIcon() {
    const c = $('brandIconCanvas');
    const ctx = c.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    c.width = 32 * dpr;
    c.height = 32 * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 32, 32);

    // Cute miniature black cat logo mark
    ctx.fillStyle = '#17171b';
    ctx.beginPath();
    ctx.moveTo(6, 12);
    ctx.lineTo(8, 4);
    ctx.lineTo(14, 10);
    ctx.lineTo(18, 10);
    ctx.lineTo(24, 4);
    ctx.lineTo(26, 12);
    ctx.quadraticCurveTo(27, 25, 16, 26);
    ctx.quadraticCurveTo(5, 25, 6, 12);
    ctx.closePath();
    ctx.fill();

    // Golden eye rings
    ctx.strokeStyle = '#e9b53a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(12.2, 17, 2.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19.8, 17, 2.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  function buildStatesStrip() {
    const strip = $('statesStrip');
    strip.innerHTML = '';
    const dict = t();
    HOME_STATES.forEach((mode) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'state-tile';
      btn.dataset.stateMode = mode;

      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 104;
      btn.appendChild(c);

      const lbl = document.createElement('span');
      lbl.className = 'state-tile-label';
      lbl.textContent = dict.states[mode].label;
      btn.appendChild(lbl);

      btn.addEventListener('click', () => {
        triggerStagePreview(mode);
      });

      strip.appendChild(btn);
    });
  }

  function buildAllStatesModal() {
    const grid = $('allStatesGrid');
    grid.innerHTML = '';
    const dict = t();
    const curPet = getPetById(settings.animalId, settings.customPets);
    const spDef =
      window.MeowInteractions && curPet
        ? window.MeowInteractions.getSpecialInteraction(curPet.id, curPet.archetype)
        : null;
    ALL_STATES.forEach((mode) => {
      const card = document.createElement('div');
      card.className = 'modal-state-card';
      card.dataset.modalState = mode;

      const c = document.createElement('canvas');
      c.width = 192;
      c.height = 148;
      card.appendChild(c);

      const name = document.createElement('div');
      name.className = 'modal-state-name';
      name.textContent =
        mode === 'special' && spDef
          ? settings.language === 'zh'
            ? `专属 · ${spDef.labelZh}`
            : `Special · ${spDef.labelEn}`
          : dict.states[mode].label;
      card.appendChild(name);

      const desc = document.createElement('div');
      desc.className = 'modal-state-desc';
      desc.textContent =
        mode === 'special' && spDef
          ? settings.language === 'zh'
            ? spDef.descZh
            : spDef.descEn
          : dict.states[mode].desc;
      card.appendChild(desc);

      card.addEventListener('click', () => {
        if (settings.sounds) {
          const pet = getPetById(settings.animalId, settings.customPets);
          const theme = mode === 'play' || mode === 'special' || settings.pointerMode === 'themed' ? pet.pointerTheme || 'yarn' : null;
          window.MeowSound.play(pet.voice || 'cat', mode === 'play' ? 'click' : mode, settings.volume, theme);
        }
      });

      grid.appendChild(card);
    });
  }

  function renderQuickDock() {
    const row = $('quickDockRow');
    if (!row) return;
    row.innerHTML = '';
    const buf = new StickerBuffer(110);
    QUICK_PICK_IDS.forEach((id) => {
      const pet = getPetById(id, settings.customPets);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-pet-btn' + (settings.animalId === pet.id ? ' active' : '');
      btn.dataset.petId = pet.id;
      btn.title = petDisplayName(pet);

      const c = document.createElement('canvas');
      c.width = 84;
      c.height = 84;
      const cctx = c.getContext('2d');
      cctx.setTransform(2, 0, 0, 2, 0, 0);
      renderPetSticker(
        cctx,
        21,
        23,
        pet,
        {
          primaryColor: pet.defaultPrimary,
          secondaryColor: pet.defaultSecondary,
          eyeRingColor: pet.defaultEyeRing,
          shading: settings.shading,
          artStyle: settings.artStyle || 'clay',
          outlineEnabled: true,
          outlineWidth: 2.0,
          scale: 1,
          renderScale: 0.56,
          drawGroundShadow: false
        },
        { mode: 'idle', time: 0.4, facing: 1, lookX: -0.2, lookY: 0 },
        buf
      );
      btn.appendChild(c);

      btn.addEventListener('click', () => {
        activeCategory = pet.category || 'cats';
        patchSettings({
          animalId: pet.id,
          primaryColor: pet.defaultPrimary,
          secondaryColor: pet.defaultSecondary,
          eyeRingColor: pet.defaultEyeRing
        });
        stagePropTimer = 0.58;
        stagePropSpinVel = -12;
        stagePropWiggle = 0.9;
        if (settings.sounds) {
          const theme = settings.pointerMode === 'themed' ? pet.pointerTheme || 'yarn' : null;
          window.MeowSound.play(pet.voice || 'cat', 'click', settings.volume, theme);
        }
      });
      row.appendChild(btn);
    });
  }

  function renderCategoryTabs() {
    const wrap = $('categoryTabs');
    wrap.innerHTML = '';
    const dict = t();
    const cats = PET_CATEGORIES.slice();
    if (Array.isArray(settings.customPets) && settings.customPets.length > 0) {
      cats.push({ id: 'custom', labelEn: 'Custom', labelZh: '自定义' });
    }
    cats.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-tab' + (activeCategory === cat.id ? ' active' : '');
      btn.textContent = dict.categories[cat.id] || cat.labelEn;
      btn.addEventListener('click', () => {
        activeCategory = cat.id;
        renderCategoryTabs();
        renderAnimalGrid();
      });
      wrap.appendChild(btn);
    });
  }

  function renderAnimalGrid() {
    const grid = $('animalGrid');
    grid.innerHTML = '';

    const list =
      activeCategory === 'custom'
        ? settings.customPets || []
        : BUILTIN_PETS.filter((p) => p.category === activeCategory);

    list.forEach((pet) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'animal-card' + (settings.animalId === pet.id ? ' active' : '');

      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 116;
      const cctx = c.getContext('2d');
      const buf = new StickerBuffer(130);
      renderPetSticker(
        cctx,
        64,
        60,
        pet,
        {
          primaryColor: pet.defaultPrimary,
          secondaryColor: pet.defaultSecondary,
          eyeRingColor: pet.defaultEyeRing,
          shading: settings.shading,
          artStyle: settings.artStyle || 'clay',
          outlineEnabled: settings.outlineEnabled,
          outlineWidth: settings.outlineWidth == null ? 3.5 : settings.outlineWidth,
          scale: 1,
          renderScale: 1.24,
          drawGroundShadow: true
        },
        { mode: 'idle', time: 0.4, facing: 1, lookX: -0.2, lookY: 0 },
        buf
      );
      card.appendChild(c);

      const label = document.createElement('span');
      label.className = 'animal-card-name';
      label.textContent = petDisplayName(pet);
      card.appendChild(label);

      card.addEventListener('click', () => {
        patchSettings({
          animalId: pet.id,
          primaryColor: pet.defaultPrimary,
          secondaryColor: pet.defaultSecondary,
          eyeRingColor: pet.defaultEyeRing
        });
        if (settings.sounds) {
          window.MeowSound.play(pet.voice || 'cat', 'click', settings.volume);
        }
        renderAnimalGrid();
        renderColorPresets();
      });

      grid.appendChild(card);
    });
  }

  function renderColorPresets() {
    const wrap = $('colorPresets');
    wrap.innerHTML = '';
    const pet = getPetById(settings.animalId, settings.customPets);
    const dict = t();

    $('coloursSectionLabel').textContent =
      settings.language === 'zh'
        ? `${petDisplayName(pet)}${dict.coloursSuffix}`
        : `${petDisplayName(pet)} ${dict.coloursSuffix}`;

    const presets = pet.presets || [
      { id: 'default', labelEn: 'Default', labelZh: '默认', primary: pet.defaultPrimary, secondary: pet.defaultSecondary, eyeRing: pet.defaultEyeRing }
    ];

    let matchedPreset = false;
    presets.forEach((pr) => {
      const isActive =
        settings.primaryColor.toLowerCase() === pr.primary.toLowerCase() &&
        settings.secondaryColor.toLowerCase() === pr.secondary.toLowerCase();
      if (isActive) matchedPreset = true;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-pill' + (isActive ? ' active' : '');

      const dot = document.createElement('span');
      dot.className = 'preset-dot';
      dot.style.background = pr.primary;
      btn.appendChild(dot);

      const text = document.createElement('span');
      text.textContent = settings.language === 'zh' ? pr.labelZh || pr.labelEn : pr.labelEn;
      btn.appendChild(text);

      btn.addEventListener('click', () => {
        const isDefaultCoat =
          pr.primary.toLowerCase() === (pet.defaultPrimary || '').toLowerCase() &&
          pr.secondary.toLowerCase() === (pet.defaultSecondary || '').toLowerCase();
        patchSettings({
          primaryColor: pr.primary,
          secondaryColor: pr.secondary,
          eyeRingColor: pr.eyeRing || settings.eyeRingColor,
          artStyle: isDefaultCoat ? (settings.artStyle || 'clay') : 'vector'
        });
        renderColorPresets();
      });
      wrap.appendChild(btn);
    });

    // Custom color picker pill
    const customLabel = document.createElement('label');
    customLabel.className = 'preset-pill' + (!matchedPreset ? ' active' : '');
    customLabel.style.position = 'relative';

    const rdot = document.createElement('span');
    rdot.className = 'preset-dot rainbow-dot';
    customLabel.appendChild(rdot);

    const ctxt = document.createElement('span');
    ctxt.textContent = dict.customColour;
    customLabel.appendChild(ctxt);

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.className = 'color-input-hidden';
    picker.value = settings.primaryColor || '#16161a';
    picker.addEventListener('input', (e) => {
      patchSettings({ primaryColor: e.target.value, artStyle: 'vector' });
      renderColorPresets();
    });
    customLabel.appendChild(picker);
    wrap.appendChild(customLabel);
  }

  function renderSwatchRow(containerId, swatches, currentColor, onPick) {
    const wrap = $(containerId);
    wrap.innerHTML = '';
    swatches.forEach((hex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn' + (currentColor.toLowerCase() === hex.toLowerCase() ? ' active' : '');
      btn.style.background = hex;
      btn.addEventListener('click', () => onPick(hex));
      wrap.appendChild(btn);
    });

    // Custom rainbow color picker swatch
    const custom = document.createElement('label');
    custom.className = 'swatch-btn rainbow-dot';
    custom.style.position = 'relative';
    custom.style.display = 'inline-block';
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.className = 'color-input-hidden';
    inp.value = currentColor || '#e9b53a';
    inp.addEventListener('input', (e) => onPick(e.target.value));
    custom.appendChild(inp);
    wrap.appendChild(custom);
  }

  function renderActionsTab() {
    const list = $('actionsList');
    list.innerHTML = '';
    const dict = t();
    ALL_STATES.forEach((key) => {
      const row = document.createElement('div');
      row.className = 'setting-row';

      const info = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'row-title';
      title.textContent = dict.states[key].label;
      const sub = document.createElement('div');
      sub.className = 'row-sub';
      sub.textContent = dict.states[key].desc;
      info.appendChild(title);
      info.appendChild(sub);

      const sw = document.createElement('label');
      sw.className = 'switch';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = settings.actions[key] !== false;
      cb.addEventListener('change', () => {
        const nextActions = Object.assign({}, settings.actions, { [key]: cb.checked });
        patchSettings({ actions: nextActions });
      });
      const sl = document.createElement('span');
      sl.className = 'slider';
      sw.appendChild(cb);
      sw.appendChild(sl);

      row.appendChild(info);
      row.appendChild(sw);
      list.appendChild(row);
    });

    // Per-pet signature interaction switches (16 animals, individually)
    const head = document.createElement('div');
    head.className = 'setting-row';
    const headInfo = document.createElement('div');
    const headTitle = document.createElement('div');
    headTitle.className = 'row-title';
    headTitle.textContent = dict.specialPerPetTitle;
    const headSub = document.createElement('div');
    headSub.className = 'row-sub';
    headSub.textContent = dict.specialPerPetDesc;
    headInfo.appendChild(headTitle);
    headInfo.appendChild(headSub);
    head.appendChild(headInfo);
    list.appendChild(head);

    const interactions = window.MeowInteractions;
    const specialMasterOn = settings.actions.special !== false;
    head.style.opacity = specialMasterOn ? '1' : '0.48';
    BUILTIN_PETS.forEach((pet) => {
      const def = interactions ? interactions.getSpecialInteraction(pet.id, pet.archetype) : null;
      const row = document.createElement('div');
      row.className = 'setting-row';
      row.style.opacity = specialMasterOn ? '1' : '0.48';
      const info = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'row-title';
      title.textContent =
        petDisplayName(pet) + ' · ' + (def ? (settings.language === 'zh' ? def.labelZh : def.labelEn) : '');
      const sub = document.createElement('div');
      sub.className = 'row-sub';
      sub.textContent = def ? (settings.language === 'zh' ? def.descZh : def.descEn) : '';
      info.appendChild(title);
      info.appendChild(sub);
      const sw = document.createElement('label');
      sw.className = 'switch';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !settings.specialActions || settings.specialActions[pet.id] !== false;
      cb.addEventListener('change', () => {
        patchSettings({ specialActions: { [pet.id]: cb.checked } });
      });
      const sl = document.createElement('span');
      sl.className = 'slider';
      sw.appendChild(cb);
      sw.appendChild(sl);
      row.appendChild(info);
      row.appendChild(sw);
      list.appendChild(row);
    });
  }

  // ==================== SYNC ALL TEXT & CONTROLS ====================
  function syncUI() {
    const dict = t();
    const pet = getPetById(settings.animalId, settings.customPets);
    const pName = petDisplayName(pet);

    $('btnAllStates').textContent = dict.allStates;
    $('btnLang').textContent = settings.language === 'zh' ? 'EN' : '中文';
    $('heroTitle').textContent =
      settings.language === 'zh'
        ? `${dict.heroTitlePrefix}${pName}`
        : `${dict.heroTitlePrefix}${pName.toLowerCase()}`;
    $('heroDesc').textContent = settings.pointerMode === 'own' ? dict.heroDescOwn : dict.heroDesc;

    $('masterCardTitle').textContent =
      settings.language === 'zh' ? `${pName}${dict.cursorSuffix}` : `${pName} ${dict.cursorSuffix}`;
    const hotkeyText = (settings.hotkey || 'Alt+Shift+C').replace(/\+/g, ' + ');
    $('statusPill').classList.toggle('paused', !settings.enabled);
    $('statusPillText').textContent = settings.enabled
      ? settings.language === 'zh'
        ? `运行中 · ${hotkeyText}`
        : `Active · ${hotkeyText}`
      : settings.language === 'zh'
      ? `已暂停 · ${hotkeyText}`
      : `Paused · ${hotkeyText}`;

    $('quickDockLabel').textContent = settings.language === 'zh' ? '快捷切换' : 'Quick pick';
    $('btnQuickMore').textContent = settings.language === 'zh' ? '全部 16 只 ›' : 'All 16 pets ›';

    const activeThemeKey = pet.pointerTheme || 'yarn';
    const activeThemeName = (dict.pointerThemes && dict.pointerThemes[activeThemeKey]) || dict.modeThemed;
    const pointerChipText =
      settings.pointerMode === 'themed'
        ? settings.language === 'zh'
          ? `专属 · ${activeThemeName}`
          : activeThemeName
        : settings.pointerMode === 'paw'
        ? dict.modePaw
        : settings.pointerMode === 'dot'
        ? dict.modeDot
        : dict.modeOwn;

    $('masterCardSub').textContent = !settings.enabled
      ? dict.togglePaused
      : settings.pointerMode === 'own'
      ? dict.toggleActiveOwn
      : `${dict.toggleActiveReplace} · ${pointerChipText}`;

    $('stageToyChipLabel').textContent = pointerChipText;
    $('stageToyChip').style.display = settings.pointerMode === 'own' ? 'none' : 'inline-flex';
    drawStageToyChipIcon(pet);
    renderQuickDock();

    $('toggleMaster').checked = !!settings.enabled;
    $('trayHint').textContent = dict.trayHint;
    $('btnQuit').textContent = dict.quitApp;
    $('stageHint').textContent = dict.stageHint;

    // Animal Drawer text
    $('animalDrawerTitle').textContent = dict.chooseAnimal;
    if ($('artStyleLabel')) $('artStyleLabel').textContent = dict.artStyleTitle;
    if ($('btnStyleClay')) $('btnStyleClay').textContent = dict.artStyleClay;
    if ($('btnStyleVector')) $('btnStyleVector').textContent = dict.artStyleVector;
    const curArt = settings.artStyle || 'clay';
    document.querySelectorAll('#artStyleTabs [data-art-style]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.artStyle === curArt);
    });
    $('dropHint').textContent = dict.dropHint;
    $('btnAddFile').textContent = dict.addFile;
    $('btnExportFile').textContent = settings.language === 'zh' ? '导出' : 'Export';
    $('shadingTitle').textContent = dict.shadingTitle;
    $('shadingDesc').textContent = dict.shadingDesc;
    $('toggleShading').checked = settings.shading !== false;
    $('outlineTitle').textContent = dict.outlineTitle;
    $('outlineDesc').textContent = dict.outlineDesc;
    $('toggleOutline').checked = settings.outlineEnabled !== false;
    $('outlineWidthLabel').textContent = dict.outlineWidthTitle;
    const ow = settings.outlineWidth == null ? 3.5 : settings.outlineWidth;
    $('rangeOutlineWidth').value = Math.round(ow * 10);
    $('outlineWidthValue').textContent = `${ow.toFixed(1)}px`;
    $('outlineWidthSection').style.display = settings.outlineEnabled !== false ? 'block' : 'none';
    $('eyeRingLabel').textContent = dict.eyeRingTitle;
    $('sizeLabel').textContent = dict.sizeTitle;
    $('rangeScale').value = Math.round((settings.scale || 1) * 100);
    $('sizeValue').textContent = `${Math.round((settings.scale || 1) * 100)}%`;

    // Settings Drawer text
    $('settingsDrawerTitle').textContent = dict.settings;
    $('tabBtnCursor').textContent = dict.tabCursor;
    $('tabBtnActions').textContent = dict.tabActions;
    $('tabBtnGeneral').textContent = dict.tabGeneral;
    $('cursorIntro').textContent = dict.cursorIntro;
    $('alwaysInFrontTitle').textContent = dict.alwaysInFrontTitle;
    $('alwaysInFrontDesc').textContent = dict.alwaysInFrontDesc;
    $('toggleAlwaysInFront').checked = settings.alwaysInFront !== false;
    $('showEverywhereTitle').textContent = dict.showEverywhereTitle;
    $('showEverywhereDesc').textContent = dict.showEverywhereDesc;
    $('toggleShowEverywhere').checked = !!settings.showEverywhere;
    $('showInScreenshotsTitle').textContent = dict.showInScreenshotsTitle;
    $('showInScreenshotsDesc').textContent = dict.showInScreenshotsDesc;
    $('toggleShowInScreenshots').checked = !!settings.showInScreenshots;

    const themeKey = pet.pointerTheme || 'yarn';
    const themeLabel = (dict.pointerThemes && dict.pointerThemes[themeKey]) || dict.modeThemed;
    $('modeThemedLabel').textContent =
      settings.language === 'zh' ? `专属 · ${themeLabel}` : themeLabel;
    $('modePawLabel').textContent = dict.modePaw;
    $('modeDotLabel').textContent = dict.modeDot;
    $('modeOwnLabel').textContent = dict.modeOwn;
    document.querySelectorAll('.pointer-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.mode === settings.pointerMode);
    });
    drawThemedPointerPreviewIcon(pet);
    $('pointerStyleControls').style.display = settings.pointerMode === 'own' ? 'none' : 'block';
    $('pointerColorLabel').textContent = dict.pointerColour;
    $('pointerSizeLabel').textContent = dict.pointerSize;
    $('rangePointerSize').value = Math.round((settings.pointerSize || 1) * 100);
    $('pointerSizeVal').textContent = `${Math.round((settings.pointerSize || 1) * 100)}%`;

    $('actionsIntro').textContent = dict.actionsIntro;
    $('soundsTitle').textContent = dict.soundsTitle;
    $('soundsDesc').textContent = dict.soundsDesc;
    $('toggleSounds').checked = settings.sounds !== false;
    $('volumeTitle').textContent = dict.volumeTitle;
    $('rangeVolume').value = Math.round((settings.volume == null ? 0.6 : settings.volume) * 100);
    $('volumeVal').textContent = `${Math.round((settings.volume == null ? 0.6 : settings.volume) * 100)}%`;
    $('startWithWinTitle').textContent = dict.startWithWinTitle;
    $('startWithWinDesc').textContent = dict.startWithWinDesc;
    $('toggleStartWithWin').checked = !!settings.startWithWindows;
    $('hotkeyTitle').textContent = dict.hotkeyTitle;
    $('hotkeyDesc').textContent = dict.hotkeyDesc;
    $('btnHotkey').textContent = recordingHotkey
      ? dict.hotkeyRecording
      : (settings.hotkey || 'Alt+Shift+C').replace(/\+/g, ' + ');
    $('languageTitle').textContent = dict.languageTitle;
    $('languageDesc').textContent = dict.languageDesc;
    $('btnRestoreCursor').textContent = dict.restoreCursorBtn;
    $('allStatesModalTitle').textContent = dict.allStates;

    document.querySelectorAll('.lang-opt').forEach((el) => {
      el.classList.toggle('active', el.dataset.lang === settings.language);
    });

    // Update state strip labels & disabled visuals
    document.querySelectorAll('.state-tile').forEach((tile) => {
      const m = tile.dataset.stateMode;
      tile.querySelector('.state-tile-label').textContent = dict.states[m].label;
      tile.classList.toggle('disabled', settings.actions[m] === false);
      tile.classList.toggle('active', forcedStageMode === m && performance.now() < forcedStageUntil);
    });

    renderSwatchRow('eyeRingSwatches', EYE_RING_SWATCHES, settings.eyeRingColor || '#f2c144', (hex) => {
      patchSettings({ eyeRingColor: hex });
    });
    renderSwatchRow('pointerColorSwatches', POINTER_COLOR_SWATCHES, settings.pointerColor || '#16161a', (hex) => {
      patchSettings({ pointerColor: hex });
    });

    renderCategoryTabs();
    renderActionsTab();
    if (isAllStatesOpen) buildAllStatesModal();
    if (activeDrawer === 'animal') {
      renderAnimalGrid();
      renderColorPresets();
    }
    drawAvatarBadge();
    syncSliderFills();
  }

  function syncSliderFills() {
    document.querySelectorAll('.range-input').forEach((input) => {
      const min = Number(input.min || 0);
      const max = Number(input.max || 100);
      const val = Number(input.value || 0);
      const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
      input.style.setProperty('--pct', `${pct.toFixed(1)}%`);
    });
  }

  function drawStageToyChipIcon(pet) {
    const c = $('stageToyChipCanvas');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 22, 22);
    renderClickMarker(ctx, 11, 11, {
      pointerMode: settings.pointerMode === 'own' ? 'themed' : settings.pointerMode,
      pointerTheme: (pet && pet.pointerTheme) || 'yarn', petId: pet && pet.id,
      pointerColor: settings.pointerColor,
      pointerSize: settings.pointerMode === 'dot' ? 1.2 : settings.pointerMode === 'paw' ? 0.85 : 0.50,
      clickPulse: 0,
      time: 0.4,
      walkPhase: 0
    });
  }

  function drawThemedPointerPreviewIcon(pet) {
    const c = $('themedPointerIcon');
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 30, 30);
    renderClickMarker(ctx, 15, 15, {
      pointerMode: 'themed',
      pointerTheme: (pet && pet.pointerTheme) || 'yarn', petId: pet && pet.id,
      pointerColor: settings.pointerColor,
      pointerSize: 0.68,
      clickPulse: 0,
      time: 0.4,
      walkPhase: 0
    });
  }

  function drawAvatarBadge() {
    const c = $('avatarCanvas');
    const ctx = c.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    c.width = 44 * dpr;
    c.height = 44 * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, 44, 44);

    const pet = getPetById(settings.animalId, settings.customPets);
    renderPetSticker(
      ctx,
      22,
      25,
      pet,
      {
        primaryColor: settings.primaryColor || pet.defaultPrimary,
        secondaryColor: settings.secondaryColor || pet.defaultSecondary,
        eyeRingColor: settings.eyeRingColor || pet.defaultEyeRing,
        shading: settings.shading,
        artStyle: settings.artStyle || 'clay',
        outlineEnabled: true,
        outlineWidth: 2.0,
        scale: 1,
        renderScale: 0.52,
        drawGroundShadow: false
      },
      { mode: 'idle', time: 0.5, facing: 1, lookX: 0, lookY: 0 },
      avatarBuffer
    );
  }

  // ==================== INTERACTIVE STAGE PREVIEW ====================
  function triggerStagePreview(mode) {
    forcedStageMode = mode;
    forcedStageUntil = performance.now() + (mode === 'rest' || mode === 'shake' ? 3200 : 1800);
    if (mode === 'click' || mode === 'special') {
      stageClickPulse = 1.0;
      stagePropTimer = 0.62;
      stagePropSpinVel = -14;
      stagePropWiggle = 1.0;
    }
    if (mode === 'volume') {
      const kinds = ['up', 'down', 'mute'];
      stageVolumeKind = kinds[(kinds.indexOf(stageVolumeKind) + 1) % kinds.length];
    }
    if (settings.sounds) {
      const pet = getPetById(settings.animalId, settings.customPets);
      const theme = settings.pointerMode === 'themed' ? pet.pointerTheme || 'yarn' : null;
      window.MeowSound.play(pet.voice || 'cat', mode, settings.volume, theme);
    }
    syncUI();
  }

  function setupStageInteractions() {
    const stage = $('stageContainer');
    const getRel = (e) => {
      const r = stage.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
    };

    stage.addEventListener('mousemove', (e) => {
      const p = getRel(e);
      stageHovering = true;
      stagePointerX = p.x;
      stagePointerY = p.y;

      const dx = p.x - stageLastX;
      stageLastX = p.x;

      if (stageIsDown && Math.hypot(p.x - stageDownX, p.y - stageDownY) > 10) {
        stageIsDragging = true;
      }

      if (Math.abs(dx) > 10) {
        const sign = dx > 0 ? 1 : -1;
        const now = performance.now();
        if (stageLastDxSign !== 0 && sign !== stageLastDxSign) {
          stageReversals.push(now);
          while (stageReversals.length && now - stageReversals[0] > 480) stageReversals.shift();
          if (stageReversals.length >= 4) {
            stageReversals = [];
            triggerStagePreview('shake');
          }
        }
        stageLastDxSign = sign;
      }
    });

    stage.addEventListener('mouseleave', () => {
      stageHovering = false;
      stageIsDown = false;
      stageIsDragging = false;
    });

    stage.addEventListener('mousedown', (e) => {
      const p = getRel(e);
      stageIsDown = true;
      stageIsDragging = false;
      stageDownX = p.x;
      stageDownY = p.y;
      // Clicking directly on the pet's body on the studio mat previews its unique signature interaction!
      const petCenterX = p.w * 0.5 + stagePetX;
      const petCenterY = p.h * 0.56 - 10 + stagePetY;
      const hitPet = Math.hypot(p.x - petCenterX, p.y - petCenterY) < 58;
      triggerStagePreview(hitPet ? 'special' : 'click');
    });

    window.addEventListener('mouseup', () => {
      stageIsDown = false;
      stageIsDragging = false;
    });

    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        stageRollAngle += (e.deltaY > 0 ? 1 : -1) * 0.7;
        forcedStageMode = 'scroll';
        forcedStageUntil = performance.now() + 800;
        syncUI();
      },
      { passive: false }
    );
  }

  // ==================== IMPORT / EXPORT .catcursor & CUSTOM IMAGES ====================
  async function handleImportedFile(file) {
    if (!file) return;
    const dict = t();
    const lower = file.name.toLowerCase();

    try {
      if (lower.endsWith('.catcursor') || lower.endsWith('.json')) {
        const text = await file.text();
        const data = JSON.parse(text);
        const id = 'custom_' + Date.now();
        const newPet = {
          id,
          category: 'custom',
          archetype: data.archetype || 'cat',
          pattern: data.pattern || 'solid',
          voice: data.voice || 'cat',
          pointerTheme: data.pointerTheme || 'yarn',
          nameEn: data.nameEn || data.name || file.name.replace(/\.(catcursor|json)$/i, ''),
          nameZh: data.nameZh || data.name || file.name.replace(/\.(catcursor|json)$/i, ''),
          defaultPrimary: data.primaryColor || '#151519',
          defaultSecondary: data.secondaryColor || '#2d2d35',
          defaultEyeRing: data.eyeRingColor || '#f2c144',
          customImage: !!data.imageDataUrl,
          imageDataUrl: data.imageDataUrl || null
        };
        const nextCustom = (settings.customPets || []).concat([newPet]);
        activeCategory = 'custom';
        patchSettings({
          customPets: nextCustom,
          animalId: newPet.id,
          primaryColor: newPet.defaultPrimary,
          secondaryColor: newPet.defaultSecondary,
          eyeRingColor: newPet.defaultEyeRing
        });
        renderAnimalGrid();
        renderColorPresets();
        showToast(`${dict.importSuccess}: ${petDisplayName(newPet)}`);
      } else if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => {
          const id = 'custom_img_' + Date.now();
          const cleanName = file.name.replace(/\.[^.]+$/, '');
          const newPet = {
            id,
            category: 'custom',
            archetype: 'cat',
            pattern: 'solid',
            voice: 'cat',
            nameEn: cleanName,
            nameZh: cleanName,
            defaultPrimary: '#151519',
            defaultSecondary: '#2d2d35',
            defaultEyeRing: '#f2c144',
            customImage: true,
            imageDataUrl: reader.result
          };
          const nextCustom = (settings.customPets || []).concat([newPet]);
          activeCategory = 'custom';
          patchSettings({
            customPets: nextCustom,
            animalId: newPet.id
          });
          renderAnimalGrid();
          renderColorPresets();
          showToast(`${dict.importSuccess}: ${cleanName}`);
        };
        reader.readAsDataURL(file);
      } else {
        showToast(dict.importError);
      }
    } catch (err) {
      showToast(dict.importError);
    }
  }

  function exportCurrentPet() {
    const pet = getPetById(settings.animalId, settings.customPets);
    const payload = {
      format: 'meow-cursor-pet-v1',
      nameEn: pet.nameEn,
      nameZh: pet.nameZh,
      archetype: pet.archetype,
      pattern: pet.pattern,
      voice: pet.voice,
      pointerTheme: pet.pointerTheme || 'yarn', petId: pet.id,
      primaryColor: settings.primaryColor,
      secondaryColor: settings.secondaryColor,
      eyeRingColor: settings.eyeRingColor,
      shading: settings.shading,
      outlineEnabled: settings.outlineEnabled,
      imageDataUrl: pet.imageDataUrl || null
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(pet.id || 'pet').replace(/[^a-z0-9_-]/gi, '_')}.catcursor`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(t().exportSuccess);
  }

  // ==================== ANIMATION LOOP (STAGE + 6 THUMBNAILS + MODAL) ====================
  let lastAnimMs = performance.now();

  function renderFrame(nowMs) {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastAnimMs) / 1000));
    lastAnimMs = nowMs;
    const tSec = nowMs / 1000;

    const pet = getPetById(settings.animalId, settings.customPets);
    const baseStyle = {
      primaryColor: settings.primaryColor || pet.defaultPrimary,
      secondaryColor: settings.secondaryColor || pet.defaultSecondary,
      eyeRingColor: settings.eyeRingColor || pet.defaultEyeRing,
      shading: settings.shading,
      artStyle: settings.artStyle || 'clay',
      outlineEnabled: settings.outlineEnabled,
      outlineWidth: settings.outlineWidth
    };

    // 1. Main Interactive Yellow-Mat Stage
    const stageCanvas = $('stageCanvas');
    const stageRect = stageCanvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (stageRect.width > 0 && stageRect.height > 0) {
      const targetW = Math.round(stageRect.width * dpr);
      const targetH = Math.round(stageRect.height * dpr);
      if (stageCanvas.width !== targetW || stageCanvas.height !== targetH) {
        stageCanvas.width = targetW;
        stageCanvas.height = targetH;
      }
      const sctx = stageCanvas.getContext('2d');
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.clearRect(0, 0, stageRect.width, stageRect.height);

      const cx = stageRect.width * 0.5;
      const cy = stageRect.height * 0.56;

      // Sunlit warm honey-gold oval play mat with soft ambient rim glow
      const matRx = Math.min(136, stageRect.width * 0.38);
      const matRy = 42;
      sctx.save();
      sctx.shadowColor = 'rgba(235, 179, 52, 0.34)';
      sctx.shadowBlur = 22;
      sctx.shadowOffsetY = 6;
      const matGrad = sctx.createLinearGradient(cx, cy + 28 - matRy, cx, cy + 28 + matRy);
      matGrad.addColorStop(0, '#f4c752');
      matGrad.addColorStop(1, '#e4a725');
      sctx.fillStyle = matGrad;
      sctx.beginPath();
      sctx.ellipse(cx, cy + 28, matRx, matRy, 0, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();

      // Subtle inner sunlit ellipse highlight on mat
      sctx.fillStyle = 'rgba(255, 250, 228, 0.22)';
      sctx.beginPath();
      sctx.ellipse(cx - 10, cy + 20, matRx * 0.68, matRy * 0.56, 0, 0, Math.PI * 2);
      sctx.fill();

      // Determine current demo state on stage
      const prevStagePetX = stagePetX;
      let mode = 'idle';
      let actionProgress = 0;
      if (stageIsDragging) {
        mode = 'drag';
        // Follow cursor smoothly underneath pointer as if pinched by the scruff!
        const targetDragX = Math.max(-88, Math.min(88, stagePointerX - cx));
        const targetDragY = Math.max(-34, Math.min(34, stagePointerY - cy + 16));
        const df = 1 - Math.exp(-22 * dt);
        stagePetX += (targetDragX - stagePetX) * df;
        stagePetY += (targetDragY - stagePetY) * df;
      } else if (forcedStageMode && nowMs < forcedStageUntil) {
        mode = forcedStageMode;
        if (mode === 'click') {
          actionProgress = (nowMs % 580) / 580;
        } else if (mode === 'special') {
          const def = window.MeowInteractions
            ? window.MeowInteractions.getSpecialInteraction(pet.id, pet.archetype)
            : null;
          const cycleMs = Math.round(((def && def.duration) || 1) * 1000) + 450;
          actionProgress = Math.min(1, (nowMs % cycleMs) / (((def && def.duration) || 1) * 1000));
        } else if (mode === 'volume') {
          actionProgress = (nowMs % 820) / 820;
        } else if (mode === 'scroll') {
          stageRollAngle += dt * 7.5;
        } else if (mode === 'move') {
          // Walk playfully back and forth across the yellow mat during Move preview!
          const pace = Math.sin(tSec * 2.4);
          const nextX = pace * 44;
          const dxPace = nextX - stagePetX;
          if (Math.abs(dxPace) > 0.2) {
            const nf = dxPace < 0 ? 1 : -1;
            if (nf !== stageFacing) { stageFacing = nf; stageTurnBounce = 1.0; }
          }
          stagePetX = nextX;
          stagePetY = 0;
          stageWalkPhase += Math.min(dt * 11.5, Math.max(dt * 7.4, Math.abs(dxPace) * 0.065));
        }
      } else {
        if (forcedStageMode) {
          forcedStageMode = null;
          document.querySelectorAll('.state-tile.active').forEach((el) => el.classList.remove('active'));
        }
        // Oscillation-free radial chase inside the yellow mat when hovering
        if (stageHovering) {
          const relCursorX = Math.max(-92, Math.min(92, stagePointerX - cx));
          const relCursorY = Math.max(-36, Math.min(34, stagePointerY - cy));
          const toX = relCursorX - stagePetX;
          const toY = relCursorY - stagePetY;
          const dist = Math.hypot(toX, toY);
          const stopR = 38;
          if (dist > stopR) {
            const excess = dist - stopR;
            const step = Math.min(excess, Math.max(90, excess * 6.5) * dt);
            const sxStep = (toX / dist) * step;
            const syStep = (toY / dist) * step;
            stagePetX = Math.max(-72, Math.min(72, stagePetX + sxStep));
            stagePetY = Math.max(-24, Math.min(24, stagePetY + syStep));
            if (Math.abs(sxStep) > 0.35) {
              const nf = sxStep < 0 ? 1 : -1;
              if (nf !== stageFacing) { stageFacing = nf; stageTurnBounce = 1.0; }
            }
            mode = 'move';
            stageWalkPhase += Math.min(dt * 12.2, Math.max(dt * 7.0, step * 0.065));
          } else if (Math.abs(toX) > 12) {
            const nf = toX < 0 ? 1 : -1;
            if (nf !== stageFacing) { stageFacing = nf; stageTurnBounce = 1.0; }
          }
        } else {
          const backDx = 0 - stagePetX;
          const backDy = 0 - stagePetY;
          const backDist = Math.hypot(backDx, backDy);
          if (backDist > 2) {
            const step = Math.min(backDist, Math.max(70, backDist * 5) * dt);
            stagePetX += (backDx / backDist) * step;
            stagePetY += (backDy / backDist) * step;
            if (Math.abs(backDx) > 3) {
              const nf = backDx < 0 ? 1 : -1;
              if (nf !== stageFacing) { stageFacing = nf; stageTurnBounce = 1.0; }
            }
            mode = 'move';
            stageWalkPhase += Math.min(dt * 12.2, Math.max(dt * 7.0, step * 0.065));
          } else {
            stagePetX = 0;
            stagePetY = 0;
            stageFacing = 1;
          }
        }
      }

      // Sync claymation springs, 3D turntable flip, pose crossfade, and drag pendulum on stage!
      const newStageVx = (stagePetX - prevStagePetX) / dt;
      const stageAx = (newStageVx - stagePetVx) / dt;
      stagePetVx = newStageVx;

      if (mode !== stageMode) {
        if ((stageMode === 'move' || stageMode === 'drag') && mode === 'idle') {
          stageLandingSquash = 0.78;
        }
        stagePrevMode = stageMode;
        stageMode = mode;
        stagePoseBlend = 0;
        stagePosePop = 1.0;
      }
      if (stagePoseBlend < 1) stagePoseBlend = Math.min(1, stagePoseBlend + dt * 11.5);
      if (stagePosePop > 0) stagePosePop = Math.max(0, stagePosePop - dt * 5.2);
      if (stageTurnBounce > 0) stageTurnBounce = Math.max(0, stageTurnBounce - dt * 9.5);
      if (stageLandingSquash > 0) stageLandingSquash = Math.max(0, stageLandingSquash - dt * 5.8);

      if (stageVisualFacing !== stageFacing) {
        const diff = stageFacing - stageVisualFacing;
        const stepF = Math.sign(diff) * 18.5 * dt;
        stageVisualFacing = Math.abs(stepF) >= Math.abs(diff) ? stageFacing : stageVisualFacing + stepF;
      }

      const bendTarget = Math.max(-5.5, Math.min(5.5, (-stageAx * stageFacing) * 0.0012 + (-stagePetVx * stageFacing) * 0.008));
      stageBodyBendVelX += ((bendTarget - stageBodyBendX) * 155 - stageBodyBendVelX * 14.5) * dt;
      stageBodyBendX += stageBodyBendVelX * dt;

      const swingTarget = mode === 'drag' ? Math.max(-0.42, Math.min(0.42, (stagePetVx * stageFacing) * 0.0012)) : 0;
      stageDragSwingVel += ((swingTarget - stageDragSwing) * 130 - stageDragSwingVel * 11.5) * dt;
      stageDragSwing += stageDragSwingVel * dt;

      if (stageClickPulse > 0) stageClickPulse = Math.max(0, stageClickPulse - dt * 3.5);
      if (stagePropTimer > 0) stagePropTimer = Math.max(0, stagePropTimer - dt);
      if (stagePropWiggle > 0) stagePropWiggle = Math.max(0, stagePropWiggle - dt * 2.5);
      stagePropSpin += stagePropSpinVel * dt;
      stagePropSpinVel *= Math.pow(0.03, dt);

      const petDrawX = cx + stagePetX;
      const petDrawY = cy - 10 + stagePetY;
      const specialDef =
        mode === 'special' && window.MeowInteractions
          ? window.MeowInteractions.getSpecialInteraction(pet.id, pet.archetype)
          : null;
      const markerX = specialDef ? petDrawX - stageFacing * 54 : stageHovering ? stagePointerX : cx - 50;
      const markerY = specialDef ? petDrawY + 18 : stageHovering ? stagePointerY : cy + 32;

      const lookDx = markerX - petDrawX;
      const lookDy = markerY - petDrawY;
      const lookDist = Math.max(1, Math.hypot(lookDx, lookDy));

      const targetWB = mode === 'move' ? 1 : 0;
      const targetRB = mode === 'rest' ? 1 : 0;
      stageWalkBlend += (targetWB - stageWalkBlend) * (1 - Math.exp(-(targetWB ? 16 : 11) * dt));
      stageRestBlend += (targetRB - stageRestBlend) * (1 - Math.exp(-(targetRB ? 5 : 14) * dt));

      const stageState = {
        mode,
        prevMode: stagePrevMode,
        poseBlend: stagePoseBlend,
        posePop: stagePosePop,
        time: tSec,
        walkPhase: stageWalkPhase,
        walkBlend: stageWalkBlend,
        restBlend: stageRestBlend,
        rollAngle: stageRollAngle,
        facing: stageFacing,
        visualFacing: stageVisualFacing,
        turnBounce: stageTurnBounce,
        landingSquash: stageLandingSquash,
        bodyBendX: stageBodyBendX,
        dragTilt: mode === 'drag' ? stageDragSwing : 0,
        lookX: (lookDx / lookDist) * stageFacing,
        lookY: lookDy / lookDist,
        actionProgress,
        volumeKind: stageVolumeKind,
        specialActive: mode === 'special',
        specialKind: specialDef ? specialDef.kind : null,
        specialMotion: specialDef ? specialDef.motion : null,
        specialEffect: specialDef ? specialDef.effect : null,
        specialPose: specialDef ? specialDef.pose : null,
        specialProgress: mode === 'special' ? actionProgress : 0
      };

      const drawStageMarker = () => {
        if (settings.pointerMode === 'own') return;
        renderClickMarker(sctx, markerX, markerY, {
          pointerMode: settings.pointerMode,
          pointerTheme: pet.pointerTheme || 'yarn', petId: pet.id,
          pointerColor: settings.pointerColor,
          pointerSize: (settings.pointerSize || 1) * 1.15,
          clickPulse: stageClickPulse,
          propSpin: stagePropSpin,
          propWiggle: stagePropWiggle,
          time: tSec,
          walkPhase: stageWalkPhase
        });
      };

      const drawStageInteraction = () => {
        if (settings.pointerMode !== 'themed' && mode !== 'special') return;
        renderPropInteraction(sctx, petDrawX, petDrawY, markerX, markerY, {
          pointerMode: settings.pointerMode,
          pointerTheme: pet.pointerTheme || 'yarn', petId: pet.id,
          pointerColor: settings.pointerColor,
          pointerSize: (settings.pointerSize || 1) * 1.15,
          petScale: Math.max(0.75, Math.min(1.28, settings.scale || 1)) * 1.52,
          mode,
          facing: stageFacing,
          time: tSec,
          propInteractActive: stagePropTimer > 0,
          propInteractProgress: stagePropTimer > 0 ? 1 - stagePropTimer / 0.62 : 0,
          specialActive: mode === 'special',
          specialEffect: specialDef ? specialDef.effect : null,
          specialProgress: mode === 'special' ? actionProgress : 0
        });
      };

      const drawStagePet = () => {
        renderPetSticker(
          sctx,
          petDrawX,
          petDrawY,
          pet,
          Object.assign({}, baseStyle, {
            scale: Math.max(0.75, Math.min(1.28, settings.scale || 1)),
            renderScale: 1.52,
            drawGroundShadow: true
          }),
          stageState,
          stageBuffer
        );
      };

      if (settings.alwaysInFront) {
        drawStagePet();
        drawStageInteraction();
        drawStageMarker();
      } else {
        drawStageMarker();
        drawStageInteraction();
        drawStagePet();
      }
    }

    // 2. Render 6 live state preview thumbnails
    const renderMiniState = (canvas, mode, renderScale) => {
      const cctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      cctx.clearRect(0, 0, w, h);

      let buf = thumbBuffers.get(mode);
      if (!buf) {
        buf = new StickerBuffer(140);
        thumbBuffers.set(mode, buf);
      }

      const isPlay = mode === 'play';
      const isSpecial = mode === 'special';
      const specialDef =
        isSpecial && window.MeowInteractions
          ? window.MeowInteractions.getSpecialInteraction(pet.id, pet.archetype)
          : null;
      const cycle = (tSec * 1.15) % 1;
      const specialCycle = specialDef
        ? Math.min(1, ((tSec * 1000) % (specialDef.duration * 1000 + 450)) / (specialDef.duration * 1000))
        : cycle;
      const miniState = {
        mode: isPlay ? 'click' : mode,
        time: tSec,
        walkPhase: tSec * 8.6,
        rollAngle: tSec * 6.0,
        facing: 1,
        lookX: isPlay || isSpecial ? -0.4 : -0.25,
        lookY: isPlay || isSpecial ? 0.15 : 0,
        actionProgress: isSpecial ? specialCycle : isPlay ? cycle : (tSec * 1.35) % 1,
        volumeKind: 'up',
        specialActive: isSpecial,
        specialKind: specialDef ? specialDef.kind : null,
        specialMotion: specialDef ? specialDef.motion : null,
        specialEffect: specialDef ? specialDef.effect : null,
        specialPose: specialDef ? specialDef.pose : null,
        specialProgress: isSpecial ? specialCycle : 0
      };

      const petX = isPlay || isSpecial ? w * 0.62 : w / 2;
      const petY = h * 0.57;
      renderPetSticker(
        cctx,
        petX,
        petY,
        pet,
        Object.assign({}, baseStyle, {
          scale: 1,
          renderScale: isPlay || isSpecial ? renderScale * 0.94 : renderScale,
          drawGroundShadow: true
        }),
        miniState,
        buf
      );

      if (isPlay || isSpecial) {
        const propX = w * 0.25;
        const propY = h * 0.66;
        renderPropInteraction(cctx, petX, petY, propX, propY, {
          pointerMode: 'themed',
          pointerTheme: pet.pointerTheme || 'yarn', petId: pet.id,
          pointerColor: settings.pointerColor,
          pointerSize: 1.12,
          petScale: renderScale * 0.94,
          mode: isSpecial ? 'special' : 'click',
          facing: 1,
          time: tSec,
          propInteractActive: true,
          propInteractProgress: cycle,
          specialActive: isSpecial,
          specialEffect: specialDef ? specialDef.effect : null,
          specialProgress: isSpecial ? specialCycle : 0
        });
        renderClickMarker(cctx, propX, propY, {
          pointerMode: 'themed',
          pointerTheme: pet.pointerTheme || 'yarn', petId: pet.id,
          pointerColor: settings.pointerColor,
          pointerSize: 1.18,
          clickPulse: Math.max(0, 1 - cycle * 1.5),
          propSpin: -cycle * 6,
          propWiggle: Math.sin(cycle * Math.PI),
          time: tSec,
          walkPhase: 0
        });
      }
    };

    document.querySelectorAll('.state-tile').forEach((tile) => {
      renderMiniState(tile.querySelector('canvas'), tile.dataset.stateMode, 0.96);
    });

    if (isAllStatesOpen) {
      document.querySelectorAll('.modal-state-card').forEach((card) => {
        renderMiniState(card.querySelector('canvas'), card.dataset.modalState, 1.24);
      });
    }

    requestAnimationFrame(renderFrame);
  }

  // ==================== WIRE EVENTS ====================
  function bindEvents() {
    $('btnAnimalDrawer').addEventListener('click', () => setDrawer('animal'));
    $('btnQuickMore').addEventListener('click', () => setDrawer('animal'));
    $('statusPill').addEventListener('click', () => patchSettings({ enabled: !settings.enabled }));
    $('stageToyChip').addEventListener('click', (e) => {
      e.stopPropagation();
      triggerStagePreview('special');
    });
    $('btnSettings').addEventListener('click', () => setDrawer('settings'));
    $('btnAllStates').addEventListener('click', () => setAllStatesModal(true));
    $('btnCloseModal').addEventListener('click', () => setAllStatesModal(false));
    $('allStatesModal').addEventListener('click', (e) => {
      if (e.target === $('allStatesModal')) setAllStatesModal(false);
    });

    document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
      btn.addEventListener('click', () => setDrawer(null));
    });

    $('btnLang').addEventListener('click', () => {
      patchSettings({ language: settings.language === 'zh' ? 'en' : 'zh' });
    });

    document.querySelectorAll('.lang-opt').forEach((btn) => {
      btn.addEventListener('click', () => patchSettings({ language: btn.dataset.lang }));
    });

    $('btnMinimize').addEventListener('click', () => window.meowAPI && window.meowAPI.minimizeWindow());
    $('btnClose').addEventListener('click', () => window.meowAPI && window.meowAPI.hideWindow());
    $('btnQuit').addEventListener('click', () => window.meowAPI && window.meowAPI.quitApp());
    $('btnRestoreCursor').addEventListener('click', () => {
      if (window.meowAPI) window.meowAPI.restoreCursor();
      showToast(settings.language === 'zh' ? '已恢复系统原生指针' : 'System cursor restored');
    });

    // Master & appearance toggles
    $('toggleMaster').addEventListener('change', (e) => patchSettings({ enabled: e.target.checked }));
    $('toggleShading').addEventListener('change', (e) => {
      patchSettings({ shading: e.target.checked });
      renderAnimalGrid();
    });
    $('toggleOutline').addEventListener('change', (e) => {
      patchSettings({ outlineEnabled: e.target.checked });
      renderAnimalGrid();
    });
    $('rangeOutlineWidth').addEventListener('input', (e) => {
      patchSettings({ outlineWidth: Number(e.target.value) / 10 });
    });
    $('rangeOutlineWidth').addEventListener('change', () => {
      renderAnimalGrid();
    });
    $('rangeScale').addEventListener('input', (e) => {
      patchSettings({ scale: Number(e.target.value) / 100 });
    });

    // Settings drawer tabs
    document.querySelectorAll('#artStyleTabs [data-art-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        patchSettings({ artStyle: btn.dataset.artStyle });
        renderAnimalGrid();
        renderQuickDock();
        drawAvatarBadge();
      });
    });

    document.querySelectorAll('#settingsTabs .seg-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#settingsTabs .seg-tab').forEach((tEl) => tEl.classList.remove('active'));
        document.querySelectorAll('.tab-pane').forEach((pEl) => pEl.classList.remove('active'));
        tab.classList.add('active');
        const map = { cursor: 'paneCursor', actions: 'paneActions', general: 'paneGeneral' };
        $(map[tab.dataset.tab]).classList.add('active');
      });
    });

    // Cursor settings
    $('toggleAlwaysInFront').addEventListener('change', (e) => patchSettings({ alwaysInFront: e.target.checked }));
    $('toggleShowEverywhere').addEventListener('change', (e) => patchSettings({ showEverywhere: e.target.checked }));
    $('toggleShowInScreenshots').addEventListener('change', (e) =>
      patchSettings({ showInScreenshots: e.target.checked })
    );

    document.querySelectorAll('.pointer-card').forEach((card) => {
      card.addEventListener('click', () => patchSettings({ pointerMode: card.dataset.mode }));
    });
    $('rangePointerSize').addEventListener('input', (e) => {
      patchSettings({ pointerSize: Number(e.target.value) / 100 });
    });

    // General settings
    $('toggleSounds').addEventListener('change', (e) => {
      patchSettings({ sounds: e.target.checked });
      if (e.target.checked) {
        const pet = getPetById(settings.animalId, settings.customPets);
        window.MeowSound.play(pet.voice || 'cat', 'click', settings.volume);
      }
    });
    $('rangeVolume').addEventListener('input', (e) => {
      patchSettings({ volume: Number(e.target.value) / 100 });
    });
    $('rangeVolume').addEventListener('change', () => {
      if (settings.sounds) {
        const pet = getPetById(settings.animalId, settings.customPets);
        window.MeowSound.play(pet.voice || 'cat', 'click', settings.volume);
      }
    });
    $('toggleStartWithWin').addEventListener('change', (e) =>
      patchSettings({ startWithWindows: e.target.checked })
    );

    // Hotkey recorder
    $('btnHotkey').addEventListener('click', () => {
      recordingHotkey = !recordingHotkey;
      $('btnHotkey').classList.toggle('recording', recordingHotkey);
      syncUI();
    });

    window.addEventListener('keydown', (e) => {
      if (!recordingHotkey) return;
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        recordingHotkey = false;
        $('btnHotkey').classList.remove('recording');
        syncUI();
        return;
      }

      const ignoreOnlyMods = ['Control', 'Shift', 'Alt', 'Meta'];
      if (ignoreOnlyMods.includes(e.key)) return;

      const parts = [];
      if (e.ctrlKey) parts.push('Control');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      const keyName = e.key.length === 1 ? e.key.toUpperCase() : e.key;
      if (parts.length === 0) parts.push('Alt');
      parts.push(keyName);

      const accel = parts.join('+');
      recordingHotkey = false;
      $('btnHotkey').classList.remove('recording');
      patchSettings({ hotkey: accel });
    });

    // File import / drag-and-drop (works on dropzone AND whole window!)
    $('btnAddFile').addEventListener('click', () => $('fileInput').click());
    $('btnExportFile').addEventListener('click', exportCurrentPet);
    $('fileInput').addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleImportedFile(e.target.files[0]);
        e.target.value = '';
      }
    });

    const dz = $('dropzone');
    ['dragenter', 'dragover'].forEach((evName) => {
      window.addEventListener(evName, (e) => {
        e.preventDefault();
        dz.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evName) => {
      window.addEventListener(evName, (e) => {
        e.preventDefault();
        dz.classList.remove('dragover');
      });
    });
    window.addEventListener('drop', (e) => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleImportedFile(e.dataTransfer.files[0]);
      }
    });
  }

  // ==================== BOOTSTRAP ====================
  drawBrandIcon();
  buildStatesStrip();
  setupStageInteractions();
  bindEvents();

  // Preload all 256 high-res 3D clay sprites & prop sprites and refresh static thumbnails seamlessly once decoded
  if (window.MeowRenderer && window.MeowRenderer.onSpriteLoaded) {
    window.MeowRenderer.onSpriteLoaded(() => {
      const pet = getPetById(settings.animalId, settings.customPets);
      drawAvatarBadge();
      drawStageToyChipIcon(pet);
      drawThemedPointerPreviewIcon(pet);
      renderQuickDock();
      if (activeDrawer === 'animal') renderAnimalGrid();
    });
    window.MeowRenderer.preloadAllSprites();
  }

  if (window.meowAPI) {
    window.meowAPI.getSettings().then((loaded) => {
      if (loaded) {
        settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
        settings.actions = Object.assign({}, DEFAULT_SETTINGS.actions, loaded.actions);
        settings.specialActions = Object.assign({}, DEFAULT_SETTINGS.specialActions, loaded.specialActions);
        const pet = getPetById(settings.animalId, settings.customPets);
        if (pet && pet.category) activeCategory = pet.category;
      }
      syncUI();
      renderAnimalGrid();
      renderColorPresets();
    });

    window.meowAPI.onSettingsUpdated((next) => {
      settings = Object.assign({}, DEFAULT_SETTINGS, next);
      settings.actions = Object.assign({}, DEFAULT_SETTINGS.actions, next && next.actions);
      settings.specialActions = Object.assign({}, DEFAULT_SETTINGS.specialActions, next && next.specialActions);
      syncUI();
    });
  } else {
    syncUI();
    renderAnimalGrid();
    renderColorPresets();
  }

  requestAnimationFrame(renderFrame);
})();
