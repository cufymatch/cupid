'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Users, CheckCircle, Clock, TrendingUp, LogOut, Image as ImageIcon, X, ArrowUpCircle, ChevronUp } from 'lucide-react';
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
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [submittingWithdraw, setSubmittingWithdraw] = useState(false);
  const [upiInput, setUpiInput] = useState('');

  useEffect(() => { fetchDashboardData(); }, []);

  const fetchDashboardData = async () => {
    const token = localStorage.getItem('cupid_agent_token');
    if (!token) { router.push('/agent/login'); return; }
    try {
      const res = await fetch('/api/agent/dashboard', { headers: { 'Authorization': `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch data');
      setAgent(data.agent);
      setStats(data.stats);
      setUsers(data.referredUsers);
      setPendingWithdrawal(data.pendingWithdrawal);
      if (data.agent?.upi_id) {
        setUpiInput(data.agent.upi_id);
      }
    } catch (err: any) {
      toast.error(err.message || 'Session expired. Please log in again.');
      localStorage.removeItem('cupid_agent_token');
      router.push('/agent/login');
    } finally {
      setLoading(false);
    }
  };

  const handleWithdrawSubmit = async () => {
    if (!upiInput || !upiInput.trim() || !upiInput.includes('@')) {
      toast.error('Please enter a valid UPI ID (e.g. name@upi)');
      return;
    }
    setSubmittingWithdraw(true);
    try {
      const token = localStorage.getItem('cupid_agent_token');
      const res = await fetch('/api/agent/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ upi_id: upiInput.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Withdrawal request of ₹${data.amount} submitted! Admin will process it shortly.`);
      setShowWithdrawModal(false);
      fetchDashboardData();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit withdrawal');
    } finally {
      setSubmittingWithdraw(false);
    }
  };

  const handleLogout = async () => {
    const token = localStorage.getItem('cupid_agent_token');
    if (token) {
      await fetch('/api/agent/logout', { method: 'POST', headers: { 'Authorization': `Bearer ${token}` } });
    }
    localStorage.removeItem('cupid_agent_token');
    router.push('/agent/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen mesh-gradient-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#FF6A39] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-bold text-[#1C1917]/40">Loading Agent Portal...</p>
        </div>
      </div>
    );
  }

  const commissionColor = (rate: number) =>
    rate >= 50 ? '#F59E0B' : rate >= 40 ? '#10B981' : rate >= 30 ? '#3B82F6' : '#FF6A39';

  return (
    <div className="min-h-screen mesh-gradient-bg text-[#1C1917] selection:bg-[#FF6A39] selection:text-white relative pb-16">
      
      {/* Floating blurred background orbs */}
      <div className="absolute top-[10%] left-[5%] orb-purple pointer-events-none z-0" />
      <div className="absolute bottom-[10%] right-[5%] orb-orange pointer-events-none z-0" />

      {/* Header */}
      <div className="border-b border-[#1C1917]/10 bg-white/60 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-md">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z" />
              </svg>
            </div>
            <div>
              <div className="text-sm font-extrabold text-[#1C1917]">{agent?.name || agent?.username}</div>
              <div className="text-xs text-[#1C1917]/50 font-medium">
                Referral Code: <span className="text-[#FF6A39] font-black select-all">{agent?.referral_code}</span>
              </div>
            </div>
          </div>
          <button onClick={handleLogout} className="flex items-center gap-2 text-xs font-bold text-[#1C1917]/60 hover:text-[#1C1917] bg-[#1C1917]/5 hover:bg-[#1C1917]/10 px-4 py-2 rounded-xl transition-all cursor-pointer">
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col gap-8 relative z-10">

        {/* Commission Rate Banner */}
        <div className="rounded-3xl p-6 border flex flex-col md:flex-row md:items-center justify-between gap-4 glass-card"
          style={{ background: `${commissionColor(stats?.effectiveCommission || 20)}10`, borderColor: `${commissionColor(stats?.effectiveCommission || 20)}25` }}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl font-black shadow-inner"
              style={{ background: `${commissionColor(stats?.effectiveCommission || 20)}20`, color: commissionColor(stats?.effectiveCommission || 20) }}>
              {stats?.effectiveCommission || 20}%
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#1C1917]/50">Current Commission Rate</div>
              <div className="text-lg font-black mt-0.5" style={{ color: '#1C1917' }}>
                {(stats?.effectiveCommission || 20) >= 50 ? '🏆 Top Tier — 50%'
                  : (stats?.effectiveCommission || 20) >= 40 ? '🥇 Gold Tier — 40%'
                    : (stats?.effectiveCommission || 20) >= 30 ? '🥈 Silver Tier — 30%'
                      : '🥉 Starter Tier — 20%'}
              </div>
            </div>
          </div>
          {stats?.nextTierInfo && (
            <div className="text-xs font-bold bg-[#1C1917]/5 border border-[#1C1917]/10 rounded-2xl px-4 py-3.5 leading-relaxed text-[#1C1917]/80">
              <ChevronUp size={14} className="inline mr-1 text-[#FF6A39]" />
              Next tier: <span className="text-[#FF6A39]">{stats.nextTierInfo.nextRate}%</span>
              {stats.nextTierInfo.needFemales > 0 && <> — need <span className="text-[#1C1917] font-black">{stats.nextTierInfo.needFemales} more approved female</span> referrals</>}
              {stats.nextTierInfo.needTotal && stats.nextTierInfo.needTotal > 0 && <> &amp; <span className="text-[#1C1917] font-black">{stats.nextTierInfo.needTotal} more total</span> referrals</>}
            </div>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Referrals', value: stats?.totalReferrals || 0, icon: Users, color: '#3B82F6', bg: '#3B82F612' },
            { label: 'Approved', value: stats?.approvedReferrals || 0, icon: CheckCircle, color: '#10B981', bg: '#10B98112' },
            { label: 'Pending Review', value: stats?.pendingReferrals || 0, icon: Clock, color: '#F59E0B', bg: '#F59E0B12' },
            { label: 'Female Approvals', value: stats?.approvedFemaleCount || 0, icon: TrendingUp, color: '#EC4899', bg: '#EC489912' },
          ].map(({ label, value, icon: Icon, color, bg }) => (
            <div key={label} className="glass-card border border-[#1C1917]/5 rounded-2xl p-5 flex items-center gap-4 hover:border-[#1C1917]/15 transition-all">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style={{ background: bg }}>
                <Icon size={22} style={{ color }} />
              </div>
              <div>
                <div className="text-[10px] font-bold text-[#1C1917]/40 uppercase tracking-widest">{label}</div>
                <div className="text-2xl font-black mt-0.5 text-[#1C1917]">{value}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Earnings Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Lifetime Earnings */}
          <div className="bg-gradient-to-br from-[#581C3F]/10 to-[#581C3F]/5 border border-[#581C3F]/20 rounded-3xl p-6 flex flex-col justify-between min-h-[140px]">
            <div>
              <div className="text-xs font-bold text-[#581C3F] uppercase tracking-wider mb-1">Lifetime Earnings</div>
              <div className="text-3xl font-black text-[#581C3F]">₹{stats?.lifetimeEarnings || 0}</div>
            </div>
            <div className="text-xs text-[#1C1917]/40 font-medium">Based on {stats?.effectiveCommission || 20}% commission</div>
          </div>

          {/* Total Withdrawn */}
          <div className="glass-card border border-[#1C1917]/5 rounded-3xl p-6 flex flex-col justify-between min-h-[140px]">
            <div>
              <div className="text-xs font-bold text-[#1C1917]/50 uppercase tracking-wider mb-1">Total Withdrawn</div>
              <div className="text-3xl font-black text-[#1C1917]/80">₹{stats?.totalWithdrawn || 0}</div>
            </div>
            <div className="text-xs text-[#1C1917]/40 font-medium">Successfully paid out</div>
          </div>

          {/* Withdrawable Balance */}
          <div className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 border border-emerald-500/25 rounded-3xl p-6 flex flex-col justify-between min-h-[140px]">
            <div>
              <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider mb-1">Withdrawable Balance</div>
              <div className="text-3xl font-black text-emerald-800">₹{stats?.withdrawableBalance || 0}</div>
            </div>
            
            <div className="mt-4">
              {pendingWithdrawal ? (
                <div className="text-xs bg-amber-500/10 border border-amber-500/20 text-amber-700 font-bold px-3 py-2.5 rounded-xl text-center">
                  ⏳ Pending withdrawal of ₹{pendingWithdrawal.amount} — waiting for admin
                </div>
              ) : (
                <button
                  onClick={() => {
                    setUpiInput(agent?.upi_id || '');
                    setShowWithdrawModal(true);
                  }}
                  disabled={(stats?.withdrawableBalance || 0) <= 0}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-200 disabled:text-neutral-400 disabled:cursor-not-allowed text-white font-black text-sm py-2.5 rounded-xl transition-all cursor-pointer"
                >
                  <ArrowUpCircle size={16} /> Request Withdrawal
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Referred Users Table */}
        <div className="glass rounded-3xl overflow-hidden border border-[#1C1917]/5 shadow-sm">
          <div className="px-6 py-5 border-b border-[#1C1917]/10">
            <h2 className="text-base font-black text-[#1C1917]">Referred Users</h2>
            <p className="text-xs text-[#1C1917]/45 mt-0.5 font-medium">Users who signed up with your referral code</p>
          </div>
          {users.length === 0 ? (
            <div className="p-16 text-center text-[#1C1917]/30 font-bold">No referrals yet. Share your code to start earning! 🚀</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-[#1C1917]/10 bg-[#1C1917]/2">
                    {['Name', 'Date', 'College', 'Status', 'Amt Paid', 'Your Cut', 'Proof'].map(h => (
                      <th key={h} className="px-5 py-3.5 text-[10px] font-black text-[#1C1917]/40 uppercase tracking-widest">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-[#1C1917]/5 hover:bg-[#1C1917]/2 transition-colors">
                      <td className="px-5 py-4 text-sm font-bold text-[#1C1917]">{u.full_name || 'Guest'}</td>
                      <td className="px-5 py-4 text-xs text-[#1C1917]/50 font-medium">
                        {u.created_at ? format(new Date(u.created_at), 'dd MMM yy') : '—'}
                      </td>
                      <td className="px-5 py-4 text-xs text-[#1C1917]/60 font-semibold">{u.college_name}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                          u.status === 'approved' ? 'bg-emerald-500/10 text-emerald-700'
                          : u.status === 'pending' ? 'bg-amber-500/10 text-amber-700'
                          : 'bg-red-500/10 text-red-700'
                        }`}>{u.status}</span>
                      </td>
                      <td className="px-5 py-4 text-sm text-[#1C1917]/60 font-medium">₹{u.amount_paid}</td>
                      <td className="px-5 py-4 text-sm font-black text-emerald-750">₹{u.earnings}</td>
                      <td className="px-5 py-4">
                        {u.payment_screenshot ? (
                          <button
                            onClick={() => setSelectedScreenshot(u.payment_screenshot)}
                            className="flex items-center gap-1.5 text-[11px] font-black bg-[#1C1917]/5 hover:bg-[#1C1917]/10 text-[#1C1917]/60 hover:text-[#1C1917] px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                          >
                            <ImageIcon size={12} /> View
                          </button>
                        ) : <span className="text-[11px] text-[#1C1917]/30 font-medium">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Withdraw Modal */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#1C1917]/10 rounded-3xl p-8 w-full max-w-sm shadow-2xl animate-fadeIn">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-black text-[#1C1917]">Request Withdrawal</h3>
                <p className="text-xs text-[#1C1917]/50 mt-1">Provide your UPI ID to request transfer</p>
              </div>
              <button onClick={() => setShowWithdrawModal(false)} className="w-8 h-8 rounded-full bg-[#1C1917]/5 hover:bg-[#1C1917]/10 flex items-center justify-center text-[#1C1917]/70 transition-all cursor-pointer">
                <X size={16} />
              </button>
            </div>

            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-5 mb-5 text-center">
              <div className="text-xs font-bold text-emerald-700/60 uppercase tracking-widest mb-1">Amount to be Withdrawn</div>
              <div className="text-4xl font-black text-emerald-700 font-serif">₹{stats?.withdrawableBalance || 0}</div>
              <div className="text-xs text-emerald-800/50 mt-2 font-medium">Full withdrawable balance will be requested</div>
            </div>

            <div className="mb-5">
              <label className="block text-xs font-bold text-[#1C1917]/60 uppercase tracking-wider mb-2">Enter your UPI ID</label>
              <input
                type="text"
                value={upiInput}
                onChange={(e) => setUpiInput(e.target.value)}
                placeholder="e.g. name@upi"
                className="w-full bg-[#FCFBF7] border border-[#1C1917]/10 rounded-xl px-4 py-3 text-sm text-[#1C1917] placeholder-[#1C1917]/30 outline-none focus:border-emerald-500 transition-all"
              />
            </div>

            <div className="flex gap-3">
              <button onClick={() => setShowWithdrawModal(false)} className="flex-1 py-3 rounded-xl bg-[#1C1917]/5 hover:bg-[#1C1917]/10 font-bold text-sm text-[#1C1917]/70 transition-all cursor-pointer">
                Cancel
              </button>
              <button
                onClick={handleWithdrawSubmit}
                disabled={submittingWithdraw}
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm transition-all disabled:opacity-50 cursor-pointer"
              >
                {submittingWithdraw ? 'Submitting...' : 'Confirm Request'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Modal */}
      {selectedScreenshot && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#1C1917]/10 rounded-3xl overflow-hidden shadow-2xl max-w-lg w-full">
            <div className="p-4 border-b border-[#1C1917]/10 flex items-center justify-between">
              <span className="text-sm font-black text-[#1C1917]">Payment Screenshot</span>
              <button onClick={() => setSelectedScreenshot(null)} className="w-8 h-8 rounded-full bg-[#1C1917]/5 hover:bg-[#1C1917]/10 flex items-center justify-center text-[#1C1917] transition-all cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <div className="p-4 bg-[#FCFBF7] flex items-center justify-center max-h-[70vh] overflow-auto">
              <img src={selectedScreenshot} alt="Payment Proof" className="max-w-full max-h-[65vh] object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
