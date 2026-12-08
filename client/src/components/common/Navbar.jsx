import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  PhoneCall,
  Calendar,
  User,
  Menu,
  X,
  ChevronDown,
  Stethoscope,
  Building2,
  Search,
  FlaskConical,
  AlertTriangle,
  Zap,
  Droplets,
  Heart,
  FileText,
  Hospital,
  ArrowRight,
  Pill
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { departmentsData, doctorsData } from '../../data/seedData';

export const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileOpenDropdown, setMobileOpenDropdown] = useState(null);
  const [openMenu, setOpenMenu] = useState(null);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [quickSearchModalOpen, setQuickSearchModalOpen] = useState(false);
  const [searchDept, setSearchDept] = useState('');
  const [searchDoctor, setSearchDoctor] = useState('');

  const navRef = useRef(null);
  const menuTimeoutRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isStaff, dashboardPath } = useAuth();

  const handleMouseEnterMenu = (menuName) => {
    if (menuTimeoutRef.current) clearTimeout(menuTimeoutRef.current);
    setOpenMenu(menuName);
    setQuickSearchModalOpen(false);
    setEmergencyModalOpen(false);
  };

  const handleMouseLeaveMenu = () => {
    if (menuTimeoutRef.current) clearTimeout(menuTimeoutRef.current);
    menuTimeoutRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 250);
  };

  const toggleMobileDropdown = (name) => {
    setMobileOpenDropdown((prev) => (prev === name ? null : name));
  };

  // Close open dropdowns and popups when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
        setEmergencyModalOpen(false);
        setQuickSearchModalOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (menuTimeoutRef.current) clearTimeout(menuTimeoutRef.current);
    };
  }, []);

  // Automatically close any open dropdown menu and mobile drawer whenever the route changes
  useEffect(() => {
    setOpenMenu(null);
    setMobileMenuOpen(false);
    setQuickSearchModalOpen(false);
    setEmergencyModalOpen(false);
  }, [location.pathname]);

  // Lock background page scroll while mobile menu drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Filter doctors by selected department in Quick Search
  const filteredDoctors = React.useMemo(() => {
    if (!searchDept) return doctorsData;
    return doctorsData.filter(
      (d) => d.departmentId === searchDept || d.department?.toLowerCase() === searchDept.toLowerCase()
    );
  }, [searchDept]);

  const handleQuickSearchSubmit = (e) => {
    e.preventDefault();
    setQuickSearchModalOpen(false);
    if (searchDoctor) {
      navigate(`/doctors?search=${encodeURIComponent(searchDoctor)}`);
    } else if (searchDept) {
      navigate(`/departments/${searchDept}`);
    } else {
      navigate('/doctors');
    }
  };

  // Dropdown menus (label -> items)
  const menus = {
    'About Us': {
      match: ['/about'],
      items: [
        { label: 'Leadership & Governance', path: '/about/leadership' },
        { label: 'About Brahm Shakti Hospital', path: '/about' },
        { label: 'History of the Hospital', path: '/about/history' },
        { label: 'Vision and Mission', path: '/about/vision-mission' },
        { label: 'Facilities and Technologies', path: '/about/facilities' },
        { label: 'Quality and Accreditations', path: '/about/accreditations' },
        { label: 'Patient Rights and Responsibilities', path: '/about/patient-rights' }
      ]
    }
  };

  const plainLinks = [
    { label: 'Contact Us', path: '/contact' }
  ];

  const getActiveNavKey = () => {
    const p = location.pathname;
    if (p.startsWith('/about')) return 'about';
    if (p.startsWith('/doctors')) return 'doctors';
    if (p.startsWith('/departments')) return 'departments';
    if (p.startsWith('/contact')) return 'contact';
    return null;
  };

  const activeNavKey = getActiveNavKey();

  const navLinkClass = (active) =>
    `flex items-center gap-1.5 px-4 py-2 rounded-xl text-[15px] font-bold transition-all select-none ${
      active
        ? 'text-primary bg-primary-50 ring-1 ring-primary/20'
        : 'text-secondary hover:text-primary hover:bg-slate-100/80'
    }`;

  const appointmentTarget = '/bookappointment';

  return (
    <header ref={navRef} className="sticky top-0 z-[100] w-full bg-white shadow-md transition-shadow">
      {/* Main White Navbar */}
      <nav className="bg-medical-white px-3 sm:px-6 py-2.5 sm:py-3 border-b border-medical-border/60 w-full relative z-[100]">
        <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-2 sm:gap-4 w-full">
          {/* Left: Hospital Logo (Wider and prominent) */}
          <div className="flex items-center justify-start min-w-0">
            <Link to="/" className="flex items-center group shrink-0" aria-label="Brahm Shakti Hospital Home">
              <img
                src="https://res.cloudinary.com/urzka7oz/image/upload/v1795869190/WhatsApp_Image_2026-11-28_at_12.03.33_PM-removebg-preview.png"
                alt="Brahm Shakti Hospital"
                className="h-9 sm:h-13 md:h-15 lg:h-16 w-auto max-w-[200px] xs:max-w-[240px] sm:max-w-[300px] md:max-w-[360px] object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                loading="eager"
              />
            </Link>
          </div>

          {/* Centered Navigation: Speciality, About Us, Find a Doctor, Search by Department, Quick Search, Contact Us */}
          <div className="hidden lg:flex items-center justify-center gap-1 xl:gap-2 shrink-0">
            {/* 1. Find a Doctor */}
            <Link
              to="/doctors"
              className={`${navLinkClass(activeNavKey === 'doctors')} whitespace-nowrap`}
            >
              <span>Find a Doctor</span>
            </Link>

            {/* 2. Search by Department */}
            <Link
              to="/departments"
              className={`${navLinkClass(activeNavKey === 'departments')} whitespace-nowrap`}
            >
              <span>Search by Department</span>
            </Link>

            {/* 3. About Us Dropdown */}
            {(() => {
              const label = 'About Us';
              const menu = menus[label];
              const isOpen = openMenu === label;
              const active = isOpen || activeNavKey === 'about';
              return (
                <div
                  key={label}
                  className="relative"
                  onMouseEnter={() => handleMouseEnterMenu(label)}
                  onMouseLeave={handleMouseLeaveMenu}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenu(isOpen ? null : label);
                      setEmergencyModalOpen(false);
                      setQuickSearchModalOpen(false);
                    }}
                    className={`${navLinkClass(active)} whitespace-nowrap cursor-pointer select-none`}
                  >
                    <span>{label}</span>
                    <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-full left-1/2 -translate-x-1/2 pt-2 z-[110]"
                    >
                      <div className="w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-2.5 animate-in fade-in slide-in-from-top-2 duration-150 relative">
                        {/* Top Centered Arrow Pointer (Matching Reference) */}
                        <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-white rotate-45 border-t border-l border-slate-200/90" />

                        <div className="divide-y divide-slate-100/90 relative z-10">
                          {menu.items.map((item) => {
                            const isItemActive = location.pathname === item.path;
                            return (
                              <Link
                                key={item.label + item.path}
                                to={item.path}
                                onClick={() => setOpenMenu(null)}
                                className={`block px-5 py-3 text-[13.5px] font-semibold transition-colors duration-150 ${
                                  isItemActive
                                    ? 'text-[#018AAE] bg-[#F0FBFC] font-bold'
                                    : 'text-slate-800 hover:text-[#018AAE] hover:bg-[#F0FBFC]'
                                }`}
                              >
                                {item.label}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* 5. Quick Search */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuickSearchModalOpen(!quickSearchModalOpen);
                  setEmergencyModalOpen(false);
                  setOpenMenu(null);
                }}
                className={`flex items-center gap-1.5 px-3 xl:px-4 py-2 rounded-xl text-[14px] xl:text-[15px] font-bold transition-all cursor-pointer select-none ${
                  quickSearchModalOpen
                    ? 'text-primary bg-primary-50 ring-1 ring-primary/20'
                    : 'text-secondary hover:text-primary hover:bg-slate-100/80'
                }`}
              >
                <Search className="w-4 h-4 text-primary" />
                <span>Quick Search</span>
              </button>

              {quickSearchModalOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-full left-1/2 -translate-x-1/2 pt-2 z-[110]"
                >
                  <div className="w-80 sm:w-[350px] bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-6 sm:p-7 text-left animate-in fade-in zoom-in-95 duration-150 relative">
                    {/* Pointer triangle */}
                    <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3.5 h-3.5 bg-white rotate-45 border-t border-l border-slate-200" />

                    {/* Circular Teal Close Button */}
                    <button
                      type="button"
                      aria-label="Close"
                      onClick={() => setQuickSearchModalOpen(false)}
                      className="absolute -top-3.5 -right-3.5 w-8 h-8 rounded-full bg-[#018AAE] hover:bg-[#075954] text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer z-20"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <h3 className="text-lg font-bold text-slate-900 text-center mb-5 tracking-tight">
                      Quick Search
                    </h3>

                    <form onSubmit={handleQuickSearchSubmit} className="space-y-4">
                      {/* Department Dropdown */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                          Department
                        </label>
                        <select
                          value={searchDept}
                          onChange={(e) => {
                            setSearchDept(e.target.value);
                            setSearchDoctor('');
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] cursor-pointer"
                        >
                          <option value="">Select Department</option>
                          {departmentsData.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Doctor Dropdown */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                          Doctor
                        </label>
                        <select
                          value={searchDoctor}
                          onChange={(e) => setSearchDoctor(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] cursor-pointer"
                        >
                          <option value="">Select Doctor</option>
                          {filteredDoctors.map((doc) => (
                            <option key={doc.id} value={doc.name}>
                              {doc.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Orange Search Button */}
                      <button
                        type="submit"
                        className="w-full mt-5 py-3 rounded-xl bg-[#E06D2D] hover:bg-[#C95B1F] text-white font-bold text-sm shadow-md transition-all cursor-pointer hover:shadow-lg active:scale-[0.98]"
                      >
                        Search
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Contact Us */}
            <Link
              to="/contact"
              className={`${navLinkClass(activeNavKey === 'contact')} whitespace-nowrap`}
            >
              <span>Contact Us</span>
            </Link>
          </div>

          {/* Right: Book Appointment Pill + Mobile Toggle */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <Link
              to={appointmentTarget}
              className="hidden sm:flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white text-sm font-bold shadow-md shadow-primary/20 transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
            >
              <Calendar className="w-4 h-4" />
              <span>Book Appointment</span>
            </Link>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-xl text-secondary hover:bg-medical-coolgray"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Full-Screen Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-[200] bg-white flex flex-col animate-in fade-in duration-150">
            {/* Pinned Top Bar inside Mobile Drawer */}
            <div className="flex items-center justify-between px-3 sm:px-6 py-2.5 border-b border-slate-200 bg-white shrink-0">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center shrink-0"
                aria-label="Brahm Shakti Hospital Home"
              >
                <img
                  src="https://res.cloudinary.com/urzka7oz/image/upload/v1795869190/WhatsApp_Image_2026-11-28_at_12.03.33_PM-removebg-preview.png"
                  alt="Brahm Shakti Hospital"
                  className="h-9 sm:h-11 w-auto max-w-[200px] object-contain"
                />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl text-secondary hover:bg-slate-100 transition-colors"
                aria-label="Close Navigation Menu"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Scrollable Menu Body (Covers entire remaining screen) */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-3 sm:px-4 pt-3 pb-10 space-y-2.5 bg-white">
            
            {/* THE 4 PRIMARY NAVBARS (Essential Healthcare Access - 2x2 Grid) */}
            <div>
              {/* 2x2 Grid of the 4 Essential Navbars */}
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                {/* 1. Blood Bank */}
                <Link
                  to="/blood-bank"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/90 hover:bg-[#F0FBFC]/70 hover:border-[#73E0EF] transition-all flex flex-col justify-between group active:scale-95 shadow-2xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#CEF5FA]/80 text-[#018AAE] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <Droplets className="w-4 h-4 text-[#018AAE]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 group-hover:text-[#018AAE] transition-colors leading-tight">
                      Blood Bank
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                      Donate &amp; Request Blood
                    </div>
                  </div>
                </Link>

                {/* 2. Pharmacy */}
                <Link
                  to="/pharmacy"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/90 hover:bg-[#F0FBFC]/70 hover:border-[#73E0EF] transition-all flex flex-col justify-between group active:scale-95 shadow-2xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#CEF5FA]/80 text-[#018AAE] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <Pill className="w-4 h-4 text-[#018AAE]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 group-hover:text-[#018AAE] transition-colors leading-tight">
                      Pharmacy
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                      24×7 Hospital Pharmacy
                    </div>
                  </div>
                </Link>

                {/* 3. Lab Result (Redirects to Oncquest Online Lab Portal) */}
                <a
                  href="https://itd.oncquest.net/oncquest/design/onlinelab"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-3 rounded-2xl bg-slate-50 border border-slate-200/90 hover:bg-[#F0FBFC]/70 hover:border-[#73E0EF] transition-all flex flex-col justify-between group active:scale-95 shadow-2xs"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#CEF5FA]/80 text-[#018AAE] flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <FlaskConical className="w-4 h-4 text-[#018AAE]" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 group-hover:text-[#018AAE] transition-colors leading-tight">
                      Lab Result
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
                      Online Oncquest Portal
                    </div>
                  </div>
                </a>

                {/* 4. 24x7 Emergency Trigger Accordion */}
                <button
                  type="button"
                  onClick={() => toggleMobileDropdown('emergency')}
                  className={`p-3 rounded-2xl text-left transition-all flex flex-col justify-between group active:scale-95 shadow-2xs border cursor-pointer ${
                    mobileOpenDropdown === 'emergency'
                      ? 'bg-rose-50 border-rose-300 ring-2 ring-rose-200'
                      : 'bg-rose-50/70 border-rose-200/80 hover:bg-rose-100/70'
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center mb-2 group-hover:scale-110 transition-transform relative">
                    <AlertTriangle className="w-4 h-4" />
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-rose-900 leading-tight flex items-center justify-between">
                      <span>Emergency</span>
                      <ChevronDown className={`w-3.5 h-3.5 text-rose-600 transition-transform duration-200 ${mobileOpenDropdown === 'emergency' ? 'rotate-180' : ''}`} />
                    </div>
                    <div className="text-[10px] text-rose-700 mt-0.5 font-semibold leading-tight">
                      24x7 Casualty Desk
                    </div>
                  </div>
                </button>
              </div>

              {/* Emergency Numbers Accordion (opens right inside drawer) */}
              {mobileOpenDropdown === 'emergency' && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-2 animate-in fade-in duration-150">
                  <div className="text-[11px] font-bold text-rose-900 uppercase tracking-wider flex items-center gap-1.5">
                    <PhoneCall className="w-3.5 h-3.5 text-rose-600" />
                    <span>Emergency Helplines (Direct Tap to Call):</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <a
                      href="tel:7982897603"
                      className="p-2.5 rounded-xl bg-white border border-rose-200 text-rose-700 font-bold flex items-center justify-between shadow-2xs hover:bg-rose-100/50"
                    >
                      <span>🚑 Helpline &amp; Emergency:</span>
                      <span className="text-slate-900 font-black">+91 7982897603</span>
                    </a>
                    <a
                      href="tel:8423934205"
                      className="p-2.5 rounded-xl bg-white border border-rose-200 text-rose-700 font-bold flex items-center justify-between shadow-2xs hover:bg-rose-100/50"
                    >
                      <span>🏥 Casualty &amp; Reception:</span>
                      <span className="text-slate-900 font-black">8423934205 / 6388554517</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* INTERACTIVE DROPDOWN ACCORDIONS (About Us, Quick Search) */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="px-1 pb-0.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Menu Navigation &amp; Dropdowns
              </div>

              {/* 1. About Us Dropdown Accordion */}
              <div className="rounded-2xl border border-slate-200/90 overflow-hidden bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => toggleMobileDropdown('about')}
                  className="w-full flex items-center justify-between p-3.5 text-left text-sm font-bold text-slate-900 hover:bg-slate-100/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-[#F0FBFC] text-[#018AAE] flex items-center justify-center font-bold">
                      <Hospital className="w-4 h-4" />
                    </div>
                    <span>About Us</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${mobileOpenDropdown === 'about' ? 'rotate-180' : ''}`} />
                </button>

                {mobileOpenDropdown === 'about' && (
                  <div className="p-1 space-y-0.5 bg-white border-t border-slate-200/80 animate-in fade-in duration-150 divide-y divide-slate-100">
                    {menus['About Us'].items.map((item) => {
                      const isItemActive = location.pathname === item.path;
                      return (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setMobileMenuOpen(false)}
                          className={`block px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                            isItemActive
                              ? 'bg-[#F0FBFC] text-[#018AAE] font-bold'
                              : 'text-slate-700 hover:bg-[#F0FBFC] hover:text-[#018AAE]'
                          }`}
                        >
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Quick Search Interactive Dropdown Accordion */}
              <div className="rounded-2xl border border-slate-200/90 overflow-hidden bg-slate-50/50">
                <button
                  type="button"
                  onClick={() => toggleMobileDropdown('quicksearch')}
                  className="w-full flex items-center justify-between p-3.5 text-left text-sm font-bold text-slate-900 hover:bg-slate-100/80 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-[#F0FBFC] text-[#018AAE] flex items-center justify-center font-bold">
                      <Search className="w-4 h-4" />
                    </div>
                    <span>Quick Search</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${mobileOpenDropdown === 'quicksearch' ? 'rotate-180' : ''}`} />
                </button>

                {mobileOpenDropdown === 'quicksearch' && (
                  <div className="p-3 bg-white border-t border-slate-200/80 space-y-3 animate-in fade-in duration-150">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Department
                      </label>
                      <select
                        value={searchDept}
                        onChange={(e) => {
                          setSearchDept(e.target.value);
                          setSearchDoctor('');
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#018AAE]"
                      >
                        <option value="">All Clinical Departments</option>
                        {departmentsData.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Doctor Specialist
                      </label>
                      <select
                        value={searchDoctor}
                        onChange={(e) => setSearchDoctor(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:border-[#018AAE]"
                      >
                        <option value="">All Consultant Doctors</option>
                        {filteredDoctors.map((doc) => (
                          <option key={doc.id} value={doc.name}>
                            {doc.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        setMobileMenuOpen(false);
                        handleQuickSearchSubmit(e);
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#E06D2D] hover:bg-[#C95B1F] text-white font-bold text-xs shadow-md transition-all cursor-pointer text-center"
                    >
                      Search Roster
                    </button>
                  </div>
                )}
              </div>

              {/* 4. Find a Doctor Direct Link */}
              <Link
                to="/doctors"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200/90 text-sm font-bold text-slate-900 bg-slate-50/50 hover:bg-slate-100/80 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#F0FBFC] text-[#018AAE] flex items-center justify-center font-bold">
                    <Search className="w-4 h-4" />
                  </div>
                  <span>Find a Doctor</span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>

              {/* 5. Departments Direct Link */}
              <Link
                to="/departments"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200/90 text-sm font-bold text-slate-900 bg-slate-50/50 hover:bg-slate-100/80 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#F0FBFC] text-[#018AAE] flex items-center justify-center font-bold">
                    <Building2 className="w-4 h-4" />
                  </div>
                  <span>Departments</span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>

              {/* 6. Contact Us Direct Link */}
              <Link
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200/90 text-sm font-bold text-slate-900 bg-slate-50/50 hover:bg-slate-100/80 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-[#F0FBFC] text-[#018AAE] flex items-center justify-center font-bold">
                    <PhoneCall className="w-4 h-4" />
                  </div>
                  <span>Contact Us</span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>

            {/* Bottom Actions: Book Appointment & Login */}
            <div className="pt-2 flex flex-col gap-2.5 border-t border-slate-100">
              <Link
                to={appointmentTarget}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-[#018AAE] hover:bg-[#007595] text-white font-bold text-sm shadow-md transition-all active:scale-[0.99]"
              >
                <Calendar className="w-4 h-4" />
                <span>Book Appointment Online</span>
              </Link>
            </div>
            </div>
          </div>
        )}
      </nav>

      {/* Connected Right Corner Tab: Lab Result, Emergency, Blood Bank & Pharmacy */}
      <div className="hidden lg:block absolute top-full left-0 right-0 pointer-events-none -mt-px z-40">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 flex justify-end">
          <div className="inline-flex items-center pointer-events-auto bg-white/95 backdrop-blur-md border-b border-x border-slate-200/90 shadow-md rounded-b-2xl divide-x divide-slate-100">
            {/* 1. Lab Result (Redirects to Oncquest Online Lab Portal) */}
            <a
              href="https://itd.oncquest.net/oncquest/design/onlinelab"
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2 px-4 py-2 text-xs xl:text-sm font-bold transition-all rounded-bl-2xl text-slate-700 hover:text-primary hover:bg-slate-50 cursor-pointer"
            >
              <FlaskConical className="w-4 h-4 text-primary transition-transform group-hover:scale-110" />
              <span>Lab Result</span>
            </a>

            {/* 2. Blood Bank */}
            <Link
              to="/blood-bank"
              className="group flex items-center gap-2 px-4 py-2 text-xs xl:text-sm font-bold transition-all text-slate-700 hover:text-[#018AAE] hover:bg-slate-50 cursor-pointer"
            >
              <Droplets className="w-4 h-4 text-[#018AAE] transition-transform group-hover:scale-110" />
              <span>Blood Bank</span>
            </Link>

            {/* 3. Pharmacy */}
            <Link
              to="/pharmacy"
              className="group flex items-center gap-2 px-4 py-2 text-xs xl:text-sm font-bold transition-all text-slate-700 hover:text-[#018AAE] hover:bg-slate-50 cursor-pointer"
            >
              <Pill className="w-4 h-4 text-[#018AAE] transition-transform group-hover:scale-110" />
              <span>Pharmacy</span>
            </Link>

            {/* 4. Emergency Trigger (Last) */}
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEmergencyModalOpen(!emergencyModalOpen);
                  setQuickSearchModalOpen(false);
                  setOpenMenu(null);
                }}
                className={`group flex items-center gap-2 px-4 py-2 text-xs xl:text-sm font-bold transition-all rounded-br-2xl cursor-pointer ${
                  emergencyModalOpen
                    ? 'bg-rose-50 text-rose-700'
                    : 'text-rose-600 hover:text-rose-700 hover:bg-rose-50/60'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-600"></span>
                </span>
                <AlertTriangle className="w-4 h-4 text-rose-600 transition-transform group-hover:scale-110" />
                <span>Emergency</span>
              </button>

              {/* Emergency Popup attached below button */}
              {emergencyModalOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-full right-0 pt-2 z-[110]"
                >
                  <div className="w-80 sm:w-[350px] bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-6 sm:p-7 text-left animate-in fade-in zoom-in-95 duration-150 relative">
                    {/* Pointer triangle */}
                    <div className="absolute -top-1.5 right-8 w-3.5 h-3.5 bg-white rotate-45 border-t border-l border-slate-200" />

                    {/* Circular Teal Close Button */}
                    <button
                      type="button"
                      aria-label="Close"
                      onClick={() => setEmergencyModalOpen(false)}
                      className="absolute -top-3.5 -right-3.5 w-8 h-8 rounded-full bg-[#018AAE] hover:bg-[#075954] text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105 cursor-pointer z-20"
                    >
                      <X className="w-4 h-4" />
                    </button>

                    <div className="space-y-6 pt-1">
                    {/* 24/7 Helpline */}
                    <div>
                      <h4 className="text-lg font-bold text-[#018AAE] mb-2 tracking-wide flex items-center gap-2">
                        <PhoneCall className="w-4 h-4" />
                        24/7 Helpline
                      </h4>
                      <a
                        href="tel:7982897603"
                        className="text-base font-bold text-slate-900 hover:text-[#018AAE] transition-colors block"
                      >
                        +91 7982897603
                      </a>
                    </div>

                    {/* Casualty & Reception */}
                    <div>
                      <h4 className="text-lg font-bold text-[#018AAE] mb-2 tracking-wide">
                        Casualty &amp; Reception
                      </h4>
                      <div className="space-y-1 text-sm font-semibold text-slate-800">
                        <a href="tel:7982897603" className="block hover:text-[#018AAE] transition-colors">+91 7982897603 (24x7)</a>
                        <a href="tel:8423934205" className="block hover:text-[#018AAE] transition-colors">8423934205 / 6388554517 (Desk)</a>
                      </div>
                    </div>

                    {/* Emergency Ambulance */}
                    <div>
                      <h4 className="text-lg font-bold text-rose-600 mb-2 tracking-wide">
                        Emergency Ambulance
                      </h4>
                      <a
                        href="tel:7982897603"
                        className="text-base font-bold text-rose-600 hover:text-rose-700 transition-colors block"
                      >
                        +91 7982897603
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Backdrop & Centered Popups when open on Mobile */}
      {(emergencyModalOpen || quickSearchModalOpen) && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          {emergencyModalOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 relative text-center animate-in zoom-in-95 duration-150"
            >
              <button
                type="button"
                onClick={() => setEmergencyModalOpen(false)}
                className="absolute -top-3.5 -right-3.5 w-8 h-8 rounded-full bg-[#018AAE] text-white flex items-center justify-center shadow-lg"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-6 pt-1">
                <div>
                  <h4 className="text-lg font-bold text-[#018AAE] mb-2">24/7 Helpline</h4>
                  <a href="tel:7982897603" className="text-sm font-semibold text-slate-800 block hover:text-[#018AAE] transition-colors">+91 7982897603</a>
                </div>
                <div>
                  <h4 className="text-lg font-bold text-[#018AAE] mb-2">Casualty &amp; Reception</h4>
                  <div className="space-y-1 text-sm font-semibold text-slate-800">
                    <a href="tel:7982897603" className="block hover:text-[#018AAE] transition-colors">+91 7982897603 (24x7)</a>
                    <a href="tel:8423934205" className="block hover:text-[#018AAE] transition-colors">8423934205 / 6388554517 (Desk)</a>
                  </div>
                </div>
                <div>
                  <h4 className="text-lg font-bold text-[#018AAE] mb-2">Emergency Ambulance</h4>
                  <a href="tel:7982897603" className="text-sm font-semibold text-rose-600 block hover:text-rose-700 transition-colors">+91 7982897603</a>
                </div>
              </div>
            </div>
          )}

          {quickSearchModalOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 relative text-left animate-in zoom-in-95 duration-150"
            >
              <button
                type="button"
                onClick={() => setQuickSearchModalOpen(false)}
                className="absolute -top-3.5 -right-3.5 w-8 h-8 rounded-full bg-[#018AAE] text-white flex items-center justify-center shadow-lg"
              >
                <X className="w-4 h-4" />
              </button>

              <h3 className="text-lg font-bold text-slate-900 text-center mb-5">
                Quick Search
              </h3>

              <form onSubmit={handleQuickSearchSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Department
                  </label>
                  <select
                    value={searchDept}
                    onChange={(e) => {
                      setSearchDept(e.target.value);
                      setSearchDoctor('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white"
                  >
                    <option value="">Select Department</option>
                    {departmentsData.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Doctor
                  </label>
                  <select
                    value={searchDoctor}
                    onChange={(e) => setSearchDoctor(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-800 bg-white"
                  >
                    <option value="">Select Doctor</option>
                    {filteredDoctors.map((doc) => (
                      <option key={doc.id} value={doc.name}>{doc.name}</option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full mt-5 py-3 rounded-xl bg-[#E06D2D] text-white font-bold text-sm shadow-md"
                >
                  Search
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
