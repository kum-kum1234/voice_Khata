import Icon from './Icon.jsx';

export default function MicButton({ listening, supported, disabled, onStart, onStop }) {
  return (
    <div className="mic-wrap">
      <div className={`mic-orbit ${listening ? 'is-listening' : ''}`} />
      <button
        type="button"
        className={`mic-button ${listening ? 'is-listening' : ''}`}
        onClick={listening ? onStop : onStart}
        disabled={disabled}
        aria-label={listening ? 'Stop listening' : 'Start voice entry'}
        aria-pressed={listening}
      >
        <Icon name={listening ? 'volume' : 'mic'} size={38} />
      </button>
      <div className="mic-caption">
        <strong>{listening ? 'Sun raha hoon…' : supported ? 'Bolne ke liye dabayein' : 'Type karke shuru karein'}</strong>
        <span>{listening ? 'Tap again to stop' : 'Hindi, Hinglish ya English'}</span>
      </div>
    </div>
  );
}
