/* eslint-disable react/no-unknown-property */
import { isReactRenderable, raf } from '@rc-component/util';
import { clsx } from 'clsx';
import * as React from 'react';

/**
 * When click and hold on a button - the speed of auto changing the value.
 */
const STEP_INTERVAL = 200;

/**
 * When click and hold on a button - the delay before auto changing the value.
 */
const STEP_DELAY = 600;

export interface StepHandlerProps {
  prefixCls: string;
  action: 'up' | 'down';
  children?: React.ReactNode;
  disabled?: boolean;
  keyboard?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onStep: (
    up: boolean,
    emitter: 'handler' | 'keyboard' | 'wheel',
    keyEvent?: React.KeyboardEvent<HTMLSpanElement>,
  ) => void;
}

export default function StepHandler({
  prefixCls,
  action,
  children,
  disabled,
  keyboard = true,
  className,
  style,
  onStep,
}: StepHandlerProps) {
  // ======================== MISC ========================
  const isUpAction = action === 'up';

  // ======================== Step ========================
  const stepTimeoutRef = React.useRef<any>(undefined);
  const steppingRef = React.useRef(false);
  const contextMenuRef = React.useRef<MouseEvent | null>(null);
  const stopFrameRef = React.useRef<number | null>(null);

  const onStopStep = () => {
    if (stopFrameRef.current !== null) {
      raf.cancel(stopFrameRef.current);
      stopFrameRef.current = null;
    }
    contextMenuRef.current = null;
    steppingRef.current = false;
    clearTimeout(stepTimeoutRef.current);
  };

  // We will interval update step when hold mouse down
  const onStepMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) {
      return;
    }
    e.preventDefault();
    // Consume a reordered mouseup on this press. It still steps once, but
    // must not repeat or keep a release queued for the next click.
    const alreadyReleased = stopFrameRef.current !== null;
    onStopStep();
    steppingRef.current = !alreadyReleased;
    function loopStep(delay = STEP_INTERVAL) {
      // Check after propagation so ancestors can prevent the native menu.
      // An open menu can swallow mouseup and leave the step timer running.
      if (contextMenuRef.current && !contextMenuRef.current.defaultPrevented) {
        onStopStep();
        return;
      }
      contextMenuRef.current = null;
      onStep(isUpAction, 'handler');

      // onStep can synchronously unmount the handler and run its cleanup.
      if (steppingRef.current) {
        stepTimeoutRef.current = setTimeout(loopStep, delay);
      }
    }

    loopStep(STEP_DELAY);
  };

  React.useEffect(() => onStopStep, []);

  // ======================= Render =======================
  const actionClassName = `${prefixCls}-action`;

  const mergedClassName = clsx(
    actionClassName,
    `${actionClassName}-${action}`,
    {
      [`${actionClassName}-${action}-disabled`]: disabled,
    },
    className,
  );

  // fix: https://github.com/ant-design/ant-design/issues/43088
  // In Safari, rapid clicks may cause mouseup to fire before mousedown.
  // Only defer a release that arrives before its press. Stopping an active
  // press immediately leaves a second release in this frame for the next press.
  const onStepMouseUp = (event: React.MouseEvent) => {
    if (event.button !== 0) {
      return;
    }
    if (steppingRef.current) {
      onStopStep();
    } else if (stopFrameRef.current === null) {
      stopFrameRef.current = raf(() => {
        stopFrameRef.current = null;
        onStopStep();
      });
    }
  };

  const keyboardEnabled = keyboard && !disabled;
  const onStepKeyDown: React.KeyboardEventHandler<HTMLSpanElement> = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      if (keyboardEnabled && !event.repeat) {
        onStep(isUpAction, 'handler', event);
      }
    } else if (keyboard && ['Up', 'ArrowUp', 'Down', 'ArrowDown'].includes(event.key)) {
      // Keep the input's arrow shortcuts off the step buttons.
      event.stopPropagation();
    }
  };

  return (
    <span
      unselectable="on"
      role="button"
      tabIndex={keyboardEnabled ? 0 : -1}
      onKeyDown={onStepKeyDown}
      onMouseUp={onStepMouseUp}
      onMouseLeave={onStopStep}
      onContextMenu={(event) => {
        if (steppingRef.current) {
          contextMenuRef.current = event.nativeEvent;
        }
      }}
      onMouseDown={onStepMouseDown}
      aria-label={isUpAction ? 'Increase Value' : 'Decrease Value'}
      aria-disabled={disabled}
      className={mergedClassName}
      style={style}
    >
      {isReactRenderable(children) ? (
        children
      ) : (
        <span unselectable="on" className={`${prefixCls}-action-${action}-inner`} />
      )}
    </span>
  );
}
