export interface VirtualStickState {
  x: number;
  y: number;
  active: boolean;
}

export interface MobileControlsHandle {
  getStickVector: () => VirtualStickState;
  isMobileDevice: () => boolean;
  setBattleActive: (active: boolean) => void;
  updateUiScale: () => void;
  destroy: () => void;
}

export function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const smallViewport = Math.min(window.innerWidth, window.innerHeight) <= 520 && window.innerWidth <= 960;
  return Boolean((coarsePointer || touchCapable) && smallViewport);
}

export function computeUiScale(): number {
  if (typeof window === 'undefined') return 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const minSide = Math.min(w, h);

  if (!detectMobileDevice() && w > 960) {
    return Math.max(0.85, Math.min(1.1, w / 1440));
  }
  const raw = minSide / 760;
  return Math.max(0.38, Math.min(0.56, Number(raw.toFixed(3))));
}

function isInsideStick(el: Element): boolean {
  return Boolean(el.closest('#tougen-virtual-stick-root'));
}

export function mountMobileControls(options?: {
  onMoveChange?: (vec: VirtualStickState) => void;
  hideArrowSelector?: string;
}): MobileControlsHandle {
  const state: VirtualStickState = { x: 0, y: 0, active: false };
  let battleActive = false;
  const styleId = 'tougen-responsive-ui-style';
  const containerId = 'tougen-virtual-stick-root';

  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }

  styleEl.textContent = `
    :root {
      --ui-scale: 1;
      --edge-pad: 6px;
    }

    @media (pointer: coarse), (max-width: 960px) {
      :root {
        --edge-pad: 6px;
      }

      body > *:not(canvas):not(#${containerId}):not(#${styleId}) {
        max-width: 100vw;
      }

      [data-hud],
      .hud,
      .ui-panel,
      .game-hud,
      .top-bar,
      .match-bar,
      .status-panel,
      .combo-panel,
      .info-box,
      #hud {
        transform-origin: top left;
        zoom: var(--ui-scale);
      }

      button,
      .btn,
      .action-btn,
      .skill-btn {
        font-size: calc(11px * var(--ui-scale) + 5px) !important;
        padding: calc(4px * var(--ui-scale) + 1px) calc(7px * var(--ui-scale) + 2px) !important;
        border-radius: 8px !important;
      }

      .action-buttons,
      .skill-buttons,
      .controls-right,
      [data-action-pad] {
        right: calc(var(--edge-pad) + env(safe-area-inset-right, 0px)) !important;
        bottom: calc(var(--edge-pad) + env(safe-area-inset-bottom, 0px)) !important;
        transform: scale(calc(var(--ui-scale) * 1.15)) !important;
        transform-origin: bottom right !important;
        gap: 4px !important;
      }
    }

    #${containerId} {
      position: fixed;
      left: calc(var(--edge-pad) + 6px + env(safe-area-inset-left, 0px));
      bottom: calc(var(--edge-pad) + 6px + env(safe-area-inset-bottom, 0px));
      width: 92px;
      height: 92px;
      z-index: 9999;
      display: none !important;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }

    #${containerId}.is-mobile-battle-active {
      display: block !important;
    }

    #${containerId} .stick-base {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 9999px;
      background: rgba(16, 16, 24, 0.55);
      border: 2px solid rgba(255, 85, 85, 0.72);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(4px);
    }

    #${containerId} .stick-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 38px;
      height: 38px;
      transform: translate(-50%, -50%) translate3d(0px, 0px, 0px);
      border-radius: 9999px;
      background: radial-gradient(circle at 35% 35%, rgba(255, 135, 135, 0.96), rgba(195, 25, 35, 0.94));
      border: 2px solid rgba(255, 255, 255, 0.82);
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.5);
      transition: transform 0.06s linear;
      pointer-events: none;
    }
  `;

  let rootEl = document.getElementById(containerId) as HTMLDivElement | null;
  if (rootEl) {
    rootEl.remove();
  }
  rootEl = document.createElement('div');
  rootEl.id = containerId;

  const baseEl = document.createElement('div');
  baseEl.className = 'stick-base';

  const knobEl = document.createElement('div');
  knobEl.className = 'stick-knob';

  baseEl.appendChild(knobEl);
  rootEl.appendChild(baseEl);
  document.body.appendChild(rootEl);

  let activePointerId: number | null = null;
  let currentOffsetX = 0;
  let currentOffsetY = 0;

  const applyKnobTransform = (smooth: boolean) => {
    knobEl.style.transition = smooth ? 'transform 0.12s ease-out' : 'none';
    knobEl.style.transform = `translate(-50%, -50%) translate3d(${currentOffsetX.toFixed(1)}px, ${currentOffsetY.toFixed(1)}px, 0px)`;
  };

  const hideArrowElements = (hide: boolean) => {
    const explicitSelector =
      options?.hideArrowSelector ??
      '[data-dpad], .dpad, .arrow-pad, .mobile-arrows, .virtual-arrows, #dpad, #arrow-controls';

    document.querySelectorAll<HTMLElement>(explicitSelector).forEach((el) => {
      if (isInsideStick(el)) return;
      el.style.setProperty('display', hide ? 'none' : '', hide ? 'important' : '');
    });

    const arrowChars = ['▲', '▼', '◀', '▶', '△', '▽', '◁', '▷', '↑', '↓', '←', '→'];
    document.querySelectorAll<HTMLElement>('button, div, span').forEach((el) => {
      if (isInsideStick(el)) return;
      if (el.children.length > 0) return;
      const text = (el.textContent || '').trim();
      if (arrowChars.includes(text)) {
        const parentBox =
          el.closest<HTMLElement>('[class*="pad"], [class*="arrow"], [class*="dpad"], [id*="pad"], [id*="arrow"]') ||
          el.parentElement;
        if (parentBox && parentBox !== document.body && parentBox.childElementCount <= 6) {
          parentBox.style.setProperty('display', hide ? 'none' : '', hide ? 'important' : '');
        } else {
          el.style.setProperty('display', hide ? 'none' : '', hide ? 'important' : '');
        }
      }
    });
  };

  const resetStick = () => {
    state.x = 0;
    state.y = 0;
    state.active = false;
    activePointerId = null;
    currentOffsetX = 0;
    currentOffsetY = 0;
    applyKnobTransform(true);
    options?.onMoveChange?.({ ...state });
  };

  const syncVisibility = () => {
    const mobile = detectMobileDevice();
    const shouldShow = mobile && battleActive;
    rootEl?.classList.toggle('is-mobile-battle-active', shouldShow);
    hideArrowElements(shouldShow);
    if (!shouldShow && state.active) {
      resetStick();
    }
  };

  const setBattleActive = (active: boolean) => {
    battleActive = Boolean(active);
    syncVisibility();
  };

  const adjustLayoutForMobile = () => {
    const isMobile = detectMobileDevice();
    const scale = computeUiScale();
    document.documentElement.style.setProperty('--ui-scale', String(scale));
    syncVisibility();

    document.querySelectorAll<HTMLElement>('div, section').forEach((el) => {
      if (isInsideStick(el) || el === rootEl || el === document.body || el === document.documentElement) {
        return;
      }
      const txt = el.textContent || '';
      if (txt.includes('怒りメーター') || txt.includes('WASD/矢印')) {
        const box = el.parentElement && el.parentElement.textContent?.includes('怒りメーター')
          ? el.parentElement
          : el;
        if (isMobile) {
          box.style.setProperty('margin-bottom', '104px', 'important');
        } else {
          box.style.removeProperty('margin-bottom');
        }
      }
    });
  };

  const handlePointerMoveClient = (clientX: number, clientY: number) => {
    const rect = baseEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxRadius = Math.max(18, rect.width * 0.34);

    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    currentOffsetX = dx;
    currentOffsetY = dy;
    applyKnobTransform(false);

    const nx = Number((dx / maxRadius).toFixed(3));
    const ny = Number((dy / maxRadius).toFixed(3));
    state.x = Math.abs(nx) < 0.08 ? 0 : nx;
    state.y = Math.abs(ny) < 0.08 ? 0 : ny;
    state.active = true;
    options?.onMoveChange?.({ ...state });
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!detectMobileDevice() || !battleActive) return;
    e.preventDefault();
    e.stopPropagation();
    activePointerId = e.pointerId;
    baseEl.setPointerCapture?.(e.pointerId);
    handlePointerMoveClient(e.clientX, e.clientY);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    handlePointerMoveClient(e.clientX, e.clientY);
  };

  const onPointerUpOrCancel = (e: PointerEvent) => {
    if (activePointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    resetStick();
  };

  baseEl.addEventListener('pointerdown', onPointerDown, { passive: false });
  baseEl.addEventListener('pointermove', onPointerMove, { passive: false });
  baseEl.addEventListener('pointerup', onPointerUpOrCancel, { passive: false });
  baseEl.addEventListener('pointercancel', onPointerUpOrCancel, { passive: false });

  const onResize = () => adjustLayoutForMobile();
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  const observer = new MutationObserver(() => {
    if (detectMobileDevice() && battleActive) {
      hideArrowElements(true);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  adjustLayoutForMobile();

  return {
    getStickVector: () => ({ ...state }),
    isMobileDevice: detectMobileDevice,
    setBattleActive,
    updateUiScale: adjustLayoutForMobile,
    destroy: () => {
      observer.disconnect();
      baseEl.removeEventListener('pointerdown', onPointerDown);
      baseEl.removeEventListener('pointermove', onPointerMove);
      baseEl.removeEventListener('pointerup', onPointerUpOrCancel);
      baseEl.removeEventListener('pointercancel', onPointerUpOrCancel);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      rootEl?.remove();
    },
  };
}
