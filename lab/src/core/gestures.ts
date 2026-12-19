/* Pointer gestures shared by labs: long press for secondary actions on mouse and touch. */

export interface LongPressOptions {
  delay?: number;
  moveTolerance?: number;
  onLongPress: () => void;
}

export function longPress(node: HTMLElement, initial: LongPressOptions) {
  let options = initial;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let origin = { x: 0, y: 0, pointerId: -1 };
  let suppressClick = false;
  let longPressed = false;

  function clearTimer(): void {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    delete node.dataset.longPressing;
  }

  function down(event: PointerEvent): void {
    clearTimer();
    suppressClick = false;
    longPressed = false;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    origin = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
    node.dataset.longPressing = "true";
    timer = setTimeout(() => {
      timer = null;
      delete node.dataset.longPressing;
      longPressed = true;
      suppressClick = true;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(15);
      options.onLongPress();
    }, options.delay ?? 450);
  }

  function move(event: PointerEvent): void {
    if (!timer || event.pointerId !== origin.pointerId) return;
    const tolerance = options.moveTolerance ?? 10;
    if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > tolerance) clearTimer();
  }

  function up(event: PointerEvent): void {
    if (origin.pointerId !== -1 && event.pointerId !== origin.pointerId) return;
    clearTimer();
  }

  function cancel(): void {
    clearTimer();
  }

  function click(event: MouseEvent): void {
    if (!suppressClick) return;
    suppressClick = false;
    longPressed = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }

  function contextmenu(event: MouseEvent): void {
    event.preventDefault();
    if (longPressed) {
      longPressed = false;
      return;
    }
    clearTimer();
    options.onLongPress();
  }

  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", cancel);
  node.addEventListener("pointerleave", cancel);
  node.addEventListener("click", click, true);
  node.addEventListener("contextmenu", contextmenu);

  return {
    update(next: LongPressOptions) {
      options = next;
    },
    destroy() {
      clearTimer();
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", cancel);
      node.removeEventListener("pointerleave", cancel);
      node.removeEventListener("click", click, true);
      node.removeEventListener("contextmenu", contextmenu);
    },
  };
}
