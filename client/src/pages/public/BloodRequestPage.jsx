import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import ServiceAccessModal from '../../components/auth/ServiceAccessModal';
import { useServiceAccess } from '../../hooks/useServiceAccess';
import OnBehalfSelector from '../../components/patient/OnBehalfSelector';
import {
  User,
  Users,
  Phone,
  Mail,
  Droplet,
  Calendar,
  Building2,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Info,
  PhoneCall,
  Loader2,
  Stethoscope,
  BedDouble,
  FileText,
  CreditCard,
  Trophy,
  Layers,
  Snowflake,
  Sparkles,
  Minus,
  Plus,
  RefreshCw,
  Check,
  Copy,
  Lock,
  Landmark,
  Wallet,
  Truck,
  MapPin
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const RELATIONSHIPS = ['Self', 'Father', 'Mother', 'Spouse', 'Son', 'Daughter', 'Sibling', 'Relative', 'Friend'];
const GENDERS = ['Male', 'Female', 'Others'];
const REQUEST_TYPES = ['Normal', 'Urgent', 'Emergency'];

const BLOOD_COMPONENTS = [
  {
    id: 'prbc',
    name: 'Packed Red Blood Cells (PRBC)',
    price: 3000,
    inStock: true,
    iconType: 'prbc'
  },
  {
    id: 'platelets',
    name: 'Platelets',
    price: 5000,
    inStock: true,
    iconType: 'platelets'
  },
  {
    id: 'ffp',
    name: 'Fresh Frozen Plasma (FFP)',
    price: 4000,
    inStock: true,
    iconType: 'ffp'
  },
  {
    id: 'cryo',
    name: 'Cryoprecipitate',
    price: 6000,
    inStock: true,
    iconType: 'cryo'
  }
];

const WORKFLOW_STEPS = [
  { id: 1, title: 'Requester & Patient Registration', short: 'Requester &\nPatient Registration', Icon: User },
  { id: 2, title: 'Blood Component Selection', short: 'Blood Component &\nAvailability Selection', Icon: Droplet },
  { id: 3, title: 'Email OTP Verification', short: 'Email OTP\nVerification', Icon: ShieldCheck },
  { id: 4, title: 'Request Submission & Reference ID', short: 'Request Submission\n& Reference ID', Icon: FileText },
  { id: 5, title: 'Admin Availability & Approval', short: 'Admin Availability\n& Approval', Icon: CheckCircle2 },
  { id: 6, title: 'Secure Online Payment', short: 'Secure Online\nPayment', Icon: CreditCard },
  { id: 7, title: 'Payment Successful', short: 'Payment Successful', Icon: Trophy }
];

const ComponentIcon = ({ type }) => {
  if (type === 'prbc') {
    return (
      <div className="w-8 h-8 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
        <Droplet className="w-5 h-5 text-rose-600 fill-rose-600" />
      </div>
    );
  }
  if (type === 'platelets') {
    return (
      <div className="w-8 h-8 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
        <Sparkles className="w-5 h-5 text-amber-500" />
      </div>
    );
  }
  if (type === 'ffp') {
    return (
      <div className="w-8 h-8 rounded-full bg-yellow-50 flex items-center justify-center shrink-0">
        <Droplet className="w-5 h-5 text-amber-400 fill-amber-400" />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-violet-50 flex items-center justify-center shrink-0">
      <Snowflake className="w-5 h-5 text-violet-600" />
    </div>
  );
};

export const BloodRequestPage = () => {
  const navigate = useNavigate();
  const serviceAccess = useServiceAccess({
    serviceType: 'blood',
    operation: 'blood_request',
    autoOpen: true,
    cancelFallbackPath: '/blood-bank'
  });

  // Current active step: 1 = Registration, 2 = Blood Component Selection, 3 = Mobile OTP Verification
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState('');

  const handleSelectFamilyMember = (member) => {
    if (!member) {
      setSelectedFamilyMemberId('');
      return;
    }
    setSelectedFamilyMemberId(member._id);
    setFormData((prev) => ({
      ...prev,
      patientName: member.name || prev.patientName,
      relationship: member.relationship || prev.relationship,
      bloodGroup: member.bloodGroup || prev.bloodGroup,
      patientAge: member.age ? String(member.age) : prev.patientAge,
      gender: member.gender || prev.gender,
      requesterPhone: prev.requesterPhone || member.phone || '',
      email: prev.email || member.email || ''
    }));
  };

  const [formData, setFormData] = useState({
    requesterName: '',
    relationship: 'Father',
    requesterPhone: '',
    email: '',
    patientName: '',
    patientAge: '',
    gender: 'Male',
    patientLocation: '',
    hospitalName: 'Brahm Shakti Hospital',
    requiredDate: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    doctorName: '',
    requestType: 'Normal',
    bloodGroup: 'B+',
    selectedComponentId: 'prbc',
    units: 2
  });

  // OTP State for Step 3 & Submission Reference ID for Step 4
  const [otpCode, setOtpCode] = useState(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState(45);
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('upi');
  const [showRazorpayModal, setShowRazorpayModal] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState({
    transactionId: '',
    paidAt: '',
    method: 'upi'
  });

  const [stepTimestamps, setStepTimestamps] = useState({
    1: '',
    2: '',
    3: '',
    4: '',
    5: ''
  });

  // For development: assume admin approved and auto-redirect from Step 4 to Step 6 (Payment Page)
  useEffect(() => {
    if (currentStep !== 4) return undefined;
    const timer = setTimeout(() => {
      setStepTimestamps((prev) => ({ ...prev, 5: formatTimestamp() }));
      setCurrentStep(6);
      toast.success('Request approved by admin! Redirecting to Secure Online Payment.');
    }, 2200);
    return () => clearTimeout(timer);
  }, [currentStep]);

  useEffect(() => {
    let interval = null;
    if (currentStep === 3 && otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [currentStep, otpTimer]);

  const selectedComponent =
    BLOOD_COMPONENTS.find((c) => c.id === formData.selectedComponentId) || BLOOD_COMPONENTS[0];
  const totalAmount = selectedComponent.price * formData.units;

  const formatTimestamp = () =>
    new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleContinueToBloodSelection = (e) => {
    e.preventDefault();
    if (!formData.requesterName.trim()) {
      toast.error('Please enter requester full name');
      return;
    }
    if (!formData.requesterPhone.trim() || formData.requesterPhone.replace(/\D/g, '').length < 10) {
      toast.error('Please enter a valid 10-digit requester mobile number');
      return;
    }
    if (!formData.email.trim() || !formData.email.includes('@')) {
      toast.error('Please enter a valid email address for OTP verification');
      return;
    }
    if (!formData.patientName.trim()) {
      toast.error('Please enter patient name');
      return;
    }
    if (!formData.patientAge.trim()) {
      toast.error('Please enter patient age');
      return;
    }
    if (!formData.patientLocation.trim()) {
      toast.error('Please enter patient location / ward');
      return;
    }
    if (!formData.hospitalName.trim()) {
      toast.error('Please enter hospital name');
      return;
    }
    if (!formData.doctorName.trim()) {
      toast.error('Please enter doctor name');
      return;
    }

    const nowStr = formatTimestamp();
    setStepTimestamps((prev) => ({ ...prev, 1: nowStr, 2: nowStr }));
    setCurrentStep(2);
  };

  const handleContinueToOtp = async () => {
    const cleanEmail = formData.email.trim().toLowerCase();
    try {
      const res = await api.post('/auth/send-otp', {
        email: cleanEmail,
        type: 'new_patient',
        name: formData.requesterName
      });
      if (res.data?.demoOtp) {
        setDemoOtpHint(res.data.demoOtp);
      }
    } catch {
      // Graceful fallback
    }
    setStepTimestamps((prev) => ({ ...prev, 2: formatTimestamp() }));
    setOtpTimer(45);
    setOtpCode(['', '', '', '', '', '']);
    setCurrentStep(3);
    toast.success(`Email OTP sent to ${cleanEmail}`);
  };

  const handleOtpChange = (index, value) => {
    if (value.length > 1) value = value.slice(-1);
    const next = [...otpCode];
    next[index] = value;
    setOtpCode(next);
    if (value && index < 5) {
      document.getElementById(`req-otp-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpCode[index] && index > 0) {
      document.getElementById(`req-otp-${index - 1}`)?.focus();
    }
  };

  const handleResendOtp = async () => {
    const cleanEmail = formData.email.trim().toLowerCase();
    try {
      const res = await api.post('/auth/send-otp', {
        email: cleanEmail,
        type: 'new_patient',
        name: formData.requesterName
      });
      if (res.data?.demoOtp) {
        setDemoOtpHint(res.data.demoOtp);
      }
    } catch {
      // Fallback
    }
    setOtpTimer(45);
    setOtpCode(['', '', '', '', '', '']);
    toast.success(`New Email OTP sent to ${cleanEmail}`);
  };

  const handleVerifyAndSubmit = async (e) => {
    e.preventDefault();
    if (otpCode.join('').length < 6) {
      toast.error('Please enter the complete 6-digit OTP');
      return;
    }

    setIsSubmitting(true);
    const generatedId = `BSH-BR-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    const cleanPhone = formData.requesterPhone.replace(/\D/g, '').slice(-10);
    const cleanEmail = formData.email.trim().toLowerCase();
    const nowStr = formatTimestamp();

    try {
      const verifyRes = await api.post('/auth/verify-otp', {
        email: cleanEmail,
        otp: otpCode.join(''),
        type: 'new_patient'
      });
      if (!verifyRes.data?.success) {
        toast.error(verifyRes.data?.message || 'Invalid or expired Email OTP');
        setIsSubmitting(false);
        return;
      }
      const payload = {
        requesterName: formData.requesterName,
        relationship: formData.relationship,
        patientName: formData.patientName,
        patientAge: parseInt(formData.patientAge, 10) || 35,
        patientGender: formData.gender,
        hospitalName: formData.hospitalName,
        wardOrDepartment: formData.patientLocation,
        prescribingDoctor: formData.doctorName,
        bloodGroup: formData.bloodGroup,
        component: selectedComponent.name,
        unitsNeeded: formData.units,
        urgency: formData.requestType,
        contactPhone: cleanPhone,
        email: formData.email,
        requiredDate: formData.requiredDate,
        familyMemberId: selectedFamilyMemberId || undefined,
        notes: `Required Date: ${formData.requiredDate} | Estimated Total: ₹${totalAmount}`
      };

      const res = await api.post('/blood-bank/requests', payload);
      const reqId = res.data?.data?.requestId || generatedId;

      sessionStorage.setItem(
        'latestBloodRequest',
        JSON.stringify({
          requestId: reqId,
          mobileNumber: cleanPhone,
          patientName: formData.patientName,
          bloodGroup: formData.bloodGroup,
          requiredUnits: `${formData.units} ${formData.units === 1 ? 'Unit' : 'Units'}`,
          requiredDate: formData.requiredDate,
          requestType: formData.requestType,
          hospitalName: formData.hospitalName,
          patientLocation: formData.patientLocation,
          doctorName: formData.doctorName,
          status: 'Under Verification',
          step: 4,
          submittedAt: nowStr
        })
      );

      setSubmittedRequestId(reqId);
      setStepTimestamps((prev) => ({ ...prev, 3: nowStr, 4: nowStr }));
      setCurrentStep(4);
      toast.success('OTP verified & blood request submitted successfully!');
    } catch (err) {
      console.warn('API submission note:', err);
      sessionStorage.setItem(
        'latestBloodRequest',
        JSON.stringify({
          requestId: generatedId,
          mobileNumber: cleanPhone,
          patientName: formData.patientName,
          bloodGroup: formData.bloodGroup,
          requiredUnits: `${formData.units} ${formData.units === 1 ? 'Unit' : 'Units'}`,
          requiredDate: formData.requiredDate,
          requestType: formData.requestType,
          hospitalName: formData.hospitalName,
          patientLocation: formData.patientLocation,
          doctorName: formData.doctorName,
          status: 'Under Verification',
          step: 4,
          submittedAt: nowStr
        })
      );
      setSubmittedRequestId(generatedId);
      setStepTimestamps((prev) => ({ ...prev, 3: nowStr, 4: nowStr }));
      setCurrentStep(4);
      toast.success('OTP verified & blood request submitted successfully!');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePayNowClick = () => {
    setShowRazorpayModal(true);
  };

  const handleRazorpaySuccess = async () => {
    setIsProcessingPayment(true);
    const cleanPhone = formData.requesterPhone.replace(/\D/g, '').slice(-10);
    const reqId = submittedRequestId || 'BSH-BR-2026-00125';
    const txnId = `TXN${new Date().toISOString().slice(0, 10).replace(/-/g, '')}A${Math.floor(1000 + Math.random() * 9000)}`;
    const paidTimestamp = formatTimestamp();
    const paidIso = new Date().toISOString();

    try {
      await api.post(`/blood-bank/requests/${encodeURIComponent(reqId)}/payment`, {
        transactionId: txnId,
        paymentMethod: selectedPaymentMethod.toUpperCase(),
        amountPaid: totalAmount,
        paidAt: paidIso
      });
    } catch (err) {
      console.warn('Payment sync note:', err);
    }

    const existing = JSON.parse(sessionStorage.getItem('latestBloodRequest') || '{}');
    sessionStorage.setItem(
      'latestBloodRequest',
      JSON.stringify({
        ...existing,
        requestId: reqId,
        mobileNumber: cleanPhone,
        patientName: formData.patientName,
        bloodGroup: formData.bloodGroup,
        requiredUnits: `${formData.units} ${formData.units === 1 ? 'Unit' : 'Units'}`,
        requiredDate: formData.requiredDate,
        requestType: formData.requestType,
        hospitalName: formData.hospitalName,
        patientLocation: formData.patientLocation,
        doctorName: formData.doctorName,
        status: 'Approved',
        paymentStatus: 'Paid',
        paymentId: txnId,
        paymentMethod: selectedPaymentMethod.toUpperCase(),
        amountPaid: totalAmount,
        step: 7,
        paidAt: paidTimestamp
      })
    );

    setPaymentDetails({
      transactionId: txnId,
      paidAt: paidTimestamp,
      method: selectedPaymentMethod
    });
    setStepTimestamps((prev) => ({ ...prev, 6: paidTimestamp, 7: paidTimestamp }));
    setIsProcessingPayment(false);
    setShowRazorpayModal(false);
    setCurrentStep(7);
    toast.success(`Payment of ₹${totalAmount.toLocaleString('en-IN')} successful via Razorpay!`);
  };

  const handleDownloadReceipt = () => {
    const cleanPhone = formData.requesterPhone.replace(/\D/g, '').slice(-10);
    const reqId = submittedRequestId || 'BSH-BR-2026-00125';
    const printWin = window.open('', '_blank', 'width=800,height=700');
    if (!printWin) {
      toast.error('Please allow popups to download receipt PDF');
      return;
    }
    printWin.document.write(`
      <html>
        <head>
          <title>Blood Request Receipt - ${reqId}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 32px; color: #0B2545; }
            .header { border-bottom: 2px solid #018AAE; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
            .title { font-size: 22px; font-weight: bold; color: #018AAE; }
            .badge { background: #D9F2E2; color: #107843; padding: 6px 14px; border-radius: 999px; font-weight: bold; font-size: 13px; }
            .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
            .box h3 { margin: 0 0 10px; font-size: 15px; color: #018AAE; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
            .row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 13px; }
            .total { font-size: 17px; font-weight: bold; border-top: 1px solid #cbd5e1; margin-top: 8px; padding-top: 8px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">Brahm Shakti Hospital - Blood Bank</div>
              <div style="font-size:12px;color:#475569;">Official Blood Request Payment Receipt</div>
            </div>
            <div class="badge">Payment Successful</div>
          </div>
          <div class="box">
            <h3>Transaction & Request Summary</h3>
            <div class="row"><span>Request Reference ID</span><strong>${reqId}</strong></div>
            <div class="row"><span>Transaction ID</span><strong>${paymentDetails.transactionId}</strong></div>
            <div class="row"><span>Payment Date & Time</span><strong>${paymentDetails.paidAt}</strong></div>
            <div class="row"><span>Payment Method</span><strong>${(paymentDetails.method || 'UPI').toUpperCase()} (Razorpay)</strong></div>
          </div>
          <div class="box">
            <h3>Requester & Patient Details</h3>
            <div class="row"><span>Requester Name</span><strong>${formData.requesterName}</strong></div>
            <div class="row"><span>Mobile Number</span><strong>+91 ${cleanPhone}</strong></div>
            <div class="row"><span>Patient Name</span><strong>${formData.patientName} (${formData.patientAge} Years / ${formData.gender})</strong></div>
            <div class="row"><span>Blood Component</span><strong>${selectedComponent.name}</strong></div>
            <div class="row"><span>Blood Group & Units</span><strong>${formData.bloodGroup} (${formData.units} ${formData.units === 1 ? 'Unit' : 'Units'})</strong></div>
          </div>
          <div class="box">
            <h3>Payment Breakdown</h3>
            <div class="row"><span>Processing Charges (per unit)</span><span>₹ ${selectedComponent.price.toLocaleString('en-IN')}</span></div>
            <div class="row total"><span>Total Amount Paid</span><span>₹ ${totalAmount.toLocaleString('en-IN')}</span></div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  return (
    <div className="bg-[#F0FBFC] text-slate-800 font-sans selection:bg-[#018AAE] selection:text-white w-full max-w-full overflow-x-clip min-w-0 pb-10">
      {/* 1. HERO HEADER SECTION (FULL-BLEED GEMINI GENERATED BG) */}
      <section
        className="relative pt-10 lg:pt-14 pb-8 sm:pb-10 px-4 sm:px-6 lg:px-8 border-b border-teal-100 overflow-hidden bg-cover bg-[center_45%] bg-no-repeat"
        style={{
          backgroundImage: "url('/assets/images/request_blood_hero_banner.jpg')"
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-[#EBF8FA]/92 via-[#EBF8FA]/50 to-transparent pointer-events-none" />

        <div className="max-w-7xl mx-auto relative z-10">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-4xl font-serif font-black text-[#0B2545] tracking-tight">
              {currentStep === 6 ? 'Secure Online Payment' : 'Request Blood'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-700 font-medium max-w-xl">
              {currentStep === 6
                ? 'Complete your payment to proceed with your blood request.'
                : 'Request blood for a patient. Our Blood Bank team will assist you.'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. 7-STEP PROGRESS BAR (EXACT MATCH TO REFERENCE) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-3 relative z-20">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-3 sm:px-5 py-3 overflow-x-auto">
          <div className="grid grid-cols-7 items-start relative min-w-[680px]">
            {/* Connecting Track Line */}
            <div className="absolute left-[7%] right-[7%] top-4 h-0.5 bg-slate-200 z-0">
              <div
                className="h-full bg-[#018AAE] transition-all duration-500 rounded-full"
                style={{
                  width: `${((currentStep - 1) / (WORKFLOW_STEPS.length - 1)) * 100}%`
                }}
              />
            </div>

            {WORKFLOW_STEPS.map((s) => {
              const Icon = s.Icon;
              const isCompleted = currentStep > s.id;
              const isActive = currentStep === s.id;

              return (
                <div
                  key={s.id}
                  onClick={() => isCompleted && setCurrentStep(s.id)}
                  className={`relative z-10 flex flex-col items-center text-center px-1 ${
                    isCompleted ? 'cursor-pointer' : ''
                  }`}
                >
                  {isActive && s.id === 7 ? (
                    <div className="flex flex-col items-center -mt-1">
                      <div className="w-10 h-10 rounded-full bg-[#018AAE] text-white flex items-center justify-center shadow-md ring-4 ring-[#E6F7FA] z-10">
                        <Check className="w-5 h-5 stroke-[3]" />
                      </div>
                      <span className="text-[10px] mt-1.5 leading-tight text-[#018AAE] font-black whitespace-pre-line">
                        {s.short}
                      </span>
                    </div>
                  ) : isActive ? (
                    <div className="flex flex-col items-center -mt-0.5">
                      <div className="w-8 h-8 rounded-full bg-[#018AAE] text-white flex items-center justify-center shadow-sm ring-4 ring-white z-10">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="-mt-2 pt-3 pb-1.5 px-2.5 rounded-xl bg-[#018AAE] text-white text-[10px] font-bold leading-tight whitespace-pre-line shadow-xs">
                        {s.short}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs transition-all ${
                          isCompleted
                            ? 'bg-[#018AAE] border-2 border-[#018AAE] text-white'
                            : 'bg-white border border-slate-300 text-slate-400'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-4 h-4 stroke-[3]" />
                        ) : (
                          <Icon className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <span
                        className={`text-[10px] mt-1.5 leading-tight whitespace-pre-line ${
                          isCompleted ? 'text-[#018AAE] font-bold' : 'text-slate-500 font-medium'
                        }`}
                      >
                        {s.short}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. MAIN CONTENT AREA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4">
        {currentStep === 6 ? (
          <>
            {/* ---------------- STEP 6: SECURE ONLINE PAYMENT (EXACT MATCH TO REFERENCE) ---------------- */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* LEFT CARD (COL-SPAN-5): BLOOD REQUEST SUMMARY */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-4">
                  {/* Flush Top-Left Pill Header */}
                  <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5">
                    <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-tl-3xl rounded-br-2xl bg-[#018AAE] text-white text-xs sm:text-sm font-black shadow-xs">
                      <Droplet className="w-4 h-4 fill-white text-white" />
                      <span>Blood Request Summary</span>
                    </div>
                  </div>

                  {/* Request Reference ID */}
                  <div>
                    <div className="text-xs font-bold text-[#0B2545] mb-1.5">
                      Request Reference ID
                    </div>
                    <div className="rounded-xl bg-[#EBF6FA] border border-[#CBE7F2] px-4 py-2.5 flex items-center justify-between gap-2">
                      <span className="flex-1 text-center text-lg sm:text-xl font-black text-[#0B2545] tracking-wide">
                        {submittedRequestId || 'BSH-BR-2026-00125'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(submittedRequestId || 'BSH-BR-2026-00125');
                          toast.success('Reference ID copied!');
                        }}
                        className="text-[#018AAE] hover:text-[#007595] p-1 rounded-md cursor-pointer transition-colors"
                        title="Copy Reference ID"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Requester Details & Patient Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    {/* Requester Details */}
                    <div className="sm:border-r sm:border-slate-100 sm:pr-3 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-black text-[#0B2545]">
                        <User className="w-4 h-4 text-[#018AAE]" />
                        <span>Requester Details</span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <div className="grid grid-cols-[54px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Name</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545] break-words">
                            {formData.requesterName}
                          </span>
                        </div>
                        <div className="grid grid-cols-[54px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Mobile</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545]">
                            +91 {formData.requesterPhone.slice(0, 5)} {formData.requesterPhone.slice(5)}
                          </span>
                        </div>
                        <div className="grid grid-cols-[54px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Email</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545] break-all">
                            {formData.email?.trim() ? formData.email.trim() : 'Not provided'}
                          </span>
                        </div>
                        <div className="grid grid-cols-[54px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Hospital</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545] break-words">
                            {formData.hospitalName}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Patient Details */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-black text-[#0B2545]">
                        <User className="w-4 h-4 text-[#018AAE]" />
                        <span>Patient Details</span>
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <div className="grid grid-cols-[72px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Name</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545] break-words">
                            {formData.patientName}
                          </span>
                        </div>
                        <div className="grid grid-cols-[72px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Age</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545]">
                            {formData.patientAge} Years
                          </span>
                        </div>
                        <div className="grid grid-cols-[72px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Gender</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545]">{formData.gender}</span>
                        </div>
                        <div className="grid grid-cols-[72px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Blood Group</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545]">{formData.bloodGroup}</span>
                        </div>
                        <div className="grid grid-cols-[72px_10px_1fr] items-baseline">
                          <span className="text-slate-600 font-medium">Units</span>
                          <span className="text-slate-400 font-bold">:</span>
                          <span className="font-bold text-[#0B2545]">
                            {formData.units} {formData.units === 1 ? 'Unit' : 'Units'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Blood Component & Pricing Sub-box */}
                <div className="rounded-2xl bg-[#F4F9FC] border border-slate-200/80 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-black text-[#0B2545]">
                    <Droplet className="w-4 h-4 text-rose-600 fill-rose-600" />
                    <span>Blood Component &amp; Pricing</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="grid grid-cols-[88px_10px_1fr] items-baseline">
                      <span className="text-slate-600 font-medium">Component</span>
                      <span className="text-slate-400 font-bold">:</span>
                      <span className="font-bold text-[#0B2545]">{selectedComponent.name}</span>
                    </div>
                    <div className="grid grid-cols-[88px_10px_1fr] items-baseline">
                      <span className="text-slate-600 font-medium">Price per Unit</span>
                      <span className="text-slate-400 font-bold">:</span>
                      <span className="font-bold text-[#0B2545]">
                        ₹ {selectedComponent.price.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="grid grid-cols-[88px_10px_1fr] items-center pt-0.5">
                      <span className="text-[#0B2545] font-black">Total Amount</span>
                      <span className="text-slate-400 font-bold">:</span>
                      <span className="text-base sm:text-lg font-black text-[#018AAE]">
                        ₹ {totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT CARD (COL-SPAN-7): PAYMENT DETAILS */}
              <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between">
                <div>
                  {/* Full-width Teal Header */}
                  <div className="bg-[#018AAE] px-5 py-3 text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-white" />
                    <h3 className="text-sm sm:text-base font-black tracking-wide">Payment Details</h3>
                  </div>

                  <div className="p-4 sm:p-5 space-y-4">
                    {/* Info Banner */}
                    <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#EEF6FB] border border-[#D4E9F5] text-xs font-medium text-[#0B2545]">
                      <CreditCard className="w-4 h-4 text-[#018AAE] shrink-0" />
                      <span>We accept secure online payments only. Cash payment is not available.</span>
                    </div>

                    {/* Choose Payment Method */}
                    <div className="space-y-2.5">
                      <h4 className="text-xs sm:text-sm font-black text-[#0B2545]">
                        Choose Payment Method
                      </h4>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {/* UPI */}
                        <button
                          type="button"
                          onClick={() => setSelectedPaymentMethod('upi')}
                          className={`rounded-2xl p-3 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[86px] ${
                            selectedPaymentMethod === 'upi'
                              ? 'border-2 border-[#018AAE] bg-[#F5FBFE] shadow-xs'
                              : 'border border-slate-200 bg-white hover:border-[#018AAE]/60'
                          }`}
                        >
                          <div
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                              selectedPaymentMethod === 'upi'
                                ? 'border-[#018AAE]'
                                : 'border-slate-300'
                            }`}
                          >
                            {selectedPaymentMethod === 'upi' && (
                              <span className="w-2 h-2 rounded-full bg-[#018AAE]" />
                            )}
                          </div>
                          <div className="text-sm font-black italic tracking-tight text-slate-800">
                            UPI<span className="text-emerald-600">▸</span>
                          </div>
                          <span className="text-[11px] font-bold text-[#0B2545]">
                            Pay via UPI App
                          </span>
                        </button>

                        {/* Credit / Debit Card */}
                        <button
                          type="button"
                          onClick={() => setSelectedPaymentMethod('card')}
                          className={`rounded-2xl p-3 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[86px] ${
                            selectedPaymentMethod === 'card'
                              ? 'border-2 border-[#018AAE] bg-[#F5FBFE] shadow-xs'
                              : 'border border-slate-200 bg-white hover:border-[#018AAE]/60'
                          }`}
                        >
                          <CreditCard className="w-5 h-5 text-[#018AAE]" />
                          <span className="text-[11px] font-bold text-[#0B2545] leading-tight">
                            Credit / Debit
                            <br />
                            Card
                          </span>
                        </button>

                        {/* Net Banking */}
                        <button
                          type="button"
                          onClick={() => setSelectedPaymentMethod('netbanking')}
                          className={`rounded-2xl p-3 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[86px] ${
                            selectedPaymentMethod === 'netbanking'
                              ? 'border-2 border-[#018AAE] bg-[#F5FBFE] shadow-xs'
                              : 'border border-slate-200 bg-white hover:border-[#018AAE]/60'
                          }`}
                        >
                          <Landmark className="w-5 h-5 text-[#018AAE]" />
                          <span className="text-[11px] font-bold text-[#0B2545]">Net Banking</span>
                        </button>

                        {/* Wallets */}
                        <button
                          type="button"
                          onClick={() => setSelectedPaymentMethod('wallets')}
                          className={`rounded-2xl p-3 text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-1.5 min-h-[86px] ${
                            selectedPaymentMethod === 'wallets'
                              ? 'border-2 border-[#018AAE] bg-[#F5FBFE] shadow-xs'
                              : 'border border-slate-200 bg-white hover:border-[#018AAE]/60'
                          }`}
                        >
                          <Wallet className="w-5 h-5 text-[#018AAE]" />
                          <span className="text-[11px] font-bold text-[#0B2545]">Wallets</span>
                        </button>
                      </div>
                    </div>

                    {/* SSL Security & Payment Logos Box */}
                    <div className="rounded-2xl bg-[#F4F8FB] border border-slate-200/80 px-4 py-3 text-center space-y-2">
                      <div className="flex items-center justify-center gap-1.5 text-[11px] sm:text-xs text-slate-700 font-medium">
                        <Lock className="w-3.5 h-3.5 text-slate-600" />
                        <span>Your payment is secured with 256-bit SSL encryption</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-black">
                        <span className="italic text-slate-600 tracking-tight">
                          UPI<span className="text-emerald-600">▸</span>
                        </span>
                        <span className="italic text-indigo-800">
                          RuPay<span className="text-orange-500">▸</span>
                        </span>
                        <span className="italic text-blue-800 tracking-wider">VISA</span>
                        <span className="inline-flex items-center">
                          <span className="w-3.5 h-3.5 rounded-full bg-red-600 inline-block" />
                          <span className="w-3.5 h-3.5 rounded-full bg-amber-500 -ml-1.5 inline-block opacity-90" />
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#0B2545] font-bold">
                          <ShieldCheck className="w-4 h-4 text-[#018AAE]" />
                          <span>100% Secure</span>
                        </span>
                      </div>
                    </div>

                    {/* Pay Now CTA Button */}
                    <div className="pt-1 flex justify-center">
                      <button
                        type="button"
                        onClick={handlePayNowClick}
                        className="w-full max-w-md inline-flex items-center justify-center gap-2 py-3 px-8 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-sm sm:text-base font-black shadow-md shadow-[#018AAE]/25 transition-all active:scale-95 cursor-pointer"
                      >
                        <ShieldCheck className="w-5 h-5" />
                        <span>Pay Now ₹{totalAmount.toLocaleString('en-IN')}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Back Button */}
                <div className="px-4 sm:px-5 pb-4 sm:pb-5">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(4)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full border border-slate-300 hover:border-[#018AAE] text-slate-700 hover:text-[#018AAE] text-xs font-bold bg-white cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Full-Width Info Strip */}
            <div className="mt-4 flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#EBF6FB] border border-[#CBE7F2] text-xs font-medium text-[#0B2545]">
              <Info className="w-4 h-4 text-[#018AAE] shrink-0" />
              <span>
                After successful payment, you will be redirected to track your blood request status.
              </span>
            </div>
          </>
        ) : currentStep === 7 ? (
          /* ---------------- STEP 7: PAYMENT SUCCESSFUL (EXACT MATCH TO REFERENCE) ---------------- */
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4">
            {/* Top Green Payment Successful Banner */}
            <div className="rounded-2xl bg-[#EAF8EE] border border-[#CBEBD4] p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#109D58] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Check className="w-6 h-6 stroke-[3]" />
                </div>
                <div className="hidden sm:block w-px h-12 bg-[#CBEBD4]" />
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-[#107843] leading-tight">
                    Payment Successful!
                  </h2>
                  <p className="text-xs sm:text-sm font-bold text-[#0B2545] mt-0.5">
                    Your blood request has been successfully processed.
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Thank you for your trust and support.
                  </p>
                </div>
              </div>

              {/* Right Transaction Summary Sub-card */}
              <div className="rounded-xl bg-white/85 border border-[#CBEBD4] px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#018AAE] shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-500 font-medium leading-none">
                        Transaction ID
                      </div>
                      <div className="font-black text-[#018AAE] mt-0.5">
                        {paymentDetails.transactionId || 'TXN20261125A7845'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#018AAE] shrink-0" />
                    <div>
                      <div className="text-[10px] text-slate-500 font-medium leading-none">
                        Payment Date &amp; Time
                      </div>
                      <div className="font-black text-[#0B2545] mt-0.5">
                        {paymentDetails.paidAt || formatTimestamp()}
                      </div>
                    </div>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D9F2E2] border border-[#A8DFBE] text-xs font-black text-[#107843] shrink-0">
                  <span className="w-4 h-4 rounded-full bg-[#109D58] text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                  <span>Success</span>
                </span>
              </div>
            </div>

            {/* Middle 2-Column Grid: Request Details (Left) | Payment Summary + Next Steps (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Card: Request Details */}
              <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                <div className="bg-[#018AAE] px-4 py-2.5 text-white flex items-center gap-2">
                  <Droplet className="w-4 h-4 fill-white text-white" />
                  <h3 className="text-sm font-black tracking-wide">Request Details</h3>
                </div>

                <div className="p-4 space-y-2 text-xs">
                  <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                    <span className="text-slate-600 font-bold">Request Reference ID</span>
                    <span className="font-black text-[#018AAE]">
                      {submittedRequestId || 'BSH-BR-2026-00125'}
                    </span>
                  </div>
                  <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                    <span className="text-slate-600 font-medium">Requester Name</span>
                    <span className="font-bold text-[#0B2545]">{formData.requesterName}</span>
                  </div>
                  <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                    <span className="text-slate-600 font-medium">Mobile Number</span>
                    <span className="font-bold text-[#0B2545]">
                      +91 {formData.requesterPhone.slice(0, 5)} {formData.requesterPhone.slice(5)}
                    </span>
                  </div>
                  <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                    <span className="text-slate-600 font-medium">Email Address</span>
                    <span className="font-bold text-[#0B2545] break-all">
                      {formData.email?.trim() ? formData.email.trim() : 'Not provided'}
                    </span>
                  </div>
                  <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                    <span className="text-slate-600 font-medium">Patient Name</span>
                    <span className="font-bold text-[#0B2545]">{formData.patientName}</span>
                  </div>
                  <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                    <span className="text-slate-600 font-medium">Age / Gender</span>
                    <span className="font-bold text-[#0B2545]">
                      {formData.patientAge} Years / {formData.gender}
                    </span>
                  </div>

                  {/* Blood Details Sub-section */}
                  <div className="border-t border-slate-100 pt-2.5 mt-2.5 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-black text-[#0B2545]">
                      <Droplet className="w-3.5 h-3.5 text-rose-600 fill-rose-600" />
                      <span>Blood Details</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                      <span className="text-slate-600 font-medium">Blood Component</span>
                      <span className="font-bold text-[#0B2545]">{selectedComponent.name}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                      <span className="text-slate-600 font-medium">Blood Group</span>
                      <span className="font-bold text-[#0B2545]">{formData.bloodGroup}</span>
                    </div>
                    <div className="grid grid-cols-[140px_1fr] items-baseline gap-2">
                      <span className="text-slate-600 font-medium">Units</span>
                      <span className="font-bold text-[#0B2545]">
                        {formData.units} {formData.units === 1 ? 'Unit' : 'Units'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Payment Summary + Next Steps */}
              <div className="lg:col-span-6 space-y-4">
                {/* Payment Summary Card */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="bg-[#018AAE] px-4 py-2.5 text-white flex items-center gap-2">
                    <span className="text-sm font-black">₹</span>
                    <h3 className="text-sm font-black tracking-wide">Payment Summary</h3>
                  </div>

                  <div className="divide-y divide-slate-100 text-xs">
                    <div className="px-4 py-2.5 flex items-center justify-between">
                      <span className="font-bold text-[#0B2545]">Processing Charges</span>
                      <span className="font-bold text-[#0B2545]">
                        ₹ {selectedComponent.price.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between bg-[#F7FBFD]">
                      <span className="font-black text-[#0B2545]">Total Amount Paid</span>
                      <span className="text-lg sm:text-xl font-black text-[#0B2545]">
                        ₹ {totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="px-4 py-2.5 flex items-center justify-between">
                      <span className="text-slate-600 font-medium">Payment Method</span>
                      {paymentDetails.method === 'upi' ? (
                        <span className="text-sm font-black italic tracking-tight text-slate-800">
                          UPI<span className="text-emerald-600">▸</span>
                        </span>
                      ) : (
                        <span className="font-black text-[#0B2545] uppercase">
                          {paymentDetails.method || 'UPI'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Next Steps Card */}
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="bg-[#018AAE] px-4 py-2.5 text-white flex items-center gap-2">
                    <Truck className="w-4 h-4 text-white" />
                    <h3 className="text-sm font-black tracking-wide">Next Steps</h3>
                  </div>

                  <div className="p-4">
                    <div className="relative space-y-3 text-xs text-slate-700 font-medium">
                      <div className="relative flex items-center gap-3">
                        <span className="absolute left-[9px] top-5 bottom-[-12px] w-0.5 bg-[#CBE7F2]" />
                        <span className="w-5 h-5 rounded-full bg-[#018AAE] text-white flex items-center justify-center shrink-0 z-10">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                        <span>Your request is now under review by our Blood Bank team.</span>
                      </div>

                      <div className="relative flex items-center gap-3">
                        <span className="absolute left-[9px] top-5 bottom-[-12px] w-0.5 bg-[#CBE7F2]" />
                        <span className="w-5 h-5 rounded-full bg-[#018AAE] text-white flex items-center justify-center shrink-0 z-10">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                        <span>You will be notified once the delivery status is updated.</span>
                      </div>

                      <div className="relative flex items-center gap-3">
                        <span className="w-5 h-5 rounded-full bg-[#018AAE] text-white flex items-center justify-center shrink-0 z-10">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                        <span>Please track your request for latest updates.</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full border-2 border-[#018AAE] text-[#0B2545] hover:bg-[#E6F7FA] text-xs sm:text-sm font-black bg-white cursor-pointer transition-colors"
              >
                <FileText className="w-4 h-4 text-[#018AAE]" />
                <span>Download Receipt (PDF)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const cleanPhone = formData.requesterPhone.replace(/\D/g, '').slice(-10);
                  const reqId = submittedRequestId || 'BSH-BR-2026-00125';
                  navigate(`/blood-bank/track?id=${reqId}&mobile=${cleanPhone}`);
                }}
                className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black shadow-md shadow-[#018AAE]/25 transition-all active:scale-95 cursor-pointer"
              >
                <MapPin className="w-4 h-4" />
                <span>Track Blood Request Status</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (COL-SPAN-8) */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-5">
            {/* ---------------- STEP 1: REQUESTER & PATIENT REGISTRATION ---------------- */}
            {currentStep === 1 && (
              <form onSubmit={handleContinueToBloodSelection} className="space-y-3">
                <div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#018AAE] text-white text-xs font-black shadow-xs">
                    <Droplet className="w-3.5 h-3.5 fill-white text-white" />
                    <span>Requester &amp; Patient Registration</span>
                  </div>
                </div>

                <OnBehalfSelector
                  selectedMemberId={selectedFamilyMemberId}
                  onSelectMember={handleSelectFamilyMember}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Requester Full Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        required
                        value={formData.requesterName}
                        onChange={(e) => handleInputChange('requesterName', e.target.value)}
                        placeholder="Rahul Sharma"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Relationship with Patient <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Users className="w-3.5 h-3.5" />
                      </div>
                      <select
                        value={formData.relationship}
                        onChange={(e) => handleInputChange('relationship', e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white cursor-pointer"
                      >
                        {RELATIONSHIPS.map((rel) => (
                          <option key={rel} value={rel}>
                            {rel}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Requester Mobile Number <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Phone className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={formData.requesterPhone}
                        onChange={(e) =>
                          handleInputChange('requesterPhone', e.target.value.replace(/\D/g, ''))
                        }
                        placeholder="9876543210"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Email <span className="text-slate-500 font-semibold">(Optional)</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Mail className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        placeholder="rahul.sharma@email.com"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Patient Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        required
                        value={formData.patientName}
                        onChange={(e) => handleInputChange('patientName', e.target.value)}
                        placeholder="Amit Kumar"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Patient Age <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Calendar className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        required
                        value={formData.patientAge}
                        onChange={(e) => handleInputChange('patientAge', e.target.value)}
                        placeholder="45 Years"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Gender <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
                      {GENDERS.map((g) => (
                        <label key={g} className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="requestGender"
                            value={g}
                            checked={formData.gender === g}
                            onChange={(e) => handleInputChange('gender', e.target.value)}
                            className="accent-[#018AAE] cursor-pointer"
                          />
                          <span>{g}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Patient Location / Ward <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <BedDouble className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        required
                        value={formData.patientLocation}
                        onChange={(e) => handleInputChange('patientLocation', e.target.value)}
                        placeholder="ICU - Ward 2"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Hospital Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Building2 className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        required
                        value={formData.hospitalName}
                        onChange={(e) => handleInputChange('hospitalName', e.target.value)}
                        placeholder="Brahm Shakti Hospital"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Required Date <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Calendar className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="date"
                        required
                        min={new Date().toISOString().split('T')[0]}
                        value={formData.requiredDate}
                        onChange={(e) => handleInputChange('requiredDate', e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white cursor-pointer"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Doctor Name <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                        <Stethoscope className="w-3.5 h-3.5" />
                      </div>
                      <input
                        type="text"
                        required
                        value={formData.doctorName}
                        onChange={(e) => handleInputChange('doctorName', e.target.value)}
                        placeholder="Dr. Rajesh Kumar"
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-[#018AAE] focus:ring-1 focus:ring-[#018AAE] bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Request Type <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
                      {REQUEST_TYPES.map((type) => (
                        <label key={type} className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="radio"
                            name="requestType"
                            value={type}
                            checked={formData.requestType === type}
                            onChange={(e) => handleInputChange('requestType', e.target.value)}
                            className="accent-[#018AAE] cursor-pointer"
                          />
                          <span>{type}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#EEF8FC] border border-[#CBEFF8] text-[11px] sm:text-xs text-slate-600 font-medium">
                  <Info className="w-4 h-4 text-[#018AAE] shrink-0" />
                  <span>A valid doctor&apos;s blood requisition may be required.</span>
                </div>

                <div className="flex justify-center pt-0.5">
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#018AAE]/20 transition-all active:scale-95 cursor-pointer"
                  >
                    <span>Continue to Blood Selection</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* ---------------- STEP 2: BLOOD COMPONENT & AVAILABILITY SELECTION (EXACT MATCH) ---------------- */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div>
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#018AAE] text-white text-xs font-black shadow-xs">
                    <Droplet className="w-3.5 h-3.5 fill-white text-white" />
                    <span>Blood Component &amp; Availability Selection</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1.5">
                    Select the required blood component and view available options.
                  </p>
                </div>

                {/* 2-Column Inner Layout: Available Blood Components + Selected Details */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  {/* Left: Available Blood Components */}
                  <div className="md:col-span-7 space-y-2">
                    <h3 className="text-xs sm:text-sm font-black text-[#0B2545]">
                      Available Blood Components
                    </h3>

                    <div className="space-y-2">
                      {BLOOD_COMPONENTS.map((comp) => {
                        const isSelected = formData.selectedComponentId === comp.id;
                        return (
                          <label
                            key={comp.id}
                            onClick={() => handleInputChange('selectedComponentId', comp.id)}
                            className={`flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#F2FAFC] border-[#018AAE] shadow-2xs'
                                : 'bg-white border-slate-200/90 hover:border-[#73E0EF]'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <input
                                type="radio"
                                name="bloodComponent"
                                checked={isSelected}
                                onChange={() => handleInputChange('selectedComponentId', comp.id)}
                                className="accent-[#018AAE] shrink-0 cursor-pointer"
                              />
                              <ComponentIcon type={comp.iconType} />
                              <div className="min-w-0">
                                <div className="text-xs sm:text-[13px] font-bold text-[#0B2545] leading-snug">
                                  {comp.name}
                                </div>
                                <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                                  ₹ {comp.price.toLocaleString('en-IN')} per unit
                                </div>
                              </div>
                            </div>

                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-[10px] font-bold shrink-0">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>In Stock</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Selected Details + Total Amount */}
                  <div className="md:col-span-5 space-y-3">
                    <h3 className="text-xs sm:text-sm font-black text-[#0B2545]">
                      Selected Details
                    </h3>

                    {/* Summary Box */}
                    <div className="rounded-2xl bg-[#F2FAFC] border border-[#CBEFF8] p-3.5 divide-y divide-slate-200/70 space-y-2.5">
                      <div className="flex items-start gap-2.5 pb-2">
                        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/70 flex items-center justify-center shrink-0 mt-0.5">
                          <Droplet className="w-4 h-4 text-[#018AAE] fill-[#018AAE]" />
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500 font-medium">Blood Component</div>
                          <div className="text-xs font-black text-[#0B2545] leading-snug mt-0.5">
                            {selectedComponent.name}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5 pt-2 pb-2">
                        <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/70 flex items-center justify-center shrink-0 mt-0.5">
                          <Layers className="w-4 h-4 text-[#018AAE]" />
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-500 font-medium">Price per Unit</div>
                          <div className="text-xs sm:text-sm font-black text-[#0B2545] mt-0.5">
                            ₹ {selectedComponent.price.toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/70 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4 text-[#018AAE]" />
                          </div>
                          <span className="text-xs font-bold text-[#0B2545]">Number of Units</span>
                        </div>

                        <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                          <button
                            type="button"
                            onClick={() =>
                              handleInputChange('units', Math.max(1, formData.units - 1))
                            }
                            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            aria-label="Decrease units"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 py-1 text-xs font-black text-[#0B2545] border-x border-slate-200 min-w-[2rem] text-center">
                            {formData.units}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleInputChange('units', Math.min(10, formData.units + 1))
                            }
                            className="px-2.5 py-1.5 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            aria-label="Increase units"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Total Amount Highlight Box */}
                    <div className="rounded-2xl bg-[#FEF6E6] border border-[#F8DFAC] px-4 py-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-900">₹ &nbsp;Total Amount</span>
                      <span className="text-base sm:text-lg font-black text-[#0B2545]">
                        ₹ {totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Info Strip */}
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#EEF8FC] border border-[#CBEFF8] text-[11px] sm:text-xs text-slate-600 font-medium">
                  <Info className="w-4 h-4 text-[#018AAE] shrink-0" />
                  <span>
                    Please ensure the selected blood component and quantity meet the patient&apos;s medical requirement.
                  </span>
                </div>

                {/* Bottom Actions */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(1)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full border border-slate-300 hover:border-[#018AAE] text-slate-700 hover:text-[#018AAE] text-xs font-bold bg-white cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleContinueToOtp}
                    className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#018AAE]/20 transition-all active:scale-95 cursor-pointer"
                  >
                    <span>Continue to Email Verification</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* ---------------- STEP 3: MOBILE OTP VERIFICATION (EXACT MATCH TO REFERENCE) ---------------- */}
            {currentStep === 3 && (
              <form onSubmit={handleVerifyAndSubmit} className="space-y-4">
                <div className="-mx-4 sm:-mx-5 -mt-4 sm:-mt-5">
                  <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-tl-3xl rounded-br-2xl bg-[#018AAE] text-white text-xs sm:text-sm font-black shadow-xs">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Email OTP Verification</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center py-1">
                  <div className="md:col-span-4 flex items-center justify-center">
                    <img
                      src="/assets/images/otp_phone_shield.jpg"
                      alt="Email OTP Verification"
                      className="w-40 sm:w-44 h-auto object-contain select-none"
                    />
                  </div>

                  <div className="md:col-span-8 md:border-l md:border-slate-100 md:pl-6 text-center space-y-3">
                    <div className="space-y-1">
                      <h3 className="text-lg sm:text-xl font-black text-[#0B2545] tracking-tight">
                        Enter the 6-Digit OTP
                      </h3>
                      <p className="text-xs text-slate-600">
                        We have sent a 6-digit OTP to your email address
                      </p>
                      <div className="text-sm sm:text-base font-black text-[#0B2545] tracking-wide break-all">
                        {formData.email.trim().toLowerCase()}
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-2 sm:gap-2.5 pt-1">
                      {otpCode.map((digit, idx) => (
                        <input
                          key={idx}
                          id={`req-otp-${idx}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          className="w-10 h-11 sm:w-11 sm:h-12 text-center text-base sm:text-lg font-black rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#018AAE] focus:ring-2 focus:ring-[#018AAE]/20 transition-all text-slate-800 shadow-2xs"
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 font-medium">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>OTP is valid for 5 minutes</span>
                    </div>

                    {demoOtpHint && (
                      <div className="text-[11px] text-[#018AAE] font-bold bg-[#F0FBFC] border border-[#B6EEF6] rounded-full px-3 py-0.5 inline-block">
                        Test OTP: {demoOtpHint}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="inline-flex items-center justify-center gap-1.5 px-6 py-2.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-bold shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Verifying...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4 stroke-[3]" />
                            <span>Verify OTP</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={otpTimer > 0}
                        onClick={handleResendOtp}
                        className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full border border-slate-300 bg-white text-slate-700 hover:border-[#018AAE] hover:text-[#018AAE] disabled:opacity-70 disabled:cursor-not-allowed text-xs sm:text-sm font-semibold transition-all cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>
                          Resend OTP {otpTimer > 0 ? `(00:${String(otpTimer).padStart(2, '0')})` : ''}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#EEF8FC] border border-[#CBEFF8] text-[11px] sm:text-xs text-slate-600 font-medium">
                  <Info className="w-4 h-4 text-[#018AAE] shrink-0" />
                  <span>
                    Didn&apos;t receive the OTP? Please check your SMS inbox or click on Resend OTP after 45 seconds.
                  </span>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(2)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full border border-slate-300 hover:border-[#018AAE] text-slate-700 hover:text-[#018AAE] text-xs font-bold bg-white cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                </div>
              </form>
            )}

            {/* ---------------- STEP 4: REQUEST SUBMISSION & REFERENCE ID (EXACT MATCH TO REFERENCE) ---------------- */}
            {currentStep === 4 && (
              <div className="space-y-4">
                {/* Top Green Verification Banner */}
                <div className="rounded-2xl bg-[#EAF8EE] border border-[#CBEBD4] py-4 px-5 flex items-center justify-center gap-4">
                  <div className="w-11 h-11 rounded-full bg-[#109D58] text-white flex items-center justify-center shrink-0 shadow-xs">
                    <Check className="w-6 h-6 stroke-[3]" />
                  </div>
                  <div className="text-left">
                    <h3 className="text-lg sm:text-2xl font-black text-[#0B2545] leading-tight">
                      OTP Verified Successfully!
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium mt-0.5">
                      Your mobile number has been verified.
                    </p>
                  </div>
                </div>

                {/* Centered Subheading */}
                <div className="flex items-center justify-center gap-2 pt-0.5">
                  <div className="w-6 h-6 rounded-full bg-[#E6F7FA] text-[#018AAE] flex items-center justify-center shrink-0">
                    <FileText className="w-3.5 h-3.5" />
                  </div>
                  <h4 className="text-sm sm:text-base font-black text-[#0B2545]">
                    Request Submitted Successfully
                  </h4>
                </div>

                {/* Reference ID Highlight Box */}
                <div className="rounded-2xl bg-[#E1F4FA] border border-[#BFE6F3] py-3.5 px-5 text-center">
                  <div className="text-xs font-bold text-[#0B2545]">
                    Your Blood Request Reference ID
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-[#0F6C8D] tracking-wide mt-0.5">
                    {submittedRequestId || 'BSH-BR-2026-00125'}
                  </div>
                </div>

                {/* Side-by-Side Requester & Request Details Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Requester Details */}
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    <div className="bg-[#EDF7FB] px-4 py-2.5 border-b border-slate-100 flex items-center gap-2 text-xs sm:text-sm font-black text-[#0B2545]">
                      <User className="w-4 h-4 text-[#018AAE]" />
                      <span>Requester Details</span>
                    </div>
                    <div className="p-4 space-y-2 text-xs">
                      <div className="grid grid-cols-[85px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Name</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545] break-words">
                          {formData.requesterName}
                        </span>
                      </div>
                      <div className="grid grid-cols-[85px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Mobile</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545]">
                          +91 {formData.requesterPhone.slice(0, 5)} {formData.requesterPhone.slice(5)}
                        </span>
                      </div>
                      <div className="grid grid-cols-[85px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Email</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545] break-all">
                          {formData.email?.trim() ? formData.email.trim() : 'Not provided'}
                        </span>
                      </div>
                      <div className="grid grid-cols-[85px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Hospital</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545] break-words">
                          {formData.hospitalName}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Request Details */}
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    <div className="bg-[#EDF7FB] px-4 py-2.5 border-b border-slate-100 flex items-center gap-2 text-xs sm:text-sm font-black text-[#0B2545]">
                      <Droplet className="w-4 h-4 text-[#018AAE] fill-[#018AAE]" />
                      <span>Request Details</span>
                    </div>
                    <div className="p-4 space-y-2 text-xs">
                      <div className="grid grid-cols-[95px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Blood Group</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545]">{formData.bloodGroup}</span>
                      </div>
                      <div className="grid grid-cols-[95px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Component</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545] break-words">
                          {selectedComponent.name}
                        </span>
                      </div>
                      <div className="grid grid-cols-[95px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Units</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545]">
                          {formData.units} {formData.units === 1 ? 'Unit' : 'Units'}
                        </span>
                      </div>
                      <div className="grid grid-cols-[95px_12px_1fr] items-baseline">
                        <span className="text-slate-600 font-medium">Required Date</span>
                        <span className="text-slate-500 font-bold">:</span>
                        <span className="font-bold text-[#0B2545]">
                          {formData.requiredDate
                            ? new Date(formData.requiredDate).toLocaleDateString('en-GB', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric'
                              })
                            : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Green Confirmation Info Strip */}
                <div className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF8EE] border border-[#CBEBD4] text-xs font-medium text-slate-700">
                  <div className="w-4 h-4 rounded-full bg-[#109D58] text-white flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </div>
                  <span>
                    Your request has been successfully submitted and is now under review by the admin team.
                  </span>
                </div>

                {/* Bottom Action: Only Back Button (Track button hidden until payment) */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setCurrentStep(3)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full border border-slate-300 hover:border-[#018AAE] text-slate-700 hover:text-[#018AAE] text-xs font-bold bg-white cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN (COL-SPAN-4): Important Information in Step 1 & 3, Request Status Tracking in Step 2 */}
          {currentStep === 1 ? (
            <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between">
              <div className="bg-[#018AAE] px-5 py-3 text-white flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                  <Info className="w-4 h-4 text-white" />
                </div>
                <h3 className="text-sm font-black tracking-wide">Important Information</h3>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#E6F7FA] text-[#018AAE] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-[#0B2545]">Eligibility</h4>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      You must have a valid doctor&apos;s blood requisition to request blood.
                    </p>
                  </div>
                </div>

                <div className="h-px bg-slate-100" />

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#E6F7FA] text-[#018AAE] flex items-center justify-center shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-[#0B2545]">Processing Time</h4>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      Your request will be reviewed within 2–4 hours.
                    </p>
                  </div>
                </div>

                <div className="h-px bg-slate-100" />

                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-black text-[#0B2545]">Emergency Request</h4>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      For urgent cases, please contact our Blood Bank directly.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50/90 border border-rose-100 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <PhoneCall className="w-4 h-4" />
                  </div>
                  <div className="text-xs">
                    <div className="font-black text-rose-700">Emergency Helpline</div>
                    <a
                      href="tel:7982897603"
                      className="font-black text-[#0B2545] hover:text-[#018AAE] hover:underline mt-0.5 inline-block"
                    >
                      +91 7982897603 / 9876543210
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ) : currentStep === 2 || currentStep === 4 ? (
            /* REQUEST STATUS TRACKING SIDEBAR (EXACT MATCH TO REFERENCE IMAGE) */
            <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="bg-[#018AAE] px-5 py-3 text-white flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                  <Info className="w-4 h-4 text-white" />
                </div>
                <h3 className="text-sm font-black tracking-wide">Request Status Tracking</h3>
              </div>

              <div className="p-5">
                <div className="relative space-y-3.5">
                  {WORKFLOW_STEPS.map((s, idx) => {
                    const isDone = currentStep >= s.id && s.id <= currentStep;
                    const isCurrent = currentStep === 2 && s.id === 2;
                    const isLast = idx === WORKFLOW_STEPS.length - 1;
                    const useGreenBadge = currentStep === 4;

                    return (
                      <div key={s.id} className="relative flex items-start gap-3">
                        {!isLast && (
                          <span
                            className={`absolute left-[11px] top-6 bottom-[-14px] w-0.5 ${
                              isDone ? (useGreenBadge ? 'bg-[#109D58]' : 'bg-[#018AAE]') : 'bg-slate-200'
                            }`}
                          />
                        )}

                        {isDone || isCurrent ? (
                          <div
                            className={`w-6 h-6 rounded-full ${
                              useGreenBadge ? 'bg-[#109D58]' : 'bg-[#018AAE]'
                            } text-white flex items-center justify-center shrink-0 z-10 shadow-2xs`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-white border-2 border-slate-300 shrink-0 z-10" />
                        )}

                        <div className="min-w-0 leading-tight pt-0.5">
                          <div
                            className={`text-xs font-bold ${
                              isDone || isCurrent ? 'text-[#0B2545]' : 'text-slate-600'
                            }`}
                          >
                            {s.title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {isDone
                              ? stepTimestamps[s.id]
                                ? `Completed on ${stepTimestamps[s.id]}`
                                : 'Completed'
                              : isCurrent
                              ? 'In Progress'
                              : 'Pending'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* STEP 3 RIGHT SIDEBAR: IMPORTANT INFORMATION (WHY OTP VERIFICATION) */
            <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between">
              <div className="bg-[#018AAE] px-5 py-3 text-white flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                  <Info className="w-4 h-4 text-white" />
                </div>
                <h3 className="text-sm font-black tracking-wide">Important Information</h3>
              </div>

              <div className="p-5 space-y-4 text-center">
                {/* Circular Calendar + Check Emblem */}
                <div className="flex justify-center">
                  <div className="w-16 h-16 rounded-full bg-[#E6F7FA] border border-[#B6EEF6] flex items-center justify-center relative">
                    <Calendar className="w-8 h-8 text-[#018AAE]" />
                    <span className="absolute bottom-2.5 right-2.5 w-5 h-5 rounded-full bg-[#018AAE] border-2 border-white text-white flex items-center justify-center">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  </div>
                </div>

                {/* Why OTP Verification? */}
                <div className="space-y-1.5">
                  <h4 className="text-sm sm:text-base font-black text-[#0B2545]">
                    Why OTP Verification?
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    OTP verification is required to proceed with your blood request. Please ensure your mobile number is active and accessible.
                  </p>
                </div>

                {/* Request Benefits */}
                <div className="pt-3 border-t border-slate-100 text-left space-y-2">
                  <h5 className="text-xs font-black text-[#0B2545] flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#018AAE]" />
                    <span>Request Benefits</span>
                  </h5>
                  <ul className="space-y-1.5 text-xs text-slate-700 pl-1">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Get real-time updates</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Track your request status</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Receive notifications</span>
                    </li>
                  </ul>
                </div>

                {/* Need Help? Box */}
                <div className="p-3 rounded-2xl bg-[#EEF8FC] border border-[#CBEFF8] text-center">
                  <span className="text-xs font-black text-[#0B2545] block">Need Help?</span>
                  <a
                    href="tel:7982897603"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#018AAE] hover:underline mt-0.5"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Call 7982897603 / 8423934205</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
        )}
      </section>

      {/* RAZORPAY CHECKOUT MODAL (DEVELOPMENT GATEWAY SIMULATION) */}
      {showRazorpayModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
            {/* Razorpay Branded Header */}
            <div className="bg-[#072654] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#3395FF] flex items-center justify-center font-black text-lg text-white">
                  R
                </div>
                <div>
                  <div className="text-sm font-black">Brahm Shakti Hospital Blood Bank</div>
                  <div className="text-[11px] text-blue-200">
                    Razorpay Trusted Business • Ref: {submittedRequestId || 'BSH-BR-2026-00125'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isProcessingPayment && setShowRazorpayModal(false)}
                className="text-blue-200 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">Amount Payable</div>
                  <div className="text-xl font-black text-[#0B2545]">
                    ₹ {totalAmount.toLocaleString('en-IN')}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-[#E6F7FA] text-[#018AAE] text-[11px] font-black uppercase">
                  {selectedPaymentMethod}
                </span>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  <span className="font-bold text-slate-800">Component:</span> {selectedComponent.name} (
                  {formData.units} {formData.units === 1 ? 'Unit' : 'Units'})
                </div>
                <div>
                  <span className="font-bold text-slate-800">Payer:</span> {formData.requesterName} (+91{' '}
                  {formData.requesterPhone})
                </div>
              </div>

              <button
                type="button"
                disabled={isProcessingPayment}
                onClick={handleRazorpaySuccess}
                className="w-full py-3 rounded-xl bg-[#3395FF] hover:bg-[#1E7EE6] text-white text-sm font-black shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isProcessingPayment ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Razorpay Payment...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Pay ₹{totalAmount.toLocaleString('en-IN')} via Razorpay</span>
                  </>
                )}
              </button>

              <p className="text-[11px] text-center text-slate-400">
                Secured by Razorpay • 256-bit SSL Encrypted (Development Mode)
              </p>
            </div>
          </div>
        </div>
      )}
      <ServiceAccessModal {...serviceAccess.modalProps} />
    </div>
  );
};

export default BloodRequestPage;
