const LABELS = ['Student ID', 'Email Code', 'Confirm Identity'];

export default function Stepper({ step }: { step: 1 | 2 | 3 }) {
  return (
    <ol className="svf-steps" aria-label="Verification progress">
      {LABELS.map((label, i) => (
        <li key={label} className={i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}
            aria-current={i + 1 === step ? 'step' : undefined}>
          <span>{i + 1 < step ? '✓' : i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}
