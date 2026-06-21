'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Users, CheckCircle, Clock, DollarSign, LogOut, ExternalLink, Image as ImageIcon, X } from 'lucide-react';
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
  totalEarnings: number;
}

interface AgentInfo {
  name: string;
  username: string;
  referral_code: string;
  profit_percentage: number;
}

export default function AgentDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [agent, setAgent] = useState<AgentInfo | null>(null);
  const [users, setUsers] = useState<ReferredUser[]>([]);
  const [selectedScreenshot, setSelectedScreenshot] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    const token = localStorage.getItem('cupid_agent_token');
    if (!token) {
      router.push('/agent/login');
      return;
    }

    try {
      const res = await fetch('/api/agent/dashboard', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch data');
      }

      setAgent(data.agent);
      setStats(data.stats);
      setUsers(data.referredUsers);
    } catch (err: any) {
      toast.error(err.message || 'Session expired. Please log in again.');
      localStorage.removeItem('cupid_agent_token');
      router.push('/agent/login');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    const token = localStorage.getItem('cupid_agent_token');
    if (token) {
      await fetch('/api/agent/logout', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
    }
    localStorage.removeItem('cupid_agent_token');
    toast.success('Logged out successfully');
    router.push('/agent/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen mesh-gradient-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-[#FF6A39] border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm font-bold text-[#1C1917]/60">Loading Agent Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-[#1C1917] p-6 md:p-12">
      <div className="max-w-6xl mx-auto flex flex-col gap-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white/70 backdrop-blur-md border border-[#1C1917]/5 rounded-3xl p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-md">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </div>
            <div>
              <h1 className="font-serif text-2xl font-extrabold text-[#1C1917]">Welcome back, {agent?.name || agent?.username}!</h1>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs font-bold text-[#1C1917]/60">
                <span>Referral Code: <strong className="text-[#FF6A39] select-all">{agent?.referral_code}</strong></span>
                <span className="hidden sm:inline">•</span>
                <span>Your Commission: <strong className="text-[#581C3F]">{agent?.profit_percentage}%</strong></span>
              </div>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 bg-[#1C1917]/5 hover:bg-[#1C1917]/10 text-[#1C1917] font-bold text-sm px-5 py-2.5 rounded-2xl transition-colors self-start md:self-center"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>



        {/* Metrics Section */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          <div className="bg-white border border-[#1C1917]/5 rounded-3xl p-6 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-500">
              <Users size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-[#1C1917]/40 uppercase tracking-wider">Total Joins</p>
              <h3 className="text-2xl font-black mt-0.5">{stats?.totalReferrals || 0}</h3>
            </div>
          </div>

          <div className="bg-white border border-[#1C1917]/5 rounded-3xl p-6 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-500">
              <CheckCircle size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-[#1C1917]/40 uppercase tracking-wider">Approved Paid</p>
              <h3 className="text-2xl font-black mt-0.5">{stats?.approvedReferrals || 0}</h3>
            </div>
          </div>

          <div className="bg-white border border-[#1C1917]/5 rounded-3xl p-6 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 flex items-center justify-center text-amber-500">
              <Clock size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-[#1C1917]/40 uppercase tracking-wider">Pending Review</p>
              <h3 className="text-2xl font-black mt-0.5">{stats?.pendingReferrals || 0}</h3>
            </div>
          </div>

          <div className="bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] rounded-3xl p-6 shadow-lg flex items-center gap-4 text-white transform hover:scale-[1.02] transition-transform">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-md">
              <DollarSign size={24} />
            </div>
            <div>
              <p className="text-xs font-bold text-white/70 uppercase tracking-wider">Total Earnings</p>
              <h3 className="text-2xl font-black mt-0.5">₹{stats?.totalEarnings || 0}</h3>
            </div>
          </div>
        </div>

        {/* Referred Users Table */}
        <div className="bg-white border border-[#1C1917]/5 rounded-3xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-[#1C1917]/5">
            <h2 className="font-serif text-lg font-extrabold text-[#1C1917]">Referred Users</h2>
            <p className="text-xs text-[#1C1917]/50 mt-0.5">List of users who registered using your referral code</p>
          </div>
          
          {users.length === 0 ? (
            <div className="p-12 text-center text-[#1C1917]/40 font-medium">
              No referred users found yet. Send out your referral code! 📣
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#1C1917]/5 text-xs font-bold text-[#1C1917]/50 uppercase tracking-wider">
                    <th className="px-6 py-4">User Name</th>
                    <th className="px-6 py-4">Registration Date</th>
                    <th className="px-6 py-4">College</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Amt Paid</th>
                    <th className="px-6 py-4">Your Earnings</th>
                    <th className="px-6 py-4 text-center">Payment Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1C1917]/5 text-sm font-bold">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 text-[#1C1917]">{u.full_name || 'Guest'}</td>
                      <td className="px-6 py-4 text-[#1C1917]/60">
                        {u.created_at ? format(new Date(u.created_at), 'dd MMM yyyy, hh:mm a') : 'N/A'}
                      </td>
                      <td className="px-6 py-4 text-[#1C1917]/70">{u.college_name || 'Unknown'}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider ${
                          u.status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                          u.status === 'pending' ? 'bg-amber-100 text-amber-800' :
                          'bg-rose-100 text-rose-800'
                        }`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[#1C1917]/70">₹{u.amount_paid}</td>
                      <td className="px-6 py-4 text-[#FF6A39]">₹{u.earnings}</td>
                      <td className="px-6 py-4 text-center">
                        {u.payment_screenshot ? (
                          <button
                            onClick={() => setSelectedScreenshot(u.payment_screenshot)}
                            className="inline-flex items-center gap-1.5 text-xs font-bold bg-[#FF6A39]/10 text-[#FF6A39] hover:bg-[#FF6A39]/20 px-3 py-1.5 rounded-xl transition-all"
                          >
                            <ImageIcon size={14} /> View Proof
                          </button>
                        ) : (
                          <span className="text-xs text-[#1C1917]/30 italic">No proof</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Payment Proof Modal */}
      {selectedScreenshot && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl max-w-lg w-full flex flex-col relative animate-fadeIn border border-[#1C1917]/10">
            <div className="p-4 border-b border-[#1C1917]/5 flex items-center justify-between">
              <span className="text-sm font-extrabold text-[#1C1917]">Payment Screenshot</span>
              <button 
                onClick={() => setSelectedScreenshot(null)}
                className="w-8 h-8 rounded-full bg-[#1C1917]/5 hover:bg-[#1C1917]/10 flex items-center justify-center text-[#1C1917] transition-all"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-6 bg-slate-100 flex items-center justify-center max-h-[70vh] overflow-y-auto">
              <img 
                src={selectedScreenshot} 
                alt="Payment Proof" 
                className="max-w-full max-h-[60vh] object-contain rounded-2xl border border-white/20 shadow-md"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
