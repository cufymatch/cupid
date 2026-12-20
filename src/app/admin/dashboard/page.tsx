'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import toast from 'react-hot-toast';
import { fetchAppConfig } from '@/lib/config';
import { Users, Clock, CheckCircle, XCircle, Heart, LogOut, Eye, ExternalLink, Archive, Mail, Send, Award, Phone, ShieldCheck, ShieldAlert, UserX, Trash2, Ban, Zap, Smartphone, RefreshCw, Copy, Check, AlertCircle, MessageCircle, Filter, Sparkles, MessageSquare } from 'lucide-react';
import ThemeColor from '@/components/ThemeColor';

type FilterType = 'overview' | 'all' | 'pending' | 'approved' | 'rejected' | 'archive' | 'verification' | 'settings' | 'reports' | 'agents' | 'whatsapp' | 'youpi';

interface Agent {
  id: string;
  name: string;
  username: string;
  college_name: string;
  referral_code: string;
  upi_id: string;
  profit_percentage: number;
  total_withdrawn: number;
  created_at: string;
}

const WA_TEMPLATES = [
  // --- MALE PAYMENT RECOVERY TEMPLATES ---
  {
    id: 'male_payment_fomo',
    gender: 'male',
    label: 'Match Alert / FOMO (High Conversion)',
    desc: 'For males who created profile but stopped before paying',
    text: (name: string, link: string) =>
      `Hey ${name}! 👋 We noticed you started setting up your Cupid profile but didn't complete the membership step. Several verified female profiles from your college are waiting to connect with you! Complete your access here: ${link} and get approved instantly. Need any help with UPI?`
  },
  {
    id: 'male_discount_offer',
    gender: 'male',
    label: 'Special Deal / 1-Month VIP Access',
    desc: 'Offers VIP perks & priority visibility',
    text: (name: string, link: string) =>
      `Hi ${name}, team Cupid here! 💖 Activate your 1-Month VIP access today and enjoy unlimited likes + priority profile visibility for just ₹249. Tap here to complete payment: ${link}. Let us know once done so we can fast-track your approval!`
  },
  {
    id: 'male_payment_incomplete',
    gender: 'male',
    label: 'Payment Proof Missing / Drop-off',
    desc: 'Direct check-in asking for UTR or screenshot',
    text: (name: string, link: string) =>
      `Hey ${name}, your Cupid registration is almost done! We couldn't detect your payment on the portal. If you already paid, reply with your 12-digit UTR or screenshot here. If not, you can complete it here to get your profile approved: ${link}.`
  },
  {
    id: 'male_plan_expired',
    gender: 'male',
    label: 'Membership Expired / Renewal',
    desc: 'For approved males whose plan expired',
    text: (name: string, link: string) =>
      `Hey ${name}, your Cupid membership has expired! 🌟 Don't lose touch with your matches and new likes. Renew your plan here: ${link} to continue chatting and matching.`
  },

  // --- FEMALE RE-ENGAGEMENT & RETENTION TEMPLATES ---
  {
    id: 'female_inactive_7d',
    gender: 'female',
    label: 'Inactive > 1 Week / We Miss You',
    desc: 'Tells female that new guys joined her campus',
    text: (name: string, link: string) =>
      `Hey ${name}! ✨ We missed you on Cupid! New genuine guys from your college have joined and are eager to connect with you. Hop back onto Cupid here: ${link} to see your latest likes and messages!`
  },
  {
    id: 'female_zero_matches',
    gender: 'female',
    label: 'Zero Matches / Start Swiping',
    desc: 'Encourages female user to send likes & find dates',
    text: (name: string, link: string) =>
      `Hi ${name}! 💖 Your Cupid profile is active and verified! Great guys are waiting to match with you. Open Cupid here: ${link}, start swiping and send a few likes to find your perfect match today!`
  },
  {
    id: 'female_deleted_comeback',
    gender: 'female',
    label: 'Account Deleted / Welcome Back',
    desc: 'Reactivation invite for deleted/archived females',
    text: (name: string, link: string) =>
      `Hey ${name}, we noticed you stepped away from Cupid! 🌸 We'd love to welcome you back. Verified guys from your campus are on the app every day. You can reactivate anytime by simply logging back in here: ${link}. Hope to see you back soon!`
  },
  {
    id: 'female_pending_photos',
    gender: 'female',
    label: 'Complete Profile Photos for Fast Approval',
    desc: 'For pending females missing good photos/details',
    text: (name: string, link: string) =>
      `Hi ${name}! 📸 Your Cupid profile is almost ready for approval. Just open Cupid here: ${link} and make sure your photos and bio are up to date so our team can approve your profile immediately!`
  },
  {
    id: 'female_general_checkin',
    gender: 'female',
    label: 'Friendly Check-in / Profiles Online',
    desc: 'General friendly outreach to boost activity',
    text: (name: string, link: string) =>
      `Hi ${name}! Hope you're doing great. Cupid has tons of new verified profiles active around you right now. Check out who's online and find your match today: ${link}!`
  }
];

