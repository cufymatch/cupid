'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Users, CheckCircle, Clock, TrendingUp, LogOut, Image as ImageIcon, X, ArrowUpCircle, ChevronUp, Save, Wallet } from 'lucide-react';
import ThemeColor from '@/components/ThemeColor';
import { format } from 'date-fns';

interface ReferredUser {
  id: string;
  full_name: string;
  college_name: string;
  status: string;
  created_at: string;
  payment_screenshot: string | null;
  amount_paid: number;
  earnings: number;
}

interface AgentStats {
  totalReferrals: number;
  approvedReferrals: number;
  pendingReferrals: number;
  approvedFemaleCount: number;
  effectiveCommission: number;
  lifetimeEarnings: number;
  totalWithdrawn: number;
  withdrawableBalance: number;
  nextTierInfo: { nextRate: number; needFemales: number; needTotal: number | null } | null;
}

interface AgentInfo {
  name: string;
  username: string;
  referral_code: string;
  upi_id: string;
}

interface PendingWithdrawal {
  id: string;
  amount: number;
  status: string;
  created_at: string;
}

export default function AgentDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [users, setUsers] = useState<ReferredUser[]>([]);
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null);
  const [pendingWithdrawal, setPendingWithdrawal] = useState<PendingWithdrawal | null>(null);
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);
  const [upiInput, setUpiInput] = useState('');
  const [savingUpi, setSavingUpi] = useState(false);
  const [upiSaved, setUpiSaved] = useState(false);

  useEffect(() => { fetchDashboardData(); }, []);

  const fetchDashboardData = async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cupid_agent_token') : null;
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/agent/dashboard', { credentials: 'include', headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch data');
      setAgent(data.agent);
      setStats(data.stats);
      setUsers(data.referredUsers);
      setPendingWithdrawal(data.pendingWithdrawal);
      setUpiInput(data.agent?.upi_id || '');
    } catch (err: any) {
      toast.error(err.message || 'Session expired. Please log in again.');
      localStorage.removeItem('cupid_agent_token');
      router.push('/agent/login');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveUpi = async () => {
    if (!upiInput.trim() || !upiInput.includes('@')) {
      toast.error('Enter a valid UPI ID (e.g. name@upi)');
      return;
    }
    setSavingUpi(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cupid_agent_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/agent/update-upi', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ upi_id: upiInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAgent(prev => prev ? { ...prev, upi_id: upiInput.trim() } : prev);
      setUpiSaved(true);
      toast.success('UPI ID saved successfully!');
      setTimeout(() => setUpiSaved(false), 3000);
    } catch (err: any) {
      toast.error(err.message || 'Failed to save UPI ID');
    } finally {
      setSavingUpi(false);
    }
  };

  const handleWithdrawRequest = async () => {
    // If agent has a saved UPI, submit directly — no modal needed
    const effectiveUpi = agent?.upi_id || upiInput.trim();
    if (!effectiveUpi || !effectiveUpi.includes('@')) {
      toast.error('Please save your UPI ID first before requesting withdrawal.');
      return;
    }
    if ((stats?.withdrawableBalance || 0) <= 0) {
      toast.error('No balance available to withdraw.');
      return;
    }
    setSubmittingWithdraw(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cupid_agent_token') : null;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/agent/withdraw', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ upi_id: effectiveUpi }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`₹${data.amount} withdrawal request submitted! Admin will transfer shortly.`);
      fetchDashboardData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit withdrawal');
    } finally {
      setSubmittingWithdraw(false);
    }
  };

  const handleLogout = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('cupid_agent_token') : null;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    await fetch('/api/agent/logout', { method: 'POST', credentials: 'include', headers });
    localStorage.removeItem('cupid_agent_token');
    router.push('/agent/login');
  };

  if (loading) {
    return (
      <div className="h-[100dvh] mesh-gradient-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#FF6A39] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-bold text-[#1C1917]/40">Loading Agent Portal...</p>
        </div>
      </div>
    );
  }

  const commissionColor = (rate: number) =>
    rate >= 50 ? '#F59E0B' : rate >= 40 ? '#10B981' : rate >= 30 ? '#3B82F6' : '#FF6A39';

  const hasUpi = !!(agent?.upi_id);

  return (
    <div className="h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y mesh-gradient-bg text-[#1C1917] selection:bg-[#FF6A39] selection:text-white relative pb-16">
      <ThemeColor color="#FCFBF7" />
      <div className="absolute top-[10%] left-[5%] orb-purple pointer-events-none z-0" />
      <div className="absolute bottom-[10%] right-[5%] orb-orange pointer-events-none z-0" />

      {/* Header */}
      <div className="border-b border-[#1C1917]/10 bg-white/60 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-md">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2C9.243 2 7 4.243 7 7c0 1.359.534 2.59 1.4 3.5C5.93 11.398 4 13.997 4 17h2c0-3.309 2.691-6 6-6s6 2.691 6 6h2c0-3.003-1.93-5.602-4.4-6.5A4.98 4.98 0 0 0 17 7c0-2.757-2.243-5-5-5zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" />
              </svg>
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#1C1917]">{agent?.name || agent?.username}</div>
              <div className="text-xs text-[#1C1917]/50 font-medium">
                Code: <span className="text-[#FF6A39] font-black select-all">{agent?.referral_code}</span>
              </div>
            </div>
          </div>
          <button onClick={handleLogout} className="flex items-center gap-2 text-xs font-bold text-[#1C1917]/60 hover:text-[#1C1917] bg-[#1C1917]/5 hover:bg-[#1C1917]/10 px-4 py-2 rounded-xl transition-all cursor-pointer">
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col gap-6 relative z-10">

        {/* Commission Banner */}
        <div className="rounded-3xl p-6 border flex flex-col md:flex-row md:items-center justify-between gap-4 glass-card"
          style={{ background: `${commissionColor(stats?.effectiveCommission || 20)}10`, borderColor: `${commissionColor(stats?.effectiveCommission || 20)}25` }}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-black"
              style={{ background: `${commissionColor(stats?.effectiveCommission || 20)}20`, color: commissionColor(stats?.effectiveCommission || 20) }}>
              {stats?.effectiveCommission || 20}%
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#1C1917]/50">Current Commission Rate</div>
              <div className="text-lg font-black mt-0.5">
                {(stats?.effectiveCommission || 20) >= 50 ? 'Top Tier — 50%'
                  : (stats?.effectiveCommission || 20) >= 40 ? 'Gold Tier — 40%'
                  : (stats?.effectiveCommission || 20) >= 30 ? 'Silver Tier — 30%'
                  : 'Starter Tier — 20%'}
              </div>
            </div>
          </div>
          {stats?.nextTierInfo && (
            <div className="text-xs font-bold bg-[#1C1917]/5 border border-[#1C1917]/10 rounded-2xl px-4 py-3.5 leading-relaxed text-[#1C1917]/80">
              <ChevronUp size={14} className="inline mr-1 text-[#FF6A39]" />
              Next: <span className="text-[#FF6A39]">{stats.nextTierInfo.nextRate}%</span>
              {stats.nextTierInfo.needFemales > 0 && <> — <span className="font-black text-[#1C1917]">{stats.nextTierInfo.needFemales} more female</span> approvals needed</>}
            </div>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Referrals', value: stats?.totalReferrals || 0, icon: Users, color: '#3B82F6', bg: '#EFF6FF' },
            { label: 'Approved', value: stats?.approvedReferrals || 0, icon: CheckCircle, color: '#10B981', bg: '#F0FDF4' },
            { label: 'Pending Review', value: stats?.pendingReferrals || 0, icon: Clock, color: '#F59E0B', bg: '#FFFBEB' },
            { label: 'Female Approvals', value: stats?.approvedFemaleCount || 0, icon: TrendingUp, color: '#EC4899', bg: '#FDF2F8' },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="bg-white border border-[#1C1917]/5 rounded-2xl p-5 flex items-center gap-4 hover:shadow-md transition-all">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: bg }}>
                <Icon size={20} style={{ color }} />
              </div>
              <div>
                <div className="text-[10px] font-bold text-[#1C1917]/40 uppercase tracking-widest">{label}</div>
                <div className="text-2xl font-black mt-0.5">{value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Earnings + UPI Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

          {/* Lifetime Earnings */}
          <div className="bg-gradient-to-br from-[#581C3F]/10 to-[#581C3F]/5 border border-[#581C3F]/20 rounded-3xl p-6 flex flex-col justify-between min-h-[150px]">
            <div className="text-[10px] font-bold text-[#581C3F] uppercase tracking-wider">Lifetime Earnings</div>
            <div className="text-4xl font-black text-[#581C3F] mt-2">₹{stats?.lifetimeEarnings || 0}</div>
            <div className="text-xs text-[#1C1917]/40 font-medium mt-2">At {stats?.effectiveCommission || 20}% commission</div>
          </div>

          {/* Withdrawable Balance + Button */}
          <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-400/5 border border-emerald-500/20 rounded-3xl p-6 flex flex-col justify-between min-h-[150px]">
            <div>
              <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Withdrawable Balance</div>
              <div className="text-4xl font-black text-emerald-800 mt-2">₹{stats?.withdrawableBalance || 0}</div>
              <div className="text-xs text-[#1C1917]/40 font-medium mt-1">₹{stats?.totalWithdrawn || 0} already withdrawn</div>
            </div>
            <div className="mt-4">
              {pendingWithdrawal ? (
                <div className="text-xs bg-amber-500/10 border border-amber-500/20 text-amber-700 font-bold px-3 py-2.5 rounded-xl text-center">
                  ⏳ ₹{pendingWithdrawal.amount} pending — admin processing
                </div>
              ) : (
                <button
                  onClick={handleWithdrawRequest}
                  disabled={submittingWithdraw || (stats?.withdrawableBalance || 0) <= 0}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed text-white font-black text-sm py-3 rounded-xl transition-all cursor-pointer"
                >
                  <ArrowUpCircle size={16} />
                  {submittingWithdraw ? 'Submitting...' : 'Request Withdrawal'}
                </button>
              )}
              {!hasUpi && !pendingWithdrawal && (
                <p className="text-[10px] text-amber-600 font-bold mt-2 text-center">
                  Save your UPI ID below first
                </p>
              )}
            </div>
          </div>

          {/* UPI ID Card */}
          <div className="bg-white border-2 rounded-3xl p-6 flex flex-col justify-between min-h-[150px] transition-all"
            style={{ borderColor: hasUpi ? '#10B981' : '#F59E0B', background: hasUpi ? '#F0FDF4' : '#FFFBEB' }}>
            <div className="flex items-center gap-2 mb-3">
              <Wallet size={16} style={{ color: hasUpi ? '#10B981' : '#F59E0B' }} />
              <div className="text-[10px] font-black uppercase tracking-wider" style={{ color: hasUpi ? '#059669' : '#D97706' }}>
                {hasUpi ? 'UPI ID — Saved ✓' : 'UPI ID — Not Saved Yet'}
              </div>
            </div>
            <input
              type="text"
              value={upiInput}
              onChange={(e) => { setUpiInput(e.target.value); setUpiSaved(false); }}
              placeholder="Enter your UPI ID (e.g. name@upi)"
              className="w-full bg-white border border-[#1C1917]/10 rounded-xl px-4 py-2.5 text-sm font-bold text-[#1C1917] placeholder-[#1C1917]/30 outline-none focus:border-[#FF6A39] transition-all mb-3"
            />
            <button
              onClick={handleSaveUpi}
              disabled={savingUpi || upiSaved}
              className="w-full flex items-center justify-center gap-2 font-black text-sm py-2.5 rounded-xl transition-all cursor-pointer disabled:opacity-60"
              style={{ background: upiSaved ? '#10B981' : '#581C3F', color: '#fff' }}
            >
              <Save size={14} />
              {savingUpi ? 'Saving...' : upiSaved ? 'Saved!' : hasUpi ? 'Update UPI ID' : 'Save UPI ID'}
            </button>
          </div>
        </div>

        {/* Referred Users Table */}
        <div className="bg-white rounded-3xl overflow-hidden border border-[#1C1917]/5 shadow-sm">
          <div className="px-6 py-5 border-b border-[#1C1917]/10 flex items-center justify-between">
            <div>
              <h2 className="text-base font-black text-[#1C1917]">Your Referrals</h2>
              <p className="text-xs text-[#1C1917]/45 mt-0.5">Users who signed up with your code</p>
            </div>
            <span className="text-xs font-black bg-[#FF6A39]/10 text-[#FF6A39] px-3 py-1 rounded-full">{users.length} total</span>
          </div>
          {users.length === 0 ? (
            <div className="p-16 text-center">
              <div className="w-12 h-12 rounded-2xl bg-[#FF6A39]/10 text-[#FF6A39] flex items-center justify-center mx-auto mb-3">
                <Users size={24} />
              </div>
              <p className="text-[#1C1917]/40 font-bold text-sm">No referrals yet. Share your code to start earning!</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#1C1917]/8 bg-[#FCFBF7]">
                    {['Name', 'Date', 'College', 'Status', 'Amt Paid', 'Your Cut', 'Proof'].map(h => (
                      <th key={h} className="px-5 py-3.5 text-[10px] font-black text-[#1C1917]/40 uppercase tracking-widest">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-[#1C1917]/5 hover:bg-[#FCFBF7] transition-colors">
                      <td className="px-5 py-4 text-sm font-bold text-[#1C1917]">{u.full_name || 'Guest'}</td>
                      <td className="px-5 py-4 text-xs text-[#1C1917]/50">{u.created_at ? format(new Date(u.created_at), 'dd MMM yy') : '—'}</td>
                      <td className="px-5 py-4 text-xs text-[#1C1917]/60 font-semibold">{u.college_name}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          u.status === 'approved' ? 'bg-emerald-100 text-emerald-700'
                          : u.status === 'pending' ? 'bg-amber-100 text-amber-700'
                          : 'bg-red-100 text-red-700'
                        }`}>{u.status}</span>
                      </td>
                      <td className="px-5 py-4 text-sm text-[#1C1917]/60">₹{u.amount_paid}</td>
                      <td className="px-5 py-4 text-sm font-black text-emerald-700">₹{u.earnings}</td>
                      <td className="px-5 py-4">
                        {u.payment_screenshot ? (
                          <button onClick={() => setSelectedScreenshot(u.payment_screenshot)}
                            className="flex items-center gap-1.5 text-[11px] font-black bg-[#1C1917]/5 hover:bg-[#1C1917]/10 text-[#1C1917]/60 px-3 py-1.5 rounded-lg transition-all cursor-pointer">
                            <ImageIcon size={12} /> View
                          </button>
                        ) : <span className="text-[11px] text-[#1C1917]/25">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Screenshot Modal */}
      {selectedScreenshot && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#1C1917]/10 rounded-3xl overflow-hidden shadow-2xl max-w-lg w-full">
            <div className="p-4 border-b border-[#1C1917]/10 flex items-center justify-between">
              <span className="text-sm font-black text-[#1C1917]">Payment Screenshot</span>
              <button onClick={() => setSelectedScreenshot(null)} className="w-8 h-8 rounded-full bg-[#1C1917]/5 hover:bg-[#1C1917]/10 flex items-center justify-center transition-all cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 bg-[#FCFBF7] flex items-center justify-center max-h-[70dvh] overflow-auto overscroll-y-contain touch-pan-y">
              <img src={selectedScreenshot} alt="Payment Proof" className="max-w-full max-h-[65dvh] object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
