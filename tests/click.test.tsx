import * as React from 'react';
import { render, fireEvent, act } from '@testing-library/react';
import InputNumber, { InputNumberProps } from '../src';
import { KeyCode } from '@rc-component/util';

jest.mock('@rc-component/mini-decimal/lib/supportUtil');
const { supportBigInt } = jest.requireMock('@rc-component/mini-decimal/lib/supportUtil');
// jest.mock('../src/utils/supportUtil');
// const { supportBigInt } = require('../src/utils/supportUtil');

describe('InputNumber.Click', () => {
  beforeEach(() => {
    supportBigInt.mockImplementation(() => true);
  });

  afterEach(() => {
    jest.useRealTimers();
    supportBigInt.mockRestore();
  });

  function testInputNumber(
    name: string,
    props: Partial<InputNumberProps>,
    selector: string,
    changedValue: string | number,
    stepType: 'up' | 'down',
    emitter: 'handler' | 'keyboard' | 'wheel',
  ) {
    it(name, () => {
      const onChange = jest.fn();
      const onStep = jest.fn();
      const { container, unmount } = render(
        <InputNumber onChange={onChange} onStep={onStep} {...props} />,
      );
      fireEvent.focus(container.querySelector('input'));
      fireEvent.mouseDown(container.querySelector(selector));
      fireEvent.mouseUp(container.querySelector(selector));
      fireEvent.click(container.querySelector(selector));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(changedValue);
      expect(onStep).toHaveBeenCalledWith(changedValue, { offset: 1, type: stepType, emitter });
      unmount();
    });
  }

  describe('basic work', () => {
    it.each([1, 2])('ignores mouse button %i on both step controls', (button) => {
      jest.useFakeTimers();
      const onChange = jest.fn();
      const onStep = jest.fn();
      const onMouseDown = jest.fn();
      const { container } = render(
        <InputNumber
          defaultValue={10}
          onChange={onChange}
          onStep={onStep}
          onMouseDown={onMouseDown}
        />,
      );
      for (const action of ['up', 'down']) {
        const control = container.querySelector(`.rc-input-number-action-${action}`);
        expect(fireEvent.mouseDown(control, { button })).toBe(true);
        expect(document.activeElement).not.toBe(container.querySelector('input'));
        act(() => {
          // Hold past the 600ms delay before the first repeat.
          jest.advanceTimersByTime(700);
        });
        fireEvent.mouseUp(control, { button });
      }
      expect(onMouseDown).toHaveBeenCalledTimes(2);
      expect(onStep).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
    });

    testInputNumber(
      'up button',
      { defaultValue: 10 },
      '.rc-input-number-action-up',
      11,
      'up',
      'handler',
    );

    testInputNumber(
      'down button',
      { value: 10 },
      '.rc-input-number-action-down',
      9,
      'down',
      'handler',
    );
  });

  describe('step handler keyboard', () => {
    function renderHandlers(props: InputNumberProps) {
      const onChange = jest.fn();
      const onStep = jest.fn();
      const onPressEnter = jest.fn();
      const onParentKeyDown = jest.fn();
      const { getByRole } = render(
        <div onKeyDown={onParentKeyDown}>
          <InputNumber {...props} onChange={onChange} onStep={onStep} onPressEnter={onPressEnter} />
        </div>,
      );
      return {
        up: getByRole('button', { name: 'Increase Value' }),
        down: getByRole('button', { name: 'Decrease Value' }),
        input: getByRole('spinbutton'),
        onChange,
        onStep,
        onPressEnter,
        onParentKeyDown,
      };
    }

    it('steps once per press and keeps activation keys on the focused handler', () => {
      const { up, down, input, onChange, onStep, onPressEnter, onParentKeyDown } = renderHandlers({
        defaultValue: 10,
      });

      for (const [button, key] of [
        [up, 'Enter'],
        [down, ' '],
      ] as const) {
        expect(button.tabIndex).toBe(0);
        act(() => button.focus());
        expect(fireEvent.keyDown(button, { key })).toBe(false);
        expect(button).toHaveFocus();
        expect(fireEvent.keyDown(document.activeElement, { key, repeat: true })).toBe(false);
        fireEvent.keyUp(button, { key });
      }
      expect(onChange.mock.calls).toEqual([[11], [10]]);
      expect(onStep.mock.calls).toEqual([
        [11, { offset: 1, type: 'up', emitter: 'handler' }],
        [10, { offset: 1, type: 'down', emitter: 'handler' }],
      ]);
      expect(onPressEnter).not.toHaveBeenCalled();
      expect(onParentKeyDown).not.toHaveBeenCalled();

      fireEvent.keyDown(down, { key: 'ArrowUp' });
      fireEvent.keyDown(down, { key: 'ArrowDown' });
      expect(onStep).toHaveBeenCalledTimes(2);
      expect(fireEvent.keyDown(down, { key: 'Tab' })).toBe(true);
      expect(onParentKeyDown).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(input, { key: 'Enter' });
      expect(onPressEnter).toHaveBeenCalledTimes(1);
    });

    it('uses the current Shift modifier and updates tab stops at the limits', () => {
      const { up, down, onStep, onPressEnter } = renderHandlers({
        mode: 'spinner',
        defaultValue: 0,
        min: 0,
        max: 10,
      });
      expect(down.tabIndex).toBe(-1);
      fireEvent.keyDown(down, { key: 'Enter' });
      fireEvent.keyDown(up, { key: ' ', shiftKey: true });
      expect(up.tabIndex).toBe(-1);
      expect(down.tabIndex).toBe(0);
      fireEvent.keyDown(up, { key: ' ' });
      fireEvent.keyDown(down, { key: 'Enter' });
      expect(up.tabIndex).toBe(0);
      expect(onPressEnter).not.toHaveBeenCalled();
      expect(onStep.mock.calls).toEqual([
        [10, { offset: '10', type: 'up', emitter: 'handler' }],
        [9, { offset: 1, type: 'down', emitter: 'handler' }],
      ]);
    });

    it.each([{ disabled: true }, { readOnly: true }, { keyboard: false }])(
      'skips tab stops and ignores activation with %p',
      (props) => {
        const { up, down, onChange, onStep, onPressEnter } = renderHandlers(props);
        for (const button of [up, down]) {
          expect(button.tabIndex).toBe(-1);
          expect(button).toHaveAttribute('aria-disabled', String(props.keyboard !== false));
          fireEvent.keyDown(button, { key: 'Enter' });
          fireEvent.keyDown(button, { key: ' ' });
        }
        expect(onPressEnter).not.toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
        expect(onStep).not.toHaveBeenCalled();
      },
    );

    it('keeps mouse stepping and lets arrow keys bubble with keyboard disabled', () => {
      const { up, onChange, onParentKeyDown } = renderHandlers({ keyboard: false });
      fireEvent.keyDown(up, { key: 'ArrowUp' });
      expect(onParentKeyDown).toHaveBeenCalledTimes(1);
      expect(onChange).not.toHaveBeenCalled();
      fireEvent.mouseDown(up);
      fireEvent.mouseUp(up);
      expect(onChange).toHaveBeenCalledWith(1);
    });
  });

  describe('empty input', () => {
    testInputNumber('up button', {}, '.rc-input-number-action-up', 1, 'up', 'handler');

    testInputNumber('down button', {}, '.rc-input-number-action-down', -1, 'down', 'handler');
  });

  describe('empty with min & max', () => {
    testInputNumber(
      'up button',
      { min: 6, max: 10 },
      '.rc-input-number-action-up',
      6,
      'up',
      'handler',
    );

    testInputNumber(
      'down button',
      { min: 6, max: 10 },
      '.rc-input-number-action-down',
      6,
      'down',
      'handler',
    );
  });

  describe('null with min & max', () => {
    testInputNumber(
      'up button',
      { value: null, min: 6, max: 10 },
      '.rc-input-number-action-up',
      6,
      'up',
      'handler',
    );

    testInputNumber(
      'down button',
      { value: null, min: 6, max: 10 },
      '.rc-input-number-action-down',
      6,
      'down',
      'handler',
    );
  });

  describe('disabled', () => {
    it('none', () => {
      const { container } = render(<InputNumber value={5} min={3} max={9} />);
      expect(container.querySelector('.rc-input-number-action-up-disabled')).toBeFalsy();
      expect(container.querySelector('.rc-input-number-action-down-disabled')).toBeFalsy();
    });

    it('min', () => {
      const { container } = render(<InputNumber value={3} min={3} max={9} />);
      expect(container.querySelector('.rc-input-number-action-down-disabled')).toBeTruthy();
    });

    it('max', () => {
      const { container } = render(<InputNumber value={9} min={3} max={9} />);
      expect(container.querySelector('.rc-input-number-action-up-disabled')).toBeTruthy();
    });
  });

  describe('safe integer', () => {
    it('back to max safe when BigInt not support', () => {
      supportBigInt.mockImplementation(() => false);

      const onChange = jest.fn();
      const { container } = render(<InputNumber defaultValue={1e24} onChange={onChange} />);
      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
      expect(onChange).toHaveBeenCalledWith(Number.MAX_SAFE_INTEGER);

      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-down'));
      expect(onChange).toHaveBeenCalledWith(Number.MAX_SAFE_INTEGER - 1);

      supportBigInt.mockRestore();
    });

    it('back to min safe when BigInt not support', () => {
      supportBigInt.mockImplementation(() => false);

      const onChange = jest.fn();
      const { container } = render(<InputNumber defaultValue={-1e25} onChange={onChange} />);
      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-down'));
      expect(onChange).toHaveBeenCalledWith(Number.MIN_SAFE_INTEGER);

      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
      expect(onChange).toHaveBeenCalledWith(Number.MIN_SAFE_INTEGER + 1);

      supportBigInt.mockRestore();
    });

    it('no limit max safe when BigInt support', () => {
      const onChange = jest.fn();
      const { container } = render(
        <InputNumber stringMode defaultValue={1e24} onChange={onChange} />,
      );
      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
      expect(onChange).toHaveBeenCalledWith('999999999999999983222785');
    });

    it('no limit min safe when BigInt support', () => {
      const onChange = jest.fn();
      const { container } = render(
        <InputNumber stringMode defaultValue={-1e25} onChange={onChange} />,
      );
      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-down'));
      expect(onChange).toHaveBeenCalledWith('-10000000000000000905969665');
    });
  });

  it('focus input when click up/down button', async () => {
    jest.useFakeTimers();

    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const { container } = render(<InputNumber onFocus={onFocus} onBlur={onBlur} />);

    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(100);
    });
    expect(document.activeElement).toBe(container.querySelector('input'));

    // jsdom not trigger onFocus with `.focus()`, let's trigger it manually
    fireEvent.focus(document.querySelector('input'));
    expect(container.querySelector('.rc-input-number-focused')).toBeTruthy();
    expect(onFocus).toHaveBeenCalled();

    fireEvent.blur(container.querySelector('input'));
    expect(onBlur).toHaveBeenCalled();
    expect(container.querySelector('.rc-input-number-focused')).toBeFalsy();

    jest.useRealTimers();
  });

  it('does not retain a Shift click while disabled after re-enabling', () => {
    const onStep = jest.fn();
    const { container, rerender } = render(
      <InputNumber disabled defaultValue={0} onStep={onStep} />,
    );

    fireEvent.mouseDown(container.querySelector('.rc-input-number'), { shiftKey: true });
    fireEvent.keyUp(document.body, { key: 'Shift' });
    rerender(<InputNumber defaultValue={0} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');
    fireEvent.mouseDown(up);
    fireEvent.mouseUp(up);
    expect(onStep).toHaveBeenCalledWith(1, expect.objectContaining({ offset: 1 }));
  });

  it('ignores a disabled Shift click before programmatic focus and wheel input', () => {
    const onStep = jest.fn();
    const props = { defaultValue: 0, changeOnWheel: true, onStep };
    const { container, rerender } = render(<InputNumber {...props} disabled />);

    fireEvent.mouseDown(container.querySelector('.rc-input-number'), { shiftKey: true });
    fireEvent.keyUp(document.body, { key: 'Shift' });
    rerender(<InputNumber {...props} />);

    const input = container.querySelector('input');
    act(() => input.focus());
    fireEvent.wheel(input, { deltaY: -100 });
    expect(onStep).toHaveBeenCalledWith(1, expect.objectContaining({ emitter: 'wheel' }));
  });

  it('uses Shift held before focus and follows modifier changes during a hold', () => {
    jest.useFakeTimers();
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={0} onStep={onStep} />);
    const input = container.querySelector('input');
    const button = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseDown(button, { shiftKey: true });
    expect(onStep).toHaveBeenLastCalledWith(10, expect.objectContaining({ emitter: 'handler' }));

    fireEvent.keyUp(input, { key: 'Control', shiftKey: true });
    act(() => {
      jest.advanceTimersByTime(600);
    });
    expect(onStep).toHaveBeenLastCalledWith(20, expect.anything());

    fireEvent.keyUp(input, { key: 'Shift', shiftKey: false });
    act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(onStep).toHaveBeenLastCalledWith(21, expect.anything());
    fireEvent.mouseUp(button);
  });

  it('click down button with pressing shift key', () => {
    const onChange = jest.fn();
    const onStep = jest.fn();
    const { container } = render(
      <InputNumber onChange={onChange} onStep={onStep} step={0.01} value={1.2} />,
    );
    fireEvent.keyDown(container.querySelector('input'), {
      shiftKey: true,
      which: KeyCode.DOWN,
      key: 'ArrowDown',
      code: 'ArrowDown',
      keyCode: KeyCode.DOWN,
    });

    expect(onChange).toHaveBeenCalledWith(1.1);
    expect(onStep).toHaveBeenCalledWith(1.1, { offset: '0.1', type: 'down', emitter: 'keyboard' });
  });

  it('click up button with pressing shift key', () => {
    const onChange = jest.fn();
    const onStep = jest.fn();
    const { container } = render(
      <InputNumber onChange={onChange} onStep={onStep} step={0.01} value={1.2} />,
    );

    fireEvent.keyDown(container.querySelector('input'), {
      shiftKey: true,
      which: KeyCode.UP,
      key: 'ArrowUp',
      code: 'ArrowUp',
      keyCode: KeyCode.UP,
    });
    expect(onChange).toHaveBeenCalledWith(1.3);
    expect(onStep).toHaveBeenCalledWith(1.3, { offset: '0.1', type: 'up', emitter: 'keyboard' });
  });
});
