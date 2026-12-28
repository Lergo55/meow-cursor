// Full-screen per-display transparent click-through overlay renderer.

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

  const stickerBuffer = new window.MeowRenderer.StickerBuffer(220);

  const stateMachine = new window.PetStateMachine({
    initialX: displayBounds.x + displayBounds.width / 2,
    initialY: displayBounds.y + displayBounds.height / 2,
    stopRadius: 44,
    restDelayMs: 5500,
    onSoundEvent: (eventType) => {
      if (!displayBounds.isPrimary) return;
      if (!settings.enabled || !settings.sounds) return;
      const pet = window.MeowPets.getPetById(settings.animalId, settings.customPets);
      window.MeowSound.play(pet.voice || 'cat', eventType, settings.volume);
    }
  });

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    stateMachine.setActions(settings.actions);
    stateMachine.setScale(settings.scale || 1.0);
  }

  let lastFrameMs = performance.now();

  function tick(nowMs) {
    const dt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    const frame = stateMachine.step(dt, nowMs);

    if (!settings.enabled || cursorKind === 'hidden') {
      if (hasDrawnAnything) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        hasDrawnAnything = false;
      }
      requestAnimationFrame(tick);
      return;
    }

    // Convert global DIP coordinates into this monitor's local canvas coordinates
    const localCursorX = frame.cursorX - displayBounds.x;
    const localCursorY = frame.cursorY - displayBounds.y;
    const localPetX = frame.petX - displayBounds.x;
    const localPetY = frame.petY - displayBounds.y;

    const margin = 160 * (settings.scale || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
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

    if (!cursorInView && !petInView) {
      if (hasDrawnAnything) {
        ctx.clearRect(0, 0, w, h);
        hasDrawnAnything = false;
      }
      requestAnimationFrame(tick);
      return;
    }

    ctx.clearRect(0, 0, w, h);
    hasDrawnAnything = true;

    const isOverText = cursorKind === 'ibeam';
    const isSpecialOsCursor = cursorKind === 'resize' || cursorKind === 'cross';

    // When hovering text fields and "Show everywhere" is OFF, stay politely out of the way
    if (isOverText && !settings.showEverywhere) {
      requestAnimationFrame(tick);
      return;
    }

    const pet = window.MeowPets.getPetById(settings.animalId, settings.customPets);
    const petStyle = {
      primaryColor: settings.primaryColor || pet.defaultPrimary,
      secondaryColor: settings.secondaryColor || pet.defaultSecondary,
      eyeRingColor: settings.eyeRingColor || pet.defaultEyeRing,
      shading: settings.shading,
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
        pointerColor: settings.pointerColor,
        pointerSize: settings.pointerSize,
        clickPulse: frame.clickPulse
      });
    };

    const drawPet = () => {
      const petOffsetX = isOverText ? (frame.facing >= 0 ? 14 : -14) : 0;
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
      drawMarker();
    } else {
      drawMarker();
      drawPet();
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
