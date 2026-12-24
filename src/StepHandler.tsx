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
  className?: string;
  style?: React.CSSProperties;
  onStep: (up: boolean, emitter: 'handler' | 'keyboard' | 'wheel') => void;
}

export default function StepHandler({
  prefixCls,
  action,
  children,
  disabled,
  className,
  style,
  onStep,
}: StepHandlerProps) {
  // ======================== MISC ========================
  const isUpAction = action === 'up';

  // ======================== Step ========================
  const stepTimeoutRef = React.useRef<any>(undefined);
  const steppingRef = React.useRef(false);
  const stopFrameRef = React.useRef<number | null>(null);

  const cancelPendingStop = () => {
    if (stopFrameRef.current !== null) {
      raf.cancel(stopFrameRef.current);
      stopFrameRef.current = null;
    }
  };

  const onStopStep = () => {
    steppingRef.current = false;
    clearTimeout(stepTimeoutRef.current);
  };

  // We will interval update step when hold mouse down
  const onStepMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) {
      return;
    }
    e.preventDefault();
    // A release queued during a previous press belongs to that press.
    // Keep the Safari workaround when the release came before any press.
    if (steppingRef.current) {
      cancelPendingStop();
    }
    onStopStep();

    steppingRef.current = true;
    function loopStep(delay = STEP_INTERVAL) {
      onStep(isUpAction, 'handler');

      // onStep can synchronously unmount the handler and run its cleanup.
      if (steppingRef.current) {
        stepTimeoutRef.current = setTimeout(loopStep, delay);
      }
    }

    loopStep(STEP_DELAY);
  };

  React.useEffect(
    () => () => {
      onStopStep();
      cancelPendingStop();
    },
    [],
  );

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
  // In Safari, When we fire onmousedown and onmouseup events in quick succession,
  // there may be a problem that the onmouseup events are executed first,
  // resulting in a disordered program execution.
  // So, we need to use requestAnimationFrame to ensure that the onmouseup event is executed after the onmousedown event.
  const safeOnStopStep = () => {
    if (stopFrameRef.current === null) {
      stopFrameRef.current = raf(() => {
        stopFrameRef.current = null;
        onStopStep();
      });
    }
  };

  return (
    <span
      unselectable="on"
      role="button"
      onMouseUp={(e) => {
        if (e.button === 0) safeOnStopStep();
      }}
      onMouseLeave={() => {
        if (steppingRef.current) safeOnStopStep();
      }}
      onMouseDown={(e) => {
        onStepMouseDown(e);
      }}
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
