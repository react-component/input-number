import getMiniDecimal, {
  DecimalClass,
  getNumberPrecision,
  num2str,
  toFixed,
  validateNumber,
  ValueType,
} from '@rc-component/mini-decimal';
import {
  type AllowClearConfig,
  type InputFocusOptions,
  useAllowClear,
  isReactRenderable,
  proxyObject,
  triggerFocus,
  useEvent,
  useLayoutUpdateEffect,
} from '@rc-component/util';
import { clsx } from 'clsx';
import * as React from 'react';
import useCursor from './hooks/useCursor';
import StepHandler from './StepHandler';
import { getDecupleSteps } from './utils/numberUtil';

import useFrame from './hooks/useFrame';

export type { ValueType };

export interface InputNumberRef extends HTMLInputElement {
  focus: (options?: InputFocusOptions) => void;
  blur: () => void;
  nativeElement: HTMLElement;
}

/**
 * We support `stringMode` which need handle correct type when user call in onChange
 * format max or min value
 * 1. if isInvalid return null
 * 2. if precision is undefined, return decimal
 * 3. format with precision
 *    I. if max > 0, round down with precision. Example: max= 3.5, precision=0  afterFormat: 3
 *    II. if max < 0, round up with precision. Example: max= -3.5, precision=0  afterFormat: -4
 *    III. if min > 0, round up with precision. Example: min= 3.5, precision=0  afterFormat: 4
 *    IV. if min < 0, round down with precision. Example: max= -3.5, precision=0  afterFormat: -3
 */
const getDecimalValue = (stringMode: boolean, decimalValue: DecimalClass) => {
  if (stringMode || decimalValue.isEmpty()) {
    return decimalValue.toString();
  }

  return decimalValue.toNumber();
};

const getDecimalIfValidate = (value: ValueType) => {
  const decimal = getMiniDecimal(value);
  return decimal.isInvalidate() ? null : decimal;
};

const WHEEL_STEP_DISTANCE = 100;
const WHEEL_LINE_HEIGHT = 40;
const WHEEL_PAGE_HEIGHT = 800;
const WHEEL_DELTA_RESET_INTERVAL = 200;

const getWheelDeltaY = (event: WheelEvent) => {
  switch (event.deltaMode) {
    case 1:
      return event.deltaY * WHEEL_LINE_HEIGHT;
    case 2:
      return event.deltaY * WHEEL_PAGE_HEIGHT;
    default:
      return event.deltaY;
  }
};

type SemanticName = 'root' | 'actions' | 'input' | 'action' | 'prefix' | 'suffix' | 'clear';
export interface InputNumberProps<T extends ValueType = ValueType>
  extends
    Omit<
      React.InputHTMLAttributes<HTMLInputElement>,
      | 'value'
      | 'defaultValue'
      | 'onInput'
      | 'onChange'
      | 'prefix'
      | 'suffix'
      | 'onMouseDown'
      | 'onClick'
      | 'onMouseUp'
      | 'onMouseLeave'
      | 'onMouseMove'
      | 'onMouseEnter'
      | 'onMouseOut'
    >,
    Pick<
      React.HTMLAttributes<HTMLDivElement>,
      | 'onMouseDown'
      | 'onClick'
      | 'onMouseUp'
      | 'onMouseLeave'
      | 'onMouseMove'
      | 'onMouseEnter'
      | 'onMouseOut'
    > {
  disabled?: boolean;
  readOnly?: boolean;
  /** value will show as string */
  stringMode?: boolean;

  mode?: 'input' | 'spinner';

  defaultValue?: T;
  value?: T | null;

  prefixCls?: string;
  className?: string;
  style?: React.CSSProperties;
  min?: T;
  max?: T;
  step?: ValueType;
  tabIndex?: number;
  controls?: boolean;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  allowClear?: boolean | AllowClearConfig;
  classNames?: Partial<Record<SemanticName, string>>;
  styles?: Partial<Record<SemanticName, React.CSSProperties>>;

  // Customize handler node
  upHandler?: React.ReactNode;
  downHandler?: React.ReactNode;
  keyboard?: boolean;
  changeOnWheel?: boolean;

  /** Parse display value to validate number */
  parser?: (displayValue: string | undefined) => T;
  /** Transform `value` to display value show in input */
  formatter?: (value: T | undefined, info: { userTyping: boolean; input: string }) => string;
  /** Syntactic sugar of `formatter`. Config precision of display. */
  precision?: number;
  /** Syntactic sugar of `formatter`. Config decimal separator of display. */
  decimalSeparator?: string;

  onInput?: (text: string) => void;
  onChange?: (value: T | null) => void;
  onClear?: () => void;
  onPressEnter?: React.KeyboardEventHandler<HTMLInputElement>;

  onStep?: (
    value: T,
    info: { offset: ValueType; type: 'up' | 'down'; emitter: 'handler' | 'keyboard' | 'wheel' },
  ) => void;

  /**
   * Trigger change onBlur event.
   * If disabled, user must press enter or click handler to confirm the value update
   */
  changeOnBlur?: boolean;
}

