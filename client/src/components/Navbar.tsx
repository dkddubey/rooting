import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext.js';
import { GitFork, Home, Users, User, LogOut, ChevronDown, TreePine } from 'lucide-react';

interface NavbarProps {
  activeTab: 'home' | 'connections' | 'profile' | 'tree';
  setActiveTab: (tab: 'home' | 'connections' | 'profile' | 'tree') => void;
  pendingCount?: number;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, setActiveTab, pendingCount = 0 }) => {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const initials = user?.name?.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || '?';

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          {/* Logo */}
          <button
            onClick={() => setActiveTab('home')}
            className="flex items-center space-x-2 shrink-0"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <GitFork className="w-4 h-4 rotate-180" />
            </div>
            <span className="font-bold text-gray-900 text-lg">Rooting</span>
          </button>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center space-x-1">
            <NavBtn active={activeTab === 'home'} onClick={() => setActiveTab('home')} icon={<Home className="w-4 h-4" />} label="Home" />
            <NavBtn active={activeTab === 'tree'} onClick={() => setActiveTab('tree')} icon={<TreePine className="w-4 h-4" />} label="Family" />
            <NavBtn
              active={activeTab === 'connections'}
              onClick={() => setActiveTab('connections')}
              icon={<Users className="w-4 h-4" />}
              label="Connections"
              badge={pendingCount}
            />
          </nav>

          {/* Right side: Profile */}
          <div className="flex items-center space-x-2 shrink-0">
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center space-x-2 px-2 py-1.5 rounded-lg hover:bg-gray-100 transition"
              >
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold">
                  {initials}
                </div>
                <div className="hidden lg:block text-left">
                  <div className="text-sm font-semibold text-gray-900 leading-tight">{user?.name}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-100 py-1.5 z-50">
                  <div className="px-4 py-2.5 border-b border-gray-100">
                    <div className="font-semibold text-gray-900 text-sm">{user?.name}</div>
                    <div className="text-xs text-gray-500 truncate">{user?.email}</div>
                  </div>
                  <button
                    onClick={() => { setActiveTab('profile'); setMenuOpen(false); }}
                    className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center space-x-2"
                  >
                    <User className="w-4 h-4 text-gray-400" />
                    <span>My Profile</span>
                  </button>
                  <div className="border-t border-gray-100 mt-1 pt-1">
                    <button
                      onClick={() => { logout(); setMenuOpen(false); }}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center space-x-2"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 flex items-center justify-around h-14 px-2 shadow-lg">
        <MobileNavBtn active={activeTab === 'home'} onClick={() => setActiveTab('home')} icon={<Home className="w-5 h-5" />} label="Home" />
        <MobileNavBtn active={activeTab === 'tree'} onClick={() => setActiveTab('tree')} icon={<TreePine className="w-5 h-5" />} label="Family" />
        <MobileNavBtn active={activeTab === 'connections'} onClick={() => setActiveTab('connections')} icon={<Users className="w-5 h-5" />} label="Connections" badge={pendingCount} />
        <MobileNavBtn active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} icon={<User className="w-5 h-5" />} label="Profile" />
      </nav>
    </>
  );
};

function MobileNavBtn({ active, onClick, icon, label, badge = 0 }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; label: string; badge?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center flex-1 py-1 text-[11px] font-medium transition ${
        active ? 'text-blue-600' : 'text-gray-500 hover:text-gray-800'
      }`}
    >
      {icon}
      <span className="mt-0.5">{label}</span>
      {badge > 0 && (
        <span className="absolute top-0.5 right-1/4 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
}

function NavBtn({ active, onClick, icon, label, badge = 0 }: {
  active: boolean; onClick: () => void; icon: React.ReactNode; label: string; badge?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative flex items-center space-x-1.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
        active ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      }`}
    >
      {icon}
      <span className="hidden sm:block">{label}</span>
      {badge > 0 && (
        <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
}
