import { KeyCode } from '@rc-component/util';
import React from 'react';
import InputNumber from '../src';
import { fireEvent, render } from './util/wrapper';

describe('InputNumber.Formatter', () => {
  it('formatter on default', () => {
    const { container } = render(
      <InputNumber step={1} value={5} formatter={(num) => `$ ${num}`} />,
    );
    const input = container.querySelector('input');
    expect(input.value).toEqual('$ 5');
  });

  it('formatter on mousedown', () => {
    const { container } = render(<InputNumber defaultValue={5} formatter={(num) => `$ ${num}`} />);
    const input = container.querySelector('input');
    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
    expect(input.value).toEqual('$ 6');

    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-down'));
    expect(input.value).toEqual('$ 5');
  });

  it('formatter on keydown', () => {
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber defaultValue={5} onChange={onChange} formatter={(num) => `$ ${num} ¥`} />,
    );

    const input = container.querySelector('input');
    fireEvent.focus(input);
    fireEvent.keyDown(input, {
      which: KeyCode.UP,
      key: 'ArrowUp',
      code: 'ArrowUp',
      keyCode: KeyCode.UP,
    });

    expect(input.value).toEqual('$ 6 ¥');
    expect(onChange).toHaveBeenCalledWith(6);

    fireEvent.keyDown(input, {
      which: KeyCode.DOWN,
      key: 'ArrowDown',
      code: 'ArrowDown',
      keyCode: KeyCode.DOWN,
    });
    expect(input.value).toEqual('$ 5 ¥');
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it('formatter on direct input', () => {
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber defaultValue={5} formatter={(num) => `$ ${num}`} onChange={onChange} />,
    );
    const input = container.querySelector('input');
    fireEvent.focus(input);

    fireEvent.change(input, { target: { value: '100' } });
    expect(input.value).toEqual('$ 100');
    expect(onChange).toHaveBeenCalledWith(100);
  });

  it('formatter and parser', () => {
    const onChange = jest.fn();
    const { container } = render(
      <InputNumber
        defaultValue={5}
        formatter={(num) => `$ ${num} boeing 737`}
        parser={(num) => num.toString().split(' ')[1]}
        onChange={onChange}
      />,
    );
    const input = container.querySelector('input');
    fireEvent.focus(input);
    fireEvent.keyDown(input, {
      which: KeyCode.UP,
      key: 'ArrowUp',
      code: 'ArrowUp',
      keyCode: KeyCode.UP,
    });
    expect(input.value).toEqual('$ 6 boeing 737');
    expect(onChange).toHaveBeenLastCalledWith(6);

    fireEvent.keyDown(input, {
      which: KeyCode.DOWN,
      key: 'ArrowDown',
      code: 'ArrowDown',
      keyCode: KeyCode.DOWN,
    });

    expect(input.value).toEqual('$ 5 boeing 737');
    expect(onChange).toHaveBeenLastCalledWith(5);

    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'), {
      which: KeyCode.DOWN,
    });
    expect(input.value).toEqual('$ 6 boeing 737');
    expect(onChange).toHaveBeenLastCalledWith(6);
  });

  it('control not block user input', async () => {
    let numValue;
    const Demo = () => {
      const [value, setValue] = React.useState<number>(null);

      return (
        <InputNumber<number>
          value={value}
          onChange={setValue}
          formatter={(num, info) => {
            if (info.userTyping) {
              return info.input;
            }

            return String(num);
          }}
          parser={(num) => {
            numValue = num;
            return Number(num);
          }}
        />
      );
    };

    const { container } = render(<Demo />);
    const input = container.querySelector('input');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '-' } });
    fireEvent.change(input, { target: { value: '-0' } });

    expect(numValue).toEqual('-0');

    fireEvent.blur(input);
    expect(input.value).toEqual('0');
  });

  it('in strictMode render correct defaultValue ', () => {
    const Demo = () => {
      return (
        <React.StrictMode>
          <div>
            <InputNumber defaultValue={5} formatter={(num) => `$ ${num}`} />
          </div>
        </React.StrictMode>
      );
    };
    const { container } = render(<Demo />);
    const input = container.querySelector('input');
    expect(input.value).toEqual('$ 5');

    fireEvent.change(input, { target: { value: 3 } });
    expect(input.value).toEqual('$ 3');
  });

  it('formatter info should be correct', () => {
    const formatter = jest.fn();
    const { container } = render(<InputNumber formatter={formatter} />);

    formatter.mockReset();

    fireEvent.change(container.querySelector('input'), { target: { value: '1' } });
    expect(formatter).toHaveBeenCalledTimes(1);
    expect(formatter).toHaveBeenCalledWith('1', { userTyping: true, input: '1' });
  });

  // https://github.com/react-component/input-number/issues/320
  describe('with precision', () => {
    const formatter = (num: string | number) =>
      `${num}`.replace(/^(-?\d+)/, (integer) => integer.replace(/\B(?=(\d{3})+$)/g, ','));
    const parser = (str: string) => str.replace(/,/g, '');

    it.each([
      [100000, '100,000.00'],
      [-1234.5, '-1,234.50'],
      [1.239, '1.24'],
      ['9007199254740993.1', '9,007,199,254,740,993.10'],
    ])('formats %s with fixed decimals', (value, expected) => {
      const { container } = render(
        <InputNumber<string | number> value={value} precision={2} formatter={formatter} />,
      );
      expect(container.querySelector('input').value).toEqual(expected);
    });

    it('passes a dot separated value to formatter', () => {
      const formatterFn = jest.fn((num) => `${num}`);
      render(
        <InputNumber value={1.5} precision={2} decimalSeparator="," formatter={formatterFn} />,
      );
      expect(formatterFn).toHaveBeenLastCalledWith('1.50', { userTyping: false, input: '' });
    });

    it('keeps an empty value empty', () => {
      const { container } = render(<InputNumber precision={2} formatter={formatter} />);
      expect(container.querySelector('input').value).toEqual('');
    });

    it('does not derive precision from step', () => {
      const { container } = render(<InputNumber value={1} step={0.01} formatter={formatter} />);
      expect(container.querySelector('input').value).toEqual('1');
    });

    it.each([
      ['uncontrolled', false],
      ['controlled', true],
    ])('does not pad while typing but pads on blur: %s', (_, controlled) => {
      const onChange = jest.fn();
      const Demo = () => {
        const [value, setValue] = React.useState<string | number>(null);
        return (
          <InputNumber<string | number>
            {...(controlled ? { value } : {})}
            precision={2}
            formatter={formatter}
            parser={parser}
            onChange={(next) => {
              onChange(next);
              setValue(next);
            }}
          />
        );
      };

      const { container } = render(<Demo />);
      const input = container.querySelector('input');
      fireEvent.focus(input);

      fireEvent.keyDown(input, { key: '4' });
      fireEvent.change(input, { target: { value: '1234' } });
      fireEvent.keyUp(input, { key: '4' });
      expect(input.value).toEqual('1,234');

      fireEvent.blur(input);
      expect(input.value).toEqual('1,234.00');
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenLastCalledWith(1234);
    });

    it.each([
      ['uncontrolled', false],
      ['controlled', true],
    ])('keeps typed decimals when formatter reference changes: %s', (_, controlled) => {
      const Demo = () => {
        const [value, setValue] = React.useState<string | number>(null);
        const [, update] = React.useState({});
        return (
          <>
            <InputNumber<string | number>
              {...(controlled ? { value } : {})}
              precision={2}
              formatter={(num) => formatter(num)}
              parser={parser}
              onChange={setValue}
            />
            <button type="button" onClick={() => update({})} />
          </>
        );
      };

      const { container } = render(<Demo />);
      const input = container.querySelector('input');
      const rerender = () => fireEvent.click(container.querySelector('button'));

      fireEvent.focus(input);
      fireEvent.keyDown(input, { key: '4' });
      fireEvent.change(input, { target: { value: '1.234' } });
      expect(input.value).toEqual('1.234');
      fireEvent.keyUp(input, { key: '4' });
      rerender();
      expect(input.value).toEqual('1.234');

      fireEvent.blur(input);
      expect(input.value).toEqual('1.23');
      rerender();
      expect(input.value).toEqual('1.23');

      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
      expect(input.value).toEqual('2.23');
      fireEvent.change(input, { target: { value: '5' } });
      fireEvent.keyDown(input, { which: KeyCode.ENTER, keyCode: KeyCode.ENTER, key: 'Enter' });
      rerender();
      expect(input.value).toEqual('5.00');
    });

    it('keeps typed decimals when the controlled value is updated after key up', () => {
      const onChange = jest.fn();
      const renderInput = (value: string | number) => (
        <InputNumber<string | number>
          value={value}
          precision={2}
          formatter={formatter}
          parser={parser}
          onChange={onChange}
        />
      );
      const { container, rerender } = render(renderInput(1));
      const input = container.querySelector('input');

      fireEvent.focus(input);
      fireEvent.keyDown(input, { key: '4' });
      fireEvent.change(input, { target: { value: '1.234' } });
      fireEvent.keyUp(input, { key: '4' });
      expect(onChange).toHaveBeenLastCalledWith(1.234);
      rerender(renderInput(1.234));
      expect(input.value).toEqual('1.234');

      // Not the typed value, so format it
      rerender(renderInput(5));
      expect(input.value).toEqual('5.00');

      fireEvent.change(input, { target: { value: '6.789' } });
      rerender(renderInput(6.789));
      expect(input.value).toEqual('6.789');
      fireEvent.blur(input);
      expect(input.value).toEqual('6.79');
    });

    it('pads after step when the new value equals the typed one', () => {
      const renderInput = (value: string | number) => (
        <InputNumber<string | number>
          value={value}
          precision={2}
          formatter={formatter}
          parser={parser}
        />
      );
      const { container, rerender } = render(renderInput(1));
      const input = container.querySelector('input');

      fireEvent.change(input, { target: { value: '2' } });
      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
      rerender(renderInput(2));
      expect(input.value).toEqual('2.00');
    });

    it('is not typing after blur without changeOnBlur', () => {
      const formatterFn = jest.fn((num) => `${num}`);
      const renderInput = (nextFormatter: typeof formatterFn) => (
        <InputNumber changeOnBlur={false} formatter={nextFormatter} />
      );
      const { container, rerender } = render(renderInput(jest.fn((num) => `${num}`)));
      const input = container.querySelector('input');

      fireEvent.focus(input);
      fireEvent.change(input, { target: { value: '2' } });
      fireEvent.blur(input);
      rerender(renderInput(formatterFn));
      expect(formatterFn).toHaveBeenLastCalledWith('2', { userTyping: false, input: '2' });
    });

    it('pads after step and updates when precision changes', () => {
      const { container, rerender } = render(
        <InputNumber defaultValue={999} precision={2} formatter={formatter} parser={parser} />,
      );
      const input = container.querySelector('input');
      fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
      expect(input.value).toEqual('1,000.00');

      rerender(
        <InputNumber defaultValue={999} precision={0} formatter={formatter} parser={parser} />,
      );
      expect(input.value).toEqual('1,000');
    });
  });

  describe('dynamic formatter', () => {
    it('uncontrolled', () => {
      const { container, rerender } = render(
        <InputNumber defaultValue={93} formatter={(val) => `$${val}`} />,
      );

      expect(container.querySelector<HTMLInputElement>('.rc-input-number-input').value).toEqual(
        '$93',
      );

      rerender(<InputNumber defaultValue={93} formatter={(val) => `*${val}`} />);
      expect(container.querySelector<HTMLInputElement>('.rc-input-number-input').value).toEqual(
        '*93',
      );
    });

    it('controlled', () => {
      const { container, rerender } = render(
        <InputNumber value={510} formatter={(val) => `$${val}`} />,
      );

      expect(container.querySelector<HTMLInputElement>('.rc-input-number-input').value).toEqual(
        '$510',
      );

      rerender(<InputNumber value={510} formatter={(val) => `*${val}`} />);
      expect(container.querySelector<HTMLInputElement>('.rc-input-number-input').value).toEqual(
        '*510',
      );
    });
  });
});