const InputNumber = React.forwardRef<InputNumberRef, InputNumberProps>((props, ref) => {
  const {
    mode = 'input',
    prefixCls = 'rc-input-number',
    className,
    style,
    classNames,
    styles,
    min,
    max,
    step = 1,
    defaultValue,
    value,
    disabled,
    readOnly,
    upHandler,
    downHandler,
    keyboard,
    changeOnWheel = false,
    controls = true,

    prefix,
    suffix,
    allowClear,
    stringMode,

    parser,
    formatter,
    precision,
    decimalSeparator,

    onChange,
    onClear,
    onInput,
    onPressEnter,
    onStep,

    // Mouse Events
    onMouseDown,
    onClick,
    onMouseUp,
    onMouseLeave,
    onMouseMove,
    onMouseEnter,
    onMouseOut,

    changeOnBlur = true,

    ...restProps
  } = props;

  const [focus, setFocus] = React.useState(false);

  const userTypingRef = React.useRef(false);
  // `userTypingRef` resets on key up. This one lasts until the input content is formatted.
  const typedInputRef = React.useRef(false);
  const compositionRef = React.useRef(false);
  const shiftKeyRef = React.useRef(false);
  const wheelDeltaRef = React.useRef(0);
  const wheelTimestampRef = React.useRef(0);

  // ============================= Refs =============================
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useImperativeHandle(ref, () =>
    proxyObject(inputRef.current, {
      focus: (option?: InputFocusOptions) => {
        triggerFocus(inputRef.current, option);
      },
      blur: () => {
        inputRef.current?.blur();
      },
      nativeElement: rootRef.current,
    }),
  );

  // ============================ Value =============================
  // Real value control
  const [decimalValue, setDecimalValue] = React.useState<DecimalClass>(() =>
    getMiniDecimal(value ?? defaultValue),
  );

  function setUncontrolledDecimalValue(newDecimal: DecimalClass) {
    if (value === undefined) {
      setDecimalValue(newDecimal);
    }
  }

  // ====================== Parser & Formatter ======================
  /**
   * `precision` is used for formatter & onChange.
   * It will auto generate by `value` & `step`.
   * But it will not block user typing.
   *
   * Note: Auto generate `precision` is used for legacy logic.
   * We should remove this since we already support high precision with BigInt.
   *
   * @param number  Provide which number should calculate precision
   * @param userTyping  Change by user typing
   */
  const getPrecision = React.useCallback(
    (numStr: string, userTyping: boolean) => {
      if (userTyping) {
        return undefined;
      }

      if (precision >= 0) {
        return precision;
      }

      return Math.max(getNumberPrecision(numStr), getNumberPrecision(step));
    },
    [precision, step],
  );

  // >>> Parser
  const mergedParser = React.useCallback(
    (num: string | number) => {
      const numStr = String(num);

      if (parser) {
        return parser(numStr);
      }

      let parsedStr = numStr;
      if (decimalSeparator) {
        parsedStr = parsedStr.replace(decimalSeparator, '.');
      }

      // [Legacy] We still support auto convert `$ 123,456` to `123456`
      return parsedStr.replace(/[^\w.-]+/g, '');
    },
    [parser, decimalSeparator],
  );

  // >>> Formatter
  const inputValueRef = React.useRef<string | number>('');
  const inputValueUpdateRef = React.useRef(0);
  const mergedFormatter = React.useCallback(
    (number: string, userTyping: boolean) => {
      let str = typeof number === 'number' ? num2str(number) : number;

      if (formatter) {
        // Only explicit `precision` applies here. The one derived from `step` is not passed to
        // `formatter`, and user typing should not be padded.
        if (!userTyping && precision >= 0 && validateNumber(str)) {
          str = toFixed(str, '.', precision);
        }

        return formatter(str, { userTyping, input: String(inputValueRef.current) });
      }

      // User typing will not auto format with precision directly
      if (!userTyping) {
        const mergedPrecision = getPrecision(str, userTyping);

        if (validateNumber(str) && (decimalSeparator || mergedPrecision >= 0)) {
          // Separator
          const separatorStr = decimalSeparator || '.';

          str = toFixed(str, separatorStr, mergedPrecision);
        }
      }

      return str;
    },
    [formatter, precision, getPrecision, decimalSeparator],
  );

  // ========================== InputValue ==========================
  /**
   * Input text value control
   *
   * User can not update input content directly. It updates with follow rules by priority:
   *  1. controlled `value` changed
   *    * [SPECIAL] Typing like `1.` should not immediately convert to `1`
   *  2. User typing with format (not precision)
   *  3. Blur or Enter trigger revalidate
   */
  const [inputValue, setInternalInputValue] = React.useState<string | number>(() => {
    const initValue = defaultValue ?? value;
    if (decimalValue.isInvalidate() && ['string', 'number'].includes(typeof initValue)) {
      return Number.isNaN(initValue) ? '' : initValue;
    }
    return mergedFormatter(decimalValue.toString(), false);
  });
  inputValueRef.current = inputValue;

  // Should always be string
  function setInputValue(newValue: DecimalClass, userTyping: boolean) {
    if (!userTyping) {
      typedInputRef.current = false;
    }

    setInternalInputValue(
      mergedFormatter(
        // Invalidate number is sometime passed by external control, we should let it go
        // Otherwise is controlled by internal interactive logic which check by userTyping
        // You can ref 'show limited value when input is not focused' test for more info.
        newValue.isInvalidate() ? newValue.toString(false) : newValue.toString(!userTyping),
        userTyping,
      ),
    );
  }

  // >>> Max & Min limit
  const maxDecimal = React.useMemo(() => getDecimalIfValidate(max), [max, precision]);
  const minDecimal = React.useMemo(() => getDecimalIfValidate(min), [min, precision]);

  const upDisabled = React.useMemo(() => {
    if (!maxDecimal || !decimalValue || decimalValue.isInvalidate()) {
      return false;
    }

    return maxDecimal.lessEquals(decimalValue);
  }, [maxDecimal, decimalValue]);

  const downDisabled = React.useMemo(() => {
    if (!minDecimal || !decimalValue || decimalValue.isInvalidate()) {
      return false;
    }

    return decimalValue.lessEquals(minDecimal);
  }, [minDecimal, decimalValue]);

  // Cursor controller
  const [recordCursor, restoreCursor] = useCursor(inputRef.current, focus);

  // ============================= Data =============================
  /**
   * Find target value closet within range.
   * e.g. [11, 28]:
   *    3  => 11
   *    23 => 23
   *    99 => 28
   */
  const getRangeValue = (target: DecimalClass) => {
    // target > max
    if (maxDecimal && !target.lessEquals(maxDecimal)) {
      return maxDecimal;
    }

    // target < min
    if (minDecimal && !minDecimal.lessEquals(target)) {
      return minDecimal;
    }

    return null;
  };

  /**
   * Check value is in [min, max] range
   */
  const isInRange = (target: DecimalClass) => !getRangeValue(target);

  /**
   * Trigger `onChange` if value validated and not equals of origin.
   * Return the value that re-align in range.
   */
  const triggerValueUpdate = (newValue: DecimalClass, userTyping: boolean): DecimalClass => {
    let updateValue = newValue;

    let isRangeValidate = isInRange(updateValue) || updateValue.isEmpty();

    // Skip align value when trigger value is empty.
    // We just trigger onChange(null)
    // This should not block user typing
    if (!updateValue.isEmpty() && !userTyping) {
      // Revert value in range if needed
      updateValue = getRangeValue(updateValue) || updateValue;
      isRangeValidate = true;
    }

    if (!readOnly && !disabled && isRangeValidate) {
      const numStr = updateValue.toString();
      const mergedPrecision = getPrecision(numStr, userTyping);
      if (mergedPrecision >= 0) {
        updateValue = getMiniDecimal(toFixed(numStr, '.', mergedPrecision));

        // When to fixed. The value may out of min & max range.
        // 4 in [0, 3.8] => 3.8 => 4 (toFixed)
        if (!isInRange(updateValue)) {
          updateValue = getMiniDecimal(toFixed(numStr, '.', mergedPrecision, true));
        }
      }

      // Trigger event
      if (!updateValue.equals(decimalValue)) {
        setUncontrolledDecimalValue(updateValue);
        onChange?.(updateValue.isEmpty() ? null : getDecimalValue(stringMode, updateValue));

        // Reformat input if value is not controlled
        if (value === undefined) {
          setInputValue(updateValue, userTyping);
        }
      }

      return updateValue;
    }

    return decimalValue;
  };

  // ========================== User Input ==========================
  const onNextPromise = useFrame();

  // >>> Collect input value
  const collectInputValue = (inputStr: string) => {
    const inputValueUpdateId = (inputValueUpdateRef.current += 1);

    recordCursor();

    // Update inputValue in case input can not parse as number
    // Refresh ref value immediately since it may used by formatter
    inputValueRef.current = inputStr;
    typedInputRef.current = true;
    setInternalInputValue(inputStr);

    // Parse number
    if (!compositionRef.current) {
      const finalValue = mergedParser(inputStr);
      const finalDecimal = getMiniDecimal(finalValue);
      if (!finalDecimal.isNaN()) {
        triggerValueUpdate(finalDecimal, true);
      }
    }

    // Trigger onInput later to let user customize value if they want to handle something after onChange
    onInput?.(inputStr);

    // optimize for chinese input experience
    // https://github.com/ant-design/ant-design/issues/8196
    onNextPromise(() => {
      if (inputValueUpdateId !== inputValueUpdateRef.current) {
        return;
      }

      let nextInputStr = inputStr;
      if (!parser) {
        nextInputStr = inputStr.replace(/。/g, '.');
      }

      if (nextInputStr !== inputStr) {
        collectInputValue(nextInputStr);
      }
    });
  };

  // >>> Composition
  const onCompositionStart = () => {
    compositionRef.current = true;
  };

  const onCompositionEnd = () => {
    compositionRef.current = false;

    collectInputValue(inputRef.current.value);
  };

  // >>> Input
  const onInternalInput: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    collectInputValue(e.target.value);
  };

  // ============================= Step =============================
  const onInternalStep = useEvent((up: boolean, emitter: 'handler' | 'keyboard' | 'wheel') => {
    // Ignore step since out of range, or the value can not be changed by user
    if (readOnly || disabled || (up && upDisabled) || (!up && downDisabled)) {
      return;
    }

    // Clear typing status since it may be caused by up & down key.
    // We should sync with input value.
    userTypingRef.current = false;
    typedInputRef.current = false;

    const offset = shiftKeyRef.current ? getDecupleSteps(step) : step;
    let stepDecimal = getMiniDecimal(offset);
    if (!up) {
      stepDecimal = stepDecimal.negate();
    }

    const target = (decimalValue || getMiniDecimal(0)).add(stepDecimal.toString());

    const updatedValue = triggerValueUpdate(target, false);

    onStep?.(getDecimalValue(stringMode, updatedValue), {
      offset,
      type: up ? 'up' : 'down',
      emitter,
    });

    inputRef.current?.focus();
  });

  // ============================ Flush =============================
  /**
   * Flush current input content to trigger value change & re-formatter input if needed.
   * This will always flush input value for update.
   * If it's invalidate, will fallback to last validate value.
   */
  const flushInputValue = (userTyping: boolean) => {
    const parsedValue = getMiniDecimal(mergedParser(inputValue));
    let formatValue: DecimalClass;

    if (!parsedValue.isNaN()) {
      // Only validate value or empty value can be re-fill to inputValue
      // Reassign the formatValue within ranged of trigger control
      formatValue = triggerValueUpdate(parsedValue, userTyping);
    } else {
      formatValue = triggerValueUpdate(decimalValue, userTyping);
    }

    if (value !== undefined) {
      // Reset back with controlled value first
      setInputValue(decimalValue, false);
    } else if (!formatValue.isNaN()) {
      // Reset input back since no validate value
      setInputValue(formatValue, false);
    }
  };

  // Solve the issue of the event triggering sequence when entering numbers in chinese input (Safari)
  const onBeforeInput = () => {
    userTypingRef.current = true;
  };

  const onKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (event) => {
    const { key, shiftKey } = event;
    userTypingRef.current = true;

    shiftKeyRef.current = shiftKey;

    if (key === 'Enter') {
      if (!compositionRef.current) {
        userTypingRef.current = false;
      }
      flushInputValue(false);
      onPressEnter?.(event);
    }

    if (keyboard === false) {
      return;
    }

    // Do step
    if (!compositionRef.current && ['Up', 'ArrowUp', 'Down', 'ArrowDown'].includes(key)) {
      onInternalStep(key === 'Up' || key === 'ArrowUp', 'keyboard');
      event.preventDefault();
    }
  };

  const onKeyUp: React.KeyboardEventHandler<HTMLDivElement> = (event) => {
    userTypingRef.current = false;
    shiftKeyRef.current = event.shiftKey;
  };

  const onInternalWheel = useEvent((event: WheelEvent) => {
    const wheelDelta = getWheelDeltaY(event);
    if (!wheelDelta) {
      return;
    }

    const eventTimestamp = event.timeStamp || Date.now();
    if (eventTimestamp - wheelTimestampRef.current > WHEEL_DELTA_RESET_INTERVAL) {
      wheelDeltaRef.current = 0;
    }
    wheelTimestampRef.current = eventTimestamp;

    if (wheelDeltaRef.current && Math.sign(wheelDeltaRef.current) !== Math.sign(wheelDelta)) {
      wheelDeltaRef.current = 0;
    }

    wheelDeltaRef.current += wheelDelta;

    if (Math.abs(wheelDeltaRef.current) >= WHEEL_STEP_DISTANCE) {
      // moving mouse wheel rises wheel event with deltaY < 0
      // scroll value grows from top to bottom, as screen Y coordinate
      onInternalStep(wheelDeltaRef.current < 0, 'wheel');
      wheelDeltaRef.current -= Math.sign(wheelDeltaRef.current) * WHEEL_STEP_DISTANCE;
    }
  });

  React.useEffect(() => {
    if (changeOnWheel && focus && !readOnly) {
      const onWheel = (event: WheelEvent) => {
        onInternalWheel(event);
        event.preventDefault();
      };
      const input = inputRef.current;
      if (input) {
        // React onWheel is passive and we can't preventDefault() in it.
        // That's why we should subscribe with DOM listener
        // https://stackoverflow.com/questions/63663025/react-onwheel-handler-cant-preventdefault-because-its-a-passive-event-listenev
        input.addEventListener('wheel', onWheel, { passive: false });
        return () => {
          input.removeEventListener('wheel', onWheel);
          wheelDeltaRef.current = 0;
          wheelTimestampRef.current = 0;
        };
      }
    }
  }, [changeOnWheel, focus, readOnly, onInternalWheel]);

  // >>> Focus & Blur
  const onBlur: React.FocusEventHandler<HTMLDivElement> = (event) => {
    // Moving focus between internal controls does not blur InputNumber.
    if (event.relatedTarget instanceof Node && rootRef.current?.contains(event.relatedTarget)) {
      return;
    }

    if (changeOnBlur) {
      flushInputValue(false);
    }

    setFocus(false);

    userTypingRef.current = false;
    typedInputRef.current = false;
    // Shift+Tab can move focus away before this input receives the keyup.
    shiftKeyRef.current = false;
    wheelDeltaRef.current = 0;
    wheelTimestampRef.current = 0;
  };

  // >>> Mouse events
  const onInternalMouseDown: React.MouseEventHandler<HTMLDivElement> = (event) => {
    if (event.button === 0 && inputRef.current && event.target !== inputRef.current) {
      inputRef.current.focus();
      event.preventDefault();
    }

    onMouseDown?.(event);
  };

  // ========================== Controlled ==========================
  // Input by precision
  useLayoutUpdateEffect(() => {
    if (!decimalValue.isInvalidate()) {
      setInputValue(decimalValue, false);
    }
  }, [precision]);

  // Input by formatter. An inline `formatter` changes on every render, so do not apply
  // `precision` to the content which user is still typing.
  useLayoutUpdateEffect(() => {
    if (!decimalValue.isInvalidate()) {
      setInputValue(decimalValue, typedInputRef.current);
    }
  }, [formatter]);

  // Input by value
  useLayoutUpdateEffect(() => {
    const newValue = getMiniDecimal(value);
    setDecimalValue(newValue);

    const currentParsedValue = getMiniDecimal(mergedParser(inputValue));

    // When user typing from `1.2` to `1.`, we should not convert to `1` immediately.
    // But let it go if user set `formatter`
    if (!newValue.equals(currentParsedValue) || !userTypingRef.current || formatter) {
      // The typed value can come back after key up. It is still the content which user is typing.
      const isTypedValue =
        !!formatter && typedInputRef.current && newValue.equals(currentParsedValue);

      // Update value as effect
      setInputValue(newValue, userTypingRef.current || isTypedValue);
    }
  }, [value]);

  // ============================ Cursor ============================
  useLayoutUpdateEffect(() => {
    if (formatter) {
      restoreCursor();
    }
  }, [inputValue]);

  // ============================ Render ============================
  // >>>>>> Handler
  const sharedHandlerProps = {
    prefixCls,
    onStep: onInternalStep,
    className: classNames?.action,
    style: styles?.action,
  };

  const upNode = (
    <StepHandler {...sharedHandlerProps} action="up" disabled={upDisabled}>
      {upHandler}
    </StepHandler>
  );

  const downNode = (
    <StepHandler {...sharedHandlerProps} action="down" disabled={downDisabled}>
      {downHandler}
    </StepHandler>
  );

  // >>> Clear
  const clearConfig = useAllowClear(allowClear);
  const showClear =
    !disabled && !readOnly && clearConfig.disabled !== true && String(inputValue).length > 0;
  const hasSuffix = isReactRenderable(suffix);
  const clearIconCls = `${prefixCls}-clear-icon`;

  const onClearKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (event) => {
    const isStepKey = ['Up', 'ArrowUp', 'Down', 'ArrowDown'].includes(event.key);
    if (event.key === 'Enter' || (keyboard !== false && isStepKey)) {
      event.stopPropagation();
    }
  };

  const onClearClick = () => {
    userTypingRef.current = false;
    inputValueRef.current = '';
    inputValueUpdateRef.current += 1;

    const emptyValue = getMiniDecimal(null);

    // `triggerValueUpdate` only refreshes the display when the decimal value changes.
    // Clear raw input such as `-`, or restore the source value in controlled mode.
    if (value !== undefined) {
      setInputValue(decimalValue, false);
    } else if (decimalValue.isEmpty()) {
      setInputValue(emptyValue, false);
    }

    inputRef.current?.focus();
    triggerValueUpdate(emptyValue, false);
    onClear?.();
  };

  const clearNode = !clearConfig.disabled && (
    <button
      type="button"
      aria-label={clearConfig.label ?? 'Clear'}
      tabIndex={clearConfig.tabIndex}
      disabled={!showClear}
      className={clsx(
        clearIconCls,
        {
          [`${clearIconCls}-hidden`]: !showClear,
          [`${clearIconCls}-has-suffix`]: hasSuffix,
        },
        classNames?.clear,
      )}
      style={styles?.clear}
      onMouseDown={(event) => event.preventDefault()}
      onKeyDown={onClearKeyDown}
      onClick={onClearClick}
    >
      {clearConfig.clearIcon ?? '✖'}
    </button>
  );

  // >>>>>> Render
  return (
    <div
      ref={rootRef}
      className={clsx(prefixCls, `${prefixCls}-mode-${mode}`, className, classNames?.root, {
        [`${prefixCls}-focused`]: focus,
        [`${prefixCls}-disabled`]: disabled,
        [`${prefixCls}-readonly`]: readOnly,
        [`${prefixCls}-not-a-number`]: decimalValue.isNaN(),
        [`${prefixCls}-out-of-range`]: !decimalValue.isInvalidate() && !isInRange(decimalValue),
      })}
      style={{ ...styles?.root, ...style }}
      onMouseDownCapture={(event) => {
        // The first step runs before the control focuses the input.
        if (!disabled && event.button === 0) {
          shiftKeyRef.current = event.shiftKey;
        }
      }}
      onMouseDown={onInternalMouseDown}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseLeave}
      onMouseMove={onMouseMove}
      onMouseEnter={onMouseEnter}
      onMouseOut={onMouseOut}
      onClick={onClick}
      onFocus={() => {
        setFocus(true);
      }}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onCompositionStart={onCompositionStart}
      onCompositionEnd={onCompositionEnd}
      onBeforeInput={onBeforeInput}
    >
      {mode === 'spinner' && controls && downNode}

      {isReactRenderable(prefix) && (
        <div className={clsx(`${prefixCls}-prefix`, classNames?.prefix)} style={styles?.prefix}>
          {prefix}
        </div>
      )}

      <input
        autoComplete="off"
        role="spinbutton"
        aria-valuemin={min as any}
        aria-valuemax={max as any}
        aria-valuenow={decimalValue.isInvalidate() ? null : (decimalValue.toString() as any)}
        step={step}
        ref={inputRef}
        className={clsx(`${prefixCls}-input`, classNames?.input)}
        style={styles?.input}
        value={inputValue}
        onChange={onInternalInput}
        disabled={disabled}
        readOnly={readOnly}
        {...restProps}
      />

      {(!clearConfig.disabled || hasSuffix) && (
        <div className={clsx(`${prefixCls}-suffix`, classNames?.suffix)} style={styles?.suffix}>
          {clearNode}
          {suffix}
        </div>
      )}

      {mode === 'spinner' && controls && upNode}

      {mode === 'input' && controls && (
        <div className={clsx(`${prefixCls}-actions`, classNames?.actions)} style={styles?.actions}>
          {upNode}
          {downNode}
        </div>
      )}
    </div>
  );
}) as (<T extends ValueType = ValueType>(
  props: React.PropsWithChildren<InputNumberProps<T>> & {
    ref?: React.Ref<HTMLInputElement>;
  },
) => React.ReactElement) & { displayName?: string };

if (process.env.NODE_ENV !== 'production') {
  InputNumber.displayName = 'InputNumber';
}

export default InputNumber;
