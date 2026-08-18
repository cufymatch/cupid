'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { fetchAppConfig } from '@/lib/config';
import { Heart, Star, Shield, Users, Zap, CheckCircle, ArrowRight, Sparkles, MessageCircle, RefreshCw, MapPin } from 'lucide-react';
import BackgroundVideo from '@/components/BackgroundVideo';
import { motion, AnimatePresence } from 'framer-motion';

const TESTIMONIALS = [
  { name: 'Kavya & Sid', city: 'Mumbai', text: 'Sach me Cupid baki apps se kaafi alag hai. Yahan koi fake profiles ya bots nahi milte. Verification process manual hai toh crowd bohot genuine hai. I met Sid here and we are so happy! 🧡', img: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=300&q=80' },
  { name: 'Rohan Joshi', city: 'Delhi', text: 'Pehle laga pay karna scam hoga, but screenshot upload kiya toh 15-20 min me profile live go gayi. Delhi me aisi serious matches pehle kabhi nahi dekhi. Ekdum paisa vasool! 👍', img: 'https://images.unsplash.com/photo-1618018352910-72bdafdc52a6?w=300&q=80' },
  { name: 'Neha Sen', city: 'Bangalore', text: 'No bots, no ads. Ekdum clean Hinge-style experience. Verification fee filters out all time-wasters. Worth every rupee! 💯', img: 'https://images.unsplash.com/photo-1607746882042-944635dfe10e?w=300&q=80' }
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
  const [centerCollegeIdx, setCenterCollegeIdx] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const handleImageError = (url: string) => {
    setImageErrors(prev => ({ ...prev, [url]: true }));
  };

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

  // Check if standalone PWA mode or mobile viewport width
  useEffect(() => {
    const checkAppMode = () => {
      const isStandalone =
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

  // Conditional Render: App Mode Welcome Screen (No scroll, SaaS level network web constellation)
  if (isAppMode) {
    return (
      <div className="fixed inset-0 w-full h-[100dvh] overflow-hidden flex flex-col justify-between p-6 bg-[#FCFBF7] select-none text-[#1C1917]">
        {/* Soft, blended couple video background */}
        <BackgroundVideo />

        {/* Header - Brand Icon & Logo */}
        <header className="relative z-10 w-full flex items-center justify-center pt-2">
          <div onClick={handleLogoClick} className="flex items-center gap-2 group cursor-pointer">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] flex items-center justify-center shadow-md">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="text-white">
                <path d="M12 2a4 4 0 0 0-4 4 4 4 0 0 0 .15 1.09A4 4 0 0 0 3 10a4 4 0 0 0 0 4 4 4 0 0 0 5.15 2.91A4 4 0 0 0 12 22a4 4 0 0 0 4-4 4 4 0 0 0-.15-1.09A4 4 0 0 0 21 14a4 4 0 0 0 0-4 4 4 0 0 0-5.15-2.91A4 4 0 0 0 12 2zM12 9.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>
              </svg>
            </div>
            <span className="font-sans text-lg font-black tracking-tight">Cupid</span>
          </div>
        </header>

        {/* Dynamic Campus Network Connections Grid */}
        <div className="relative z-10 flex-1 min-h-0 w-full flex flex-col justify-center items-center py-6">
          
          {/* Drifting Love Particles in background */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {[...Array(4)].map((_, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 60, x: 0 }}
                animate={{ 
                  opacity: [0, 0.4, 0], 
                  y: -100, 
                  x: [0, (i % 2 === 0 ? 30 : -30), 0] 
                }}
                transition={{ 
                  duration: 5 + i, 
                  repeat: Infinity, 
                  delay: i * 1.8, 
                  ease: "easeInOut" 
                }}
                className="absolute"
                style={{
                  top: '55%',
                  left: `${25 + i * 18}%`,
                  transform: 'translate(-50%, -50%)'
                }}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="text-[#FF6A39]/30">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>
                </svg>
              </motion.div>
            ))}
          </div>

          <div className="relative w-64 h-64 flex items-center justify-center">
            
            {/* SVG Network Lines drawing connections from center to bubbles */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
              <defs>
                <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FF6A39" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#581C3F" stopOpacity="0.15" />
                </linearGradient>
              </defs>
              
              {/* SaaS level Network Web animation */}
              {showOrbiters && orbiters.length === 4 && (
                <>
                  {/* Radial spokes to drifting node hubs */}
                  <motion.line x1="50%" y1="50%" x2="35%" y2="30%" stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />
                  <motion.line x1="50%" y1="50%" x2="65%" y2="30%" stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />
                  <motion.line x1="50%" y1="50%" x2="35%" y2="70%" stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />
                  <motion.line x1="50%" y1="50%" x2="65%" y2="70%" stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />

                  {/* Intermediary hubs connecting to college bubbles */}
                  <motion.line x1="35%" y1="30%" x2={getCenterCoord(orbiters[0].left, orbiters[0].offset)} y2={getCenterCoord(orbiters[0].top, orbiters[0].offset)} stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />
                  <motion.line x1="65%" y1="30%" x2={getCenterCoord(orbiters[1].left, orbiters[1].offset)} y2={getCenterCoord(orbiters[1].top, orbiters[1].offset)} stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />
                  <motion.line x1="35%" y1="70%" x2={getCenterCoord(orbiters[2].left, orbiters[2].offset)} y2={getCenterCoord(orbiters[2].top, orbiters[2].offset)} stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />
                  <motion.line x1="65%" y1="70%" x2={getCenterCoord(orbiters[3].left, orbiters[3].offset)} y2={getCenterCoord(orbiters[3].top, orbiters[3].offset)} stroke="url(#lineGrad)" strokeWidth="1.5" initial={{ pathLength: 0 }} animate={{ pathLength: showLines ? 1 : 0 }} transition={{ duration: 0.6 }} />

                  {/* Bubble to Bubble outer connection perimeter grid (mesh) */}
                  <motion.line
                    x1={getCenterCoord(orbiters[0].left, orbiters[0].offset)}
                    y1={getCenterCoord(orbiters[0].top, orbiters[0].offset)}
                    x2={getCenterCoord(orbiters[1].left, orbiters[1].offset)}
                    y2={getCenterCoord(orbiters[1].top, orbiters[1].offset)}
                    stroke="url(#lineGrad)" strokeWidth="1.2" strokeDasharray="5, 5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: showLines ? 1 : 0, strokeDashoffset: showLines ? [0, -20] : 0 }}
                    transition={{ pathLength: { duration: 0.7 }, strokeDashoffset: { duration: 2, repeat: Infinity, ease: "linear" } }}
                  />
                  <motion.line
                    x1={getCenterCoord(orbiters[1].left, orbiters[1].offset)}
                    y1={getCenterCoord(orbiters[1].top, orbiters[1].offset)}
                    x2={getCenterCoord(orbiters[3].left, orbiters[3].offset)}
                    y2={getCenterCoord(orbiters[3].top, orbiters[3].offset)}
                    stroke="url(#lineGrad)" strokeWidth="1.2" strokeDasharray="5, 5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: showLines ? 1 : 0, strokeDashoffset: showLines ? [0, -20] : 0 }}
                    transition={{ pathLength: { duration: 0.7 }, strokeDashoffset: { duration: 2, repeat: Infinity, ease: "linear" } }}
                  />
                  <motion.line
                    x1={getCenterCoord(orbiters[3].left, orbiters[3].offset)}
                    y1={getCenterCoord(orbiters[3].top, orbiters[3].offset)}
                    x2={getCenterCoord(orbiters[2].left, orbiters[2].offset)}
                    y2={getCenterCoord(orbiters[2].top, orbiters[2].offset)}
                    stroke="url(#lineGrad)" strokeWidth="1.2" strokeDasharray="5, 5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: showLines ? 1 : 0, strokeDashoffset: showLines ? [0, -20] : 0 }}
                    transition={{ pathLength: { duration: 0.7 }, strokeDashoffset: { duration: 2, repeat: Infinity, ease: "linear" } }}
                  />
                  <motion.line
                    x1={getCenterCoord(orbiters[2].left, orbiters[2].offset)}
                    y1={getCenterCoord(orbiters[2].top, orbiters[2].offset)}
                    x2={getCenterCoord(orbiters[0].left, orbiters[0].offset)}
                    y2={getCenterCoord(orbiters[0].top, orbiters[0].offset)}
                    stroke="url(#lineGrad)" strokeWidth="1.2" strokeDasharray="5, 5"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: showLines ? 1 : 0, strokeDashoffset: showLines ? [0, -20] : 0 }}
                    transition={{ pathLength: { duration: 0.7 }, strokeDashoffset: { duration: 2, repeat: Infinity, ease: "linear" } }}
                  />
                </>
              )}
            </svg>

            {/* Drifting Constellation Node Hubs (Tiny orange glowing points) */}
            {showOrbiters && (
              <>
                <motion.div animate={{ x: [0, 6, -6, 0], y: [0, -6, 6, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="absolute w-1.5 h-1.5 rounded-full bg-[#FF6A39] shadow-[0_0_8px_#FF6A39] z-10" style={{ top: '30%', left: '35%' }} />
                <motion.div animate={{ x: [0, -5, 5, 0], y: [0, 5, -5, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }} className="absolute w-1.5 h-1.5 rounded-full bg-[#FF6A39] shadow-[0_0_8px_#FF6A39] z-10" style={{ top: '30%', left: '65%' }} />
                <motion.div animate={{ x: [0, 8, -8, 0], y: [0, -4, 4, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} className="absolute w-1.5 h-1.5 rounded-full bg-[#FF6A39] shadow-[0_0_8px_#FF6A39] z-10" style={{ top: '70%', left: '35%' }} />
                <motion.div animate={{ x: [0, -6, 6, 0], y: [0, 8, -8, 0] }} transition={{ duration: 3.5, repeat: Infinity, ease: "easeInOut" }} className="absolute w-1.5 h-1.5 rounded-full bg-[#FF6A39] shadow-[0_0_8px_#FF6A39] z-10" style={{ top: '70%', left: '65%' }} />
              </>
            )}

            {/* Background glowing circle pulse */}
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#FF6A39] to-[#581C3F] opacity-10 blur-xl animate-pulse" />

            {/* Central Circle - Cycling Colleges */}
            <div className="w-36 h-36 rounded-full border-4 border-white shadow-2xl overflow-hidden relative z-10 bg-white flex items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={centerCollegeIdx}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.1 }}
                  transition={{ duration: 0.5, ease: "easeInOut" }}
                  className="w-full h-full relative"
                >
                  {imageErrors[CAMPUSES[centerCollegeIdx].img] ? (
                    <div className="w-full h-full bg-gradient-to-tr from-[#FF6A39] to-[#581C3F] flex flex-col items-center justify-center text-white pb-3.5">
                      <span className="font-serif text-3xl font-extrabold tracking-tight drop-shadow-md">
                        {CAMPUSES[centerCollegeIdx].code}
                      </span>
                    </div>
                  ) : (
                    <img
                      src={CAMPUSES[centerCollegeIdx].img}
                      className="w-full h-full object-cover"
                      alt=""
                      onError={() => handleImageError(CAMPUSES[centerCollegeIdx].img)}
                      referrerPolicy="no-referrer"
                    />
                  )}
                  {/* Subtle bottom gradient shadow overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent flex flex-col justify-end pb-3.5 text-center">
                    <span className="font-sans text-sm font-black tracking-wider text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
                      {CAMPUSES[centerCollegeIdx].code}
                    </span>
                    <span className="text-[7px] font-bold text-white/90 uppercase tracking-widest px-2 mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.5)]">
                      {CAMPUSES[centerCollegeIdx].name}
                    </span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Render 4 Spawning / Shrinking Outer Campus Bubbles */}
            <AnimatePresence>
              {showOrbiters && orbiters.map((orb) => (
                <motion.div
                  key={orb.id}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0 }}
                  transition={{ duration: 0.45, ease: "easeInOut" }}
                  className={`absolute rounded-full border-2 border-white shadow-lg overflow-hidden bg-white z-20 ${orb.sizeClass}`}
                  style={{ top: orb.top, left: orb.left }}
                >
                  <div className="w-full h-full relative">
                    {imageErrors[orb.college.img] ? (
                      <div className="w-full h-full bg-gradient-to-tr from-[#FF6A39] to-[#581C3F] flex items-center justify-center text-white">
                        <span className="font-sans text-xs font-black tracking-widest uppercase drop-shadow-md">
                          {orb.college.code}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={orb.college.img}
                        className="w-full h-full object-cover"
                        alt=""
                        onError={() => handleImageError(orb.college.img)}
                        referrerPolicy="no-referrer"
                      />
                    )}
                    {/* Subtle bottom shadow overlay with tiny initials code badge */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end justify-center pb-1 text-center">
                      <span className="font-sans text-[7.5px] font-black text-white tracking-widest uppercase drop-shadow-md">
                        {orb.college.code}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

          </div>
        </div>

        {/* Minimalist Heading Tagline */}
        <div className="relative z-10 w-full text-center px-6 mb-2">
          <h1 className="font-serif text-3xl font-extrabold tracking-tight text-[#1C1917] leading-tight">
            Find Your Spark.
          </h1>
          <p className="text-[11px] font-bold text-[#FF6A39] uppercase tracking-widest mt-2.5">
            Campus Matchmaking • Verified Chemistry
          </p>
        </div>

        {/* Funky Interactive Badges Row */}
        <div className="relative z-10 w-full flex justify-center gap-2 px-4 mb-6">
          <span className="px-3.5 py-1.5 rounded-full bg-white/70 border border-[#FF6A39]/10 text-[9px] font-extrabold text-[#1C1917]/70 shadow-sm flex items-center gap-1.5">
            <Heart size={10} className="text-[#FF6A39] fill-[#FF6A39]" />
            High Intent
          </span>
          <span className="px-3.5 py-1.5 rounded-full bg-white/70 border border-[#FF6A39]/10 text-[9px] font-extrabold text-[#1C1917]/70 shadow-sm flex items-center gap-1.5">
            <Shield size={10} className="text-[#FF6A39] fill-[#FF6A39]" />
            100% Verified
          </span>
          <span className="px-3.5 py-1.5 rounded-full bg-white/70 border border-[#FF6A39]/10 text-[9px] font-extrabold text-[#1C1917]/70 shadow-sm flex items-center gap-1.5">
            <Users size={10} className="text-[#FF6A39] fill-[#FF6A39]" />
            No Bots
          </span>
        </div>

        {/* CTA Buttons */}
        <div className="relative z-10 w-full max-w-xs mx-auto flex flex-col gap-3 px-4 mb-3">
          <Link href="/login" className="w-full py-4 text-center font-bold text-white bg-gradient-to-r from-[#FF7E53] to-[#FF5A26] rounded-full text-sm shadow-lg shadow-[#FF6A39]/20 hover:scale-[1.02] active:scale-98 transition-all duration-300">
            Log in
          </Link>
          <Link href="/signup" className="w-full py-4 text-center font-bold text-[#1C1917] bg-white/40 backdrop-blur-md border border-[#1C1917]/10 rounded-full text-sm hover:bg-white/60 active:scale-98 transition-all duration-300">
            Sign up
          </Link>
        </div>

        {/* Footer Policy Consent */}
        <p className="relative z-10 text-[8px] font-medium text-[#1C1917]/35 text-center px-6 pb-2">
          By signing up you agree to Cupid's{' '}
          <Link href="/terms" className="underline hover:text-[#FF6A39]">Terms & Conditions Guideline</Link>{' '}
          and our{' '}
          <Link href="/privacy" className="underline hover:text-[#FF6A39]">Privacy Policy</Link>
        </p>

      </div>
    );
  }

  // Web Mode Render (Original Desktop-Optimized Website)
  return (
    <div className="min-h-screen mesh-gradient-bg text-[#1C1917] selection:bg-[#FF6A39] selection:text-white relative">
      
      {/* PWA Install Banner */}
      {!bannerDismissed && (
        <div style={{
          position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)',
          zIndex: 9999, width: 'calc(100% - 32px)', maxWidth: 520,
          background: 'linear-gradient(135deg, #581C3F, #FF6A39)',
          borderRadius: 20, padding: '14px 18px',
          display: 'flex', items: 'center', gap: 14,
          boxShadow: '0 16px 50px rgba(255,106,57,0.45)',
          animation: 'bannerSlideUp 0.5s cubic-bezier(0.16,1,0.3,1) both',
        }}>
          <style>{`@keyframes bannerSlideUp{from{opacity:0;transform:translate(-50%,40px)}to{opacity:1;transform:translate(-50%,0)}}`}</style>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Heart size={22} color="white" fill="white" />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 14, fontWeight: 700, color: 'white', margin: 0 }}>Get the Cupid App</p>
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', margin: '2px 0 0' }}>Smoother experience • Instant notifications</p>
          </div>
          {installPrompt ? (
            <button
              onClick={async () => {
                if (!installPrompt) return;
                installPrompt.prompt();
                const { outcome } = await installPrompt.userChoice;
                if (outcome === 'accepted') setBannerDismissed(true);
                setInstallPrompt(null);
              }}
              style={{ background: 'white', color: '#FF6A39', border: 'none', borderRadius: 12, padding: '8px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Install
            </button>
          ) : (
            <button
              onClick={() => router.push('/login')}
              style={{ background: 'white', color: '#FF6A39', border: 'none', borderRadius: 12, padding: '8px 16px', fontWeight: 700, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              Open App
            </button>
          )}
          <button
            onClick={() => setBannerDismissed(true)}
            style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'white', fontSize: 16, flexShrink: 0 }}
          >
            ✕
          </button>
        </div>
      )}
      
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
            <a href="#features" className="text-sm font-bold text-[#1C1917]/70 hover:text-[#FF6A39] transition">Features</a>
            <a href="#pricing" className="text-sm font-bold text-[#1C1917]/70 hover:text-[#FF6A39] transition">Pricing</a>
            <a href="#stories" className="text-sm font-bold text-[#1C1917]/70 hover:text-[#FF6A39] transition">Success Stories</a>
          </nav>

          <div className="flex items-center gap-2.5 sm:gap-4">
            <Link href="/login" className="text-xs sm:text-sm font-bold text-[#1C1917]/80 hover:text-[#FF6A39] transition">
              Login
            </Link>
            <Link href="/signup" className="btn-premium-orange !px-3.5 !py-2.5 sm:!px-7 sm:!py-3.5 !gap-1.5 sm:!gap-2 text-xs sm:text-sm">
              <Heart size={14} fill="currentColor" className="sm:w-[15px] sm:h-[15px]" />
              <span className="hidden sm:inline">Find your match</span>
              <span className="inline sm:hidden">Find Match</span>
            </Link>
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
                  Hello, Priya 👋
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
                      <span className="micro-tag">🎵 Carnatic Music</span>
                      <span className="micro-tag">✈️ Explorer</span>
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
                    {['📏 5\'4"', '🎓 IIM Graduate', '🍷 Socially', '🚭 Non-smoker', '♋ Cancer'].map((tag) => (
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
                  <span className="text-xl font-bold">✕</span>
                </button>
                <button className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#581C3F] to-[#FF6A39] shadow-lg shadow-[#FF6A39]/20 flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-all duration-300">
                  <Heart size={20} fill="currentColor" />
                </button>
              </div>

              {/* Bottom Nav */}
              <div className="flex justify-around items-center pt-3 text-gray-500 border-t border-gray-100/10 mt-2">
                <span className="text-xs font-bold text-[#FF6A39]">🏠</span>
                <span className="text-xs font-bold">💬</span>
                <span className="text-xs font-bold">❤️</span>
                <span className="text-xs font-bold">👤</span>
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
              <div key={idx} 
                className="p-8 rounded-[32px] glass-card flex flex-col justify-between group hover:shadow-xl hover:border-[#FF6A39]/30 transition-all duration-500 reveal-up reveal-on-scroll"
                style={{ transitionDelay: `${idx * 0.15}s` }}
              >
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-[#FF6A39]/5 flex items-center justify-center mb-6 group-hover:scale-105 transition">
                    <col.icon size={22} className="text-[#FF6A39]" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-2">{col.title}</h3>
                  <p className="text-xs text-gray-555 leading-relaxed">{col.desc}</p>
                </div>
              </div>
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
            <div key={idx} 
              className="p-8 rounded-[32px] glass-card flex flex-col justify-between hover:shadow-xl hover:border-[#FF6A39]/30 transition-all duration-500 reveal-up reveal-on-scroll"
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
            </div>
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
            <Link href="/login" className="hover:text-[#FF6A39] transition">Login</Link>
            <Link href="/signup" className="hover:text-[#FF6A39] transition">Register</Link>
            <Link href="/admin" className="hover:text-[#FF6A39] transition">Admin Dashboard</Link>
          </div>
        </div>
      </footer>

    </div>
  );
}
