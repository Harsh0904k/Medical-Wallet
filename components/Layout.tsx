
import React, { ReactNode, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ICONS } from '../constants';
import { UserRole } from '../types';

interface LayoutProps {
  children: ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

interface NavItem {
  tab: string;
  label: string;
  icon: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange }) => {
  const { user, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case UserRole.PATIENT: return 'Patient';
      case UserRole.DOCTOR: return 'Clinician';
      case UserRole.RECEPTION: return 'Administrator';
      case UserRole.ADMIN: return 'Super Admin';
      default: return '';
    }
  };

  const getNavItems = (): { section: string; items: NavItem[] } => {
    switch (user?.role) {
      case UserRole.ADMIN:
        return {
          section: 'Control Center',
          items: [
            { tab: 'dashboard', label: 'Management', icon: ICONS.Shield }
          ]
        };
      case UserRole.RECEPTION:
        return {
          section: 'Governance',
          items: [
            { tab: 'dashboard', label: 'Intake', icon: ICONS.Staff }
          ]
        };
      case UserRole.DOCTOR:
        return {
          section: 'Secure Care',
          items: [
            { tab: 'dashboard', label: 'Session', icon: ICONS.QR }
          ]
        };
      case UserRole.PATIENT:
        return {
          section: 'Health',
          items: [
            { tab: 'dashboard', label: 'Profile', icon: ICONS.Activity },
            { tab: 'records', label: 'Timeline', icon: ICONS.History },
            { tab: 'documents', label: 'Vault', icon: ICONS.File }
          ]
        };
      default:
        return { section: '', items: [] };
    }
  };

  const navConfig = getNavItems();

  const handleTabClick = (tab: string) => {
    onTabChange(tab);
    setIsMobileMenuOpen(false);
  };

  const SidebarContent = () => (
    <>
      <div className="p-10 flex items-center gap-3">
        <div className={`${user?.role === UserRole.ADMIN ? 'bg-slate-700 shadow-slate-500/20' : 'bg-blue-600 shadow-blue-500/20'} p-2.5 rounded-2xl shadow-xl ring-4 ring-white/10`}>
          {ICONS.Shield}
        </div>
        <div>
          <h1 className="text-2xl font-black tracking-tight leading-tight text-white">MedWallet</h1>
          <p className="text-[10px] text-slate-500 font-black uppercase tracking-[0.3em]">FHIR HL7 Core</p>
        </div>
      </div>
      
      <nav className="flex-grow p-8 space-y-3 overflow-y-auto">
        <div className="px-3 py-4 text-[10px] font-black text-slate-500 uppercase tracking-[0.4em]">
          {navConfig.section}
        </div>
        
        {navConfig.items.map((item) => (
          <button 
            key={item.tab}
            onClick={() => handleTabClick(item.tab)}
            className={`flex items-center gap-4 w-full px-5 py-4 text-sm font-bold rounded-[1.25rem] transition-all group ${
              activeTab === item.tab 
                ? `${user?.role === UserRole.ADMIN ? 'bg-white text-slate-950 shadow-white/10' : 'bg-blue-600 text-white shadow-blue-900/40'} shadow-2xl translate-x-1` 
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            <span className={`transition-transform duration-300 ${activeTab === item.tab ? 'scale-110' : 'text-slate-500 group-hover:scale-110'}`}>
              {item.icon}
            </span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-8 border-t border-white/5 bg-black/20 backdrop-blur-md text-white">
        <div className="flex items-center gap-4 px-3 py-4 bg-white/5 rounded-3xl border border-white/5 mb-6 group cursor-default">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-sm font-black border transition-all duration-500 ${user?.role === UserRole.ADMIN ? 'bg-slate-800 border-slate-700 group-hover:bg-slate-700' : 'bg-slate-700 border-slate-600 group-hover:bg-blue-600 group-hover:border-blue-500'}`}>
            {user?.name.split(' ').map(n => n[0]).join('').toUpperCase()}
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-black truncate text-slate-100 tracking-tight">{user?.name}</p>
            <p className={`text-[10px] uppercase font-black tracking-widest ${user?.role === UserRole.ADMIN ? 'text-slate-400' : 'text-blue-400'}`}>{getRoleLabel(user?.role!)}</p>
          </div>
        </div>
        <button 
          onClick={logout}
          className="flex items-center justify-center gap-3 w-full px-4 py-4 text-xs font-black uppercase tracking-widest rounded-2xl bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white transition-all active:scale-95 border border-rose-500/20"
        >
          {ICONS.Logout} Terminate
        </button>
      </div>
    </>
  );

  return (
    <div className="flex flex-col md:flex-row h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar - Desktop Only */}
      <aside className={`w-72 flex-shrink-0 flex flex-col hidden md:flex border-r transition-colors duration-500 ${user?.role === UserRole.ADMIN ? 'bg-slate-950 border-slate-800' : 'bg-slate-900 border-slate-800'}`}>
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      <div 
        className={`fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm transition-opacity duration-300 md:hidden ${isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setIsMobileMenuOpen(false)}
      />
      
      <aside className={`fixed inset-y-0 left-0 z-[101] w-72 flex flex-col shadow-2xl transition-transform duration-300 transform md:hidden ${user?.role === UserRole.ADMIN ? 'bg-slate-950' : 'bg-slate-900'} ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <button 
          onClick={() => setIsMobileMenuOpen(false)}
          className="absolute top-6 right-6 p-2 text-slate-400 hover:text-white transition-colors"
        >
          {ICONS.Close}
        </button>
        <SidebarContent />
      </aside>

      {/* Main Content Area */}
      <div className="flex-grow flex flex-col min-w-0 h-full">
        <header className="h-20 md:h-24 bg-white border-b border-slate-200 flex items-center justify-between px-6 md:px-12 flex-shrink-0 relative z-50">
          <div className="flex items-center gap-3">
             <button 
               onClick={() => setIsMobileMenuOpen(true)}
               className={`md:hidden p-2 rounded-xl text-white ${user?.role === UserRole.ADMIN ? 'bg-slate-900' : 'bg-blue-600'} hover:scale-105 active:scale-95 transition-all shadow-lg`}
             >
               {ICONS.Menu}
             </button>
             <h2 className="hidden xs:block text-lg md:text-2xl font-black text-slate-900 tracking-tighter uppercase tracking-widest text-[9px] md:text-[11px] bg-slate-100 px-3 md:px-4 py-1.5 md:py-2 rounded-full border border-slate-200/50">
               {navConfig.items.find(i => i.tab === activeTab)?.label || 'Dashboard'}
             </h2>
          </div>
          
          <div className="flex items-center gap-3 md:gap-8">
             <div className="hidden lg:flex flex-col items-end">
                <div className={`flex items-center gap-2.5 text-[10px] font-black uppercase tracking-widest ${user?.role === UserRole.ADMIN ? 'text-slate-500' : 'text-emerald-600'}`}>
                  <span className={`w-2 h-2 rounded-full animate-pulse ${user?.role === UserRole.ADMIN ? 'bg-slate-400' : 'bg-emerald-500'}`}></span>
                  {user?.role === UserRole.ADMIN ? 'System Mode' : 'E2E Encrypted'}
                </div>
             </div>
             <button 
               onClick={logout} 
               className="p-2.5 bg-rose-50 text-rose-500 rounded-xl border border-rose-100 hover:bg-rose-100 active:scale-95 transition-all"
               title="Terminate Session"
             >
               {ICONS.Logout}
             </button>
             <button className="hidden xs:flex p-2.5 bg-slate-50 text-slate-500 hover:text-blue-600 rounded-xl transition-all border border-slate-100">
               <svg className="w-5 h-5 md:w-6 md:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path></svg>
             </button>
          </div>
        </header>

        <main className="flex-grow overflow-y-auto p-4 md:p-12 bg-slate-50/30 relative">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
