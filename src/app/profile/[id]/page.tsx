'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { supabase } from '@/lib/supabase';
import { AppShell, ScreenScroll, ScreenFooter } from '@/components/AppShell';

const MatchModal = dynamic(() => import('@/components/MatchModal'), { ssr: false });
import {
  MapPin,
  Briefcase,
  GraduationCap,
  ArrowLeft,
  MessageCircle,
  ShieldCheck,
  Wine,
  Cigarette,
  Utensils,
  Coffee,
  Ruler,
  Compass,
  Sun,
  Flame,
} from 'lucide-react';
import VoicePromptPlayer from '@/components/VoicePromptPlayer';
import { ProfileDetailSkeleton } from '@/components/AppSkeletons';
import SmoothImage from '@/components/SmoothImage';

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
    const prompt = p?.prompts?.find((x: any) => x.question === '_metadata_hidden_fields');
    if (!prompt) return true;
    try {
      const hiddenFields = JSON.parse(prompt.answer);
      return !hiddenFields.includes(key);
    } catch {
      return true;
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) {
        router.push('/login');
        return;
      }

      setMyId(user.id);
      setIsAdmin(false);

      const [{ data: meData }, { data: pData }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('profiles').select('*').eq('id', profileId).single(),
      ]);
      if (!active) return;
      setMyProfile(meData);
      setProfile(pData);

      if (user.id) {
        const [{ data: like }, { data: match }] = await Promise.all([
          supabase
            .from('likes')
            .select('id')
            .eq('from_user_id', user.id)
            .eq('to_user_id', profileId)
            .maybeSingle(),
          supabase
            .from('matches')
            .select('id')
            .or(`and(user1_id.eq.${user.id},user2_id.eq.${profileId}),and(user1_id.eq.${profileId},user2_id.eq.${user.id})`)
            .maybeSingle(),
        ]);
        if (!active) return;
        setAlreadyLiked(!!like);
        if (match) {
          setIsMatch(true);
          setMatchId(match.id);
        }
      }
    };
    init();
    return () => {
      active = false;
    };
  }, [profileId, router]);

  const handleLike = async () => {
    if (alreadyLiked || !profile) return;
    await supabase.from('likes').insert({ from_user_id: myId, to_user_id: profile.id });
    setAlreadyLiked(true);

    const { data: mutual } = await supabase
      .from('likes')
      .select('id')
      .eq('from_user_id', profile.id)
      .eq('to_user_id', myId);

    if (mutual && mutual.length > 0) {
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
        }),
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
        }),
      }).catch(() => {});
    }
  };

  if (!profile) {
    return <ProfileDetailSkeleton />;
  }

  const photos = profile.photos || [];
  const firstName = profile.full_name?.split(' ')[0] || 'Profile';
  const regularPrompts = profile.prompts?.filter((p: any) => p.answer && !p.question.startsWith('_metadata_')) || [];
  const voiceUrl = profile.prompts?.find((pr: any) => pr.question === '_metadata_voice_url')?.answer;
  const voiceQ = profile.prompts?.find((pr: any) => pr.question === '_metadata_voice_prompt')?.answer || 'Voice prompt';
  const voiceDur = profile.prompts?.find((pr: any) => pr.question === '_metadata_voice_duration')?.answer || '0:15';
  const isVerified = profile.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true';

  // Lifestyle traits with rich modern icons
  const lifestyleTraits = [
    profile.looking_for && shouldShow(profile, 'looking_for')
      ? { label: `Looking for: ${profile.looking_for}`, icon: <Compass size={13} color="#FF6A39" /> }
      : null,
    profile.occupation && shouldShow(profile, 'occupation')
      ? { label: profile.occupation, icon: <Briefcase size={13} color="#FF6A39" /> }
      : null,
    profile.education && shouldShow(profile, 'education')
      ? { label: profile.education, icon: <GraduationCap size={13} color="#FF6A39" /> }
      : null,
    profile.prompts?.find((pr: any) => pr.question === '_metadata_college')?.answer && shouldShow(profile, 'college')
      ? { label: profile.prompts.find((pr: any) => pr.question === '_metadata_college').answer, icon: <GraduationCap size={13} color="#FF6A39" /> }
      : null,
    profile.height && shouldShow(profile, 'height')
      ? { label: `${profile.height} cm`, icon: <Ruler size={13} color="#FF6A39" /> }
      : null,
    profile.prompts?.find((pr: any) => pr.question === '_metadata_love_language')?.answer && shouldShow(profile, 'love_language')
      ? { label: `Love Language: ${profile.prompts.find((pr: any) => pr.question === '_metadata_love_language').answer}`, icon: <MessageCircle size={13} color="#FF6A39" /> }
      : null,
    profile.prompts?.find((pr: any) => pr.question === '_metadata_ideal_date')?.answer && shouldShow(profile, 'ideal_date')
      ? { label: `Ideal Date: ${profile.prompts.find((pr: any) => pr.question === '_metadata_ideal_date').answer}`, icon: <Coffee size={13} color="#FF6A39" /> }
      : null,
    profile.drinking && shouldShow(profile, 'drinking')
      ? { label: `Drinks: ${profile.drinking}`, icon: <Wine size={13} color="#FF6A39" /> }
      : null,
    profile.smoking && shouldShow(profile, 'smoking')
      ? { label: `Smokes: ${profile.smoking}`, icon: <Cigarette size={13} color="#FF6A39" /> }
      : null,
    profile.diet && shouldShow(profile, 'diet')
      ? { label: profile.diet, icon: <Utensils size={13} color="#FF6A39" /> }
      : null,
    profile.zodiac && shouldShow(profile, 'zodiac')
      ? { label: profile.zodiac, icon: <Sun size={13} color="#FF6A39" /> }
      : null,
    profile.religion && shouldShow(profile, 'religion')
      ? { label: profile.religion, icon: <Compass size={13} color="#FF6A39" /> }
      : null,
    profile.prompts?.find((pr: any) => pr.question === '_metadata_weekend_rhythm')?.answer && shouldShow(profile, 'weekend_rhythm')
      ? { label: `Weekends: ${profile.prompts.find((pr: any) => pr.question === '_metadata_weekend_rhythm').answer}`, icon: <Sun size={13} color="#FF6A39" /> }
      : null,
  ].filter(Boolean) as { label: string; icon: React.ReactNode }[];

  return (
    <AppShell style={{
      backgroundColor: '#FAF7F2',
      position: 'relative',
      fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      color: '#181716',
    }}>
      {/* ── Bespoke AI-Generated Wallpaper Background Texture ── */}
      <div style={{
        position: 'fixed',
        inset: 0,
        backgroundImage: "url('/cupid-chat-bg.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        opacity: 0.38,
        pointerEvents: 'none',
        zIndex: 0,
      }} />

      {/* ── Soft Ambient Glows ── */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: '20%',
        width: 320,
        height: 320,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255, 106, 57, 0.12) 0%, transparent 70%)',
        filter: 'blur(40px)',
        pointerEvents: 'none',
        zIndex: 0,
      }} />

      {/* ── Top Floating Navigation Header ── */}
      <header style={{
        flex: '0 0 auto',
        position: 'relative',
        zIndex: 50,
        padding: '12px 18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'rgba(250, 247, 242, 0.94)',
        borderBottom: '1px solid rgba(28, 25, 23, 0.06)',
      }}>
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          aria-label="Back"
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            background: '#FFFFFF',
            border: '1px solid rgba(28, 25, 23, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 2px 10px rgba(0, 0, 0, 0.04)',
            color: '#181716',
            transition: 'transform 0.15s ease',
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.06)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          <ArrowLeft size={20} strokeWidth={2.4} />
        </button>

        {/* Center Title */}
        <div style={{ textAlign: 'center' }}>
          <h1 style={{
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            fontSize: 16,
            fontWeight: 800,
            color: '#181716',
            margin: 0,
            letterSpacing: '-0.02em',
          }}>
            {profile.full_name}
          </h1>
          {isMatch ? (
            <span style={{ fontSize: 11, color: '#FF6A39', fontWeight: 700, letterSpacing: '0.01em' }}>
              Connected Match
            </span>
          ) : (
            <span style={{ fontSize: 11, color: '#78716C', fontWeight: 600 }}>
              Profile
            </span>
          )}
        </div>

        {/* Right Action */}
        {isMatch ? (
          <button
            onClick={() => router.push(`/chat/${matchId}`)}
            title="Open Chat"
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #FF5A36 0%, #FF7A50 100%)',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(255, 90, 54, 0.35)',
              color: '#FFFFFF',
              transition: 'transform 0.15s ease',
            }}
            onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.06)'}
            onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
          >
            <MessageCircle size={18} />
          </button>
        ) : (
          <div style={{ width: 40 }} />
        )}
      </header>

      {/* ── Main Profile Feed ── */}
      <ScreenScroll>
      <main style={{
        position: 'relative',
        zIndex: 1,
        maxWidth: 480,
        margin: '0 auto',
        padding: '16px 16px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}>
        {/* 1. HERO COVER PHOTO CARD */}
        {photos.length > 0 && (
          <div style={{
            position: 'relative',
            aspectRatio: '3 / 4',
            borderRadius: 28,
            overflow: 'hidden',
            boxShadow: '0 16px 40px -10px rgba(0, 0, 0, 0.12)',
            background: '#EFE9E1',
          }}>
            <SmoothImage
              src={photos[imgIdx]}
              alt={profile.full_name}
              loading="eager"
              fetchPriority="high"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />

            {/* Tap areas to navigate left/right */}
            {photos.length > 1 && (
              <>
                <div
                  onClick={() => setImgIdx(prev => (prev === 0 ? photos.length - 1 : prev - 1))}
                  style={{ position: 'absolute', top: 0, left: 0, width: '40%', height: '75%', zIndex: 15, cursor: 'pointer' }}
                />
                <div
                  onClick={() => setImgIdx(prev => (prev === photos.length - 1 ? 0 : prev + 1))}
                  style={{ position: 'absolute', top: 0, right: 0, width: '40%', height: '75%', zIndex: 15, cursor: 'pointer' }}
                />
              </>
            )}

            {/* Top Story Dots */}
            {photos.length > 1 && (
              <div style={{
                position: 'absolute',
                top: 12,
                left: 14,
                right: 14,
                display: 'flex',
                gap: 5,
                zIndex: 20,
              }}>
                {photos.map((_: any, i: number) => (
                  <button
                    key={i}
                    onClick={() => setImgIdx(i)}
                    aria-label={`Photo ${i + 1}`}
                    style={{
                      flex: 1,
                      height: 4,
                      borderRadius: 2,
                      background: i === imgIdx ? '#FFFFFF' : 'rgba(255, 255, 255, 0.38)',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      transition: 'background 0.25s ease',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                    }}
                  />
                ))}
              </div>
            )}

            {/* Elite Badge if present */}
            {profile.elite_score > 0 && (
              <div style={{
                position: 'absolute',
                top: photos.length > 1 ? 26 : 14,
                left: 14,
                zIndex: 20,
                background: 'linear-gradient(135deg, #FF6A39 0%, #D946EF 100%)',
                color: 'white',
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 10.5,
                fontWeight: 850,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                boxShadow: '0 4px 14px rgba(255, 106, 57, 0.4)',
                letterSpacing: '0.02em',
              }}>
                <Flame size={12} className="fill-white" />
                <span>Elite Member</span>
              </div>
            )}

            {/* Bottom Gradient Fade */}
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'linear-gradient(to top, rgba(0, 0, 0, 0.88) 0%, rgba(0, 0, 0, 0.42) 38%, transparent 70%)',
              pointerEvents: 'none',
              zIndex: 10,
            }} />

            {/* Bottom Name & Meta Overlay */}
            <div style={{
              position: 'absolute',
              bottom: 18,
              left: 18,
              right: 18,
              zIndex: 20,
              color: '#FFFFFF',
              pointerEvents: 'none',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <h2 style={{
                  fontFamily: '"Plus Jakarta Sans", sans-serif',
                  fontSize: 28,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  margin: 0,
                  letterSpacing: '-0.03em',
                  textShadow: '0 2px 10px rgba(0,0,0,0.4)',
                }}>
                  {profile.full_name}{shouldShow(profile, 'age') && profile.age ? `, ${profile.age}` : ''}
                </h2>
                {isVerified && (
                  <ShieldCheck size={22} color="#10B981" fill="#D1FAE5" style={{ flexShrink: 0 }} />
                )}
              </div>

              {/* Subtitle Pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {profile.city && shouldShow(profile, 'city') && (
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: 'rgba(0, 0, 0, 0.45)',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                    padding: '4px 10px',
                    borderRadius: 999,
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 650,
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                  }}>
                    <MapPin size={11} color="#FF6A39" />
                    <span>{profile.city}</span>
                  </span>
                )}
                {profile.occupation && shouldShow(profile, 'occupation') && (
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    background: 'rgba(0, 0, 0, 0.45)',
                    backdropFilter: 'blur(8px)',
                    WebkitBackdropFilter: 'blur(8px)',
                    padding: '4px 10px',
                    borderRadius: 999,
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 650,
                    border: '1px solid rgba(255, 255, 255, 0.16)',
                  }}>
                    <Briefcase size={11} color="#FF6A39" />
                    <span>{profile.occupation}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 1.5 DATING INTENTIONS (LOOKING FOR) EDITORIAL CARD */}
        {profile.looking_for && shouldShow(profile, 'looking_for') && (
          <div style={{
            background: 'linear-gradient(135deg, #FFFFFF 0%, #FFF8F5 100%)',
            borderRadius: 22,
            padding: '16px 20px',
            border: '1.5px solid rgba(255, 106, 57, 0.2)',
            boxShadow: '0 4px 18px rgba(255, 106, 57, 0.06)',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}>
            <div style={{
              width: 42,
              height: 42,
              borderRadius: 14,
              background: 'linear-gradient(135deg, #FF5A36 0%, #FF7A50 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(255, 90, 54, 0.25)',
              color: '#FFFFFF',
            }}>
              <Compass size={20} color="#FFFFFF" strokeWidth={2.4} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{
                fontSize: 11,
                fontWeight: 850,
                color: '#FF6A39',
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                display: 'block',
                marginBottom: 2,
              }}>
                Looking For
              </span>
              <p style={{
                fontSize: 14.5,
                fontWeight: 750,
                color: '#181716',
                margin: 0,
                lineHeight: 1.35,
              }}>
                {profile.looking_for}
              </p>
            </div>
          </div>
        )}

        {/* 2. VOICE PROMPT (IF AVAILABLE) */}
        {voiceUrl && (
          <div style={{
            background: '#FFFFFF',
            borderRadius: 24,
            padding: 16,
            border: '1px solid rgba(28, 25, 23, 0.08)',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.03)',
          }}>
            <VoicePromptPlayer audioUrl={voiceUrl} promptQuestion={voiceQ} duration={voiceDur} />
          </div>
        )}

        {/* 3. HINGE-STYLE PROMPT 1 (SIGNATURE DATING APP EDITORIAL CARD) */}
        {regularPrompts[0] && (
          <div style={{
            background: '#FFFFFF',
            borderRadius: 24,
            padding: '24px 22px 26px',
            border: '1px solid rgba(28, 25, 23, 0.08)',
            boxShadow: '0 6px 24px -2px rgba(0, 0, 0, 0.04)',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 11,
              fontWeight: 850,
              color: '#FF6A39',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: 10,
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#FF6A39', display: 'inline-block', flexShrink: 0 }} />
              <span>{regularPrompts[0].question}</span>
            </div>
            <p style={{
              fontFamily: '"Playfair Display", Georgia, serif',
              fontSize: 21,
              fontWeight: 600,
              color: '#181716',
              lineHeight: 1.45,
              margin: 0,
              letterSpacing: '-0.01em',
              fontStyle: 'italic',
            }}>
              "{regularPrompts[0].answer}"
            </p>
          </div>
        )}

        {/* 4. ABOUT ME CARD */}
        {profile.bio && shouldShow(profile, 'bio') && (
          <div style={{
            background: '#FFFFFF',
            borderRadius: 24,
            padding: '24px 22px',
            border: '1px solid rgba(28, 25, 23, 0.08)',
            boxShadow: '0 6px 24px -2px rgba(0, 0, 0, 0.04)',
          }}>
            <h4 style={{
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontSize: 11,
              fontWeight: 850,
              color: '#FF6A39',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              margin: '0 0 10px 0',
            }}>
              About Me
            </h4>
            <p style={{
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontSize: 15.5,
              lineHeight: 1.65,
              color: '#292524',
              margin: 0,
              fontWeight: 500,
            }}>
              {profile.bio}
            </p>
          </div>
        )}

        {/* 5. LIFESTYLE & THE BASICS PILL GRID (CHIC DATING APP PILLS) */}
        {lifestyleTraits.length > 0 && (
          <div style={{
            background: '#FFFFFF',
            borderRadius: 24,
            padding: '22px 20px',
            border: '1px solid rgba(28, 25, 23, 0.08)',
            boxShadow: '0 6px 24px -2px rgba(0, 0, 0, 0.04)',
          }}>
            <h4 style={{
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontSize: 11,
              fontWeight: 850,
              color: '#FF6A39',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              margin: '0 0 14px 0',
            }}>
              The Basics & Lifestyle
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {lifestyleTraits.map((t, i) => (
                <div
                  key={i}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    background: '#FDFCF9',
                    border: '1px solid rgba(28, 25, 23, 0.08)',
                    borderRadius: 999,
                    padding: '7px 14px',
                    fontSize: 12.5,
                    fontWeight: 650,
                    color: '#374151',
                    boxShadow: '0 1px 4px rgba(0, 0, 0, 0.02)',
                  }}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. SECOND PHOTO IN FEED (HINGE STYLE) */}
        {photos[1] && (
          <div style={{
            position: 'relative',
            aspectRatio: '4 / 5',
            borderRadius: 26,
            overflow: 'hidden',
            boxShadow: '0 12px 32px -8px rgba(0, 0, 0, 0.1)',
            background: '#EFE9E1',
          }}>
            <SmoothImage
              src={photos[1]}
              alt={profile.full_name}
              loading="lazy"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
        )}

        {/* 7. HINGE-STYLE PROMPT 2 */}
        {regularPrompts[1] && (
          <div style={{
            background: '#FFFFFF',
            borderRadius: 24,
            padding: '24px 22px 26px',
            border: '1px solid rgba(28, 25, 23, 0.08)',
            boxShadow: '0 6px 24px -2px rgba(0, 0, 0, 0.04)',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 11,
              fontWeight: 850,
              color: '#FF6A39',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: 10,
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#FF6A39', display: 'inline-block', flexShrink: 0 }} />
              <span>{regularPrompts[1].question}</span>
            </div>
            <p style={{
              fontFamily: '"Playfair Display", Georgia, serif',
              fontSize: 21,
              fontWeight: 600,
              color: '#181716',
              lineHeight: 1.45,
              margin: 0,
              letterSpacing: '-0.01em',
              fontStyle: 'italic',
            }}>
              "{regularPrompts[1].answer}"
            </p>
          </div>
        )}

        {/* 8. THIRD PHOTO IN FEED (IF AVAILABLE) */}
        {photos[2] && (
          <div style={{
            position: 'relative',
            aspectRatio: '4 / 5',
            borderRadius: 26,
            overflow: 'hidden',
            boxShadow: '0 12px 32px -8px rgba(0, 0, 0, 0.1)',
            background: '#EFE9E1',
          }}>
            <SmoothImage
              src={photos[2]}
              alt={profile.full_name}
              loading="lazy"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
        )}

        {/* 9. PROMPT 3 */}
        {regularPrompts[2] && (
          <div style={{
            background: '#FFFFFF',
            borderRadius: 24,
            padding: '24px 22px 26px',
            border: '1px solid rgba(28, 25, 23, 0.08)',
            boxShadow: '0 6px 24px -2px rgba(0, 0, 0, 0.04)',
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              fontSize: 11,
              fontWeight: 850,
              color: '#FF6A39',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: 10,
            }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#FF6A39', display: 'inline-block', flexShrink: 0 }} />
              <span>{regularPrompts[2].question}</span>
            </div>
            <p style={{
              fontFamily: '"Playfair Display", Georgia, serif',
              fontSize: 21,
              fontWeight: 600,
              color: '#181716',
              lineHeight: 1.45,
              margin: 0,
              letterSpacing: '-0.01em',
              fontStyle: 'italic',
            }}>
              "{regularPrompts[2].answer}"
            </p>
          </div>
        )}

        {/* 10. REMAINING PHOTOS (4, 5, etc.) */}
        {photos.slice(3).map((photoUrl: string, idx: number) => (
          <div
            key={idx}
            style={{
              position: 'relative',
              aspectRatio: '4 / 5',
              borderRadius: 26,
              overflow: 'hidden',
              boxShadow: '0 12px 32px -8px rgba(0, 0, 0, 0.1)',
              background: '#EFE9E1',
            }}
          >
            <SmoothImage
              src={photoUrl}
              alt={profile.full_name}
              loading="lazy"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          </div>
        ))}

        {/* 11. INTERESTS TAG CLOUD */}
        {profile.interests?.length > 0 && shouldShow(profile, 'interests') && (
          <div style={{
            background: '#FFFFFF',
            borderRadius: 24,
            padding: '22px 20px',
            border: '1px solid rgba(28, 25, 23, 0.08)',
            boxShadow: '0 6px 24px -2px rgba(0, 0, 0, 0.04)',
          }}>
            <h4 style={{
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontSize: 11,
              fontWeight: 850,
              color: '#FF6A39',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              margin: '0 0 14px 0',
            }}>
              Passions & Interests
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {profile.interests.map((interest: string) => (
                <span
                  key={interest}
                  style={{
                    background: 'rgba(255, 106, 57, 0.08)',
                    border: '1px solid rgba(255, 106, 57, 0.18)',
                    borderRadius: 999,
                    padding: '7px 15px',
                    fontSize: 13,
                    color: '#E03522',
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                  }}
                >
                  {interest}
                </span>
              ))}
            </div>
          </div>
        )}
      </main>
      </ScreenScroll>

      {/* ── Flex Bottom Action Bar (never position:fixed overlapping content) ── */}
      {!isAdmin && myId !== profileId && (
        <ScreenFooter style={{
          position: 'relative',
          zIndex: 40,
          width: '100%',
          maxWidth: 480,
          margin: '0 auto',
          background: 'rgba(250, 247, 242, 0.94)',
          borderTop: '1px solid rgba(28, 25, 23, 0.06)',
        }}>
          {isMatch ? (
            <button
              onClick={() => router.push(`/chat/${matchId}`)}
              style={{
                width: '100%',
                height: 52,
                borderRadius: 26,
                background: 'linear-gradient(135deg, #FF5A36 0%, #FF7A50 100%)',
                border: 'none',
                color: '#FFFFFF',
                fontFamily: '"Plus Jakarta Sans", sans-serif',
                fontSize: 15.5,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 8px 26px rgba(255, 90, 54, 0.42)',
                cursor: 'pointer',
                transition: 'transform 0.15s ease, box-shadow 0.15s ease',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'scale(1.02)';
                e.currentTarget.style.boxShadow = '0 10px 30px rgba(255, 90, 54, 0.5)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = '0 8px 26px rgba(255, 90, 54, 0.42)';
              }}
            >
              <MessageCircle size={20} />
              <span>Chat with {firstName}</span>
            </button>
          ) : (
            <button
              onClick={handleLike}
              disabled={alreadyLiked}
              style={{
                width: '100%',
                height: 52,
                borderRadius: 26,
                background: alreadyLiked
                  ? '#10B981'
                  : 'linear-gradient(135deg, #FF5A36 0%, #FF7A50 100%)',
                border: 'none',
                color: '#FFFFFF',
                fontFamily: '"Plus Jakarta Sans", sans-serif',
                fontSize: 15.5,
                fontWeight: 800,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: alreadyLiked
                  ? '0 8px 26px rgba(16, 185, 129, 0.35)'
                  : '0 8px 26px rgba(255, 90, 54, 0.42)',
                cursor: alreadyLiked ? 'default' : 'pointer',
                transition: 'transform 0.15s ease',
              }}
              onMouseEnter={e => {
                if (!alreadyLiked) e.currentTarget.style.transform = 'scale(1.02)';
              }}
              onMouseLeave={e => {
                if (!alreadyLiked) e.currentTarget.style.transform = 'scale(1)';
              }}
            >
              <Flame size={20} fill={alreadyLiked ? '#FFFFFF' : 'none'} color="#FFFFFF" />
              <span>{alreadyLiked ? 'Profile Liked!' : `Send Like to ${firstName}`}</span>
            </button>
          )}
        </ScreenFooter>
      )}

      {/* Celebratory Mutual Match Modal */}
      <MatchModal
        isOpen={showMatchModal}
        onClose={() => setShowMatchModal(false)}
        matchedProfile={profile}
        currentUserProfile={myProfile}
        matchId={matchId}
      />
    </AppShell>
  );
}
