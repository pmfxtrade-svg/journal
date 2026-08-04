import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Calendar, 
  TrendingUp, 
  MessageSquare, 
  Sun, 
  Moon, 
  LogOut, 
  User, 
  TrendingDown,
  LineChart,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { SupabaseUser } from '../lib/supabase';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  user: SupabaseUser | null;
  onSignOut: () => void;
  onSignIn: () => void;
}

export default function Sidebar({
  currentTab,
  setCurrentTab,
  theme,
  setTheme,
  user,
  onSignOut,
  onSignIn
}: SidebarProps) {
  const [isOpen, setIsOpen] = useState(true);

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const menuItems = [
    { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard },
    { id: 'calendar', name: 'Daily Journal', icon: Calendar },
    { id: 'trades', name: 'Trades Log', icon: TrendingUp },
  ];

  return (
    <aside 
      id="sidebar-container" 
      className={`bg-[#11111d] text-[#b5b5c3] flex flex-col justify-between h-screen sticky top-0 border-r border-[#1e1e2d] shrink-0 z-30 transition-all duration-300 relative ${
        isOpen ? 'w-64' : 'w-0'
      }`}
    >
      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="absolute top-24 -right-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-r-lg p-1.5 shadow-lg border border-indigo-500/30 z-40 transition-all duration-200 cursor-pointer"
        title={isOpen ? "پنهان کردن منو (Hide menu)" : "نمایش منو (Show menu)"}
      >
        {isOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {isOpen && (
        <>
          {/* Top logo */}
          <div>
            <div className="flex items-center gap-3 px-6 py-6 border-b border-[#1e1e2d]">
              <div className="bg-indigo-600 p-2 rounded-lg">
                <LineChart className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-wider flex items-center gap-1">
                  ZELLA<span className="text-indigo-500 font-semibold text-base">JOURNAL</span>
                </h1>
                <p className="text-[10px] text-white/50 font-medium">OFFLINE TRADING JOURNAL</p>
              </div>
            </div>

            {/* Menu Items */}
            <nav className="mt-6 px-4 space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                return (
                  <button
                    key={item.id}
                    id={`sidebar-tab-${item.id}`}
                    onClick={() => setCurrentTab(item.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600/10 text-indigo-400 border-l-4 border-indigo-500 pl-3'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${isActive ? 'text-indigo-400' : 'text-white/70'}`} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Theme and Status */}
          <div className="p-4 border-t border-[#1e1e2d] space-y-4">
            {/* User Auth Section */}
            <div className="bg-[#151521] p-3 rounded-xl border border-[#1e1e2d] space-y-2">
              {user ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="bg-indigo-600/20 p-1.5 rounded-lg text-indigo-400">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-white truncate">
                        {user.displayName || user.email?.split('@')[0]}
                      </p>
                      <p className="text-[10px] text-white/50 truncate animate-pulse">
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <button
                    id="sidebar-signout-btn"
                    onClick={onSignOut}
                    className="w-full bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-rose-500/20"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>خروج از حساب (Sign Out)</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5 text-center">
                  <p className="text-[10px] text-white/50">برای ذخیره ابری اطلاعات وارد شوید</p>
                  <button
                    id="sidebar-signin-btn"
                    onClick={onSignIn}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-md"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>ورود / ثبت‌نام (Sign In)</span>
                  </button>
                </div>
              )}
            </div>

            {/* Theme Switcher */}
            <div className="flex items-center justify-between bg-[#151521] p-2 rounded-lg">
              <span className="text-xs text-white/70">Theme</span>
              <button
                id="theme-toggle"
                onClick={toggleTheme}
                className="p-1.5 rounded-md hover:bg-white/10 text-white transition-colors cursor-pointer"
                title={`Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`}
              >
                {theme === 'light' ? (
                  <Moon className="w-4 h-4 text-white/70" />
                ) : (
                  <Sun className="w-4 h-4 text-yellow-500" />
                )}
              </button>
            </div>

            {/* Local Storage Indicator */}
            <div className="flex items-center gap-2 bg-[#151521] p-3 rounded-xl border border-[#1e1e2d] justify-center text-center">
              <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shrink-0" />
              <span className="text-[10px] font-bold text-white/70 tracking-wider">LOCAL SYSTEM ACTIVE</span>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
