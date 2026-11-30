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
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isIpadDesktopUa = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.matchMedia('(hover: none)').matches;

  return Boolean(isMobileUa || isIpadDesktopUa || coarsePointer);
}

export function computeUiScale(): number {
  if (typeof window === 'undefined') return 1;
  if (!detectMobileDevice()) {
    return 1;
  }
  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const raw = minSide / 820;
  return Math.max(0.38, Math.min(0.55, Number(raw.toFixed(3))));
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
      --ui-scale: 1.05;
      --edge-pad: 6px;
    }

    html.tougen-is-mobile [data-hud],
    html.tougen-is-mobile .hud,
    html.tougen-is-mobile .ui-panel,
    html.tougen-is-mobile .game-hud,
    html.tougen-is-mobile .top-bar,
    html.tougen-is-mobile .match-bar,
    html.tougen-is-mobile .status-panel,
    html.tougen-is-mobile .combo-panel,
    html.tougen-is-mobile .info-box,
    html.tougen-is-mobile #hud {
      transform-origin: top left;
      zoom: var(--ui-scale);
    }

    html.tougen-is-mobile button,
    html.tougen-is-mobile .btn,
    html.tougen-is-mobile .action-btn,
    html.tougen-is-mobile .skill-btn {
      font-size: calc(10px * var(--ui-scale) + 5px) !important;
      padding: calc(3px * var(--ui-scale) + 1px) calc(6px * var(--ui-scale) + 2px) !important;
      border-radius: 8px !important;
    }

    html.tougen-is-mobile .action-buttons,
    html.tougen-is-mobile .skill-buttons,
    html.tougen-is-mobile .controls-right,
    html.tougen-is-mobile [data-action-pad] {
      right: calc(var(--edge-pad) + env(safe-area-inset-right, 0px)) !important;
      bottom: calc(var(--edge-pad) + env(safe-area-inset-bottom, 0px)) !important;
      transform: scale(calc(var(--ui-scale) * 1.1)) !important;
      transform-origin: bottom right !important;
      gap: 4px !important;
    }

    #${containerId} {
      position: fixed !important;
      left: 16px !important;
      bottom: 16px !important;
      width: 136px !important;
      height: 136px !important;
      z-index: 2147483647 !important;
      zoom: 1 !important;
      transform: none !important;
      display: none;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }

    #${containerId}.is-visible {
      display: block !important;
    }

    #${containerId} .stick-base {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 9999px;
      background: rgba(20, 20, 30, 0.65);
      border: 2px solid rgba(255, 95, 95, 0.88);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
      box-sizing: border-box;
      touch-action: none;
    }

    #${containerId} .stick-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 52px;
      height: 52px;
      margin-left: -20px;
      margin-top: -20px;
      transform: translate3d(0px, 0px, 0px);
      border-radius: 9999px;
      background: radial-gradient(circle at 35% 35%, rgba(255, 145, 145, 0.98), rgba(200, 25, 35, 0.95));
      border: 2px solid rgba(255, 255, 255, 0.92);
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.55);
      box-sizing: border-box;
      pointer-events: none;
    }
  

html.tougen-is-mobile,
html.tougen-is-mobile body,
#tougen-virtual-stick-root,
#tougen-virtual-stick-root * {
  -webkit-touch-callout: none !important;
  -webkit-user-select: none !important;
  user-select: none !important;
  -webkit-tap-highlight-color: transparent !important;
}
#tougen-virtual-stick-root,
#tougen-virtual-stick-root * {
  touch-action: none !important;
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
      if (hide) {
        el.style.setProperty('display', 'none', 'important');
      } else {
        el.style.removeProperty('display');
      }
    });

    const arrowChars = ['▲', '▼', '◀', '▶', '△', '▽', '◁', '▷', '↑', '↓', '←', '→'];
    const parentSet = new Set<HTMLElement>();

    document.querySelectorAll<HTMLElement>('button, div, span, a').forEach((el) => {
      if (isInsideStick(el) || el === rootEl || el === baseEl || el === knobEl) return;
      const text = (el.textContent || '').trim();
      if (arrowChars.includes(text)) {
        if (hide) {
          el.style.setProperty('display', 'none', 'important');
        } else {
          el.style.removeProperty('display');
        }
        const parent = el.parentElement;
        if (parent && parent.tagName === 'DIV' && parent !== document.body && !isInsideStick(parent)) {
          const arrowButtonsInParent = Array.from(parent.querySelectorAll<HTMLElement>('button, div, span, a')).filter(
            (child) => arrowChars.includes((child.textContent || '').trim())
          );
          if (arrowButtonsInParent.length >= 2 && parent.children.length <= 8) {
            parentSet.add(parent);
          }
        }
      }
    });

    parentSet.forEach((box) => {
      if (hide) {
        box.style.setProperty('display', 'none', 'important');
      } else {
        box.style.removeProperty('display');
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
    (window as any).__tougenIsMobile = detectMobileDevice;
    const mobile = detectMobileDevice();
    document.documentElement.classList.toggle('tougen-is-mobile', mobile);

    const shouldShow = mobile && battleActive;
    if (rootEl) {
      rootEl.classList.toggle('is-visible', shouldShow);
      rootEl.style.display = shouldShow ? 'block' : 'none';
    }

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
        if (isMobile && battleActive) {
          box.style.setProperty('margin-bottom', '112px', 'important');
        } else {
          box.style.removeProperty('margin-bottom');
        }
      }
    });
  };

  // visualViewport のオフセットも考慮してタップ座標の縦ズレを防ぐ
  const handlePointerMoveClient = (clientX: number, clientY: number) => {
    const rect = baseEl.getBoundingClientRect();
    const width = rect.width || 136;
    const height = rect.height || 136;
    const vv = window.visualViewport;
    const vvLeft = vv ? vv.offsetLeft : 0;
    const vvTop = vv ? vv.offsetTop : 0;
    const centerX = rect.left + width * 0.5 - vvLeft;
    const centerY = rect.top + height * 0.5 + height * 0.28 - vvTop;
    const maxRadius = Math.max(18, width * 0.34);

    let dx = (clientX - vvLeft) - centerX;
    let dy = (clientY - vvTop) - centerY;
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
  window.visualViewport?.addEventListener('resize', onResize);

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
      window.visualViewport?.removeEventListener('resize', onResize);
      document.documentElement.classList.remove('tougen-is-mobile');
      rootEl?.remove();
    },
  };
}
