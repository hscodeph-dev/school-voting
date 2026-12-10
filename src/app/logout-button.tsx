'use client';
import { useRouter } from 'next/navigation';

export default function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        const r = await fetch('/api/auth/logout', { method: 'POST' });
        if (r.ok) {
          router.push('/');
          router.refresh();
        }
      }}
    >
      Log out
    </button>
  );
}