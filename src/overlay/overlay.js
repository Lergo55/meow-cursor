// Full-screen per-display transparent click-through overlay renderer (v2.4).

(function () {
  const canvas = document.getElementById('overlayCanvas');
  const ctx = canvas.getContext('2d');

  const params = new URLSearchParams(window.location.search);
  const displayBounds = {
    x: Number(params.get('x') || 0),
    y: Number(params.get('y') || 0),
    width: Number(params.get('w') || window.innerWidth),
    height: Number(params.get('h') || window.innerHeight),
    isPrimary: params.get('primary') === '1'
  };

  let settings = Object.assign({}, window.MeowConfig.DEFAULT_SETTINGS);
  let cursorKind = 'normal'; // normal | ibeam | resize | cross | hidden
  let hasDrawnAnything = false;
  // Dirty-rectangle tracking: clears ONLY the small pet+followers+cursor region (~40x faster than clearing 4K screen every 16ms!)
  let dirtyRect = null;

  const stickerBuffer = new window.MeowRenderer.StickerBuffer(240);
  if (window.MeowRenderer && window.MeowRenderer.preloadAllSprites) {
    window.MeowRenderer.preloadAllSprites();
  }

  const stateMachine = new window.PetStateMachine({
    initialX: displayBounds.x + displayBounds.width / 2,
    initialY: displayBounds.y + displayBounds.height / 2,
    stopRadius: 44,
    restDelayMs: 5500,
    onSoundEvent: (eventType) => {
      if (!displayBounds.isPrimary) return;
      if (!settings.enabled || !settings.sounds) return;
      const pet = window.MeowPets.getPetById(settings.animalId, settings.customPets);
      const theme = settings.pointerMode === 'themed' ? pet.pointerTheme || 'yarn' : null;
      window.MeowSound.play(pet.voice || 'cat', eventType, settings.volume, theme);
    }
  });

  const followerChain = window.MeowFollowers
    ? new window.MeowFollowers.FollowerChain(settings.followers, {
        initialX: displayBounds.x + displayBounds.width / 2,
        initialY: displayBounds.y + displayBounds.height / 2,
        scale: settings.scale || 1
      })
    : null;

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirtyRect = null;
    hasDrawnAnything = false;
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Subscribe to IPC from Electron main process
  if (window.meowAPI) {
    window.meowAPI.getSettings().then((initial) => {
      if (initial) applySettings(initial);
    });

    window.meowAPI.onSettingsUpdated((next) => {
      applySettings(next);
    });

    window.meowAPI.onHookEvent((ev) => {
      if (!ev) return;
      switch (ev.type) {
        case 'move':
          stateMachine.setCursor(ev.x, ev.y);
          break;
        case 'down':
          stateMachine.onMouseDown(ev.button, ev.x, ev.y);
          break;
        case 'up':
          stateMachine.onMouseUp(ev.button);
          break;
        case 'wheel':
          if (ev.x != null && ev.y != null) {
            stateMachine.setCursor(ev.x, ev.y);
          }
          stateMachine.onWheel(ev.delta);
          break;
        case 'volume':
          stateMachine.triggerVolume(ev.kind);
          break;
        case 'cursorKind':
          cursorKind = ev.kind || 'normal';
          break;
      }
    });
  }

  function applySettings(next) {
    settings = Object.assign({}, window.MeowConfig.DEFAULT_SETTINGS, next);
    settings.actions = Object.assign({}, window.MeowConfig.DEFAULT_SETTINGS.actions, next && next.actions);
    settings.specialActions = Object.assign(
      {},
      window.MeowConfig.DEFAULT_SETTINGS.specialActions,
      next && next.specialActions
    );
    stateMachine.setActions(settings.actions);
    stateMachine.setSpecialActions(settings.specialActions);
    const pet = window.MeowPets.getPetById(settings.animalId, settings.customPets);
    stateMachine.setPetId(pet.id, pet.archetype);
    stateMachine.setScale(settings.scale || 1.0);

    const festivalId = window.MeowFestival ? window.MeowFestival.resolveFestival(settings) : null;
    const festivalPreset = festivalId ? 'festival-' + festivalId : null;

    if (followerChain) {
      followerChain.setConfig(settings.followers);
      followerChain.setScale(settings.scale || 1);
      if (window.MeowFollowers.preloadFollowers) {
        window.MeowFollowers.preloadFollowers(
          window.MeowRenderer,
          settings.followers,
          window.MeowPets.getPetById,
          settings.customPets,
          festivalPreset
        );
      }
    }

    if (window.MeowRenderer && window.MeowRenderer.preloadPresetSprites) {
      if (festivalPreset) {
        window.MeowRenderer.preloadPresetSprites(pet.id, festivalPreset);
      }
      const resolvedPreset = window.MeowRenderer.resolveVariantPresetId
        ? window.MeowRenderer.resolveVariantPresetId(pet, settings)
        : settings.presetId;
      if (resolvedPreset) {
        window.MeowRenderer.preloadPresetSprites(pet.id, resolvedPreset);
      }
    }
  }

  let lastFrameMs = performance.now();

  function clearPreviousDirty(w, h) {
    if (!hasDrawnAnything) return;
    if (dirtyRect) {
      ctx.clearRect(dirtyRect.x, dirtyRect.y, dirtyRect.w, dirtyRect.h);
      dirtyRect = null;
    } else {
      ctx.clearRect(0, 0, w, h);
    }
    hasDrawnAnything = false;
  }

  function tick(nowMs) {
    const dt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    const frame = stateMachine.step(dt, nowMs);
    const followerFrames = followerChain
      ? followerChain.step(dt, nowMs, { x: frame.petX, y: frame.petY })
      : [];

    const w = window.innerWidth;
    const h = window.innerHeight;

    if (!settings.enabled || cursorKind === 'hidden') {
      clearPreviousDirty(w, h);
      requestAnimationFrame(tick);
      return;
    }

    // Convert global DIP coordinates into this monitor's local canvas coordinates
    const localCursorX = frame.cursorX - displayBounds.x;
    const localCursorY = frame.cursorY - displayBounds.y;
    const localPetX = frame.petX - displayBounds.x;
    const localPetY = frame.petY - displayBounds.y;

    const margin = 160 * (settings.scale || 1);
    const pad = Math.ceil(136 * Math.max(0.95, settings.scale || 1, settings.pointerSize || 1));
    const fb =
      followerFrames.length && window.MeowFollowers && window.MeowFollowers.framesBounds
        ? window.MeowFollowers.framesBounds(followerFrames, pad)
        : null;

    const cursorInView =
      localCursorX >= -margin &&
      localCursorX <= w + margin &&
      localCursorY >= -margin &&
      localCursorY <= h + margin;
    const petInView =
      localPetX >= -margin &&
      localPetX <= w + margin &&
      localPetY >= -margin &&
      localPetY <= h + margin;
    const followersInView = fb
      ? fb.x + fb.w - displayBounds.x >= -margin &&
        fb.x - displayBounds.x <= w + margin &&
        fb.y + fb.h - displayBounds.y >= -margin &&
        fb.y - displayBounds.y <= h + margin
      : false;

    if (!cursorInView && !petInView && !followersInView) {
      clearPreviousDirty(w, h);
      requestAnimationFrame(tick);
      return;
    }

    clearPreviousDirty(w, h);

    const isOverText = cursorKind === 'ibeam';
    const isSpecialOsCursor = cursorKind === 'resize' || cursorKind === 'cross';

    // When hovering text fields and "Show everywhere" is OFF, stay politely out of the way
    if (isOverText && !settings.showEverywhere) {
      requestAnimationFrame(tick);
      return;
    }

    hasDrawnAnything = true;
    const petOffsetX = isOverText ? (frame.facing >= 0 ? 14 : -14) : 0;
    let minX = Math.max(0, Math.floor(Math.min(localPetX + petOffsetX, localCursorX) - pad));
    let minY = Math.max(0, Math.floor(Math.min(localPetY, localCursorY) - pad));
    let maxX = Math.min(w, Math.ceil(Math.max(localPetX + petOffsetX, localCursorX) + pad));
    let maxY = Math.min(h, Math.ceil(Math.max(localPetY, localCursorY) + pad));
    if (fb) {
      minX = Math.max(0, Math.min(minX, Math.floor(fb.x - displayBounds.x)));
      minY = Math.max(0, Math.min(minY, Math.floor(fb.y - displayBounds.y)));
      maxX = Math.min(w, Math.max(maxX, Math.ceil(fb.x + fb.w - displayBounds.x)));
      maxY = Math.min(h, Math.max(maxY, Math.ceil(fb.y + fb.h - displayBounds.y)));
    }
    dirtyRect = {
      x: minX,
      y: minY,
      w: Math.max(1, maxX - minX),
      h: Math.max(1, maxY - minY)
    };

    const pet = window.MeowPets.getPetById(settings.animalId, settings.customPets);
    // Festival skin replaces the entire 3D clay model + matching 3D clay cursor prop!
    const festivalId = window.MeowFestival ? window.MeowFestival.resolveFestival(settings) : null;
    const activePresetId = festivalId ? 'festival-' + festivalId : settings.presetId || null;
    const petStyle = {
      presetId: activePresetId,
      primaryColor: settings.primaryColor || pet.defaultPrimary,
      secondaryColor: settings.secondaryColor || pet.defaultSecondary,
      shading: settings.shading,
      artStyle: 'clay',
      outlineEnabled: settings.outlineEnabled,
      outlineWidth: settings.outlineWidth,
      scale: settings.scale || 1.0,
      renderScale: 0.72, // Crisp ~54px desktop pet at 1.0x
      drawGroundShadow: true
    };

    const drawMarker = () => {
      if (settings.pointerMode === 'own' || isOverText || isSpecialOsCursor) return;
      window.MeowRenderer.renderClickMarker(ctx, localCursorX, localCursorY, {
        pointerMode: settings.pointerMode,
        pointerTheme: pet.pointerTheme || 'yarn',
        petId: pet.id,
        presetId: activePresetId,
        pointerColor: settings.pointerColor,
        pointerSize: settings.pointerSize,
        clickPulse: frame.clickPulse,
        propSpin: frame.propSpin,
        propWiggle: frame.propWiggle,
        time: frame.time,
        walkPhase: frame.walkPhase
      });
    };

    const drawInteraction = () => {
      if ((settings.pointerMode !== 'themed' && !frame.specialActive) || isOverText || isSpecialOsCursor) return;
      window.MeowRenderer.renderPropInteraction(
        ctx,
        localPetX + petOffsetX,
        localPetY,
        localCursorX,
        localCursorY,
        {
          pointerMode: settings.pointerMode,
          pointerTheme: pet.pointerTheme || 'yarn',
          petId: pet.id,
          pointerColor: settings.pointerColor,
          pointerSize: settings.pointerSize,
          petScale: (settings.scale || 1.0) * 0.72,
          mode: frame.mode,
          facing: frame.facing,
          time: frame.time,
          propInteractActive: frame.propInteractActive,
          propInteractProgress: frame.propInteractProgress,
          specialActive: frame.specialActive,
          specialEffect: frame.specialEffect,
          specialProgress: frame.specialProgress
        }
      );
    };

    const drawPet = () => {
      if (followerFrames.length && window.MeowFollowers && window.MeowFollowers.drawFollowers) {
        window.MeowFollowers.drawFollowers(ctx, followerFrames, {
          renderer: window.MeowRenderer,
          getPetById: window.MeowPets.getPetById,
          customPets: settings.customPets,
          baseStyle: petStyle,
          offsetX: -displayBounds.x,
          offsetY: -displayBounds.y,
          buffer: stickerBuffer
        });
      }
      window.MeowRenderer.renderPetSticker(
        ctx,
        localPetX + petOffsetX,
        localPetY,
        pet,
        petStyle,
        frame,
        stickerBuffer
      );
    };

    if (settings.alwaysInFront) {
      drawPet();
      drawInteraction();
      drawMarker();
    } else {
      drawMarker();
      drawInteraction();
      drawPet();
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
