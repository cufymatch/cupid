'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/Navbar';
import toast from 'react-hot-toast';
import { Camera, Save, Settings, Trash2, AlertTriangle, Plus, ShieldCheck, Clock, Video, RotateCcw, CameraOff } from 'lucide-react';
import ImageCropper from '@/components/ImageCropper';

const INTERESTS = ['Coffee dates', 'Hiking', 'Travel', 'Music', 'Movies', 'Cooking', 'Reading', 'Gym', 'Art', 'Photography', 'Dancing', 'Gaming', 'Yoga', 'Food', 'Cricket', 'Netflix', 'Pets', 'Beaches', 'Mountains', 'Startups'];

export default function MyProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<'info' | 'lifestyle' | 'prompts' | 'settings'>('info');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletionReason, setDeletionReason] = useState('');
  const [otherReason, setOtherReason] = useState('');
  const [showDeleteZone, setShowDeleteZone] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [currentCropFile, setCurrentCropFile] = useState<File | null>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);

  // Verification state hooks
  const [showRecorder, setShowRecorder] = useState(false);
  const [recorderStream, setRecorderStream] = useState<MediaStream | null>(null);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [submittingVerification, setSubmittingVerification] = useState(false);

  useEffect(() => {
    // 1. Instantly load user profile from sessionStorage cache if available to prevent blank page transition
    const cachedProfile = sessionStorage.getItem('cupid_my_profile_data');
    if (cachedProfile) {
      try {
        const parsed = JSON.parse(cachedProfile);
        if (parsed) {
          setProfile(parsed);
        }
      } catch (e) {
        console.error("Failed to parse cached profile data", e);
      }
    }

    // 2. Fetch fresh profile data in the background
    const init = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { router.push('/login'); return; }
        const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
        if (!data) { router.push('/signup'); return; }
        if (data.status === 'rejected') {
          router.push('/pending');
          return;
        }
        if (data.status === 'expired' || (data.status === 'approved' && data.expires_at && new Date(data.expires_at) < new Date())) {
          router.push('/payment');
          return;
        }
        const interestedPrompt = data.prompts?.find((x: any) => x.question === '_metadata_interested_in');
        const fallbackInterested = interestedPrompt?.answer || 'everyone';
        const enrichedProfile = {
          ...data,
          interested_in: data.interested_in || fallbackInterested
        };
        setProfile(enrichedProfile);
        
        // Update cache
        sessionStorage.setItem('cupid_my_profile_data', JSON.stringify(enrichedProfile));
      } catch (e) {
        console.error("Error loading profile page:", e);
      }
    };
    init();
  }, []);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    
    // Fallback detection
    const { error: interestCheckErr } = await supabase.from('profiles').select('interested_in').limit(1);
    const hasInterestedInColumn = !interestCheckErr;

    // Filter prompts and append interested_in metadata
    const cleanPrompts = (profile.prompts || []).filter((p: any) => p.question !== '_metadata_interested_in');
    if (profile.interested_in) {
      cleanPrompts.push({ question: '_metadata_interested_in', answer: profile.interested_in });
    }

    const updatePayload: any = {
      bio: profile.bio, city: profile.city, occupation: profile.occupation,
      height: profile.height, religion: profile.religion, drinking: profile.drinking,
      smoking: profile.smoking, diet: profile.diet, zodiac: profile.zodiac,
      interests: profile.interests, prompts: cleanPrompts, looking_for: profile.looking_for,
    };

    if (hasInterestedInColumn) {
      updatePayload.interested_in = profile.interested_in;
    }

    const { error } = await supabase.from('profiles').update(updatePayload).eq('id', profile.id);
    if (error) toast.error('Failed to save');
    else {
      toast.success('Profile updated!');
      // Update cache
      sessionStorage.setItem('cupid_my_profile_data', JSON.stringify({
        ...profile,
        ...updatePayload,
        prompts: updatePayload.prompts
      }));
    }
    setSaving(false);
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
          'Authorization': `Bearer ${session?.access_token || ''}`
        },
        body: JSON.stringify({ 
          userId: user?.id,
          email: user?.email || profile.email,
          phone: user?.phone || profile.phone,
          reason: finalReason
        }),
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete account.');
      }
      
      await supabase.auth.signOut();
      router.push('/');
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete account. Contact support.');
      setDeleting(false);
    }
  };

  const startCamera = async () => {
    try {
      setShowRecorder(true);
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      setRecorderStream(stream);
      setRecordedVideoUrl(null);
      setRecordedBlob(null);
      
      // Give DOM time to update so video element is rendered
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
    recorder.start();

    // Start a 6-second timer
    const interval = setInterval(() => {
      setRecordingSeconds(prev => {
        if (prev >= 5) {
          clearInterval(interval);
          recorder.stop();
          return 6;
        }
        return prev + 1;
      });
    }, 1000);
  };

  const closeRecorder = () => {
    if (recorderStream) {
      recorderStream.getTracks().forEach(t => t.stop());
    }
    setRecorderStream(null);
    setMediaRecorder(null);
    setRecordedVideoUrl(null);
    setRecordedBlob(null);
    setIsRecording(false);
    setShowRecorder(false);
  };

  const submitVerificationVideo = async () => {
    if (!recordedBlob) return;
    setSubmittingVerification(true);
    try {
      const fileName = `${profile.id}/verification-${Date.now()}.webm`;
      const { data, error: uploadError } = await supabase.storage
        .from('profile-photos')
        .upload(fileName, recordedBlob, { contentType: 'video/webm', cacheControl: '3600', upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('profile-photos').getPublicUrl(fileName);

      const updatedPrompts = (profile.prompts || []).filter(
        (pr: any) => pr.question !== '_metadata_verification_video' && pr.question !== '_metadata_verification_status'
      );
      updatedPrompts.push({ question: '_metadata_verification_video', answer: publicUrl });
      updatedPrompts.push({ question: '_metadata_verification_status', answer: 'pending' });

      // Save database row updates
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

  const getHiddenFields = () => {
    const prompt = profile.prompts?.find((p: any) => p.question === '_metadata_hidden_fields');
    try {
      return prompt ? JSON.parse(prompt.answer) : [];
    } catch {
      return [];
    }
  };

  const toggleFieldVisibility = (fieldKey: string) => {
    const currentHidden = getHiddenFields();
    let updatedHidden;
    if (currentHidden.includes(fieldKey)) {
      updatedHidden = currentHidden.filter((k: string) => k !== fieldKey);
    } else {
      updatedHidden = [...currentHidden, fieldKey];
    }
    
    let found = false;
    const updatedPrompts = (profile.prompts || []).map((p: any) => {
      if (p.question === '_metadata_hidden_fields') {
        found = true;
        return { ...p, answer: JSON.stringify(updatedHidden) };
      }
      return p;
    });
    
    if (!found) {
      updatedPrompts.push({
        question: '_metadata_hidden_fields',
        answer: JSON.stringify(updatedHidden)
      });
    }
    
    set('prompts', updatedPrompts);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setCropQueue(prev => [...prev, ...files]);
    }
    e.target.value = '';
  };

  useEffect(() => {
    if (cropQueue.length > 0 && !currentCropFile) {
      const nextFile = cropQueue[0];
      setCurrentCropFile(nextFile);
      const reader = new FileReader();
      reader.onload = () => {
        setCropImageSrc(reader.result as string);
      };
      reader.readAsDataURL(nextFile);
    }
  }, [cropQueue, currentCropFile]);

  const handleCropComplete = async (croppedFile: File) => {
    if (!profile) return;
    setCropQueue(prev => prev.slice(1));
    setCurrentCropFile(null);
    setCropImageSrc(null);

    const toastId = toast.loading('Uploading photo...');
    try {
      const ext = croppedFile.name.split('.').pop() || 'jpg';
      const path = `${profile.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('profile-photos').upload(path, croppedFile);
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('profile-photos').getPublicUrl(path);
      
      const newPhotos = [...(profile.photos || []), urlData.publicUrl];
      set('photos', newPhotos);
      
      const { error: dbErr } = await supabase.from('profiles').update({ photos: newPhotos }).eq('id', profile.id);
      if (dbErr) throw dbErr;

      toast.success('Photo uploaded!', { id: toastId });
    } catch (err: any) {
      toast.error(`Upload failed: ${err.message || err}`, { id: toastId });
    }
  };

  const handleCropCancel = () => {
    setCropQueue(prev => prev.slice(1));
    setCurrentCropFile(null);
    setCropImageSrc(null);
  };

  const handleDeletePhoto = async (idxToDelete: number) => {
    if (!profile) return;
    const newPhotos = (profile.photos || []).filter((_: any, i: number) => i !== idxToDelete);
    set('photos', newPhotos);
    const { error } = await supabase.from('profiles').update({ photos: newPhotos }).eq('id', profile.id);
    if (error) toast.error('Failed to delete photo');
    else toast.success('Photo deleted!');
  };

  const toggleInterest = (i: string) => {
    const arr = profile.interests?.includes(i)
      ? profile.interests.filter((x: string) => x !== i)
      : (profile.interests?.length || 0) < 10 ? [...(profile.interests || []), i] : profile.interests;
    set('interests', arr);
  };

  const BG = `@keyframes meshMove{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}.mesh-bg{background:radial-gradient(ellipse at 0% 0%,#ffd6e8 0%,transparent 55%),radial-gradient(ellipse at 100% 0%,#ffe5c8 0%,transparent 50%),radial-gradient(ellipse at 50% 100%,#f0d6ff 0%,transparent 55%),radial-gradient(ellipse at 100% 100%,#ffc8b8 0%,transparent 50%),#FDF8F5;background-size:200% 200%;animation:meshMove 14s ease-in-out infinite}`;
  if (!profile) return <div className="mesh-bg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><style>{BG}</style><div style={{ width:320,height:400,borderRadius:20,background:'rgba(255,255,255,0.5)',backdropFilter:'blur(12px)' }} /></div>;

  return (
    <div className="mesh-bg" style={{ minHeight: '100vh', fontFamily: 'Inter,sans-serif' }}>
      <style>{BG}</style>
      <Navbar active="profile" />
      <div style={{ maxWidth: 640, margin: '0 auto', padding: '16px 20px 60px' }}>
        {/* Header card */}
        <div style={{ background:'rgba(255,255,255,0.8)', backdropFilter:'blur(16px)', border:'1px solid rgba(28,25,23,0.07)', borderRadius:20, padding: 24, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 18, boxShadow:'0 4px 20px rgba(0,0,0,0.06)' }}>
          <div style={{ position: 'relative' }}>
            <img src={profile.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'} alt="" style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '3px solid rgba(255,106,57,0.4)' }} />
            <div style={{ position: 'absolute', bottom: 0, right: 0, width: 24, height: 24, borderRadius: '50%', background: 'linear-gradient(135deg, #581C3F, #FF6A39)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
              <Camera size={12} color="white" />
            </div>
          </div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, color: '#111827', marginBottom: 4 }}>{profile.full_name}</h2>
            <p style={{ fontSize: 13, color: '#9CA3AF' }}>{profile.city} · {profile.age} years old</p>
          </div>
          <span className={`badge-${profile.status}`}>{profile.status}</span>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 20, background: 'rgba(255,255,255,0.5)', backdropFilter:'blur(8px)', borderRadius: 12, padding: 4, border:'1px solid rgba(28,25,23,0.07)' }}>
          {(['info', 'lifestyle', 'prompts', 'settings'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: '9px', borderRadius: 8, border: 'none', cursor: 'pointer', background: tab === t ? (t === 'settings' ? 'linear-gradient(135deg,#DC2626,#991B1B)' : 'linear-gradient(135deg, #581C3F, #FF6A39)') : 'transparent', color: tab === t ? 'white' : '#6B7280', fontSize: 12, fontWeight: 600, transition: 'all 0.2s', boxShadow: tab === t ? '0 4px 14px rgba(0,0,0,0.1)' : 'none' }}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ background:'rgba(255,255,255,0.8)', backdropFilter:'blur(16px)', border:'1px solid rgba(28,25,23,0.07)', borderRadius:20, padding: 28, boxShadow:'0 4px 20px rgba(0,0,0,0.06)' }}>
          {tab === 'info' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 12 }}>Profile Photos (4:5 Crop Boxed)</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 }}>
                  {[0, 1, 2, 3, 4, 5].map((idx) => {
                    const url = profile.photos?.[idx];
                    return (
                      <div key={idx} style={{ aspectRatio: '4/5', background: '#F3F4F6', borderRadius: 12, overflow: 'hidden', position: 'relative', border: '1px solid rgba(28,25,23,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {url ? (
                          <>
                            <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            <button
                              type="button"
                              onClick={() => handleDeletePhoto(idx)}
                              style={{ position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: '50%', background: 'rgba(220,38,38,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', cursor: 'pointer', color: 'white' }}>
                              <Trash2 size={11} />
                            </button>
                          </>
                        ) : (
                          idx === (profile.photos?.length || 0) ? (
                            <label style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', gap: 6, color: '#9CA3AF' }}>
                              <Plus size={18} />
                              <span style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase' }}>Upload</span>
                              <input type="file" accept="image/*" onChange={handlePhotoSelect} style={{ display: 'none' }} />
                            </label>
                          ) : (
                            <span style={{ fontSize: 16, color: '#E5E7EB', fontWeight: 750 }}>{idx + 1}</span>
                          )
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 8 }}>Bio</label>
                <textarea value={profile.bio || ''} onChange={e => set('bio', e.target.value.slice(0, 300))} className="cupid-textarea" placeholder="Tell your story..." />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 8 }}>City</label>
                  <input value={profile.city || ''} onChange={e => set('city', e.target.value)} className="cupid-input" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 8 }}>Occupation</label>
                  <input value={profile.occupation || ''} onChange={e => set('occupation', e.target.value)} className="cupid-input" />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 10 }}>Looking For</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {['Something Serious', 'Open to Dating', 'Life Partner', 'Marriage', 'Friends First'].map(opt => (
                    <button key={opt} type="button" onClick={() => set('looking_for', opt)} className={`chip ${profile.looking_for === opt ? 'selected' : ''}`} style={{ fontSize: 12 }}>{opt}</button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 10 }}>Interested In (Who to Date)</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {[
                    { value: 'woman', label: 'Women' },
                    { value: 'man', label: 'Men' },
                    { value: 'everyone', label: 'Everyone' }
                  ].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => set('interested_in', opt.value)}
                      className={`chip ${profile.interested_in === opt.value || (!profile.interested_in && opt.value === 'everyone') ? 'selected' : ''}`}
                      style={{ fontSize: 12 }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 10 }}>Interests (pick 3–10)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {INTERESTS.map(i => (
                    <button key={i} type="button" onClick={() => toggleInterest(i)} className={`chip ${profile.interests?.includes(i) ? 'selected' : ''}`} style={{ fontSize: 12 }}>{i}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'lifestyle' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              {[
                { label: 'Height', key: 'height', opts: ["4'10\"","5'0\"","5'2\"","5'4\"","5'6\"","5'8\"","5'10\"","6'0\"","6'2\"","6'4\"+"] },
                { label: 'Religion', key: 'religion', opts: ['Hindu','Muslim','Christian','Sikh','Jain','Buddhist','Atheist','Spiritual','Other'] },
                { label: 'Drinking', key: 'drinking', opts: ['Never','Socially','Regularly','Prefer not to say'] },
                { label: 'Smoking', key: 'smoking', opts: ['Never','Occasionally','Regularly','Trying to quit'] },
                { label: 'Diet', key: 'diet', opts: ['Vegetarian','Non-vegetarian','Vegan','Eggetarian','Jain'] },
                { label: 'Zodiac', key: 'zodiac', opts: ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'] },
              ].map(({ label, key, opts }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight:700, color: '#6B7280', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom: 8 }}>{label}</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {opts.map(o => (
                       <button key={o} type="button" onClick={() => set(key, o)} className={`chip ${profile[key] === o ? 'selected' : ''}`} style={{ fontSize: 12 }}>{o}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'prompts' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <p style={{ fontSize: 14, color: '#6B7280', marginBottom: 20 }}>Your answers appear on your profile card. Make them count! ✨</p>
              {(profile.prompts || [])
                .filter((p: any) => !p.question.startsWith('_metadata_'))
                .map((p: any, i: number) => (
                  <div key={i} style={{ background:'#FDF8F5', border:'1px solid rgba(255,106,57,0.15)', borderRadius:14, padding:18, marginBottom:12, borderLeft:'3px solid #FF6A39' }}>
                    <p style={{ fontSize: 12, color: '#FF6A39', fontWeight: 700, marginBottom: 10, textTransform:'uppercase', letterSpacing:'0.04em' }}>{p.question}</p>
                    <textarea value={p.answer || ''} onChange={e => {
                      const updatedPrompts = (profile.prompts || []).map((pr: any) => {
                        if (pr.question === p.question) {
                          return { ...pr, answer: e.target.value.slice(0, 150) };
                        }
                        return pr;
                      });
                      set('prompts', updatedPrompts);
                    }} className="cupid-textarea" placeholder="Your answer..." style={{ minHeight: 70, fontSize: 14 }} />
                  </div>
                ))}
            </div>
          )}

          {tab === 'settings' && (
            <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
              <div style={{ background:'#F9FAFB', borderRadius:14, padding:20, border: '1px solid rgba(28,25,23,0.06)' }}>
                <h3 style={{ fontSize:14, fontWeight:700, color:'#374151', marginBottom:6 }}>Account Status</h3>
                <p style={{ fontSize:13, color:'#6B7280' }}>Status: <strong style={{ color: profile.status==='approved'?'#10B981':'#F59E0B' }}>{profile.status}</strong></p>
                {(() => {
                  const isMale = (g: string) => {
                    if (!g) return false;
                    const lower = g.toLowerCase();
                    return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
                  };
                  if (isMale(profile.gender)) {
                    return profile.expires_at ? (
                      <p style={{ fontSize:12, color:'#9CA3AF', marginTop:4 }}>
                        Plan expires: {new Date(profile.expires_at).toLocaleDateString('en-IN')}
                      </p>
                    ) : (
                      <p style={{ fontSize:12, color:'#DC2626', marginTop:4, fontWeight: 600 }}>
                        Plan expired / Unpaid
                      </p>
                    );
                  } else {
                    return (
                      <p style={{ fontSize:12, color:'#10B981', marginTop:4, fontWeight: 600 }}>
                        Lifetime Premium Access 💖
                      </p>
                    );
                  }
                })()}
              </div>

              {/* Profile Verification Section */}
              <div style={{ background:'#F9FAFB', borderRadius:14, padding:20, border: '1px solid rgba(28,25,23,0.06)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <ShieldCheck size={18} color="#FF6A39" />
                  <h3 style={{ fontSize:14, fontWeight:700, color:'#374151', margin: 0 }}>Get Verified Badge</h3>
                </div>

                {profile.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 12, padding: 12 }}>
                    <ShieldCheck size={20} color="#10B981" />
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: '#065F46', margin: 0 }}>Your profile is Verified!</p>
                      <p style={{ fontSize: 11, color: '#047857', margin: '2px 0 0 0' }}>Your verified check badge is active, and your profile is prioritized on incoming Likes pages.</p>
                    </div>
                  </div>
                ) : profile.prompts?.find((p: any) => p.question === '_metadata_verification_status')?.answer === 'pending' ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: 12 }}>
                    <Clock size={20} color="#D97706" />
                    <div>
                      <p style={{ fontSize: 13, fontWeight: 700, color: '#92400E', margin: 0 }}>Verification Review Pending</p>
                      <p style={{ fontSize: 11, color: '#B45309', margin: '2px 0 0 0' }}>We have received your verification video. Admin is reviewing it.</p>
                    </div>
                  </div>
                ) : (
                  <div>
                    <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 14px 0', lineHeight: 1.5 }}>
                      Verify your identity to build trust and increase match response rates. Record a quick head-turn video to get started.
                    </p>
                    {profile.prompts?.find((p: any) => p.question === '_metadata_verification_status')?.answer === 'rejected' && (
                      <p style={{ fontSize: 12, color: '#EF4444', fontWeight: 600, margin: '0 0 12px 0' }}>
                        ⚠️ Your previous verification video was rejected. Please submit a new one.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={startCamera}
                      style={{
                        background: 'linear-gradient(135deg, #581C3F, #FF6A39)',
                        border: 'none',
                        borderRadius: 10,
                        padding: '10px 16px',
                        color: 'white',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        boxShadow: '0 4px 12px rgba(255,106,57,0.25)'
                      }}
                    >
                      <Video size={14} /> Record Video & Get Verified
                    </button>
                  </div>
                )}
              </div>

              <div style={{ background:'#F9FAFB', borderRadius:14, padding:20, border: '1px solid rgba(28,25,23,0.06)' }}>
                <h3 style={{ fontSize:14, fontWeight:700, color:'#374151', marginBottom:8 }}>Profile Card Visibility</h3>
                <p style={{ fontSize:12, color:'#6B7280', marginBottom:16 }}>Toggle which details other users can see on your profile card:</p>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                  {[
                    { label: 'Age', key: 'age' },
                    { label: 'City', key: 'city' },
                    { label: 'Occupation', key: 'occupation' },
                    { label: 'Education', key: 'education' },
                    { label: 'Height', key: 'height' },
                    { label: 'Religion', key: 'religion' },
                    { label: 'Drinking', key: 'drinking' },
                    { label: 'Smoking', key: 'smoking' },
                    { label: 'Diet', key: 'diet' },
                    { label: 'Zodiac', key: 'zodiac' },
                    { label: 'Bio', key: 'bio' },
                    { label: 'Interests', key: 'interests' },
                  ].map(({ label, key }) => {
                    const isHidden = getHiddenFields().includes(key);
                    return (
                      <label key={key} style={{ display:'flex', alignItems:'center', gap:10, fontSize:13, color:'#374151', cursor:'pointer', userSelect:'none' }}>
                        <input
                          type="checkbox"
                          checked={!isHidden}
                          onChange={() => toggleFieldVisibility(key)}
                          style={{ accentColor:'#FF6A39', width:16, height:16 }}
                        />
                        Show {label}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ border:'1px solid #FCA5A5', borderRadius:16, padding:20, background:'#FFF5F5' }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:12 }}>
                  <AlertTriangle size={18} color="#DC2626" />
                  <h4 style={{ fontSize:14, fontWeight:700, color:'#DC2626', margin:0 }}>Delete Account (Danger Zone)</h4>
                </div>
                <p style={{ fontSize:13, color:'#6B7280', marginBottom:6, lineHeight:1.6 }}>
                  Deleting your account is <strong>permanent</strong>. All your matches and chat history will be lost.
                </p>

                <p style={{ fontSize:12, color:'#DC2626', fontWeight:700, margin: '12px 0 6px 0' }}>Why are you deleting your account?</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                  {[
                    "I found a match on Cupid",
                    "I am not getting enough matches",
                    "The app is not working properly",
                    "Privacy concerns",
                    "Other"
                  ].map((reason) => (
                    <div
                      key={reason}
                      onClick={() => setDeletionReason(reason)}
                      style={{
                        padding: '12px 16px',
                        borderRadius: 12,
                        border: deletionReason === reason ? '2px solid #DC2626' : '1px solid #E5E7EB',
                        background: deletionReason === reason ? '#FEF2F2' : 'white',
                        color: deletionReason === reason ? '#DC2626' : '#4B5563',
                        fontSize: 13,
                        fontWeight: deletionReason === reason ? 600 : 500,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        transition: 'all 0.2s'
                      }}
                    >
                      {reason === 'Other' ? 'Other reason' : reason}
                      <div style={{
                        width: 18, height: 18, borderRadius: '50%',
                        border: deletionReason === reason ? '5px solid #DC2626' : '2px solid #D1D5DB',
                        boxSizing: 'border-box'
                      }} />
                    </div>
                  ))}
                </div>

                {deletionReason === 'Other' && (
                  <input
                    value={otherReason}
                    onChange={e=>setOtherReason(e.target.value)}
                    placeholder="Please write your reason..."
                    style={{ width:'100%', border:'1px solid #FCA5A5', borderRadius:10, padding:'9px 12px', fontSize:13, outline:'none', marginBottom:12, boxSizing:'border-box', background:'white' }}
                  />
                )}

                <p style={{ fontSize:12, color:'#9CA3AF', marginBottom:14 }}>Type <strong>CONFIRM</strong> below to proceed:</p>
                <input
                  value={deleteConfirm}
                  onChange={e=>setDeleteConfirm(e.target.value)}
                  placeholder="Type CONFIRM"
                  style={{ width:'100%', border:'1px solid #FCA5A5', borderRadius:10, padding:'9px 12px', fontSize:13, outline:'none', marginBottom:12, boxSizing:'border-box', background:'white' }}
                />
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirm!=='CONFIRM'||!deletionReason||(deletionReason==='Other'&&!otherReason)||deleting}
                  style={{
                    width:'100%',
                    background: (deleteConfirm==='CONFIRM'&&deletionReason&&(deletionReason!=='Other'||otherReason)) ? '#DC2626' : '#E5E7EB',
                    border:'none',
                    borderRadius:10,
                    padding:'11px',
                    color: (deleteConfirm==='CONFIRM'&&deletionReason&&(deletionReason!=='Other'||otherReason)) ? 'white' : '#9CA3AF',
                    fontWeight:700,
                    fontSize:13,
                    cursor: (deleteConfirm==='CONFIRM'&&deletionReason&&(deletionReason!=='Other'||otherReason)) ? 'pointer' : 'default',
                    display:'flex',
                    alignItems:'center',
                    justifyContent:'center',
                    gap:7,
                    transition:'all 0.2s'
                  }}
                >
                  <Trash2 size={15} /> {deleting ? 'Deleting…' : 'Delete My Account Permanently'}
                </button>
              </div>
            </div>
          )}

          <button onClick={handleSave} disabled={saving} className="btn-primary" style={{ width: '100%', marginTop: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Save size={16} /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
      {cropImageSrc && currentCropFile && (
        <ImageCropper
          imageSrc={cropImageSrc}
          fileName={currentCropFile.name}
          onCrop={handleCropComplete}
          onCancel={handleCropCancel}
        />
      )}
      {/* Selfie Video Recorder Modal Overlay */}
      {showRecorder && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', zIndex: 99999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ background: '#FFF', borderRadius: 24, padding: 32, maxWidth: 440, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)' }}>
            
            <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 20, fontWeight: 700, color: '#111827', margin: '0 0 8px 0', textAlign: 'center' }}>Record Verification Selfie</h3>
            <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 24px 0', textAlign: 'center', lineHeight: 1.5 }}>
              Follow the instructions during the 6-second recording.
            </p>

            {/* Circular Preview Container */}
            <div style={{ width: 240, height: 240, borderRadius: '50%', overflow: 'hidden', background: 'black', border: '4px solid #FF6A39', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 24, boxShadow: '0 10px 25px rgba(255,106,57,0.2)' }}>
              {recordedVideoUrl ? (
                <video src={recordedVideoUrl} controls autoPlay loop style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <video id="recorder-preview" autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }} />
              )}

              {/* Progress and instructions overlays */}
              {isRecording && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', background: 'linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0) 60%)', padding: '0 16px 20px 16px', alignItems: 'center', textAlign: 'center' }}>
                  <span style={{ color: 'white', fontSize: 13, fontWeight: 700, letterSpacing: '0.03em', textShadow: '0 2px 4px rgba(0,0,0,0.5)' }}>
                    {recordingSeconds <= 2 ? '😐 Look straight' : recordingSeconds <= 4 ? '⬅️ Turn head left' : '➡️ Turn head right'}
                  </span>
                  <div style={{ display: 'flex', gap: 4, marginTop: 8 }}>
                    {[1, 2, 3, 4, 5, 6].map(s => (
                      <div key={s} style={{ width: 16, height: 4, borderRadius: 2, background: recordingSeconds >= s ? '#FF6A39' : 'rgba(255,255,255,0.4)', transition: 'background 0.2s' }} />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Action controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
              {!isRecording && !recordedVideoUrl && (
                <button
                  type="button"
                  onClick={startRecording}
                  style={{ width: '100%', background: 'linear-gradient(135deg, #581C3F, #FF6A39)', border: 'none', borderRadius: 12, padding: '14px', color: 'white', fontWeight: 700, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, boxShadow: '0 4px 14px rgba(255,106,57,0.3)' }}
                >
                  <Video size={16} /> Start Recording (6s)
                </button>
              )}

              {isRecording && (
                <div style={{ background: '#FFF3CD', border: '1px solid #FFEBAA', borderRadius: 12, padding: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#DC2626', animation: 'pulse 1s infinite' }} />
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#856404' }}>Recording... {recordingSeconds}s / 6s</span>
                </div>
              )}

              {recordedVideoUrl && (
                <div style={{ display: 'flex', gap: 10, width: '100%' }}>
                  <button
                    type="button"
                    onClick={startCamera}
                    disabled={submittingVerification}
                    style={{ flex: 1, background: '#F3F4F6', border: '1px solid #E5E7EB', borderRadius: 12, padding: '12px', color: '#374151', fontWeight: 600, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  >
                    <RotateCcw size={15} /> Retake
                  </button>
                  <button
                    type="button"
                    onClick={submitVerificationVideo}
                    disabled={submittingVerification}
                    style={{ flex: 2, background: 'linear-gradient(135deg, #10B981, #059669)', border: 'none', borderRadius: 12, padding: '12px', color: 'white', fontWeight: 700, fontSize: 13, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, boxShadow: '0 4px 14px rgba(16,185,129,0.3)' }}
                  >
                    {submittingVerification ? 'Uploading...' : '✓ Submit Video'}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={closeRecorder}
                disabled={submittingVerification}
                style={{ width: '100%', background: 'transparent', border: '1px solid #E5E7EB', borderRadius: 12, padding: '12px', color: '#6B7280', fontWeight: 600, fontSize: 13, cursor: 'pointer', marginTop: 4 }}
              >
                Cancel
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
