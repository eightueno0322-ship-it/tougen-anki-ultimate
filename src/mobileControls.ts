export interface VirtualStickState {
  x: number;
  y: number;
  active: boolean;
}

export interface MobileControlsHandle {
  getStickVector: () => VirtualStickState;
  isMobileDevice: () => boolean;
  updateUiScale: () => void;
  destroy: () => void;
}

export function detectMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const narrowScreen = window.innerWidth <= 900;
  const touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  return Boolean((coarsePointer || touchCapable) && narrowScreen);
}

export function computeUiScale(): number {
  if (typeof window === 'undefined') return 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const minSide = Math.min(w, h);

  if (!detectMobileDevice() && w > 900) {
    return Math.max(0.85, Math.min(1.15, w / 1440));
  }
  const raw = minSide / 560;
  return Math.max(0.58, Math.min(0.85, Number(raw.toFixed(3))));
}

export function mountMobileControls(options?: {
  onMoveChange?: (vec: VirtualStickState) => void;
  hideArrowSelector?: string;
}): MobileControlsHandle {
  const state: VirtualStickState = { x: 0, y: 0, active: false };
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
    }

    [data-hud],
    .hud,
    .ui-panel,
    .game-hud,
    #hud {
      transform-origin: top left;
      zoom: var(--ui-scale);
    }

    @media (pointer: coarse), (max-width: 900px) {
      button,
      .btn,
      .action-btn,
      .skill-btn {
        font-size: calc(14px * var(--ui-scale));
      }
    }

    #${containerId} {
      position: fixed;
      left: calc(18px + env(safe-area-inset-left, 0px));
      bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      width: calc(124px * var(--ui-scale) + 44px);
      height: calc(124px * var(--ui-scale) + 44px);
      z-index: 9999;
      display: none;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }

    #${containerId}.is-mobile-active {
      display: block;
    }

    #${containerId} .stick-base {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 9999px;
      background: rgba(18, 18, 24, 0.48);
      border: 2px solid rgba(255, 90, 90, 0.55);
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
      backdrop-filter: blur(4px);
    }

    #${containerId} .stick-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 48px;
      height: 48px;
      margin-left: -24px;
      margin-top: -24px;
      border-radius: 9999px;
      background: radial-gradient(circle at 35% 35%, rgba(255, 130, 130, 0.95), rgba(190, 28, 38, 0.92));
      border: 2px solid rgba(255, 255, 255, 0.75);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
      transform: translate3d(0px, 0px, 0px);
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

  const toggleArrowControls = (hide: boolean) => {
    const selector =
      options?.hideArrowSelector ??
      '[data-dpad], .dpad, .arrow-pad, .mobile-arrows, #dpad, #arrow-controls';
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      el.style.display = hide ? 'none' : '';
    });
  };

  const updateUiScale = () => {
    const mobile = detectMobileDevice();
    const scale = computeUiScale();
    document.documentElement.style.setProperty('--ui-scale', String(scale));
    rootEl?.classList.toggle('is-mobile-active', mobile);
    toggleArrowControls(mobile);
  };

  const resetStick = () => {
    state.x = 0;
    state.y = 0;
    state.active = false;
    activePointerId = null;
    knobEl.style.transition = 'transform 0.12s ease-out';
    knobEl.style.transform = 'translate3d(0px, 0px, 0px)';
    options?.onMoveChange?.({ ...state });
  };

  const handlePointerMoveClient = (clientX: number, clientY: number) => {
    if (!rootEl) return;
    const rect = baseEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.34);

    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    knobEl.style.transition = 'none';
    knobEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0px)`;

    const nx = Number((dx / maxRadius).toFixed(3));
    const ny = Number((dy / maxRadius).toFixed(3));
    state.x = Math.abs(nx) < 0.08 ? 0 : nx;
    state.y = Math.abs(ny) < 0.08 ? 0 : ny;
    state.active = true;
    options?.onMoveChange?.({ ...state });
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!detectMobileDevice()) return;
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
  window.addEventListener('resize', updateUiScale);
  window.addEventListener('orientationchange', updateUiScale);

  updateUiScale();

  return {
    getStickVector: () => ({ ...state }),
    isMobileDevice: detectMobileDevice,
    updateUiScale,
    destroy: () => {
      baseEl.removeEventListener('pointerdown', onPointerDown);
      baseEl.removeEventListener('pointermove', onPointerMove);
      baseEl.removeEventListener('pointerup', onPointerUpOrCancel);
      baseEl.removeEventListener('pointercancel', onPointerUpOrCancel);
      window.removeEventListener('resize', updateUiScale);
      window.removeEventListener('orientationchange', updateUiScale);
      rootEl?.remove();
    },
  };
}
