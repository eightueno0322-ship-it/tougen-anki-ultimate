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
  const smallViewport = Math.min(window.innerWidth, window.innerHeight) <= 540 && window.innerWidth <= 980;
  return Boolean((coarsePointer || touchCapable) && smallViewport);
}

export function computeUiScale(): number {
  if (typeof window === 'undefined') return 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const minSide = Math.min(w, h);

  if (!detectMobileDevice() && w > 980) {
    return Math.max(0.85, Math.min(1.1, w / 1440));
  }
  const raw = minSide / 820;
  return Math.max(0.36, Math.min(0.52, Number(raw.toFixed(3))));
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

    @media (pointer: coarse), (max-width: 980px) {
      :root {
        --edge-pad: 6px;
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
        font-size: calc(10px * var(--ui-scale) + 5px) !important;
        padding: calc(3px * var(--ui-scale) + 1px) calc(6px * var(--ui-scale) + 2px) !important;
        border-radius: 8px !important;
      }

      .action-buttons,
      .skill-buttons,
      .controls-right,
      [data-action-pad] {
        right: calc(var(--edge-pad) + env(safe-area-inset-right, 0px)) !important;
        bottom: calc(var(--edge-pad) + env(safe-area-inset-bottom, 0px)) !important;
        transform: scale(calc(var(--ui-scale) * 1.1)) !important;
        transform-origin: bottom right !important;
        gap: 4px !important;
      }
    }

    /* スティック自体は zoom / transform の影響を受けない固定座標にする */
    #${containerId} {
      position: fixed !important;
      left: 14px !important;
      bottom: 14px !important;
      width: 96px !important;
      height: 96px !important;
      z-index: 2147483647 !important;
      zoom: 1 !important;
      transform: none !important;
      display: none;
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
      background: rgba(20, 20, 30, 0.62);
      border: 2px solid rgba(255, 95, 95, 0.85);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
      box-sizing: border-box;
    }

    #${containerId} .stick-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 40px;
      height: 40px;
      margin-left: -20px;
      margin-top: -20px;
      transform: translate3d(0px, 0px, 0px);
      border-radius: 9999px;
      background: radial-gradient(circle at 35% 35%, rgba(255, 145, 145, 0.98), rgba(200, 25, 35, 0.95));
      border: 2px solid rgba(255, 255, 255, 0.9);
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
      box-sizing: border-box;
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
    knobEl.style.transform = `translate3d(${currentOffsetX.toFixed(1)}px, ${currentOffsetY.toFixed(1)}px, 0px)`;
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
          box.style.setProperty('margin-bottom', '112px', 'important');
        } else {
          box.style.removeProperty('margin-bottom');
        }
      }
    });
  };

  // baseEl の実寸・実位置から中心座標を算出し、ズレを防ぐ
  const handlePointerMoveClient = (clientX: number, clientY: number) => {
    const rect = baseEl.getBoundingClientRect();
    const width = rect.width || 96;
    const height = rect.height || 96;
    const centerX = rect.left + width / 2;
    const centerY = rect.top + height / 2;
    const maxRadius = Math.max(18, width * 0.34);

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
    try {
      baseEl.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore if capture is unsupported
    }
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
