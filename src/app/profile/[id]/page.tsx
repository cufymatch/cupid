'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/Navbar';
import MatchModal from '@/components/MatchModal';
import { Heart, MapPin, Briefcase, GraduationCap, ArrowLeft, MessageCircle, ShieldCheck } from 'lucide-react';
import VoicePromptPlayer from '@/components/VoicePromptPlayer';

export default function ProfileViewPage() {
  const params = useParams();
  const router = useRouter();
  const profileId = params.id as string;
  const [profile, setProfile] = useState<any>(null);
  const [myId, setMyId] = useState('');
  const [imgIdx, setImgIdx] = useState(0);
  const [alreadyLiked, setAlreadyLiked] = useState(false);
  const [isMatch, setIsMatch] = useState(false);
  const [matchId, setMatchId] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [myProfile, setMyProfile] = useState<any>(null);
  const [showMatchModal, setShowMatchModal] = useState(false);

  const shouldShow = (p: any, key: string) => {
    const prompt = p.prompts?.find((x: any) => x.question === '_metadata_hidden_fields');
    if (!prompt) return true;
    try {
      const hiddenFields = JSON.parse(prompt.answer);
      return !hiddenFields.includes(key);
    } catch {
      return true;
    }
  };

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }

      let currentUserId = user.id;
      setMyId(user.id);
      setIsAdmin(false);

      const [{ data: meData }, { data: pData }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('profiles').select('*').eq('id', profileId).single()
      ]);
      setMyProfile(meData);
      setProfile(pData);

      if (currentUserId) {
        const { data: like } = await supabase.from('likes').select('id').eq('from_user_id', currentUserId).eq('to_user_id', profileId).single();
        setAlreadyLiked(!!like);

        const { data: match } = await supabase.from('matches').select('id').or(`and(user1_id.eq.${currentUserId},user2_id.eq.${profileId}),and(user1_id.eq.${profileId},user2_id.eq.${currentUserId})`).single();
        if (match) { setIsMatch(true); setMatchId(match.id); }
      }
    };
    init();
  }, [profileId]);

  const BG = `@keyframes meshMove{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}.mesh-bg{background:radial-gradient(ellipse at 0% 0%,#ffd6e8 0%,transparent 55%),radial-gradient(ellipse at 100% 0%,#ffe5c8 0%,transparent 50%),radial-gradient(ellipse at 50% 100%,#f0d6ff 0%,transparent 55%),radial-gradient(ellipse at 100% 100%,#ffc8b8 0%,transparent 50%),#FDF8F5;background-size:200% 200%;animation:meshMove 14s ease-in-out infinite}`;

  if (!profile) return (
    <div className="mesh-bg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <style>{BG}</style>
      <div style={{ width: 64, height: 64, borderRadius: 20, overflow: 'hidden' }} className="animate-pulse">
        <img src="/logo.png" alt="Cupid" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
      </div>
    </div>
  );

  return (
    <div className="mesh-bg" style={{ minHeight: '100vh', fontFamily: 'Inter,sans-serif', paddingBottom: 40 }}>
      <style>{BG}</style>
      {isAdmin ? (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
          background: '#0d0010', borderBottom: '1px solid rgba(233,30,99,0.2)',
          padding: '0 20px', height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          boxShadow: '0 4px 20px rgba(0,0,0,0.5)'
        }}>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 16, fontWeight: 700, color: 'white' }}>Admin Preview Mode</span>
          <button onClick={() => router.push('/admin/dashboard')} style={{
            background: 'linear-gradient(135deg, #e91e63, #880e4f)', border: 'none', borderRadius: 8,
            padding: '8px 16px', color: 'white', fontWeight: 600, cursor: 'pointer', fontSize: 13,
            boxShadow: '0 0 15px rgba(233,30,99,0.4)'
          }}>
            Back to Admin Dashboard
          </button>
        </div>
      ) : (
        <Navbar active="browse" />
      )}
      <div style={{ maxWidth: 560, margin: '0 auto', padding: '16px 20px 40px' }}>
        <button onClick={() => router.back()} style={{ background: 'none', border: 'none', color: '#6B7280', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, marginBottom: 20 }}>
          <ArrowLeft size={18} /> Back
        </button>

        {/* Photo gallery */}
        {profile.photos?.length > 0 && (
          <div style={{ borderRadius: 24, overflow: 'hidden', height: 480, position: 'relative', marginBottom: 24, boxShadow: '0 20px 60px rgba(0,0,0,0.1)' }}>
            <img src={profile.photos[imgIdx]} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, transparent 60%, rgba(0,0,0,0.4) 100%)' }} />
            {profile.photos.length > 1 && (
              <div style={{ position: 'absolute', top: 14, left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 6 }}>
                {profile.photos.map((_: any, i: number) => (
                  <button key={i} onClick={() => setImgIdx(i)} style={{ width: i === imgIdx ? 24 : 8, height: 8, borderRadius: 4, background: i === imgIdx ? '#FF6A39' : 'rgba(255,255,255,0.4)', border: 'none', cursor: 'pointer', transition: 'all 0.3s' }} />
                ))}
              </div>
            )}
            <div style={{ position: 'absolute', bottom: 20, left: 20 }}>
              <h2 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 28, fontWeight: 800, color: 'white', display: 'flex', alignItems: 'center', gap: 6, letterSpacing: '-0.02em' }}>
                {profile.full_name}{shouldShow(profile, 'age') ? `, ${profile.age}` : ''}
                {profile.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true' && (
                  <ShieldCheck size={20} color="#10B981" fill="#D1FAE5" style={{ flexShrink: 0 }} />
                )}
              </h2>
              {profile.city && shouldShow(profile, 'city') && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                  <MapPin size={14} color="white" />
                  <span style={{ fontSize: 14, color: 'white' }}>{profile.city}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Action */}
        {!isAdmin && myId !== profileId && (
          <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
            {isMatch ? (
              <button onClick={() => router.push(`/chat/${matchId}`)} className="btn-primary" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <MessageCircle size={18} /> Chat Now
              </button>
            ) : (
              <button onClick={async () => {
                await supabase.from('likes').insert({ from_user_id: myId, to_user_id: profile.id });
                setAlreadyLiked(true);

                // Check for mutual like
                const { data: mutual } = await supabase
                  .from('likes')
                  .select('id')
                  .eq('from_user_id', profile.id)
                  .eq('to_user_id', myId);

                if (mutual?.length) {
                  const { data: matchData } = await supabase
                    .from('matches')
                    .insert({ user1_id: myId, user2_id: profile.id })
                    .select('id')
                    .maybeSingle();

                  const newMatchId = matchData?.id || '';
                  setMatchId(newMatchId);
                  setIsMatch(true);
                  setShowMatchModal(true);

                  fetch('/api/push-notify', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      recipientId: profile.id,
                      senderId: myId,
                      type: 'match',
                      senderName: myProfile?.full_name || 'Someone',
                      url: newMatchId ? `/chat/${newMatchId}` : '/matches',
                    })
                  }).catch(() => {});
                } else {
                  fetch('/api/push-notify', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      recipientId: profile.id,
                      senderId: myId,
                      type: 'like',
                      senderName: myProfile?.full_name || 'Someone',
                    })
                  }).catch(() => {});
                }
              }} disabled={alreadyLiked} className="btn-primary" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                <Heart size={18} fill={alreadyLiked ? 'white' : 'none'} /> {alreadyLiked ? 'Liked!' : 'Like Profile'}
              </button>
            )}
          </div>
        )}

        {/* Voice Prompt Player */}
        {(() => {
          const voiceUrl = profile.prompts?.find((pr: any) => pr.question === '_metadata_voice_url')?.answer;
          const voiceQ = profile.prompts?.find((pr: any) => pr.question === '_metadata_voice_prompt')?.answer || 'Voice prompt';
          const voiceDur = profile.prompts?.find((pr: any) => pr.question === '_metadata_voice_duration')?.answer || '0:15';
          return voiceUrl ? (
            <div style={{ marginBottom: 16 }}>
              <VoicePromptPlayer audioUrl={voiceUrl} promptQuestion={voiceQ} duration={voiceDur} />
            </div>
          ) : null;
        })()}

        {/* Details */}
        <div style={{ background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(16px)', border: '1px solid rgba(28,25,23,0.07)', borderRadius: 20, padding: 24, marginBottom: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, color: '#111827', marginBottom: 16 }}>About</h3>
          {profile.bio && shouldShow(profile, 'bio') && <p style={{ fontSize: 14, color: '#4B5563', lineHeight: 1.7, marginBottom: 20 }}>{profile.bio}</p>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              { label: 'Occupation', value: profile.occupation, key: 'occupation', icon: <Briefcase size={14} /> },
              { label: 'Education', value: profile.education, key: 'education', icon: <GraduationCap size={14} /> },
              { label: 'College', value: profile.prompts?.find((pr: any) => pr.question === '_metadata_college')?.answer, key: 'college', icon: <GraduationCap size={14} /> },
              { label: 'Love Language', value: profile.prompts?.find((pr: any) => pr.question === '_metadata_love_language')?.answer, key: 'love_language' },
              { label: 'Ideal Date', value: profile.prompts?.find((pr: any) => pr.question === '_metadata_ideal_date')?.answer, key: 'ideal_date' },
              { label: 'Communication', value: profile.prompts?.find((pr: any) => pr.question === '_metadata_communication_style')?.answer, key: 'communication_style' },
              { label: 'Weekend Rhythm', value: profile.prompts?.find((pr: any) => pr.question === '_metadata_weekend_rhythm')?.answer, key: 'weekend_rhythm' },
              { label: 'Height', value: profile.height, key: 'height' },
              { label: 'Religion', value: profile.religion, key: 'religion' },
              { label: 'Drinking', value: profile.drinking, key: 'drinking' },
              { label: 'Smoking', value: profile.smoking, key: 'smoking' },
              { label: 'Diet', value: profile.diet, key: 'diet' },
              { label: 'Zodiac', value: profile.zodiac, key: 'zodiac' },
            ].filter(i => i.value && shouldShow(profile, i.key)).map(({ label, value }) => (
              <div key={label} style={{ background: 'rgba(255,255,255,0.5)', border: '1px solid rgba(28,25,23,0.05)', borderRadius: 10, padding: '10px 12px' }}>
                <p style={{ fontSize: 11, color: '#9CA3AF', marginBottom: 4 }}>{label}</p>
                <p style={{ fontSize: 14, color: '#111827', fontWeight: 500 }}>{value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Interests */}
        {profile.interests?.length > 0 && shouldShow(profile, 'interests') && (
          <div style={{ background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(16px)', border: '1px solid rgba(28,25,23,0.07)', borderRadius: 20, padding: 24, marginBottom: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, color: '#111827', marginBottom: 14 }}>Interests</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {profile.interests.map((i: string) => (
                <span key={i} style={{ background: 'rgba(255,106,57,0.1)', border: '1px solid rgba(255,106,57,0.2)', borderRadius: 20, padding: '6px 14px', fontSize: 13, color: '#FF6A39' }}>{i}</span>
              ))}
            </div>
          </div>
        )}

         {/* Prompts */}
        {profile.prompts?.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {profile.prompts.filter((p: any) => p.answer && !p.question.startsWith('_metadata_')).map((p: any, i: number) => (
              <div key={i} style={{ background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(16px)', border: '1px solid rgba(28,25,23,0.07)', borderRadius: 20, padding: 22, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
                <p style={{ fontSize: 12, color: '#FF6A39', fontWeight: 700, marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{p.question}</p>
                <p style={{ fontSize: 15, color: '#111827', lineHeight: 1.6, fontStyle: 'italic' }}>"{p.answer}"</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Celebratory Mutual Match Modal */}
      <MatchModal
        isOpen={showMatchModal}
        onClose={() => setShowMatchModal(false)}
        matchedProfile={profile}
        currentUserProfile={myProfile}
        matchId={matchId}
      />
    </div>
  );
}
