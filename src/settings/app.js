// MeowCursor Studio — Redesigned 3-Column Tactile Clay Atelier UI

(function () {
  const { DEFAULT_SETTINGS, I18N } = window.MeowConfig;
  const { PET_CATEGORIES, BUILTIN_PETS, getPetById } = window.MeowPets;
  const { StickerBuffer, renderPetSticker, renderClickMarker, renderPropInteraction } = window.MeowRenderer;

  let settings = Object.assign({}, DEFAULT_SETTINGS);
  let activeView = 'pets'; // 'pets' | 'actions' | 'cursor' | 'general'
  let activeCategory = 'all'; // 'all' | 'cats' | 'dogs' | 'spiders' | 'small' | 'wild' | 'custom'
  let isAllStatesOpen = false;
  let recordingHotkey = false;

  // Interactive demo state for the persistent 3D clay diorama stage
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
  const thumbBuffers = new Map();

  const STAGE_PREVIEW_BUTTONS = [
    { mode: 'move', emoji: '🐾', zh: '小跑', en: 'Walk' },
    { mode: 'click', emoji: '🖐️', zh: '拍打', en: 'Swat' },
    { mode: 'scroll', emoji: '🌀', zh: '翻滚', en: 'Roll' },
    { mode: 'shake', emoji: '💫', zh: '头晕', en: 'Dizzy' },
    { mode: 'special', emoji: '✨', zh: '专属', en: 'Special' }
  ];
  const ALL_STATES = ['move', 'click', 'drag', 'scroll', 'shake', 'rest', 'volume', 'play', 'special'];

  const POINTER_COLOR_SWATCHES = ['#16161a', '#ef7d3b', '#e5544d', '#3b82f6', '#10b981', '#ffffff'];

  const $ = (id) => document.getElementById(id);

  function t() {
    return I18N[settings.language] || I18N.en;
  }

  function isZh() {
    return settings.language === 'zh';
  }

  function petDisplayName(pet) {
    return isZh() ? pet.nameZh || pet.nameEn : pet.nameEn || pet.nameZh;
  }

  function getActiveFestivalId() {
    return window.MeowFestival ? window.MeowFestival.resolveFestival(settings) : null;
  }

  function getEffectivePresetId(pet, rawPresetId) {
    const festId = getActiveFestivalId();
    if (festId && pet && !pet.customImage) {
      const festPreset = 'festival-' + festId;
      if (window.MeowRenderer && window.MeowRenderer.preloadPresetSprites) {
        window.MeowRenderer.preloadPresetSprites(pet.id, festPreset);
      }
      return festPreset;
    }
    return rawPresetId || null;
  }

  function festivalBadgeText(festId, zh) {
    if (festId === 'spring') return zh ? '🧧 春节限定' : '🧧 Spring Festival';
    if (festId === 'christmas') return zh ? '🎄 圣诞限定' : '🎄 Christmas';
    if (festId === 'halloween') return zh ? '🎃 万圣限定' : '🎃 Halloween';
    return '';
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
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

  // ==================== NAVIGATION & MODAL ====================
  function setView(viewName) {
    activeView = viewName;
    document.querySelectorAll('#railNav .rail-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    const map = { pets: 'viewPets', actions: 'viewActions', cursor: 'viewCursor', market: 'viewMarket', general: 'viewGeneral' };
    Object.keys(map).forEach((k) => {
      const pane = $(map[k]);
      if (pane) pane.classList.toggle('active', k === viewName);
    });
    updateWorkspaceHeader();
    if (viewName === 'pets') {
      renderAnimalGrid();
      renderColorPresets();
      renderFestivalQuickBar();
    } else if (viewName === 'actions') {
      renderActionsView();
    } else if (viewName === 'market') {
      mountMarketOnce();
      refreshMarket();
    }
  }

  function updateWorkspaceHeader() {
    const zh = isZh();
    const count = BUILTIN_PETS.length + (settings.customPets ? settings.customPets.length : 0);
    const meta = {
      pets: {
        title: zh ? '宠物工坊' : 'Pet Atelier',
        sub: zh ? `${count} 只 3D 软陶萌宠 · 一宠一物专属挂件` : `${count} studio 3D clay pets with matching cursor charms`
      },
      actions: {
        title: zh ? '动作与专属互动' : 'Actions & Moves',
        sub: zh ? '9 种桌面状态 + 22 套动物习性专属互动' : '9 desktop states · 22 per-pet signature moves'
      },
      cursor: {
        title: zh ? '指针与显示' : 'Cursor & Display',
        sub: zh ? '自定义点击标记、层级置顶与截屏隐私' : 'Pointer charm style, stacking order & capture privacy'
      },
      market: {
        title: zh ? '宠物包市场' : 'Pet Pack Market',
        sub: zh ? '一键安装社区 .catcursor 宠物包或订阅远程索引' : 'Browse & install community .catcursor pet packs'
      },
      general: {
        title: zh ? '系统设置' : 'General & System',
        sub: zh ? '音效音量、开机自启、快捷键与语言' : 'Sound effects, startup, global hotkey & language'
      }
    };
    const m = meta[activeView] || meta.pets;
    $('workspaceTitle').textContent = m.title;
    $('workspaceSub').textContent = m.sub;
  }

  function setAllStatesModal(open) {
    isAllStatesOpen = open;
    $('allStatesModal').classList.toggle('open', open);
    if (open) buildAllStatesModal();
  }

  // ==================== BUILD DYNAMIC SECTIONS ====================
  function buildStagePreviewRow() {
    const row = $('stagePreviewRow');
    if (!row) return;
    row.innerHTML = '';
    const zh = isZh();
    STAGE_PREVIEW_BUTTONS.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preview-chip' + (forcedStageMode === item.mode && performance.now() < forcedStageUntil ? ' active' : '');
      btn.dataset.previewMode = item.mode;
      btn.innerHTML = `<span class="preview-chip-emoji">${item.emoji}</span><span class="preview-chip-label">${zh ? item.zh : item.en}</span>`;
      btn.addEventListener('click', () => triggerStagePreview(item.mode));
      row.appendChild(btn);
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
      c.height = 156;
      card.appendChild(c);

      const name = document.createElement('div');
      name.className = 'modal-state-name';
      name.textContent =
        mode === 'special' && spDef
          ? isZh()
            ? `专属 · ${spDef.labelZh}`
            : `Special · ${spDef.labelEn}`
          : dict.states[mode].label;
      card.appendChild(name);

      const desc = document.createElement('div');
      desc.className = 'modal-state-desc';
      desc.textContent =
        mode === 'special' && spDef
          ? isZh()
            ? spDef.descZh
            : spDef.descEn
          : dict.states[mode].desc;
      card.appendChild(desc);

      card.addEventListener('click', () => {
        triggerStagePreview(mode === 'play' ? 'click' : mode);
      });

      grid.appendChild(card);
    });
  }

  function renderCategoryTabs() {
    const wrap = $('categoryTabs');
    if (!wrap) return;
    wrap.innerHTML = '';
    const dict = t();
    const totalCount = BUILTIN_PETS.length + (settings.customPets ? settings.customPets.length : 0);
    const cats = [{ id: 'all', labelEn: `All ${totalCount}`, labelZh: `全部 ${totalCount}` }].concat(
      PET_CATEGORIES.slice()
    );
    if (Array.isArray(settings.customPets) && settings.customPets.length > 0) {
      cats.push({ id: 'custom', labelEn: 'Custom', labelZh: '自定义' });
    }
    cats.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cat-tab' + (activeCategory === cat.id ? ' active' : '');
      btn.dataset.category = cat.id;
      btn.textContent = cat.id === 'all' ? (isZh() ? cat.labelZh : cat.labelEn) : dict.categories[cat.id] || cat.labelEn;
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
    if (!grid) return;
    grid.innerHTML = '';
    const dict = t();

    let list;
    if (activeCategory === 'all') {
      list = BUILTIN_PETS.concat(settings.customPets || []);
    } else if (activeCategory === 'custom') {
      list = settings.customPets || [];
    } else {
      list = BUILTIN_PETS.filter((p) => p.category === activeCategory);
    }

    const buf = new StickerBuffer(136);
    list.forEach((pet) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'animal-card' + (settings.animalId === pet.id ? ' active' : '');
      card.dataset.petId = pet.id;

      const c = document.createElement('canvas');
      c.width = 168;
      c.height = 140;
      const cctx = c.getContext('2d');
      cctx.setTransform(2, 0, 0, 2, 0, 0);

      // Render crisp 3D clay pet slightly offset right, with its miniature 3D clay prop charm tucked neatly on the left!
      const isSelectedPet = settings.animalId === pet.id;
      const cardPresetId = getEffectivePresetId(pet, isSelectedPet ? settings.presetId || null : null);
      renderPetSticker(
        cctx,
        48,
        36,
        pet,
        {
          presetId: cardPresetId,
          primaryColor: isSelectedPet ? settings.primaryColor || pet.defaultPrimary : pet.defaultPrimary,
          secondaryColor: isSelectedPet ? settings.secondaryColor || pet.defaultSecondary : pet.defaultSecondary,
          shading: settings.shading,
          artStyle: 'clay',
          outlineEnabled: true,
          outlineWidth: 2.8,
          scale: 1,
          renderScale: 0.72,
          drawGroundShadow: true
        },
        { mode: 'idle', time: 0.4, facing: 1, visualFacing: 1, lookX: -0.2, lookY: 0 },
        buf
      );

      renderClickMarker(cctx, 18, 46, {
        pointerMode: 'themed',
        pointerTheme: pet.pointerTheme || 'yarn',
        petId: pet.id,
        presetId: cardPresetId,
        pointerColor: '#16161a',
        pointerSize: 0.62,
        clickPulse: 0,
        time: 0.4,
        walkPhase: 0
      });

      const name = document.createElement('span');
      name.className = 'animal-card-name';
      name.textContent = petDisplayName(pet);

      const propTag = document.createElement('span');
      propTag.className = 'animal-card-prop';
      const thKey = pet.pointerTheme || 'yarn';
      propTag.textContent = (dict.pointerThemes && dict.pointerThemes[thKey]) || '';

      card.appendChild(c);
      card.appendChild(name);
      card.appendChild(propTag);

      card.addEventListener('click', () => {
        const defaultPresetId = (pet.presets && pet.presets[0] && pet.presets[0].id) || null;
        if (window.MeowRenderer && window.MeowRenderer.preloadPresetSprites && Array.isArray(pet.presets)) {
          pet.presets.forEach((pr) => window.MeowRenderer.preloadPresetSprites(pet.id, pr.id));
        }
        patchSettings({
          animalId: pet.id,
          presetId: defaultPresetId,
          primaryColor: pet.defaultPrimary,
          secondaryColor: pet.defaultSecondary
        });
        stagePropTimer = 0.58;
        stagePropSpinVel = -12;
        stagePropWiggle = 0.9;
        renderAnimalGrid();
        renderColorPresets();
        if (settings.sounds) {
          const theme = settings.pointerMode === 'themed' ? pet.pointerTheme || 'yarn' : null;
          window.MeowSound.play(pet.voice || 'cat', 'click', settings.volume, theme);
        }
      });

      grid.appendChild(card);
    });
  }

  function renderColorPresets() {
    const pet = getPetById(settings.animalId, settings.customPets);
    const dict = t();
    const wrap = $('colorPresets');
    const colorsCard = $('colorsWrap');
    const presets = pet.presets || [];
    if (colorsCard) {
      colorsCard.style.display = presets.length > 0 ? 'flex' : 'none';
    }
    if (!wrap) return;

    $('coloursSectionLabel').textContent = isZh()
      ? `${petDisplayName(pet)} · ${dict.coloursSuffix}`
      : `${petDisplayName(pet)} ${dict.coloursSuffix}`;

    // Preload all official 3D clay color variants for the active pet so switching is zero-latency!
    if (window.MeowRenderer && window.MeowRenderer.preloadPresetSprites) {
      presets.forEach((pr) => window.MeowRenderer.preloadPresetSprites(pet.id, pr.id));
    }

    const activeVariant = window.MeowRenderer && window.MeowRenderer.resolveVariantPresetId
      ? window.MeowRenderer.resolveVariantPresetId(pet, settings)
      : null;

    wrap.innerHTML = '';
    presets.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isActive = activeVariant ? p.id === activeVariant : idx === 0;
      btn.className = 'preset-pill' + (isActive ? ' active' : '');
      btn.dataset.presetId = p.id;
      const dot = document.createElement('span');
      dot.className = 'preset-dot';
      dot.style.background = p.primary;
      const lbl = document.createElement('span');
      lbl.textContent = isZh() ? p.labelZh || p.labelEn : p.labelEn;
      btn.appendChild(dot);
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        if (window.MeowRenderer && window.MeowRenderer.preloadPresetSprites) {
          window.MeowRenderer.preloadPresetSprites(pet.id, p.id);
        }
        patchSettings({
          presetId: p.id,
          primaryColor: p.primary,
          secondaryColor: p.secondary
        });
        renderAnimalGrid();
        renderColorPresets();
        if (settings.sounds) {
          const theme = settings.pointerMode === 'themed' ? pet.pointerTheme || 'yarn' : null;
          window.MeowSound.play(pet.voice || 'cat', 'click', settings.volume, theme);
        }
      });
      wrap.appendChild(btn);
    });
  }

  function renderSwatchRow(containerId, colors, currentColor, onPick) {
    const wrap = $(containerId);
    if (!wrap) return;
    wrap.innerHTML = '';
    colors.forEach((hex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn' + ((currentColor || '').toLowerCase() === hex.toLowerCase() ? ' active' : '');
      btn.style.background = hex;
      btn.addEventListener('click', () => onPick(hex));
      wrap.appendChild(btn);
    });
  }

  function renderActionsView() {
    const coreGrid = $('coreActionsGrid');
    const spGrid = $('specialPetsGrid');
    if (!coreGrid || !spGrid) return;

    const dict = t();
    const curPet = getPetById(settings.animalId, settings.customPets);
    const curSpDef =
      window.MeowInteractions && curPet
        ? window.MeowInteractions.getSpecialInteraction(curPet.id, curPet.archetype)
        : null;

    coreGrid.innerHTML = '';
    ALL_STATES.forEach((key) => {
      const isOn = settings.actions[key] !== false;
      const card = document.createElement('div');
      card.className = 'action-bento-card' + (isOn ? '' : ' off');
      card.dataset.actionCard = key;

      const top = document.createElement('div');
      top.className = 'action-bento-top';

      const c = document.createElement('canvas');
      c.width = 132;
      c.height = 108;
      top.appendChild(c);

      const sw = document.createElement('label');
      sw.className = 'switch switch-sm';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = isOn;
      cb.addEventListener('click', (e) => e.stopPropagation());
      cb.addEventListener('change', () => {
        const nextActions = Object.assign({}, settings.actions, { [key]: cb.checked });
        patchSettings({ actions: nextActions });
      });
      const sl = document.createElement('span');
      sl.className = 'slider';
      sw.appendChild(cb);
      sw.appendChild(sl);
      top.appendChild(sw);

      const name = document.createElement('div');
      name.className = 'action-bento-name';
      name.textContent =
        key === 'special' && curSpDef
          ? isZh()
            ? `专属 · ${curSpDef.labelZh}`
            : `Special · ${curSpDef.labelEn}`
          : dict.states[key].label;

      const desc = document.createElement('div');
      desc.className = 'action-bento-desc';
      desc.textContent =
        key === 'special' && curSpDef
          ? isZh()
            ? curSpDef.descZh
            : curSpDef.descEn
          : dict.states[key].desc;

      card.appendChild(top);
      card.appendChild(name);
      card.appendChild(desc);

      card.addEventListener('click', () => {
        triggerStagePreview(key === 'play' ? 'click' : key);
      });

      coreGrid.appendChild(card);
    });

    // 22 Per-pet signature cursor interaction switches
    spGrid.innerHTML = '';
    const interactions = window.MeowInteractions;
    const specialMasterOn = settings.actions.special !== false;
    $('specialSectionHead').style.opacity = specialMasterOn ? '1' : '0.45';
    $('specialPerPetTitle').textContent = isZh()
      ? `${BUILTIN_PETS.length} 只动物专属光标互动`
      : `Per-pet signature moves (${BUILTIN_PETS.length})`;
    $('specialPerPetDesc').textContent = dict.specialPerPetDesc;

    BUILTIN_PETS.forEach((pet) => {
      const def = interactions ? interactions.getSpecialInteraction(pet.id, pet.archetype) : null;
      const card = document.createElement('div');
      card.className = 'special-pet-card';
      card.style.opacity = specialMasterOn ? '1' : '0.45';

      const info = document.createElement('div');
      info.className = 'special-pet-info';
      const title = document.createElement('div');
      title.className = 'special-pet-title';
      title.textContent =
        petDisplayName(pet) + ' · ' + (def ? (isZh() ? def.labelZh : def.labelEn) : '');
      const desc = document.createElement('div');
      desc.className = 'special-pet-desc';
      desc.textContent = def ? (isZh() ? def.descZh : def.descEn) : '';
      info.appendChild(title);
      info.appendChild(desc);

      const sw = document.createElement('label');
      sw.className = 'switch switch-sm';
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

      card.appendChild(info);
      card.appendChild(sw);
      spGrid.appendChild(card);
    });
  }

  // ==================== SYNC ALL UI FROM SETTINGS ====================
  function syncUI() {
    const dict = t();
    const zh = isZh();
    document.documentElement.lang = zh ? 'zh-CN' : 'en';
    const pet = getPetById(settings.animalId, settings.customPets);
    const pName = petDisplayName(pet);
    const spDef =
      window.MeowInteractions && pet
        ? window.MeowInteractions.getSpecialInteraction(pet.id, pet.archetype)
        : null;
    const hostPlatform = (window.meowAPI && window.meowAPI.platform) || 'win32';

    // Nav rail labels
    $('navLabelPets').textContent = zh ? '宠物' : 'Pets';
    $('navLabelActions').textContent = zh ? '动作' : 'Actions';
    $('navLabelCursor').textContent = zh ? '指针' : 'Cursor';
    if ($('navLabelMarket')) $('navLabelMarket').textContent = zh ? '市场' : 'Market';
    $('navLabelGeneral').textContent = zh ? '设置' : 'System';
    $('btnLang').textContent = zh ? 'EN' : '中文';
    $('btnQuit').title = dict.quitApp;
    updateWorkspaceHeader();
    syncV24Controls(zh);

    // Persistent stage column
    const hotkeyText = (settings.hotkey || 'Alt+Shift+C').replace(/\+/g, ' + ');
    $('statusPill').classList.toggle('paused', !settings.enabled);
    $('statusPillText').textContent = settings.enabled
      ? zh
        ? `运行中 · ${hotkeyText}`
        : `Active · ${hotkeyText}`
      : zh
      ? `已暂停 · ${hotkeyText}`
      : `Paused · ${hotkeyText}`;

    $('toggleMaster').checked = !!settings.enabled;
    $('heroTitle').textContent = pName;
    if (spDef) {
      $('stageSpecialPill').style.display = 'inline-flex';
      $('stageSpecialPill').textContent = zh ? `✨ ${spDef.labelZh}` : `✨ ${spDef.labelEn}`;
    } else {
      $('stageSpecialPill').style.display = 'none';
    }

    const activeFestId = getActiveFestivalId();
    const festBadge = activeFestId && !pet.customImage ? festivalBadgeText(activeFestId, zh) : '';
    const activeThemeKey = pet.pointerTheme || 'yarn';
    const activeThemeName = (dict.pointerThemes && dict.pointerThemes[activeThemeKey]) || dict.modeThemed;
    const pointerChipText =
      settings.pointerMode === 'themed'
        ? festBadge
          ? `${festBadge}`
          : zh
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

    $('stageHint').textContent = dict.stageHint;
    $('quickPreviewTitle').textContent = zh ? '动作试玩' : 'Quick preview';
    $('btnAllStates').textContent = zh ? '全部 9 种 ›' : 'All 9 states ›';
    buildStagePreviewRow();

    $('trayHint').textContent =
      hostPlatform === 'darwin'
        ? dict.trayHintMac || dict.trayHint
        : hostPlatform === 'linux'
        ? dict.trayHintLinux || dict.trayHint
        : dict.trayHint;

    // View 1: Pets appearance controls
    $('dropHint').textContent = dict.dropHint;
    $('btnAddFile').textContent = dict.addFile;
    $('btnExportFile').textContent = zh ? '导出' : 'Export';
    $('shadingTitle').textContent = dict.shadingTitle;
    $('shadingDesc').textContent = zh ? '立体软陶质感' : 'Soft studio light';
    $('toggleShading').checked = settings.shading !== false;
    $('outlineTitle').textContent = dict.outlineTitle;
    $('outlineDesc').textContent = zh ? '模切轮廓与投影' : 'Die-cut white border';
    $('toggleOutline').checked = settings.outlineEnabled !== false;
    $('outlineWidthLabel').textContent = dict.outlineWidthTitle;
    const ow = settings.outlineWidth == null ? 3.5 : settings.outlineWidth;
    $('rangeOutlineWidth').value = Math.round(ow * 10);
    $('outlineWidthValue').textContent = `${ow.toFixed(1)}px`;
    $('outlineWidthSection').style.opacity = settings.outlineEnabled !== false ? '1' : '0.42';
    $('sizeLabel').textContent = dict.sizeTitle;
    $('rangeScale').value = Math.round((settings.scale || 1) * 100);
    $('sizeValue').textContent = `${Math.round((settings.scale || 1) * 100)}%`;

    // View 2: Actions headings
    $('actionsCoreTitle').textContent = zh ? '基础与招牌动作（点击卡片实时试玩）' : 'Core & signature moves (click to preview)';
    $('actionsIntro').textContent = dict.actionsIntro;

    // View 3: Cursor
    $('cursorModeHeading').textContent = zh ? '指针标记样式' : 'Pointer marker style';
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

    $('modeThemedLabel').textContent = zh ? `专属 · ${activeThemeName}` : activeThemeName;
    $('modeThemedSub').textContent = zh ? '3D 软陶专属互动挂件' : '3D clay themed charm';
    $('modePawLabel').textContent = dict.modePaw;
    $('modePawSub').textContent = zh ? '简约可爱肉垫标记' : 'Crisp paw click mark';
    $('modeDotLabel').textContent = dict.modeDot;
    $('modeDotSub').textContent = zh ? '极致轻量精准定位' : 'Minimal precision dot';
    $('modeOwnLabel').textContent = dict.modeOwn;
    $('modeOwnSub').textContent = zh ? '保留箭头，宠物伴飞' : 'Keep OS arrow cursor';

    document.querySelectorAll('.pointer-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.mode === settings.pointerMode);
    });
    drawThemedPointerPreviewIcon(pet);
    $('pointerStyleControls').style.display = settings.pointerMode === 'own' ? 'none' : 'block';
    $('pointerColorLabel').textContent = dict.pointerColour;
    $('pointerSizeLabel').textContent = dict.pointerSize;
    $('rangePointerSize').value = Math.round((settings.pointerSize || 1) * 100);
    $('pointerSizeVal').textContent = `${Math.round((settings.pointerSize || 1) * 100)}%`;

    // View 4: General
    $('soundsTitle').textContent = dict.soundsTitle;
    $('soundsDesc').textContent = dict.soundsDesc;
    $('toggleSounds').checked = settings.sounds !== false;
    $('volumeTitle').textContent = dict.volumeTitle;
    $('rangeVolume').value = Math.round((settings.volume == null ? 0.6 : settings.volume) * 100);
    $('volumeVal').textContent = `${Math.round((settings.volume == null ? 0.6 : settings.volume) * 100)}%`;
    $('startWithWinTitle').textContent =
      hostPlatform === 'darwin'
        ? dict.startWithMacTitle || dict.startWithWinTitle
        : hostPlatform === 'linux'
        ? dict.startWithLinuxTitle || dict.startWithWinTitle
        : dict.startWithWinTitle;
    $('startWithWinDesc').textContent =
      hostPlatform === 'darwin'
        ? dict.startWithMacDesc || dict.startWithWinDesc
        : hostPlatform === 'linux'
        ? dict.startWithLinuxDesc || dict.startWithWinDesc
        : dict.startWithWinDesc;
    $('toggleStartWithWin').checked = !!settings.startWithWindows;
    $('hotkeyTitle').textContent = dict.hotkeyTitle;
    $('hotkeyDesc').textContent = dict.hotkeyDesc;
    $('btnHotkey').textContent = recordingHotkey ? dict.hotkeyRecording : hotkeyText;
    $('languageTitle').textContent = dict.languageTitle;
    $('languageDesc').textContent = dict.languageDesc;
    $('safetyTitle').textContent = zh ? '系统指针应急保护' : 'System cursor safety';
    $('safetyDesc').textContent = zh ? '如果原生指针异常隐藏，点击按钮可立即还原' : 'Instantly restore your native OS cursor anytime';
    $('btnRestoreCursor').textContent = dict.restoreCursorBtn;
    $('aboutSub').textContent = zh
      ? `100% 本地离线 · 免费开源（MIT）· ${BUILTIN_PETS.length} 只软陶萌宠 · 120 款造型 · Win / macOS / Linux`
      : `100% offline · MIT Open Source · ${BUILTIN_PETS.length} 3D Clay Pets · 120 Looks · Win / macOS / Linux`;

    $('allStatesModalTitle').textContent = dict.allStates;
    $('allStatesModalSub').textContent = zh
      ? '点击任意卡片即可试听音效并在舞台演示'
      : 'Click any card to preview on the stage with sound';

    document.querySelectorAll('.lang-opt').forEach((el) => {
      el.classList.toggle('active', el.dataset.lang === settings.language);
    });

    renderSwatchRow('pointerColorSwatches', POINTER_COLOR_SWATCHES, settings.pointerColor || '#16161a', (hex) => {
      patchSettings({ pointerColor: hex });
    });

    renderCategoryTabs();
    if (activeView === 'pets') {
      renderAnimalGrid();
      renderColorPresets();
      renderFestivalQuickBar();
    } else if (activeView === 'actions') {
      renderActionsView();
    }
    if (isAllStatesOpen) buildAllStatesModal();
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
      pointerTheme: (pet && pet.pointerTheme) || 'yarn',
      petId: pet && pet.id,
      presetId: getEffectivePresetId(pet, settings.presetId),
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
    ctx.clearRect(0, 0, 38, 38);
    renderClickMarker(ctx, 19, 19, {
      pointerMode: 'themed',
      pointerTheme: (pet && pet.pointerTheme) || 'yarn',
      petId: pet && pet.id,
      presetId: getEffectivePresetId(pet, settings.presetId),
      pointerColor: settings.pointerColor,
      pointerSize: 0.82,
      clickPulse: 0,
      time: 0.4,
      walkPhase: 0
    });
  }

  // ==================== INTERACTIVE STAGE PREVIEW ====================
  function triggerStagePreview(mode) {
    forcedStageMode = mode;
    forcedStageUntil = performance.now() + (mode === 'rest' || mode === 'shake' ? 3200 : 1900);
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
    buildStagePreviewRow();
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
      if (e.target.closest('button')) return;
      const p = getRel(e);
      stageIsDown = true;
      stageIsDragging = false;
      stageDownX = p.x;
      stageDownY = p.y;
      const petCenterX = p.w * 0.5 + stagePetX;
      const petCenterY = p.h * 0.44 + stagePetY;
      const hitPet = Math.hypot(p.x - petCenterX, p.y - petCenterY) < 62;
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
        buildStagePreviewRow();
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
        setView('pets');
        patchSettings({
          customPets: nextCustom,
          animalId: newPet.id,
          primaryColor: newPet.defaultPrimary,
          secondaryColor: newPet.defaultSecondary,
          eyeRingColor: newPet.defaultEyeRing
        });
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
          setView('pets');
          patchSettings({
            customPets: nextCustom,
            animalId: newPet.id
          });
          showToast(`${dict.importSuccess}: ${cleanName}`);
        };
        reader.readAsDataURL(file);
      } else {
        showToast(dict.importError);
      }
    } catch (_err) {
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
      pointerTheme: pet.pointerTheme || 'yarn',
      petId: pet.id,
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

  // ==================== ANIMATION LOOP ====================
  let lastAnimMs = performance.now();

  function renderFrame(nowMs) {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastAnimMs) / 1000));
    lastAnimMs = nowMs;
    const tSec = nowMs / 1000;

    const pet = getPetById(settings.animalId, settings.customPets);
    const effectivePresetId = getEffectivePresetId(pet, settings.presetId);
    const baseStyle = {
      presetId: effectivePresetId,
      primaryColor: settings.primaryColor || pet.defaultPrimary,
      secondaryColor: settings.secondaryColor || pet.defaultSecondary,
      shading: settings.shading,
      artStyle: 'clay',
      outlineEnabled: settings.outlineEnabled,
      outlineWidth: settings.outlineWidth
    };

    // 1. Main Interactive 3D Ceramic Plinth Diorama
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
      const cy = stageRect.height * 0.44;

      // Sculpted 3D Studio Ceramic/Clay Pedestal (replaces flat yellow oval)
      const matRx = Math.min(118, stageRect.width * 0.38);
      const matRy = 34;
      const py = cy + 36;

      // Soft warm floor bounce shadow beneath plinth
      sctx.save();
      sctx.fillStyle = 'rgba(182, 102, 54, 0.14)';
      sctx.beginPath();
      sctx.ellipse(cx, py + 11, matRx * 1.02, matRy * 0.92, 0, 0, Math.PI * 2);
      sctx.fill();

      // Plinth extruded ceramic bevel rim
      const rimGrad = sctx.createLinearGradient(cx - matRx, py, cx + matRx, py + 14);
      rimGrad.addColorStop(0, '#f3cfb4');
      rimGrad.addColorStop(0.5, '#f9dfca');
      rimGrad.addColorStop(1, '#e8bc9b');
      sctx.fillStyle = rimGrad;
      sctx.beginPath();
      sctx.ellipse(cx, py + 6, matRx, matRy, 0, 0, Math.PI * 2);
      sctx.fill();

      // Plinth top porcelain surface
      const topGrad = sctx.createRadialGradient(cx - 18, py - 10, 8, cx, py, matRx);
      topGrad.addColorStop(0, '#fffdf9');
      topGrad.addColorStop(0.65, '#fff1e4');
      topGrad.addColorStop(1, '#f8d9be');
      sctx.fillStyle = topGrad;
      sctx.beginPath();
      sctx.ellipse(cx, py, matRx, matRy, 0, 0, Math.PI * 2);
      sctx.fill();
      sctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      sctx.lineWidth = 1.5;
      sctx.stroke();

      // Soft recessed tangerine ring accent on plinth
      sctx.strokeStyle = 'rgba(239, 125, 59, 0.18)';
      sctx.lineWidth = 1.2;
      sctx.beginPath();
      sctx.ellipse(cx, py, matRx * 0.82, matRy * 0.78, 0, 0, Math.PI * 2);
      sctx.stroke();
      sctx.restore();

      const prevStagePetX = stagePetX;
      let mode = 'idle';
      let actionProgress = 0;
      if (stageIsDragging) {
        mode = 'drag';
        const targetDragX = Math.max(-72, Math.min(72, stagePointerX - cx));
        const targetDragY = Math.max(-34, Math.min(24, stagePointerY - cy + 10));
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
          const pace = Math.sin(tSec * 2.4);
          const nextX = pace * 40;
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
          buildStagePreviewRow();
        }
        if (stageHovering) {
          const relCursorX = Math.max(-76, Math.min(76, stagePointerX - cx));
          const relCursorY = Math.max(-34, Math.min(26, stagePointerY - cy));
          const toX = relCursorX - stagePetX;
          const toY = relCursorY - stagePetY;
          const dist = Math.hypot(toX, toY);
          const stopR = 36;
          if (dist > stopR) {
            const excess = dist - stopR;
            const step = Math.min(excess, Math.max(90, excess * 6.5) * dt);
            const sxStep = (toX / dist) * step;
            const syStep = (toY / dist) * step;
            stagePetX = Math.max(-62, Math.min(62, stagePetX + sxStep));
            stagePetY = Math.max(-20, Math.min(20, stagePetY + syStep));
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

      const bendTarget = Math.max(-5.5, Math.min(5.5, -stageAx * stageFacing * 0.0012 + -stagePetVx * stageFacing * 0.008));
      stageBodyBendVelX += ((bendTarget - stageBodyBendX) * 155 - stageBodyBendVelX * 14.5) * dt;
      stageBodyBendX += stageBodyBendVelX * dt;

      const swingTarget = mode === 'drag' ? Math.max(-0.42, Math.min(0.42, stagePetVx * stageFacing * 0.0012)) : 0;
      stageDragSwingVel += ((swingTarget - stageDragSwing) * 130 - stageDragSwingVel * 11.5) * dt;
      stageDragSwing += stageDragSwingVel * dt;

      if (stageClickPulse > 0) stageClickPulse = Math.max(0, stageClickPulse - dt * 3.5);
      if (stagePropTimer > 0) stagePropTimer = Math.max(0, stagePropTimer - dt);
      if (stagePropWiggle > 0) stagePropWiggle = Math.max(0, stagePropWiggle - dt * 2.5);
      stagePropSpin += stagePropSpinVel * dt;
      stagePropSpinVel *= Math.pow(0.03, dt);

      const petDrawX = cx + stagePetX;
      const petDrawY = cy - 4 + stagePetY;
      const specialDef =
        mode === 'special' && window.MeowInteractions
          ? window.MeowInteractions.getSpecialInteraction(pet.id, pet.archetype)
          : null;
      const markerX = specialDef ? petDrawX - stageFacing * 56 : stageHovering ? stagePointerX : cx - 56;
      const markerY = specialDef ? petDrawY + 20 : stageHovering ? stagePointerY : cy + 32;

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
          pointerTheme: pet.pointerTheme || 'yarn',
          petId: pet.id,
          presetId: effectivePresetId,
          pointerColor: settings.pointerColor,
          pointerSize: (settings.pointerSize || 1) * 1.18,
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
          pointerTheme: pet.pointerTheme || 'yarn',
          petId: pet.id,
          pointerColor: settings.pointerColor,
          pointerSize: (settings.pointerSize || 1) * 1.18,
          petScale: Math.max(0.75, Math.min(1.24, settings.scale || 1)) * 1.56,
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
            scale: Math.max(0.75, Math.min(1.24, settings.scale || 1)),
            renderScale: 1.56,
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

    // 2. Helper to render mini animated previews (used by Actions View 9 cards & All States Modal)
    const renderMiniState = (canvas, mode, renderScale) => {
      if (!canvas) return;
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
      const petY = h * 0.56;
      renderPetSticker(
        cctx,
        petX,
        petY,
        pet,
        Object.assign({}, baseStyle, {
          scale: 1,
          renderScale: isPlay || isSpecial ? renderScale * 0.92 : renderScale,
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
          pointerTheme: pet.pointerTheme || 'yarn',
          petId: pet.id,
          pointerColor: settings.pointerColor,
          pointerSize: 1.05,
          petScale: renderScale * 0.92,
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
          pointerTheme: pet.pointerTheme || 'yarn',
          petId: pet.id,
          presetId: effectivePresetId,
          pointerColor: settings.pointerColor,
          pointerSize: 1.1,
          clickPulse: Math.max(0, 1 - cycle * 1.5),
          propSpin: -cycle * 6,
          propWiggle: Math.sin(cycle * Math.PI),
          time: tSec,
          walkPhase: 0
        });
      }
    };

    if (activeView === 'actions') {
      document.querySelectorAll('.action-bento-card').forEach((card) => {
        renderMiniState(card.querySelector('canvas'), card.dataset.actionCard, 0.92);
      });
    }

    if (isAllStatesOpen) {
      document.querySelectorAll('.modal-state-card').forEach((card) => {
        renderMiniState(card.querySelector('canvas'), card.dataset.modalState, 1.2);
      });
    }

    requestAnimationFrame(renderFrame);
  }

  // ==================== v2.4 FESTIVAL, FOLLOWERS, MARKET & UPDATES ====================
  let marketHandle = null;
  let marketEntries = [];
  let cachedSamplePreviews = null;
  let latestUpdateInfo = null;
  let appVersionStr = '2.4.0';

  function renderFestivalQuickBar() {
    const wrap = $('festivalQuickPills');
    const bar = $('festivalQuickBar');
    if (!wrap || !bar) return;
    const zh = isZh();
    $('festivalQuickLabel').textContent = zh ? '节日装扮' : 'Festival skin';
    const curMode = (settings.festival && settings.festival.mode) || 'auto';
    const opts = [
      { id: 'auto', zh: '自动', en: 'Auto' },
      { id: 'off', zh: '日常', en: 'Normal' },
      { id: 'spring', zh: '🧧 春节', en: '🧧 Spring' },
      { id: 'christmas', zh: '🎄 圣诞', en: '🎄 Xmas' },
      { id: 'halloween', zh: '🎃 万圣', en: '🎃 Halloween' }
    ];
    wrap.innerHTML = '';
    opts.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fest-pill' + (curMode === opt.id ? ' active' : '');
      btn.dataset.festMode = opt.id;
      btn.textContent = zh ? opt.zh : opt.en;
      btn.addEventListener('click', () => {
        if (opt.id !== 'auto' && opt.id !== 'off' && window.MeowRenderer && window.MeowRenderer.preloadPresetSprites) {
          BUILTIN_PETS.forEach((p) => window.MeowRenderer.preloadPresetSprites(p.id, 'festival-' + opt.id));
        }
        patchSettings({ festival: { mode: opt.id } });
      });
      wrap.appendChild(btn);
    });
  }

  function renderFollowerSlots(zh) {
    const grid = $('followerSlotsGrid');
    if (!grid) return;
    const f = settings.followers || DEFAULT_SETTINGS.followers;
    const count = Math.max(0, Math.min(5, Number(f.count) || 0));
    if (count === 0) {
      grid.style.display = 'none';
      grid.innerHTML = '';
      return;
    }
    grid.style.display = 'grid';
    grid.innerHTML = '';
    const allPets = BUILTIN_PETS.concat(settings.customPets || []);
    const members = Array.isArray(f.members) ? f.members.slice() : DEFAULT_SETTINGS.followers.members.slice();

    for (let i = 0; i < count; i++) {
      const slot = document.createElement('div');
      slot.className = 'follower-slot-item';
      const badge = document.createElement('span');
      badge.className = 'follower-slot-idx';
      badge.textContent = `#${i + 1}`;
      const sel = document.createElement('select');
      sel.className = 'studio-select follower-slot-select';
      const currentAnimalId = (members[i] && members[i].animalId) || DEFAULT_SETTINGS.followers.members[i].animalId;
      allPets.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = zh ? p.nameZh || p.nameEn : p.nameEn || p.nameZh;
        opt.selected = p.id === currentAnimalId;
        sel.appendChild(opt);
      });
      sel.addEventListener('change', () => {
        const nextMembers = (settings.followers && Array.isArray(settings.followers.members)
          ? settings.followers.members
          : DEFAULT_SETTINGS.followers.members
        ).map((m, idx) => (idx === i ? Object.assign({}, m, { animalId: sel.value, presetId: null }) : m));
        patchSettings({
          followers: Object.assign({}, DEFAULT_SETTINGS.followers, settings.followers, { members: nextMembers })
        });
      });
      slot.appendChild(badge);
      slot.appendChild(sel);
      grid.appendChild(slot);
    }
  }

  function getMarketIo() {
    return {
      readLocalFile: async (relPath) => {
        if (!window.meowAPI || !window.meowAPI.marketReadLocalFile) {
          throw new Error('Local market file reader unavailable');
        }
        return window.meowAPI.marketReadLocalFile(relPath);
      },
      writeFile: async (relPath, contents) => {
        if (window.meowAPI && window.meowAPI.marketWriteUserPet) {
          await window.meowAPI.marketWriteUserPet(relPath, contents);
        }
      },
      fetchText: async (url) => {
        if (window.meowAPI && window.meowAPI.marketFetchText) {
          return window.meowAPI.marketFetchText(url);
        }
        const res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      }
    };
  }

  async function hydrateBundledSamplePreviews(entries) {
    if (!cachedSamplePreviews) {
      cachedSamplePreviews = {};
      if (window.meowAPI && window.meowAPI.marketReadLocalFile) {
        for (const e of entries) {
          if (e.localPath && !e.previewImageUrl) {
            try {
              const raw = await window.meowAPI.marketReadLocalFile(e.localPath);
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed.imageDataUrl === 'string' && parsed.imageDataUrl.startsWith('data:image/')) {
                cachedSamplePreviews[e.id] = parsed.imageDataUrl;
              }
            } catch (_) {}
          }
        }
      }
    }
    const knownBuiltins = new Set(BUILTIN_PETS.map((p) => p.id));
    return entries.map((e) => {
      if (e.previewImageUrl) return e;
      if (cachedSamplePreviews[e.id]) {
        return Object.assign({}, e, { previewImageUrl: cachedSamplePreviews[e.id] });
      }
      if (e.animalId && knownBuiltins.has(e.animalId)) {
        const spritePath =
          e.id === 'arctic-fox'
            ? '../assets/sprites/fox/arctic/idle.webp'
            : `../assets/sprites/${e.animalId}/idle.png`;
        return Object.assign({}, e, { previewImageUrl: spritePath });
      }
      return e;
    });
  }

  function renderMarketSourceChips() {
    const wrap = $('marketSourceChips');
    if (!wrap) return;
    const list = (settings.market && Array.isArray(settings.market.sources) ? settings.market.sources : []).filter(
      (s) => s && s.url
    );
    if (!list.length) {
      wrap.style.display = 'none';
      wrap.innerHTML = '';
      return;
    }
    wrap.style.display = 'flex';
    wrap.innerHTML = '';
    list.forEach((src, idx) => {
      const chip = document.createElement('span');
      chip.className = 'market-source-chip';
      const lbl = document.createElement('span');
      lbl.textContent = src.url.replace(/^https?:\/\//, '').slice(0, 42);
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'market-source-remove';
      rm.textContent = '✕';
      rm.addEventListener('click', () => {
        const next = list.filter((_, i) => i !== idx);
        patchSettings({ market: { sources: next } });
        refreshMarket();
      });
      chip.appendChild(lbl);
      chip.appendChild(rm);
      wrap.appendChild(chip);
    });
  }

  function getActiveMarketId() {
    const cur = (settings.customPets || []).find((p) => p && p.id === settings.animalId);
    return (cur && cur.marketId) || null;
  }

  async function refreshMarket() {
    if (!window.MeowMarket) return;
    const io = getMarketIo();
    const sources = [];
    const extra = (settings.market && settings.market.sources) || [];
    extra.forEach((src) => {
      if (src && src.url && window.MeowMarket.remoteSource) {
        sources.push(
          window.MeowMarket.remoteSource(src.url, {
            fetchImpl: async (u) => {
              const text = await io.fetchText(u);
              return { ok: true, status: 200, text: async () => text };
            }
          })
        );
      }
    });
    sources.push(window.MeowMarket.sampleSource());
    try {
      const res = await window.MeowMarket.loadSources(sources);
      marketEntries = await hydrateBundledSamplePreviews(res.entries || []);
    } catch (_e) {
      marketEntries = [];
    }
    if (marketHandle) {
      marketHandle.update({
        entries: marketEntries,
        installedIds: window.MeowMarket.installedMarketIds(settings.customPets),
        activePetMarketId: getActiveMarketId(),
        lang: settings.language
      });
    }
  }

  function mountMarketOnce() {
    const container = $('marketContainer');
    if (!container || marketHandle || !window.MeowMarketUI || !window.MeowMarket) return;
    marketHandle = window.MeowMarketUI.mountMarket(container, {
      lang: settings.language,
      entries: marketEntries,
      installedIds: window.MeowMarket.installedMarketIds(settings.customPets),
      activePetMarketId: getActiveMarketId(),
      onInstall: async (entry) => {
        const io = getMarketIo();
        const text = await window.MeowMarket.resolvePackageText(entry, io);
        const plan = window.MeowMarket.planInstall({
          entry,
          customPets: settings.customPets,
          packageText: text
        });
        if (!plan.ok) {
          throw new Error((plan.errors[0] && plan.errors[0].message) || 'Install failed');
        }
        const execRes = await window.MeowMarket.executeInstall(plan, {
          writeFile: io.writeFile,
          applyPatch: (patch) => patchSettings(patch)
        });
        if (!execRes.ok) throw new Error(execRes.error || 'Install write failed');
        showToast(isZh() ? `已安装：${entry.nameZh || entry.nameEn}` : `Installed: ${entry.nameEn || entry.nameZh}`);
        await refreshMarket();
      },
      onUse: (entry) => {
        const pet = (settings.customPets || []).find((p) => p && p.marketId === entry.id);
        if (pet) {
          patchSettings({
            animalId: pet.id,
            presetId: null,
            primaryColor: pet.defaultPrimary,
            secondaryColor: pet.defaultSecondary,
            eyeRingColor: pet.defaultEyeRing
          });
          showToast(isZh() ? `已切换为：${pet.nameZh || pet.nameEn}` : `Switched to: ${pet.nameEn || pet.nameZh}`);
        }
      },
      onRefresh: refreshMarket
    });
    refreshMarket();
  }

  function syncUpdateCard(zh) {
    if (!$('updateTitle')) return;
    $('updateTitle').textContent = zh ? '版本与更新' : 'Version & updates';
    $('autoUpdateTitle').textContent = zh ? '启动时自动检查更新' : 'Auto-check on startup';
    $('autoUpdateDesc').textContent = zh
      ? '默认关闭以保持 100% 离线零联网；开启后启动时静默检查 GitHub 新版'
      : 'Off by default so MeowCursor stays 100% offline unless enabled';
    $('toggleAutoUpdate').checked = !!settings.autoCheckUpdates;
    $('btnCheckUpdate').textContent = zh ? '检查更新' : 'Check for updates';

    if (latestUpdateInfo && latestUpdateInfo.ok && latestUpdateInfo.hasUpdate) {
      $('updateStatusText').textContent = zh
        ? `发现新版本 v${latestUpdateInfo.latestVersion}（当前 v${appVersionStr}）`
        : `New version v${latestUpdateInfo.latestVersion} available (current v${appVersionStr})`;
      $('btnDownloadUpdate').style.display = 'inline-flex';
      $('btnDownloadUpdate').textContent = zh
        ? `下载 v${latestUpdateInfo.latestVersion}`
        : `Download v${latestUpdateInfo.latestVersion}`;
    } else if (latestUpdateInfo && latestUpdateInfo.ok && !latestUpdateInfo.hasUpdate) {
      $('updateStatusText').textContent = zh
        ? `已是最新版本（v${appVersionStr}）`
        : `You are on the latest version (v${appVersionStr})`;
      $('btnDownloadUpdate').style.display = 'none';
    } else {
      $('updateStatusText').textContent = zh ? `当前版本：v${appVersionStr}` : `Current version: v${appVersionStr}`;
      $('btnDownloadUpdate').style.display = 'none';
    }
  }

  function syncV24Controls(zh) {
    const f = settings.followers || DEFAULT_SETTINGS.followers;
    if ($('rangeFollowers')) {
      $('rangeFollowers').value = f.count || 0;
      $('followersVal').textContent = String(f.count || 0);
    }
    if ($('rangeSpacing')) {
      $('rangeSpacing').value = f.spacing || 64;
      $('spacingVal').textContent = (f.spacing || 64) + 'px';
    }
    if ($('followersTitle')) $('followersTitle').textContent = zh ? '多宠物跟班队列' : 'Follower pets';
    if ($('followersDesc'))
      $('followersDesc').textContent = zh
        ? '召唤 1~5 只软陶小跟班排成一串跟在主宠身后（0 = 关闭）'
        : 'Extra pets queue up and trot behind your main pet (0 = off)';
    if ($('spacingTitle')) $('spacingTitle').textContent = zh ? '跟班间距' : 'Follower spacing';
    renderFollowerSlots(zh);

    if ($('festivalTitle')) $('festivalTitle').textContent = zh ? '节日限定皮肤' : 'Festival skin';
    if ($('festivalDesc'))
      $('festivalDesc').textContent = zh
        ? '按日期自动换装，或随时手动试穿 3D 软陶节日新衣与专属挂件'
        : 'Auto by calendar date, or wear a 3D clay holiday outfit anytime';
    if ($('optFestAuto')) $('optFestAuto').textContent = zh ? '自动（按日期）' : 'Auto (by date)';
    if ($('optFestOff')) $('optFestOff').textContent = zh ? '关闭（日常装扮）' : 'Off (normal look)';
    if ($('optFestSpring')) $('optFestSpring').textContent = zh ? '🧧 春节限定' : '🧧 Spring Festival';
    if ($('optFestChristmas')) $('optFestChristmas').textContent = zh ? '🎄 圣诞限定' : '🎄 Christmas';
    if ($('optFestHalloween')) $('optFestHalloween').textContent = zh ? '🎃 万圣限定' : '🎃 Halloween';
    if ($('selectFestival')) $('selectFestival').value = (settings.festival && settings.festival.mode) || 'auto';

    if ($('marketSourceInput'))
      $('marketSourceInput').placeholder = zh
        ? '添加社区宠物包索引 URL（https://.../index.json）'
        : 'Add community index URL (https://.../index.json)';
    if ($('btnAddMarketSource')) $('btnAddMarketSource').textContent = zh ? '添加源' : 'Add source';
    if ($('marketNote'))
      $('marketNote').textContent = zh
        ? '市场宠物包采用 .catcursor 格式（也可直接在「宠物」页拖入本地图片或 .catcursor）。'
        : 'Market packs use the .catcursor format (you can also drag-and-drop files in Pets).';
    renderMarketSourceChips();

    if (marketHandle && window.MeowMarket) {
      marketHandle.update({
        entries: marketEntries,
        installedIds: window.MeowMarket.installedMarketIds(settings.customPets),
        activePetMarketId: getActiveMarketId(),
        lang: settings.language
      });
    }

    syncUpdateCard(zh);
  }

  // ==================== WIRE EVENTS ====================
  function bindEvents() {
    document.querySelectorAll('#railNav .rail-btn').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });

    $('statusPill').addEventListener('click', () => patchSettings({ enabled: !settings.enabled }));
    $('stageToyChip').addEventListener('click', (e) => {
      e.stopPropagation();
      triggerStagePreview('special');
    });
    $('stageSpecialPill').addEventListener('click', (e) => {
      e.stopPropagation();
      triggerStagePreview('special');
    });

    $('btnAllStates').addEventListener('click', () => setAllStatesModal(true));
    $('btnCloseModal').addEventListener('click', () => setAllStatesModal(false));
    $('allStatesModal').addEventListener('click', (e) => {
      if (e.target === $('allStatesModal')) setAllStatesModal(false);
    });

    $('btnLang').addEventListener('click', () => {
      patchSettings({ language: settings.language === 'zh' ? 'en' : 'zh', languageManual: true });
    });
    document.querySelectorAll('.lang-opt').forEach((btn) => {
      btn.addEventListener('click', () => patchSettings({ language: btn.dataset.lang, languageManual: true }));
    });

    $('btnMinimize').addEventListener('click', () => window.meowAPI && window.meowAPI.minimizeWindow());
    $('btnClose').addEventListener('click', () => window.meowAPI && window.meowAPI.hideWindow());
    $('btnQuit').addEventListener('click', () => window.meowAPI && window.meowAPI.quitApp());
    $('btnRestoreCursor').addEventListener('click', () => {
      if (window.meowAPI) window.meowAPI.restoreCursor();
      showToast(isZh() ? '已恢复系统原生指针' : 'System cursor restored');
    });

    // Master & appearance toggles
    $('toggleMaster').addEventListener('change', (e) => patchSettings({ enabled: e.target.checked }));
    $('toggleShading').addEventListener('change', (e) => patchSettings({ shading: e.target.checked }));
    $('toggleOutline').addEventListener('change', (e) => patchSettings({ outlineEnabled: e.target.checked }));
    $('rangeOutlineWidth').addEventListener('input', (e) => {
      patchSettings({ outlineWidth: Number(e.target.value) / 10 });
    });
    $('rangeScale').addEventListener('input', (e) => {
      patchSettings({ scale: Number(e.target.value) / 100 });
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

    if ($('rangeFollowers')) {
      $('rangeFollowers').addEventListener('input', (e) => {
        const f = Object.assign({}, DEFAULT_SETTINGS.followers, settings.followers, {
          count: Number(e.target.value)
        });
        patchSettings({ followers: f });
      });
    }
    if ($('rangeSpacing')) {
      $('rangeSpacing').addEventListener('input', (e) => {
        const f = Object.assign({}, DEFAULT_SETTINGS.followers, settings.followers, {
          spacing: Number(e.target.value)
        });
        patchSettings({ followers: f });
      });
    }
    if ($('selectFestival')) {
      $('selectFestival').addEventListener('change', (e) => {
        const modeVal = e.target.value;
        if (modeVal !== 'auto' && modeVal !== 'off' && window.MeowRenderer && window.MeowRenderer.preloadPresetSprites) {
          BUILTIN_PETS.forEach((p) => window.MeowRenderer.preloadPresetSprites(p.id, 'festival-' + modeVal));
        }
        patchSettings({ festival: { mode: modeVal } });
      });
    }
    if ($('btnAddMarketSource')) {
      const addSource = () => {
        const input = $('marketSourceInput');
        const url = (input && input.value ? input.value.trim() : '');
        if (!url) return;
        if (!window.MeowMarket || !window.MeowMarket.isAllowedRemoteUrl(url)) {
          showToast(isZh() ? '请输入有效的 https:// 索引地址' : 'Please enter a valid https:// index URL');
          return;
        }
        const cur = (settings.market && Array.isArray(settings.market.sources) ? settings.market.sources : []).slice();
        if (!cur.some((s) => s && s.url === url)) {
          cur.push({ url });
          patchSettings({ market: { sources: cur } });
        }
        input.value = '';
        refreshMarket();
        showToast(isZh() ? '已添加社区索引源' : 'Community source added');
      };
      $('btnAddMarketSource').addEventListener('click', addSource);
      if ($('marketSourceInput')) {
        $('marketSourceInput').addEventListener('keydown', (e) => {
          if (e.key === 'Enter') addSource();
        });
      }
    }
    if ($('toggleAutoUpdate')) {
      $('toggleAutoUpdate').addEventListener('change', (e) => {
        patchSettings({ autoCheckUpdates: e.target.checked });
      });
    }
    if ($('btnCheckUpdate')) {
      $('btnCheckUpdate').addEventListener('click', async () => {
        if (!window.meowAPI || !window.meowAPI.checkUpdates) return;
        const btn = $('btnCheckUpdate');
        btn.disabled = true;
        $('updateStatusText').textContent = isZh() ? '正在检查 GitHub 最新版本…' : 'Checking GitHub Releases…';
        try {
          const res = await window.meowAPI.checkUpdates();
          latestUpdateInfo = res;
          syncUpdateCard(isZh());
          if (!res || !res.ok) {
            showToast(
              isZh()
                ? `检查失败：${(res && res.error) || '网络不可用'}`
                : `Update check failed: ${(res && res.error) || 'Network error'}`
            );
          } else if (res.hasUpdate) {
            showToast(isZh() ? `发现新版本 v${res.latestVersion}！` : `New version v${res.latestVersion} available!`);
          } else {
            showToast(isZh() ? '当前已是最新版本' : 'You are on the latest version');
          }
        } finally {
          btn.disabled = false;
        }
      });
    }
    if ($('btnDownloadUpdate')) {
      $('btnDownloadUpdate').addEventListener('click', () => {
        if (latestUpdateInfo && window.meowAPI && window.meowAPI.openReleaseUrl) {
          window.meowAPI.openReleaseUrl(latestUpdateInfo.assetUrl || latestUpdateInfo.releaseUrl);
        }
      });
    }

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

    // File import / drag-and-drop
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
  buildStagePreviewRow();
  setupStageInteractions();
  bindEvents();
  syncUI();

  if (window.MeowRenderer && window.MeowRenderer.onSpriteLoaded) {
    window.MeowRenderer.onSpriteLoaded(() => {
      const pet = getPetById(settings.animalId, settings.customPets);
      drawStageToyChipIcon(pet);
      drawThemedPointerPreviewIcon(pet);
      if (activeView === 'pets') renderAnimalGrid();
    });
    window.MeowRenderer.preloadAllSprites();
  }

  if (window.meowAPI) {
    if (window.meowAPI.getAppVersion) {
      window.meowAPI.getAppVersion().then((v) => {
        if (v) {
          appVersionStr = v;
          syncUpdateCard(isZh());
        }
      });
    }
    if (window.meowAPI.onUpdateAvailable) {
      window.meowAPI.onUpdateAvailable((info) => {
        if (info && info.ok && info.hasUpdate) {
          latestUpdateInfo = info;
          syncUpdateCard(isZh());
          showToast(isZh() ? `发现新版本 v${info.latestVersion}` : `Update v${info.latestVersion} available`);
        }
      });
    }
    window.meowAPI.getSettings().then((loaded) => {
      if (loaded) {
        settings = Object.assign({}, DEFAULT_SETTINGS, loaded);
        settings.actions = Object.assign({}, DEFAULT_SETTINGS.actions, loaded.actions);
        settings.specialActions = Object.assign({}, DEFAULT_SETTINGS.specialActions, loaded.specialActions);
      }
      syncUI();
    });

    window.meowAPI.onSettingsUpdated((next) => {
      settings = Object.assign({}, DEFAULT_SETTINGS, next);
      settings.actions = Object.assign({}, DEFAULT_SETTINGS.actions, next && next.actions);
      settings.specialActions = Object.assign({}, DEFAULT_SETTINGS.specialActions, next && next.specialActions);
      syncUI();
    });

    if (window.meowAPI.onPermissionNeeded) {
      window.meowAPI.onPermissionNeeded(() => {
        showToast(t().macAccessibilityHint || 'Grant Accessibility permission in System Settings');
      });
    }
  } else {
    syncUI();
  }

  requestAnimationFrame(renderFrame);
})();
