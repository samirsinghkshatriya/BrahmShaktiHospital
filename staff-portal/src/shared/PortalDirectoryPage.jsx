import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Building2, Stethoscope, Users, ArrowRight } from 'lucide-react';

const PORTALS = [
  {
    title: 'Super Admin Portal',
    desc: 'System-wide governance, Admin provisioning, RBAC & security audit logs.',
    to: '/super-admin/login',
    icon: ShieldCheck,
    accent: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:border-indigo-400'
  },
  {
    title: 'Hospital Admin Portal',
    desc: 'Doctor & Staff account provisioning, appointments, blood bank, pharmacy & billing.',
    to: '/admin/login',
    icon: Building2,
    accent: 'bg-[#E6F7FA] text-[#018AAE] border-[#B6EEF6] hover:border-[#018AAE]'
  },
  {
    title: 'Doctor Clinical Portal',
    desc: 'Assigned OPD consultations, schedule, and authorized patient care.',
    to: '/doctor/login',
    icon: Stethoscope,
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:border-emerald-400'
  },
  {
    title: 'Hospital Staff Portal',
    desc: 'Departmental operations for Reception, Pharmacy, Blood Bank, Lab & Billing.',
    to: '/staff/login',
    icon: Users,
    accent: 'bg-amber-50 text-amber-800 border-amber-200 hover:border-amber-400'
  }
];

export default function PortalDirectoryPage() {
  return (
    <div className="min-h-screen bg-[#F3F7FA] flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="max-w-4xl w-full space-y-8">
        <div className="text-center space-y-3">
          <img
            src="https://res.cloudinary.com/urzka7oz/image/upload/v1795869190/WhatsApp_Image_2026-11-28_at_12.03.33_PM-removebg-preview.png"
            alt="Brahm Shakti Hospital"
            className="h-14 w-auto mx-auto object-contain"
          />
          <h1 className="text-2xl sm:text-3xl font-black text-[#0B2545]">
            Brahm Shakti Hospital — Internal Operations Portals
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto">
            Select your authorized hospital portal to sign in. Internal accounts are provisioned exclusively by hospital administration.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {PORTALS.map((p) => {
            const Icon = p.icon;
            return (
              <Link
                key={p.to}
                to={p.to}
                className={`bg-white rounded-3xl border-2 p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-4 ${p.accent}`}
              >
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center shadow-xs">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-black text-[#0B2545]">{p.title}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{p.desc}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-black">
                  <span>Open Portal Login</span>
                  <ArrowRight className="w-4 h-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
