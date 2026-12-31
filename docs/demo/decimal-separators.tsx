import React from 'react';
import InputNumber from '@rc-component/input-number';
import '../../assets/index.less';

// This field accepts ungrouped decimals. Never remove commas as thousands separators.
const parseDecimal = (text = '') => text.replace(/,/g, '.');

export default function DecimalSeparators() {
  const [value, setValue] = React.useState<string | null>(null);
  const [separator, setSeparator] = React.useState('.');

  const formatDecimal = React.useCallback(
    (number: string | undefined, { userTyping, input }: { userTyping: boolean; input: string }) =>
      userTyping ? input : (number ?? '').replace('.', separator),
    [separator],
  );

  return (
    <div style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
      <label>
        Display separator{' '}
        <select value={separator} onChange={(event) => setSeparator(event.target.value)}>
          <option value=".">Dot</option>
          <option value=",">Comma</option>
        </select>
      </label>
      <InputNumber<string>
        aria-label="Decimal without grouping"
        placeholder="0.5 or 0,5"
        style={{ width: '18em' }}
        inputMode="decimal"
        stringMode
        value={value}
        onChange={setValue}
        parser={parseDecimal}
        formatter={formatDecimal}
      />
      <div>
        Stored value <code>{value ?? 'null'}</code>
      </div>
    </div>
  );
}
