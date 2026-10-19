'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { fetchAppConfig } from '@/lib/config';
import toast from 'react-hot-toast';
import { Heart, Star, Shield, Users, Zap, CheckCircle, ArrowRight, Sparkles, MessageCircle, RefreshCw, MapPin, BookOpen, Mail, Lock, Eye, EyeOff, Download, Home, User, X } from 'lucide-react';
import { isNativeApp } from '@/lib/isNativeApp';
import BackgroundVideo from '@/components/BackgroundVideo';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion';
import ThemeColor from '@/components/ThemeColor';
import SpotlightCard from '@/components/SpotlightCard';
import MagneticButton from '@/components/MagneticButton';
import type { BookCfg } from '@/components/ui/books-showcase';
import FlipFadeText from '@/components/ui/flip-fade-text';

const BooksShowcase = dynamic(() => import('@/components/ui/books-showcase'), { ssr: false });

const ABOUT_BOOKS: BookCfg[] = [
  {
    id: 'cupid-manifesto',
    title: 'The Cupid Manifesto',
    author: 'Cupid Origin & Vision',
    year: '2026 Edition',
    stars: 5,
    desc: 'Built to eliminate swipe addiction, fake profile networks, and generic AI bots. Live human support admins manually audit and approve every single member profile before match browsing goes active.',
    spineBg: '#581C3F',
    spineInk: '#FFD700',
    backBg: '#3A1028',
    backInk: '255, 255, 255',
    spineFont: '700 24px Georgia',
    front: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#581C3F');
      grad.addColorStop(1, '#2D0A1E');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 215, 0, 0.4)';
      ctx.lineWidth = 8;
      ctx.strokeRect(36, 36, w - 72, h - 72);

      ctx.fillStyle = '#FF6A39';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CUPID ORIGIN', w / 2, h * 0.28);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 64px Georgia';
      ctx.fillText('The Cupid', w / 2, h * 0.45);
      ctx.fillText('Manifesto', w / 2, h * 0.55);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = 'italic 28px Georgia';
      ctx.fillText('Vol. I • Human Verified Dating', w / 2, h * 0.70);
    },
    chapters: [
      '100% Manual Human Admin Verification',
      'Zero Automatic Bot Accounts',
      'Anti-Swipe Addiction Philosophy',
      'Transparent Fees, No Auto-Billing',
      'Complete Privacy & Data Safety'
    ]
  },
  {
    id: 'matching-science',
    title: 'Rules of Genuine Love',
    author: 'Matchmaking Philosophy',
    year: '2026 Edition',
    stars: 5,
    desc: 'Matchmaking designed around depth. Comprehensive prompts, lifestyle alignment, verified star badges, and instant mutual chat channels unlocked as soon as two verified members like each other.',
    spineBg: '#FF6A39',
    spineInk: '#FFFFFF',
    backBg: '#D84E20',
    backInk: '255, 255, 255',
    spineFont: '700 24px Georgia',
    front: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#FF6A39');
      grad.addColorStop(1, '#C84015');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 8;
      ctx.strokeRect(36, 36, w - 72, h - 72);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('INTENT FIRST', w / 2, h * 0.28);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 60px Georgia';
      ctx.fillText('Rules of', w / 2, h * 0.45);
      ctx.fillText('Genuine Love', w / 2, h * 0.55);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.font = 'italic 28px Georgia';
      ctx.fillText('Vol. II • The Matching Science', w / 2, h * 0.70);
    },
    chapters: [
      'Detailed Lifestyle & Mindset Prompts',
      'High-Intent Single Filtering',
      'Instant Mutual Chat Unlocks',
      'Verified Campus & Career Badges',
      'Direct UPI Payment Transparency'
    ]
  },
  {
    id: 'real-bonds',
    title: 'Real Stories, Real Bonds',
    author: 'Cupid Community',
    year: '2026 Edition',
    stars: 5,
    desc: 'Cupid has successfully matched 6,200+ couples across 50+ premier colleges (IIT Delhi, VIT, LNMIIT, IGDTUW, JECRC, NIET, Sharda Uni) and major Indian cities, and counting!',
    spineBg: '#1C1917',
    spineInk: '#FF6A39',
    backBg: '#12100F',
    backInk: '255, 255, 255',
    spineFont: '700 24px Georgia',
    front: (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1C1917');
      grad.addColorStop(1, '#000000');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 106, 57, 0.5)';
      ctx.lineWidth = 8;
      ctx.strokeRect(36, 36, w - 72, h - 72);

      ctx.fillStyle = '#FF6A39';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('6,200+ COUPLES', w / 2, h * 0.28);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 60px Georgia';
      ctx.fillText('Real Stories,', w / 2, h * 0.45);
      ctx.fillText('Real Bonds', w / 2, h * 0.55);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = 'italic 28px Georgia';
      ctx.fillText('Vol. III • Community Impact', w / 2, h * 0.70);
    },
    chapters: [
      '6,200+ Verified Couple Matches',
      '50+ Premier Campus Networks',
      '100% Real Human Success Stories',
      'From Coffee Dates to Weddings',
      'Building India\'s Safest Intent Pool'
    ]
  }
];

