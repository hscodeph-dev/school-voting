import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import '@/app/admin/students/student-management.css';
import './admin-ui.css';

/** Page header in the Student Management style. */
export function PageHeader({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <header className="sm-header">
      <span className="sm-header-icon" aria-hidden="true"><Icon size={36} /></span>
      <div>
        <h1>{title}</h1>
        <p>{children}</p>
      </div>
      <span className="sm-dots" aria-hidden="true" />
      <span className="ui-art" aria-hidden="true"><Icon size={96} strokeWidth={1.25} /></span>
    </header>
  );
}

export function CardHead({ icon: Icon, title, text, children }: { icon: LucideIcon; title: ReactNode; text?: string; children?: ReactNode }) {
  return (
    <div className="ui-head">
      <span className="sm-circle" aria-hidden="true"><Icon size={24} /></span>
      <div className="ui-head-text">
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      {children}
    </div>
  );
}
