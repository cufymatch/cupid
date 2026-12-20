'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MOTION_DURATION, MOTION_EASE } from '@/lib/motion';
import { useRouter } from 'next/navigation';
import { supabase, hasStoredSession, clearClientSessionCache, invalidateUserDataCaches, isPlanExpired, readPersistedCache, writePersistedCache } from '@/lib/supabase';
import { fetchWithSwr, setSwrEntry, hasColdBooted, markColdBooted } from '@/lib/swrCache';
import CupidSplash from '@/components/CupidSplash';
import { ProfileSkeleton } from '@/components/AppSkeletons';
import SmoothImage, { preloadDecodedImage } from '@/components/SmoothImage';
import { AppShell, ScreenScroll } from '@/components/AppShell';
import toast from 'react-hot-toast';
import {
  Camera,
  Save,
  Settings as SettingsIcon,
  Trash2,
  AlertTriangle,
  Plus,
  ShieldCheck,
  Clock,
  Video,
  RotateCcw,
  X,
  ChevronRight,
  SlidersHorizontal,
  Eye,
  HelpCircle,
  Briefcase,
  Zap,
  Star,
  Copy,
  Check,
  ChevronLeft,
  Lock,
  MapPin,
  Heart,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import ImageCropperType from '@/components/ImageCropper';
import QuestionPhotoBackground from '@/components/QuestionPhotoBackground';

const ImageCropper = dynamic(() => import('@/components/ImageCropper'), { ssr: false }) as typeof ImageCropperType;

const INTERESTS = [
  'Coffee dates', 'Hiking', 'Travel', 'Music', 'Movies', 'Cooking',
  'Reading', 'Gym', 'Art', 'Photography', 'Dancing', 'Gaming',
  'Yoga', 'Food', 'Cricket', 'Netflix', 'Pets', 'Beaches', 'Mountains', 'Startups'
];

export const DATING_PREFERENCE_OPTIONS = [
  {
    id: 'Serious relationship',
    label: 'Serious relationship',
    tag: 'Serious',
    icon: '💍',
    desc: 'Looking for a meaningful, long-term romantic relationship',
  },
  {
    id: 'Casual dating',
    label: 'Casual dating',
    tag: 'Casual',
    icon: '🥂',
    desc: 'Fun, casual dates and getting to know each other without pressure',
  },
  {
    id: 'Long-term, open to short',
    label: 'Long-term, open to short',
    tag: 'Long-term',
    icon: '💖',
    desc: 'Prioritizing finding a partner, but open to seeing where it leads',
  },
  {
    id: 'Short-term, open to long',
    label: 'Short-term, open to long',
    tag: 'Short-term',
    icon: '💫',
    desc: 'Keeping it casual for now, but open if sparks fly',
  },
  {
    id: 'Marriage / Life Partner',
    label: 'Marriage / Life Partner',
    tag: 'Marriage',
    icon: '🕊️',
    desc: 'Ready to settle down with a committed life partner',
  },
  {
    id: 'Friends first',
    label: 'Friends first',
    tag: 'Friends',
    icon: '☕',
    desc: 'Starting as friends and letting feelings grow organically',
  },
  {
    id: 'Still figuring it out',
    label: 'Still figuring it out',
    tag: 'Exploring',
    icon: '🌿',
    desc: 'Open-minded and exploring what feels natural',
  },
];

export const parsePreferences = (str?: string): string[] => {
  if (!str) return [];
  return str.split(',').map(s => s.trim()).filter(Boolean);
};

export default function MyProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(() => {
    try {
      const cached = readPersistedCache('cupid_my_profile_data');
      if (cached) return JSON.parse(cached);
    } catch { }
    return null;
  });

  const [saving, setSaving] = useState(false);
  const [authVerified, setAuthVerified] = useState(() => hasColdBooted());
  const [showColdSplash, setShowColdSplash] = useState(() => !hasColdBooted());
  const [splashExiting, setSplashExiting] = useState(false);
  const [mainTab, setMainTab] = useState<'edit' | 'view'>('edit');
  const [subView, setSubView] = useState<'hub' | 'settings'>('hub');
  const [showNoticeBanner, setShowNoticeBanner] = useState(true);
  const [topPhotoEnabled, setTopPhotoEnabled] = useState(true);
  const [travelModeEnabled, setTravelModeEnabled] = useState(false);
  const [visibilityEnabled, setVisibilityEnabled] = useState(true);

  // Elite likes tracking (verified against database in init)
  const [eliteLikesRemaining, setEliteLikesRemaining] = useState<number>(1);

  // Dating Preferences multiselect modal
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const [tempPreferences, setTempPreferences] = useState<string[]>([]);
  const [savingPreferences, setSavingPreferences] = useState(false);

  // Modals & sub-menus
  const [showDataModal, setShowDataModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [legalModalType, setLegalModalType] = useState<'terms' | 'privacy' | 'cookies' | null>(null);
  const [showDeactivateModal, setShowDeactivateModal] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const hasStaggeredHubRef = useRef(false);
  const tabScrollRef = useRef<{ edit: number; hub: number; settings: number }>({ edit: 0, hub: 0, settings: 0 });
  const profileScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (profile && mainTab === 'view' && subView === 'hub') {
      hasStaggeredHubRef.current = true;
    }
  }, [profile, mainTab, subView]);

  const switchSectionWithScroll = useCallback((nextMain: 'edit' | 'view', nextSub: 'hub' | 'settings') => {
    if (profileScrollRef.current) {
      const currentKey = subView === 'settings' ? 'settings' : mainTab === 'edit' ? 'edit' : 'hub';
      tabScrollRef.current[currentKey] = profileScrollRef.current.scrollTop;
    }
    setMainTab(nextMain);
    setSubView(nextSub);
    const targetKey = nextSub === 'settings' ? 'settings' : nextMain === 'edit' ? 'edit' : 'hub';
    requestAnimationFrame(() => {
      if (profileScrollRef.current) {
        profileScrollRef.current.scrollTo({ top: tabScrollRef.current[targetKey] || 0, behavior: 'auto' });
      }
    });
  }, [mainTab, subView]);

  // Account deletion states
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletionReason, setDeletionReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [deleting, setDeleting] = useState(false);

  // Photo upload, crop queue & long-press drag-to-reorder
  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropBatchTotal, setCropBatchTotal] = useState<number>(0);
  const cropHandledRef = useRef<boolean>(false);
  const currentCropFile = cropQueue[0] || null;
  const [dragPhotoIdx, setDragPhotoIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const dragStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const getFileIdentity = (file: File) =>
    file.size > 0 && file.lastModified > 0 ? `${file.name}|${file.size}|${file.lastModified}` : '';

  // Verification states
  const [showRecorder, setShowRecorder] = useState(false);
  const [recorderStream, setRecorderStream] = useState<MediaStream | null>(null);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [submittingVerification, setSubmittingVerification] = useState(false);

  useEffect(() => {
    if (!hasStoredSession()) {
      clearClientSessionCache();
      router.replace('/login');
      return;
    }
    const cachedNavProfile = readPersistedCache('cupid_nav_profile');
    const cachedProfile = readPersistedCache('cupid_my_profile_data');
    try {
      const checkCached = cachedProfile ? JSON.parse(cachedProfile) : cachedNavProfile ? JSON.parse(cachedNavProfile) : null;
      if (checkCached && isPlanExpired(checkCached)) {
        invalidateUserDataCaches();
        router.replace('/payment');
        return;
      }
    } catch { }
    setAuthVerified(true);

    // 1. Only hydrate from cache if state wasn't already synchronously seeded (avoids double render flicker)
    if (cachedProfile && !profile) {
      try {
        const parsed = JSON.parse(cachedProfile);
        if (parsed) {
          setProfile(parsed);
          (parsed.photos || []).forEach((u: string) => {
            if (u) preloadDecodedImage(u);
          });
        }
      } catch (e) { }
    }

    // 2. Fetch fresh user profile in background
    const init = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          clearClientSessionCache();
          router.replace('/login');
          return;
        }
        const data = await fetchWithSwr(
          `me:${user.id}`,
          async () => {
            const { data: p } = await supabase.from('profiles').select('*').eq('id', user.id).single();
            return p;
          },
          { staleTimeMs: 60_000 }
        );
        if (!data) { router.push('/signup'); return; }
        if (data.status === 'rejected') {
          router.push('/pending');
          return;
        }
        if (isPlanExpired(data)) {
          invalidateUserDataCaches();
          router.replace('/payment');
          return;
        }
        const interestedPrompt = data.prompts?.find((x: any) => x.question === '_metadata_interested_in');
        const fallbackInterested = interestedPrompt?.answer || 'everyone';
        const enrichedProfile = {
          ...data,
          interested_in: data.interested_in || fallbackInterested,
        };
        const nextJson = JSON.stringify(enrichedProfile);
        setProfile((prev: any) => {
          if (prev && JSON.stringify(prev) === nextJson) return prev;
          return enrichedProfile;
        });
        writePersistedCache('cupid_my_profile_data', nextJson);
        (enrichedProfile.photos || []).forEach((u: string) => {
          if (u) preloadDecodedImage(u);
        });

        // Check Elite Like usage for today (local midnight + database metadata verification)
        const nowTime = new Date();
        const localToday = `${nowTime.getFullYear()}-${String(nowTime.getMonth() + 1).padStart(2, '0')}-${String(nowTime.getDate()).padStart(2, '0')}`;
        const userEliteKey = `cupid_last_elite_date_${user.id}`;
        let usedToday = false;

        if (user.id) {
          try {
            const eliteDatePrompt = enrichedProfile.prompts?.find((p: any) => p.question === '_metadata_last_elite_like_date');
            const eliteAtPrompt = enrichedProfile.prompts?.find((p: any) => p.question === '_metadata_last_elite_like_at');

            if (eliteDatePrompt?.answer === localToday) {
              usedToday = true;
            } else if (eliteAtPrompt?.answer) {
              const lastAt = new Date(eliteAtPrompt.answer);
              const lastAtStr = `${lastAt.getFullYear()}-${String(lastAt.getMonth() + 1).padStart(2, '0')}-${String(lastAt.getDate()).padStart(2, '0')}`;
              if (lastAtStr === localToday) {
                usedToday = true;
              }
            } else if (localStorage.getItem(userEliteKey) === localToday || localStorage.getItem('cupid_last_elite_date') === localToday) {
              usedToday = true;
            }

            if (usedToday) {
              localStorage.setItem(userEliteKey, localToday);
              localStorage.setItem('cupid_last_elite_date', localToday);
            } else {
              localStorage.removeItem(userEliteKey);
              localStorage.removeItem('cupid_last_elite_date');
            }
          } catch (e) {
            if (localStorage.getItem(userEliteKey) === localToday) {
              usedToday = true;
            }
          }
        }

        setEliteLikesRemaining(usedToday ? 0 : 1);
      } catch (e) {
        console.error("Error loading profile page:", e);
      }
    };
    init();
  }, []);

  // Compute profile completion percentage
  const calculateCompletion = () => {
    if (!profile) return 50;
    let score = 20; // baseline
    if (profile.photos?.length >= 1) score += 20;
    if (profile.photos?.length >= 3) score += 15;
    if (profile.bio?.trim().length > 10) score += 15;
    if (profile.city && profile.occupation) score += 10;
    if (profile.prompts?.filter((p: any) => !p.question?.startsWith('_metadata_') && p.answer?.trim()).length >= 1) score += 10;
    if (profile.interests?.length >= 3) score += 10;
    return Math.min(100, score);
  };

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);

    const { error: interestCheckErr } = await supabase.from('profiles').select('interested_in').limit(1);
    const hasInterestedInColumn = !interestCheckErr;

    const cleanPrompts = (profile.prompts || []).filter((p: any) => p.question !== '_metadata_interested_in');
    if (profile.interested_in) {
      cleanPrompts.push({ question: '_metadata_interested_in', answer: profile.interested_in });
    }

    const updatePayload: any = {
      bio: profile.bio,
      city: profile.city,
      occupation: profile.occupation,
      height: profile.height,
      religion: profile.religion,
      drinking: profile.drinking,
      smoking: profile.smoking,
      diet: profile.diet,
      zodiac: profile.zodiac,
      interests: profile.interests,
      prompts: cleanPrompts,
      looking_for: profile.looking_for,
    };

    if (hasInterestedInColumn) {
      updatePayload.interested_in = profile.interested_in;
    }

    const { error } = await supabase.from('profiles').update(updatePayload).eq('id', profile.id);
    if (error) {
      toast.error('Failed to save profile');
    } else {
      toast.success('Profile updated successfully!');
      const savedProfile = {
        ...profile,
        ...updatePayload,
        prompts: updatePayload.prompts,
      };
      setSwrEntry(`me:${profile.id}`, savedProfile);
      writePersistedCache('cupid_my_profile_data', JSON.stringify(savedProfile));
      writePersistedCache('cupid_nav_profile', JSON.stringify(savedProfile));
    }
    setSaving(false);
  };

  const handleSavePreferences = async () => {
    if (!profile) return;
    const joined = tempPreferences.join(', ');
    setSavingPreferences(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ looking_for: joined })
        .eq('id', profile.id);

      if (error) {
        toast.error('Failed to update preferences');
      } else {
        const updated = { ...profile, looking_for: joined };
        setProfile(updated);
        writePersistedCache('cupid_my_profile_data', JSON.stringify(updated));
        toast.success('Dating preferences updated! ✨');
        setShowPreferencesModal(false);
      }
    } catch (e) {
      toast.error('Failed to update preferences');
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'CONFIRM') { toast.error('Type CONFIRM exactly'); return; }
    if (!deletionReason) { toast.error('Please select a reason'); return; }
    const finalReason = deletionReason === 'Other' ? otherReason : deletionReason;
    setDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      const res = await fetch('/api/delete-account', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token || ''}`,
        },
        body: JSON.stringify({
          userId: user?.id,
          email: user?.email || profile.email,
          phone: user?.phone || profile.phone,
          reason: finalReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete account.');

      clearClientSessionCache();
      await supabase.auth.signOut();
      router.replace('/');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete account. Contact support.');
      setDeleting(false);
    }
  };

  const handleCopyId = () => {
    if (!profile?.id) return;
    navigator.clipboard.writeText(profile.id);
    setCopiedId(true);
    toast.success('Account ID copied to clipboard');
    setTimeout(() => setCopiedId(false), 2000);
  };

  const startCamera = async () => {
    try {
      setShowRecorder(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      setRecorderStream(stream);
      setRecordedVideoUrl(null);
      setRecordedBlob(null);

      setTimeout(() => {
        const videoEl = document.getElementById('recorder-preview') as HTMLVideoElement;
        if (videoEl) videoEl.srcObject = stream;
      }, 300);
    } catch (err) {
      toast.error('Could not access camera. Please check permissions.');
      setShowRecorder(false);
    }
  };

  const startRecording = () => {
    if (!recorderStream) return;
    const recorder = new MediaRecorder(recorderStream, { mimeType: 'video/webm' });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      const videoUrl = URL.createObjectURL(blob);
      setRecordedVideoUrl(videoUrl);
      setRecordedBlob(blob);
      setIsRecording(false);
    };

    setMediaRecorder(recorder);
    setIsRecording(true);
    setRecordingSeconds(0);
    recorder.start(100);

    let sec = 0;
    const interval = setInterval(() => {
      sec++;
      setRecordingSeconds(sec);
      if (sec >= 6) {
        clearInterval(interval);
        recorder.stop();
      }
    }, 1000);
  };

  const closeRecorder = () => {
    if (recorderStream) {
      recorderStream.getTracks().forEach((t) => t.stop());
      setRecorderStream(null);
    }
    setShowRecorder(false);
    setRecordedVideoUrl(null);
    setRecordedBlob(null);
    setIsRecording(false);
  };

  const submitVerificationVideo = async () => {
    if (!recordedBlob || !profile) return;
    setSubmittingVerification(true);
    try {
      const path = `${profile.id}/verification_${Date.now()}.webm`;
      const { error: upError } = await supabase.storage.from('verification-videos').upload(path, recordedBlob, { cacheControl: '31536000', upsert: false });
      if (upError) throw upError;

      const { data: publicUrlData } = supabase.storage.from('verification-videos').getPublicUrl(path);
      const videoUrl = publicUrlData.publicUrl;

      const updatedPrompts = (profile.prompts || []).filter((p: any) =>
        p.question !== '_metadata_verification_video' && p.question !== '_metadata_verification_status'
      );
      updatedPrompts.push({ question: '_metadata_verification_video', answer: videoUrl });
      updatedPrompts.push({ question: '_metadata_verification_status', answer: 'pending' });

      const { error: dbError } = await supabase.from('profiles').update({ prompts: updatedPrompts }).eq('id', profile.id);
      if (dbError) throw dbError;

      set('prompts', updatedPrompts);
      toast.success('Selfie video uploaded! Verification is now pending admin review.');
      closeRecorder();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit verification');
    } finally {
      setSubmittingVerification(false);
    }
  };

  const set = (key: string, val: any) => setProfile((p: any) => ({ ...p, [key]: val }));

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const existingCount = profile?.photos?.length || 0;
    const maxRemaining = Math.max(0, 6 - existingCount - cropQueue.length);
    if (maxRemaining === 0) {
      toast.error('Maximum 6 photos allowed.');
      return;
    }

    const queuedKeys = new Set<string>();
    cropQueue.forEach((f) => {
      const k = getFileIdentity(f);
      if (k) queuedKeys.add(k);
    });

    const uniqueFiles: File[] = [];
    for (const f of files) {
      const id = getFileIdentity(f);
      if (id && queuedKeys.has(id)) continue;
      if (id) queuedKeys.add(id);
      uniqueFiles.push(f);
      if (uniqueFiles.length >= maxRemaining) break;
    }

    if (uniqueFiles.length > 0) {
      setCropBatchTotal((prev) => (cropQueue.length === 0 ? uniqueFiles.length : prev + uniqueFiles.length));
      setCropQueue((prev) => [...prev, ...uniqueFiles]);
    }
  };

  useEffect(() => {
    if (!currentCropFile) {
      setCropImageSrc(null);
      return;
    }
    cropHandledRef.current = false;
    const url = URL.createObjectURL(currentCropFile);
    setCropImageSrc(url);
    return () => {
      try { URL.revokeObjectURL(url); } catch {}
    };
  }, [currentCropFile]);

  const advanceCropQueue = () => {
    setCropQueue((prev) => {
      const next = prev.slice(1);
      if (next.length === 0) setCropBatchTotal(0);
      return next;
    });
  };

  const uploadCroppedOrSkippedFile = async (fileToUpload: File) => {
    if (!profile) return;
    const toastId = toast.loading('Uploading photo...');
    try {
      const ext = fileToUpload.name.split('.').pop() || 'jpg';
      const path = `${profile.id}/${Date.now()}_${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const { error: upErr } = await supabase.storage.from('profile-photos').upload(path, fileToUpload, { cacheControl: '31536000', upsert: false });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('profile-photos').getPublicUrl(path);

      setProfile((prev: any) => {
        if (!prev) return prev;
        const currentPhotos = prev.photos || [];
        if (currentPhotos.includes(urlData.publicUrl) || currentPhotos.length >= 6) return prev;
        const nextPhotos = [...currentPhotos, urlData.publicUrl];
        const nextProfile = { ...prev, photos: nextPhotos };
        writePersistedCache('cupid_my_profile_data', JSON.stringify(nextProfile));
        supabase.from('profiles').update({ photos: nextPhotos }).eq('id', prev.id).then(({ error }) => {
          if (error) toast.error(`Save failed: ${error.message}`);
        });
        return nextProfile;
      });

      toast.success('Photo uploaded!', { id: toastId });
    } catch (err: any) {
      toast.error(`Upload failed: ${err.message || err}`, { id: toastId });
    }
  };

  const handleCropComplete = async (croppedFile: File) => {
    if (!profile || cropHandledRef.current) return;
    cropHandledRef.current = true;
    advanceCropQueue();
    await uploadCroppedOrSkippedFile(croppedFile);
  };

  const handleCropSkip = async () => {
    if (!profile || cropHandledRef.current || !currentCropFile) return;
    cropHandledRef.current = true;
    const file = currentCropFile;
    advanceCropQueue();
    await uploadCroppedOrSkippedFile(file);
  };

  const handleCropCancel = () => {
    advanceCropQueue();
  };

  const handleDeletePhoto = async (idxToDelete: number) => {
    if (!profile) return;
    const newPhotos = (profile.photos || []).filter((_: any, i: number) => i !== idxToDelete);
    set('photos', newPhotos);
    const { error } = await supabase.from('profiles').update({ photos: newPhotos }).eq('id', profile.id);
    if (error) toast.error('Failed to delete photo');
    else toast.success('Photo deleted!');
  };

  const handleReorderPhotos = async (fromIdx: number, toIdx: number) => {
    if (!profile || fromIdx === toIdx) return;
    const current = [...(profile.photos || [])];
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= current.length || toIdx >= current.length) return;
    const [moved] = current.splice(fromIdx, 1);
    current.splice(toIdx, 0, moved);
    const updated = { ...profile, photos: current };
    setProfile(updated);
    writePersistedCache('cupid_my_profile_data', JSON.stringify(updated));
    const { error } = await supabase.from('profiles').update({ photos: current }).eq('id', profile.id);
    if (error) {
      toast.error('Failed to reorder photos');
    } else {
      toast.success('Photo order updated');
    }
  };

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const toggleInterest = (i: string) => {
    const arr = profile.interests?.includes(i)
      ? profile.interests.filter((x: string) => x !== i)
      : (profile.interests?.length || 0) < 10
        ? [...(profile.interests || []), i]
        : profile.interests;
    set('interests', arr);
  };

  useEffect(() => {
    if (!showColdSplash || splashExiting) return;
    if (authVerified && profile) {
      markColdBooted();
      setSplashExiting(true);
      const t = window.setTimeout(() => {
        setShowColdSplash(false);
      }, 260);
      return () => window.clearTimeout(t);
    }
  }, [authVerified, profile, showColdSplash, splashExiting]);

  if (!authVerified || (showColdSplash && !profile)) {
    return <CupidSplash />;
  }

  if (!profile) {
    return <ProfileSkeleton />;
  }

  const completionPercent = calculateCompletion();
  const isVerified = profile.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true';
  const verificationPending = profile.prompts?.find((p: any) => p.question === '_metadata_verification_status')?.answer === 'pending';

  return (
    <AppShell style={{
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      position: 'relative',
      background: '#FAF8F5',
    }}>
      {showColdSplash && splashExiting && <CupidSplash exiting />}
      <QuestionPhotoBackground currentStep={2} />

      <ScreenScroll scrollRef={profileScrollRef}>
      <div className="cupid-tab-enter" style={{ maxWidth: 520, margin: '0 auto', padding: 'calc(18px + env(safe-area-inset-top, 0px)) 18px 28px', position: 'relative', zIndex: 10 }}>

        {/* ─── Top Header Bar ─── */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 48,
          marginBottom: 12,
        }}>
          <button
            className="cupid-press"
            onClick={() => {
              if (subView === 'settings') {
                switchSectionWithScroll('view', 'hub');
              } else {
                router.push('/browse');
              }
            }}
            aria-label="Back"
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: '#FFFFFF',
              border: '1px solid rgba(0,0,0,0.06)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#111827',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              transition: 'transform var(--motion-fast) var(--ease-out)',
            }}
          >
            <ChevronLeft size={20} />
          </button>

          <h2 style={{
            fontSize: 18,
            fontWeight: 800,
            color: '#111827',
            margin: 0,
            letterSpacing: '-0.02em',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}>
            {subView === 'settings' ? (
              'Settings'
            ) : (
              <>
                <span>{profile.full_name || 'My Profile'}</span>
                <span style={{ color: '#9CA3AF', fontWeight: 600 }}>•</span>
                <span style={{ color: '#8B5CF6', fontWeight: 800 }}>{completionPercent}%</span>
              </>
            )}
          </h2>

          <div style={{ width: 38 }} />
        </div>

        {/* ─── Primary Tabs: Edit | View (matching Screenshot 1) ─── */}
        {subView !== 'settings' && (
          <div style={{
            display: 'flex',
            borderBottom: '1.5px solid rgba(0,0,0,0.08)',
            marginBottom: 20,
          }}>
            <button
              className="cupid-press"
              onClick={() => switchSectionWithScroll('edit', 'hub')}
              style={{
                flex: 1,
                padding: '12px 0',
                background: 'transparent',
                border: 'none',
                borderBottom: mainTab === 'edit' ? '2.5px solid #111827' : '2.5px solid transparent',
                marginBottom: -2,
                fontSize: 15,
                fontWeight: mainTab === 'edit' ? 800 : 600,
                color: mainTab === 'edit' ? '#111827' : '#9CA3AF',
                cursor: 'pointer',
                transition: 'color var(--motion-base) var(--ease-out), border-color var(--motion-base) var(--ease-out), transform var(--motion-fast) var(--ease-out)',
              }}
            >
              Edit
            </button>
            <button
              className="cupid-press"
              onClick={() => switchSectionWithScroll('view', 'hub')}
              style={{
                flex: 1,
                padding: '12px 0',
                background: 'transparent',
                border: 'none',
                borderBottom: mainTab === 'view' ? '2.5px solid #111827' : '2.5px solid transparent',
                marginBottom: -2,
                fontSize: 15,
                fontWeight: mainTab === 'view' ? 800 : 600,
                color: mainTab === 'view' ? '#111827' : '#9CA3AF',
                cursor: 'pointer',
                transition: 'color var(--motion-base) var(--ease-out), border-color var(--motion-base) var(--ease-out), transform var(--motion-fast) var(--ease-out)',
              }}
            >
              View
            </button>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* VIEW TAB — ACCOUNT HUB (Screenshot 2) & SETTINGS SUBVIEW (Screenshot 3) */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        {mainTab === 'view' && subView === 'hub' && (
          <div className="cupid-tab-enter" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* My Elite Likes Feature Card (Accurately dynamic based on today's usage) */}
            <div style={{
              background: '#FFFFFF',
              borderRadius: 24,
              padding: '20px 22px',
              border: '1px solid rgba(0,0,0,0.06)',
              boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <div>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#111827', margin: '0 0 4px', letterSpacing: '-0.02em' }}>
                  My Elite Likes
                </h3>
                <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 14px', fontWeight: 500 }}>
                  5x more chances of finding a date
                </p>
                {eliteLikesRemaining > 0 ? (
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '8px 16px',
                    borderRadius: 999,
                    background: '#E0F2FE',
                    color: '#0284C7',
                    fontSize: 12,
                    fontWeight: 750,
                    letterSpacing: '0.01em',
                  }}>
                    1 Elite Like left today
                  </span>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '8px 16px',
                      borderRadius: 999,
                      background: '#F3F4F6',
                      color: '#6B7280',
                      fontSize: 12,
                      fontWeight: 750,
                      letterSpacing: '0.01em',
                    }}>
                      0 Elite Likes left today
                    </span>
                    <span style={{ fontSize: 11, color: '#9CA3AF', fontWeight: 600 }}>
                      • Resets tomorrow
                    </span>
                  </div>
                )}
              </div>

              {/* Cupid Hugging Heart Artwork */}
              <div
                onClick={() => {
                  if (eliteLikesRemaining === 0) {
                    toast('You used your free Elite Like today. Resets at midnight.', { icon: '⏳' });
                  } else {
                    toast('You have 1 free Elite Like available! Hold the Cupid button on any profile to send it.', { icon: '🔥' });
                  }
                }}
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 20,
                  background: '#FFF4EF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  cursor: 'pointer',
                }}
              >
                <img
                  src="/cupid-elite-logo.png"
                  alt="Elite Like"
                  style={{ width: 38, height: 38, objectFit: 'contain' }}
                />
              </div>
            </div>

            {/* 3. Segmented Card Menu Options (Screenshot 2) */}
            <div
              className={!hasStaggeredHubRef.current ? 'cupid-stagger-item' : undefined}
              style={{
                ...(!hasStaggeredHubRef.current ? ({ '--stagger-idx': 0 } as React.CSSProperties) : {}),
                background: '#FFFFFF',
                borderRadius: 24,
                border: '1px solid rgba(0,0,0,0.06)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                overflow: 'hidden',
              }}
            >
              {/* Travel Mode */}
              <div
                className="cupid-press"
                onClick={() => {
                  setTravelModeEnabled(!travelModeEnabled);
                  toast(travelModeEnabled ? 'Travel mode disabled' : 'Travel mode enabled! You can now explore matches globally 🌍');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #F3F4F6',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 12, background: '#F9FAFB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Briefcase size={18} color="#111827" />
                  </div>
                  <div>
                    <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: 0 }}>Travel Mode</h4>
                    {travelModeEnabled && <p style={{ fontSize: 11, color: '#FF6A39', margin: '2px 0 0', fontWeight: 600 }}>Active worldwide</p>}
                  </div>
                </div>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>

              {/* Manage My Visibility */}
              <div
                className="cupid-press"
                onClick={() => {
                  setVisibilityEnabled(!visibilityEnabled);
                  toast(visibilityEnabled ? 'Incognito mode: Your profile is hidden from browse' : 'Visible: Your profile is discoverable');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #F3F4F6',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 12, background: '#F9FAFB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Eye size={18} color="#111827" />
                  </div>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: 0 }}>Manage my visibility</h4>
                </div>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>

              {/* Dating Preferences (Opens In-Place Multiselect Modal) */}
              <div
                className="cupid-press"
                onClick={() => {
                  setTempPreferences(parsePreferences(profile?.looking_for));
                  setShowPreferencesModal(true);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #F3F4F6',
                  transition: 'background-color var(--motion-fast) var(--ease-out), transform var(--motion-fast) var(--ease-out)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 12, background: '#FFF5F0', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <SlidersHorizontal size={18} color="#FF6A39" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: 0 }}>Dating preferences</h4>
                    <p style={{
                      fontSize: 12,
                      color: profile?.looking_for ? '#FF6A39' : '#9CA3AF',
                      margin: '2px 0 0',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {profile?.looking_for || 'Set what you are looking for'}
                    </p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  {profile?.looking_for && (
                    <span style={{
                      fontSize: 11,
                      fontWeight: 750,
                      color: '#FF6A39',
                      background: 'rgba(255,106,57,0.1)',
                      padding: '3px 9px',
                      borderRadius: 999,
                    }}>
                      {parsePreferences(profile.looking_for).length} selected
                    </span>
                  )}
                  <ChevronRight size={18} color="#9CA3AF" />
                </div>
              </div>

              {/* Settings */}
              <div
                className="cupid-press"
                onClick={() => switchSectionWithScroll('view', 'settings')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #F3F4F6',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 12, background: '#F9FAFB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <SettingsIcon size={18} color="#111827" />
                  </div>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: 0 }}>Settings</h4>
                </div>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>

              {/* Help Center */}
              <div
                onClick={() => setShowHelpModal(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 12, background: '#F9FAFB', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <HelpCircle size={18} color="#111827" />
                  </div>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: 0 }}>Help center</h4>
                </div>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* SUBVIEW === 'SETTINGS' (Screenshot 3) */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        {subView === 'settings' && (
          <div className="cupid-tab-enter" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Top Card: User ID & Account Actions */}
            <div style={{
              background: '#FFFFFF',
              borderRadius: 24,
              border: '1px solid rgba(0,0,0,0.06)',
              boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
              overflow: 'hidden',
            }}>
              {/* User avatar & ID snippet with copy button */}
              <div style={{
                padding: '18px 20px',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                borderBottom: '1px solid #F3F4F6',
              }}>
                <div style={{ width: 48, height: 48, borderRadius: 14, overflow: 'hidden', flexShrink: 0, background: '#F1ECE6' }}>
                  <SmoothImage
                    src={profile.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'}
                    alt=""
                    loading="lazy"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{
                    fontSize: 12,
                    fontFamily: 'monospace',
                    color: '#6B7280',
                    margin: 0,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>
                    {profile.id || 'cupid-user-id'}
                  </p>
                  <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: '2px 0 0' }}>
                    {profile.full_name}
                  </p>
                </div>
                <button
                  onClick={handleCopyId}
                  title="Copy Account ID"
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: '#F3F4F6',
                    border: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: copiedId ? '#10B981' : '#6B7280',
                  }}
                >
                  {copiedId ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>

              {/* My data */}
              <div
                onClick={() => setShowDataModal(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #F3F4F6',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>My data</span>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>

              {/* Restore my purchases */}
              <div
                onClick={() => toast.success('Purchases restored successfully!')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #F3F4F6',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>Restore my purchases</span>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>

              {/* Deactivate my account */}
              <div
                onClick={() => setShowDeactivateModal(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 700, color: '#DC2626' }}>Deactivate my account</span>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>
            </div>

            {/* Section: Legal Notice */}
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#111827', margin: '0 0 12px', letterSpacing: '-0.02em' }}>
                Legal Notice
              </h3>
              <div style={{
                background: '#FFFFFF',
                borderRadius: 24,
                border: '1px solid rgba(0,0,0,0.06)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                overflow: 'hidden',
              }}>
                <div
                  onClick={() => setLegalModalType('terms')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    cursor: 'pointer',
                    borderBottom: '1px solid #F3F4F6',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>General Terms of Service</span>
                  <ChevronRight size={18} color="#9CA3AF" />
                </div>

                <div
                  onClick={() => setLegalModalType('privacy')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    cursor: 'pointer',
                    borderBottom: '1px solid #F3F4F6',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>Privacy Policy</span>
                  <ChevronRight size={18} color="#9CA3AF" />
                </div>

                <div
                  onClick={() => setLegalModalType('cookies')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#111827' }}>Cookie policy</span>
                  <ChevronRight size={18} color="#9CA3AF" />
                </div>
              </div>
            </div>

            {/* Brand Logo & Version at bottom */}
            <div style={{ textAlign: 'center', padding: '16px 0 4px' }}>
              <h1 style={{
                fontSize: 32,
                fontWeight: 900,
                color: '#111827',
                letterSpacing: '-0.03em',
                margin: 0,
              }}>
                cupid
              </h1>
              <p style={{ fontSize: 12, color: '#9CA3AF', margin: '4px 0 0', fontWeight: 600 }}>
                Cupid 2026.20.0 (1222)
              </p>
            </div>

            {/* Big Black Log Out Pill Button */}
            <button
              className="cupid-press cupid-hover-dark"
              onClick={async () => {
                clearClientSessionCache();
                await supabase.auth.signOut();
                router.replace('/login');
              }}
              style={{
                width: '100%',
                padding: '16px',
                borderRadius: 999,
                background: '#111827',
                color: '#FFFFFF',
                border: 'none',
                fontSize: 15,
                fontWeight: 800,
                cursor: 'pointer',
                transition: 'background-color var(--motion-fast) var(--ease-out), transform 100ms var(--ease-out)',
                boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
              }}
            >
              Log out
            </button>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════ */}
        {/* EDIT TAB (Screenshot 1) */}
        {/* ═════════════════════════════════════════════════════════════════ */}
        {mainTab === 'edit' && subView !== 'settings' && (
          <div className="cupid-tab-enter" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Notice Banner Card */}
            <AnimatePresence initial={false}>
              {showNoticeBanner && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: 24,
                    padding: '18px 20px',
                    border: '1px solid rgba(0,0,0,0.06)',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                  }}
                >
                  <p style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: '#111827',
                    margin: '0 0 14px',
                    lineHeight: 1.4,
                  }}>
                    Some profile changes may affect when you can meet new people on Cupid.
                  </p>
                  <button
                    className="cupid-press"
                    onClick={() => setShowNoticeBanner(false)}
                    style={{
                      padding: '8px 26px',
                      borderRadius: 999,
                      background: '#111827',
                      color: '#FFFFFF',
                      border: 'none',
                      fontWeight: 750,
                      fontSize: 13,
                      cursor: 'pointer',
                      transition: 'transform var(--motion-fast) var(--ease-out), background-color var(--motion-fast) var(--ease-out)',
                    }}
                  >
                    OK
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Section: My Photos & Videos (6-Slot Grid) */}
            <div>
              <h3 style={{
                fontSize: 15,
                fontWeight: 700,
                color: '#9CA3AF',
                margin: '0 0 12px',
              }}>
                My photos & videos
              </h3>

              {/* 3x2 Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: 10,
                marginBottom: 8,
              }}>
                {[0, 1, 2, 3, 4, 5].map((slotIdx) => {
                  const url = profile.photos?.[slotIdx];
                  const isAvailableUploadSlot = slotIdx === (profile.photos?.length || 0);
                  const isDraggingThis = dragPhotoIdx === slotIdx;
                  const isDropTarget = dragPhotoIdx !== null && dragOverIdx === slotIdx && dragPhotoIdx !== slotIdx;

                  return (
                    <div
                      key={slotIdx}
                      data-photo-slot={slotIdx}
                      onPointerDown={(e) => {
                        if (!url || (e.target as HTMLElement)?.closest('button')) return;
                        clearLongPressTimer();
                        dragStartPosRef.current = { x: e.clientX, y: e.clientY };
                        longPressTimerRef.current = window.setTimeout(() => {
                          setDragPhotoIdx(slotIdx);
                          setDragOverIdx(slotIdx);
                          try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch {}
                        }, 250);
                      }}
                      onPointerMove={(e) => {
                        if (dragPhotoIdx === null) {
                          if (dragStartPosRef.current && longPressTimerRef.current !== null) {
                            const dx = Math.abs(e.clientX - dragStartPosRef.current.x);
                            const dy = Math.abs(e.clientY - dragStartPosRef.current.y);
                            if (dx > 5 || dy > 5) {
                              clearLongPressTimer();
                            }
                          }
                          return;
                        }
                        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-photo-slot]') as HTMLElement | null;
                        const targetAttr = hit?.getAttribute('data-photo-slot');
                        if (targetAttr !== null && targetAttr !== undefined) {
                          const targetIdx = parseInt(targetAttr, 10);
                          if (!Number.isNaN(targetIdx) && targetIdx < (profile.photos?.length || 0)) {
                            setDragOverIdx(targetIdx);
                          }
                        }
                      }}
                      onPointerUp={() => {
                        clearLongPressTimer();
                        dragStartPosRef.current = null;
                        if (dragPhotoIdx !== null && dragOverIdx !== null && dragPhotoIdx !== dragOverIdx) {
                          handleReorderPhotos(dragPhotoIdx, dragOverIdx);
                        }
                        setDragPhotoIdx(null);
                        setDragOverIdx(null);
                      }}
                      onPointerCancel={() => {
                        clearLongPressTimer();
                        dragStartPosRef.current = null;
                        setDragPhotoIdx(null);
                        setDragOverIdx(null);
                      }}
                      style={{
                        position: 'relative',
                        aspectRatio: '4 / 5',
                        borderRadius: 16,
                        overflow: 'hidden',
                        background: '#F3F4F6',
                        border: isDropTarget ? '2px solid #FF6A39' : '1px solid rgba(0, 0, 0, 0.05)',
                        transform: isDraggingThis ? 'scale(0.95)' : 'scale(1)',
                        opacity: isDraggingThis ? 0.85 : 1,
                        touchAction: isDraggingThis ? 'none' : 'pan-y',
                        transition: 'transform 120ms var(--ease-out), border-color 120ms var(--ease-out)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {url ? (
                        <>
                          <SmoothImage
                            src={url}
                            alt=""
                            loading={slotIdx < 3 ? 'eager' : 'lazy'}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                          {/* Top-Right Circular X button */}
                          <button
                            type="button"
                            onClick={() => handleDeletePhoto(slotIdx)}
                            title="Remove photo"
                            style={{
                              position: 'absolute',
                              top: 6,
                              right: 6,
                              width: 24,
                              height: 24,
                              borderRadius: '50%',
                              background: '#FFFFFF',
                              color: '#111827',
                              border: 'none',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                            }}
                          >
                            <X size={14} strokeWidth={2.5} />
                          </button>
                        </>
                      ) : isAvailableUploadSlot ? (
                        <label style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          gap: 6,
                          color: '#9CA3AF',
                        }}>
                          <div style={{
                            width: 32,
                            height: 32,
                            borderRadius: '50%',
                            background: '#E5E7EB',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#111827',
                          }}>
                            <Plus size={18} strokeWidth={2.5} />
                          </div>
                          <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>Add</span>
                          <input type="file" accept="image/*" multiple onChange={handlePhotoSelect} style={{ display: 'none' }} />
                        </label>
                      ) : (
                        <span style={{ fontSize: 16, color: '#D1D5DB', fontWeight: 800 }}>
                          {slotIdx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <p style={{
                fontSize: 12,
                color: '#9CA3AF',
                textAlign: 'center',
                margin: '8px 0 16px',
                fontWeight: 600,
              }}>
                Tap to edit; drag to reorder
              </p>
            </div>

            {/* List Rows: Top Photo, Get Verified, Friend's Take */}
            <div style={{
              background: '#FFFFFF',
              borderRadius: 24,
              border: '1px solid rgba(0,0,0,0.06)',
              boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
              overflow: 'hidden',
              marginBottom: 10,
            }}>
              {/* Top Photo Switch */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid #F3F4F6',
              }}>
                <div style={{ flex: 1, paddingRight: 16 }}>
                  <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: '0 0 2px' }}>
                    Top Photo
                  </h4>
                  <p style={{ fontSize: 12, color: '#6B7280', margin: 0, lineHeight: 1.4 }}>
                    We'll continuously test your profile pics and put the most popular one first.
                  </p>
                </div>
                {/* Switch Toggle */}
                <div
                  onClick={() => setTopPhotoEnabled(!topPhotoEnabled)}
                  style={{
                    width: 46,
                    height: 26,
                    borderRadius: 999,
                    background: topPhotoEnabled ? '#111827' : '#E5E7EB',
                    padding: 3,
                    cursor: 'pointer',
                    transition: 'background 0.2s ease',
                    boxSizing: 'border-box',
                    flexShrink: 0,
                  }}
                >
                  <div style={{
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: '#FFFFFF',
                    transform: topPhotoEnabled ? 'translateX(20px)' : 'translateX(0)',
                    transition: 'transform 0.2s ease',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                  }} />
                </div>
              </div>

              {/* Get Verified */}
              <div
                onClick={startCamera}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                  borderBottom: '1px solid #F3F4F6',
                }}
              >
                <div style={{ flex: 1, paddingRight: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: 0 }}>
                      Get verified
                    </h4>
                    {isVerified && (
                      <span style={{ fontSize: 10, fontWeight: 750, color: '#059669', background: '#D1FAE5', padding: '2px 8px', borderRadius: 999 }}>
                        Verified
                      </span>
                    )}
                    {verificationPending && (
                      <span style={{ fontSize: 10, fontWeight: 750, color: '#D97706', background: '#FEF3C7', padding: '2px 8px', borderRadius: 999 }}>
                        Pending
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: 12, color: '#6B7280', margin: '2px 0 0', lineHeight: 1.4 }}>
                    Help show others you look like your photos.
                  </p>
                </div>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>

              {/* Friend's Take (NEW) */}
              <div
                onClick={() => toast('Friend prompts feature coming soon in Cupid updates!')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  cursor: 'pointer',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h4 style={{ fontSize: 14, fontWeight: 700, color: '#111827', margin: 0 }}>
                      Friend's Take
                    </h4>
                    <span style={{
                      fontSize: 10,
                      fontWeight: 800,
                      color: '#FFFFFF',
                      background: '#581C3F',
                      padding: '2px 8px',
                      borderRadius: 999,
                      letterSpacing: '0.04em',
                      textTransform: 'uppercase',
                    }}>
                      NEW
                    </span>
                  </div>
                  <p style={{ fontSize: 12, color: '#6B7280', margin: '2px 0 0', lineHeight: 1.4 }}>
                    Invite friends to answer prompts about you.
                  </p>
                </div>
                <ChevronRight size={18} color="#9CA3AF" />
              </div>
            </div>

            {/* Editable Profile Information Card */}
            <div style={{
              background: '#FFFFFF',
              borderRadius: 24,
              border: '1px solid rgba(0,0,0,0.06)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
              padding: '24px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: 20,
            }}>
              {/* Bio Section */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 800, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Bio
                  </label>
                  <span style={{ fontSize: 11, fontWeight: 700, color: (profile.bio?.length || 0) > 280 ? '#EF4444' : '#9CA3AF' }}>
                    {profile.bio?.length || 0}/300
                  </span>
                </div>
                <textarea
                  value={profile.bio || ''}
                  onChange={(e) => set('bio', e.target.value.slice(0, 300))}
                  placeholder="Share what makes you unique..."
                  className="cupid-textarea"
                  style={{
                    width: '100%',
                    minHeight: 88,
                    background: '#FAF9F7',
                    border: '1.5px solid rgba(0,0,0,0.07)',
                    borderRadius: 16,
                    padding: '14px 16px',
                    fontSize: 14,
                    lineHeight: 1.5,
                    color: '#111827',
                    resize: 'none',
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'border-color var(--motion-base) var(--ease-out), background-color var(--motion-base) var(--ease-out)',
                  }}
                  onFocus={e => {
                    e.currentTarget.style.borderColor = '#111827';
                    e.currentTarget.style.background = '#FFFFFF';
                  }}
                  onBlur={e => {
                    e.currentTarget.style.borderColor = 'rgba(0,0,0,0.07)';
                    e.currentTarget.style.background = '#FAF9F7';
                  }}
                />
              </div>

              {/* City & Occupation Inputs */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                    City
                  </label>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: '#FAF9F7',
                    border: '1.5px solid rgba(0,0,0,0.07)',
                    borderRadius: 16,
                    padding: '0 12px',
                    boxSizing: 'border-box',
                    transition: 'border-color var(--motion-base) var(--ease-out), background-color var(--motion-base) var(--ease-out)',
                  }}>
                    <MapPin size={16} color="#9CA3AF" style={{ flexShrink: 0 }} />
                    <input
                      value={profile.city || ''}
                      onChange={(e) => set('city', e.target.value)}
                      placeholder="Greater Noida"
                      style={{
                        width: '100%',
                        height: 44,
                        border: 'none',
                        background: 'transparent',
                        outline: 'none',
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#111827',
                      }}
                    />
                  </div>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
                    Occupation
                  </label>
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: '#FAF9F7',
                    border: '1.5px solid rgba(0,0,0,0.07)',
                    borderRadius: 16,
                    padding: '0 12px',
                    boxSizing: 'border-box',
                    transition: 'border-color var(--motion-base) var(--ease-out), background-color var(--motion-base) var(--ease-out)',
                  }}>
                    <Briefcase size={16} color="#9CA3AF" style={{ flexShrink: 0 }} />
                    <input
                      value={profile.occupation || ''}
                      onChange={(e) => set('occupation', e.target.value)}
                      placeholder="Student"
                      style={{
                        width: '100%',
                        height: 44,
                        border: 'none',
                        background: 'transparent',
                        outline: 'none',
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#111827',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Looking For Chips */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Looking For
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setTempPreferences(parsePreferences(profile?.looking_for));
                      setShowPreferencesModal(true);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#FF6A39',
                      fontSize: 12,
                      fontWeight: 750,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    Manage Preferences ›
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {DATING_PREFERENCE_OPTIONS.map((opt) => {
                    const currentSelected = parsePreferences(profile?.looking_for);
                    const isSel = currentSelected.includes(opt.label) || (currentSelected.length === 0 && profile?.looking_for === opt.label);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className="cupid-press"
                        onClick={() => {
                          let updated: string[];
                          if (isSel) {
                            updated = currentSelected.filter(x => x !== opt.label && x !== opt.id);
                          } else {
                            updated = [...currentSelected, opt.label];
                          }
                          set('looking_for', updated.join(', '));
                        }}
                        style={{
                          padding: '8px 16px',
                          borderRadius: 999,
                          border: isSel ? '1.5px solid #FF6A39' : '1.5px solid rgba(0,0,0,0.08)',
                          background: isSel ? '#FFF5F0' : '#FFFFFF',
                          color: isSel ? '#FF6A39' : '#374151',
                          fontSize: 13,
                          fontWeight: isSel ? 750 : 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          transition: 'transform 100ms var(--ease-out), background-color var(--motion-base) var(--ease-out), border-color var(--motion-base) var(--ease-out), color var(--motion-base) var(--ease-out)',
                          boxShadow: isSel ? '0 2px 10px rgba(255,106,57,0.15)' : '0 1px 3px rgba(0,0,0,0.02)',
                        }}
                      >
                        <span>{opt.icon}</span>
                        <span>{opt.label}</span>
                        {isSel && <Check size={13} strokeWidth={3} color="#FF6A39" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interests Chips */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <label style={{ fontSize: 12, fontWeight: 800, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Interests
                  </label>
                  <span style={{
                    fontSize: 11,
                    fontWeight: 750,
                    color: (profile.interests?.length || 0) >= 3 ? '#059669' : '#D97706',
                    background: (profile.interests?.length || 0) >= 3 ? '#ECFDF5' : '#FEF3C7',
                    padding: '3px 10px',
                    borderRadius: 999,
                  }}>
                    {profile.interests?.length || 0} selected (pick 3–10)
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {INTERESTS.map((i) => {
                    const isSel = profile.interests?.includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        className="cupid-press"
                        onClick={() => toggleInterest(i)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: 999,
                          border: isSel ? '1.5px solid #111827' : '1.5px solid rgba(0,0,0,0.08)',
                          background: isSel ? '#111827' : '#FFFFFF',
                          color: isSel ? '#FFFFFF' : '#374151',
                          fontSize: 13,
                          fontWeight: isSel ? 750 : 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          transition: 'transform 100ms var(--ease-out), background-color var(--motion-base) var(--ease-out), border-color var(--motion-base) var(--ease-out), color var(--motion-base) var(--ease-out)',
                          boxShadow: isSel ? '0 4px 14px rgba(17,24,39,0.18)' : '0 1px 3px rgba(0,0,0,0.02)',
                        }}
                      >
                        {isSel && <Check size={13} strokeWidth={3} />}
                        {i}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Prompts Section */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
                  Profile Prompts
                </label>
                {(profile.prompts || [])
                  .filter((p: any) => !p.question?.startsWith('_metadata_'))
                  .map((p: any, i: number) => (
                    <div
                      key={i}
                      style={{
                        background: '#FAF9F7',
                        borderRadius: 18,
                        padding: '16px 18px',
                        marginBottom: 12,
                        border: '1.5px solid rgba(0,0,0,0.05)',
                      }}
                    >
                      <p style={{ fontSize: 11, color: '#FF6A39', fontWeight: 800, margin: '0 0 8px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        {p.question}
                      </p>
                      <textarea
                        value={p.answer || ''}
                        onChange={(e) => {
                          const updated = (profile.prompts || []).map((pr: any) => {
                            if (pr.question === p.question) {
                              return { ...pr, answer: e.target.value.slice(0, 150) };
                            }
                            return pr;
                          });
                          set('prompts', updated);
                        }}
                        placeholder="Your answer..."
                        className="cupid-textarea"
                        style={{
                          width: '100%',
                          minHeight: 64,
                          background: '#FFFFFF',
                          border: '1.5px solid rgba(0,0,0,0.06)',
                          borderRadius: 12,
                          padding: '10px 14px',
                          fontSize: 14,
                          color: '#111827',
                          lineHeight: 1.5,
                          resize: 'none',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  ))}
              </div>

              {/* Save Changes Button */}
              <button
                className="cupid-press cupid-hover-dark"
                onClick={handleSave}
                disabled={saving}
                style={{
                  width: '100%',
                  padding: '16px',
                  borderRadius: 999,
                  background: '#111827',
                  color: '#FFFFFF',
                  border: 'none',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  boxShadow: '0 8px 24px rgba(17, 24, 39, 0.2)',
                  transition: 'background-color var(--motion-fast) var(--ease-out), transform 100ms var(--ease-out)',
                  marginTop: 6,
                }}
              >
                <Save size={16} /> {saving ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </div>
          </div>
        )}

      </div>

      {/* ─── Image Cropper Modal ─── */}
      {cropImageSrc && currentCropFile && (
        <ImageCropper
          key={`${currentCropFile.name}_${currentCropFile.size}_${currentCropFile.lastModified}`}
          imageSrc={cropImageSrc}
          fileName={currentCropFile.name}
          queuePosition={Math.max(1, (cropBatchTotal || cropQueue.length) - cropQueue.length + 1)}
          queueTotal={cropBatchTotal || cropQueue.length}
          onCrop={handleCropComplete}
          onSkip={handleCropSkip}
          onCancel={handleCropCancel}
        />
      )}

      {/* ─── Selfie Video Recorder Modal ─── */}
      {showRecorder && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0,0,0,0.85)',
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}>
          <div style={{
            background: '#FFFFFF',
            borderRadius: 28,
            padding: 28,
            maxWidth: 400,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            boxShadow: '0 25px 50px rgba(0, 0, 0, 0.5)',
          }}>
            <h3 style={{ fontSize: 20, fontWeight: 800, color: '#111827', margin: '0 0 6px', textAlign: 'center' }}>
              Record Verification Selfie
            </h3>
            <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 20px', textAlign: 'center', lineHeight: 1.5 }}>
              Follow the instructions during the 6-second recording.
            </p>

            <div style={{
              width: 220,
              height: 220,
              borderRadius: '50%',
              overflow: 'hidden',
              background: 'black',
              border: '4px solid #FF6A39',
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 20,
            }}>
              {recordedVideoUrl ? (
                <video src={recordedVideoUrl} controls autoPlay loop style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <video id="recorder-preview" autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              )}

              {isRecording && (
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'flex-end',
                  background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 60%)',
                  padding: '0 16px 18px',
                  alignItems: 'center',
                  textAlign: 'center',
                }}>
                  <span style={{ color: 'white', fontSize: 13, fontWeight: 700 }}>
                    {recordingSeconds <= 2 ? 'Look straight' : recordingSeconds <= 4 ? 'Turn head left' : 'Turn head right'}
                  </span>
                  <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                    {[1, 2, 3, 4, 5, 6].map((s) => (
                      <div
                        key={s}
                        style={{
                          width: 16,
                          height: 4,
                          borderRadius: 2,
                          background: recordingSeconds >= s ? '#FF6A39' : 'rgba(255,255,255,0.4)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
              {!isRecording && !recordedVideoUrl && (
                <button
                  type="button"
                  onClick={startRecording}
                  style={{
                    width: '100%',
                    background: '#111827',
                    border: 'none',
                    borderRadius: 999,
                    padding: '14px',
                    color: 'white',
                    fontWeight: 750,
                    fontSize: 14,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                  }}
                >
                  <Video size={16} /> Start Recording (6s)
                </button>
              )}

              {recordedVideoUrl && (
                <div style={{ display: 'flex', gap: 10, width: '100%' }}>
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={submittingVerification}
                    style={{
                      flex: 1,
                      background: '#F3F4F6',
                      border: 'none',
                      borderRadius: 999,
                      padding: '12px',
                      color: '#374151',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={submitVerificationVideo}
                    disabled={submittingVerification}
                    style={{
                      flex: 2,
                      background: '#10B981',
                      border: 'none',
                      borderRadius: 999,
                      padding: '12px',
                      color: 'white',
                      fontWeight: 750,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {submittingVerification ? 'Uploading...' : '✓ Submit Video'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={closeRecorder}
                disabled={submittingVerification}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: '1px solid #E5E7EB',
                  borderRadius: 999,
                  padding: '12px',
                  color: '#6B7280',
                  fontWeight: 650,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      </ScreenScroll>

      {/* ─── My Data Modal ─── */}
      <AnimatePresence>
        {showDataModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(17, 24, 39, 0.56)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              overscrollBehavior: 'contain',
            }}
            onClick={() => setShowDataModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 24,
                maxWidth: 400,
                width: '100%',
                boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
              }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#111827', margin: 0 }}>My Account Data</h3>
                <button onClick={() => setShowDataModal(false)} style={{ background: '#F3F4F6', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={14} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13, color: '#4B5563', marginBottom: 20 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#F9FAFB', borderRadius: 12 }}>
                  <span style={{ fontWeight: 600 }}>User ID:</span>
                  <span style={{ fontFamily: 'monospace', color: '#111827' }}>{profile.id?.slice(0, 16)}...</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#F9FAFB', borderRadius: 12 }}>
                  <span style={{ fontWeight: 600 }}>Name:</span>
                  <span style={{ color: '#111827' }}>{profile.full_name}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#F9FAFB', borderRadius: 12 }}>
                  <span style={{ fontWeight: 600 }}>Age:</span>
                  <span style={{ color: '#111827' }}>{profile.age}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#F9FAFB', borderRadius: 12 }}>
                  <span style={{ fontWeight: 600 }}>Account Status:</span>
                  <span style={{ color: '#10B981', fontWeight: 700 }}>{profile.status}</span>
                </div>
              </div>

              <button
                className="cupid-press"
                onClick={() => {
                  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(profile, null, 2));
                  const dlAnchorElem = document.createElement('a');
                  dlAnchorElem.setAttribute("href", dataStr);
                  dlAnchorElem.setAttribute("download", `cupid_profile_data.json`);
                  dlAnchorElem.click();
                  toast.success('Profile data exported successfully');
                }}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: 999,
                  background: '#111827',
                  color: '#FFFFFF',
                  border: 'none',
                  fontWeight: 750,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Export JSON Data
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Help Center Modal ─── */}
      <AnimatePresence>
        {showHelpModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(17, 24, 39, 0.56)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              overscrollBehavior: 'contain',
            }}
            onClick={() => setShowHelpModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 24,
                maxWidth: 400,
                width: '100%',
                boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
              }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#111827', margin: 0 }}>Cupid Help Center</h3>
                <button onClick={() => setShowHelpModal(false)} style={{ background: '#F3F4F6', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={14} />
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20, fontSize: 13, color: '#4B5563' }}>
                <div>
                  <h4 style={{ fontSize: 13, fontWeight: 800, color: '#111827', margin: '0 0 4px' }}>How does Elite Like work?</h4>
                  <p style={{ margin: 0, lineHeight: 1.4, color: '#6B7280' }}>
                    Press & hold the Elite Like button on someone’s card to charge your interest meter from 1% to 100%. Release whenever ready! You get 1 free Elite Like every day.
                  </p>
                </div>
                <div>
                  <h4 style={{ fontSize: 13, fontWeight: 800, color: '#111827', margin: '0 0 4px' }}>How do matches work?</h4>
                  <p style={{ margin: 0, lineHeight: 1.4, color: '#6B7280' }}>
                    When two people like each other, it's an instant match! Tap their profile square in the Matches tab to view their full profile or tap the chat icon to talk.
                  </p>
                </div>
              </div>

              <button
                className="cupid-press"
                onClick={() => setShowHelpModal(false)}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: 999,
                  background: '#111827',
                  color: '#FFFFFF',
                  border: 'none',
                  fontWeight: 750,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Legal Notice Modal ─── */}
      <AnimatePresence>
        {legalModalType && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(17, 24, 39, 0.56)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              overscrollBehavior: 'contain',
            }}
            onClick={() => setLegalModalType(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 24,
                maxWidth: 420,
                width: '100%',
                maxHeight: '80dvh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
              }}
              onClick={e => e.stopPropagation()}
            >
              <ScreenScroll style={{ padding: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ fontSize: 18, fontWeight: 800, color: '#111827', margin: 0 }}>
                  {legalModalType === 'terms' ? 'Terms of Service' : legalModalType === 'privacy' ? 'Privacy Policy' : 'Cookie Policy'}
                </h3>
                <button onClick={() => setLegalModalType(null)} style={{ background: '#F3F4F6', border: 'none', borderRadius: '50%', width: 28, height: 28, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <X size={14} />
                </button>
              </div>

              <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.6, marginBottom: 20 }}>
                <p>
                  Welcome to Cupid. By using our platform, you agree to treat all members with respect, maintain genuine identity, and adhere to community guidelines.
                </p>
                <p>
                  Your privacy and security are paramount. Personal photos, geolocation data, and messages are encrypted and never sold to third parties.
                </p>
              </div>

              <button
                className="cupid-press"
                onClick={() => setLegalModalType(null)}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: 999,
                  background: '#111827',
                  color: '#FFFFFF',
                  border: 'none',
                  fontWeight: 750,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
              </ScreenScroll>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Deactivate / Delete Account Modal ─── */}
      <AnimatePresence>
        {showDeactivateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(17, 24, 39, 0.62)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              overscrollBehavior: 'contain',
            }}
            onClick={() => setShowDeactivateModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: 24,
                maxWidth: 420,
                width: '100%',
                maxHeight: '85dvh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
              }}
              onClick={e => e.stopPropagation()}
            >
              <ScreenScroll style={{ padding: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <AlertTriangle size={20} color="#DC2626" />
                <h3 style={{ fontSize: 17, fontWeight: 800, color: '#DC2626', margin: 0 }}>
                  Deactivate My Account
                </h3>
              </div>

              <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 16px', lineHeight: 1.5 }}>
                Deleting your account is <strong>permanent</strong>. All matches, messages, and profile details will be permanently erased.
              </p>

              <p style={{ fontSize: 12, fontWeight: 700, color: '#111827', margin: '0 0 8px' }}>
                Why are you leaving?
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                {[
                  "I found someone on Cupid",
                  "I want a break",
                  "Not enough matches nearby",
                  "Other"
                ].map((r) => (
                  <div
                    key={r}
                    onClick={() => setDeletionReason(r)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: deletionReason === r ? '2px solid #DC2626' : '1px solid #E5E7EB',
                      background: deletionReason === r ? '#FEF2F2' : '#F9FAFB',
                      color: deletionReason === r ? '#DC2626' : '#374151',
                      fontSize: 13,
                      fontWeight: deletionReason === r ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {r}
                  </div>
                ))}
              </div>

              {deletionReason === 'Other' && (
                <input
                  value={otherReason}
                  onChange={e => setOtherReason(e.target.value)}
                  placeholder="Please describe..."
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 13, marginBottom: 12, boxSizing: 'border-box' }}
                />
              )}

              <p style={{ fontSize: 12, color: '#9CA3AF', margin: '0 0 6px' }}>Type <strong>CONFIRM</strong> to delete:</p>
              <input
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                placeholder="CONFIRM"
                style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 13, marginBottom: 16, boxSizing: 'border-box' }}
              />

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  className="cupid-press"
                  onClick={() => setShowDeactivateModal(false)}
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: 999,
                    background: '#F3F4F6',
                    color: '#374151',
                    border: 'none',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  className="cupid-press"
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirm !== 'CONFIRM' || !deletionReason || deleting}
                  style={{
                    flex: 1.4,
                    padding: '12px',
                    borderRadius: 999,
                    background: deleteConfirm === 'CONFIRM' && deletionReason ? '#DC2626' : '#E5E7EB',
                    color: deleteConfirm === 'CONFIRM' && deletionReason ? '#FFFFFF' : '#9CA3AF',
                    border: 'none',
                    fontWeight: 750,
                    fontSize: 13,
                    cursor: deleteConfirm === 'CONFIRM' && deletionReason ? 'pointer' : 'not-allowed',
                  }}
                >
                  {deleting ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
              </ScreenScroll>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─── Dating Preferences Multiselect Modal ─── */}
      <AnimatePresence>
        {showPreferencesModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(17, 24, 39, 0.58)',
              zIndex: 100000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              overscrollBehavior: 'contain',
            }}
            onClick={() => setShowPreferencesModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE.out }}
              style={{
                background: '#FFFFFF',
                borderRadius: 28,
                padding: '24px 22px',
                maxWidth: 440,
                width: '100%',
                maxHeight: '90dvh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                boxShadow: '0 25px 60px rgba(0,0,0,0.25)',
                position: 'relative',
              }}
              onClick={e => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    background: 'linear-gradient(135deg, #FFF5F0 0%, #FFE9DE 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FF6A39',
                  }}>
                    <SlidersHorizontal size={20} color="#FF6A39" />
                  </div>
                  <div>
                    <h3 style={{ fontSize: 18, fontWeight: 850, color: '#111827', margin: 0, letterSpacing: '-0.02em' }}>
                      Dating Preferences
                    </h3>
                    <p style={{ fontSize: 12, color: '#6B7280', margin: '2px 0 0', fontWeight: 500 }}>
                      Select what you're looking for on Cupid
                    </p>
                  </div>
                </div>
                <button
                  className="cupid-press cupid-hover-gray"
                  onClick={() => setShowPreferencesModal(false)}
                  style={{
                    background: '#F3F4F6',
                    border: 'none',
                    borderRadius: '50%',
                    width: 32,
                    height: 32,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#6B7280',
                    transition: 'background-color var(--motion-fast) var(--ease-out), transform 100ms var(--ease-out)',
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Subtitle / Counter */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderRadius: 14,
                background: '#F9FAFB',
                margin: '12px 0 14px',
                border: '1px solid #F3F4F6',
              }}>
                <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 600 }}>
                  Multi-select enabled:
                </span>
                <span style={{
                  fontSize: 12,
                  fontWeight: 750,
                  color: tempPreferences.length > 0 ? '#FF6A39' : '#9CA3AF',
                }}>
                  {tempPreferences.length} selected
                </span>
              </div>

              {/* Scrollable Options List */}
              <ScreenScroll style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                maxHeight: '48dvh',
                paddingRight: 4,
                paddingBottom: 8,
                marginBottom: 18,
              }}>
                {DATING_PREFERENCE_OPTIONS.map((opt) => {
                  const isSelected = tempPreferences.includes(opt.label) || tempPreferences.includes(opt.id);
                  return (
                    <div
                      key={opt.id}
                      className="cupid-press"
                      onClick={() => {
                        if (isSelected) {
                          setTempPreferences(prev => prev.filter(x => x !== opt.label && x !== opt.id));
                        } else {
                          setTempPreferences(prev => [...prev, opt.label]);
                        }
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 14px',
                        borderRadius: 16,
                        border: isSelected ? '1.5px solid #FF6A39' : '1px solid rgba(0,0,0,0.08)',
                        background: isSelected ? '#FFF7F4' : '#FFFFFF',
                        cursor: 'pointer',
                        transition: 'background-color var(--motion-fast) var(--ease-out), border-color var(--motion-fast) var(--ease-out), transform 100ms var(--ease-out)',
                        gap: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <span style={{ fontSize: 22, flexShrink: 0 }}>{opt.icon}</span>
                        <div style={{ minWidth: 0 }}>
                          <p style={{
                            fontSize: 14,
                            fontWeight: 750,
                            color: isSelected ? '#111827' : '#374151',
                            margin: 0,
                            letterSpacing: '-0.01em',
                          }}>
                            {opt.label}
                          </p>
                          <p style={{
                            fontSize: 11.5,
                            color: isSelected ? '#C2410C' : '#6B7280',
                            margin: '2px 0 0',
                            lineHeight: 1.35,
                            fontWeight: 500,
                          }}>
                            {opt.desc}
                          </p>
                        </div>
                      </div>

                      {/* Checkbox indicator */}
                      <div style={{
                        width: 24,
                        height: 24,
                        borderRadius: 8,
                        border: isSelected ? 'none' : '2px solid #D1D5DB',
                        background: isSelected ? '#FF6A39' : 'transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        transition: 'background-color var(--motion-fast) var(--ease-out), border-color var(--motion-fast) var(--ease-out), transform 100ms var(--ease-out)',
                      }}>
                        {isSelected && <Check size={15} color="#FFFFFF" strokeWidth={3} />}
                      </div>
                    </div>
                  );
                })}
              </ScreenScroll>

              {/* Bottom Actions */}
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  onClick={() => setTempPreferences([])}
                  style={{
                    padding: '13px 18px',
                    borderRadius: 999,
                    background: '#F3F4F6',
                    color: '#4B5563',
                    border: 'none',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                  }}
                >
                  Clear all
                </button>
                <button
                  onClick={handleSavePreferences}
                  disabled={savingPreferences}
                  style={{
                    flex: 1,
                    padding: '13px 20px',
                    borderRadius: 999,
                    background: 'linear-gradient(135deg, #FF5A36 0%, #FF7A50 100%)',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    boxShadow: '0 4px 16px rgba(255, 90, 54, 0.35)',
                    transition: 'transform 0.15s ease',
                  }}
                >
                  <Save size={16} />
                  <span>{savingPreferences ? 'Saving...' : 'Save Preferences'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
