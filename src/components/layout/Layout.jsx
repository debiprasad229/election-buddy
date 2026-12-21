import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Shield, LayoutDashboard, UserPlus, Settings, BookOpen, Menu, X, FileText, Sun, Moon, MapPin, Sparkles, Languages, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import FloatingChatWidget from '../chat/FloatingChatWidget';
import { useElectionStore } from '../../store/useElectionStore';

const languages = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'or', label: 'Odia', native: 'ଓଡ଼ିଆ' },
];

const Layout = ({ children }) => {
  const { t, i18n } = useTranslation();
  const { activeView, setActiveView, isDarkMode, toggleDarkMode, language, setLanguage } = useElectionStore();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLangDropdownOpen, setIsLangDropdownOpen] = useState(false);

  const handleViewChange = (view) => {
    setActiveView(view);
    setIsMobileMenuOpen(false);
  };

  const handleLanguageChange = (code) => {
    setLanguage(code);
    i18n.changeLanguage(code);
    setIsLangDropdownOpen(false);
  };

  const currentLangObj = languages.find(l => l.code === language) || languages[0];

  return (
    <div className={`min-h-[100dvh] h-[100dvh] flex font-sans relative overflow-hidden transition-colors duration-300 ${isDarkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      
      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar / Navigation */}
      <aside className={`fixed inset-y-0 left-0 transform md:relative md:translate-x-0 w-72 flex flex-col shadow-2xl md:shadow-xl z-[60] transition-all duration-300 ease-in-out ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"} ${isDarkMode ? 'bg-governance-950 text-white' : 'bg-white text-slate-900 border-r border-slate-200'}`}>
        <div className={`p-5 flex items-center justify-between transition-colors duration-300 ${isDarkMode ? 'bg-governance-900 shadow-md' : 'bg-slate-50 border-b border-slate-200'}`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl transition-colors ${isDarkMode ? 'bg-governance-500' : 'bg-governance-600'}`}>
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className={`text-lg font-bold tracking-wide leading-tight transition-colors ${isDarkMode ? 'text-white' : 'text-governance-900'}`}>Matdan Mitra</h1>
              <p className="text-[10px] text-slate-400 dark:text-slate-400">{t('portal_subtitle')}</p>
            </div>
          </div>
          <button 
            className={`md:hidden p-1.5 rounded-lg transition-colors ${isDarkMode ? 'text-governance-200 hover:text-white hover:bg-slate-800' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'}`}
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1.5 overflow-y-auto">
          {[
            { id: 'assistant', icon: Sparkles, label: t('assistant_name') },
            { id: 'process', icon: BookOpen, label: t('election_process') },
            { id: 'registration', icon: UserPlus, label: t('registration') },
            { id: 'booth', icon: MapPin, label: t('find_booth') },
            { id: 'security', icon: Shield, label: t('security') },
            { id: 'applications', icon: FileText, label: t('users_applications') },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            
            return (
              <button 
                key={item.id}
                onClick={() => handleViewChange(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 border-l-4 group text-sm ${
                  isActive 
                    ? (isDarkMode 
                        ? 'bg-governance-800 text-governance-50 border-governance-400 shadow-sm' 
                        : 'bg-governance-50 text-governance-700 border-governance-600 shadow-xs font-semibold')
                    : (isDarkMode
                        ? 'text-governance-200 border-transparent hover:bg-governance-800/60 hover:text-white hover:border-governance-500'
                        : 'text-slate-600 border-transparent hover:bg-slate-100 hover:text-governance-800 hover:border-governance-300')
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                  isActive 
                    ? (isDarkMode ? 'text-governance-400' : 'text-governance-600')
                    : (isDarkMode ? 'text-governance-400/70 group-hover:text-white' : 'text-slate-400 group-hover:text-governance-600')
                }`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
        
        {/* Google Cloud Badge */}
        <div className={`p-4 border-t transition-colors ${isDarkMode ? 'border-governance-800 bg-governance-900/30' : 'border-slate-100 bg-slate-50'}`}>
          <div className="flex items-center gap-2 opacity-70 hover:opacity-100 transition-opacity">
            <img 
              src="https://www.gstatic.com/images/branding/product/1x/google_cloud_48dp.png" 
              alt="Google Cloud" 
              className="w-4 h-4 opacity-80"
            />
            <span className={`text-[9px] font-bold tracking-widest uppercase ${isDarkMode ? 'text-governance-300' : 'text-slate-500'}`}>
              {t('powered_by_gcp')}
            </span>
          </div>
        </div>

      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-[100dvh] overflow-hidden min-w-0">
        {/* Top Header - Always Sticky at the top */}
        <header className={`border-b h-14 sm:h-16 flex items-center px-3 sm:px-6 md:px-8 shadow-xs justify-between shrink-0 sticky top-0 z-40 transition-colors duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
          <div className="flex items-center gap-2 sm:gap-3">
            <button 
              className={`md:hidden p-2 -ml-1.5 rounded-xl transition-colors ${isDarkMode ? 'text-slate-300 hover:bg-slate-800 active:bg-slate-700' : 'text-slate-700 hover:bg-slate-100 active:bg-slate-200'}`}
              onClick={() => setIsMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-governance-600 dark:text-governance-400 hidden xs:block shrink-0" />
              <h2 className={`text-base sm:text-lg font-bold truncate max-w-[160px] sm:max-w-none transition-colors ${isDarkMode ? 'text-white' : 'text-governance-950'}`}>
                {t('app_name')}
              </h2>
            </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3 relative">
            {/* Language Selector Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsLangDropdownOpen(!isLangDropdownOpen)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                  isDarkMode 
                    ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200' 
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-800'
                }`}
                title={t('change_language')}
                aria-label={t('change_language')}
              >
                <Languages className="w-3.5 h-3.5 text-governance-600 dark:text-governance-400" />
                <span>{currentLangObj.native}</span>
              </button>

              <AnimatePresence>
                {isLangDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-44 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-1.5 z-50"
                  >
                    {languages.map((lang) => (
                      <button
                        key={lang.code}
                        onClick={() => handleLanguageChange(lang.code)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-colors ${
                          language === lang.code
                            ? 'bg-governance-50 dark:bg-governance-900/50 text-governance-700 dark:text-governance-300 font-bold'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="font-medium">{lang.native}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider">{lang.code}</span>
                          {language === lang.code && <Check className="w-3 h-3 text-governance-600 dark:text-governance-400" />}
                        </div>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Dark Mode Toggle */}
            <button 
              onClick={toggleDarkMode}
              className={`p-2 rounded-xl transition-all duration-200 border ${isDarkMode ? 'bg-slate-800 text-amber-400 hover:bg-slate-700 border-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200'}`}
              title={isDarkMode ? t('switch_light_mode') : t('switch_dark_mode')}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className={`flex-1 overflow-y-auto p-3 sm:p-5 md:p-8 relative flex flex-col transition-colors duration-300 ${isDarkMode ? 'bg-slate-950' : 'bg-slate-50'}`}>
          {/* Subtle Governance Blue Background Glow */}
          <div className={`absolute top-0 left-0 w-full h-96 pointer-events-none -z-10 transition-opacity duration-500 ${isDarkMode ? 'opacity-20 bg-gradient-to-b from-governance-900 to-transparent' : 'bg-gradient-to-b from-governance-100/50 to-transparent'}`} />
          
          <div className="max-w-6xl mx-auto w-full flex-1 flex flex-col">
            {children}
          </div>
        </div>
      </main>

      {/* Floating Chatbot only shown on other pages */}
      {activeView !== 'assistant' && <FloatingChatWidget />}
    </div>
  );
};

export default Layout;
