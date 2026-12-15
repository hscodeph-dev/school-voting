import type { ReactNode } from 'react';
import SuperAdminFrame from './super-admin-frame';

/** Page wrapper for super admin screens. The sidebar and header are always shown. */
export default function AdminShell({
  title,
  children,
  crumb,
  name,
  description,
}: {
  title: string;
  children: ReactNode;
  crumb?: ReactNode;
  name?: string;
  description?: ReactNode;
}) {
  return (
    <SuperAdminFrame name={name}>
      <div className="sa-page">
        {crumb && <div className="sa-crumb">{crumb}</div>}
        <div className="sa-page-head">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {children}
      </div>
    </SuperAdminFrame>
  );
}
