import InputNumber from '../src';
import { act, fireEvent, render, waitFor } from './util/wrapper';

// Jest will mass of advanceTimersByTime if other test case not use fakeTimer.
// Let's create a pure file here for test.

describe('InputNumber.LongPress', () => {
  beforeAll(() => {
    jest.useFakeTimers();
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  it.each([1, 2])('stops when onStep unmounts the input on step %i', (stopAt) => {
    const onStep = jest.fn();
    const { container, unmount } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    onStep.mockImplementation(() => {
      if (onStep.mock.calls.length === stopAt) {
        unmount();
      }
    });

    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(1600);
    });
    expect(onStep).toHaveBeenCalledTimes(stopAt);
  });

  it.each([1, 2])('keeps a primary press active after releasing button %i', (button) => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');
    fireEvent.mouseDown(up, { button: 0, buttons: 1 });
    fireEvent.mouseDown(up, { button });
    fireEvent.mouseUp(up, { button, buttons: 1 });
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(2);
    fireEvent.mouseUp(up, { button: 0 });
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(onStep).toHaveBeenCalledTimes(2);
  });

  it('stops on context menu even when Safari omits mouseup', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseDown(up, { button: 0, buttons: 1 });
    fireEvent.mouseDown(up, { button: 2, buttons: 3 });
    expect(fireEvent.contextMenu(up, { button: 2, buttons: 3 })).toBe(true);
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(onStep).toHaveBeenCalledTimes(1);

    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(3);
    fireEvent.mouseUp(up);
  });

  it('stops repeating when a context menu opens during a long press', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(1050);
    });
    expect(onStep).toHaveBeenCalledTimes(4);

    fireEvent.contextMenu(up, { button: 2, buttons: 3 });
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(onStep).toHaveBeenCalledTimes(4);
  });

  it('keeps repeating when a parent prevents the context menu', () => {
    const onStep = jest.fn();
    const { container } = render(
      <div onContextMenu={(event) => event.preventDefault()}>
        <InputNumber defaultValue={1} onStep={onStep} />
      </div>,
    );
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseDown(up, { button: 0, buttons: 1 });
    fireEvent.mouseDown(up, { button: 2, buttons: 3 });
    expect(fireEvent.contextMenu(up, { button: 2, buttons: 3 })).toBe(false);
    fireEvent.mouseUp(up, { button: 2, buttons: 1 });
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(2);
    fireEvent.mouseUp(up);
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(onStep).toHaveBeenCalledTimes(2);
  });

  it('does not stop a fresh press after a context menu', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseDown(up);
    fireEvent.contextMenu(up);
    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(3);
    fireEvent.mouseUp(up);
  });

  it('does not let a queued stop cancel the next press', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const down = container.querySelector('.rc-input-number-action-down');
    fireEvent.mouseDown(down);
    fireEvent.mouseUp(down);
    fireEvent.mouseDown(down);
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(3);
    fireEvent.mouseLeave(down);
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(onStep).toHaveBeenCalledTimes(3);
  });

  it('does not carry an early release across leaving and re-entering the button', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseUp(up);
    fireEvent.mouseDown(up);
    fireEvent.mouseLeave(up);
    fireEvent.mouseEnter(up);
    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(3);
    fireEvent.mouseUp(up);
  });

  it('expires an unmatched release before a later hold', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseUp(up);
    act(() => {
      jest.advanceTimersByTime(32);
    });
    expect(onStep).not.toHaveBeenCalled();

    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(2);
    fireEvent.mouseUp(up);
  });

  it('coalesces duplicate early releases for the same press', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');
    fireEvent.mouseUp(up);
    fireEvent.mouseUp(up);
    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(800);
    });
    expect(onStep).toHaveBeenCalledTimes(1);
  });

  it('stops a reordered Safari release that arrives before the press', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');
    fireEvent.mouseUp(up);
    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(800);
    });
    expect(onStep).toHaveBeenCalledTimes(1);
  });

  it('consumes both early releases when two reordered clicks share a frame', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');

    fireEvent.mouseUp(up);
    fireEvent.mouseDown(up);
    fireEvent.mouseUp(up);
    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(950);
    });
    expect(onStep).toHaveBeenCalledTimes(2);

    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(onStep).toHaveBeenCalledTimes(4);
    fireEvent.mouseUp(up);
  });

  it('keeps the second release when two clicks share one frame', () => {
    const onStep = jest.fn();
    const { container } = render(<InputNumber defaultValue={1} onStep={onStep} />);
    const up = container.querySelector('.rc-input-number-action-up');
    fireEvent.mouseDown(up);
    fireEvent.mouseUp(up);
    // Like the existing Safari case, but without an intervening animation frame.
    fireEvent.mouseUp(up);
    fireEvent.mouseDown(up);
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(onStep).toHaveBeenCalledTimes(2);
  });

  it('up button works', async () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber defaultValue={20} onChange={onChange} />);
    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(600 + 200 * 5 + 100);
    });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(26));
  });

  it('down button works', async () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber defaultValue={20} onChange={onChange} />);
    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-down'));

    act(() => {
      jest.advanceTimersByTime(600 + 200 * 5 + 100);
    });
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(14));
  });

  it('Simulates event calls out of order in Safari', async () => {
    const onChange = jest.fn();
    const { container } = render(<InputNumber defaultValue={20} onChange={onChange} />);
    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(10);
    });
    fireEvent.mouseUp(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(10);
    });
    fireEvent.mouseUp(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(10);
    });
    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(10);
    });
    fireEvent.mouseDown(container.querySelector('.rc-input-number-action-up'));
    act(() => {
      jest.advanceTimersByTime(10);
    });
    fireEvent.mouseUp(container.querySelector('.rc-input-number-action-up'));

    act(() => {
      jest.advanceTimersByTime(600 + 200 * 5 + 100);
    });

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(3));
  });
});
