'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

export default function Admin2FAVerifyPage() {
  const router = useRouter();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/2fa/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: code }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      toast.success('2FA verified!');
      router.push('/admin/dashboard');
    } catch (err: any) {
      toast.error(err.message || 'Invalid code');
    } finally { setLoading(false); }
  };

  return (
    <div style={{ height: '100dvh', overflowY: 'auto', overscrollBehaviorY: 'contain', touchAction: 'pan-y', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 420, padding: 24, background: 'white', borderRadius: 12 }}>
        <h2 style={{ marginBottom: 12 }}>Enter 2FA Code</h2>
        <form onSubmit={handleVerify} style={{ display: 'flex', gap: 8 }}>
          <input value={code} onChange={e => setCode(e.target.value)} placeholder="123456" style={{ flex: 1, padding: '10px 12px', borderRadius: 8, border: '1px solid #E5E7EB' }} />
          <button type="submit" disabled={loading} style={{ padding: '10px 16px', borderRadius: 8, background: '#581C3F', color: 'white', border: 'none' }}>{loading ? 'Verifying...' : 'Verify'}</button>
        </form>
      </div>
    </div>
  );
}
