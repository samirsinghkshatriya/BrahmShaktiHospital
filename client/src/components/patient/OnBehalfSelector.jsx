import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

/**
 * Reusable selector rendered inside Blood & Pharmacy forms when the user is
 * authenticated and has saved family members, enabling requests on their behalf.
 */
export default function OnBehalfSelector({ selectedMemberId, onSelectMember }) {
  const { isAuthenticated, user } = useAuth();
  const [searchParams] = useSearchParams();
  const [members, setMembers] = useState([]);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'patient') return;
    let cancelled = false;
    api
      .get('/family/members')
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.success && Array.isArray(res.data.data) ? res.data.data : [];
        setMembers(list);

        const preMemberId = searchParams.get('memberId');
        if (preMemberId && list.length > 0) {
          const match = list.find((m) => String(m._id) === String(preMemberId));
          if (match) {
            onSelectMember?.(match);
          }
        }
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user?.role]);

  if (!isAuthenticated || user?.role !== 'patient' || members.length === 0) {
    return null;
  }

  return (
    <div className="p-3.5 rounded-2xl bg-[#F0FBFC] border border-[#B6EEF6] space-y-2">
      <div className="flex items-center gap-2 text-xs font-black text-[#0B2545]">
        <Users className="w-4 h-4 text-[#018AAE] shrink-0" />
        <span>Who is this request for?</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSelectMember?.(null)}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
            !selectedMemberId
              ? 'bg-[#018AAE] text-white border-[#018AAE] shadow-2xs'
              : 'bg-white text-slate-700 border-slate-200 hover:border-[#018AAE]'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Myself ({user?.name?.split(' ')[0] || 'Self'})</span>
        </button>

        {members.map((m) => {
          const active = String(selectedMemberId) === String(m._id);
          return (
            <button
              key={m._id}
              type="button"
              onClick={() => onSelectMember?.(m)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#018AAE] text-white border-[#018AAE] shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#018AAE]'
              }`}
            >
              <span>
                {m.name} ({m.relationship})
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