const TESTIMONIALS = [
  { name: 'Kavya & Sid', city: 'Mumbai', text: 'Sach me Cupid baki apps se kaafi alag hai. Yahan koi fake profiles ya bots nahi milte. Verification process manual hai toh crowd bohot genuine hai. I met Sid here and we are so happy!', img: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=300&q=80' },
  { name: 'Rohan Joshi', city: 'Delhi', text: 'Pehle laga pay karna scam hoga, but screenshot upload kiya toh 15-20 min me profile live go gayi. Delhi me aisi serious matches pehle kabhi nahi dekhi. Ekdum paisa vasool!', img: 'https://images.unsplash.com/photo-1618018352910-72bdafdc52a6?w=300&q=80' },
  { name: 'Neha Sen', city: 'Bangalore', text: 'No bots, no ads. Ekdum clean Hinge-style experience. Verification fee filters out all time-wasters. Worth every rupee!', img: 'https://images.unsplash.com/photo-1607746882042-944635dfe10e?w=300&q=80' }
];

// Verified campus building structures on stable Unsplash CDN (no Wikimedia Commons redirects)
const CAMPUSES = [
  { name: 'IIT Delhi', code: 'IITD', img: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5c?w=400&q=80' }, // Library lawn
  { name: 'VIT Vellore', code: 'VIT', img: 'https://images.unsplash.com/photo-1562774053-701939374585?w=400&q=80' }, // Modern block
  { name: 'LNMIIT Jaipur', code: 'LNMIIT', img: 'https://images.unsplash.com/photo-1592280771190-3e2e4d571952?w=400&q=80' }, // Red brick block
  { name: 'IGDTUW Delhi', code: 'IGDTUW', img: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=400&q=80' }, // Classic brick tower
  { name: 'JECRC Jaipur', code: 'JECRC', img: 'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?w=400&q=80' }, // Courtyard bricks
  { name: 'NIET Noida', code: 'NIET', img: 'https://images.unsplash.com/photo-1527891751199-7225231a68dd?w=400&q=80' }, // Green glass block
  { name: 'Sharda Uni', code: 'SHARDA', img: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=400&q=80' } // Modern brick structure
];

interface Orbiter {
  id: number;
  college: typeof CAMPUSES[0];
  top: string;
  left: string;
  sizeClass: string;
  offset: number;
}

export default function LandingPage() {
  const router = useRouter();
  const [prices, setPrices] = useState({ malePrice: 99, femalePrice: 0 });
  const [logoClicks, setLogoClicks] = useState(0);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isAppMode, setIsAppMode] = useState(false);
  const [isNative, setIsNative] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [centerCollegeIdx, setCenterCollegeIdx] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const handleImageError = (url: string) => {
    setImageErrors(prev => ({ ...prev, [url]: true }));
  };

  const swipeTrackRef = useRef<HTMLDivElement>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const dragX = useMotionValue(0);
  const swipeFillWidth = useTransform(dragX, [0, 230], ['0%', '100%']);
  const textShimmerOpacity = useTransform(dragX, [0, 130], [1, 0]);

  // App mode sheet state: 'start' | 'login'
  const [appSheetState, setAppSheetState] = useState<'start' | 'login'>('start');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);

  const handleSwipeComplete = () => {
    setAppSheetState('login');
  };

  const handleAppLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail || !loginPassword) return;
    setLoginLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: loginPassword,
      });
      if (error) throw error;

      if (loginEmail === process.env.NEXT_PUBLIC_ADMIN_EMAIL) {
        router.push('/admin/dashboard');
        return;
      }

      const { data: profile } = await supabase.from('profiles').select('status, gender, payment_screenshot').eq('id', data.user.id).single();
      if (!profile) { router.push('/signup'); return; }
      if (profile.status === 'archived') {
        await supabase.auth.signOut();
        toast.error('This account has been deleted.');
        return;
      }
      if (profile.status === 'pending') {
        const isMale = (g: string) => {
          if (!g) return false;
          const lower = g.toLowerCase();
          return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
        };
        const config = await fetchAppConfig();
        const price = isMale(profile.gender) ? config.malePrice : config.femalePrice;
        if (price > 0 && !profile.payment_screenshot) {
          router.push('/payment');
          return;
        }
        router.push('/pending');
        return;
      }
      if (profile.status === 'rejected') { router.push('/pending'); return; }
      router.push('/browse');
    } catch (err: any) {
      toast.error(err.message || 'Login failed');
    } finally {
      setLoginLoading(false);
    }
  };

  // Randomly pick one of the proven Mixkit couple video URLs
  const [heroVideoUrl] = useState(() => {
    const VIDS = [
      'https://assets.mixkit.co/videos/preview/mixkit-romantic-couple-enjoying-the-sunset-41580-large.mp4',
      'https://assets.mixkit.co/videos/preview/mixkit-couple-in-love-walking-together-in-nature-41584-large.mp4',
      'https://assets.mixkit.co/videos/preview/mixkit-couple-holding-hands-walking-in-a-field-41595-large.mp4',
    ];
    return VIDS[Math.floor(Math.random() * VIDS.length)];
  });

  // Connection network state
  const [orbiters, setOrbiters] = useState<Orbiter[]>([]);
  const [showOrbiters, setShowOrbiters] = useState(false);
  const [showLines, setShowLines] = useState(false);
  const [cycleToken, setCycleToken] = useState(0);

  const handleLogoClick = () => {
    setLogoClicks(prev => {
      const next = prev + 1;
      if (next === 3) {
        router.push('/agent/login');
        return 0;
      }
      return next;
    });
  };

  useEffect(() => {
    if (logoClicks > 0) {
      const timer = setTimeout(() => {
        if (logoClicks === 2) {
          router.push('/admin');
        }
        setLogoClicks(0);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [logoClicks, router]);

  useEffect(() => {
    fetchAppConfig().then(setPrices);
  }, []);

  // Check if standalone PWA mode, native app, or mobile viewport width
  useEffect(() => {
    const checkAppMode = () => {
      const native = isNativeApp();
      setIsNative(native);

      const isStandalone =
        native ||
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true ||
        window.innerWidth < 768; // Enable on mobile screen widths
      setIsAppMode(isStandalone);
    };
    checkAppMode();
    window.addEventListener('resize', checkAppMode);
    
    // Capture browser install prompt
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler as EventListener);
    return () => {
      window.removeEventListener('resize', checkAppMode);
      window.removeEventListener('beforeinstallprompt', handler as EventListener);
    };
  }, []);

  // Auto-redirect if user is already logged in (like Cufy/Tinder - never ask logged-in user to login again)
  useEffect(() => {
    let mounted = true;
    const checkAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user || !mounted) {
          if (mounted) setCheckingAuth(false);
          return;
        }

        if (session.user.email === process.env.NEXT_PUBLIC_ADMIN_EMAIL) {
          router.replace('/admin/dashboard');
          return;
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('status')
          .eq('id', session.user.id)
          .maybeSingle();

        if (!mounted) return;

        if (profile?.status === 'approved') {
          router.replace('/browse');
        } else if (profile?.status === 'pending' || profile?.status === 'rejected') {
          router.replace('/pending');
        } else {
          setCheckingAuth(false);
        }
      } catch (err) {
        if (mounted) setCheckingAuth(false);
      }
    };

    checkAuth();
    return () => { mounted = false; };
  }, [router]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePos({
        x: (e.clientX / window.innerWidth - 0.5) * 30,
        y: (e.clientY / window.innerHeight - 0.5) * 30,
      });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Generate new positions and sizes for the 4 surrounding circles (orbiters)
  const generateNewOrbiters = (currentCenterIdx: number) => {
    const filteredCampuses = CAMPUSES.filter((_, idx) => idx !== currentCenterIdx);
    
    // Shuffle filtered list to pick 4 unique colleges
    const shuffled = [...filteredCampuses].sort(() => 0.5 - Math.random());
    const selectedColleges = shuffled.slice(0, 4);

    const sizes = [
      { cls: 'w-10 h-10', offset: 3.2 },
      { cls: 'w-12 h-12', offset: 3.8 },
      { cls: 'w-14 h-14', offset: 4.4 },
      { cls: 'w-16 h-16', offset: 5.0 }
    ];

    // Define random ranges within separate quadrants to prevent overlap
    const newOrbs: Orbiter[] = [
      // Quadrant 1: Top Left
      {
        id: Math.random(),
        college: selectedColleges[0],
        top: `${6 + Math.random() * 10}%`,
        left: `${6 + Math.random() * 10}%`,
        sizeClass: sizes[Math.floor(Math.random() * sizes.length)].cls,
        offset: sizes[Math.floor(Math.random() * sizes.length)].offset
      },
      // Quadrant 2: Top Right (corresponds to Bubble 3 in connections)
      {
        id: Math.random(),
        college: selectedColleges[1],
        top: `${6 + Math.random() * 10}%`,
        left: `${70 + Math.random() * 10}%`,
        sizeClass: sizes[Math.floor(Math.random() * sizes.length)].cls,
        offset: sizes[Math.floor(Math.random() * sizes.length)].offset
      },
      // Quadrant 3: Bottom Left (corresponds to Bubble 4 in connections)
      {
        id: Math.random(),
        college: selectedColleges[2],
        top: `${70 + Math.random() * 10}%`,
        left: `${6 + Math.random() * 10}%`,
        sizeClass: sizes[Math.floor(Math.random() * sizes.length)].cls,
        offset: sizes[Math.floor(Math.random() * sizes.length)].offset
      },
      // Quadrant 4: Bottom Right (corresponds to Bubble 2 in connections)
      {
        id: Math.random(),
        college: selectedColleges[3],
        top: `${70 + Math.random() * 10}%`,
        left: `${70 + Math.random() * 10}%`,
        sizeClass: sizes[Math.floor(Math.random() * sizes.length)].cls,
        offset: sizes[Math.floor(Math.random() * sizes.length)].offset
      }
    ];

    setOrbiters(newOrbs);
  };

  // Synchronized animation timeline loop
  useEffect(() => {
    if (!isAppMode) return;

    // Generate initial orbiters
    generateNewOrbiters(centerCollegeIdx);
    setShowOrbiters(true);

    // Timeline intervals
    const interval = setInterval(() => {
      // 1. Trigger retracting lines (takes 600ms)
      setShowLines(false);

      // 2. Once lines retract, shrink bubbles (takes 400ms)
      setTimeout(() => {
        setShowOrbiters(false);
      }, 600);

      // 3. Once fully shrunk, swap center college, choose new campuses & locations, then spawn
      setTimeout(() => {
        setCenterCollegeIdx(prev => {
          const nextIdx = (prev + 1) % CAMPUSES.length;
          generateNewOrbiters(nextIdx);
          return nextIdx;
        });
        setShowOrbiters(true);
        setCycleToken(t => t + 1);
      }, 1100);

    }, 4500);

    return () => clearInterval(interval);
  }, [isAppMode, centerCollegeIdx]);

  // Expand lines outward shortly after bubbles begin spawning
  useEffect(() => {
    if (!isAppMode || !showOrbiters) return;
    const timer = setTimeout(() => {
      setShowLines(true);
    }, 300);
    return () => clearTimeout(timer);
  }, [showOrbiters, isAppMode, cycleToken]);

  // Helper to calculate line destination coordinates pointing directly to the bubble's center
  const getCenterCoord = (posString: string, offset: number) => {
    const val = parseFloat(posString);
    return `${val + offset}%`;
  };

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal-active');
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

    const items = document.querySelectorAll('.reveal-on-scroll');
    items.forEach(el => observer.observe(el));

    return () => {
      items.forEach(el => observer.unobserve(el));
    };
  }, [isAppMode]);

  // Native Splash pulse screen while checking existing auth session
  if (checkingAuth && isAppMode) {
    return (
      <div 
        className="fixed inset-0 w-full h-full overflow-hidden select-none flex flex-col items-center justify-center"
        style={{
          background: 'radial-gradient(circle at 50% 28%, #FFA066 0%, #FF6A39 42%, #E36833 75%, #B8471D 100%)'
        }}
      >
        <ThemeColor color="#E36833" />
        <div className="relative flex flex-col items-center">
          <motion.div
            animate={{ scale: [1, 1.12, 1], opacity: [0.85, 1, 0.85] }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
            className="w-20 h-20 rounded-3xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center shadow-2xl"
          >
            <Heart size={40} className="text-white fill-white drop-shadow-md" />
          </motion.div>
          <motion.span 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="font-serif text-3xl font-black text-white mt-4 tracking-tight drop-shadow-sm"
          >
            Cupid
          </motion.span>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Mobile App View: Instantly visible on mobile (< 768px) and native app without waiting for hydration */}
      <div 
        className={isAppMode ? "fixed inset-0 w-full h-full h-[100vh] h-[100dvh] overflow-hidden select-none" : "block md:hidden fixed inset-0 w-full h-full h-[100vh] h-[100dvh] overflow-hidden select-none"}
        style={{
          background: 'radial-gradient(circle at 50% 28%, #FFA066 0%, #FF6A39 42%, #E36833 75%, #B8471D 100%)'
        }}
      >
        <ThemeColor color="#E36833" />

        {/* Full-screen optimized background photo (89KB WebP with instant high-priority decoding) */}
        <motion.img
          initial={{ scale: 1, filter: 'blur(0px)' }}
          animate={{
            scale: isNavigating ? 1.06 : 1,
            filter: isNavigating ? 'blur(8px)' : 'blur(0px)'
          }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          src="/signup.webp"
          alt="Cupid"
          fetchPriority="high"
          decoding="sync"
          className="absolute inset-0 w-full h-full object-cover object-top z-0"
        />

        {/* Smooth transition curtain when swiped */}
        <AnimatePresence>
          {isNavigating && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28 }}
              className="fixed inset-0 z-50 bg-gradient-to-t from-[#FCFBF7] via-[#FCFBF7]/90 to-transparent pointer-events-none"
            />
          )}
        </AnimatePresence>

        {/* Top Floating Back Button when in login sheet state */}
        <AnimatePresence>
          {appSheetState === 'login' && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={() => {
                setAppSheetState('start');
                dragX.set(0);
              }}
              className="fixed top-5 left-5 z-40 w-11 h-11 rounded-full bg-white/40 backdrop-blur-md border border-white/50 shadow-lg flex items-center justify-center text-[#581C3F] active:scale-90 transition-all duration-200"
              title="Go back"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </motion.button>
          )}
        </AnimatePresence>

        {/* Bottom sheet — compact, lower position so background photo is fully visible */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{
            y: isNavigating ? '120%' : 0,
            opacity: isNavigating ? 0 : 1,
            scale: isNavigating ? 0.95 : 1
          }}
          transition={{
            type: 'spring',
            stiffness: isNavigating ? 120 : 68,
            damping: isNavigating ? 24 : 17,
            delay: isNavigating ? 0 : 0.15
          }}
          className="absolute bottom-0 left-0 right-0 z-30 bg-white rounded-t-[36px] px-6 pt-3.5 pb-7 flex flex-col items-center"
          style={{ boxShadow: '0 -20px 60px rgba(0,0,0,0.22)' }}
        >
          <AnimatePresence mode="wait">
            {appSheetState === 'start' ? (
              <motion.div
                key="start-sheet"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                className="w-full flex flex-col items-center"
              >
                {/* Drag handle */}
                <div className="w-9 h-[4px] rounded-full bg-[#1C1917]/15 mx-auto mb-4" />

                {/* Bubbly Headline */}
                <h2
                  className="text-center leading-[1.12] mb-2 select-none"
                  style={{
                    fontFamily: "'Fredoka Variable', 'Fredoka', sans-serif",
                    fontSize: 'clamp(1.7rem, 7.6vw, 2.15rem)',
                    fontWeight: 700,
                    letterSpacing: '0.01em',
                    color: '#581C3F',
                  }}
                >
                  Your Perfect Match Is<br />
                  <span
                    className="inline-block mt-0.5"
                    style={{
                      background: 'linear-gradient(135deg, #FF6A39 0%, #FF8A5B 100%)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      filter: 'drop-shadow(0 3px 10px rgba(255,106,57,0.25))'
                    }}
                  >
                    One Swipe Away
                  </span>
                </h2>

                {/* Subtext */}
                <p
                  className="text-center text-xs sm:text-sm leading-relaxed mb-5 max-w-[310px]"
                  style={{ color: 'rgba(88,28,63,0.65)', fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                >
                  Discover genuine connections, meaningful chats, and exciting dating opportunities ahead
                </p>

                {/* Micro-Animated Swipe Track */}
                <div
                  ref={swipeTrackRef}
                  className="relative w-full h-[60px] rounded-full flex items-center px-[5px] overflow-hidden select-none"
                  style={{
                    background: 'linear-gradient(135deg, #FF6A39 0%, #E05325 100%)',
                    boxShadow: '0 12px 36px rgba(255,106,57,0.38), inset 0 1px 1px rgba(255,255,255,0.35)',
                    border: '1px solid rgba(255,255,255,0.25)'
                  }}
                >
                  <motion.div
                    className="absolute left-0 top-0 bottom-0 rounded-full pointer-events-none"
                    style={{
                      width: swipeFillWidth,
                      background: 'linear-gradient(90deg, #581C3F 0%, #7A2457 100%)',
                      boxShadow: '0 0 20px rgba(88,28,63,0.5)'
                    }}
                  />

                  <motion.div
                    style={{ opacity: textShimmerOpacity }}
                    className="absolute inset-0 flex items-center justify-center pointer-events-none gap-1.5"
                  >
                    <span className="font-black text-xs sm:text-sm tracking-widest uppercase text-white drop-shadow-sm">
                      Get Started
                    </span>
                    <motion.span
                      animate={{ x: [0, 4, 0] }}
                      transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }}
                      className="text-xs text-white/90 font-black"
                    >
                      ››
                    </motion.span>
                  </motion.div>

                  <motion.div
                    drag="x"
                    dragConstraints={{ left: 0, right: 230 }}
                    dragElastic={0.02}
                    dragMomentum={false}
                    onDragEnd={(_, info) => {
                      const tw = swipeTrackRef.current?.offsetWidth ?? 300;
                      if (info.offset.x > tw * 0.42) {
                        handleSwipeComplete();
                      }
                    }}
                    whileDrag={{ scale: 0.94 }}
                    className="relative z-10 flex-shrink-0 flex items-center justify-center rounded-full cursor-grab active:cursor-grabbing"
                    style={{
                      x: dragX,
                      width: 50,
                      height: 50,
                      background: 'linear-gradient(135deg, #FFFFFF 0%, #FFF5F0 100%)',
                      boxShadow: '0 4px 18px rgba(88,28,63,0.22), 0 0 10px rgba(255,255,255,0.8)'
                    }}
                  >
                    <motion.div
                      animate={{ scale: [1, 1.35, 1], opacity: [0.6, 0, 0.6] }}
                      transition={{ repeat: Infinity, duration: 1.8 }}
                      className="absolute -inset-1 rounded-full bg-white/40 blur-[2px] pointer-events-none"
                    />
                    <ArrowRight size={22} color="#FF6A39" strokeWidth={2.8} />
                  </motion.div>
                </div>

                <div className="mt-4 flex flex-col items-center gap-1 text-center">
                  <p className="text-xs font-semibold" style={{ color: 'rgba(28,25,23,0.6)' }}>
                    Already have an account?{' '}
                    <span onClick={() => setAppSheetState('login')} className="font-black hover:underline cursor-pointer" style={{ color: '#FF6A39' }}>Sign In</span>
                  </p>
                  <p className="text-[9px]" style={{ color: 'rgba(28,25,23,0.35)' }}>
                    By continuing you agree to our{' '}
                    <Link href="/terms" className="underline">Terms</Link>{' '}&amp;{' '}
                    <Link href="/privacy" className="underline">Privacy Policy</Link>
                  </p>

                  {!isNative && !isNativeApp() && (
                    <a
                      href="/cupid.apk"
                      download="Cupid.apk"
                      className="mt-3.5 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-black/5 hover:bg-black/10 text-xs font-black text-[#1C1917] transition active:scale-95"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993s-.4483.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993s-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5838 8.4116 13.854 8 12 8s-3.5838.4116-5.1368 1.1396L4.8409 5.6366a.416.416 0 00-.5676-.1521.416.416 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396"/>
                      </svg>
                      <span>Download Official Android App (.apk)</span>
                    </a>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="login-sheet"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
                className="w-full flex flex-col items-center"
              >
                {/* Drag handle */}
                <div className="w-9 h-[4px] rounded-full bg-[#1C1917]/15 mx-auto mb-3" />

                <h2 className="text-center text-2xl font-black text-[#581C3F] tracking-tight mb-1" style={{ fontFamily: "'Fredoka Variable', sans-serif" }}>
                  Welcome <span className="text-[#FF6A39]">Back</span>
                </h2>

                <p className="text-center text-xs text-[#581C3F]/70 mb-4 leading-relaxed max-w-[280px]">
                  Sign in to continue your journey and find new connections.
                </p>

                <form onSubmit={handleAppLoginSubmit} className="w-full space-y-3">
                  <div className="relative w-full">
                    <Mail size={18} className="text-[#581C3F]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={e => setLoginEmail(e.target.value)}
                      placeholder="Email address"
                      required
                      className="w-full pl-11 pr-4 py-3 bg-[#FAF7F5] border border-[#581C3F]/10 rounded-full text-xs font-semibold text-[#1C1917] placeholder:text-[#1C1917]/40 focus:outline-none focus:bg-white focus:border-[#FF6A39] transition"
                    />
                  </div>

                  <div className="relative w-full">
                    <Lock size={18} className="text-[#581C3F]/40 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={e => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      className="w-full pl-11 pr-12 py-3 bg-[#FAF7F5] border border-[#581C3F]/10 rounded-full text-xs font-semibold text-[#1C1917] placeholder:text-[#1C1917]/40 focus:outline-none focus:bg-white focus:border-[#FF6A39] transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass(!showLoginPass)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-[#581C3F]/40 hover:text-[#FF6A39] transition p-1"
                    >
                      {showLoginPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>

                  <div className="text-right w-full pr-2">
                    <span className="text-[10px] font-bold text-[#FF6A39] hover:underline cursor-pointer">
                      Forgot Password?
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full py-3.5 rounded-full text-white font-extrabold text-sm flex items-center justify-center gap-3 shadow-[0_10px_25px_rgba(255,106,57,0.35)] active:scale-95 transition-all duration-200"
                    style={{
                      background: 'linear-gradient(135deg, #FF6A39 0%, #E05325 100%)'
                    }}
                  >
                    <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center shadow-sm text-[#FF6A39]">
                      <ArrowRight size={15} strokeWidth={3} />
                    </div>
                    <span>{loginLoading ? 'Signing In...' : 'Sign In'}</span>
                  </button>
                </form>

                <p className="text-center text-xs font-medium text-[#1C1917]/60 mt-3.5">
                  Don't have an account?{' '}
                  <Link href="/signup" className="font-bold text-[#FF6A39] hover:underline">
                    Create Account
                  </Link>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

      </div>

      {/* Web Mode Render (Original Desktop-Optimized Website) */}
      <div className={isAppMode ? "hidden" : "hidden md:block min-h-screen mesh-gradient-bg text-[#1C1917] selection:bg-[#FF6A39] selection:text-white relative"}>
      <ThemeColor color="#FCFBF7" />
      
      
      {/* Premium Loading Intro Overlay */}
      <div className="intro-overlay bg-[#FCFBF7]">
        <div className="absolute top-[15%] left-[10%] w-[50vw] h-[50vw] rounded-full bg-gradient-to-tr from-[#FFEDD5] to-[#FED7AA] opacity-50 blur-[100px] animate-pulse pointer-events-none" style={{ animationDuration: '7s' }} />
        <div className="absolute bottom-[10%] right-[10%] w-[45vw] h-[45vw] rounded-full bg-gradient-to-tr from-[#FCE7F3] to-[#FBCFE8] opacity-40 blur-[110px] animate-pulse pointer-events-none" style={{ animationDuration: '9s' }} />
        <div className="relative z-10 flex items-center justify-center pb-10">
          <h1 className="font-serif text-7xl md:text-[11vw] font-black tracking-tighter flex gap-1 md:gap-4 select-none" style={{ lineHeight: 1.25 }}>
            {['C', 'u', 'p', 'i', 'd'].map((char, i) => (
              <span
                key={i}
                className="intro-letter"
                style={{ animationDelay: `${0.2 + i * 0.14}s` }}
              >
                {char}
              </span>
            ))}
          </h1>
        </div>
      </div>

      {/* Background orbs */}
      <div className="fixed top-[5%] left-[5%] animate-orb-1 pointer-events-none z-0 opacity-70">
        <div className="orb-purple" style={{ transform: `translate(${mousePos.x * -0.6}px, ${mousePos.y * -0.6}px)`, transition: 'transform 0.3s ease-out' }} />
      </div>
      <div className="fixed top-[2%] right-[10%] animate-orb-2 pointer-events-none z-0 opacity-60">
        <div className="orb-orange" style={{ transform: `translate(${mousePos.x * 0.5}px, ${mousePos.y * 0.5}px)`, transition: 'transform 0.3s ease-out' }} />
      </div>
      <div className="fixed top-[40%] left-[60%] animate-orb-3 pointer-events-none z-0 opacity-60">
        <div className="orb-pink" style={{ transform: `translate(${mousePos.x * 0.8}px, ${mousePos.y * 0.8}px)`, transition: 'transform 0.3s ease-out' }} />
      </div>
      <div className="fixed top-[45%] left-[0%] animate-orb-1 pointer-events-none z-0 opacity-50">
        <div className="orb-orange" style={{ transform: `translate(${mousePos.x * -0.4}px, ${mousePos.y * -0.4}px)`, transition: 'transform 0.3s ease-out' }} />
      </div>
      <div className="fixed bottom-[5%] right-[5%] animate-orb-2 pointer-events-none z-0 opacity-60">
        <div className="orb-purple" style={{ transform: `translate(${mousePos.x * -0.7}px, ${mousePos.y * -0.7}px)`, transition: 'transform 0.3s ease-out' }} />
      </div>
      <div className="fixed bottom-[10%] left-[20%] animate-orb-3 pointer-events-none z-0 opacity-50">
        <div className="orb-pink" style={{ transform: `translate(${mousePos.x * 0.6}px, ${mousePos.y * 0.6}px)`, transition: 'transform 0.3s ease-out' }} />
      </div>

      <div className="watermark-text select-none" style={{ transform: `translate(${mousePos.x * 0.3}px, ${mousePos.y * 0.3}px)`, transition: 'transform 0.25s ease-out' }}>
        e Swipe S
      </div>

      {/* Website Header */}
      <header className="sticky top-0 z-50 bg-white/60 backdrop-blur-md border-b border-[#1C1917]/5 shadow-[0_2px_20px_-5px_rgba(28,25,23,0.03)] transition-all hero-animate-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 h-24 flex items-center justify-between">
          <div onClick={handleLogoClick} className="flex items-center gap-2 sm:gap-3 cursor-pointer group" title="Double-click for Admin, Triple-click for Agent Access">
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-300">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="text-white sm:w-[22px] sm:h-[22px]">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </div>
            <span className="font-sans text-xl sm:text-2xl font-extrabold tracking-tight text-[#1C1917]">Cupid</span>
          </div>

          <nav className="hidden md:flex items-center gap-10">
            <a href="#about" className="text-sm font-bold text-[#1C1917]/70 hover:text-[#FF6A39] transition">About Us</a>
            <a href="#features" className="text-sm font-bold text-[#1C1917]/70 hover:text-[#FF6A39] transition">Features</a>
            <a href="#pricing" className="text-sm font-bold text-[#1C1917]/70 hover:text-[#FF6A39] transition">Pricing</a>
            <a href="#stories" className="text-sm font-bold text-[#1C1917]/70 hover:text-[#FF6A39] transition">Success Stories</a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-4">
            <a
              href="/cupid.apk"
              download="Cupid.apk"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-neutral-900 hover:bg-black text-white text-xs font-bold transition shadow-xs active:scale-95"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993s-.4483.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993s-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5838 8.4116 13.854 8 12 8s-3.5838.4116-5.1368 1.1396L4.8409 5.6366a.416.416 0 00-.5676-.1521.416.416 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396"/>
              </svg>
              <span>Download APK</span>
            </a>
            <Link href="/login" className="text-xs sm:text-sm font-bold text-[#1C1917]/80 hover:text-[#FF6A39] transition">
              Login
            </Link>
            <MagneticButton>
              <Link href="/signup" className="btn-premium-orange !px-3.5 !py-2.5 sm:!px-7 sm:!py-3.5 !gap-1.5 sm:!gap-2 text-xs sm:text-sm">
                <Heart size={14} fill="currentColor" className="sm:w-[15px] sm:h-[15px]" />
                <span className="hidden sm:inline">Find your match</span>
                <span className="inline sm:hidden">Find Match</span>
              </Link>
            </MagneticButton>
          </div>
        </div>
      </header>

      {/* Website Original Hero Layout */}
      <section className="pt-10 pb-28 px-4 md:px-12 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10 hero-animate-2">
        
        {/* Left Side: Mock Hinge Profile of Priya */}
        <div className="lg:col-span-5 flex justify-center relative hero-animate-3">
          <div className="iphone-mockup card-animate">
            <div className="dynamic-island" />
            <div className="iphone-screen">
              
              <div className="flex justify-between items-center mt-3 px-2 mb-4">
                <span className="text-[11px] font-black text-gray-700">9:41</span>
                <div className="flex items-center gap-1 text-gray-700">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9-4.03-9-9-9zm0 15c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6z"/>
                  </svg>
                  <span className="text-[9px] font-bold">5G</span>
                </div>
              </div>

              <div className="text-left px-2 mb-3">
                <h3 className="text-2xl font-extrabold text-[#1C1917] tracking-tight">
                  Hello, Priya
                </h3>
              </div>

              <div className="flex-1 overflow-y-auto pr-0.5 space-y-4 pb-20 scrollbar-none relative">
                
                {/* Card 1: Photo & Basics */}
                <div className="relative h-[330px] rounded-[30px] overflow-hidden shadow-lg flex flex-col justify-end p-4 bg-cover bg-top group" style={{ backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0) 30%, rgba(0,0,0,0.85) 100%), url('https://images.unsplash.com/photo-1621184455862-c163dfb30e0f?w=600&q=80')" }}>
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20">
                    <button className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white font-bold text-sm hover:bg-white/30 transition">
                      ←
                    </button>
                    <button className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white font-bold text-sm hover:bg-white/30 transition">
                      •••
                    </button>
                  </div>

                  <div className="text-left text-white space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h4 className="font-serif text-2xl font-black tracking-tight">
                        Priya, <span className="font-light">24</span>
                      </h4>
                      <span className="w-4 h-4 rounded-full bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center text-[8px] text-white shadow-sm font-bold">✓</span>
                    </div>
                    <p className="text-[10px] text-white/70 font-bold uppercase tracking-wider">UX Designer • Bengaluru</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="micro-tag">Carnatic Music</span>
                      <span className="micro-tag">Explorer</span>
                    </div>
                  </div>
                </div>

                {/* Card 2: Prompt */}
                <div className="p-5 rounded-[26px] bg-white/70 border border-[#FF6A39]/10 shadow-sm text-left space-y-2">
                  <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider font-sans">My simple pleasures...</p>
                  <p className="font-serif text-base font-extrabold text-[#1C1917] leading-snug">
                    "Chai over coffee, Bollywood over Netflix, and yes — I will judge your playlist immediately."
                  </p>
                </div>

                {/* Card 3: Lifestyle pills */}
                <div className="p-4 rounded-[26px] bg-white/50 border border-[#1C1917]/5 shadow-sm text-left space-y-3">
                  <h5 className="text-[10px] font-extrabold text-[#1C1917]/40 uppercase tracking-widest">About Priya</h5>
                  <div className="flex flex-wrap gap-1.5">
                    {['5\'4"', 'IIM Graduate', 'Socially', 'Non-smoker', 'Cancer'].map((tag) => (
                      <span key={tag} className="px-3 py-1.5 rounded-xl bg-white border border-[#1C1917]/5 text-[11px] font-bold text-[#1C1917]/70 shadow-sm">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Card 4: Second Prompt */}
                <div className="p-5 rounded-[26px] bg-white/70 border border-[#FF6A39]/10 shadow-sm text-left space-y-2">
                  <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-wider font-sans">A random fact I love...</p>
                  <p className="font-serif text-base font-extrabold text-[#1C1917] leading-snug">
                    "Otters hold hands while sleeping so they don't drift apart. I'm looking for that kind of teamwork."
                  </p>
                </div>

              </div>

              {/* Floating Buttons */}
              <div className="absolute bottom-5 left-4 right-4 flex justify-center gap-4 z-30 pointer-events-auto">
                <button className="w-12 h-12 rounded-full bg-white border border-[#1C1917]/5 shadow-lg flex items-center justify-center text-[#1C1917]/40 hover:text-red-500 hover:scale-110 active:scale-95 transition-all duration-300">
                  <X size={18} />
                </button>
                <button className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] shadow-lg shadow-[#FF6A39]/20 flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-all duration-300">
                  <Heart size={20} fill="currentColor" />
                </button>
              </div>

              {/* Bottom Nav */}
              <div className="flex justify-around items-center pt-3 text-gray-500 border-t border-gray-100/10 mt-2">
                <span className="text-[#FF6A39]"><Home size={15} /></span>
                <span className="text-gray-400"><MessageCircle size={15} /></span>
                <span className="text-gray-400"><Heart size={15} /></span>
                <span className="text-gray-400"><User size={15} /></span>
              </div>

            </div>
          </div>
        </div>

        {/* Right Side: Original Model Image & Copy */}
        <div className="lg:col-span-7 space-y-8 text-left relative flex flex-col justify-center min-h-[650px] hero-animate-4">
          <div className="relative w-full h-[500px] md:h-[650px] flex items-end justify-center select-none z-20">
            <img 
              src="/transparent_smiling_girl_hero.png" 
              alt="Cupid Premium Member" 
              className="absolute bottom-0 h-[110%] object-contain object-bottom hover:scale-[1.02] transition-transform duration-[1.2s] z-20 pointer-events-none"
            />
            <div className="glass-card absolute bottom-4 left-4 right-4 md:left-8 md:right-8 p-6 rounded-3xl z-30 shadow-2xl border border-white/40">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => <Star key={i} size={12} className="fill-[#FF6A39] text-[#FF6A39]" />)}
                </div>
                <span className="text-[10px] font-bold text-[#FF6A39] uppercase tracking-widest">Cupid Verified</span>
              </div>
              <h3 className="font-serif text-base md:text-lg font-extrabold text-gray-900 leading-tight">
                "Verified profiles keep the dating environment safe and genuine."
              </h3>
              <p className="text-xs text-gray-555 mt-1">Meera, 23 matched with Sid, 25</p>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-serif text-3xl md:text-5xl font-bold leading-tight">
              Dating should feel <br />
              authentic, not automated.
            </h2>
            <p className="text-base text-gray-550 max-w-lg leading-relaxed">
              Ditch the generic AI bots. Cupid brings back manual human verification with an elegant UI tailored for serious matches.
            </p>
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link href="/signup" className="btn-premium-orange !px-7 !py-3.5 text-sm font-bold flex items-center gap-2">
                <Heart size={16} fill="currentColor" />
                <span>Find Your Match</span>
              </Link>
              <a
                href="/cupid.apk"
                download="Cupid.apk"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#1C1917] hover:bg-black text-white text-sm font-black transition shadow-md active:scale-95"
              >
                <Download size={16} />
                <span>Download Android APK</span>
              </a>
            </div>
          </div>
        </div>

      </section>

      {/* About Us 3D Books Showcase Section */}
      <section id="about" className="py-24 border-t border-[#1C1917]/5 relative z-10 bg-[#FCFBF7]/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          
          <div className="text-center max-w-3xl mx-auto mb-10 reveal-up reveal-on-scroll">
            <span className="px-4 py-1.5 rounded-full text-xs font-black bg-[#FF6A39]/10 text-[#FF6A39] uppercase tracking-widest inline-flex items-center gap-2 mb-4">
              <BookOpen size={14} /> Our Story & Philosophy
            </span>
            <h2 className="font-serif text-4xl md:text-5xl font-bold text-[#1C1917] mb-2">
              The Story Behind Cupid
            </h2>
            
            {/* FlipFadeText 3D Text Animation */}
            <div className="my-2">
              <FlipFadeText 
                words={[
                  "6200+ COUPLES MATCHED",
                  "50+ PREMIER CAMPUSES",
                  "100% HUMAN VERIFIED",
                  "ZERO BOT PROFILES",
                  "HIGH INTENT SINGLES"
                ]}
                interval={2800}
                className="min-h-[60px]"
                textClassName="text-xl md:text-2xl font-black text-[#FF6A39] tracking-wider"
              />
            </div>

            <p className="text-sm text-gray-550 mt-2 leading-relaxed max-w-2xl mx-auto">
              Click any book below to open and explore our origin, matchmaking science, and 6,200+ verified couple success stories.
            </p>
          </div>

          <div className="w-full h-[680px] rounded-[40px] overflow-hidden border border-[#1C1917]/10 shadow-2xl relative bg-[#1C1917] reveal-up reveal-on-scroll">
            <BooksShowcase 
              books={ABOUT_BOOKS}
              heroTitle="CUPID STORY"
              navTitle="Click a book to open & explore"
              showNav={true}
              showDetailPanel={true}
              showCarousel={true}
              themeColors={{
                navy: '#1C1917',
                pink: '#FF6A39',
                cream: '#FCFBF7',
                lav: '#E2D9F3',
                peri: '#FF6A39',
                bgLight: '#1C1917',
                bgDark: '#1C1917',
                foregroundLight: '#FFFFFF',
                foregroundDark: '#FFFFFF'
              }}
            />
          </div>

        </div>
      </section>

      {/* Visual Gallery Showcase Section */}
      <section className="py-24 border-t border-[#1C1917]/5 relative z-10 overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          
          <div className="text-center max-w-2xl mx-auto mb-16 reveal-up reveal-on-scroll">
            <p className="text-xs font-bold text-[#FF6A39] uppercase tracking-widest mb-3">Designed for Intent</p>
            <h2 className="font-serif text-4xl md:text-5xl font-bold">
              Real dates. Real chemistry.
            </h2>
            <p className="text-sm text-gray-555 mt-3">
              No endless swiping. Cupid members are here for genuine chemistry and in-person connections.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {[
              {
                url: 'https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?w=900&q=85',
                title: 'Coffee dates that turn into forever',
                tag: 'Simple Pleasures',
                span: 'lg:col-span-5'
              },
              {
                url: 'https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?w=900&q=85',
                title: 'Weekend walks & long conversations',
                tag: 'Lifestyle',
                span: 'lg:col-span-7'
              },
              {
                url: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=900&q=85',
                title: 'Sunsets that feel like the beginning',
                tag: 'Romance',
                span: 'lg:col-span-7'
              },
              {
                url: 'https://images.unsplash.com/photo-1474552226712-ac0f0961a954?w=900&q=85',
                title: 'Memories made on a whim',
                tag: 'Love Language',
                span: 'lg:col-span-5'
              }
            ].map((item, idx) => (
              <div
                key={idx}
                className={`group relative h-[520px] rounded-[36px] overflow-hidden border border-[#1C1917]/10 shadow-lg reveal-up reveal-on-scroll ${item.span}`}
                style={{ transitionDelay: `${idx * 0.15}s` }}
              >
                <img
                  src={item.url}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-[1.5s]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/90 via-[#1C1917]/30 to-transparent" />
                <div className="absolute inset-0 p-8 flex flex-col justify-end text-left">
                  <span className="px-3 py-1 self-start rounded-full bg-white/20 backdrop-blur-md text-[10px] font-bold text-white uppercase tracking-widest mb-3">
                    {item.tag}
                  </span>
                  <h4 className="font-serif text-2xl font-bold text-white leading-snug group-hover:text-[#FF6A39] transition-colors duration-300">
                    {item.title}
                  </h4>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* Core Features */}
      <section id="features" className="py-24 border-t border-[#1C1917]/5 bg-transparent relative z-10">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          
          <div className="text-center max-w-2xl mx-auto mb-20 reveal-up reveal-on-scroll">
            <p className="text-xs font-bold text-[#FF6A39] uppercase tracking-widest mb-3">Core Features</p>
            <h2 className="font-serif text-4xl md:text-5xl font-bold">
              Built for genuine connection.
            </h2>
            <p className="text-sm text-gray-555 mt-3">
              We replaced swipe addiction with transparent value.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: Shield, title: 'Human Admin Approval', desc: 'No automatic verification logs. A live support admin reviews your payment screenshot and profile coordinates to declare your account active.' },
              { icon: Users, title: 'High Intent Singles Only', desc: 'The verification fee filters out time-wasters, spammers, and fake profile networks, assuring you browse high-quality intent pools.' },
              { icon: Zap, title: 'Instant Mutual Chat', desc: 'Zero lockouts. Get instant message channels unlocked directly as soon as two verified members like each other.' }
            ].map((col, idx) => (
              <SpotlightCard 
                key={idx} 
                className="p-8 flex flex-col justify-between group hover:border-[#FF6A39]/40 reveal-up reveal-on-scroll"
                style={{ transitionDelay: `${idx * 0.15}s` }}
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-[#FF6A39]/10 flex items-center justify-center mb-6 group-hover:scale-110 transition duration-300">
                    <col.icon size={22} className="text-[#FF6A39]" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-2">{col.title}</h3>
                  <p className="text-xs text-gray-555 leading-relaxed">{col.desc}</p>
                </div>
              </SpotlightCard>
            ))}
          </div>

        </div>
      </section>

      {/* Success Stories */}
      <section id="stories" className="py-24 max-w-7xl mx-auto px-6 md:px-12 relative z-10">
        <div className="text-center max-w-2xl mx-auto mb-20 reveal-up reveal-on-scroll">
          <p className="text-xs font-bold text-[#FF6A39] uppercase tracking-widest mb-3">Happy Couples</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold">
            Real Stories, Real Love.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {TESTIMONIALS.map((t, idx) => (
            <SpotlightCard 
              key={idx} 
              className="p-8 flex flex-col justify-between hover:border-[#FF6A39]/40 reveal-up reveal-on-scroll"
              style={{ transitionDelay: `${idx * 0.15}s` }}
            >
              <div>
                <div className="flex gap-0.5 mb-4">
                  {[...Array(5)].map((_, i) => <Star key={i} size={14} className="fill-[#FF6A39] text-[#FF6A39]" />)}
                </div>
                <p className="text-xs text-gray-650 italic leading-relaxed mb-6">
                  "{t.text}"
                </p>
              </div>
              <div className="flex items-center gap-4 pt-4 border-t border-[#1C1917]/5">
                <img src={t.img} alt="" className="w-10 h-10 rounded-full object-cover border border-[#FF6A39]/25 shadow-sm filter blur-[2.5px] hover:blur-none transition-all duration-300 cursor-pointer" title="Hover to unblur DP" />
                <div>
                  <h5 className="text-xs font-black text-gray-900">{t.name}</h5>
                  <p className="text-[10px] text-gray-400">{t.city}</p>
                </div>
              </div>
            </SpotlightCard>
          ))}
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24 px-6 md:px-12 max-w-4xl mx-auto relative z-10">
        <div className="text-center mb-12 reveal-up reveal-on-scroll">
          <p className="text-xs font-bold text-[#FF6A39] uppercase tracking-widest mb-3">Subscription Plans</p>
          <h2 className="font-serif text-4xl md:text-5xl font-bold">
            Simple, Transparent Entry.
          </h2>
        </div>

        <div className="p-10 md:p-14 rounded-[40px] glass-card text-center shadow-2xl max-w-xl mx-auto reveal-scale reveal-on-scroll">
          <span className="px-4 py-1.5 rounded-full text-[10px] font-black bg-[#FF6A39]/5 text-[#FF6A39] uppercase tracking-wider mb-6 inline-block">
            Verified Access Options
          </span>

          <div className="mb-8 max-w-sm mx-auto text-left flex flex-col gap-3">
            <div className="flex justify-between items-center pb-3 border-b border-gray-100">
              <span className="text-sm font-extrabold text-gray-500">Girls:</span>
              <span className="font-serif text-2xl font-black text-[#FF6A39]">FREE</span>
            </div>
            
            <div className="text-sm font-extrabold text-gray-550 mb-1 pt-2">Boys Verification Plans:</div>
            
            <div className="flex justify-between items-center py-2.5 px-4 rounded-2xl bg-gray-50/50 border border-gray-100">
              <span className="text-xs font-extrabold text-gray-600">1 Day Access</span>
              <span className="font-serif text-base font-black text-gray-800">₹49</span>
            </div>
            <div className="flex justify-between items-center py-2.5 px-4 rounded-2xl bg-[#FF6A39]/5 border border-[#FF6A39]/10">
              <span className="text-xs font-extrabold text-gray-700">7 Days Access (1 Week)</span>
              <span className="font-serif text-base font-black text-[#FF6A39]">₹99</span>
            </div>
            <div className="flex justify-between items-center py-2.5 px-4 rounded-2xl bg-gray-50/50 border border-gray-100">
              <span className="text-xs font-extrabold text-gray-600">15 Days Access</span>
              <span className="font-serif text-base font-black text-gray-800">₹149</span>
            </div>
            <div className="flex justify-between items-center py-2.5 px-4 rounded-2xl bg-gray-50/50 border border-gray-100">
              <span className="text-xs font-extrabold text-gray-600">30 Days (1 Month)</span>
              <span className="font-serif text-base font-black text-gray-800">₹249</span>
            </div>
          </div>

          <p className="text-xs text-gray-550 mt-2 mb-8 leading-relaxed">
            Covers personal onboarding checks, profile verification, and high-speed photo bucket hosting. No recurring auto-billing.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left max-w-sm mx-auto mb-8 text-xs font-bold text-gray-650">
            {['Complete Prompts', 'Dynamic Matching', 'Verified Star Badge', 'Direct Admin Verification'].map((f, i) => (
              <div key={i} className="flex items-center gap-2">
                <CheckCircle size={14} className="text-[#FF6A39]" />
                <span>{f}</span>
              </div>
            ))}
          </div>

          <Link href="/signup" className="btn-premium-orange w-full py-4 text-sm font-bold flex items-center justify-center gap-2 rounded-full">
            Register & Pay Verification Fee
          </Link>

          <p className="text-[11px] text-gray-450 mt-4 leading-relaxed">
            Pay UPI = <code className="text-[#FF6A39] font-mono font-bold">aditya.378@superyes</code> and snap receipt to upload.{prices.femalePrice === 0 ? ' Girls register completely free!' : ''}
          </p>
        </div>
      </section>

      {/* Website Footer */}
      <footer className="py-16 border-t border-gray-100 bg-[#FCFBF7] relative z-10">
        <div className="max-w-7xl mx-auto px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </div>
            <span className="font-sans text-xl font-extrabold text-[#1C1917]">Cupid</span>
          </div>

          <p className="text-xs text-gray-400">
            © 2026 Cupid Dating Inc. Crafted with absolute premium Dribbble and agency animations.
          </p>

          <div className="flex gap-8 text-xs font-bold text-gray-500">
            <a href="#about" className="hover:text-[#FF6A39] transition">About Us</a>
            <Link href="/login" className="hover:text-[#FF6A39] transition">Login</Link>
            <Link href="/signup" className="hover:text-[#FF6A39] transition">Register</Link>
            <Link href="/admin" className="hover:text-[#FF6A39] transition">Admin Dashboard</Link>
          </div>
        </div>
      </footer>

      </div>
    </>
  );
}
