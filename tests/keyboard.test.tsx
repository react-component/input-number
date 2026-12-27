import { KeyCode } from '@rc-component/util';
import React from 'react';
import InputNumber, { type InputNumberRef } from '../src';
import { act, fireEvent, render } from './util/wrapper';

describe('InputNumber.Keyboard', () => {
  it('up', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} />);
    fireEvent.keyDown(container.querySelector('input'), {
      which: KeyCode.UP,
      key: 'ArrowUp',
      keyCode: KeyCode.UP,
    });
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('leaves arrow keys to a suffix select', () => {
    const onChange = jest.fn();
    const onStep = jest.fn();
    const { getByRole } = render(
      <InputNumber
        defaultValue={10}
        onChange={onChange}
        onStep={onStep}
        suffix={
          <select>
            <option>kg</option>
            <option>lb</option>
          </select>
        }
      />,
    );
    const select = getByRole('combobox');

    act(() => select.focus());
    expect(fireEvent.keyDown(select, { key: 'ArrowDown' })).toBe(true);
    expect(document.activeElement).toBe(select);
    expect(onChange).not.toHaveBeenCalled();
    expect(onStep).not.toHaveBeenCalled();
  });

  it('does not submit the number when pressing Enter on a prefix button', () => {
    const onPressEnter = jest.fn();
    const { getByRole } = render(
      <InputNumber prefix={<button type="button">Unit</button>} onPressEnter={onPressEnter} />,
    );

    fireEvent.keyDown(getByRole('button', { name: 'Unit' }), { key: 'Enter' });
    expect(onPressEnter).not.toHaveBeenCalled();
  });

  it('up with pressing shift key', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} step={0.01} value={1.2} />);
    fireEvent.keyDown(container.querySelector('input'), {
      which: KeyCode.UP,
      key: 'ArrowUp',
      keyCode: KeyCode.UP,
      shiftKey: true,
    });
    expect(onChange).toHaveBeenCalledWith(1.3);
  });

  it('down', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} />);
    fireEvent.keyDown(container.querySelector('input'), {
      which: KeyCode.DOWN,
      key: 'ArrowDown',
      keyCode: KeyCode.DOWN,
    });
    expect(onChange).toHaveBeenCalledWith(-1);
  });

  it('down with pressing shift key', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber onChange={onChange} step={0.01} value={1.2} />);
    fireEvent.keyDown(container.querySelector('input'), {
      which: KeyCode.DOWN,
      key: 'ArrowDown',
      keyCode: KeyCode.DOWN,
      shiftKey: true,
    });
    expect(onChange).toHaveBeenCalledWith(1.1);
  });

  // shift + 10, ctrl + 0.1 test case removed

  it('uses the regular step after Shift is released outside the input', () => {
    const onChange = jest.fn();
    const onStep = jest.fn();
    const { container } = render(
      <>
        <button type="button">Previous field</button>
        <InputNumber defaultValue={10} onChange={onChange} onStep={onStep} />
      </>,
    );
    const input = container.querySelector('input');
    const previous = container.querySelector('button');
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'Tab', shiftKey: true });
    fireEvent.blur(input, { relatedTarget: previous });
    fireEvent.keyUp(previous, { key: 'Shift' });

    fireEvent.mouseDown(up);
    fireEvent.mouseUp(up);
    fireEvent.click(up);

    expect(onChange).toHaveBeenCalledWith(11);
    expect(onStep).toHaveBeenCalledWith(11, { offset: 1, type: 'up', emitter: 'handler' });
  });

  it('reports the original Shift offset when onChange blurs the input', () => {
    const ref = React.createRef<InputNumberRef>();
    const onStep = jest.fn();
    const onBlur = jest.fn();
    const { container } = render(
      <InputNumber
        ref={ref}
        autoFocus
        defaultValue={10}
        changeOnBlur={false}
        onChange={() => ref.current.blur()}
        onBlur={onBlur}
        onStep={onStep}
      />,
    );

    fireEvent.keyDown(container.querySelector('input'), { key: 'ArrowUp', shiftKey: true });

    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onStep).toHaveBeenCalledWith(20, { offset: '10', type: 'up', emitter: 'keyboard' });
  });

  it('disabled keyboard', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber keyboard={false} onChange={onChange} />);

    fireEvent.keyDown(container.querySelector('input'), { which: KeyCode.UP, key: 'ArrowUp' });
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.keyDown(container.querySelector('input'), { which: KeyCode.DOWN, key: 'ArrowDown' });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('enter to trigger onChange with precision', () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber precision={0} onChange={onChange} />);
    const input = container.querySelector('input');
    fireEvent.change(input, { target: { value: '2.3333' } });
    expect(onChange).toHaveBeenCalledWith(2.3333);
    onChange.mockReset();

    fireEvent.keyDown(input, { which: KeyCode.ENTER, key: 'Enter', keyCode: KeyCode.ENTER });
    expect(onChange).toHaveBeenCalledWith(2);
  });
});
