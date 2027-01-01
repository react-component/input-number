import { KeyCode } from '@rc-component/util';
import InputNumber from '../src';
import { fireEvent, render } from './util/wrapper';

describe('InputNumber.Wheel', () => {
  it('wheel up', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);
    fireEvent.focus(container.firstChild);
    fireEvent.wheel(container.querySelector('input'), { deltaY: -100 });
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('leaves Ctrl+wheel available for browser zoom', () => {
    const onChange = jest.fn();
    const onStep = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} onStep={onStep} changeOnWheel />);
    const input = container.querySelector('input');

    fireEvent.focus(container.firstChild);
    const zoom = new WheelEvent('wheel', { ctrlKey: true, deltaY: -100, cancelable: true });
    fireEvent(input, zoom);
    expect(zoom.defaultPrevented).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(onStep).not.toHaveBeenCalled();

    const wheel = new WheelEvent('wheel', { deltaY: -100, cancelable: true });
    fireEvent(input, wheel);
    expect(wheel.defaultPrevented).toBe(true);
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('does not count zoom deltas towards a wheel step', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);
    const input = container.querySelector('input');

    fireEvent.focus(container.firstChild);
    fireEvent.wheel(input, { ctrlKey: true, deltaY: -60 });
    fireEvent.wheel(input, { deltaY: -40 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('wheel up with pressing shift key', () => {
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber onChange={onChange} step={0.01} value={1.2} changeOnWheel />,
    );
    fireEvent.focus(container.firstChild);
    fireEvent.keyDown(container.querySelector('input'), {
      which: KeyCode.SHIFT,
      key: 'Shift',
      keyCode: KeyCode.SHIFT,
      shiftKey: true,
    });
    fireEvent.wheel(container.querySelector('input'), { deltaY: -100 });
    expect(onChange).toHaveBeenCalledWith(1.3);
  });

  it('wheel down', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);
    fireEvent.focus(container.firstChild);
    fireEvent.wheel(container.querySelector('input'), { deltaY: 100 });
    expect(onChange).toHaveBeenCalledWith(-1);
  });

  it('wheel down with pressing shift key', () => {
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber onChange={onChange} step={0.01} value={1.2} changeOnWheel />,
    );
    fireEvent.focus(container.firstChild);
    fireEvent.keyDown(container.querySelector('input'), {
      which: KeyCode.SHIFT,
      key: 'Shift',
      keyCode: KeyCode.SHIFT,
      shiftKey: true,
    });
    fireEvent.wheel(container.querySelector('input'), { deltaY: 100 });
    expect(onChange).toHaveBeenCalledWith(1.1);
  });

  it('disabled wheel', () => {
    const onChange = jest.fn();
    const { container, rerender } = render(<InputNumber onChange={onChange} />);
    fireEvent.focus(container.firstChild);

    fireEvent.wheel(container.querySelector('input'), { deltaY: -100 });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.wheel(container.querySelector('input'), { deltaY: 100 });
    expect(onChange).not.toHaveBeenCalled();

    rerender(<InputNumber onChange={onChange} changeOnWheel />);
    fireEvent.focus(container.firstChild);

    fireEvent.wheel(container.querySelector('input'), { deltaY: 100 });
    expect(onChange).toHaveBeenCalledWith(-1);
  });

  it('lets a read-only input scroll without accumulating steps', () => {
    const onChange = jest.fn();
    const field = (readOnly: boolean) => (
      <InputNumber changeOnWheel readOnly={readOnly} onChange={onChange} />
    );
    const { container, rerender } = render(field(false));
    const input = container.querySelector('input');
    fireEvent.focus(input);
    fireEvent.wheel(input, { deltaY: -50 });

    rerender(field(true));
    expect(fireEvent.wheel(input, { deltaY: -100 })).toBe(true);
    expect(onChange).not.toHaveBeenCalled();

    rerender(field(false));
    expect(fireEvent.wheel(input, { deltaY: -50 })).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.wheel(input, { deltaY: -50 });
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('wheel is limited to range', () => {
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber onChange={onChange} min={-3} max={3} changeOnWheel />,
    );
    fireEvent.focus(container.firstChild);
    fireEvent.keyDown(container.querySelector('input'), {
      which: KeyCode.SHIFT,
      key: 'Shift',
      keyCode: KeyCode.SHIFT,
      shiftKey: true,
    });
    fireEvent.wheel(container.querySelector('input'), { deltaY: -100 });
    expect(onChange).toHaveBeenCalledWith(3);
    fireEvent.wheel(container.querySelector('input'), { deltaY: 100 });
    expect(onChange).toHaveBeenCalledWith(-3);
  });

  it('accumulates high precision wheel delta', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);
    const input = container.querySelector('input');

    fireEvent.focus(container.firstChild);

    for (let i = 0; i < 19; i += 1) {
      fireEvent.wheel(input, { deltaY: -5 });
    }
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.wheel(input, { deltaY: -5 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('preserves remaining wheel delta after stepping', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);
    const input = container.querySelector('input');

    fireEvent.focus(container.firstChild);
    fireEvent.wheel(input, { deltaY: -130 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(1);

    fireEvent.wheel(input, { deltaY: -69 });
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.wheel(input, { deltaY: -1 });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(2);
  });

  it('supports line mode wheel delta', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);

    fireEvent.focus(container.firstChild);
    fireEvent.wheel(container.querySelector('input'), { deltaMode: 1, deltaY: -3 });

    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('supports page mode wheel delta', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);

    fireEvent.focus(container.firstChild);
    fireEvent.wheel(container.querySelector('input'), { deltaMode: 2, deltaY: -1 });

    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('ignores empty wheel delta', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);

    fireEvent.focus(container.firstChild);
    fireEvent.wheel(container.querySelector('input'), { deltaY: 0 });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('resets accumulated wheel delta when direction changes', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} changeOnWheel />);
    const input = container.querySelector('input');

    fireEvent.focus(container.firstChild);
    fireEvent.wheel(input, { deltaY: -50 });
    fireEvent.wheel(input, { deltaY: 50 });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.wheel(input, { deltaY: 50 });
    expect(onChange).toHaveBeenCalledWith(-1);
  });
});
