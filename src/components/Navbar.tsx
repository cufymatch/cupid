'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Search, MessageCircle, User, LogOut, Menu, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

type NavProps = { active?: 'browse' | 'matches' | 'profile' };

export default function Navbar({ active }: NavProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  const signOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const NAV_ITEMS = [
    { key: 'browse',  label: 'Discover', icon: Search,        href: '/browse' },
    { key: 'matches', label: 'Matches',  icon: MessageCircle, href: '/matches' },
    { key: 'profile', label: 'Profile',  icon: User,          href: '/my-profile' },
  ];

  const styleTag = `
    .nav-desktop-links {
      display: flex;
      gap: 4px;
    }
    .nav-desktop-logout {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .nav-mobile-btn {
      display: none;
    }
    @media (max-width: 768px) {
      .nav-desktop-links {
        display: none;
      }
      .nav-desktop-logout {
        display: none;
      }
      .nav-mobile-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 38px;
        height: 38px;
        border-radius: 12px;
        background: white;
        border: 1px solid #E5E7EB;
        color: #6B7280;
        cursor: pointer;
        transition: all 0.15s;
      }
    }
  `;

  return (
    <>
      <style>{styleTag}</style>
      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        background: 'rgba(253,248,245,0.92)', backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(28,25,23,0.07)',
        padding: '0 20px', height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 12px rgba(28,25,23,0.04)',
      }}>
        {/* Logo */}
        <Link href="/browse" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{ width: 36, height: 36, borderRadius: 12, background: 'linear-gradient(135deg, #581C3F, #FF6A39)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(255,106,57,0.35)' }}>
            <Heart size={17} color="white" fill="white" />
          </div>
          <span style={{ fontFamily: 'Georgia, serif', fontSize: 20, fontWeight: 700, color: '#1C1917' }}>Cupid</span>
        </Link>

        {/* Desktop Nav links */}
        <div className="nav-desktop-links">
          {NAV_ITEMS.map(({ key, label, icon: Icon, href }) => (
            <Link key={key} href={href} style={{
              textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 18px', borderRadius: 10,
              background: active === key ? 'rgba(255,106,57,0.1)' : 'transparent',
              color: active === key ? '#FF6A39' : '#6B7280',
              fontSize: 14, fontWeight: 600,
              border: active === key ? '1px solid rgba(255,106,57,0.2)' : '1px solid transparent',
              transition: 'all 0.18s',
            }}>
              <Icon size={16} />
              <span>{label}</span>
            </Link>
          ))}
        </div>

        {/* Desktop Logout */}
        <div className="nav-desktop-logout">
          <button onClick={signOut} style={{
            background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10,
            padding: '8px 16px', color: '#6B7280', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500,
            transition: 'all 0.18s',
          }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#FF6A39'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,106,57,0.3)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#6B7280'; (e.currentTarget as HTMLButtonElement).style.borderColor = '#E5E7EB'; }}>
            <LogOut size={14} /> Logout
          </button>
        </div>

        {/* Mobile menu trigger */}
        <button className="nav-mobile-btn" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {/* Mobile Dropdown menu */}
      {isOpen && (
        <div style={{
          position: 'fixed', top: 64, left: 0, right: 0, zIndex: 99,
          background: 'rgba(253,248,245,0.98)', backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(28,25,23,0.07)',
          padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10,
          boxShadow: '0 8px 30px rgba(0,0,0,0.08)',
          animation: 'fadeIn 0.2s ease-out'
        }}>
          {NAV_ITEMS.map(({ key, label, icon: Icon, href }) => (
            <Link key={key} href={href} onClick={() => setIsOpen(false)} style={{
              textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10,
              padding: '12px 16px', borderRadius: 12,
              background: active === key ? 'rgba(255,106,57,0.1)' : 'white',
              color: active === key ? '#FF6A39' : '#374151',
              fontSize: 15, fontWeight: 600,
              border: active === key ? '1px solid rgba(255,106,57,0.2)' : '1px solid rgba(28,25,23,0.05)',
              transition: 'all 0.15s',
            }}>
              <Icon size={18} />
              <span>{label}</span>
            </Link>
          ))}
          <button onClick={() => { setIsOpen(false); signOut(); }} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px',
            borderRadius: 12, background: '#FFF5F5', border: '1px solid rgba(239,68,68,0.15)',
            color: '#DC2626', fontSize: 15, fontWeight: 600, cursor: 'pointer', textAlign: 'left',
            width: '100%', boxSizing: 'border-box'
          }}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      )}
    </>
  );
}
