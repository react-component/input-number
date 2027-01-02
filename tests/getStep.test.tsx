import InputNumber from '../src';
import { act, fireEvent, render } from './util/wrapper';

describe('InputNumber.getStep', () => {
  it('crosses a price band in both directions and reports the resolved offset', () => {
    const onStep = jest.fn();
    const { container } = render(
      <InputNumber<number>
        defaultValue={99}
        getStep={(value, { type }) => {
          const current = Number(value);
          const above = current > 100 || (current === 100 && type === 'up');
          return above ? 5 : 1;
        }}
        onStep={onStep}
      />,
    );

    const input = container.querySelector('input');
    ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown'].forEach((key) =>
      fireEvent.keyDown(input, { key }),
    );
    expect(onStep.mock.calls).toEqual([
      [100, { offset: 1, type: 'up', emitter: 'keyboard' }],
      [105, { offset: 5, type: 'up', emitter: 'keyboard' }],
      [100, { offset: 5, type: 'down', emitter: 'keyboard' }],
      [99, { offset: 1, type: 'down', emitter: 'keyboard' }],
    ]);
    expect(input.value).toBe('99');
  });

  it('resolves each repeat using the latest value', () => {
    jest.useFakeTimers();
    try {
      const onChange = jest.fn();
      const { container } = render(
        <InputNumber<number>
          defaultValue={9}
          getStep={(value) => (Number(value) < 10 ? 1 : 3)}
          onChange={onChange}
        />,
      );
      const up = container.querySelector('.rc-input-number-action-up');
      fireEvent.mouseDown(up);
      act(() => {
        jest.advanceTimersByTime(600);
      });
      fireEvent.mouseUp(up);
      expect(onChange.mock.calls.slice(0, 2)).toEqual([[10], [13]]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('passes a string in stringMode even with a numeric defaultValue', () => {
    const { container } = render(
      <InputNumber<number>
        stringMode
        defaultValue={9}
        getStep={(value) => (typeof value === 'string' && value.endsWith('9') ? '0.1' : 1)}
      />,
    );
    const input = container.querySelector('input');
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input.value).toBe('9.1');
  });

  it('uses the exact string value on wheel steps and clamps the result', () => {
    const getStep = jest.fn(() => '0.000000000000000003');
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber
        changeOnWheel
        stringMode
        defaultValue="0.000000000000000001"
        max="0.000000000000000003"
        getStep={getStep}
        onChange={onChange}
      />,
    );
    fireEvent.focus(container.firstChild);
    const input = container.querySelector('input');
    fireEvent.wheel(input, { deltaY: -100 });
    expect(getStep).toHaveBeenCalledWith('0.000000000000000001', { type: 'up', emitter: 'wheel' });
    expect(onChange).toHaveBeenCalledWith('0.000000000000000003');
    fireEvent.wheel(input, { deltaY: -100 });
    expect(getStep).toHaveBeenCalledTimes(1);
  });

  it('keeps the configured step on the native input and as a fallback', () => {
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber step={2} value={8} getStep={() => undefined} onChange={onChange} />,
    );
    const input = container.querySelector('input');
    expect(input.step).toBe('2');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenCalledWith(6);
    expect(input.value).toBe('8');
  });

  it.each(['1.00', '1e-7', 1e21])('scales a resolved step %s with Shift', (increment) => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber getStep={() => increment} onChange={onChange} />);
    fireEvent.keyDown(container.querySelector('input'), { key: 'ArrowUp', shiftKey: true });
    expect(onChange).toHaveBeenCalledWith(Number(increment) * 10);
  });

  it('applies Shift after resolving the step and passes null for an empty input', () => {
    const getStep = jest.fn(() => 0.25);
    const onChange = jest.fn();
    const { container } = render(<InputNumber getStep={getStep} onChange={onChange} />);
    expect(getStep).not.toHaveBeenCalled();
    fireEvent.keyDown(container.querySelector('input'), { key: 'ArrowUp', shiftKey: true });
    expect(getStep).toHaveBeenCalledWith(null, { type: 'up', emitter: 'keyboard' });
    expect(onChange).toHaveBeenCalledWith(2.5);
  });
});
