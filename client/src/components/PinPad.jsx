import { useEffect, useState } from 'react';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

/** Digits are held in component state only and never persisted anywhere. */
export function PinPad({ length = 4, onSubmit, disabled = false, label = 'Enter your PIN' }) {
  const [pin, setPin] = useState('');

  useEffect(() => {
    const onKey = (event) => {
      if (disabled) return;
      if (/^\d$/.test(event.key)) setPin((p) => (p.length < 6 ? p + event.key : p));
      if (event.key === 'Backspace') setPin((p) => p.slice(0, -1));
      if (event.key === 'Enter' && pin.length >= 4) {
        onSubmit(pin);
        setPin('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pin, disabled, onSubmit]);

  const press = (key) => {
    if (disabled) return;
    if (key === 'del') return setPin((p) => p.slice(0, -1));
    if (!key) return undefined;
    const next = pin.length < 6 ? pin + key : pin;
    setPin(next);
    // 4-digit PINs submit on the fourth key, longer ones use the confirm button
    if (next.length === length && length === 4) {
      onSubmit(next);
      setPin('');
    }
    return undefined;
  };

  return (
    <div className="pinpad">
      <p className="pinpad-label">{label}</p>
      <div className="pin-dots" aria-label={`${pin.length} of ${length} digits entered`}>
        {Array.from({ length: Math.max(length, pin.length) }).map((_, index) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={index} className={index < pin.length ? 'dot filled' : 'dot'} />
        ))}
      </div>
      <div className="pin-keys">
        {KEYS.map((key, index) => (
          <button
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            type="button"
            className={`pin-key ${key === 'del' ? 'is-action' : ''} ${key === '' ? 'is-empty' : ''}`}
            onClick={() => press(key)}
            disabled={disabled || key === ''}
          >
            {key === 'del' ? '⌫' : key}
          </button>
        ))}
      </div>
      {pin.length >= 4 && (
        <button type="button" className="btn wide" disabled={disabled} onClick={() => { onSubmit(pin); setPin(''); }}>
          Confirm
        </button>
      )}
    </div>
  );
}
