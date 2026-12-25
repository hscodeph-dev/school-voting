import { Vote } from 'lucide-react';
import './loader.css';

/** Loading indicator in the middle of the screen. */
export default function Loader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="ld" role="status" aria-live="polite">
      <div className="ld-ring" aria-hidden="true"><i /><Vote size={28} /></div>
      <p>{label}</p>
    </div>
  );
}