export default function AdminDashboard() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<any[]>([]);
  const [allProfiles, setAllProfiles] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [filter, setFilter] = useState<FilterType>('overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, archive: 0, verification: 0, reports: 0 });
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [screenshotModal, setScreenshotModal] = useState<string | null>(null);
  const [genderTab, setGenderTab] = useState<'female' | 'male' | 'others'>('female');
  const [searchQuery, setSearchQuery] = useState('');

  // Rejection modal states
  const [rejectingProfile, setRejectingProfile] = useState<{ id: string; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('incomplete');

  // Archive details & matches states
  const [expandedProfileId, setExpandedProfileId] = useState<string | null>(null);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [matches, setMatches] = useState<any[]>([]);

  // Silent Read-Only Match Chat Inspector modal state
  const [chatInspectModal, setChatInspectModal] = useState<{
    matchId: string;
    userA: any;
    userB: any;
  } | null>(null);
  const [chatInspectMessages, setChatInspectMessages] = useState<any[]>([]);
  const [loadingChatInspect, setLoadingChatInspect] = useState(false);

  // Bulk Email states
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailRecipientFilter, setEmailRecipientFilter] = useState<'all' | 'expired_males' | 'deleted'>('all');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailJsServiceId, setEmailJsServiceId] = useState('');
  const [emailJsTemplateId, setEmailJsTemplateId] = useState('');
  const [emailJsPublicKey, setEmailJsPublicKey] = useState('');

  // Global App settings states
  const [malePrice, setMalePrice] = useState(99);
  const [femalePrice, setFemalePrice] = useState(0);
  const [savingSettings, setSavingSettings] = useState(false);

  // Agents tab state
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agentsLoading, setAgentsLoading] = useState(false);
  const [newAgent, setNewAgent] = useState({ name: '', username: '', password: '', college_name: '', referral_code: '', profit_percentage: 20 });
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [deletingAgent, setDeletingAgent] = useState<string | null>(null);
  const [overridePlans, setOverridePlans] = useState<{[userId: string]: string}>({});
  const [viewingAgentUsers, setViewingAgentUsers] = useState<any[] | null>(null);
  const [viewingAgentLoading, setViewingAgentLoading] = useState(false);
  const [viewingAgentName, setViewingAgentName] = useState<string | null>(null);
  const [viewingAgentMeta, setViewingAgentMeta] = useState<any | null>(null);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(false);
  const [payingWithdrawal, setPayingWithdrawal] = useState<string | null>(null);
  const [viewingUpiFor, setViewingUpiFor] = useState<any | null>(null);

  // YouPI UPI Auto-Verify Gateway states
  const [youpiObservations, setYoupiObservations] = useState<any[]>([]);
  const [loadingYoupi, setLoadingYoupi] = useState(false);
  const [simulatedSms, setSimulatedSms] = useState('');
  const [simulating, setSimulating] = useState(false);
  const [simulationResult, setSimulationResult] = useState<any>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // WhatsApp Outreach Hub states
  const [waGenderFilter, setWaGenderFilter] = useState<'males' | 'females' | 'all'>('males');
  const [waSubFilter, setWaSubFilter] = useState<string>('unpaid_dropped');
  const [waContactFilter, setWaContactFilter] = useState<'all' | 'not_contacted' | 'contacted'>('all');
  const [waSearchQuery, setWaSearchQuery] = useState('');
  const [waUserTemplateSelection, setWaUserTemplateSelection] = useState<Record<string, string>>({});
  
  // WhatsApp Custom Preview / Edit Modal
  const [waModalProfile, setWaModalProfile] = useState<any | null>(null);
  const [waModalTemplateId, setWaModalTemplateId] = useState<string>('male_payment_fomo');
  const [waModalCustomMessage, setWaModalCustomMessage] = useState<string>('');
  const [waModalAutoReject, setWaModalAutoReject] = useState<boolean>(true);

  // Pure UI list windowing so mobile never freezes mounting 400+ heavy profile cards at once
  const [displayLimit, setDisplayLimit] = useState<number>(25);

  useEffect(() => {
    setDisplayLimit(25);
  }, [filter, genderTab, searchQuery, waGenderFilter, waSubFilter, waContactFilter, waSearchQuery]);

  const getWaLinkForUser = (profile: any) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://cupidswipe.in';
    if (isMale(profile?.gender) && profile?.status !== 'approved') {
      return `${origin}/payment`;
    }
    return `${origin}/browse`;
  };

  const cleanPhoneForWhatsApp = (rawPhone: string) => {
    const digits = String(rawPhone || '').replace(/\D/g, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 12 && digits.startsWith('91')) return digits;
    return digits;
  };

  const getEffectiveTemplate = (profile: any, templateIdOverride?: string) => {
    const isM = isMale(profile?.gender);
    const chosenId = templateIdOverride || waUserTemplateSelection[profile?.id] || (isM ? 'male_payment_fomo' : 'female_inactive_7d');
    return WA_TEMPLATES.find(t => t.id === chosenId) || (isM ? WA_TEMPLATES[0] : WA_TEMPLATES[4]);
  };

  const getWaUrl = (profile: any, templateIdOverride?: string, customText?: string) => {
    const phone = getProfilePhone(profile);
    if (!phone) return null;
    const formattedPhone = cleanPhoneForWhatsApp(phone);
    if (!formattedPhone || formattedPhone.length < 10) return null;
    const firstName = profile?.full_name ? profile.full_name.trim().split(' ')[0] : 'there';
    const link = getWaLinkForUser(profile);
    const template = getEffectiveTemplate(profile, templateIdOverride);
    const messageText = customText && customText.trim() ? customText.trim() : template.text(firstName, link);
    return `https://wa.me/${formattedPhone}?text=${encodeURIComponent(messageText)}`;
  };

  const handleMarkContacted = async (profile: any, templateId: string) => {
    try {
      const now = new Date().toISOString();
      const existingPrompts = (profile.prompts || []).filter(
        (pr: any) => pr.question !== '_metadata_whatsapp_sent' && pr.question !== '_metadata_whatsapp_reason'
      );
      const updatedPrompts = [
        ...existingPrompts,
        { question: '_metadata_whatsapp_sent', answer: now },
        { question: '_metadata_whatsapp_reason', answer: templateId }
      ];
      const updates = { prompts: updatedPrompts };
      await callAdminApi({ userId: profile.id, updates });
      updateProfileInState(profile.id, updates);
      toast.success(`WhatsApp opened for ${profile.full_name || 'User'}!`);
    } catch (err: any) {
      console.error('Failed to record WhatsApp outreach:', err);
    }
  };

  const handleSendAndReject = async (profile: any, templateId: string) => {
    try {
      const now = new Date().toISOString();
      const existingPrompts = (profile.prompts || []).filter(
        (pr: any) => pr.question !== '_metadata_whatsapp_sent' && pr.question !== '_metadata_whatsapp_reason'
      );
      const updatedPrompts = [
        ...existingPrompts,
        { question: '_metadata_whatsapp_sent', answer: now },
        { question: '_metadata_whatsapp_reason', answer: templateId }
      ];
      const updates = {
        status: 'rejected',
        prompts: updatedPrompts
      };
      await callAdminApi({ userId: profile.id, updates });
      updateProfileInState(profile.id, updates);
      toast.success(`${profile.full_name || 'User'} rejected & removed from Pending queue!`);
    } catch (err: any) {
      toast.error('Failed to update status: ' + (err.message || 'Error'));
    }
  };

  const openWhatsAppOutreach = async (profile: any, templateIdOverride?: string, customText?: string, shouldAutoReject: boolean = false) => {
    const waUrl = getWaUrl(profile, templateIdOverride, customText);
    if (!waUrl) {
      toast.error(`No valid phone number for ${profile.full_name || 'this user'}.`);
      return;
    }

    // Open WhatsApp immediately synchronously in the user event
    window.open(waUrl, '_blank');

    const template = getEffectiveTemplate(profile, templateIdOverride);
    if (shouldAutoReject && profile.status === 'pending') {
      await handleSendAndReject(profile, template.id);
    } else {
      await handleMarkContacted(profile, template.id);
    }

    if (waModalProfile?.id === profile.id) {
      setWaModalProfile(null);
    }
  };

  const getFilteredWaProfiles = () => {
    const now = new Date();
    return allProfiles.filter(p => {
      const phone = getProfilePhone(p);
      const male = isMale(p.gender);
      const female = isFemale(p.gender);

      // 1. Gender filter
      if (waGenderFilter === 'males' && !male) return false;
      if (waGenderFilter === 'females' && !female) return false;

      // 2. Sub-scenario filter
      if (waGenderFilter === 'males') {
        if (waSubFilter === 'unpaid_dropped') {
          // Left at payment: pending and no payment_screenshot
          if (!(p.status === 'pending' && !p.payment_screenshot)) return false;
        } else if (waSubFilter === 'invalid_rejected') {
          // Rejected
          if (p.status !== 'rejected') return false;
        } else if (waSubFilter === 'expired') {
          // Expired plan
          const isExpired = p.status === 'expired' || (p.expires_at && new Date(p.expires_at) < now);
          if (!isExpired) return false;
        }
      } else if (waGenderFilter === 'females') {
        const daysInactive = p.created_at ? Math.floor((now.getTime() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24)) : 0;
        const matchCount = p.match_count || 0;

        if (waSubFilter === 'inactive_7d') {
          // Inactive > 7 days
          if (daysInactive < 7) return false;
        } else if (waSubFilter === 'zero_matches') {
          // 0 matches
          if (matchCount > 0) return false;
        } else if (waSubFilter === 'pending_female') {
          // Pending
          if (p.status !== 'pending') return false;
        } else if (waSubFilter === 'deleted_archived') {
          // Archived / deleted
          if (p.status !== 'archived') return false;
        }
      }

      // 3. Contact status filter
      const isContacted = !!p.prompts?.some((pr: any) => pr.question === '_metadata_whatsapp_sent');
      if (waContactFilter === 'not_contacted' && isContacted) return false;
      if (waContactFilter === 'contacted' && !isContacted) return false;

      // 4. Search query
      if (waSearchQuery.trim()) {
        const q = waSearchQuery.toLowerCase().trim();
        const name = (p.full_name || '').toLowerCase();
        const college = (getProfileCollege(p) || '').toLowerCase();
        const city = (p.city || '').toLowerCase();
        const phoneNum = phone.toLowerCase();
        if (!name.includes(q) && !college.includes(q) && !city.includes(q) && !phoneNum.includes(q)) {
          return false;
        }
      }

      return true;
    });
  };

  useEffect(() => {
    const verifyAdminAccess = async () => {
      const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'cupid.livepro@gmail.com';
      const { data: { session } } = await supabase.auth.getSession();

      if (!session || session.user.email?.toLowerCase() !== adminEmail.toLowerCase()) {
        router.push('/admin');
        return;
      }

      if (typeof window !== 'undefined') {
        setEmailJsServiceId(localStorage.getItem('cupid_ejs_service') || '');
        setEmailJsTemplateId(localStorage.getItem('cupid_ejs_template') || '');
        setEmailJsPublicKey(localStorage.getItem('cupid_ejs_public') || '');
      }

      try {
        const config = await fetchAppConfig();
        setMalePrice(config.malePrice);
        setFemalePrice(config.femalePrice);
      } catch (err) {
        console.warn('Failed to load app config', err);
      }
    };

    verifyAdminAccess();
  }, [router]);

  const isMale = (g: string) => {
    if (!g) return false;
    const lower = g.toLowerCase();
    return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
  };

  const isFemale = (g: string) => {
    if (!g) return false;
    const lower = g.toLowerCase();
    return lower === 'female' || lower === 'woman' || lower === 'girl' || lower === 'f';
  };

  const getProfileEmail = (p: any) => {
    if (!p) return '';
    return p.email || p.prompts?.find((pr: any) => pr.question === '_metadata_email')?.answer || '';
  };

  const getProfilePhone = (p: any) => {
    if (!p) return '';
    return p.phone || p.prompts?.find((pr: any) => pr.question === '_metadata_phone')?.answer || '';
  };

  const getProfileCollege = (p: any) => {
    if (!p) return '';
    return p.prompts?.find((pr: any) => pr.question === '_metadata_college')?.answer || '';
  };

  const getProfileInstagram = (p: any) => {
    if (!p) return '';
    return p.prompts?.find((pr: any) => pr.question === '_metadata_instagram')?.answer || '';
  };

  const getInstagramLink = (p: any) => {
    const handle = getProfileInstagram(p);
    if (!handle) return '';
    const trimmed = handle.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }
    return `https://instagram.com/${trimmed.replace(/^@/, '')}`;
  };

  useEffect(() => {
    setGenderTab('female'); // reset gender tab whenever filter changes
    setSearchQuery(''); // reset search query whenever filter changes
    if (filter === 'reports') {
      fetchReports();
    } else if (filter === 'agents') {
      fetchAgents();
      fetchWithdrawals();
    } else {
      fetchProfiles();
    }
  }, [filter]);

  const getAdminToken = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push('/admin');
      throw new Error('Not authenticated');
    }
    return session.access_token;
  };

  const fetchAgents = async () => {
    setAgentsLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin-agents', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) setAgents(data.agents || []);
      else toast.error(data.error || 'Failed to fetch agents');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setAgentsLoading(false);
    }
  };

  const createAgent = async () => {
    if (!newAgent.name || !newAgent.username || !newAgent.password || !newAgent.college_name || !newAgent.referral_code) {
      toast.error('Fill in all agent details');
      return;
    }
    setCreatingAgent(true);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'create', agentData: newAgent })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Agent "${newAgent.username}" created!`);
        setNewAgent({ name: '', username: '', password: '', college_name: '', referral_code: '', profit_percentage: 20 });
        fetchAgents();
      } else {
        toast.error(data.error || 'Failed to create agent');
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCreatingAgent(false);
    }
  };

  const deleteAgent = async (agentId: string, username: string) => {
    if (!window.confirm(`Delete agent "${username}"? This cannot be undone.`)) return;
    setDeletingAgent(agentId);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'delete', agentId })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`Agent "${username}" deleted.`);
        fetchAgents();
      } else {
        toast.error(data.error || 'Failed to delete agent');
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeletingAgent(null);
    }
  };

  const viewAgentUsers = (ag: any) => {
    setViewingAgentName(ag.name);
    setViewingAgentMeta(ag);
    setViewingAgentLoading(true);
    try {
      const users = allProfiles.filter((p: any) => p.referred_by === ag.referral_code);
      setViewingAgentUsers(users);
    } catch (err: any) {
      toast.error('Failed to load users');
    } finally {
      setViewingAgentLoading(false);
    }
  };

  const fetchWithdrawals = async () => {
    setWithdrawalsLoading(true);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin-agents?type=withdrawals', { headers: { 'Authorization': `Bearer ${token}` } });
      const data = await res.json();
      if (res.ok) setWithdrawals(data.withdrawals || []);
      else toast.error(data.error || 'Failed to fetch withdrawals');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setWithdrawalsLoading(false);
    }
  };

  const payWithdrawal = async (withdrawalId: string) => {
    setPayingWithdrawal(withdrawalId);
    try {
      const token = await getAdminToken();
      const res = await fetch('/api/admin-agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'pay_withdrawal', withdrawalId })
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Withdrawal marked as paid! Agent balance updated.');
        setViewingUpiFor(null);
        fetchWithdrawals();
      } else {
        toast.error(data.error || 'Failed to mark as paid');
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setPayingWithdrawal(null);
    }
  };

  const callAdminApi = async (body: any) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push('/admin');
      throw new Error('Not authenticated');
    }
    const token = session.access_token;
    const res = await fetch('/api/admin-profiles', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'API call failed');
    }
    return data;
  };

  // Optimistic local state update — removes a profile from the displayed list
  // so the page doesn't need to re-fetch after every action.
  const removeProfileFromState = (id: string) => {
    setProfiles(prev => prev.filter(p => p.id !== id));
    setAllProfiles(prev => prev.filter(p => p.id !== id));
  };

  const updateProfileInState = (id: string, updates: Record<string, any>) => {
    const applyUpdates = (p: any) => p.id === id ? { ...p, ...updates } : p;
    setProfiles(prev => prev.map(applyUpdates));
    setAllProfiles(prev => prev.map(applyUpdates));
  };

  const fetchReports = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push('/admin');
      return;
    }
    setLoading(true);
    try {
      // Fetch reports from our admin API to ensure we can resolve all profile details (bypassing RLS)
      const token = session.access_token;
      const res = await fetch('/api/admin-profiles?type=reports', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resData = await res.json();
      if (res.ok && resData.reports) {
        setReports(resData.reports);
      } else {
        // Fallback
        const { data, error } = await supabase
          .from('reports')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;

        if (data && data.length > 0) {
          const profileIds = Array.from(new Set(data.flatMap((r: any) => [r.reporter_id, r.reported_id])));
          const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, full_name, photos, status, prompts')
            .in('id', profileIds);

          const profilesMap = (profilesData || []).reduce((acc: any, p: any) => {
            acc[p.id] = p;
            return acc;
          }, {});

          const enrichedReports = data.map((r: any) => ({
            ...r,
            reporter: profilesMap[r.reporter_id] || { full_name: 'Unknown User' },
            reported: profilesMap[r.reported_id] || { full_name: 'Unknown User' }
          }));

          setReports(enrichedReports);
        } else {
          setReports([]);
        }
      }
    } catch (err: any) {
      console.error('Error fetching reports:', err.message);
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const banUser = async (userId: string, fullName: string) => {
    if (!window.confirm(`Are you sure you want to ban and suspend ${fullName}?`)) return;
    setActionLoading(userId + '_ban');
    try {
      await callAdminApi({ action: 'ban', userId });
      toast.success(` ${fullName} has been suspended and matches/likes have been removed.`);
      
      if (filter === 'reports') {
        fetchReports();
      } else {
        // Optimistically update status — no page refresh
        updateProfileInState(userId, { status: 'rejected' });
      }
    } catch (err: any) {
      toast.error('Failed to suspend user: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const deleteProfilePermanently = async (userId: string, fullName: string) => {
    if (!window.confirm(` WARNING: Are you sure you want to PERMANENTLY delete ${fullName}'s profile and all associated data from the database? This action cannot be undone.`)) return;
    setActionLoading(userId + '_delete');
    try {
      await callAdminApi({ action: 'delete_permanent', userId });
      toast.success(` ${fullName}'s profile has been permanently deleted from the database.`);
      // Remove from local state immediately — no need to re-fetch
      removeProfileFromState(userId);
    } catch (err: any) {
      toast.error('Failed to delete profile: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const dismissReport = async (reportId: string) => {
    if (!window.confirm('Are you sure you want to dismiss this report?')) return;
    try {
      await callAdminApi({ action: 'dismiss_report', reportId });
      toast.success('Report dismissed.');
      fetchReports();
    } catch (err: any) {
      toast.error('Failed to dismiss report: ' + err.message);
    }
  };

  const fetchProfiles = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push('/admin');
      return;
    }
    setLoading(true);

    // Use the admin API route (service role key) to bypass RLS and see ALL profiles
    const token = session.access_token;
    let all: any[] = [];
    try {
      const res = await fetch('/api/admin-profiles', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resData = await res.json();
      if (res.ok && resData.profiles) {
        all = resData.profiles;
      } else {
        // Fallback to direct query (may be RLS-limited but better than nothing)
        const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
        all = data || [];
      }
    } catch {
      const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
      all = data || [];
    }
    setAllProfiles(all);

    const now = new Date();
    
    // Compute list based on current filter
    let filtered: any[] = [];
    if (filter === 'all') {
      filtered = all;
    } else if (filter === 'pending') {
      filtered = all.filter(p => p.status === 'pending');
    } else if (filter === 'approved') {
      // Exclude expired males
      filtered = all.filter(p => p.status === 'approved' && !(isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now));
    } else if (filter === 'rejected') {
      filtered = all.filter(p => p.status === 'rejected');
    } else if (filter === 'archive') {
      // Expired males OR archived status
      filtered = all.filter(p => 
        p.status === 'archived' || 
        p.status === 'expired' ||
        (p.status === 'approved' && isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now)
      );
    } else if (filter === 'verification') {
      filtered = all.filter(p => {
        const vStatus = p.prompts?.find((x: any) => x.question === '_metadata_verification_status')?.answer;
        return vStatus === 'pending';
      });
    } else if (filter === 'settings' || filter === 'reports' || filter === 'overview' || filter === 'youpi' || filter === 'whatsapp') {
      filtered = [];
    }

    if (filter === 'youpi') {
      fetchYoupiObservations();
    }

    // Sort: payment_screenshot first, then created_at desc
    filtered.sort((a, b) => {
      const hasA = !!a.payment_screenshot;
      const hasB = !!b.payment_screenshot;
      if (hasA && !hasB) return -1;
      if (!hasA && hasB) return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

    setProfiles(filtered);

    // Compute metrics
    const pendingCount = all.filter(p => p.status === 'pending').length;
    const approvedCount = all.filter(p => p.status === 'approved' && !(isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now)).length;
    const rejectedCount = all.filter(p => p.status === 'rejected').length;
    const archiveCount = all.filter(p => 
      p.status === 'archived' || 
      p.status === 'expired' ||
      (p.status === 'approved' && isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now)
    ).length;
    const verificationCount = all.filter(p => {
      const vStatus = p.prompts?.find((x: any) => x.question === '_metadata_verification_status')?.answer;
      return vStatus === 'pending';
    }).length;

    // Fetch reports count
    const { count: reportsCount } = await supabase.from('reports').select('*', { count: 'exact', head: true });

    setStats({
      total: all.length,
      pending: pendingCount,
      approved: approvedCount,
      rejected: rejectedCount,
      archive: archiveCount,
      verification: verificationCount,
      reports: reportsCount || 0
    });
    setLoading(false);
  };

  // Get a signed URL for the payment screenshot (works for private buckets)
  const viewScreenshot = async (screenshotUrl: string) => {
    try {
      if (screenshotUrl.startsWith('http')) {
        setScreenshotModal(screenshotUrl);
        return;
      }
      const { data, error } = await supabase.storage
        .from('payment-screenshots')
        .createSignedUrl(screenshotUrl, 60 * 5); // 5 min expiry
      if (error || !data?.signedUrl) {
        toast.error('Could not load screenshot. Check bucket policies.');
        return;
      }
      setScreenshotModal(data.signedUrl);
    } catch {
      toast.error('Failed to load screenshot');
    }
  };

  const sendNotificationEmail = async ({ to, subject, htmlBody }: { to: string[]; subject: string; htmlBody: string }) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // 1. Try sending via Gmail SMTP first
      const smtpRes = await fetch('/api/send-bulk-email', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to,
          subject,
          html: htmlBody
        })
      });
      const smtpData = await smtpRes.json();
      if (smtpRes.ok && smtpData.success && smtpData.failed === 0) {
        toast.success('Notification email sent successfully via Gmail SMTP!');
        return;
      }
      
      // If SMTP is not configured or failed, fallback to EmailJS
      console.log('Gmail SMTP failed or not configured, falling back to EmailJS...');
      const ejsRes = await fetch('/api/send-bulk-emailjs', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          serviceId: emailJsServiceId,
          templateId: emailJsTemplateId,
          publicKey: emailJsPublicKey,
          to,
          subject,
          htmlBody
        })
      });
      const ejsData = await ejsRes.json();
      if (!ejsRes.ok) {
        throw new Error(ejsData.error || 'Server error');
      }
      if (ejsData.failed > 0) {
        throw new Error(ejsData.errors?.join(', ') || 'Failed to send');
      }
      toast.success('Notification email sent successfully via EmailJS!');
    } catch (err: any) {
      console.error('Email dispatch failed:', err);
      toast.error('Email notify failed: ' + err.message + '. Please check GMAIL credentials in .env.local or EmailJS settings.', { duration: 6000 });
    }
  };

  const approve = async (id: string, name: string, selectedPlanOverride?: string) => {
    setActionLoading(id + '_approve');
    try {
      const { data: pData } = await supabase.from('profiles').select('gender, prompts').eq('id', id).single();
      const gender = pData?.gender || '';
      const email = getProfileEmail(pData);
      
      const now = new Date();
      let expires_at = null;
      let planDays = 30;
      let planAmount = 249;

      const planPrompt = pData?.prompts?.find((pr: any) => pr.question === '_metadata_selected_plan');
      const selectedPlan = selectedPlanOverride || planPrompt?.answer || '30days';

      if (selectedPlan === '1day') {
        planDays = 1;
        planAmount = 49;
      } else if (selectedPlan === '7days') {
        planDays = 7;
        planAmount = 99;
      } else if (selectedPlan === '15days') {
        planDays = 15;
        planAmount = 149;
      } else {
        planDays = 30;
        planAmount = 249;
      }

      if (isMale(gender)) {
        const expires = new Date(now.getTime() + planDays * 24 * 60 * 60 * 1000);
        expires_at = expires.toISOString();
      }

      const pricePaid = isMale(gender) ? planAmount : 0;
      const updatedPrompts = (pData?.prompts || []).filter((pr: any) => pr.question !== '_metadata_amount_paid');
      updatedPrompts.push({ question: '_metadata_amount_paid', answer: String(pricePaid) });

      await callAdminApi({
        userId: id,
        updates: { 
          status: 'approved', 
          approved_at: now.toISOString(), 
          expires_at,
          prompts: updatedPrompts
        }
      });
      
      const planMsg = isMale(gender) ? `live for ${planDays} days!` : 'live with Lifetime plan!';
      toast.success(` ${name}'s profile is now ${planMsg}`);
      
      if (email) {
        await sendNotificationEmail({
          to: [email],
          subject: 'Congratulations! Your Cupid Profile is Approved ',
          htmlBody: getApprovalEmailHtml(name)
        });
      }
      
      // Optimistically update local state — no page refresh needed
      updateProfileInState(id, { status: 'approved', approved_at: now.toISOString(), expires_at });
    } catch (err: any) {
      toast.error('Failed to approve: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const reject = (id: string, name: string) => {
    setRejectReason('incomplete');
    setRejectingProfile({ id, name });
  };

  const handleRejectConfirm = async () => {
    if (!rejectingProfile) return;
    const { id, name } = rejectingProfile;
    setActionLoading(id + '_reject');
    setRejectingProfile(null);
    try {
      const { data: pData } = await supabase.from('profiles').select('prompts').eq('id', id).single();
      const email = getProfileEmail(pData);
      
      await callAdminApi({ userId: id, updates: { status: 'rejected' } });
      toast.success(`${name}'s profile rejected.`);
      
      if (email) {
        let subject = 'Important update regarding your Cupid Account ';
        let htmlBody = '';
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://cupidswipe.in';
        if (rejectReason === 'suspicious') {
          subject = 'Important update regarding your Cupid Account ';
          htmlBody = getSuspiciousProfileEmailHtml(name, origin);
        } else if (rejectReason === 'incomplete') {
          subject = 'Action Required: Update your Cupid Profile details ';
          htmlBody = getIncompleteProfileEmailHtml(name, origin);
        } else if (rejectReason === 'wrong_payment') {
          subject = 'Action Required: Invalid Payment Proof Uploaded ';
          htmlBody = getWrongPaymentEmailHtml(name, origin);
        } else if (rejectReason === 'fake_photos') {
          subject = 'Action Required: Please Upload Real Photos on Cupid ';
          htmlBody = getFakePhotosEmailHtml(name, origin);
        } else {
          subject = 'Account status update from Cupid ';
          htmlBody = getGeneralRejectionEmailHtml(name, origin);
        }
        
        await sendNotificationEmail({
          to: [email],
          subject,
          htmlBody
        });
        toast.success(`Personalized rejection email sent to ${email}`);
      }
      
      // Optimistically update local state
      updateProfileInState(id, { status: 'rejected' });
    } catch (err: any) {
      toast.error('Failed to reject: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const sendPaymentReminder = async (id: string, name: string) => {
    setActionLoading(id + '_reminder');
    try {
      const { data: pData } = await supabase.from('profiles').select('prompts').eq('id', id).single();
      const email = getProfileEmail(pData);
      
      if (!email) {
        toast.error('No email address found for this user.');
        return;
      }

      await sendNotificationEmail({
        to: [email],
        subject: 'Action Required: Complete Your Cupid Profile Payment ',
        htmlBody: getPaymentReminderEmailHtml(name, window.location.origin)
      });
      
      // Mark as reminded in prompts
      const updatedPrompts = (pData?.prompts || []).filter((pr: any) => pr.question !== '_metadata_payment_reminded');
      updatedPrompts.push({ question: '_metadata_payment_reminded', answer: 'true' });
      await callAdminApi({ userId: id, updates: { prompts: updatedPrompts } });
      
      toast.success(`Payment reminder email sent to ${name} (${email})!`);
      // Optimistically mark as reminded in local state
      updateProfileInState(id, { prompts: updatedPrompts });
    } catch (err: any) {
      toast.error('Failed to send reminder: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const renewPlan = async (id: string, name: string, selectedPlanOverride?: string) => {
    setActionLoading(id + '_renew');
    try {
      const { data: pData } = await supabase.from('profiles').select('gender, prompts').eq('id', id).single();
      const gender = pData?.gender || '';
      const email = getProfileEmail(pData);
      
      const now = new Date();
      let expires_at = null;
      let planDays = 30;
      let planAmount = 249;

      const planPrompt = pData?.prompts?.find((pr: any) => pr.question === '_metadata_selected_plan');
      const selectedPlan = selectedPlanOverride || planPrompt?.answer || '30days';

      if (selectedPlan === '1day') {
        planDays = 1;
        planAmount = 49;
      } else if (selectedPlan === '7days') {
        planDays = 7;
        planAmount = 99;
      } else if (selectedPlan === '15days') {
        planDays = 15;
        planAmount = 149;
      } else {
        planDays = 30;
        planAmount = 249;
      }

      if (isMale(gender)) {
        const expires = new Date(now.getTime() + planDays * 24 * 60 * 60 * 1000);
        expires_at = expires.toISOString();
      }

      const existingAmountPaidPrompt = pData?.prompts?.find((pr: any) => pr.question === '_metadata_amount_paid');
      const existingAmount = existingAmountPaidPrompt ? Number(existingAmountPaidPrompt.answer) || 0 : 0;
      const newAmount = existingAmount + (isMale(gender) ? planAmount : 0);

      const updatedPrompts = (pData?.prompts || []).filter((pr: any) => pr.question !== '_metadata_amount_paid');
      updatedPrompts.push({ question: '_metadata_amount_paid', answer: String(newAmount) });

      await callAdminApi({
        userId: id,
        updates: { 
          status: 'approved', 
          approved_at: now.toISOString(), 
          expires_at,
          prompts: updatedPrompts
        }
      });
      
      const planMsg = isMale(gender) ? `renewed for ${planDays} days!` : 'renewed with Lifetime plan!';
      toast.success(` Plan for ${name} ${planMsg}`);
      
      if (email) {
        await sendNotificationEmail({
          to: [email],
          subject: 'Your Cupid Premium Plan has been Renewed! ',
          htmlBody: getRenewalEmailHtml(name)
        });
      }
      
      // Optimistically update local state
      updateProfileInState(id, { status: 'approved', approved_at: now.toISOString(), expires_at, prompts: updatedPrompts });
    } catch (err: any) {
      toast.error('Failed to renew plan: ' + err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleApproveVerification = async (profileId: string, fullName: string) => {
    setActionLoading(profileId + '_approve_ver');
    try {
      const { data: profile } = await supabase.from('profiles').select('prompts').eq('id', profileId).single();
      if (!profile) throw new Error('Profile not found');
      
      const updatedPrompts = (profile.prompts || []).filter(
        (p: any) => p.question !== '_metadata_verified' && p.question !== '_metadata_verification_status'
      );
      updatedPrompts.push({ question: '_metadata_verified', answer: 'true' });
      updatedPrompts.push({ question: '_metadata_verification_status', answer: 'approved' });
      
      await callAdminApi({
        userId: profileId,
        updates: { prompts: updatedPrompts }
      });
      
      toast.success(`Verification approved for ${fullName}!`);
      
      const email = getProfileEmail(profile);
      if (email) {
        await sendNotificationEmail({
          to: [email],
          subject: 'Your Profile is Now Verified on Cupid! ',
          htmlBody: getVerificationEmailHtml(fullName)
        });
      }
      
      // Optimistically remove from verification queue
      removeProfileFromState(profileId);
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve verification');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectVerification = async (profileId: string, fullName: string) => {
    setActionLoading(profileId + '_reject_ver');
    try {
      const { data: profile } = await supabase.from('profiles').select('prompts').eq('id', profileId).single();
      if (!profile) throw new Error('Profile not found');
      
      const updatedPrompts = (profile.prompts || []).filter(
        (p: any) => p.question !== '_metadata_verified' && p.question !== '_metadata_verification_status'
      );
      updatedPrompts.push({ question: '_metadata_verified', answer: 'false' });
      updatedPrompts.push({ question: '_metadata_verification_status', answer: 'rejected' });
      
      await callAdminApi({
        userId: profileId,
        updates: { prompts: updatedPrompts }
      });

      toast.success(`Verification rejected for ${fullName}.`);
      removeProfileFromState(profileId);
    } catch (err: any) {
      toast.error(err.message || 'Failed to reject verification');
    } finally {
      setActionLoading(null);
    }
  };

  const saveAppSettings = async () => {
    setSavingSettings(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      let adminProfileId = user?.id;
      let adminProfile = null;

      if (adminProfileId) {
        const { data } = await supabase.from('profiles').select('id, prompts').eq('id', adminProfileId).maybeSingle();
        adminProfile = data;
      }

      if (!adminProfile) {
        // Fallback: search by full name
        const { data } = await supabase
          .from('profiles')
          .select('id, prompts')
          .eq('full_name', 'Cupid Admin')
          .maybeSingle();
        adminProfile = data;
        adminProfileId = data?.id;
      }

      if (!adminProfile || !adminProfileId) {
        throw new Error('Admin profile row not found in database. Please contact support.');
      }
      
      const updatedPrompts = (adminProfile.prompts || []).filter((p: any) => p.question !== '_metadata_app_config');
      updatedPrompts.push({
        question: '_metadata_app_config',
        answer: JSON.stringify({ malePrice: Number(malePrice), femalePrice: 0 })
      });
      
      await callAdminApi({
        userId: adminProfileId,
        updates: { 
          prompts: updatedPrompts,
          full_name: 'Cupid Admin'
        }
      });

      toast.success('App pricing settings updated globally!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save settings');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExpandProfile = async (userId: string) => {
    if (expandedProfileId === userId) {
      setExpandedProfileId(null);
      setMatches([]);
      return;
    }
    setExpandedProfileId(userId);
    setLoadingMatches(true);
    setMatches([]);
    try {
      const token = await getAdminToken();
      const res = await fetch(`/api/admin-profiles?type=matches&userId=${userId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch matches');
      setMatches(data.matches || []);
    } catch (err: any) {
      console.error(err);
      toast.error('Could not load match statistics');
    } finally {
      setLoadingMatches(false);
    }
  };

  const openSilentChatViewer = async (userA: any, partnerMatch: any) => {
    if (!partnerMatch?.match_id) {
      toast.error('Match ID not available for this conversation.');
      return;
    }
    setChatInspectModal({ matchId: partnerMatch.match_id, userA, userB: partnerMatch });
    setChatInspectMessages([]);
    setLoadingChatInspect(true);
    try {
      const token = await getAdminToken();
      const res = await fetch(`/api/admin-profiles?type=chat&matchId=${encodeURIComponent(partnerMatch.match_id)}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch chat');
      setChatInspectMessages(data.messages || []);
    } catch (err: any) {
      toast.error('Could not load conversation: ' + (err.message || 'Error'));
    } finally {
      setLoadingChatInspect(false);
    }
  };

  const parseInspectMessage = (content: string) => {
    if (content && content.startsWith('{"replyTo":')) {
      try {
        const parsed = JSON.parse(content);
        return { isReply: true, replyTo: parsed.replyTo, text: parsed.text || '' };
      } catch {}
    }
    return { isReply: false, replyTo: null, text: content || '' };
  };

  const getFilteredArchiveRecipients = () => {
    const now = new Date();
    // Re-filter candidates dynamically
    const archiveList = profiles.filter(p => 
      p.status === 'archived' || 
      p.status === 'expired' ||
      (p.status === 'approved' && isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now)
    );

    let filtered = archiveList;
    if (emailRecipientFilter === 'expired_males') {
      filtered = archiveList.filter(p => isMale(p.gender) && (p.status === 'expired' || (p.status === 'approved' && p.expires_at && new Date(p.expires_at) < now)));
    } else if (emailRecipientFilter === 'deleted') {
      filtered = archiveList.filter(p => p.status === 'archived');
    }

    return filtered.map(p => ({
      email: getProfileEmail(p),
      name: p.full_name || 'there'
    })).filter(item => item.email);
  };

  const handleSendBulkEmail = async () => {
    const recipients = getFilteredArchiveRecipients();
    if (recipients.length === 0) {
      toast.error('No recipients found for selection.');
      return;
    }
    if (!emailJsServiceId || !emailJsTemplateId || !emailJsPublicKey) {
      toast.error('Please enter EmailJS Service ID, Template ID, and Public Key.');
      return;
    }
    if (!emailSubject || !emailBody) {
      toast.error('Please enter subject and message body.');
      return;
    }

    setSendingEmail(true);
    
    // Persist non-secret values for convenience next time
    localStorage.setItem('cupid_ejs_service', emailJsServiceId);
    localStorage.setItem('cupid_ejs_template', emailJsTemplateId);
    localStorage.setItem('cupid_ejs_public', emailJsPublicKey);

    // Make HTML templates look premium
    const formattedHtml = `
      <div style="font-family: 'Georgia', serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; border: 1px solid #FFE5D9; border-radius: 20px; background-color: #FDF8F5; box-shadow: 0 4px 20px rgba(255,106,57,0.05);">
        <div style="text-align: center; margin-bottom: 30px;">
          <div style="display: inline-block; width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, #581C3F, #FF6A39); text-align: center; line-height: 44px; margin-bottom: 12px;">
            <span style="font-size: 22px; color: white;"></span>
          </div>
          <h1 style="color: #581C3F; font-size: 30px; font-weight: 800; font-family: 'Georgia', serif; margin: 0 0 6px 0;">Cupid</h1>
          <p style="color: #FF6A39; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.15em; margin: 0;">Connecting High-Intent Hearts</p>
        </div>
        <div style="font-family: 'Inter', sans-serif; font-size: 15px; color: #4B5563; line-height: 1.8; margin-bottom: 32px; background: white; padding: 24px; border-radius: 16px; border: 1px solid rgba(28,25,23,0.04);">
          ${emailBody.replace(/\n/g, '<br/>')}
        </div>
        <div style="border-top: 1px solid #FFE5D9; padding-top: 20px; text-align: center; font-family: 'Inter', sans-serif; font-size: 12px; color: #9CA3AF; line-height: 1.6;">
          Wishing you love,<br/>
          <strong style="color: #581C3F;">The Cupid Team</strong><br/>
          <span style="font-size: 10px; color: #D1D5DB; margin-top: 6px; display: block;">This is an automated notification from Cupid.</span>
        </div>
      </div>
    `;

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch('/api/send-bulk-emailjs', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          serviceId: emailJsServiceId,
          templateId: emailJsTemplateId,
          publicKey: emailJsPublicKey,
          to: recipients,
          subject: emailSubject,
          htmlBody: formattedHtml
        })
      });

      const data = await res.json();
      if (res.ok) {
        if (data.failed > 0) {
          toast.success(` Campaign finished! Sent: ${data.sent}, Failed: ${data.failed}`);
          console.warn('Sending errors:', data.errors);
        } else {
          toast.success(` All ${data.sent} emails sent successfully via EmailJS!`);
        }
        setEmailSubject('');
        setEmailBody('');
      } else {
        toast.error(data.error || 'Failed to send bulk email campaign');
      }
    } catch {
      toast.error('Failed to communicate with email API');
    } finally {
      setSendingEmail(false);
    }
  };

  const loadPresetTemplate = (type: 'renew' | 'miss_you') => {
    if (type === 'renew') {
      setEmailSubject('Renew Your Cupid Premium Subscription ');
      setEmailBody(`Hi {{name}},\n\nWe noticed your subscription period has ended. Extend your subscription now to continue finding verified matches with high intent.\n\nVisit your Cupid app settings panel to renew your plan today!`);
    } else {
      setEmailSubject('We miss you on Cupid, {{name}}! ');
      setEmailBody(`Hi {{name}},\n\nIt feels a bit quiet here without you. Re-activate your account anytime by logging back in. We would love to help you find your perfect match!`);
    }
  };

  const fetchYoupiObservations = async () => {
    setLoadingYoupi(true);
    try {
      const res = await fetch('/api/youpi/observer');
      const data = await res.json();
      if (data.success && Array.isArray(data.observations)) {
        setYoupiObservations(data.observations);
      }
    } catch (err) {
      console.error('Failed to fetch YouPI observations:', err);
    } finally {
      setLoadingYoupi(false);
    }
  };

  const handleSimulateSms = async () => {
    if (!simulatedSms.trim()) {
      toast.error('Please enter or select a sample bank SMS.');
      return;
    }
    setSimulating(true);
    setSimulationResult(null);
    try {
      const res = await fetch('/api/youpi/observer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: simulatedSms, source: 'SMS' }),
      });
      const data = await res.json();
      setSimulationResult(data);
      if (res.ok && data.success) {
        toast.success(`Success! Extracted ₹${data.observation?.amount} & UTR ${data.observation?.bankReferenceNumber}`);
        fetchYoupiObservations();
      } else {
        toast.error(data.error || 'Could not parse amount & 12-digit UTR from SMS');
      }
    } catch (err: any) {
      toast.error(err.message || 'Simulation failed');
    } finally {
      setSimulating(false);
    }
  };

  const copyWebhookUrl = () => {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/api/youpi/observer` : 'https://cupidswipe.in/api/youpi/observer';
    navigator.clipboard.writeText(url);
    setCopiedWebhook(true);
    toast.success('Observer Webhook URL copied!');
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  const logout = () => {
    router.push('/admin');
  };

  const STATUS_COLORS: Record<string, string> = {
    pending: '#F59E0B',
    approved: '#10B981',
    rejected: '#EF4444',
    archived: '#6B7280',
    expired: '#EF4444'
  };

  // Analytics and Earnings calculations
  const totalUsersCount = allProfiles.length;
  const maleCount = allProfiles.filter(p => isMale(p.gender)).length;
  const femaleCount = allProfiles.filter(p => isFemale(p.gender)).length;
  const otherCount = totalUsersCount - maleCount - femaleCount;

  // Compute earnings
  let lifetimeEarnings = 0;
  let monthlyEarnings = 0;
  let todayEarnings = 0;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  allProfiles.forEach(p => {
    if (p.status !== 'approved') return;
    const appDate = p.approved_at ? new Date(p.approved_at) : new Date(p.created_at);
    const isM = isMale(p.gender);
    
    // Check if there's a stored amount in prompts
    const amountPaidPrompt = p.prompts?.find((pr: any) => pr.question === '_metadata_amount_paid');
    
    let price = 0;
    if (amountPaidPrompt) {
      price = Number(amountPaidPrompt.answer) || 0;
    } else {
      // Fallback for existing users: males paid 99, females paid 0
      price = isM ? 99 : 0;
    }

    lifetimeEarnings += price;
    if (appDate >= startOfMonth) {
      monthlyEarnings += price;
    }
    if (appDate >= startOfDay) {
      todayEarnings += price;
    }
  });

  // Calculate monthly earnings history for the graph (last 6 months)
  const monthlyRevenueHistory = [];
  const monthlyUserHistory = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthLabel = d.toLocaleString('default', { month: 'short' });
    const year = d.getFullYear();
    const monthIndex = d.getMonth();
    
    const start = new Date(year, monthIndex, 1);
    const end = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);
    
    let revenue = 0;
    let usersJoined = 0;
    let usersLeft = 0;
    
    allProfiles.forEach(p => {
      const createdDate = new Date(p.created_at || now);
      if (createdDate >= start && createdDate <= end) {
        usersJoined++;
      }
      
      const isArchived = p.status === 'archived';
      const isExpired = p.status === 'expired' || (p.status === 'approved' && isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now);
      if (isArchived || isExpired) {
        const leftDate = new Date(p.updated_at || now);
        if (leftDate >= start && leftDate <= end) {
          usersLeft++;
        }
      }
      
      if (p.status === 'approved') {
        const appDate = p.approved_at ? new Date(p.approved_at) : new Date(p.created_at);
        if (appDate >= start && appDate <= end) {
          const isM = isMale(p.gender);
          const amountPaidPrompt = p.prompts?.find((pr: any) => pr.question === '_metadata_amount_paid');
          let price = 0;
          if (amountPaidPrompt) {
            price = Number(amountPaidPrompt.answer) || 0;
          } else {
            price = isM ? 99 : 0;
          }
          revenue += price;
        }
      }
    });
    
    monthlyRevenueHistory.push({ label: monthLabel, value: revenue });
    monthlyUserHistory.push({ label: monthLabel, joined: usersJoined, left: usersLeft });
  }

  const maxRevenue = Math.max(...monthlyRevenueHistory.map(h => h.value), 100);
  const maxUsers = Math.max(...monthlyUserHistory.map(h => Math.max(h.joined, h.left)), 5);

  const STAT_CARDS = [
    { label: 'Total Members', value: stats.total,    icon: Users,        bg: '#FFF0EB', color: '#FF6A39' },
    { label: 'Pending Review', value: stats.pending,  icon: Clock,        bg: '#FEF3C7', color: '#D97706' },
    { label: 'Active Profiles', value: stats.approved, icon: CheckCircle, bg: '#D1FAE5', color: '#059669' },
    { label: 'Archived / Expired', value: stats.archive, icon: Archive, bg: '#FFECE5', color: '#581C3F' },
  ];

  return (
    <>
      <ThemeColor color="#F8F7F4" />
      <style>{`
        .admin-shell { height: 100dvh; overflow-y: auto; overflow-x: hidden; overscroll-behavior-y: contain; touch-action: pan-y; -webkit-overflow-scrolling: touch; background: #F7F6F2; font-family: 'Plus Jakarta Sans', Inter, -apple-system, BlinkMacSystemFont, sans-serif; color: #111827; }
        .admin-shell *, .admin-modal-card * { box-sizing: border-box; }
        .admin-topbar { background: rgba(255,255,255,0.92); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); border-bottom: 1px solid rgba(28,25,23,0.08); padding: 12px 24px; display: flex; align-items: center; justify-content: space-between; position: sticky; top: 0; z-index: 100; }
        .admin-main { max-width: 1120px; margin: 0 auto; padding: 20px 24px 64px; }
        .admin-kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 20px; }
        .admin-tabs-bar { display: flex; align-items: center; gap: 6px; margin-bottom: 20px; background: #EFECE6; border-radius: 14px; padding: 4px; overflow-x: auto; flex-wrap: nowrap; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
        .admin-tabs-bar::-webkit-scrollbar { display: none; }
        .admin-tab-btn { flex-shrink: 0; white-space: nowrap; }
        .admin-grid-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .admin-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
        .admin-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
        .admin-split-wide { display: grid; grid-template-columns: 1.5fr 1fr; gap: 18px; }
        .admin-split-email { display: grid; grid-template-columns: 1fr 2fr; gap: 18px; }
        .admin-expanded-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
        .admin-wa-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
        .admin-wa-search { position: relative; width: 280px; }
        .admin-profile-row { padding: 18px 22px; display: flex; align-items: center; gap: 18px; }
        .admin-actions-bar { padding: 12px 22px 14px; border-top: 1px solid #F3F4F6; background: #FAFAFA; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .admin-verif-box { background: #FAF9F6; border-top: 1px solid #F3F4F6; padding: 20px; display: flex; gap: 20px; align-items: center; }
        .admin-modal-card { background: white; border-radius: 22px; padding: 28px; max-width: 500px; width: 100%; max-height: 90dvh; overflow-y: auto; overscroll-behavior-y: contain; touch-action: pan-y; box-shadow: 0 24px 80px rgba(0,0,0,0.22); }
        .admin-table-wrap { width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .admin-overview-only-header { display: block; }
        @media (max-width: 768px) {
          .admin-topbar { padding: 10px 14px; }
          .admin-brand-sub { display: none !important; }
          .admin-main { padding: 12px 12px 56px; }
          .admin-hero-title { font-size: 20px !important; margin-bottom: 2px !important; }
          .admin-hero-desc { font-size: 12px !important; margin-bottom: 14px !important; }
          .admin-overview-only-header.hide-on-subtab { display: none !important; }
          .admin-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
          .admin-kpi-grid.hide-on-subtab { display: none !important; }
          .admin-tabs-bar { position: sticky; top: 57px; z-index: 90; margin: 0 -12px 14px; padding: 6px 12px; border-radius: 0; background: rgba(247,246,242,0.95); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border-bottom: 1px solid rgba(28,25,23,0.07); }
          .admin-grid-4 { grid-template-columns: 1fr; }
          .admin-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
          .admin-grid-3 > :last-child:nth-child(odd) { grid-column: span 2; }
          .admin-grid-2, .admin-split-wide, .admin-split-email, .admin-expanded-grid { grid-template-columns: 1fr; gap: 12px; }
          .admin-wa-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
          .admin-wa-search { width: 100%; }
          .admin-profile-row { padding: 14px; gap: 12px; align-items: flex-start; }
          .admin-actions-bar { padding: 10px 14px 12px; gap: 6px; }
          .admin-actions-bar .admin-actions-spacer { display: none; }
          .admin-verif-box { flex-direction: column; align-items: stretch; padding: 14px; }
          .admin-verif-video { width: 100% !important; height: 260px !important; }
          .admin-modal-card { padding: 20px 16px; border-radius: 20px; }
          .admin-card-pad { padding: 16px !important; border-radius: 16px !important; }
          .admin-agent-form-grid { grid-template-columns: 1fr !important; }
          .admin-revenue-val { font-size: 24px !important; }
        }
      `}</style>
      <div className="admin-shell">

      {/* Screenshot modal */}
      {screenshotModal && (
        <div
          onClick={() => setScreenshotModal(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div onClick={e => e.stopPropagation()} style={{ background: 'white', borderRadius: 20, overflow: 'hidden', maxWidth: 480, width: '100%', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, color: '#111827', fontSize: 15 }}>Payment Screenshot</span>
              <div style={{ display: 'flex', gap: 8 }}>
                <a href={screenshotModal} target="_blank" rel="noreferrer" style={{ background: '#F3F4F6', borderRadius: 8, padding: '6px 12px', fontSize: 12, color: '#374151', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <ExternalLink size={12} /> Open
                </a>
                <button onClick={() => setScreenshotModal(null)} style={{ background: '#F3F4F6', border: 'none', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 12, color: '#374151' }}>✕ Close</button>
              </div>
            </div>
            <img src={screenshotModal} alt="Payment proof" style={{ width: '100%', maxHeight: 520, objectFit: 'contain', display: 'block', background: '#F9FAFB' }} />
          </div>
        </div>
      )}

      {/* Agent Users Modal */}
      {viewingAgentName !== null && (
        <div
          onClick={() => { setViewingAgentName(null); setViewingAgentMeta(null); }}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}
        >
          <div onClick={e => e.stopPropagation()} style={{ background: 'white', borderRadius: 20, overflow: 'hidden', maxWidth: 660, width: '100%', maxHeight: '85dvh', display: 'flex', flexDirection: 'column', boxShadow: '0 25px 60px rgba(0,0,0,0.3)' }}>
            {/* Modal Header */}
            <div style={{ padding: '18px 22px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 800, color: '#111827', fontSize: 16 }}> {viewingAgentName}</div>
                <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>Referral Code: <span style={{ fontWeight: 700, color: '#E65100' }}>{viewingAgentMeta?.referral_code}</span></div>
              </div>
              <button onClick={() => { setViewingAgentName(null); setViewingAgentMeta(null); }} style={{ background: '#F3F4F6', border: 'none', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontSize: 12, color: '#374151' }}>✕ Close</button>
            </div>
            {/* Balance + UPI Banner */}
            {viewingAgentMeta && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, padding: '14px 22px', background: '#F9FAFB', borderBottom: '1px solid #F3F4F6' }}>
                <div style={{ background: 'white', border: '1px solid #BBF7D0', borderRadius: 12, padding: '12px 16px' }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Withdrawable Balance</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: viewingAgentMeta.withdrawableBalance > 0 ? '#059669' : '#9CA3AF' }}>₹{viewingAgentMeta.withdrawableBalance ?? 0}</div>
                  <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 2 }}>of ₹{viewingAgentMeta.lifetimeEarnings ?? 0} total earned</div>
                </div>
                <div style={{ background: 'white', border: viewingAgentMeta.upi_id ? '1px solid #BBF7D0' : '1px solid #FDE68A', borderRadius: 12, padding: '12px 16px' }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>UPI ID</div>
                  {viewingAgentMeta.upi_id ? (
                    <div style={{ fontSize: 14, fontWeight: 800, color: '#059669' }}>✓ {viewingAgentMeta.upi_id}</div>
                  ) : (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#D97706', fontStyle: 'italic' }}> Not saved yet</div>
                  )}
                  <div style={{ fontSize: 10, color: '#9CA3AF', marginTop: 2 }}>{viewingAgentMeta.upi_id ? 'Ready for payout' : 'Agent must save UPI first'}</div>
                </div>
              </div>
            )}
            <div style={{ overflowY: 'auto', overscrollBehaviorY: 'contain', touchAction: 'pan-y', padding: '16px 22px', background: '#F9FAFB', flex: 1 }}>
              {viewingAgentLoading ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#9CA3AF' }}>Loading...</div>
              ) : viewingAgentUsers?.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#9CA3AF', fontWeight: 600 }}>No users referred yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {viewingAgentUsers?.map((u: any) => (
                    <div key={u.id} style={{ background: 'white', border: '1px solid #E5E7EB', borderRadius: 12, padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{u.full_name || 'Unknown'}</div>
                        <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{getProfileCollege(u) || 'No College'}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 999, background: u.status === 'approved' ? '#D1FAE5' : u.status === 'pending' ? '#FEF3C7' : '#FEE2E2', color: u.status === 'approved' ? '#065F46' : u.status === 'pending' ? '#92400E' : '#991B1B', textTransform: 'uppercase' }}>
                          {u.status}
                        </span>
                        {u.payment_screenshot && (
                          <button onClick={() => viewScreenshot(u.payment_screenshot)} style={{ background: '#EEF2FF', color: '#4F46E5', border: 'none', borderRadius: 8, padding: '5px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                            View Proof
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="admin-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          <img src="/logo.png" alt="Cupid Logo" style={{ width: 32, height: 32, borderRadius: 9, objectFit: 'contain', flexShrink: 0 }} />
          <span style={{ fontSize: 17, fontWeight: 800, color: '#111827', letterSpacing: '-0.02em', whiteSpace: 'nowrap' }}>Cupid Admin</span>
          <span className="admin-brand-sub" style={{ fontSize: 10, background: '#FFF3E0', color: '#E65100', borderRadius: 6, padding: '3px 8px', fontWeight: 800, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>DASHBOARD</span>
        </div>
        <button onClick={logout} style={{ background: '#F4F4F5', border: '1px solid #E4E4E7', borderRadius: 10, padding: '7px 12px', color: '#3F3F46', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, flexShrink: 0, whiteSpace: 'nowrap' }}>
          <LogOut size={14} /> Logout
        </button>
      </div>

      <div className="admin-main">
        <div className={`admin-overview-only-header ${filter !== 'overview' ? 'hide-on-subtab' : ''}`}>
          <h1 className="admin-hero-title" style={{ fontSize: 24, fontWeight: 800, color: '#111827', margin: '0 0 4px', letterSpacing: '-0.025em' }}>Member Management</h1>
          <p className="admin-hero-desc" style={{ fontSize: 13, color: '#6B7280', margin: '0 0 18px', fontWeight: 500 }}>Review payments, check deleted account archives, and manage user plans</p>
        </div>

        {/* Stats (shown cleanly on Overview on mobile so action tabs stay clutter-free at the top) */}
        <div className={`admin-kpi-grid ${filter !== 'overview' ? 'hide-on-subtab' : ''}`}>
          {STAT_CARDS.map(({ label, value, icon: Icon, bg, color }) => (
            <div key={label} style={{ background: 'white', border: '1px solid rgba(28,25,23,0.06)', borderRadius: 16, padding: '14px 16px', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={17} color={color} />
                </div>
                <span style={{ fontSize: 24, fontWeight: 800, color: '#111827', lineHeight: 1, letterSpacing: '-0.02em' }}>{value}</span>
              </div>
              <p style={{ fontSize: 12, color: '#6B7280', fontWeight: 600, margin: 0 }}>{label}</p>
            </div>
          ))}
        </div>

        {/* Filter tabs — sleek single-row sticky horizontal pill bar */}
        <div className="admin-tabs-bar">
          {(['overview', 'pending', 'approved', 'rejected', 'verification', 'whatsapp', 'reports', 'agents', 'youpi', 'settings', 'archive', 'all'] as FilterType[]).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className="admin-tab-btn"
              style={{
                padding: '7px 14px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 700,
                background: filter === f ? (f === 'whatsapp' ? '#047857' : '#18181B') : 'transparent',
                color: filter === f ? '#FFFFFF' : '#52525B',
                boxShadow: filter === f ? '0 2px 8px rgba(0,0,0,0.12)' : 'none',
                transition: 'background 0.15s ease, color 0.15s ease',
                display: 'inline-flex', alignItems: 'center', gap: 6
              }}>
              {f === 'overview' ? 'Overview' : f === 'archive' ? 'Archive' : f === 'verification' ? 'Verify' : f === 'whatsapp' ? 'WhatsApp' : f === 'settings' ? 'Settings' : f === 'reports' ? 'Reports' : f === 'agents' ? 'Agents' : f === 'youpi' ? '⚡ UPI' : f.charAt(0).toUpperCase() + f.slice(1)}
              {f === 'pending' && stats.pending > 0 && (
                <span style={{ background: 'linear-gradient(135deg, #FF7E53, #FF5A26)', color: 'white', borderRadius: 999, minWidth: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, padding: '0 5px' }}>{stats.pending}</span>
              )}
              {f === 'verification' && stats.verification > 0 && (
                <span style={{ background: 'linear-gradient(135deg, #FF7E53, #FF5A26)', color: 'white', borderRadius: 999, minWidth: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, padding: '0 5px' }}>{stats.verification}</span>
              )}
              {f === 'reports' && stats.reports > 0 && (
                <span style={{ background: '#DC2626', color: 'white', borderRadius: 999, minWidth: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, padding: '0 5px' }}>{stats.reports}</span>
              )}
              {f === 'whatsapp' && (
                <span style={{ background: '#10B981', color: 'white', borderRadius: 999, minWidth: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, padding: '0 5px' }}>
                  {allProfiles.filter(p => (isMale(p.gender) && p.status === 'pending' && !p.payment_screenshot) || (isFemale(p.gender) && p.created_at && (Date.now() - new Date(p.created_at).getTime() > 7 * 24 * 60 * 60 * 1000))).length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Bulk Email Tool inside Archive Section */}
        {filter === 'archive' && profiles.length > 0 && (
          <div style={{ background: 'white', border: '1px solid rgba(255,106,57,0.15)', borderRadius: 20, padding: 24, marginBottom: 28, boxShadow: '0 4px 20px rgba(255,106,57,0.05)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
              <div style={{ width: 34, height: 34, borderRadius: 10, background: '#FFEFEA', display: 'flex', alignItems: 'center', justifyItems: 'center', justifyContent: 'center' }}>
                <Mail size={16} color="#FF6A39" />
              </div>
              <div>
                <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111827', margin: 0 }}>Bulk Email Campaign via EmailJS</h2>
                <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>Send announcements or reminders directly to archived accounts</p>
              </div>
            </div>

            {/* EmailJS Credentials Input Grid */}
            <div className="admin-grid-4" style={{ marginBottom: 16, background: '#FAF9F6', padding: 16, borderRadius: 12, border: '1px solid rgba(28,25,23,0.05)' }}>
              <div>
                <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 4 }}>EmailJS Service ID</label>
                <input value={emailJsServiceId} onChange={e => setEmailJsServiceId(e.target.value)} placeholder="service_xxxx" style={{ width: '100%', border: '1px solid #E5E7EB', borderRadius: 8, padding: '7px 10px', fontSize: 12, outline: 'none', background: 'white', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 4 }}>EmailJS Template ID</label>
                <input value={emailJsTemplateId} onChange={e => setEmailJsTemplateId(e.target.value)} placeholder="template_xxxx" style={{ width: '100%', border: '1px solid #E5E7EB', borderRadius: 8, padding: '7px 10px', fontSize: 12, outline: 'none', background: 'white', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 4 }}>EmailJS Public Key</label>
                <input value={emailJsPublicKey} onChange={e => setEmailJsPublicKey(e.target.value)} placeholder="Public Key" style={{ width: '100%', border: '1px solid #E5E7EB', borderRadius: 8, padding: '7px 10px', fontSize: 12, outline: 'none', background: 'white', boxSizing: 'border-box' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 4 }}>EmailJS Private Key (Optional)</label>
              </div>
            </div>

            <div className="admin-split-email" style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#6B7280', marginBottom: 6 }}>Filter Recipients</label>
                  <select
                    value={emailRecipientFilter}
                    onChange={e => setEmailRecipientFilter(e.target.value as any)}
                    style={{ width: '100%', background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10, padding: '10px 12px', fontSize: 13, color: '#374151', outline: 'none' }}
                  >
                    <option value="all">All Archive Recipients ({getFilteredArchiveRecipients().length})</option>
                    <option value="expired_males">Expired Males Only ({profiles.filter(p => isMale(p.gender) && (p.status === 'expired' || (p.status === 'approved' && p.expires_at && new Date(p.expires_at) < new Date()))).length})</option>
                    <option value="deleted">Deleted Accounts Only ({profiles.filter(p => p.status === 'archived').length})</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: '#6B7280', marginBottom: 6 }}>Quick Templates</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => loadPresetTemplate('renew')} style={{ flex: 1, padding: '8px', background: '#F3F4F6', border: 'none', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>Plan Renewal</button>
                    <button onClick={() => loadPresetTemplate('miss_you')} style={{ flex: 1, padding: '8px', background: '#F3F4F6', border: 'none', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>We Miss You</button>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <input
                  value={emailSubject}
                  onChange={e => setEmailSubject(e.target.value)}
                  placeholder="Email Subject"
                  style={{ width: '100%', background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10, padding: '10px 12px', fontSize: 13, boxSizing: 'border-box', outline: 'none' }}
                />
                <textarea
                  value={emailBody}
                  onChange={e => setEmailBody(e.target.value)}
                  placeholder="Write your beautiful message here..."
                  style={{ width: '100%', minHeight: 90, background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10, padding: '10px 12px', fontSize: 13, boxSizing: 'border-box', outline: 'none', resize: 'vertical' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #F3F4F6', paddingTop: 16 }}>
              <div style={{ fontSize: 12, color: '#9CA3AF', maxWidth: '70%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <strong>Recipients:</strong> {getFilteredArchiveRecipients().map(r => r.email).join(', ') || 'None'}
              </div>
              <button
                onClick={handleSendBulkEmail}
                disabled={sendingEmail || getFilteredArchiveRecipients().length === 0}
                style={{
                  background: 'linear-gradient(135deg, #581C3F, #FF6A39)', border: 'none', borderRadius: 10, padding: '10px 22px',
                  color: 'white', cursor: 'pointer', fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 14px rgba(255,106,57,0.3)'
                }}
              >
                <Send size={14} /> {sendingEmail ? 'Sending...' : 'Send Campaign'}
              </button>
            </div>
          </div>
        )}

        {/* Agents Management view */}
        {filter === 'agents' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>

            {/* Create New Agent Form */}
            <div className="admin-card-pad" style={{ background: 'white', border: '1px solid rgba(28,25,23,0.07)', borderRadius: 20, padding: 28, boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
              <h2 style={{ fontSize: 18, fontWeight: 800, color: '#111827', marginBottom: 4 }}>Create New Agent</h2>
              <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 18 }}>Set up an agent account with referral code and commission rate.</p>

              <div className="admin-agent-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 18 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 6 }}>Full Name</label>
                  <input
                    value={newAgent.name}
                    onChange={e => setNewAgent(p => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Rahul Sharma"
                    style={{ width: '100%', border: '1px solid #D1D5DB', borderRadius: 10, padding: '10px 14px', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 6 }}>Username</label>
                  <input
                    value={newAgent.username}
                    onChange={e => setNewAgent(p => ({ ...p, username: e.target.value }))}
                    placeholder="e.g. agent_mumbai"
                    style={{ width: '100%', border: '1px solid #D1D5DB', borderRadius: 10, padding: '10px 14px', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 6 }}>Password</label>
                  <input
                    type="password"
                    value={newAgent.password}
                    onChange={e => setNewAgent(p => ({ ...p, password: e.target.value }))}
                    placeholder="Minimum 8 characters"
                    style={{ width: '100%', border: '1px solid #D1D5DB', borderRadius: 10, padding: '10px 14px', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 6 }}>College Name</label>
                  <input
                    value={newAgent.college_name}
                    onChange={e => setNewAgent(p => ({ ...p, college_name: e.target.value }))}
                    placeholder="e.g. IIT Delhi"
                    style={{ width: '100%', border: '1px solid #D1D5DB', borderRadius: 10, padding: '10px 14px', fontSize: 13, outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 6 }}>Referral Code</label>
                  <input
                    value={newAgent.referral_code}
                    onChange={e => setNewAgent(p => ({ ...p, referral_code: e.target.value.toUpperCase() }))}
                    placeholder="e.g. AGENT001"
                    style={{ width: '100%', border: '1px solid #D1D5DB', borderRadius: 10, padding: '10px 14px', fontSize: 13, outline: 'none', boxSizing: 'border-box', fontWeight: 700, letterSpacing: '0.08em' }}
                  />
                </div>

              </div>
              <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 10, padding: '10px 14px', marginBottom: 16, fontSize: 12, color: '#166534', fontWeight: 600 }}>
                 Commission starts at <strong>20%</strong> and auto-increases: 30% (20+ approved females), 40% (40+ females & 100+ total), 50% (60+ females & 150+ total)
              </div>

              <button
                onClick={createAgent}
                disabled={creatingAgent}
                style={{ background: 'linear-gradient(135deg, #581C3F, #FF6A39)', border: 'none', borderRadius: 12, padding: '12px 28px', color: 'white', cursor: 'pointer', fontSize: 14, fontWeight: 700, boxShadow: '0 4px 14px rgba(255,106,57,0.3)', opacity: creatingAgent ? 0.7 : 1 }}
              >
                {creatingAgent ? 'Creating...' : '+ Create Agent'}
              </button>
            </div>

            {/* Agents List */}
            <div style={{ background: 'white', border: '1px solid rgba(28,25,23,0.07)', borderRadius: 20, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 18, fontWeight: 700, color: '#111827', margin: 0 }}>Active Agents</h2>
                  <p style={{ fontSize: 12, color: '#9CA3AF', margin: '4px 0 0' }}>All registered agents and their referral codes</p>
                </div>
                <span style={{ background: '#F3F4F6', color: '#374151', borderRadius: 999, padding: '4px 14px', fontSize: 12, fontWeight: 700 }}>{agents.length} agents</span>
              </div>

              {agentsLoading ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#9CA3AF', fontSize: 14 }}>Loading agents...</div>
              ) : agents.length === 0 ? (
                <div style={{ padding: 48, textAlign: 'center' }}>
                  <div style={{ fontSize: 40, marginBottom: 12 }}></div>
                  <p style={{ color: '#9CA3AF', fontSize: 14 }}>No agents created yet. Add your first agent above!</p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
                  <thead>
                    <tr style={{ background: '#F9FAFB', borderBottom: '1px solid #E5E7EB' }}>
                      {['Agent', 'Referral Code', 'UPI ID', 'Balance', 'Actions'].map(h => (
                        <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 10, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.07em', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {agents.map((ag) => (
                      <tr key={ag.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                        {/* Agent: Name + Username + College stacked */}
                        <td style={{ padding: '12px 16px', minWidth: 160 }}>
                          <div style={{ fontWeight: 700, color: '#111827', fontSize: 14 }}>{ag.name}</div>
                          <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>@{ag.username}</div>
                          <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 1 }}>{ag.college_name}</div>
                        </td>
                        {/* Referral Code */}
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{ background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 800, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{ag.referral_code}</span>
                        </td>
                        {/* UPI ID */}
                        <td style={{ padding: '12px 16px', maxWidth: 180 }}>
                          {ag.upi_id ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#F0FDF4', color: '#059669', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 700, wordBreak: 'break-all' }}>
                              ✓ {ag.upi_id}
                            </span>
                          ) : (
                            <span style={{ color: '#D97706', fontSize: 12, fontWeight: 700 }}> Not set</span>
                          )}
                        </td>
                        {/* Withdrawable Balance */}
                        <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                          {(ag as any).withdrawableBalance > 0 ? (
                            <div>
                              <div style={{ fontSize: 17, fontWeight: 900, color: '#059669' }}>₹{(ag as any).withdrawableBalance}</div>
                              <div style={{ fontSize: 10, color: '#9CA3AF' }}>of ₹{(ag as any).lifetimeEarnings} earned</div>
                            </div>
                          ) : (
                            <span style={{ fontSize: 13, color: '#D1D5DB', fontWeight: 600 }}>₹0</span>
                          )}
                        </td>
                        {/* Actions */}
                        <td style={{ padding: '12px 16px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <button
                              onClick={() => viewAgentUsers(ag)}
                              style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '6px 14px', color: '#3B82F6', cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}
                            >
                              <Users size={12} /> View Users
                            </button>
                            <button
                              onClick={() => deleteAgent(ag.id, ag.username)}
                              disabled={deletingAgent === ag.id}
                              style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '6px 14px', color: '#DC2626', cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}
                            >
                               {deletingAgent === ag.id ? 'Deleting...' : 'Delete'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              )}
            </div>

            {/* Withdrawal Requests */}
            <div style={{ background: 'white', border: '1px solid rgba(28,25,23,0.07)', borderRadius: 20, overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid #F3F4F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 18, fontWeight: 700, color: '#111827', margin: 0 }}> Pending Withdrawal Requests</h2>
                  <p style={{ fontSize: 12, color: '#9CA3AF', margin: '4px 0 0' }}>Review agent payout requests and mark as paid after UPI transfer</p>
                </div>
                <button onClick={fetchWithdrawals} style={{ background: '#F3F4F6', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#374151' }}> Refresh</button>
              </div>
              {withdrawalsLoading ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#9CA3AF' }}>Loading...</div>
              ) : withdrawals.length === 0 ? (
                <div style={{ padding: 48, textAlign: 'center' }}>
                  <div style={{ fontSize: 36, marginBottom: 10 }}></div>
                  <p style={{ color: '#9CA3AF', fontSize: 14 }}>No pending withdrawals. All agents are paid up!</p>
                </div>
              ) : (
                <div className="admin-table-wrap">
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 640 }}>
                  <thead>
                    <tr style={{ background: '#F9FAFB', borderBottom: '1px solid #E5E7EB' }}>
                      {['Agent', 'Amount', 'Requested On', 'UPI ID', 'Action'].map(h => (
                        <th key={h} style={{ padding: '12px 20px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {withdrawals.map((w: any) => {
                      const agentInfo = Array.isArray(w.agents) ? w.agents[0] : w.agents;
                      return (
                        <tr key={w.id} style={{ borderBottom: '1px solid #F3F4F6' }}>
                          <td style={{ padding: '16px 20px' }}>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{agentInfo?.name || 'Unknown'}</div>
                            <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>@{agentInfo?.username} · {agentInfo?.referral_code}</div>
                          </td>
                          <td style={{ padding: '16px 20px' }}>
                            <span style={{ fontSize: 18, fontWeight: 900, color: '#059669' }}>₹{w.amount}</span>
                          </td>
                          <td style={{ padding: '16px 20px', fontSize: 12, color: '#6B7280' }}>
                            {new Date(w.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                          </td>
                          <td style={{ padding: '16px 20px' }}>
                            <span style={{ background: '#EEF2FF', color: '#4F46E5', borderRadius: 8, padding: '4px 12px', fontSize: 13, fontWeight: 800 }}>
                              {w.upi_id || agentInfo?.upi_id || ' Not set'}
                            </span>
                          </td>
                          <td style={{ padding: '16px 20px' }}>
                            {viewingUpiFor?.id === w.id ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 10, padding: '10px 14px' }}>
                                  <div style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', textTransform: 'uppercase', marginBottom: 4 }}>Pay via UPI →</div>
                                  <div style={{ fontSize: 16, fontWeight: 900, color: '#111827' }}>{w.upi_id || agentInfo?.upi_id || 'NO UPI ON FILE'}</div>
                                  <div style={{ fontSize: 13, fontWeight: 800, color: '#059669', marginTop: 4 }}>Amount: ₹{w.amount}</div>
                                </div>
                                <div style={{ display: 'flex', gap: 8 }}>
                                  <button
                                    onClick={() => payWithdrawal(w.id)}
                                    disabled={payingWithdrawal === w.id}
                                    style={{ flex: 1, background: 'linear-gradient(135deg, #059669, #10B981)', border: 'none', borderRadius: 8, padding: '10px', color: 'white', cursor: 'pointer', fontSize: 13, fontWeight: 800 }}
                                  >
                                    {payingWithdrawal === w.id ? 'Processing...' : ' Done — Mark Paid'}
                                  </button>
                                  <button onClick={() => setViewingUpiFor(null)} style={{ background: '#F3F4F6', border: 'none', borderRadius: 8, padding: '10px 14px', cursor: 'pointer', fontSize: 12, color: '#374151', fontWeight: 700 }}>Cancel</button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => setViewingUpiFor(w)}
                                style={{ background: 'linear-gradient(135deg, #581C3F, #FF6A39)', border: 'none', borderRadius: 8, padding: '8px 18px', color: 'white', cursor: 'pointer', fontSize: 13, fontWeight: 800, boxShadow: '0 2px 8px rgba(255,106,57,0.3)' }}
                              >
                                 Pay
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              )}
            </div>
          </div>
        )}


        {/* Settings view */}
        {filter === 'settings' && (
          <div className="admin-card-pad" style={{ background: 'white', border: '1px solid rgba(28,25,23,0.07)', borderRadius: 20, padding: 28, boxShadow: '0 4px 20px rgba(0,0,0,0.05)', maxWidth: 480, margin: '8px auto' }}>
            <h2 style={{ fontFamily: 'Georgia, serif', fontSize: 22, fontWeight: 700, color: '#111827', marginBottom: 6 }}>Global App Settings</h2>
            <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 24 }}>Set legacy fallback verification fees. The active subscription plans are: ₹49/day, ₹99/week, ₹149/15 days, and ₹249/month.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 28 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 8 }}>Male Verification Fee (₹)</label>
                <input
                  type="number"
                  value={malePrice}
                  onChange={e => setMalePrice(Number(e.target.value))}
                  style={{ width: '100%', border: '1px solid #D1D5DB', borderRadius: 12, padding: '12px 16px', fontSize: 14, outline: 'none', boxSizing: 'border-box' }}
                />
              </div>
              
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 8 }}>Female Registration Fee</label>
                <div style={{
                  width: '100%',
                  border: '1px solid #A7F3D0',
                  background: '#ECFDF5',
                  borderRadius: 12,
                  padding: '12px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxSizing: 'border-box'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 16 }}>✨</span>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#065F46' }}>₹0 • 100% Free Lifetime for Women</span>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#059669', background: 'white', padding: '3px 10px', borderRadius: 999, border: '1px solid #A7F3D0' }}>
                    Locked Free
                  </span>
                </div>
                <p style={{ fontSize: 11, color: '#059669', marginTop: 4, fontWeight: 600 }}>Female users never pay any fee — their accounts are completely free for lifetime.</p>
              </div>
            </div>
            
            <button
              onClick={saveAppSettings}
              disabled={savingSettings}
              style={{
                width: '100%',
                background: 'linear-gradient(135deg, #581C3F, #FF6A39)',
                border: 'none',
                borderRadius: 12,
                padding: '14px',
                color: 'white',
                cursor: 'pointer',
                fontSize: 14,
                fontWeight: 700,
                boxShadow: '0 4px 14px rgba(255,106,57,0.35)',
                transition: 'all 0.2s'
              }}
            >
              {savingSettings ? 'Saving Settings...' : 'Save Settings'}
            </button>
          </div>
        )}

        {/* Overview Tab Panel */}
        {filter === 'overview' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
            
            {/* Earnings Stat Cards */}
            <div className="admin-grid-3">
              <div className="admin-card-pad" style={{ background: 'linear-gradient(135deg, #FF6A39, #FF8E66)', borderRadius: 18, padding: 20, color: 'white', boxShadow: '0 8px 24px rgba(255,106,57,0.18)' }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', opacity: 0.9, letterSpacing: '0.04em' }}>Today's Revenue</span>
                <h2 className="admin-revenue-val" style={{ fontSize: 32, fontWeight: 800, margin: '6px 0 4px 0', letterSpacing: '-0.03em' }}>₹{todayEarnings.toLocaleString('en-IN')}</h2>
                <p style={{ margin: 0, fontSize: 11.5, opacity: 0.85 }}>Real-time approvals today</p>
              </div>
              <div className="admin-card-pad" style={{ background: 'linear-gradient(135deg, #581C3F, #7E2B5C)', borderRadius: 18, padding: 20, color: 'white', boxShadow: '0 8px 24px rgba(88,28,63,0.18)' }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', opacity: 0.9, letterSpacing: '0.04em' }}>Monthly Revenue</span>
                <h2 className="admin-revenue-val" style={{ fontSize: 32, fontWeight: 800, margin: '6px 0 4px 0', letterSpacing: '-0.03em' }}>₹{monthlyEarnings.toLocaleString('en-IN')}</h2>
                <p style={{ margin: 0, fontSize: 11.5, opacity: 0.85 }}>Approved this month</p>
              </div>
              <div className="admin-card-pad" style={{ background: 'linear-gradient(135deg, #1E3A8A, #3B82F6)', borderRadius: 18, padding: 20, color: 'white', boxShadow: '0 8px 24px rgba(30,58,138,0.18)' }}>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', opacity: 0.9, letterSpacing: '0.04em' }}>Lifetime Revenue</span>
                <h2 className="admin-revenue-val" style={{ fontSize: 32, fontWeight: 800, margin: '6px 0 4px 0', letterSpacing: '-0.03em' }}>₹{lifetimeEarnings.toLocaleString('en-IN')}</h2>
                <p style={{ margin: 0, fontSize: 11.5, opacity: 0.85 }}>Cumulative to date</p>
              </div>
            </div>

            {/* WhatsApp Outreach Quick Action Banner */}
            <div style={{
              background: 'linear-gradient(135deg, #064E3B, #047857)', borderRadius: 20, padding: '20px 24px',
              color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16,
              boxShadow: '0 8px 24px rgba(4,120,87,0.18)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div style={{ width: 48, height: 48, borderRadius: 14, background: 'rgba(255,255,255,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <MessageCircle size={26} color="#A7F3D0" />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: 'white' }}>
                      💬 WhatsApp Follow-ups &amp; Payment Recovery
                    </h3>
                    <span style={{ fontSize: 10, background: '#34D399', color: '#064E3B', padding: '2px 8px', borderRadius: 999, fontWeight: 800, textTransform: 'uppercase' }}>
                      1-Click Outreach
                    </span>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>
                    {allProfiles.filter(p => isMale(p.gender) && p.status === 'pending' && !p.payment_screenshot).length} unpaid males left at payment • {allProfiles.filter(p => isFemale(p.gender) && p.created_at && (Date.now() - new Date(p.created_at).getTime() > 7 * 24 * 60 * 60 * 1000)).length} inactive females
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFilter('whatsapp')}
                style={{
                  background: 'white', color: '#064E3B', border: 'none', borderRadius: 12, padding: '12px 22px',
                  fontSize: 13, fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.12)', transition: 'all 0.15s ease'
                }}
              >
                <span>Open WhatsApp Outreach</span>
                <span>→</span>
              </button>
            </div>

            {/* Demographics and Churn Cards */}
            <div className="admin-split-wide">
              {/* Demographics Card */}
              <div className="admin-card-pad" style={{ background: 'white', border: '1px solid #E5E7EB', borderRadius: 18, padding: 22, boxShadow: '0 1px 6px rgba(0,0,0,0.03)' }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#111827', margin: '0 0 16px 0' }}>User Demographics</h3>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                  {/* Male count */}
                  <div style={{ borderLeft: '4px solid #3B82F6', paddingLeft: 12 }}>
                    <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Male Users</span>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#111827', marginTop: 4 }}>{maleCount}</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{totalUsersCount ? Math.round((maleCount / totalUsersCount) * 100) : 0}% of platform</div>
                  </div>
                  {/* Female count */}
                  <div style={{ borderLeft: '4px solid #EC4899', paddingLeft: 12 }}>
                    <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Female Users</span>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#111827', marginTop: 4 }}>{femaleCount}</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{totalUsersCount ? Math.round((femaleCount / totalUsersCount) * 100) : 0}% of platform</div>
                  </div>
                  {/* Other count */}
                  <div style={{ borderLeft: '4px solid #10B981', paddingLeft: 12 }}>
                    <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Other/Others</span>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#111827', marginTop: 4 }}>{otherCount}</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{totalUsersCount ? Math.round((otherCount / totalUsersCount) * 100) : 0}% of platform</div>
                  </div>
                </div>

                {/* Progress bar ratio visualizer */}
                {totalUsersCount > 0 && (
                  <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', marginTop: 24, background: '#E5E7EB' }}>
                    <div style={{ width: `${(maleCount / totalUsersCount) * 100}%`, background: '#3B82F6' }} title="Male" />
                    <div style={{ width: `${(femaleCount / totalUsersCount) * 100}%`, background: '#EC4899' }} title="Female" />
                    <div style={{ width: `${(otherCount / totalUsersCount) * 100}%`, background: '#10B981' }} title="Others" />
                  </div>
                )}
              </div>

              {/* Churn Card */}
              <div style={{ background: 'white', border: '1px solid #E5E7EB', borderRadius: 20, padding: 24, boxShadow: '0 1px 6px rgba(0,0,0,0.03)' }}>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: '#111827', margin: '0 0 16px 0' }}>Account Status</h3>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                  <div style={{ borderLeft: '4px solid #DC2626', paddingLeft: 12 }}>
                    <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Deleted Accounts</span>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#111827', marginTop: 4 }}>{allProfiles.filter(p => p.status === 'archived').length}</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>Permanently deleted profiles</div>
                  </div>
                  <div style={{ borderLeft: '4px solid #F59E0B', paddingLeft: 12 }}>
                    <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Expired / Did Not Renew</span>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#111827', marginTop: 4 }}>{allProfiles.filter(p => p.status === 'expired' || (p.status === 'approved' && isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now)).length}</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>Plans that need renewal</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Graphs Grid (Revenue & User Growth) */}
            <div className="admin-grid-2">
              
              {/* Monthly Revenue Chart */}
              <div style={{ background: 'white', border: '1px solid #E5E7EB', borderRadius: 20, padding: 24, boxShadow: '0 1px 6px rgba(0,0,0,0.03)' }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: '#111827', margin: '0 0 4px 0' }}>Revenue Trend</h3>
                <p style={{ fontSize: 12, color: '#6B7280', margin: '0 0 24px 0' }}>Revenue generated per month (last 6 months)</p>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: 180, paddingBottom: 10, borderBottom: '1px solid #E5E7EB', position: 'relative' }}>
                  {monthlyRevenueHistory.map((h, idx) => {
                    const pct = (h.value / maxRevenue) * 100;
                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, gap: 8 }}>
                        <div style={{ position: 'relative', width: 28, height: 180, display: 'flex', alignItems: 'flex-end' }}>
                          <div
                            style={{
                              width: '100%',
                              height: `${Math.max(pct, 2)}%`,
                              background: 'linear-gradient(to top, #581C3F, #FF6A39)',
                              borderRadius: '6px 6px 0 0',
                              transition: 'height 0.8s ease-in-out',
                              position: 'relative'
                            }}
                            className="chart-bar"
                          >
                            {/* Hover Tooltip */}
                            <div style={{
                              position: 'absolute', top: -30, left: '50%', transform: 'translateX(-50%)',
                              background: '#1F2937', color: 'white', padding: '2px 6px', borderRadius: 4,
                              fontSize: 10, fontWeight: 700, pointerEvents: 'none', whiteSpace: 'nowrap'
                            }}>
                              ₹{h.value}
                            </div>
                          </div>
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#4B5563' }}>{h.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Monthly User Growth Chart */}
              <div style={{ background: 'white', border: '1px solid #E5E7EB', borderRadius: 20, padding: 24, boxShadow: '0 1px 6px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
                  <div>
                    <h3 style={{ fontSize: 15, fontWeight: 700, color: '#111827', margin: '0 0 4px 0' }}>Joined vs Left</h3>
                    <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>Registrations vs Deletions/Expirations</p>
                  </div>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981' }} />
                      <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 600 }}>Joined</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#EF4444' }} />
                      <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 600 }}>Left</span>
                    </div>
                  </div>
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', height: 180, paddingBottom: 10, borderBottom: '1px solid #E5E7EB', position: 'relative' }}>
                  {monthlyUserHistory.map((h, idx) => {
                    const joinedPct = (h.joined / maxUsers) * 100;
                    const leftPct = (h.left / maxUsers) * 100;
                    return (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, gap: 8 }}>
                        <div style={{ position: 'relative', width: 40, height: 180, display: 'flex', alignItems: 'flex-end', gap: 4, justifyContent: 'center' }}>
                          <div
                            style={{
                              width: 14,
                              height: `${Math.max(joinedPct, 2)}%`,
                              background: 'linear-gradient(to top, #065F46, #10B981)',
                              borderRadius: '4px 4px 0 0',
                              transition: 'height 0.8s ease-in-out',
                              position: 'relative'
                            }}
                            title={`Joined: ${h.joined}`}
                          />
                          <div
                            style={{
                              width: 14,
                              height: `${Math.max(leftPct, 2)}%`,
                              background: 'linear-gradient(to top, #991B1B, #EF4444)',
                              borderRadius: '4px 4px 0 0',
                              transition: 'height 0.8s ease-in-out',
                              position: 'relative'
                            }}
                            title={`Left: ${h.left}`}
                          />
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#4B5563' }}>{h.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* Profile list */}
        {filter !== 'settings' && filter !== 'reports' && filter !== 'overview' && filter !== 'agents' && filter !== 'youpi' && filter !== 'whatsapp' && (
          loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[1, 2, 3].map(i => <div key={i} style={{ height: 100, borderRadius: 20, background: '#F3F4F6', animation: 'pulse 1.5s ease-in-out infinite' }} />)}
            </div>
          ) : profiles.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '80px 20px', background: 'white', borderRadius: 20, border: '1px solid #F3F4F6' }}>
              <div style={{ fontSize: 52, marginBottom: 12 }}></div>
              <p style={{ color: '#6B7280', fontSize: 16, fontWeight: 500 }}>No profiles in {filter}</p>
            </div>
          ) : (() => {
            // Split by gender for section tabs after applying search query filter
            const filteredBySearch = searchQuery.trim() === ''
              ? profiles
              : profiles.filter(p => {
                  const q = searchQuery.toLowerCase();
                  const name = (p.full_name || '').toLowerCase();
                  const email = (getProfileEmail(p) || '').toLowerCase();
                  const college = (getProfileCollege(p) || '').toLowerCase();
                  const insta = (getProfileInstagram(p) || '').toLowerCase();
                  return name.includes(q) || email.includes(q) || college.includes(q) || insta.includes(q);
                });
            const femaleProfiles = filteredBySearch.filter(p => isFemale(p.gender));
            const maleProfiles = filteredBySearch.filter(p => isMale(p.gender));
            const otherProfiles = filteredBySearch.filter(p => !isFemale(p.gender) && !isMale(p.gender));
            const displayedProfiles = genderTab === 'female' ? femaleProfiles : genderTab === 'male' ? maleProfiles : otherProfiles;
            return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              {/* Search input */}
              <div style={{ marginBottom: 12 }}>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search by name, email, college, @insta..."
                  style={{
                    width: '100%',
                    padding: '11px 16px',
                    borderRadius: 12,
                    border: '1px solid #E5E7EB',
                    fontSize: 13.5,
                    fontWeight: 600,
                    outline: 'none',
                    background: 'white',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.02)',
                    boxSizing: 'border-box',
                    color: '#1F2937'
                  }}
                />
              </div>
              {/* Gender section tabs */}
              <div style={{ display: 'flex', gap: 0, marginBottom: 14, background: 'white', borderRadius: 14, border: '1px solid #E5E7EB', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.03)' }}>
                {[
                  { key: 'female', label: 'Female', count: femaleProfiles.length, color: '#EC4899', bg: '#FDF2F8' },
                  { key: 'male', label: 'Male', count: maleProfiles.length, color: '#3B82F6', bg: '#EFF6FF' },
                  { key: 'others', label: 'Others', count: otherProfiles.length, color: '#10B981', bg: '#F0FDF4' },
                ].map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setGenderTab(tab.key as any)}
                    style={{
                      flex: 1, border: 'none', cursor: 'pointer',
                      padding: '11px 10px',
                      background: genderTab === tab.key ? tab.bg : 'transparent',
                      borderBottom: genderTab === tab.key ? `2.5px solid ${tab.color}` : '2.5px solid transparent',
                      transition: 'background 0.15s ease',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 700, color: genderTab === tab.key ? tab.color : '#6B7280' }}>{tab.label}</span>
                    <span style={{
                      fontSize: 11, fontWeight: 800,
                      background: genderTab === tab.key ? tab.color : '#E5E7EB',
                      color: genderTab === tab.key ? 'white' : '#6B7280',
                      borderRadius: 999, padding: '2px 7px', minWidth: 20, textAlign: 'center'
                    }}>{tab.count}</span>
                  </button>
                ))}
              </div>

              {displayedProfiles.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '52px 20px', background: 'white', borderRadius: 18, border: '1px solid #F3F4F6' }}>
                  <p style={{ color: '#6B7280', fontSize: 14, fontWeight: 500, margin: 0 }}>
                    {searchQuery.trim() !== ''
                      ? `No matches for "${searchQuery}" in ${genderTab} profiles`
                      : `No ${genderTab} profiles in ${filter}`}
                  </p>
                </div>
) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {displayedProfiles.slice(0, displayLimit).map((p) => {
                const now = new Date();
                const isExpiredMale = isMale(p.gender) && p.expires_at && new Date(p.expires_at) < now;
                const isArchived = p.status === 'archived';
                const displayStatus = isArchived ? 'Deleted Account' : isExpiredMale ? 'Plan Expired' : p.status;

                return (
                  <div key={p.id} style={{ display: 'flex', flexDirection: 'column', background: 'white', border: '1px solid rgba(28,25,23,0.08)', borderRadius: 18, boxShadow: '0 2px 8px rgba(0,0,0,0.03)', overflow: 'hidden' }}>
                    
                    {/* Main card row */}
                    <div className="admin-profile-row">
                      {/* Avatar */}
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <img
                          loading="lazy"
                          decoding="async"
                          src={p.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'}
                          alt=""
                          style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', border: '2px solid #F3F4F6', display: 'block' }}
                        />
                        <span style={{ position: 'absolute', bottom: 0, right: 0, width: 15, height: 15, borderRadius: '50%', background: STATUS_COLORS[isArchived ? 'archived' : isExpiredMale ? 'expired' : p.status] || '#D1D5DB', border: '2px solid white' }} />
                      </div>

                      {/* Info */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 5, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>{p.full_name}, {p.age}</span>
                          <span style={{ fontSize: 10, fontWeight: 700, background: STATUS_COLORS[isArchived ? 'archived' : isExpiredMale ? 'expired' : p.status] + '18', color: STATUS_COLORS[isArchived ? 'archived' : isExpiredMale ? 'expired' : p.status], borderRadius: 999, padding: '3px 10px', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                            {displayStatus}
                          </span>
                        </div>
                        <p style={{ fontSize: 13, color: '#6B7280', marginBottom: 7, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span>{p.city || 'Unknown city'}</span>
                          <span style={{ color: '#D1D5DB' }}>·</span>
                          <span>{p.occupation || 'No occupation'}</span>
                          <span style={{ color: '#D1D5DB' }}>·</span>
                          <span style={{ color: '#9CA3AF' }}>Joined {new Date(p.created_at).toLocaleDateString('en-IN')}</span>
                        </p>
                        {/* College + Instagram badges — admin only */}
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {getProfileCollege(p) && (
                            <span style={{ fontSize: 11, fontWeight: 600, background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE', borderRadius: 999, padding: '2px 8px' }}>
                               {getProfileCollege(p)}
                            </span>
                          )}
                          {getProfileInstagram(p) && (
                            <a
                              href={getInstagramLink(p)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:bg-[#FAE8FF] hover:underline transition-all duration-200"
                              style={{ fontSize: 11, fontWeight: 600, background: '#FDF4FF', color: '#9333EA', border: '1px solid #E9D5FF', borderRadius: 999, padding: '2px 8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                            >
                               @{getProfileInstagram(p).replace(/^@/, '')}
                            </a>
                          )}
                          {(() => {
                            const planPrompt = p.prompts?.find((pr: any) => pr.question === '_metadata_selected_plan');
                            if (!planPrompt) return null;
                            const planLabelMap: { [key: string]: string } = {
                              '1day': '1 Day (₹49)',
                              '7days': '7 Days (₹99)',
                              '15days': '15 Days (₹149)',
                              '30days': '30 Days (₹249)'
                            };
                            return (
                              <span style={{ fontSize: 11, fontWeight: 700, background: '#FFF7ED', color: '#C2410C', border: '1px solid #FED7AA', borderRadius: 999, padding: '2px 8px' }}>
                                 Plan: {planLabelMap[planPrompt.answer] || planPrompt.answer}
                              </span>
                            );
                          })()}
                          {(() => {
                            const isAuto = p.prompts?.find((pr: any) => pr.question === '_metadata_auto_approved')?.answer === 'true';
                            const utr = p.prompts?.find((pr: any) => pr.question === '_metadata_utr')?.answer;
                            if (!isAuto && !utr) return null;
                            return (
                              <span style={{ fontSize: 11, fontWeight: 800, background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', borderRadius: 999, padding: '2px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                 Auto-Approved via UPI {utr ? `(UTR: ${utr})` : ''}
                              </span>
                            );
                          })()}
                        </div>
                      </div>
                    </div>

                    {/* Action buttons — dedicated footer bar */}
                    <div className="admin-actions-bar">
                        {/* Archive / Approved Details Toggle */}
                        {(filter === 'archive' || filter === 'approved') && (
                          <button
                            onClick={() => handleExpandProfile(p.id)}
                            style={{ background: '#F3F4F6', border: '1px solid #E5E7EB', borderRadius: 10, padding: '8px 16px', color: '#4B5563', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
                          >
                            {expandedProfileId === p.id ? '✕ Close Details' : filter === 'approved' ? ' Show Matches' : ' Show Details'}
                          </button>
                        )}

                        {/* Permanently Delete Button for Archive */}
                        {filter === 'archive' && (
                          <button
                            onClick={() => deleteProfilePermanently(p.id, p.full_name)}
                            disabled={actionLoading === p.id + '_delete'}
                            style={{ background: '#FFF5F5', border: '1px solid #FEE2E2', borderRadius: 10, padding: '8px 16px', color: '#EF4444', cursor: 'pointer', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}
                          >
                            <Trash2 size={13} /> Delete Entry
                          </button>
                        )}

                        {/* Screenshot */}
                        {p.payment_screenshot && (
                          <button
                            onClick={() => viewScreenshot(p.payment_screenshot)}
                            style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 10, padding: '8px 16px', color: '#15803D', cursor: 'pointer', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
                            <Eye size={13} /> View Receipt
                          </button>
                        )}

                        {/* View Profile */}
                        <button
                          onClick={() => window.open(`/profile/${p.id}`, '_blank')}
                          style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 10, padding: '8px 16px', color: '#1D4ED8', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>
                          View Profile
                        </button>

                        {/* spacer to push right-side buttons to the end */}
                        <div className="admin-actions-spacer" style={{ flex: 1 }} />

                        {/* Plan Duration Selector (For boys) */}
                        {isMale(p.gender) && (p.status === 'pending' || isExpiredMale) && (
                          <select
                            value={overridePlans[p.id] || p.prompts?.find((pr: any) => pr.question === '_metadata_selected_plan')?.answer || '30days'}
                            onChange={(e) => setOverridePlans(prev => ({ ...prev, [p.id]: e.target.value }))}
                            style={{
                              background: '#FFF7ED',
                              border: '1px solid #FED7AA',
                              borderRadius: 10,
                              padding: '8px 12px',
                              fontSize: 12,
                              fontWeight: 700,
                              outline: 'none',
                              color: '#C2410C',
                              cursor: 'pointer'
                            }}
                          >
                            <option value="1day">1 Day (₹49)</option>
                            <option value="7days">7 Days (₹99)</option>
                            <option value="15days">15 Days (₹149)</option>
                            <option value="30days">30 Days (₹249)</option>
                          </select>
                        )}

                        {/* Suspend Button */}
                        {p.status !== 'rejected' && p.status !== 'archived' && (
                          <button
                            onClick={() => banUser(p.id, p.full_name)}
                            disabled={actionLoading === p.id + '_ban'}
                            style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '8px 16px', color: '#DC2626', cursor: 'pointer', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}
                          >
                            <Ban size={12} /> Suspend
                          </button>
                        )}

                        {/* Renew button for expired males */}
                        {isExpiredMale && (
                          <button
                            onClick={() => renewPlan(p.id, p.full_name, overridePlans[p.id])}
                            disabled={actionLoading === p.id + '_renew'}
                            style={{ background: 'linear-gradient(135deg, #10B981, #059669)', border: 'none', borderRadius: 10, padding: '8px 16px', color: 'white', cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}
                          >
                            <Award size={13} /> Renew Plan
                          </button>
                        )}

                        {/* Approve / Reject profile */}
                        {p.status === 'pending' && (
                          <>
                            {/* Payment Reminder button for users without payment screenshot */}
                            {!p.payment_screenshot && (
                              <button
                                onClick={() => sendPaymentReminder(p.id, p.full_name)}
                                disabled={actionLoading === p.id + '_reminder'}
                                title="Send payment reminder email"
                                style={{
                                  background: p.prompts?.find((x: any) => x.question === '_metadata_payment_reminded')?.answer === 'true' ? '#F3F4F6' : '#FFFBEB',
                                  border: `1px solid ${p.prompts?.find((x: any) => x.question === '_metadata_payment_reminded')?.answer === 'true' ? '#D1D5DB' : '#FDE68A'}`,
                                  borderRadius: 10, padding: '8px 16px',
                                  color: p.prompts?.find((x: any) => x.question === '_metadata_payment_reminded')?.answer === 'true' ? '#6B7280' : '#92400E',
                                  cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4
                                }}>
                                <Mail size={12} /> {actionLoading === p.id + '_reminder' ? 'Sending...' : (p.prompts?.find((x: any) => x.question === '_metadata_payment_reminded')?.answer === 'true' ? 'Reminded ✓' : 'Remind Payment')}
                              </button>
                            )}
                            <button
                              onClick={() => reject(p.id, p.full_name)}
                              disabled={actionLoading === p.id + '_reject'}
                              style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '8px 16px', color: '#DC2626', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>
                              {actionLoading === p.id + '_reject' ? 'Rejecting...' : '✕ Reject'}
                            </button>
                            <button
                              onClick={() => approve(p.id, p.full_name, overridePlans[p.id])}
                              disabled={actionLoading === p.id + '_approve'}
                              style={{ background: 'linear-gradient(135deg, #581C3F, #FF6A39)', border: 'none', borderRadius: 10, padding: '8px 20px', color: 'white', cursor: 'pointer', fontSize: 12, fontWeight: 700, boxShadow: '0 4px 12px rgba(255,106,57,0.35)' }}>
                              {actionLoading === p.id + '_approve' ? 'Approving...' : '✓ Approve'}
                            </button>
                          </>
                        )}

                        {/* Approve / Reject verification video */}
                        {filter === 'verification' && (
                          <>
                            <button
                              onClick={() => handleRejectVerification(p.id, p.full_name)}
                              disabled={actionLoading === p.id + '_reject_ver'}
                              style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, padding: '8px 16px', color: '#DC2626', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>
                              ✕ Reject Ver.
                            </button>
                            <button
                              onClick={() => handleApproveVerification(p.id, p.full_name)}
                              disabled={actionLoading === p.id + '_approve_ver'}
                              style={{ background: 'linear-gradient(135deg, #10B981, #059669)', border: 'none', borderRadius: 10, padding: '8px 20px', color: 'white', cursor: 'pointer', fontSize: 12, fontWeight: 700, boxShadow: '0 4px 12px rgba(16,185,129,0.35)' }}>
                              {actionLoading === p.id + '_approve_ver' ? 'Approving...' : '✓ Approve Ver.'}
                            </button>
                          </>
                        )}
                    </div>

                    {/* Verification Video Preview Section */}
                    {filter === 'verification' && (
                      <div className="admin-verif-box">
                        <div style={{ flexShrink: 0 }}>
                          <span style={{ display: 'block', fontSize: 11, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', marginBottom: 8 }}>Verification Selfie Video</span>
                          <video
                            className="admin-verif-video"
                            src={p.prompts?.find((x: any) => x.question === '_metadata_verification_video')?.answer || ''}
                            controls
                            style={{ width: 220, height: 220, borderRadius: 16, objectFit: 'cover', background: 'black', border: '2px solid rgba(255,106,57,0.1)' }}
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: '0 0 6px 0' }}>Selfie Video Guidelines:</h4>
                          <p style={{ fontSize: 13, color: '#4B5563', margin: '0 0 16px 0', lineHeight: 1.6 }}>
                            Verify that the user in the video matches their uploaded profile photos. The user should turn their head left, then right.
                          </p>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {p.photos?.slice(0, 3).map((photoUrl: string, idx: number) => (
                              <img key={idx} src={photoUrl} alt="" style={{ width: 78, height: 100, borderRadius: 8, objectFit: 'cover', border: '1px solid #E5E7EB' }} />
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Expanded details section */}
                    {expandedProfileId === p.id && (
                      <div style={{ background: '#FAF9F6', borderTop: '1px solid #F3F4F6', padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div className="admin-expanded-grid">
                          <div style={{ background: 'white', borderRadius: 12, padding: '12px 14px', border: '1px solid #E5E7EB' }}>
                            <span style={{ display: 'block', fontSize: 11, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', marginBottom: 4 }}>Email Address</span>
                            <span style={{ fontSize: 13, color: '#374151', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Mail size={13} color="#9CA3AF" /> {getProfileEmail(p) || 'No email saved'}
                            </span>
                          </div>
                          <div style={{ background: 'white', borderRadius: 12, padding: '12px 14px', border: '1px solid #E5E7EB' }}>
                            <span style={{ display: 'block', fontSize: 11, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', marginBottom: 4 }}>Phone Number</span>
                            <span style={{ fontSize: 13, color: '#374151', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Phone size={13} color="#9CA3AF" /> {getProfilePhone(p) || 'No phone saved'}
                            </span>
                          </div>
                          {filter === 'archive' && (
                            <div style={{ background: 'white', borderRadius: 12, padding: '12px 14px', border: '1px solid #E5E7EB' }}>
                              <span style={{ display: 'block', fontSize: 11, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', marginBottom: 4 }}>Archived Reason</span>
                              <span style={{ fontSize: 13, color: '#111827', fontWeight: 700 }}>
                                {isArchived ? (p.prompts?.find((x: any) => x.question === '_metadata_deletion_reason')?.answer || 'Deleted own account') : 'Male Plan Expired'}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Matches Statistics */}
                        <div style={{ background: 'white', borderRadius: 12, padding: 18, border: '1px solid #E5E7EB' }}>
                          <h4 style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: '0 0 12px 0', borderBottom: '1px solid #F3F4F6', paddingBottom: 8 }}>
                            Match Statistics & Matched Profiles
                          </h4>

                          {loadingMatches ? (
                            <div style={{ fontSize: 12, color: '#9CA3AF', display: 'flex', gap: 6, alignItems: 'center' }}>
                              <span style={{ display: 'inline-block', width: 14, height: 14, borderRadius: '50%', border: '2px solid #E5E7EB', borderTopColor: '#FF6A39', animation: 'spin 1s linear infinite' }} />
                              Calculating matches...
                            </div>
                          ) : matches.length === 0 ? (
                            <p style={{ fontSize: 13, color: '#9CA3AF', margin: 0 }}>This profile has no active matches.</p>
                          ) : (
                            <div>
                              <p style={{ fontSize: 13, color: '#374151', fontWeight: 600, marginBottom: 10 }}>
                                Total Matches: <span style={{ color: '#FF6A39', fontSize: 14, fontWeight: 800 }}>{matches.length}</span>
                                <span style={{ marginLeft: 8, fontSize: 11, color: '#6B7280', fontWeight: 500 }}>· Tap any match to view chats silently</span>
                              </p>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                                {matches.map(m => (
                                  <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => openSilentChatViewer(p, m)}
                                    style={{
                                      background: '#FFF7F5',
                                      border: '1px solid rgba(255,106,57,0.22)',
                                      borderRadius: 12,
                                      padding: '7px 12px',
                                      fontSize: 12,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 8,
                                      cursor: 'pointer',
                                      textAlign: 'left',
                                      transition: 'all 0.15s ease'
                                    }}
                                  >
                                    {m.photos?.[0] ? (
                                      <img src={m.photos[0]} alt="" style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
                                    ) : (
                                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#FF6A39', flexShrink: 0 }} />
                                    )}
                                    <span>
                                      <span style={{ fontWeight: 700, color: '#111827' }}>{m.full_name}</span> ({m.gender}, {m.age}) · {m.city}
                                    </span>
                                    <span style={{
                                      marginLeft: 2,
                                      background: '#FF6A39',
                                      color: 'white',
                                      borderRadius: 999,
                                      padding: '2px 8px',
                                      fontSize: 10,
                                      fontWeight: 800,
                                      whiteSpace: 'nowrap'
                                    }}>
                                      View Chat
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {displayedProfiles.length > displayLimit && (
                <button
                  type="button"
                  onClick={() => setDisplayLimit(prev => prev + 25)}
                  style={{
                    width: '100%', padding: '12px 16px', borderRadius: 14, border: '1px solid #E5E7EB',
                    background: 'white', color: '#111827', fontSize: 13, fontWeight: 800, cursor: 'pointer',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                  }}
                >
                  Load 25 More ({displayedProfiles.length - displayLimit} remaining)
                </button>
              )}
              </div>
              )}
            </div>
            );
          })()
        )}

        {/* Reports list */}
        {filter === 'reports' && (
          loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[1, 2, 3].map(i => <div key={i} style={{ height: 88, borderRadius: 16, background: '#F3F4F6', animation: 'pulse 1.5s ease-in-out infinite' }} />)}
            </div>
          ) : reports.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '80px 20px', background: 'white', borderRadius: 20, border: '1px solid #F3F4F6' }}>
              <div style={{ width: 56, height: 56, borderRadius: 18, background: '#F3F4F6', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px auto', color: '#9CA3AF' }}>
                <ShieldCheck size={28} />
              </div>
              <p style={{ color: '#6B7280', fontSize: 16, fontWeight: 500 }}>No reports submitted yet. Everything is peaceful!</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {reports.map((rep) => (
                <div key={rep.id} style={{ display: 'flex', flexDirection: 'column', background: 'white', border: '1px solid #F3F4F6', borderRadius: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.04)', overflow: 'hidden', padding: 22 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                    
                    {/* Reporter details */}
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <span style={{ display: 'block', fontSize: 10, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Reporter</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img src={rep.reporter?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'} alt="" style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: '1px solid #E5E7EB' }} />
                        <div>
                          <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>{rep.reporter?.full_name}</p>
                          <span style={{ fontSize: 11, color: '#6B7280' }}>{getProfileEmail(rep.reporter)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Arrow / Indicator */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 40, color: '#EF4444', fontWeight: 700, fontSize: 12 }}>
                      REPORTED
                    </div>

                    {/* Reported Profile info */}
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <span style={{ display: 'block', fontSize: 10, color: '#9CA3AF', fontWeight: 600, textTransform: 'uppercase', marginBottom: 6 }}>Reported User</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img src={rep.reported?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'} alt="" style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: '2px solid #EF4444' }} />
                        <div>
                          <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>{rep.reported?.full_name}</p>
                          <span style={{ fontSize: 11, color: '#6B7280' }}>{getProfileEmail(rep.reported)} ({rep.reported?.status})</span>
                        </div>
                      </div>
                    </div>

                    {/* Report info */}
                    <div style={{ flex: 1.5, minWidth: 250, background: '#FFF5F5', border: '1px solid #FEE2E2', borderRadius: 12, padding: '12px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                        <ShieldAlert size={14} color="#DC2626" />
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#C53030' }}>Reason: {rep.reason}</span>
                      </div>
                      {rep.details && (
                        <p style={{ fontSize: 12, color: '#4A5568', margin: 0, fontStyle: 'italic', lineHeight: 1.5 }}>
                          "{rep.details}"
                        </p>
                      )}
                      <span style={{ display: 'block', fontSize: 10, color: '#A0AEC0', marginTop: 8 }}>
                        Reported on {new Date(rep.created_at).toLocaleString('en-IN')}
                      </span>
                    </div>

                  </div>

                  {/* Actions footer inside card */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, borderTop: '1px solid #F3F4F6', marginTop: 16, paddingTop: 14 }}>
                    <button
                      onClick={() => dismissReport(rep.id)}
                      style={{ background: '#F3F4F6', border: '1px solid #E5E7EB', borderRadius: 8, padding: '6px 14px', color: '#4B5563', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
                    >
                      Dismiss Report
                    </button>
                    <button
                      onClick={() => router.push(`/profile/${rep.reported_id}`)}
                      style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: '6px 14px', color: '#1D4ED8', cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
                    >
                      Inspect Profile
                    </button>
                    {rep.reported?.status !== 'rejected' ? (
                      <button
                        onClick={() => banUser(rep.reported_id, rep.reported?.full_name)}
                        disabled={actionLoading === rep.reported_id + '_ban'}
                        style={{ background: 'linear-gradient(135deg, #EF4444, #DC2626)', border: 'none', borderRadius: 8, padding: '6px 16px', color: 'white', cursor: 'pointer', fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        <Ban size={12} /> Ban & Suspend
                      </button>
                    ) : (
                      <span style={{ fontSize: 12, color: '#9CA3AF', fontWeight: 700, padding: '6px 12px', background: '#F3F4F6', borderRadius: 8 }}>
                         User Suspended
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {/* ==================== YOUPI UPI AUTO-VERIFY GATEWAY TAB ==================== */}
        {filter === 'youpi' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Status Header Banner */}
            <div style={{ background: 'linear-gradient(135deg, #1C1917, #2D1525)', borderRadius: 20, padding: 24, color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10B981', boxShadow: '0 0 10px #10B981' }} />
                  <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#10B981' }}>
                    YouPI-PG Gateway Active & Persistent
                  </span>
                </div>
                <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 4px', fontFamily: 'Georgia, serif' }}>
                  UPI Auto-Verification & Bank Observer
                </h2>
                <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', margin: 0, maxWidth: 600 }}>
                  Automatically detects incoming UPI bank credit SMS, extracts 12-digit UTR and ₹ amount, and approves Cupid users in real-time.
                </p>
              </div>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: '12px 18px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', fontWeight: 600, textTransform: 'uppercase' }}>Merchant UPI ID</div>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#FF7E53', marginTop: 2 }}>aditya.378@superyes</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: '12px 18px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.1)' }}>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', fontWeight: 600, textTransform: 'uppercase' }}>Credits Recorded</div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#10B981', marginTop: 2 }}>{youpiObservations.length}</div>
                </div>
              </div>
            </div>

            {/* Android Setup Guide Card */}
            <div style={{ background: 'white', borderRadius: 20, padding: 24, border: '1px solid #E5E7EB', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563EB' }}>
                  <Smartphone size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: 0 }}>
                    Android Phone Setup (Automated SMS Forwarder)
                  </h3>
                  <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>
                    Connect the phone that receives your bank SMS to Cupid in 2 minutes
                  </p>
                </div>
              </div>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 14, padding: 16, marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#475569', letterSpacing: '0.05em' }}>
                    Observer Webhook Target URL
                  </span>
                  <button
                    onClick={copyWebhookUrl}
                    style={{ background: copiedWebhook ? '#DCFCE7' : '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 8, padding: '5px 12px', fontSize: 12, fontWeight: 700, color: copiedWebhook ? '#15803D' : '#334155', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 5 }}
                  >
                    {copiedWebhook ? <Check size={14} /> : <Copy size={14} />}
                    {copiedWebhook ? 'Copied URL!' : 'Copy Webhook URL'}
                  </button>
                </div>
                <div style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 700, color: '#0F172A', background: 'white', border: '1px solid #CBD5E1', borderRadius: 10, padding: '10px 14px', wordBreak: 'break-all' }}>
                  https://cupidswipe.in/api/youpi/observer
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 14 }}>
                <div style={{ border: '1px solid #E2E8F0', borderRadius: 14, padding: 16, background: 'white' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#E0E7FF', color: '#4338CA', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>1</span>
                    <strong style={{ fontSize: 13, color: '#1E293B' }}>Install SMS Forwarder or MacroDroid</strong>
                  </div>
                  <p style={{ fontSize: 12, color: '#64748B', margin: 0, lineHeight: 1.5 }}>
                    Install <strong>MacroDroid</strong> (Free) or <strong>SMS Forwarder</strong> from Play Store on the Android phone with your bank SIM card.
                  </p>
                </div>

                <div style={{ border: '1px solid #E2E8F0', borderRadius: 14, padding: 16, background: 'white' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#E0E7FF', color: '#4338CA', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>2</span>
                    <strong style={{ fontSize: 13, color: '#1E293B' }}>Set Trigger: SMS Received</strong>
                  </div>
                  <p style={{ fontSize: 12, color: '#64748B', margin: 0, lineHeight: 1.5 }}>
                    Set trigger as <strong>SMS Received</strong> from any sender, or filter sender by bank (e.g. <code>*SBI*</code>, <code>*HDFC*</code>, <code>*ICICI*</code>, <code>*PAYTM*</code>).
                  </p>
                </div>

                <div style={{ border: '1px solid #E2E8F0', borderRadius: 14, padding: 16, background: 'white' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <span style={{ width: 24, height: 24, borderRadius: '50%', background: '#E0E7FF', color: '#4338CA', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>3</span>
                    <strong style={{ fontSize: 13, color: '#1E293B' }}>Set Action: HTTP POST</strong>
                  </div>
                  <p style={{ fontSize: 12, color: '#64748B', margin: 0, lineHeight: 1.5 }}>
                    Method: <code>POST</code><br />
                    Header: <code>Content-Type: application/json</code><br />
                    Body: <code>{`{"text": "{sms_body}", "sender": "{sms_number}"}`}</code>
                  </p>
                </div>
              </div>
            </div>

            {/* Live SMS Simulator & Tester */}
            <div style={{ background: 'white', borderRadius: 20, padding: 24, border: '1px solid #E5E7EB', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D97706' }}>
                  <Zap size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: 0 }}>
                    Live Bank SMS Parser Simulator
                  </h3>
                  <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>
                    Test how bank SMS messages are parsed into amount and 12-digit UTR in real time
                  </p>
                </div>
              </div>

              {/* Sample preset buttons */}
              <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#6B7280', alignSelf: 'center', marginRight: 4 }}>Sample Presets:</span>
                <button
                  type="button"
                  onClick={() => setSimulatedSms(`Dear SBI User, your A/c X1234 credited by INR 249.00 on ${new Date().toLocaleDateString('en-GB')} by UPI/ref ${Date.now().toString().slice(-12)}/Customer. Bal Rs 15420.00-SBI`)}
                  style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: 8, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                >
                  SBI (₹249)
                </button>
                <button
                  type="button"
                  onClick={() => setSimulatedSms(`Payment of Rs. 99 received from Rahul Kumar (UPI Ref no ${Date.now().toString().slice(-12)}) on PhonePe.`)}
                  style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: 8, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                >
                  PhonePe (₹99)
                </button>
                <button
                  type="button"
                  onClick={() => setSimulatedSms(`Received Rs 149.00 in your Paytm Payments Bank A/c from user@okaxis UPI Ref: ${Date.now().toString().slice(-12)}`)}
                  style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: 8, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                >
                  Paytm (₹149)
                </button>
                <button
                  type="button"
                  onClick={() => setSimulatedSms(`Rs 49.00 credited to HDFC Bank A/c xx4567 on ${new Date().toLocaleDateString('en-GB')} by UPI txn ${Date.now().toString().slice(-12)} from vpa rohit@apl`)}
                  style={{ background: '#F1F5F9', border: '1px solid #CBD5E1', borderRadius: 8, padding: '4px 10px', fontSize: 11, fontWeight: 700, cursor: 'pointer', color: '#334155' }}
                >
                  HDFC (₹49)
                </button>
              </div>

              <textarea
                value={simulatedSms}
                onChange={e => setSimulatedSms(e.target.value)}
                rows={3}
                placeholder="Paste incoming bank SMS here to test parser and record observation..."
                style={{ width: '100%', border: '1px solid #CBD5E1', borderRadius: 12, padding: '10px 14px', fontSize: 13, fontFamily: 'sans-serif', boxSizing: 'border-box', outline: 'none', marginBottom: 12 }}
              />

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <button
                  type="button"
                  onClick={handleSimulateSms}
                  disabled={simulating || !simulatedSms.trim()}
                  style={{ background: 'linear-gradient(135deg, #FF6A39, #E65100)', color: 'white', border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, opacity: (simulating || !simulatedSms.trim()) ? 0.6 : 1 }}
                >
                  {simulating ? <RefreshCw size={15} className="animate-spin" /> : <Zap size={15} />}
                  <span>{simulating ? 'Parsing...' : 'Simulate & Save Observation'}</span>
                </button>

                {simulationResult && (
                  <div style={{ fontSize: 12, fontWeight: 700, color: simulationResult.success ? '#15803D' : '#B91C1C', background: simulationResult.success ? '#DCFCE7' : '#FEE2E2', padding: '8px 14px', borderRadius: 8 }}>
                    {simulationResult.success 
                      ? `✓ Verified! Extracted ₹${simulationResult.observation?.amount} | UTR: ${simulationResult.observation?.bankReferenceNumber}`
                      : `✗ ${simulationResult.error}`
                    }
                  </div>
                )}
              </div>
            </div>

            {/* Observations Table */}
            <div style={{ background: 'white', borderRadius: 20, padding: 24, border: '1px solid #E5E7EB', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: 0 }}>
                    Recorded Bank Observations ({youpiObservations.length})
                  </h3>
                  <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>
                    Real-time bank credits saved in persistent storage ready for matching
                  </p>
                </div>
                <button
                  type="button"
                  onClick={fetchYoupiObservations}
                  disabled={loadingYoupi}
                  style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: 10, padding: '8px 16px', fontSize: 12, fontWeight: 700, color: '#334155', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <RefreshCw size={14} className={loadingYoupi ? 'animate-spin' : ''} />
                  <span>Refresh List</span>
                </button>
              </div>

              {loadingYoupi && youpiObservations.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8', fontSize: 13, fontWeight: 600 }}>
                  Fetching observations from persistent storage...
                </div>
              ) : youpiObservations.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center', color: '#94A3B8', background: '#F8FAFC', borderRadius: 14 }}>
                  <AlertCircle size={28} style={{ margin: '0 auto 8px', color: '#CBD5E1' }} />
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#475569' }}>No Bank Observations Recorded Yet</div>
                  <p style={{ fontSize: 12, color: '#94A3B8', marginTop: 4, maxWidth: 400, margin: '4px auto 0' }}>
                    Once you set up SMS forwarding on your phone or simulate an SMS above, incoming credits will appear here automatically.
                  </p>
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 13 }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #F1F5F9', color: '#64748B', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        <th style={{ padding: '10px 14px' }}>Amount</th>
                        <th style={{ padding: '10px 14px' }}>12-Digit UTR</th>
                        <th style={{ padding: '10px 14px' }}>Status</th>
                        <th style={{ padding: '10px 14px' }}>Observed At</th>
                        <th style={{ padding: '10px 14px' }}>Attributed User</th>
                        <th style={{ padding: '10px 14px' }}>Snippet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {youpiObservations.map((obs) => {
                        const isAttributed = obs.attributionStatus === 'ATTRIBUTED';
                        return (
                          <tr key={obs.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                            <td style={{ padding: '12px 14px', fontWeight: 800, color: '#0F172A', fontSize: 14 }}>
                              ₹{obs.amount}
                            </td>
                            <td style={{ padding: '12px 14px', fontFamily: 'monospace', fontWeight: 700, color: '#334155' }}>
                              {obs.bankReferenceNumber}
                            </td>
                            <td style={{ padding: '12px 14px' }}>
                              <span style={{
                                fontSize: 10, fontWeight: 800, padding: '3px 8px', borderRadius: 999,
                                background: isAttributed ? '#E0E7FF' : '#DCFCE7',
                                color: isAttributed ? '#4338CA' : '#15803D',
                                textTransform: 'uppercase', letterSpacing: '0.04em'
                              }}>
                                {obs.attributionStatus}
                              </span>
                            </td>
                            <td style={{ padding: '12px 14px', color: '#64748B', fontSize: 12 }}>
                              {new Date(obs.observedAt || obs.createdAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
                            </td>
                            <td style={{ padding: '12px 14px', color: '#334155', fontSize: 12 }}>
                              {obs.attributedUserId ? (
                                <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#2563EB' }}>
                                  {obs.attributedUserId.slice(0, 8)}...
                                </span>
                              ) : (
                                <span style={{ color: '#94A3B8', fontStyle: 'italic' }}>Pending Match</span>
                              )}
                            </td>
                            <td style={{ padding: '12px 14px', color: '#64748B', fontSize: 11, maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {obs.rawSnippet || '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== WHATSAPP OUTREACH TAB ==================== */}
        {filter === 'whatsapp' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
            {/* Header Banner */}
            <div style={{ background: 'linear-gradient(135deg, #18181B 0%, #1F2937 60%, #064E3B 100%)', borderRadius: 20, padding: 26, color: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#34D399', boxShadow: '0 0 10px #34D399' }} />
                  <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#A7F3D0' }}>
                    100% Free • Safe Personal WhatsApp Outreach Hub
                  </span>
                </div>
                <h2 style={{ fontSize: 24, fontWeight: 800, margin: '0 0 6px', fontFamily: 'Georgia, serif' }}>
                  WhatsApp Follow-ups &amp; Payment Recovery
                </h2>
                <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)', margin: 0, maxWidth: 640, lineHeight: 1.5 }}>
                  Direct 1-click WhatsApp messaging for unpaid males, inactive female members, and zero-match users. Direct wa.me links with automatic queue cleanup.
                </p>
              </div>

              <div className="admin-wa-stats">
                <div style={{ background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', borderRadius: 14, padding: '10px 14px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.15)' }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#A7F3D0', fontWeight: 700 }}>Unpaid Males</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: 'white', marginTop: 2 }}>
                    {allProfiles.filter(p => isMale(p.gender) && p.status === 'pending' && !p.payment_screenshot).length}
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', borderRadius: 14, padding: '10px 14px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.15)' }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#A7F3D0', fontWeight: 700 }}>Inactive Females (7+)</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: 'white', marginTop: 2 }}>
                    {allProfiles.filter(p => isFemale(p.gender) && p.created_at && (Date.now() - new Date(p.created_at).getTime() > 7 * 24 * 60 * 60 * 1000)).length}
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', borderRadius: 14, padding: '10px 14px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.15)' }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#A7F3D0', fontWeight: 700 }}>0-Match Females</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: 'white', marginTop: 2 }}>
                    {allProfiles.filter(p => isFemale(p.gender) && (!p.match_count || p.match_count === 0)).length}
                  </div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', borderRadius: 14, padding: '10px 14px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.15)' }}>
                  <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#A7F3D0', fontWeight: 700 }}>Total Contacted</div>
                  <div style={{ fontSize: 20, fontWeight: 900, color: 'white', marginTop: 2 }}>
                    {allProfiles.filter(p => p.prompts?.some((pr: any) => pr.question === '_metadata_whatsapp_sent')).length}
                  </div>
                </div>
              </div>
            </div>

            {/* Filter and Control Card */}
            <div className="admin-card-pad" style={{ background: 'white', borderRadius: 18, padding: 18, border: '1px solid #E5E7EB', boxShadow: '0 2px 10px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Row 1: Gender Tabs */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', gap: 6, background: '#F3F4F6', padding: 4, borderRadius: 12, overflowX: 'auto', maxWidth: '100%' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setWaGenderFilter('males');
                      setWaSubFilter('unpaid_dropped');
                    }}
                    style={{
                      padding: '8px 18px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
                      background: waGenderFilter === 'males' ? '#065F46' : 'transparent',
                      color: waGenderFilter === 'males' ? 'white' : '#4B5563',
                      boxShadow: waGenderFilter === 'males' ? '0 2px 8px rgba(6,95,70,0.3)' : 'none',
                      transition: 'all 0.15s ease',
                      display: 'flex', alignItems: 'center', gap: 6
                    }}
                  >
                    <span>👨 Males (Payment Recovery)</span>
                    <span style={{ fontSize: 10, background: waGenderFilter === 'males' ? 'rgba(255,255,255,0.25)' : '#E5E7EB', padding: '1px 7px', borderRadius: 999 }}>
                      {allProfiles.filter(p => isMale(p.gender)).length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWaGenderFilter('females');
                      setWaSubFilter('inactive_7d');
                    }}
                    style={{
                      padding: '8px 18px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
                      background: waGenderFilter === 'females' ? '#BE185D' : 'transparent',
                      color: waGenderFilter === 'females' ? 'white' : '#4B5563',
                      boxShadow: waGenderFilter === 'females' ? '0 2px 8px rgba(190,24,93,0.3)' : 'none',
                      transition: 'all 0.15s ease',
                      display: 'flex', alignItems: 'center', gap: 6
                    }}
                  >
                    <span>👩 Females (Retention &amp; Matches)</span>
                    <span style={{ fontSize: 10, background: waGenderFilter === 'females' ? 'rgba(255,255,255,0.25)' : '#E5E7EB', padding: '1px 7px', borderRadius: 999 }}>
                      {allProfiles.filter(p => isFemale(p.gender)).length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWaGenderFilter('all');
                      setWaSubFilter('all');
                    }}
                    style={{
                      padding: '8px 18px', borderRadius: 10, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 700,
                      background: waGenderFilter === 'all' ? '#1F2937' : 'transparent',
                      color: waGenderFilter === 'all' ? 'white' : '#4B5563',
                      boxShadow: waGenderFilter === 'all' ? '0 2px 8px rgba(31,41,55,0.3)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    👥 All ({allProfiles.length})
                  </button>
                </div>

                {/* Contacted Filter Toggle */}
                <div style={{ display: 'flex', gap: 6, background: '#F8FAFC', padding: 4, borderRadius: 10, border: '1px solid #E2E8F0' }}>
                  {[
                    { id: 'all', label: 'All Status' },
                    { id: 'not_contacted', label: '⏳ Not Contacted' },
                    { id: 'contacted', label: '✅ Contacted' }
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setWaContactFilter(opt.id as any)}
                      style={{
                        padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 11, fontWeight: 700,
                        background: waContactFilter === opt.id ? '#047857' : 'transparent',
                        color: waContactFilter === opt.id ? 'white' : '#64748B',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Row 2: Sub-filter Scenarios & Live Search */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                {/* Sub-scenarios pills */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {waGenderFilter === 'males' ? (
                    <>
                      {[
                        { id: 'unpaid_dropped', label: '⚠️ Left at Payment (Pending, No Proof)', count: allProfiles.filter(p => isMale(p.gender) && p.status === 'pending' && !p.payment_screenshot).length },
                        { id: 'invalid_rejected', label: '❌ Rejected / Invalid Proof', count: allProfiles.filter(p => isMale(p.gender) && p.status === 'rejected').length },
                        { id: 'expired', label: '⌛ Expired Plan', count: allProfiles.filter(p => isMale(p.gender) && (p.status === 'expired' || (p.expires_at && new Date(p.expires_at) < new Date()))).length },
                        { id: 'all_males', label: '📋 All Males', count: allProfiles.filter(p => isMale(p.gender)).length },
                      ].map(sc => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setWaSubFilter(sc.id)}
                          style={{
                            padding: '6px 14px', borderRadius: 20, border: `1px solid ${waSubFilter === sc.id ? '#059669' : '#E5E7EB'}`,
                            cursor: 'pointer', fontSize: 12, fontWeight: 700,
                            background: waSubFilter === sc.id ? '#ECFDF5' : 'white',
                            color: waSubFilter === sc.id ? '#065F46' : '#374151',
                            display: 'flex', alignItems: 'center', gap: 6
                          }}
                        >
                          <span>{sc.label}</span>
                          <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: waSubFilter === sc.id ? '#059669' : '#F3F4F6', color: waSubFilter === sc.id ? 'white' : '#6B7280' }}>
                            {sc.count}
                          </span>
                        </button>
                      ))}
                    </>
                  ) : waGenderFilter === 'females' ? (
                    <>
                      {[
                        { id: 'inactive_7d', label: '💤 Inactive (> 7 Days)', count: allProfiles.filter(p => isFemale(p.gender) && p.created_at && (Date.now() - new Date(p.created_at).getTime() > 7 * 24 * 60 * 60 * 1000)).length },
                        { id: 'zero_matches', label: '💔 Zero Matches (Need Motivation)', count: allProfiles.filter(p => isFemale(p.gender) && (!p.match_count || p.match_count === 0)).length },
                        { id: 'pending_female', label: '⏳ Pending Approval', count: allProfiles.filter(p => isFemale(p.gender) && p.status === 'pending').length },
                        { id: 'deleted_archived', label: '📦 Deleted / Archived', count: allProfiles.filter(p => isFemale(p.gender) && p.status === 'archived').length },
                        { id: 'all_females', label: '📋 All Females', count: allProfiles.filter(p => isFemale(p.gender)).length },
                      ].map(sc => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => setWaSubFilter(sc.id)}
                          style={{
                            padding: '6px 14px', borderRadius: 20, border: `1px solid ${waSubFilter === sc.id ? '#DB2777' : '#E5E7EB'}`,
                            cursor: 'pointer', fontSize: 12, fontWeight: 700,
                            background: waSubFilter === sc.id ? '#FDF2F8' : 'white',
                            color: waSubFilter === sc.id ? '#9D174D' : '#374151',
                            display: 'flex', alignItems: 'center', gap: 6
                          }}
                        >
                          <span>{sc.label}</span>
                          <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 999, background: waSubFilter === sc.id ? '#DB2777' : '#F3F4F6', color: waSubFilter === sc.id ? 'white' : '#6B7280' }}>
                            {sc.count}
                          </span>
                        </button>
                      ))}
                    </>
                  ) : (
                    <div style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>Showing all profiles across Cupid</div>
                  )}
                </div>

                {/* Search Box */}
                <div className="admin-wa-search">
                  <input
                    type="text"
                    value={waSearchQuery}
                    onChange={(e) => setWaSearchQuery(e.target.value)}
                    placeholder="Search name, phone, college..."
                    style={{
                      width: '100%', padding: '9px 14px 9px 34px', borderRadius: 10, border: '1px solid #D1D5DB',
                      fontSize: 13, fontWeight: 600, outline: 'none', boxSizing: 'border-box'
                    }}
                  />
                  <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', fontSize: 13 }}>
                    🔍
                  </span>
                  {waSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setWaSearchQuery('')}
                      style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', color: '#9CA3AF', fontSize: 11, fontWeight: 700 }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* User Cards List */}
            {(() => {
              const waList = getFilteredWaProfiles();
              if (waList.length === 0) {
                return (
                  <div style={{ background: 'white', borderRadius: 20, padding: 60, textAlign: 'center', border: '1px solid #E5E7EB', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
                    <div style={{ width: 56, height: 56, borderRadius: '50%', background: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', fontSize: 24 }}>
                      ✓
                    </div>
                    <h3 style={{ fontSize: 16, fontWeight: 800, color: '#111827', margin: 0 }}>No Profiles Match This Filter</h3>
                    <p style={{ fontSize: 13, color: '#6B7280', margin: '6px auto 0', maxWidth: 420 }}>
                      All users in this category have either completed their actions, been contacted, or there are no drop-offs matching your current selection.
                    </p>
                  </div>
                );
              }

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px', flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#4B5563' }}>
                      Showing {Math.min(waList.length, displayLimit)} of {waList.length} user{waList.length !== 1 ? 's' : ''}
                    </span>
                    <span style={{ fontSize: 11, color: '#059669', fontWeight: 700 }}>
                      💡 Tip: Click &quot;⚡ Open WhatsApp &amp; Reject&quot; to open chat and clean up the Pending queue simultaneously!
                    </span>
                  </div>

                  {waList.slice(0, displayLimit).map((p) => {
                    const phone = getProfilePhone(p);
                    const formattedPhone = cleanPhoneForWhatsApp(phone);
                    const isM = isMale(p.gender);
                    const isPending = p.status === 'pending';
                    const hasScreenshot = !!p.payment_screenshot;
                    const college = getProfileCollege(p);
                    const matchCount = p.match_count || 0;
                    const daysAgo = p.created_at ? Math.floor((Date.now() - new Date(p.created_at).getTime()) / (1000 * 60 * 60 * 24)) : 0;
                    
                    const contactedRecord = p.prompts?.find((pr: any) => pr.question === '_metadata_whatsapp_sent');
                    const selectedTemplate = getEffectiveTemplate(p);
                    const firstName = p.full_name ? p.full_name.trim().split(' ')[0] : 'there';
                    const waLink = getWaLinkForUser(p);
                    const previewText = selectedTemplate.text(firstName, waLink);
                    const waUrl = phone && formattedPhone ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(previewText)}` : null;

                    return (
                      <div
                        key={p.id}
                        style={{
                          background: 'white',
                          border: `1px solid ${contactedRecord ? '#A7F3D0' : '#E5E7EB'}`,
                          borderRadius: 20,
                          boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
                          overflow: 'hidden',
                          display: 'flex',
                          flexDirection: 'column',
                          transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
                        }}
                      >
                        {/* Card Top: Profile Details Header */}
                        <div style={{ padding: '20px 24px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                            {/* Avatar */}
                            <div style={{ position: 'relative', flexShrink: 0 }}>
                              {p.photos && p.photos.length > 0 ? (
                                <img
                                  loading="lazy"
                                  decoding="async"
                                  src={p.photos[0]}
                                  alt={p.full_name}
                                  style={{ width: 52, height: 52, borderRadius: 14, objectFit: 'cover', border: '2px solid #F3F4F6' }}
                                />
                              ) : (
                                <div style={{ width: 52, height: 52, borderRadius: 14, background: isM ? '#EFF6FF' : '#FDF2F8', color: isM ? '#2563EB' : '#DB2777', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19, fontWeight: 800 }}>
                                  {p.full_name ? p.full_name.charAt(0).toUpperCase() : '?'}
                                </div>
                              )}
                              <span style={{ position: 'absolute', bottom: -2, right: -2, fontSize: 13 }}>
                                {isM ? '👨' : '👩'}
                              </span>
                            </div>

                            {/* Info */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: 16, fontWeight: 800, color: '#111827' }}>
                                  {p.full_name || 'Anonymous User'}
                                </span>
                                {p.age && <span style={{ fontSize: 13, color: '#6B7280', fontWeight: 600 }}>• {p.age} yrs</span>}
                                {daysAgo > 0 && (
                                  <span style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 500 }}>
                                    (Joined {daysAgo}d ago)
                                  </span>
                                )}
                              </div>

                              {/* City & College */}
                              {(p.city || college) && (
                                <div style={{ fontSize: 12, color: '#6B7280', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  {p.city && <span>📍 {p.city}</span>}
                                  {p.city && college && <span style={{ color: '#D1D5DB' }}>•</span>}
                                  {college && <span>🎓 {college}</span>}
                                </div>
                              )}

                              {/* Badges Bar */}
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                                {/* Account Status */}
                                <span style={{
                                  fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 999, textTransform: 'uppercase', letterSpacing: '0.04em',
                                  background: p.status === 'approved' ? '#DCFCE7' : p.status === 'pending' ? '#FEF3C7' : '#FEE2E2',
                                  color: p.status === 'approved' ? '#15803D' : p.status === 'pending' ? '#B45309' : '#B91C1C'
                                }}>
                                  {p.status}
                                </span>

                                {/* Payment Screenshot Badge for Males */}
                                {isM && (
                                  <span style={{
                                    fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
                                    background: hasScreenshot ? '#EEF2FF' : '#FEF2F2',
                                    color: hasScreenshot ? '#4338CA' : '#DC2626',
                                    border: `1px solid ${hasScreenshot ? '#C7D2FE' : '#FECACA'}`
                                  }}>
                                    {hasScreenshot ? '📸 Proof Uploaded' : '❌ No Payment Proof'}
                                  </span>
                                )}

                                {/* Matches Badge for Females */}
                                {!isM && (
                                  <span style={{
                                    fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
                                    background: matchCount > 0 ? '#FDF2F8' : '#F3F4F6',
                                    color: matchCount > 0 ? '#DB2777' : '#6B7280',
                                    border: `1px solid ${matchCount > 0 ? '#FBCFE8' : '#E5E7EB'}`
                                  }}>
                                    {matchCount > 0 ? `💕 ${matchCount} Matches` : '💔 0 Matches'}
                                  </span>
                                )}

                                {/* Contacted Badge */}
                                {contactedRecord && (
                                  <span style={{
                                    fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 999,
                                    background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0',
                                    display: 'inline-flex', alignItems: 'center', gap: 4
                                  }}>
                                    ✓ WhatsApp Sent ({new Date(contactedRecord.answer).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Top-Right: Direct WhatsApp Clickable Phone Link */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {phone && formattedPhone ? (
                              <a
                                href={waUrl || `https://wa.me/${formattedPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Click to open direct chat on WhatsApp"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  background: '#ECFDF5',
                                  color: '#047857',
                                  border: '1px solid #A7F3D0',
                                  padding: '6px 14px',
                                  borderRadius: 999,
                                  fontSize: 13,
                                  fontWeight: 800,
                                  textDecoration: 'none',
                                  boxShadow: '0 1px 3px rgba(4,120,87,0.1)',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <MessageCircle size={15} color="#059669" />
                                <span>+{formattedPhone}</span>
                                <ExternalLink size={12} color="#059669" />
                              </a>
                            ) : (
                              <span style={{ fontSize: 12, color: '#9CA3AF', fontStyle: 'italic', padding: '6px 10px' }}>
                                No phone number
                              </span>
                            )}

                            {phone && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(phone);
                                  toast.success('Phone copied to clipboard!');
                                }}
                                title="Copy Phone Number"
                                style={{
                                  border: '1px solid #E5E7EB',
                                  background: '#F9FAFB',
                                  cursor: 'pointer',
                                  color: '#6B7280',
                                  borderRadius: 8,
                                  padding: '6px 8px',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                <Copy size={13} />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Card Middle: Message Template & Live WhatsApp Chat Bubble Preview */}
                        <div style={{ padding: '0 24px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {/* Template Dropdown Selector */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <MessageSquare size={14} color="#059669" />
                              <span style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#4B5563', letterSpacing: '0.05em' }}>
                                Outreach Template:
                              </span>
                            </div>

                            <select
                              value={selectedTemplate.id}
                              onChange={(e) => {
                                setWaUserTemplateSelection(prev => ({
                                  ...prev,
                                  [p.id]: e.target.value
                                }));
                              }}
                              style={{
                                fontSize: 12, fontWeight: 700, padding: '6px 12px', borderRadius: 8,
                                border: '1px solid #D1D5DB', background: '#F9FAFB', color: '#111827', outline: 'none', cursor: 'pointer'
                              }}
                            >
                              {WA_TEMPLATES.filter(t => isM ? t.gender === 'male' : t.gender === 'female').map(t => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* WhatsApp Bubble Preview */}
                          <div style={{
                            background: '#F0FDF4',
                            border: '1px solid #DCFCE7',
                            borderRadius: 14,
                            padding: '14px 18px',
                            position: 'relative'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981' }} />
                              <span style={{ fontSize: 11, fontWeight: 800, color: '#065F46', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                Pre-filled WhatsApp Message Preview:
                              </span>
                            </div>
                            <p style={{ margin: 0, fontSize: 13, color: '#1F2937', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
                              {previewText}
                            </p>
                          </div>
                        </div>

                        {/* Card Footer: Stable Action Bar */}
                        <div style={{
                          padding: '14px 24px',
                          borderTop: '1px solid #F3F4F6',
                          background: '#FAFAFA',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: 12
                        }}>
                          {/* Left context note */}
                          <div style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>
                            {isM && isPending ? (
                              <span style={{ color: '#B91C1C', display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span>⚠️ Pending Male without verified payment</span>
                              </span>
                            ) : !isM && matchCount === 0 ? (
                              <span style={{ color: '#B45309' }}>
                                💔 Needs motivation to like profiles and connect
                              </span>
                            ) : (
                              <span style={{ color: '#047857' }}>
                                💬 Ready for 1-click personal WhatsApp follow-up
                              </span>
                            )}
                          </div>

                          {/* Action Buttons Right */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            {/* Customize message button */}
                            <button
                              type="button"
                              onClick={() => {
                                setWaModalProfile(p);
                                setWaModalTemplateId(selectedTemplate.id);
                                setWaModalCustomMessage(previewText);
                                setWaModalAutoReject(isM && isPending);
                              }}
                              style={{
                                background: 'white',
                                border: '1px solid #D1D5DB',
                                borderRadius: 10,
                                padding: '9px 14px',
                                fontSize: 12,
                                fontWeight: 700,
                                color: '#374151',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                transition: 'all 0.15s ease'
                              }}
                            >
                              ✏️ Customize
                            </button>

                            {/* If Male & Pending: Send & Reject option */}
                            {isM && isPending && (
                              <a
                                href={waUrl || '#'}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => {
                                  if (!waUrl) {
                                    e.preventDefault();
                                    toast.error('No valid phone number for this profile.');
                                    return;
                                  }
                                  handleSendAndReject(p, selectedTemplate.id);
                                }}
                                style={{
                                  background: 'linear-gradient(135deg, #DC2626, #991B1B)',
                                  color: 'white',
                                  borderRadius: 10,
                                  padding: '9px 16px',
                                  fontSize: 12,
                                  fontWeight: 800,
                                  textDecoration: 'none',
                                  cursor: waUrl ? 'pointer' : 'not-allowed',
                                  opacity: waUrl ? 1 : 0.5,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  boxShadow: '0 2px 8px rgba(220,38,38,0.25)',
                                  transition: 'all 0.15s ease'
                                }}
                              >
                                <MessageCircle size={15} />
                                <span>⚡ Open WhatsApp &amp; Reject (Remove Pending) ↗</span>
                              </a>
                            )}

                            {/* Send Message Link (Primary for females / secondary for pending males) */}
                            <a
                              href={waUrl || '#'}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                if (!waUrl) {
                                  e.preventDefault();
                                  toast.error('No valid phone number for this profile.');
                                  return;
                                }
                                handleMarkContacted(p, selectedTemplate.id);
                              }}
                              style={{
                                background: isM && isPending ? 'white' : 'linear-gradient(135deg, #059669, #047857)',
                                color: isM && isPending ? '#047857' : 'white',
                                border: isM && isPending ? '1px solid #10B981' : 'none',
                                borderRadius: 10,
                                padding: '9px 16px',
                                fontSize: 12,
                                fontWeight: 800,
                                textDecoration: 'none',
                                cursor: waUrl ? 'pointer' : 'not-allowed',
                                opacity: waUrl ? 1 : 0.5,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                boxShadow: isM && isPending ? 'none' : '0 2px 8px rgba(5,150,105,0.25)',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <MessageCircle size={15} />
                              <span>{isM && isPending ? 'Send Reminder Only ↗' : 'Open in WhatsApp (wa.me) ↗'}</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {waList.length > displayLimit && (
                    <button
                      type="button"
                      onClick={() => setDisplayLimit(prev => prev + 25)}
                      style={{
                        width: '100%', padding: '12px 16px', borderRadius: 14, border: '1px solid #D1FAE5',
                        background: 'white', color: '#065F46', fontSize: 13, fontWeight: 800, cursor: 'pointer',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                      }}
                    >
                      Load 25 More ({waList.length - displayLimit} remaining)
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>

      {/* ========= REJECTION REASON MODAL ========= */}
      {rejectingProfile && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
        }}>
          <div className="admin-modal-card" style={{ maxWidth: 460 }}>
            <div style={{ textAlign: 'center', marginBottom: 28 }}>
              <div style={{ width: 52, height: 52, borderRadius: 16, background: 'linear-gradient(135deg, #7F1D1D, #DC2626)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                <span style={{ fontSize: 24 }}></span>
              </div>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#111827' }}>Reject Profile</h2>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: '#6B7280' }}>
                Select a reason for rejecting <strong style={{ color: '#111827' }}>{rejectingProfile.name}</strong>
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28 }}>
              {[
                { value: 'incomplete', emoji: '', label: 'Incomplete Profile', desc: 'Missing photos, bio, or key details' },
                { value: 'suspicious', emoji: '', label: 'Suspicious Profile', desc: 'Fake, stolen, or misleading info' },
                { value: 'fake_photos', emoji: '', label: 'Fake / Dummy Photos', desc: 'Random internet photos, not their real face' },
                { value: 'wrong_payment', emoji: '', label: 'Wrong Payment Proof', desc: 'Invalid, unclear, or unverifiable screenshot' },
                { value: 'other', emoji: '', label: 'Other / General', desc: 'General rejection, no specific reason' },
              ].map(opt => (
                <div
                  key={opt.value}
                  onClick={() => setRejectReason(opt.value)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    border: `2px solid ${rejectReason === opt.value ? '#DC2626' : '#E5E7EB'}`,
                    borderRadius: 14, padding: '12px 16px', cursor: 'pointer',
                    background: rejectReason === opt.value ? '#FEF2F2' : 'white',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span style={{ fontSize: 20, flexShrink: 0 }}>{opt.emoji}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{opt.label}</div>
                    <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>{opt.desc}</div>
                  </div>
                  <div style={{
                    width: 18, height: 18, borderRadius: '50%',
                    border: `2px solid ${rejectReason === opt.value ? '#DC2626' : '#D1D5DB'}`,
                    background: rejectReason === opt.value ? '#DC2626' : 'white',
                    flexShrink: 0, transition: 'all 0.15s'
                  }} />
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button
                onClick={() => setRejectingProfile(null)}
                style={{ flex: 1, background: '#F3F4F6', border: 'none', borderRadius: 12, padding: '13px', fontSize: 14, fontWeight: 700, color: '#4B5563', cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                onClick={handleRejectConfirm}
                style={{ flex: 1, background: 'linear-gradient(135deg, #7F1D1D, #DC2626)', border: 'none', borderRadius: 12, padding: '13px', fontSize: 14, fontWeight: 700, color: 'white', cursor: 'pointer', boxShadow: '0 4px 14px rgba(220,38,38,0.35)' }}
              >
                 Reject & Send Email
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========= WHATSAPP CUSTOMIZE / PREVIEW MODAL ========= */}
      {waModalProfile && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 9999,
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
        }}>
          <div className="admin-modal-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #F3F4F6', paddingBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 44, height: 44, borderRadius: 12, background: '#ECFDF5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <MessageCircle size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#111827' }}>
                    Send WhatsApp Message
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: '#6B7280' }}>
                    To <strong style={{ color: '#111827' }}>{waModalProfile.full_name}</strong> ({getProfilePhone(waModalProfile) || 'No Phone'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWaModalProfile(null)}
                style={{ border: 'none', background: '#F3F4F6', width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', fontSize: 14, fontWeight: 700, color: '#6B7280' }}
              >
                ✕
              </button>
            </div>

            {/* Template Dropdown */}
            <div>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#6B7280', marginBottom: 6 }}>
                Switch Template Preset
              </label>
              <select
                value={waModalTemplateId}
                onChange={(e) => {
                  const newTid = e.target.value;
                  setWaModalTemplateId(newTid);
                  const t = WA_TEMPLATES.find(x => x.id === newTid);
                  if (t) {
                    const firstName = waModalProfile.full_name ? waModalProfile.full_name.trim().split(' ')[0] : 'there';
                    setWaModalCustomMessage(t.text(firstName, getWaLinkForUser(waModalProfile)));
                  }
                }}
                style={{ width: '100%', padding: '10px 14px', borderRadius: 12, border: '1px solid #D1D5DB', fontSize: 13, fontWeight: 600, outline: 'none' }}
              >
                {WA_TEMPLATES.filter(t => isMale(waModalProfile.gender) ? t.gender === 'male' : t.gender === 'female').map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </div>

            {/* Editable Textarea */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#6B7280' }}>
                  English Message (Edit as needed)
                </label>
                <span style={{ fontSize: 11, color: '#9CA3AF' }}>{waModalCustomMessage.length} characters</span>
              </div>
              <textarea
                rows={5}
                value={waModalCustomMessage}
                onChange={(e) => setWaModalCustomMessage(e.target.value)}
                style={{
                  width: '100%', padding: 12, borderRadius: 12, border: '1px solid #D1D5DB', fontSize: 13,
                  lineHeight: 1.5, fontFamily: 'sans-serif', outline: 'none', resize: 'vertical', boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Checkbox for Reject & Remove from Pending (for males) */}
            {isMale(waModalProfile.gender) && waModalProfile.status === 'pending' && (
              <label style={{
                display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', background: '#FEF2F2',
                border: '1px solid #FCA5A5', borderRadius: 12, cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#991B1B'
              }}>
                <input
                  type="checkbox"
                  checked={waModalAutoReject}
                  onChange={(e) => setWaModalAutoReject(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: '#DC2626', cursor: 'pointer' }}
                />
                <span>Also reject profile &amp; remove from Pending queue immediately</span>
              </label>
            )}

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => setWaModalProfile(null)}
                style={{ flex: 1, padding: '12px', borderRadius: 12, border: '1px solid #D1D5DB', background: 'white', fontSize: 13, fontWeight: 700, color: '#4B5563', cursor: 'pointer' }}
              >
                Cancel
              </button>
              {(() => {
                const modalPhone = waModalProfile ? cleanPhoneForWhatsApp(getProfilePhone(waModalProfile)) : '';
                const modalWaUrl = modalPhone ? `https://wa.me/${modalPhone}?text=${encodeURIComponent(waModalCustomMessage)}` : null;
                return (
                  <a
                    href={modalWaUrl || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={async (e) => {
                      if (!modalWaUrl) {
                        e.preventDefault();
                        toast.error('No valid phone number for this profile.');
                        return;
                      }
                      if (waModalAutoReject && waModalProfile.status === 'pending') {
                        await handleSendAndReject(waModalProfile, waModalTemplateId);
                      } else {
                        await handleMarkContacted(waModalProfile, waModalTemplateId);
                      }
                      setWaModalProfile(null);
                    }}
                    style={{
                      flex: 2, padding: '12px', borderRadius: 12, border: 'none',
                      background: 'linear-gradient(135deg, #059669, #047857)', color: 'white',
                      fontSize: 13, fontWeight: 800, textDecoration: 'none', cursor: modalWaUrl ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      boxShadow: '0 4px 14px rgba(5,150,105,0.3)', opacity: modalWaUrl ? 1 : 0.6
                    }}
                  >
                    <MessageCircle size={16} />
                    <span>Open in WhatsApp (wa.me) ↗</span>
                  </a>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ========= SILENT READ-ONLY MATCH CHAT INSPECTOR MODAL ========= */}
      {chatInspectModal && (
        <div
          onClick={() => setChatInspectModal(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: '#F8F5F1',
              borderRadius: 22,
              maxWidth: 540,
              width: '100%',
              maxHeight: '88dvh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 24px 80px rgba(0,0,0,0.28)'
            }}
          >
            {/* Header */}
            <div style={{
              background: 'white',
              borderBottom: '1px solid #E5E7EB',
              padding: '14px 18px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexShrink: 0
            }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: '#111827' }}>
                    {chatInspectModal.userA?.full_name || 'User'}
                  </span>
                  <span style={{ fontSize: 12, color: '#9CA3AF', fontWeight: 700 }}>↔</span>
                  <span style={{ fontSize: 14.5, fontWeight: 800, color: '#FF5A36' }}>
                    {chatInspectModal.userB?.full_name || 'Match'}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#059669', fontWeight: 700, marginTop: 2, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Eye size={12} /> Silent Read-Only · Users are not notified &amp; read state is unchanged
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => openSilentChatViewer(chatInspectModal.userA, chatInspectModal.userB)}
                  disabled={loadingChatInspect}
                  title="Refresh conversation"
                  style={{
                    border: '1px solid #E5E7EB', background: '#F9FAFB', borderRadius: 8,
                    padding: '6px 10px', fontSize: 12, fontWeight: 700, color: '#374151',
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4
                  }}
                >
                  <RefreshCw size={12} className={loadingChatInspect ? 'animate-spin' : ''} />
                </button>
                <button
                  type="button"
                  onClick={() => setChatInspectModal(null)}
                  style={{
                    border: 'none', background: '#F3F4F6', borderRadius: 8,
                    padding: '6px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#374151'
                  }}
                >
                  ✕ Close
                </button>
              </div>
            </div>

            {/* Messages Feed */}
            <div style={{
              flex: 1,
              overflowY: 'auto',
              padding: '16px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              minHeight: 220
            }}>
              {loadingChatInspect ? (
                <div style={{ padding: 48, textAlign: 'center', color: '#6B7280', fontSize: 13, fontWeight: 600 }}>
                  Loading conversation silently...
                </div>
              ) : chatInspectMessages.length === 0 ? (
                <div style={{ padding: 48, textAlign: 'center', color: '#9CA3AF', fontSize: 13, fontWeight: 600 }}>
                  No messages exchanged between these two profiles yet.
                </div>
              ) : (
                chatInspectMessages.map((msg) => {
                  const isFromUserA = msg.sender_id === chatInspectModal.userA?.id;
                  const senderName = isFromUserA
                    ? (chatInspectModal.userA?.full_name || 'User A')
                    : (chatInspectModal.userB?.full_name || 'User B');
                  const parsed = parseInspectMessage(msg.content);
                  const isSticker = parsed.text.startsWith('sticker:');
                  const stickerUrl = isSticker ? parsed.text.replace('sticker:', '') : '';

                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isFromUserA ? 'flex-end' : 'flex-start',
                        alignSelf: isFromUserA ? 'flex-end' : 'flex-start',
                        maxWidth: '82%',
                        minWidth: 0
                      }}
                    >
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#6B7280', marginBottom: 2, paddingInline: 4 }}>
                        {senderName}
                      </span>
                      <div style={{
                        padding: isSticker ? 0 : '9px 13px',
                        borderRadius: isFromUserA ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                        background: isSticker ? 'transparent' : (isFromUserA ? '#FF5A36' : '#FFFFFF'),
                        color: isFromUserA ? '#FFFFFF' : '#111827',
                        fontSize: 13.5,
                        fontWeight: 600,
                        lineHeight: 1.4,
                        boxShadow: isSticker ? 'none' : '0 1px 4px rgba(0,0,0,0.06)',
                        overflowWrap: 'anywhere',
                        wordBreak: 'break-word',
                        maxWidth: '100%'
                      }}>
                        {parsed.isReply && parsed.replyTo && (
                          <div style={{
                            background: isFromUserA ? 'rgba(0,0,0,0.16)' : '#F3F4F6',
                            borderLeft: `3px solid ${isFromUserA ? '#FFFFFF' : '#FF5A36'}`,
                            borderRadius: 6,
                            padding: '4px 8px',
                            marginBottom: 4,
                            fontSize: 11,
                            color: isFromUserA ? '#F4F4F5' : '#4B5563'
                          }}>
                            <div style={{ fontWeight: 800, fontSize: 10 }}>{parsed.replyTo.senderName}</div>
                            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 240 }}>
                              {parsed.replyTo.content}
                            </div>
                          </div>
                        )}
                        {isSticker ? (
                          <img src={stickerUrl} alt="sticker" style={{ width: 84, height: 84, objectFit: 'contain', display: 'block' }} />
                        ) : (
                          <span>{parsed.text}</span>
                        )}
                      </div>
                      <span style={{ fontSize: 10, color: '#9CA3AF', marginTop: 2, paddingInline: 4 }}>
                        {new Date(msg.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        {' · '}
                        {msg.read ? 'Seen' : 'Unread'}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// --- EmailJS Templates and Helper ---
const getApprovalEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #581C3F, #FF6A39); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Welcome to Cupid! </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your gateway to beautiful, intentional relationships.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">Great news! Our administrative team has reviewed your profile details and approved your account. Your profile is now live and visible to potential matches on Cupid.</p>
    
    <div style="background-color: #FFF8F6; border: 1px solid rgba(255, 106, 57, 0.15); border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
      <h3 style="margin: 0 0 8px 0; color: #FF6A39; font-size: 16px; font-weight: 700;">Start Discovering Today</h3>
      <p style="margin: 0 0 16px 0; font-size: 14px; color: #6B7280;">Log in now to browse high-intent profiles and spark deep conversations.</p>
      <a href="${origin}/browse" target="_blank" style="background: linear-gradient(135deg, #581C3F, #FF6A39); color: white; text-decoration: none; padding: 12px 30px; border-radius: 50px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(255, 106, 57, 0.35);">Go to Discover</a>
    </div>

    <p style="font-size: 14px; color: #9CA3AF; margin-bottom: 0;">If you have any questions or need support, feel free to contact us. We wish you the absolute best on your dating journey!</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getRenewalEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #1E3A8A, #3B82F6); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Renew Your Premium Access </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Don't let your connections fade away.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">Your premium subscription on Cupid has been renewed successfully! Your profile is active and visible to matches on Cupid.</p>
    
    <div style="background-color: #EFF6FF; border: 1px solid rgba(59, 130, 246, 0.15); border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
      <h3 style="margin: 0 0 8px 0; color: #1E3A8A; font-size: 16px; font-weight: 700;">Find New Connections</h3>
      <p style="margin: 0 0 16px 0; font-size: 14px; color: #6B7280;">Enjoy another month of verified messaging, matches, and Discover feed access.</p>
      <a href="${origin}/browse" target="_blank" style="background: linear-gradient(135deg, #1E3A8A, #3B82F6); color: white; text-decoration: none; padding: 12px 30px; border-radius: 50px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.35);">Go to Discover</a>
    </div>

    <p style="font-size: 14px; color: #9CA3AF; margin-bottom: 0;">Reconnect with your matches and continue your journey to find love today!</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getVerificationEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #065F46, #10B981); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Profile Verified! </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your badge of trust is now live.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Congratulations ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">We have successfully reviewed your video submission and verified your identity! A green verified badge has been added to your profile card.</p>
    
    <div style="background-color: #ECFDF5; border: 1px solid rgba(16, 185, 129, 0.15); border-radius: 12px; padding: 20px; margin: 24px 0;">
      <h3 style="margin: 0 0 8px 0; color: #065F46; font-size: 16px; font-weight: 700; text-align: center;">Why Verification Matters:</h3>
      <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #374151;">
        <li style="margin-bottom: 6px;"><strong>Higher Trust:</strong> Other members know you are real and authentic.</li>
        <li style="margin-bottom: 6px;"><strong>Liked You Priority:</strong> Your likes will now be highlighted and placed at the top of other members' "Liked You" panels!</li>
        <li style="margin-bottom: 0;"><strong>Boosted Matches:</strong> Verified members get up to 3x more matches.</li>
      </ul>
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a href="${origin}/browse" target="_blank" style="background: linear-gradient(135deg, #065F46, #10B981); color: white; text-decoration: none; padding: 12px 30px; border-radius: 50px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.35);">Check Your Profile</a>
    </div>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getPaymentReminderEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #581C3F, #FF6A39); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Almost There! </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Complete your payment to go live on Cupid.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">We noticed that your profile is ready but your payment is still pending. You're just one step away from going live and discovering amazing verified profiles on Cupid!</p>
    
    <div style="background-color: #FFF8F6; border: 1px solid rgba(255, 106, 57, 0.2); border-radius: 12px; padding: 20px; margin: 24px 0; text-align: center;">
      <h3 style="margin: 0 0 8px 0; color: #FF6A39; font-size: 16px; font-weight: 700;">How to Complete Payment</h3>
      <ol style="text-align: left; margin: 0; padding-left: 20px; font-size: 14px; color: #4B5563;">
        <li style="margin-bottom: 8px;">Log in to your Cupid account</li>
        <li style="margin-bottom: 8px;">Complete the UPI payment on the payment screen</li>
        <li style="margin-bottom: 8px;">Upload your payment screenshot for verification</li>
        <li style="margin-bottom: 0;">Our team will approve your profile within 24 hours!</li>
      </ol>
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a href="${origin}/payment" target="_blank" style="background: linear-gradient(135deg, #581C3F, #FF6A39); color: white; text-decoration: none; padding: 12px 30px; border-radius: 50px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(255, 106, 57, 0.35);">Complete Payment Now →</a>
    </div>

    <p style="font-size: 14px; color: #9CA3AF; margin-top: 24px; margin-bottom: 0;">If you have already completed the payment and uploaded your screenshot, please ignore this email. Our team will review it shortly!</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getSuspiciousProfileEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #7F1D1D, #DC2626); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Account Review Update </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Important notice regarding your Cupid profile.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">After carefully reviewing your profile submission, our team has flagged your account for suspicious activity or policy violations. For the safety of our community, we are unable to approve your profile at this time.</p>
    
    <div style="background-color: #FEF2F2; border: 1px solid rgba(220, 38, 38, 0.15); border-radius: 12px; padding: 20px; margin: 24px 0;">
      <h3 style="margin: 0 0 8px 0; color: #DC2626; font-size: 16px; font-weight: 700;">Why was my profile flagged?</h3>
      <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #4B5563;">
        <li style="margin-bottom: 6px;">Your photos or information appeared to belong to another person.</li>
        <li style="margin-bottom: 6px;">Your profile showed signs of fake or misleading information.</li>
        <li style="margin-bottom: 0;">Your activity was inconsistent with our community guidelines.</li>
      </ul>
    </div>

    <p style="font-size: 14px; color: #9CA3AF; margin-bottom: 0;">If you believe this is a mistake and your profile is genuine, you may reach out to our support team with proper identity documents. We take the safety of our community very seriously.</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getIncompleteProfileEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #92400E, #F59E0B); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Profile Needs More Details </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Complete your profile to get approved.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">Thank you for signing up on Cupid! After reviewing your profile, our team found that some important details are missing or incomplete. We need a complete profile to ensure the best experience for all our members.</p>
    
    <div style="background-color: #FFFBEB; border: 1px solid rgba(245, 158, 11, 0.2); border-radius: 12px; padding: 20px; margin: 24px 0;">
      <h3 style="margin: 0 0 8px 0; color: #92400E; font-size: 16px; font-weight: 700;">Common missing details:</h3>
      <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #4B5563;">
        <li style="margin-bottom: 6px;">Clear, recent profile photos showing your face</li>
        <li style="margin-bottom: 6px;">A meaningful bio describing yourself</li>
        <li style="margin-bottom: 6px;">Basic info like age, city, and occupation</li>
        <li style="margin-bottom: 0;">Honest answers to profile prompts</li>
      </ul>
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a href="${origin}/signup" target="_blank" style="background: linear-gradient(135deg, #92400E, #F59E0B); color: white; text-decoration: none; padding: 12px 30px; border-radius: 50px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(245, 158, 11, 0.35);">Edit Profile &amp; Resubmit →</a>
    </div>

    <p style="font-size: 14px; color: #9CA3AF; margin-top: 24px; margin-bottom: 0;">Once you log back in and update your profile with complete information, it will automatically go back into the review queue. We would love to have you on Cupid!</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getWrongPaymentEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #1E3A8A, #3B82F6); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Payment Proof Issue </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">We could not verify your payment. Here's how to fix it.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">We reviewed your payment screenshot but were unable to verify the transaction. This may be because the screenshot was unclear, did not match our UPI ID, or showed a failed/pending status.</p>
    
    <div style="background-color: #EFF6FF; border: 1px solid rgba(59, 130, 246, 0.2); border-radius: 12px; padding: 20px; margin: 24px 0;">
      <h3 style="margin: 0 0 8px 0; color: #1E3A8A; font-size: 16px; font-weight: 700;">How to resubmit correctly:</h3>
      <ol style="margin: 0; padding-left: 20px; font-size: 14px; color: #4B5563;">
        <li style="margin-bottom: 8px;">Open GPay, PhonePe, or Paytm and pay to our UPI ID: <strong>aditya.378@superyes</strong></li>
        <li style="margin-bottom: 8px;">Wait for a <strong>successful</strong> payment confirmation screen</li>
        <li style="margin-bottom: 8px;">Take a <strong>clear, full screenshot</strong> of the success screen</li>
        <li style="margin-bottom: 0;">Upload this screenshot on the payment page</li>
      </ol>
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a href="${origin}/payment" target="_blank" style="background: linear-gradient(135deg, #1E3A8A, #3B82F6); color: white; text-decoration: none; padding: 12px 30px; border-radius: 50px; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(59, 130, 246, 0.35);">Resubmit Payment Proof →</a>
    </div>

    <p style="font-size: 14px; color: #9CA3AF; margin-top: 24px; margin-bottom: 0;">Once you re-upload a valid screenshot, your profile status will automatically return to pending and our team will review it within 24 hours. Thank you for your patience!</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getGeneralRejectionEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05); background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #374151, #6B7280); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">Account Status Update</h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Important update regarding your Cupid profile.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">After reviewing your profile submission, our team has decided not to approve your account at this time. This decision was made to maintain the quality and safety of our platform community.</p>
    
    <div style="background-color: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 12px; padding: 20px; margin: 24px 0;">
      <h3 style="margin: 0 0 8px 0; color: #374151; font-size: 16px; font-weight: 700;">What you can do:</h3>
      <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #4B5563;">
        <li style="margin-bottom: 6px;">Ensure your profile photos are genuine and clear</li>
        <li style="margin-bottom: 6px;">Complete all profile details honestly</li>
        <li style="margin-bottom: 0;">Contact our support team if you believe this is an error</li>
      </ul>
    </div>

    <p style="font-size: 14px; color: #9CA3AF; margin-bottom: 0;">We appreciate your understanding. Cupid is committed to building a trusted, high-quality community for meaningful connections.</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

const getFakePhotosEmailHtml = (name: string, origin = 'https://cupidswipe.in') => `
<div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #E5E7EB; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
  <div style="background: linear-gradient(135deg, #581C3F, #FF6A39); padding: 40px 20px; text-align: center; color: white;">
    <h1 style="margin: 0; font-size: 28px; font-weight: 700;">Please Upload Real Photos </h1>
    <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your profile photos need to be updated.</p>
  </div>
  <div style="padding: 30px 24px; color: #374151; line-height: 1.6;">
    <h2 style="color: #111827; font-size: 20px; font-weight: 700; margin-top: 0;">Hi ${name},</h2>
    <p style="font-size: 15px; color: #4B5563;">Our team reviewed your profile and found that the uploaded photos do not appear genuine. All photos must be real, clear photos of you.</p>
    <div style="background-color: #FFF5F2; border: 1px solid rgba(255,106,57,0.25); border-radius: 12px; padding: 20px; margin: 24px 0;">
      <h3 style="margin: 0 0 8px 0; color: #FF6A39; font-size: 16px; font-weight: 700;">Valid photo requirements:</h3>
      <ul style="margin: 0; padding-left: 20px; font-size: 14px; color: #4B5563;">
        <li style="margin-bottom: 6px;">A clear, recent photo of your actual face</li>
        <li style="margin-bottom: 6px;">No stock photos, celebrity photos, or random internet images</li>
        <li style="margin-bottom: 0;">At least 2 good quality photos showing your face clearly</li>
      </ul>
    </div>
    <p style="font-size: 15px; color: #4B5563;">You can log back in and update your photos — your account is NOT permanently deleted. Once you resubmit, it goes back to pending review automatically.</p>
    <div style="text-align: center; margin-top: 24px;">
      <a href="${origin}/signup" target="_blank" style="background: linear-gradient(135deg, #FF7E53, #FF5A26); color: white; text-decoration: none; padding: 12px 30px; border-radius: 50px; font-weight: 700; font-size: 14px; display: inline-block;">Update My Photos →</a>
    </div>
    <p style="font-size: 14px; color: #9CA3AF; margin-top: 24px; margin-bottom: 0;">Once you upload your real photos and resubmit, your profile goes back into the review queue automatically.</p>
  </div>
  <div style="background-color: #FAF9F6; border-top: 1px solid #E5E7EB; padding: 20px; text-align: center; color: #9CA3AF; font-size: 12px;">
    <p style="margin: 0;">© 2026 Cupid Dating Platform. All rights reserved.</p>
  </div>
</div>
`;

