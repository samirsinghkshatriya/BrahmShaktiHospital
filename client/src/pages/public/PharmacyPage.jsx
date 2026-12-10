import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import ServiceAccessModal from '../../components/auth/ServiceAccessModal';
import { useServiceAccess } from '../../hooks/useServiceAccess';
import OnBehalfSelector from '../../components/patient/OnBehalfSelector';
import {
  Search,
  ShieldCheck,
  Clock,
  HeartHandshake,
  Headphones,
  ArrowRight,
  ShoppingCart,
  CheckCircle2,
  Loader2,
  Pill,
  Filter,
  Minus,
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  User,
  Send,
  MapPin,
  FileText,
  Truck,
  Check,
  KeyRound,
  UploadCloud,
  Trash2,
  Phone,
  Mail,
  CreditCard,
  Droplet,
  FolderOpen,
  Lock,
  FlaskConical
} from 'lucide-react';
import api from '../../services/api';
import { submitEnquiry } from '../../lib/api';
import toast from 'react-hot-toast';

const FALLBACK_MEDICINES = [
  {
    _id: 'med-1',
    name: 'Paracetamol 500mg',
    genericName: 'Used for fever, headache and mild pain.',
    category: 'Pain Relief',
    price: 35,
    stock: 120,
    color: 'from-sky-50 to-blue-100 text-sky-700'
  },
  {
    _id: 'med-2',
    name: 'Amoxicillin 500mg',
    genericName: 'Used for bacterial infections.',
    category: 'Antibiotics',
    price: 95,
    stock: 80,
    color: 'from-blue-50 to-indigo-100 text-blue-700'
  },
  {
    _id: 'med-3',
    name: 'Vitamin D3 1000 IU',
    genericName: 'For strong bones and immunity.',
    category: 'Vitamins & Supplements',
    price: 180,
    stock: 65,
    color: 'from-amber-50 to-orange-100 text-amber-700'
  },
  {
    _id: 'med-4',
    name: 'Ibuprofen 400mg',
    genericName: 'Reduces pain, inflammation & fever.',
    category: 'Pain Relief',
    price: 45,
    stock: 90,
    color: 'from-orange-50 to-rose-100 text-orange-700'
  },
  {
    _id: 'med-5',
    name: 'Metformin 500mg',
    genericName: 'For managing blood sugar.',
    category: 'Diabetes Care',
    price: 60,
    stock: 110,
    color: 'from-cyan-50 to-sky-100 text-cyan-700'
  },
  {
    _id: 'med-6',
    name: 'Cetirizine 10mg',
    genericName: 'For allergies and hay fever.',
    category: 'Others',
    price: 30,
    stock: 140,
    color: 'from-purple-50 to-fuchsia-100 text-purple-700'
  },
  {
    _id: 'med-7',
    name: 'Azithromycin 500mg',
    genericName: 'Broad-spectrum antibiotic tablets.',
    category: 'Antibiotics',
    price: 118,
    stock: 55,
    color: 'from-indigo-50 to-blue-100 text-indigo-700'
  },
  {
    _id: 'med-8',
    name: 'Pantoprazole 40mg',
    genericName: 'For acidity, GERD and gastric relief.',
    category: 'Others',
    price: 75,
    stock: 95,
    color: 'from-teal-50 to-emerald-100 text-teal-700'
  },
  {
    _id: 'med-9',
    name: 'Atorvastatin 10mg',
    genericName: 'Supports healthy cholesterol levels.',
    category: 'Others',
    price: 88,
    stock: 70,
    color: 'from-sky-50 to-cyan-100 text-sky-700'
  },
  {
    _id: 'med-10',
    name: 'Calcium + Vitamin D3',
    genericName: 'Daily bone & joint strength supplement.',
    category: 'Vitamins & Supplements',
    price: 165,
    stock: 48,
    color: 'from-amber-50 to-yellow-100 text-amber-700'
  },
  {
    _id: 'med-11',
    name: 'Glimepiride 2mg',
    genericName: 'Oral medication for Type-2 diabetes.',
    category: 'Diabetes Care',
    price: 92,
    stock: 60,
    color: 'from-emerald-50 to-teal-100 text-emerald-700'
  },
  {
    _id: 'med-12',
    name: 'Diclofenac Gel 30g',
    genericName: 'Topical relief for joint & muscle pain.',
    category: 'Pain Relief',
    price: 110,
    stock: 0,
    color: 'from-rose-50 to-orange-100 text-rose-700'
  }
];

const ITEMS_PER_PAGE = 6;
const CART_DRAFT_KEY = 'bsh_pharmacy_cart_draft';

export const PharmacyPage = ({ mode = 'landing' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const activeMode = mode;

  // Medicine Catalog & Filters State
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('in_stock'); // 'all' | 'in_stock' | 'out_of_stock'
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [sortBy, setSortBy] = useState('relevance');
  const [currentPage, setCurrentPage] = useState(1);
  const [cardQuantities, setCardQuantities] = useState({});
  const [cart, setCart] = useState(() => {
    try {
      const saved = sessionStorage.getItem(CART_DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const serviceAccess = useServiceAccess({
    serviceType: 'pharmacy',
    operation: activeMode === 'upload' ? 'pharmacy_prescription' : 'pharmacy_order',
    autoOpen: activeMode === 'upload',
    cancelFallbackPath: activeMode === 'upload' ? '/pharmacy' : null,
    onBeforeAuthRedirect: () => {
      if (cart.length > 0) {
        try {
          const minimalCart = cart.map((c) => ({
            _id: c._id,
            name: c.name,
            price: c.price,
            qty: c.qty,
            stock: c.stock,
            image: c.image
          }));
          sessionStorage.setItem(CART_DRAFT_KEY, JSON.stringify(minimalCart));
        } catch {
          // ignore storage errors
        }
      }
    }
  });

  // Prescription Upload State
  const [rxForm, setRxForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    aadhaar: '',
    bloodGroup: 'B+',
    address: '',
    pinCode: '',
    state: 'Delhi',
    paymentMode: 'cash',
    fileName: '',
    filePreviewUrl: ''
  });
  const [rxSubmitting, setRxSubmitting] = useState(false);
  const [rxSubmitted, setRxSubmitted] = useState(false);
  const [selectedFamilyMemberId, setSelectedFamilyMemberId] = useState('');

  const handleSelectFamilyMember = (member) => {
    if (!member) {
      setSelectedFamilyMemberId('');
      return;
    }
    setSelectedFamilyMemberId(member._id);
    const parts = String(member.name || '').trim().split(/\s+/);
    const firstName = parts[0] || '';
    const lastName = parts.slice(1).join(' ') || '';

    setCheckoutForm((prev) => ({
      ...prev,
      firstName: firstName || prev.firstName,
      lastName: lastName || prev.lastName,
      phone: member.phone || prev.phone,
      email: member.email || prev.email,
      bloodGroup: member.bloodGroup || prev.bloodGroup
    }));
    setRxForm((prev) => ({
      ...prev,
      firstName: firstName || prev.firstName,
      lastName: lastName || prev.lastName,
      phone: member.phone || prev.phone,
      email: member.email || prev.email,
      bloodGroup: member.bloodGroup || prev.bloodGroup
    }));
  };

  // Patient Details & Checkout Modal State (UPI Online + Email OTP Verification)
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [checkoutStep, setCheckoutStep] = useState('details'); // 'details' | 'otp'
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [paymentOtpInput, setPaymentOtpInput] = useState('');
  const [demoPaymentOtp, setDemoPaymentOtp] = useState('');
  const [completedOrder, setCompletedOrder] = useState(null);
  const [checkoutForm, setCheckoutForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    aadhaar: '',
    bloodGroup: 'B+',
    pinCode: '',
    address: '',
    paymentMode: 'upi'
  });

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await api.get('/pharmacy/products');
      if (res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
        setProducts(res.data.data);
      } else {
        setProducts(FALLBACK_MEDICINES);
      }
    } catch {
      setProducts(FALLBACK_MEDICINES);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('checkout') === 'resume' && cart.length > 0 && serviceAccess.hasAccess) {
      try {
        sessionStorage.removeItem(CART_DRAFT_KEY);
      } catch {
        // ignore
      }
      setCheckoutStep('details');
      setCheckoutModalOpen(true);
    }
  }, [location.search, serviceAccess.hasAccess]);

  useEffect(() => {
    if (activeMode === 'search' && products.length === 0) {
      fetchProducts();
    }
    if (activeMode === 'track' && !completedOrder) {
      try {
        const cached = sessionStorage.getItem('latestPharmacyOrder');
        if (cached) {
          setCompletedOrder(JSON.parse(cached));
        }
      } catch {
        // ignore parse error
      }
    }
  }, [activeMode]);

  const inStockCount = useMemo(
    () => products.filter((p) => (p.stock ?? 0) > 0).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => (p.stock ?? 0) <= 0).length,
    [products]
  );

  const categoryCounts = useMemo(() => {
    const counts = {};
    products.forEach((p) => {
      const cat = p.category || 'Others';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts);
  }, [products]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          String(p.name || '').toLowerCase().includes(q) ||
          String(p.genericName || '').toLowerCase().includes(q) ||
          String(p.category || '').toLowerCase().includes(q)
      );
    }

    if (availabilityFilter === 'in_stock') {
      list = list.filter((p) => (p.stock ?? 0) > 0);
    } else if (availabilityFilter === 'out_of_stock') {
      list = list.filter((p) => (p.stock ?? 0) <= 0);
    }

    if (selectedCategories.length > 0) {
      list = list.filter((p) => selectedCategories.includes(p.category || 'Others'));
    }

    if (sortBy === 'price_asc') {
      list.sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (b.price || 0) - (a.price || 0));
    } else if (sortBy === 'name_asc') {
      list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    }

    return list;
  }, [products, search, availabilityFilter, selectedCategories, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search, availabilityFilter, selectedCategories, sortBy]);

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const getMedKey = (item) => item?._id || item?.id || item?.sku || item?.name || '';

  const getCardQty = (key) => cardQuantities[key] || 1;

  const updateCardQty = (key, delta, maxStock) => {
    setCardQuantities((prev) => {
      const current = prev[key] || 1;
      const next = Math.max(1, Math.min(current + delta, maxStock || 99));
      return { ...prev, [key]: next };
    });
  };

  const addToCart = (product) => {
    if ((product.stock ?? 0) <= 0) {
      toast.error('Product is currently out of stock.');
      return;
    }
    const key = getMedKey(product);
    const qtyToAdd = getCardQty(key);
    setCart((prev) => {
      const existing = prev.find((c) => getMedKey(c) === key);
      if (existing) {
        return prev.map((c) =>
          getMedKey(c) === key
            ? { ...c, qty: Math.min(c.qty + qtyToAdd, product.stock || 99) }
            : c
        );
      }
      return [...prev, { ...product, _medKey: key, qty: qtyToAdd }];
    });
    toast.success(`Added ${product.name} (Qty: ${qtyToAdd})`);
  };

  const updateCartQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (getMedKey(c) !== key) return c;
          const nextQty = c.qty + delta;
          if (nextQty <= 0) return null;
          return { ...c, qty: Math.min(nextQty, c.stock || 99) };
        })
        .filter(Boolean)
    );
  };

  const removeFromCart = (key) => {
    setCart((prev) => prev.filter((c) => getMedKey(c) !== key));
  };

  const totalSelectedUnits = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalOrderAmount = cart.reduce((sum, item) => sum + (item.price || 0) * item.qty, 0);

  const handleCheckoutSendOtp = async (e) => {
    e.preventDefault();
    const cleanEmail = checkoutForm.email.trim().toLowerCase();
    if (
      !checkoutForm.firstName.trim() ||
      !checkoutForm.lastName.trim() ||
      !checkoutForm.phone.trim() ||
      !cleanEmail ||
      !cleanEmail.includes('@') ||
      !checkoutForm.aadhaar.trim() ||
      !checkoutForm.pinCode.trim() ||
      !checkoutForm.address.trim()
    ) {
      toast.error('Please fill all required patient details including a valid email address.');
      return;
    }

    setCheckoutSubmitting(true);
    try {
      const fullName = `${checkoutForm.firstName.trim()} ${checkoutForm.lastName.trim()}`;
      const res = await api.post('/auth/send-otp', {
        email: cleanEmail,
        type: 'new_patient',
        name: fullName
      });
      if (res.data?.demoOtp) {
        setDemoPaymentOtp(res.data.demoOtp);
      }
      setPaymentOtpInput('');
      setCheckoutStep('otp');
      toast.success(`UPI Payment Verification OTP sent to ${cleanEmail}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send Email OTP for payment.');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleCheckoutVerifyAndPay = async (e) => {
    e.preventDefault();
    if (!paymentOtpInput.trim() || paymentOtpInput.trim().length !== 6) {
      toast.error('Please enter the 6-digit Email OTP.');
      return;
    }

    setCheckoutSubmitting(true);
    const cleanEmail = checkoutForm.email.trim().toLowerCase();
    try {
      const verifyRes = await api.post('/auth/verify-otp', {
        email: cleanEmail,
        otp: paymentOtpInput.trim(),
        type: 'new_patient'
      });
      if (!verifyRes.data?.success) {
        toast.error(verifyRes.data?.message || 'Invalid or expired Email OTP.');
        setCheckoutSubmitting(false);
        return;
      }

      const medSummary = cart
        .map((c) => `${c.name} x${c.qty} (₹${((c.price || 0) * c.qty).toFixed(2)})`)
        .join(', ');

      await submitEnquiry({
        fullName: `${checkoutForm.firstName.trim()} ${checkoutForm.lastName.trim()}`,
        phone: checkoutForm.phone.trim(),
        email: cleanEmail,
        type: 'pharmacy_order',
        familyMemberId: selectedFamilyMemberId || undefined,
        message: `Pharmacy Order | Payment: UPI Online (Verified) | Total: ₹${totalOrderAmount.toFixed(2)} | Blood Group: ${checkoutForm.bloodGroup} | Aadhaar: ${checkoutForm.aadhaar} | Pin: ${checkoutForm.pinCode} | Address: ${checkoutForm.address} | Items: ${medSummary}`
      }).catch(() => null);

      const nowTime = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });

      const isPayingExistingOrder =
        activeMode === 'track' && completedOrder && completedOrder.paymentStatus === 'Due';

      const orderObj = isPayingExistingOrder
        ? {
            ...completedOrder,
            paymentStatus: 'Paid',
            paidAt: `Today, ${nowTime}`
          }
        : {
            orderId: `BSH-RX-${Math.floor(10000 + Math.random() * 90000)}`,
            patientName: `${checkoutForm.firstName.trim()} ${checkoutForm.lastName.trim()}`,
            phone: checkoutForm.phone.trim(),
            email: cleanEmail,
            address: checkoutForm.address.trim(),
            pinCode: checkoutForm.pinCode.trim(),
            items: [...cart],
            totalAmount: totalOrderAmount,
            adminApproved: true,
            paymentStatus: 'Paid',
            submittedAt: `Today, ${nowTime}`,
            paidAt: `Today, ${nowTime}`
          };

      setCompletedOrder(orderObj);
      sessionStorage.setItem('latestPharmacyOrder', JSON.stringify(orderObj));

      toast.success('UPI Payment verified & completed!');
      setCheckoutModalOpen(false);
      setCheckoutStep('details');
      setCart([]);
      navigate('/pharmacy/payment-success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'OTP verification failed.');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleViewFullReceipt = () => {
    if (!completedOrder) return;
    const printWin = window.open('', '_blank', 'width=760,height=680');
    if (!printWin) {
      toast.error('Please allow popups to view full receipt');
      return;
    }
    printWin.document.write(`
      <html>
        <head>
          <title>Pharmacy Receipt - ${completedOrder.orderId}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 32px; color: #0B2545; }
            .header { border-bottom: 2px solid #018AAE; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
            .title { font-size: 20px; font-weight: bold; color: #018AAE; }
            .badge { background: #D9F2E2; color: #107843; padding: 6px 14px; border-radius: 999px; font-weight: bold; font-size: 12px; }
            .box { border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
            .row { display: flex; justify-content: space-between; padding: 5px 0; font-size: 13px; }
            .total { font-size: 16px; font-weight: bold; border-top: 1px solid #cbd5e1; margin-top: 8px; padding-top: 8px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">Brahm Shakti Hospital - Pharmacy</div>
              <div style="font-size:12px;color:#475569;">Official Pharmacy Order Receipt • ${completedOrder.orderId}</div>
            </div>
            <div class="badge">Payment Successful (UPI)</div>
          </div>
          <div class="box">
            <div class="row"><span>Patient Name</span><strong>${completedOrder.patientName}</strong></div>
            <div class="row"><span>Mobile</span><strong>${completedOrder.phone}</strong></div>
            <div class="row"><span>Email</span><strong>${completedOrder.email}</strong></div>
            <div class="row"><span>Address</span><strong>${completedOrder.address} - ${completedOrder.pinCode}</strong></div>
            <div class="row"><span>Payment Time</span><strong>${completedOrder.paidAt}</strong></div>
          </div>
          <div class="box">
            ${completedOrder.items
              .map(
                (it) =>
                  `<div class="row"><span>${it.name} × ${it.qty}</span><span>₹${((it.price || 0) * it.qty).toFixed(2)}</span></div>`
              )
              .join('')}
            <div class="row total"><span>Total Paid</span><span>₹${completedOrder.totalAmount.toFixed(2)}</span></div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    printWin.document.close();
  };

  const handleTrackPayNow = async () => {
    if (!completedOrder?.adminApproved) {
      toast.error('Please wait for pharmacy admin approval before making payment.');
      return;
    }
    const cleanEmail = String(completedOrder.email || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast.error('Valid email address is required for UPI payment verification.');
      return;
    }
    setCheckoutForm((prev) => ({
      ...prev,
      email: cleanEmail,
      firstName: completedOrder.patientName.split(' ')[0] || '',
      lastName: completedOrder.patientName.split(' ').slice(1).join(' ') || '',
      phone: completedOrder.phone || ''
    }));
    setCheckoutSubmitting(true);
    try {
      const res = await api.post('/auth/send-otp', {
        email: cleanEmail,
        type: 'new_patient',
        name: completedOrder.patientName
      });
      if (res.data?.demoOtp) {
        setDemoPaymentOtp(res.data.demoOtp);
      }
      setPaymentOtpInput('');
      setCheckoutStep('otp');
      setCheckoutModalOpen(true);
      toast.success(`UPI Payment Verification OTP sent to ${cleanEmail}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send Email OTP.');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleRxFileSelect = (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be 5 MB or less.');
      return;
    }
    const isImage = file.type.startsWith('image/');
    const previewUrl = isImage ? URL.createObjectURL(file) : '';
    setRxForm((prev) => ({
      ...prev,
      fileName: file.name,
      filePreviewUrl: previewUrl
    }));
  };

  const handleRxSubmit = async (e) => {
    e.preventDefault();
    if (
      !rxForm.firstName.trim() ||
      !rxForm.lastName.trim() ||
      !rxForm.phone.trim() ||
      !rxForm.email.trim() ||
      !rxForm.aadhaar.trim() ||
      !rxForm.address.trim() ||
      !rxForm.pinCode.trim()
    ) {
      toast.error('Please fill all required patient details.');
      return;
    }
    if (!rxForm.fileName) {
      toast.error('Please upload your prescription file.');
      return;
    }

    setRxSubmitting(true);
    try {
      const fullName = `${rxForm.firstName.trim()} ${rxForm.lastName.trim()}`;
      const cleanEmail = rxForm.email.trim().toLowerCase();
      await submitEnquiry({
        fullName,
        phone: rxForm.phone.trim(),
        email: cleanEmail,
        type: 'pharmacy_prescription',
        familyMemberId: selectedFamilyMemberId || undefined,
        message: `Prescription Upload (${rxForm.fileName}) | Blood Group: ${rxForm.bloodGroup} | Aadhaar: ${rxForm.aadhaar} | Address: ${rxForm.address}, ${rxForm.state} - ${rxForm.pinCode}`
      }).catch(() => null);

      const nowTime = new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });

      const prescribedItems = [
        {
          _id: 'rx-med-1',
          name: 'Paracetamol 500mg',
          genericName: 'For Fever & Pain Relief',
          qty: 1,
          price: 25,
          image: '/assets/images/med_box_blue.jpg'
        },
        {
          _id: 'rx-med-2',
          name: 'Amoxicillin 500mg',
          genericName: 'For Bacterial Infections',
          qty: 1,
          price: 85,
          image: '/assets/images/med_bottle_orange.jpg'
        }
      ];

      const rxOrderObj = {
        orderId: `BSH-RX-${Math.floor(10000 + Math.random() * 90000)}`,
        patientName: fullName,
        phone: rxForm.phone.trim(),
        email: cleanEmail,
        address: `${rxForm.address.trim()}, ${rxForm.state}`,
        pinCode: rxForm.pinCode.trim(),
        items: prescribedItems,
        totalAmount: 110,
        adminApproved: true, // Assumed approved for development
        paymentStatus: 'Due',
        submittedAt: `Today, ${nowTime}`,
        paidAt: ''
      };

      setCompletedOrder(rxOrderObj);
      sessionStorage.setItem('latestPharmacyOrder', JSON.stringify(rxOrderObj));
      toast.success('Prescription submitted & approved! Proceed to payment.');
      navigate('/pharmacy/track');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      toast.error('Could not submit prescription. Please try again.');
    } finally {
      setRxSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)] bg-[#F0FBFC] text-slate-800 font-sans selection:bg-[#018AAE] selection:text-white w-full max-w-full overflow-x-clip min-w-0 pb-12">
      {/* 1. HERO SECTION */}
      {activeMode === 'track' ? (
        <section
          className="relative pt-16 lg:pt-20 pb-12 sm:pb-14 px-4 sm:px-6 lg:px-8 border-b border-teal-100/70 overflow-hidden bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/assets/images/pharmacy_hero_banner.jpg')"
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#F0FBFC]/95 via-[#F0FBFC]/75 to-transparent pointer-events-none" />

          <div className="max-w-6xl mx-auto relative z-10">
            <div className="max-w-2xl space-y-1.5">
              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-serif font-black text-[#0B2545] tracking-tight leading-none">
                Track Pharmacy Request
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 font-medium pt-1">
                Check the status of your pharmacy request using your Unique Request ID and Mobile Number.
              </p>
            </div>
          </div>
        </section>
      ) : activeMode === 'search' ? (
        <section
          className="relative pt-16 lg:pt-20 pb-8 sm:pb-10 px-4 sm:px-6 lg:px-8 border-b border-teal-100/70 overflow-hidden bg-cover bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/assets/images/pharmacy_hero_banner.jpg')"
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#F0FBFC]/95 via-[#F0FBFC]/75 to-transparent pointer-events-none" />

          <div className="max-w-7xl mx-auto relative z-10 space-y-4">
            <div className="max-w-xl space-y-1">
              <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-serif font-black text-[#0B2545] tracking-tight leading-none">
                Find Your Medicines
              </h1>
              <h2 className="text-lg sm:text-xl lg:text-[22px] font-serif font-bold text-[#018AAE] tracking-tight pt-0.5">
                Search, Select and Order Easily
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium pt-0.5">
                Search for your required medicine or browse from our available list.
              </p>
            </div>

            {/* Integrated Search Pill */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCurrentPage(1);
              }}
              className="max-w-xl bg-white rounded-full border border-slate-200/90 shadow-sm p-1.5 flex items-center gap-2"
            >
              <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search for medicine (e.g. Paracetamol, Crocin...)"
                className="flex-1 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none bg-transparent min-w-0"
              />
              <button
                type="submit"
                className="px-5 sm:px-6 py-2 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </button>
            </form>
          </div>
        </section>
      ) : activeMode === 'upload' ? null : (
        <section
          className="relative pt-14 lg:pt-18 pb-20 sm:pb-24 px-4 sm:px-6 lg:px-8 border-b border-teal-100/70 overflow-hidden bg-cover bg-[right_bottom] sm:bg-center bg-no-repeat"
          style={{
            backgroundImage: "url('/assets/images/pharmacy_hero_banner.jpg')"
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#F0FBFC]/95 via-[#F0FBFC]/65 to-transparent pointer-events-none" />

          <div className="max-w-7xl mx-auto relative z-10">
            <div className="max-w-xl space-y-1.5">
              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-serif font-black text-[#0B2545] tracking-tight leading-none">
                Pharmacy
              </h1>
              <h2 className="text-xl sm:text-2xl lg:text-[26px] font-serif font-bold text-[#018AAE] tracking-tight pt-0.5">
                Your Health, Our Priority.
              </h2>
              <p className="text-xs sm:text-sm md:text-base text-slate-600 font-medium leading-relaxed pt-1">
                Get medicines easily through our online pharmacy services. Choose your preferred option to continue.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 2. LANDING VIEW */}
      {activeMode === 'landing' && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-12 relative z-20 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-7">
            {/* Card 1: Search Medicines */}
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md hover:shadow-lg transition-shadow p-6 sm:p-7 flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
              <div className="w-32 h-32 sm:w-36 sm:h-36 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src="/assets/images/pharmacy_search_icon.jpg"
                  alt="Search Medicines"
                  className="w-full h-full object-contain scale-110 select-none"
                />
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2">
                <h3 className="text-2xl sm:text-[26px] font-serif font-black text-[#0B2545] leading-tight">
                  Search Medicines
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                  Find and select your medicines from our available list.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => navigate('/pharmacy/medicines')}
                    className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black shadow-sm transition-all active:scale-95 cursor-pointer"
                  >
                    <span>Search Medicines</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Card 2: Upload Prescription */}
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-md hover:shadow-lg transition-shadow p-6 sm:p-7 flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
              <div className="w-32 h-32 sm:w-36 sm:h-36 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src="/assets/images/pharmacy_rx_upload_icon.jpg"
                  alt="Upload Prescription"
                  className="w-full h-full object-contain scale-110 select-none"
                />
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2">
                <h3 className="text-2xl sm:text-[26px] font-serif font-black text-[#0B2545] leading-tight">
                  Upload Prescription
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                  Upload your prescription and we will process your request.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRxSubmitted(false);
                      navigate('/pharmacy/upload-prescription');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-7 py-2.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black shadow-sm transition-all active:scale-95 cursor-pointer"
                  >
                    <span>Upload Prescription</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 4-Feature Trust Strip (Landing only) */}
          <div className="bg-[#E2F4FA] rounded-2xl border border-[#CBEBF4] py-4 px-5 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x divide-[#CBEBF4]">
            <div className="flex items-center justify-center gap-3 px-3">
              <ShieldCheck className="w-7 h-7 text-[#018AAE] shrink-0" />
              <div className="text-xs sm:text-sm font-bold text-[#0B2545] leading-tight">
                Safe &amp; Reliable
                <br />
                Medicine Supply
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 px-3">
              <Clock className="w-7 h-7 text-[#018AAE] shrink-0" />
              <div className="text-xs sm:text-sm font-bold text-[#0B2545] leading-tight">
                Quick Processing
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 px-3">
              <HeartHandshake className="w-7 h-7 text-[#018AAE] shrink-0" />
              <div className="text-xs sm:text-sm font-bold text-[#0B2545] leading-tight">
                Trusted Care
              </div>
            </div>

            <div className="flex items-center justify-center gap-3 px-3">
              <Headphones className="w-7 h-7 text-[#018AAE] shrink-0" />
              <div className="text-xs sm:text-sm font-bold text-[#0B2545] leading-tight">
                Dedicated
                <br />
                Support Team
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. FIND YOUR MEDICINES VIEW (6 PER PAGE + TOP PAGINATION + MATCHED HEIGHTS) */}
      {activeMode === 'search' && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-5 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* LEFT SIDEBAR: FILTER BY (MATCHES RIGHT COLUMN HEIGHT) */}
            <aside className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-base font-black text-[#0B2545] pb-2 border-b border-slate-100">
                  <Filter className="w-4 h-4 text-[#018AAE]" />
                  <span>Filter By</span>
                </div>

                {/* Availability */}
                <div className="space-y-2">
                  <h4 className="text-xs font-black text-[#0B2545]">Availability</h4>
                  <div className="space-y-1.5 text-xs">
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="availability"
                        checked={availabilityFilter === 'in_stock'}
                        onChange={() => setAvailabilityFilter('in_stock')}
                        className="accent-[#109D58]"
                      />
                      <span className="font-bold text-slate-800">
                        In Stock ({inStockCount})
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="availability"
                        checked={availabilityFilter === 'out_of_stock'}
                        onChange={() => setAvailabilityFilter('out_of_stock')}
                        className="accent-[#018AAE]"
                      />
                      <span className="font-medium text-slate-600">
                        Out of Stock ({outOfStockCount})
                      </span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="radio"
                        name="availability"
                        checked={availabilityFilter === 'all'}
                        onChange={() => setAvailabilityFilter('all')}
                        className="accent-[#018AAE]"
                      />
                      <span className="font-medium text-slate-600">
                        All Medicines ({products.length})
                      </span>
                    </label>
                  </div>
                </div>

                {/* Category */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-black text-[#0B2545]">Category</h4>
                  <div className="space-y-1.5 text-xs max-h-[245px] overflow-y-auto pr-1 pb-1">
                    {categoryCounts.map(([cat, count]) => (
                      <label key={cat} className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={selectedCategories.includes(cat)}
                          onChange={() => toggleCategory(cat)}
                          className="rounded border-slate-300 text-[#018AAE] focus:ring-[#018AAE] shrink-0"
                        />
                        <span className="text-slate-700 font-medium truncate">
                          {cat} ({count})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </aside>

            {/* RIGHT MAIN AREA: TOP PAGINATION + SORT + 6 MEDICINES GRID */}
            <div className="lg:col-span-9 flex flex-col justify-between space-y-4">
              {/* Top Pagination (Left) + Sort By (Right) Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-[#018AAE] hover:text-[#018AAE] disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      className={`w-8 h-8 rounded-full text-xs font-black transition-all cursor-pointer ${
                        safePage === page
                          ? 'bg-[#018AAE] text-white shadow-xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:border-[#018AAE]'
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:border-[#018AAE] hover:text-[#018AAE] disabled:opacity-40 cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2 text-xs ml-auto">
                  <span className="text-slate-600 font-semibold">Sort By:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-[#0B2545] focus:border-[#018AAE] focus:outline-hidden"
                  >
                    <option value="relevance">Relevance</option>
                    <option value="name_asc">Name: A to Z</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              {/* 6-Item Grid */}
              {loading ? (
                <div className="flex-1 bg-white rounded-2xl border border-slate-200/80 py-20 flex items-center justify-center gap-2 text-slate-500 text-sm">
                  <Loader2 className="w-5 h-5 animate-spin text-[#018AAE]" />
                  <span>Loading medicines...</span>
                </div>
              ) : paginatedProducts.length === 0 ? (
                <div className="flex-1 bg-white rounded-2xl border border-slate-200/80 py-16 text-center text-sm text-slate-500">
                  No medicines found matching your filters.
                </div>
              ) : (
                <div className="flex-1 grid grid-cols-2 xl:grid-cols-3 gap-2.5 sm:gap-3.5 auto-rows-fr">
                  {paginatedProducts.map((item, idx) => {
                    const medKey = getMedKey(item);
                    const isInStock = (item.stock ?? 0) > 0;
                    const qty = getCardQty(medKey);
                    const medImage =
                      item.image ||
                      (idx % 3 === 2
                        ? '/assets/images/med_bottle_orange.jpg'
                        : '/assets/images/med_box_blue.jpg');

                    return (
                      <div
                        key={medKey}
                        className="h-full min-h-[152px] bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-2.5 sm:p-3.5 flex flex-col sm:flex-row items-center gap-2.5 sm:gap-3.5 hover:border-[#018AAE]/40 transition-colors"
                      >
                        {/* Left Medicine Product Image */}
                        <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-xl bg-white border border-slate-100 flex items-center justify-center shrink-0 overflow-hidden p-1.5">
                          <img
                            src={medImage}
                            alt={item.name}
                            className="w-full h-full object-contain select-none"
                          />
                        </div>

                        {/* Right Details */}
                        <div className="flex-1 min-w-0 w-full text-center sm:text-left">
                          <h4 className="text-xs sm:text-sm font-black text-[#0B2545] leading-tight line-clamp-2">
                            {item.name}
                          </h4>
                          <p className="text-[10px] sm:text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-snug">
                            {item.genericName || 'Hospital-grade pharmaceutical formulation.'}
                          </p>

                          <div className="mt-1 flex items-center justify-center sm:justify-start gap-1 text-[10px] sm:text-[11px] font-bold">
                            {isInStock ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#109D58] shrink-0" />
                                <span className="text-[#109D58]">In Stock</span>
                              </>
                            ) : (
                              <span className="text-rose-600">Out of Stock</span>
                            )}
                          </div>

                          {/* Qty Stepper + Add Button */}
                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 sm:gap-2 mt-2">
                            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white px-1.5 sm:px-2 py-0.5 gap-1.5 sm:gap-2 text-xs font-bold text-[#0B2545]">
                              <button
                                type="button"
                                disabled={!isInStock}
                                onClick={() => updateCardQty(medKey, -1, item.stock)}
                                className="hover:text-[#018AAE] disabled:opacity-40 cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-3 text-center text-[11px]">{qty}</span>
                              <button
                                type="button"
                                disabled={!isInStock}
                                onClick={() => updateCardQty(medKey, 1, item.stock)}
                                className="hover:text-[#018AAE] disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              disabled={!isInStock}
                              onClick={() => addToCart(item)}
                              className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full bg-[#018AAE] hover:bg-[#007595] disabled:bg-slate-200 disabled:text-slate-400 text-white text-[11px] font-black cursor-pointer transition-colors"
                            >
                              <ShoppingCart className="w-3 h-3" />
                              <span>Add</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* BOTTOM SELECTED MEDICINES BAR (EXACT MATCH TO IMAGE 3) */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3.5 pt-1">
            <div className="flex-1 bg-white rounded-2xl border border-[#CBE7F2] shadow-xs px-4 py-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-[#0B2545]">
                  <ShoppingCart className="w-4 h-4 text-[#0B2545]" />
                  <span>Selected Medicines ({cart.length})</span>
                </div>

                {cart.length === 0 ? (
                  <span className="text-xs text-slate-400 font-medium">
                    No medicines added yet. Click &ldquo;+ Add&rdquo; on any medicine above.
                  </span>
                ) : (
                  <div className="flex flex-wrap items-center gap-3 divide-x divide-slate-200">
                    {cart.map((c, idx) => {
                      const medKey = getMedKey(c);
                      return (
                        <div
                          key={medKey}
                          className={`flex items-center gap-2.5 ${idx > 0 ? 'pl-3' : ''}`}
                        >
                          <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                            <img
                              src={c.image || (idx % 2 === 0 ? '/assets/images/med_box_blue.jpg' : '/assets/images/med_bottle_orange.jpg')}
                              alt={c.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="leading-tight">
                            <div className="text-xs font-black text-[#0B2545]">{c.name}</div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-600 font-semibold mt-0.5">
                              <button
                                type="button"
                                onClick={() => updateCartQty(medKey, -1)}
                                className="w-4 h-4 rounded-full border border-slate-200 hover:border-[#018AAE] flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-2.5 h-2.5" />
                              </button>
                              <span>Qty: {c.qty}</span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(medKey, 1)}
                                className="w-4 h-4 rounded-full border border-slate-200 hover:border-[#018AAE] flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(medKey)}
                            className="w-5 h-5 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                            title="Remove"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="text-xs sm:text-sm font-black text-[#0B2545] shrink-0 ml-auto">
                Total Items: {totalSelectedUnits}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (cart.length === 0) {
                  toast.error('Please select at least one medicine first.');
                  return;
                }
                serviceAccess.requireAccess(() => {
                  setCheckoutStep('details');
                  setPaymentOtpInput('');
                  setDemoPaymentOtp('');
                  setCheckoutModalOpen(true);
                }, '/pharmacy/medicines?checkout=resume');
              }}
              className="px-7 py-3.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black shadow-md shadow-[#018AAE]/20 inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-all active:scale-95"
            >
              <span>Continue to Patient Details</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* 4. UPLOAD PRESCRIPTION VIEW (EXACT MATCH TO REFERENCE IMAGE) */}
      {activeMode === 'upload' && (
        <div className="relative">
          {/* Top Full-Bleed Pharmacy Hero Strip behind the top cards */}
          <div
            className="h-44 sm:h-52 w-full bg-cover bg-center bg-no-repeat relative border-b border-teal-100/60"
            style={{ backgroundImage: "url('/assets/images/pharmacy_hero_banner.jpg')" }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-[#F0FBFC]/95 via-[#F0FBFC]/75 to-transparent pointer-events-none" />
          </div>

          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-36 sm:-mt-40 relative z-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* LEFT COLUMN (COL-SPAN-4): Title + Supported File Formats Card */}
              <div className="lg:col-span-4 space-y-5">
                <div className="space-y-1">
                  <h1 className="text-3xl sm:text-5xl font-serif font-black text-[#0B2545] tracking-tight leading-none">
                    Pharmacy
                  </h1>
                  <h2 className="text-lg sm:text-2xl font-serif font-bold text-[#018AAE] tracking-tight">
                    Upload Your Prescription
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed pt-0.5">
                    Simply upload your prescription and provide the required details.
                  </p>
                </div>

                {/* Supported File Formats Card */}
                <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 text-center space-y-4">
                  <h3 className="text-sm sm:text-base font-black text-[#0B2545]">
                    Supported File Formats
                  </h3>

                  <div className="grid grid-cols-4 gap-2 max-w-[240px] mx-auto">
                    {['JPG', 'PNG', 'JPEG'].map((ext) => (
                      <div key={ext} className="flex flex-col items-center">
                        <div className="w-10 h-12 rounded-lg bg-[#0284C7] text-white flex items-center justify-center text-[10px] font-black shadow-2xs">
                          {ext}
                        </div>
                      </div>
                    ))}
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-12 rounded-lg bg-[#DC2626] text-white flex items-center justify-center text-[10px] font-black shadow-2xs">
                        PDF
                      </div>
                    </div>
                  </div>

                  <div className="text-xs font-black text-[#0B2545]">
                    Max File Size: <span className="text-[#018AAE]">5 MB</span>
                  </div>

                  <div className="pt-1 flex justify-center">
                    <img
                      src="/assets/images/pharmacy_rx_upload_icon.jpg"
                      alt="Supported Prescription Upload"
                      className="w-40 h-40 object-contain select-none"
                    />
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN (COL-SPAN-8): Prescription Upload Card */}
              <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 shadow-md overflow-hidden">
                {/* Gradient Teal Header Bar */}
                <div className="bg-gradient-to-r from-[#0DAFD5] to-[#018AAE] px-5 sm:px-6 py-3.5 text-white flex items-center gap-2.5">
                  <Pill className="w-5 h-5" />
                  <h3 className="text-base sm:text-lg font-black tracking-wide">
                    Prescription Upload
                  </h3>
                </div>

                {rxSubmitted ? (
                  <div className="p-8 sm:p-12 text-center space-y-4">
                    <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
                    <h3 className="text-2xl font-serif font-black text-[#0B2545]">
                      Prescription Submitted!
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                      Our pharmacy team is verifying your prescription and will contact you at{' '}
                      <strong>{rxForm.phone}</strong> shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setRxSubmitted(false);
                        navigate('/pharmacy');
                      }}
                      className="px-7 py-2.5 rounded-full bg-[#018AAE] text-white text-xs sm:text-sm font-black cursor-pointer"
                    >
                      Back to Pharmacy
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleRxSubmit} className="p-5 sm:p-6 space-y-5">
                    {/* Drag & Drop Prescription Box */}
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleRxFileSelect(e.dataTransfer.files?.[0]);
                      }}
                      className="rounded-2xl border-2 border-dashed border-[#8CD6E8] bg-[#F7FCFE] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4"
                    >
                      <div className="flex-1 text-center space-y-2">
                        <UploadCloud className="w-10 h-10 text-[#018AAE] mx-auto" />
                        <div className="text-sm font-black text-[#0B2545]">
                          Drag &amp; Drop Your Prescription Here
                        </div>
                        <div className="text-xs text-slate-500 font-medium">or</div>
                        <label className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black shadow-xs cursor-pointer transition-colors">
                          <FolderOpen className="w-4 h-4" />
                          <span>Choose File</span>
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf,image/*,.pdf"
                            className="hidden"
                            onChange={(e) => handleRxFileSelect(e.target.files?.[0])}
                          />
                        </label>
                        <div className="text-[11px] text-slate-500 font-medium pt-0.5">
                          Supported Formats: JPG, PNG, JPEG, PDF &nbsp;|&nbsp; Max Size: 5 MB
                        </div>
                      </div>

                      {/* Right Preview Box */}
                      <div className="w-full sm:w-44 shrink-0 rounded-2xl border border-slate-200 bg-white p-3 text-center space-y-2 relative">
                        {rxForm.fileName && (
                          <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#10B958] text-white flex items-center justify-center shadow-xs">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        )}

                        {rxForm.filePreviewUrl ? (
                          <img
                            src={rxForm.filePreviewUrl}
                            alt="Prescription preview"
                            className="w-24 h-24 mx-auto object-cover rounded-lg border border-slate-100"
                          />
                        ) : (
                          <div className="w-24 h-24 mx-auto rounded-xl bg-[#F4F9FC] border border-slate-100 flex flex-col items-center justify-center text-[#018AAE] px-2">
                            <span className="text-lg font-black">Rx</span>
                            <span className="text-[10px] text-slate-500 font-medium truncate w-full mt-1">
                              {rxForm.fileName || 'No file selected'}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={!rxForm.fileName}
                          onClick={() =>
                            setRxForm((prev) => ({
                              ...prev,
                              fileName: '',
                              filePreviewUrl: ''
                            }))
                          }
                          className="w-full py-1.5 rounded-xl border border-slate-200 hover:border-rose-300 text-xs font-bold text-slate-700 hover:text-rose-600 inline-flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>

                    {/* Patient Information */}
                    <div className="space-y-3">
                      <OnBehalfSelector
                        selectedMemberId={selectedFamilyMemberId}
                        onSelectMember={handleSelectFamilyMember}
                      />
                      <div className="flex items-center gap-2 text-sm font-black text-[#0B2545]">
                        <User className="w-4 h-4 text-[#018AAE]" />
                        <span>Patient Information</span>
                      </div>

                      {/* Row 1 */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            First Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={rxForm.firstName}
                            onChange={(e) => setRxForm({ ...rxForm, firstName: e.target.value })}
                            placeholder="First name"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#018AAE] focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            Last Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={rxForm.lastName}
                            onChange={(e) => setRxForm({ ...rxForm, lastName: e.target.value })}
                            placeholder="Last name"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#018AAE] focus:outline-hidden"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            Mobile Number <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="tel"
                              required
                              maxLength={10}
                              value={rxForm.phone}
                              onChange={(e) =>
                                setRxForm({ ...rxForm, phone: e.target.value.replace(/\D/g, '') })
                              }
                              placeholder="10-digit mobile"
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#018AAE] focus:outline-hidden"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Row 2 */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            Email Address <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="email"
                              required
                              value={rxForm.email}
                              onChange={(e) => setRxForm({ ...rxForm, email: e.target.value })}
                              placeholder="email@example.com"
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#018AAE] focus:outline-hidden"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            Aadhaar Number <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <CreditCard className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              required
                              maxLength={14}
                              value={rxForm.aadhaar}
                              onChange={(e) => setRxForm({ ...rxForm, aadhaar: e.target.value })}
                              placeholder="1234 5678 9012"
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#018AAE] focus:outline-hidden"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            Blood Group <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Droplet className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <select
                              value={rxForm.bloodGroup}
                              onChange={(e) =>
                                setRxForm({ ...rxForm, bloodGroup: e.target.value })
                              }
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white focus:border-[#018AAE] focus:outline-hidden"
                            >
                              {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                                <option key={bg} value={bg}>
                                  {bg}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Row 3 */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-6">
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            Address <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              required
                              value={rxForm.address}
                              onChange={(e) => setRxForm({ ...rxForm, address: e.target.value })}
                              placeholder="House / Street, Area"
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#018AAE] focus:outline-hidden"
                            />
                          </div>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            PIN Code <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              required
                              maxLength={6}
                              value={rxForm.pinCode}
                              onChange={(e) =>
                                setRxForm({
                                  ...rxForm,
                                  pinCode: e.target.value.replace(/\D/g, '')
                                })
                              }
                              placeholder="110086"
                              className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#018AAE] focus:outline-hidden"
                            />
                          </div>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                            State <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={rxForm.state}
                            onChange={(e) => setRxForm({ ...rxForm, state: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white focus:border-[#018AAE] focus:outline-hidden"
                          >
                            {[
                              'Delhi',
                              'Haryana',
                              'Uttar Pradesh',
                              'Rajasthan',
                              'Punjab',
                              'Maharashtra',
                              'Gujarat',
                              'Karnataka'
                            ].map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Submit Prescription Button */}
                    <div className="flex justify-center pt-1">
                      <button
                        type="submit"
                        disabled={rxSubmitting}
                        className="w-full max-w-sm py-3 rounded-full bg-gradient-to-r from-[#0DAFD5] to-[#018AAE] hover:from-[#018AAE] hover:to-[#007595] text-white text-sm font-black shadow-md shadow-[#018AAE]/25 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {rxSubmitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>Submit Prescription</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 5. TRACK PHARMACY REQUEST / PAYMENT SUCCESSFUL VIEW (EXACT MATCH TO REFERENCE) */}
      {activeMode === 'track' && completedOrder && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-20 space-y-5">
          {/* 6-Step Horizontal Progress Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-4 sm:px-8 py-4 overflow-x-auto">
            <div className="grid grid-cols-6 items-start relative min-w-[640px]">
              <div className="absolute left-[8%] right-[8%] top-4 h-0.5 bg-slate-200 z-0">
                <div className="h-full bg-[#018AAE] rounded-full" style={{ width: '60%' }} />
              </div>

              {[
                { label: 'Request\nSubmitted', time: completedOrder.submittedAt || completedOrder.paidAt, status: 'done' },
                { label: 'Under Review\n(Pharmacy)', time: completedOrder.submittedAt || completedOrder.paidAt, status: 'done' },
                {
                  label: 'Approved',
                  time: completedOrder.adminApproved ? (completedOrder.submittedAt || completedOrder.paidAt) : 'Pending',
                  status: completedOrder.adminApproved ? 'done' : 'pending'
                },
                {
                  label: completedOrder.paymentStatus === 'Paid' ? 'Payment Done' : 'Payment Due',
                  time:
                    completedOrder.paymentStatus === 'Paid'
                      ? completedOrder.paidAt
                      : completedOrder.adminApproved
                      ? completedOrder.submittedAt
                      : 'Pending',
                  status: completedOrder.adminApproved ? 'active' : 'pending'
                },
                { label: 'Out for Delivery', time: 'Pending', status: 'pending' },
                { label: 'Delivered', time: 'Pending', status: 'pending' }
              ].map((st, idx) => (
                <div key={idx} className="relative z-10 flex flex-col items-center text-center px-1">
                  {st.status === 'active' ? (
                    <div className="w-8 h-8 rounded-full bg-[#018AAE] text-white flex items-center justify-center font-black text-sm shadow-sm ring-4 ring-[#B6EEF6]">
                      ₹
                    </div>
                  ) : st.status === 'done' ? (
                    <div className="w-8 h-8 rounded-full bg-[#018AAE] text-white flex items-center justify-center shadow-xs ring-4 ring-white">
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-300 text-slate-400 flex items-center justify-center ring-4 ring-white">
                      {idx === 4 ? (
                        <Truck className="w-4 h-4" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                    </div>
                  )}

                  <span
                    className={`text-[11px] mt-1.5 leading-tight whitespace-pre-line font-bold ${
                      st.status === 'pending' ? 'text-slate-500' : 'text-[#0B2545]'
                    }`}
                  >
                    {st.label}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-0.5">{st.time}</span>
                </div>
              ))}
            </div>
          </div>

          {completedOrder.paymentStatus === 'Due' ? (
            /* PAYMENT DUE VIEW (EXACT MATCH TO PRESCRIPTION TRACKING REFERENCE) */
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* Left Card: Selected Medicines */}
                <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col justify-between space-y-4">
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-base font-black text-[#0B2545]">
                      <Pill className="w-5 h-5 text-[#018AAE]" />
                      <span>Selected Medicines ({completedOrder.items.length})</span>
                    </div>

                    <div className="divide-y divide-slate-100">
                      {completedOrder.items.map((item, idx) => (
                        <div
                          key={getMedKey(item)}
                          className="py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-16 h-14 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shrink-0 p-1 overflow-hidden">
                              <img
                                src={
                                  item.image ||
                                  (idx % 2 === 0
                                    ? '/assets/images/med_box_blue.jpg'
                                    : '/assets/images/med_bottle_orange.jpg')
                                }
                                alt={item.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-sm sm:text-base font-black text-[#0B2545] truncate">
                                {item.name}
                              </h4>
                              <p className="text-xs text-slate-500 font-medium">
                                {item.genericName || 'Prescribed Medicine'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-6 sm:gap-10 ml-auto">
                            <span className="text-xs sm:text-sm font-bold text-[#0B2545] whitespace-nowrap">
                              Qty: {item.qty} {item.qty === 1 ? 'Strip' : 'Strips'}
                            </span>
                            <span className="text-sm sm:text-base font-black text-[#0B2545] whitespace-nowrap">
                              ₹ {((item.price || 0) * item.qty).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-sm sm:text-base font-black text-[#0B2545]">
                      Total Amount
                    </span>
                    <span className="text-lg sm:text-xl font-black text-[#0B2545]">
                      ₹ {completedOrder.totalAmount.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Right Card: Pay Now Securely + UPI QR */}
                <div className="lg:col-span-4 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col items-center justify-between text-center space-y-3.5">
                  <button
                    type="button"
                    disabled={!completedOrder.adminApproved || checkoutSubmitting}
                    onClick={handleTrackPayNow}
                    className={`w-full py-3 px-5 rounded-full text-sm font-black shadow-md inline-flex items-center justify-center gap-2 transition-all ${
                      completedOrder.adminApproved
                        ? 'bg-[#0284C7] hover:bg-[#0369A1] text-white shadow-sky-600/20 cursor-pointer active:scale-95'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none'
                    }`}
                  >
                    {checkoutSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                    <span>
                      {completedOrder.adminApproved
                        ? 'Pay Now Securely'
                        : 'Awaiting Admin Approval'}
                    </span>
                  </button>

                  <div className="text-xs font-bold text-[#0B2545]">
                    Scan QR Code or Pay via UPI
                  </div>

                  {/* Crisp SVG UPI QR Graphic */}
                  <div className="w-28 h-28 p-2 rounded-xl border border-slate-200 bg-white flex items-center justify-center">
                    <svg viewBox="0 0 100 100" className="w-full h-full text-[#0B2545]">
                      <rect x="6" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                      <rect x="14" y="14" width="10" height="10" fill="currentColor" />
                      <rect x="68" y="6" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                      <rect x="76" y="14" width="10" height="10" fill="currentColor" />
                      <rect x="6" y="68" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                      <rect x="14" y="76" width="10" height="10" fill="currentColor" />
                      <rect x="42" y="10" width="8" height="8" fill="currentColor" />
                      <rect x="54" y="18" width="8" height="8" fill="currentColor" />
                      <rect x="42" y="34" width="16" height="8" fill="currentColor" />
                      <rect x="10" y="42" width="14" height="8" fill="currentColor" />
                      <rect x="32" y="48" width="10" height="10" fill="currentColor" />
                      <rect x="50" y="48" width="12" height="12" fill="currentColor" />
                      <rect x="70" y="44" width="10" height="10" fill="currentColor" />
                      <rect x="84" y="54" width="8" height="12" fill="currentColor" />
                      <rect x="44" y="68" width="12" height="8" fill="currentColor" />
                      <rect x="64" y="70" width="10" height="10" fill="currentColor" />
                      <rect x="80" y="78" width="12" height="12" fill="currentColor" />
                      <rect x="46" y="84" width="14" height="8" fill="currentColor" />
                    </svg>
                  </div>

                  {/* UPI App Pills */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-black">
                    <span className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                      G Pay
                    </span>
                    <span className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-purple-700">
                      PhonePe
                    </span>
                    <span className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-sky-600">
                      Paytm
                    </span>
                    <span className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-orange-600">
                      BHIM
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B2545]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#018AAE]" />
                    <span>Secure &amp; Encrypted Payment</span>
                  </div>
                </div>
              </div>

              {/* Info Strip */}
              <div className="bg-[#DCF0FA] border border-[#BDE2F4] rounded-2xl px-4 py-2.5 flex items-center justify-center gap-2 text-xs font-semibold text-[#0B2545]">
                <span className="w-4 h-4 rounded-full bg-[#018AAE] text-white flex items-center justify-center text-[10px] font-black shrink-0">
                  i
                </span>
                <span>After successful payment, your receipt will be available here automatically.</span>
              </div>

              {/* Bottom 4-Feature Trust Strip */}
              <div className="bg-[#E2F4FA] rounded-2xl border border-[#CBEBF4] py-4 px-5 grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x divide-[#CBEBF4]">
                <div className="flex items-center justify-center gap-3 px-3">
                  <ShieldCheck className="w-6 h-6 text-[#018AAE] shrink-0" />
                  <div className="text-xs font-bold text-[#0B2545] leading-tight">
                    Safe &amp; Reliable
                    <br />
                    Medicines
                  </div>
                </div>
                <div className="flex items-center justify-center gap-3 px-3">
                  <FlaskConical className="w-6 h-6 text-[#018AAE] shrink-0" />
                  <div className="text-xs font-bold text-[#0B2545] leading-tight">
                    Quality Assured
                    <br />
                    Products
                  </div>
                </div>
                <div className="flex items-center justify-center gap-3 px-3">
                  <Clock className="w-6 h-6 text-[#018AAE] shrink-0" />
                  <div className="text-xs font-bold text-[#0B2545] leading-tight">
                    Quick
                    <br />
                    Processing
                  </div>
                </div>
                <div className="flex items-center justify-center gap-3 px-3">
                  <Headphones className="w-6 h-6 text-[#018AAE] shrink-0" />
                  <div className="text-xs font-bold text-[#0B2545] leading-tight">
                    Dedicated
                    <br />
                    Support Team
                  </div>
                </div>
              </div>
            </>
          ) : (
          /* Main White Payment Successful Card */
          <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-6 sm:p-8 space-y-6">
            {/* Green Check Emblem */}
            <div className="text-center space-y-2">
              <div className="inline-flex items-center justify-center gap-3">
                <span className="text-[#10B958] font-black text-xl select-none leading-none">
                  ╲<br />—<br />╱
                </span>
                <div className="w-16 h-16 rounded-full bg-[#10B958] text-white flex items-center justify-center shadow-lg shadow-emerald-500/25">
                  <Check className="w-9 h-9 stroke-[3]" />
                </div>
                <span className="text-[#10B958] font-black text-xl select-none leading-none">
                  ╱<br />—<br />╲
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-serif font-black text-[#0B2545]">
                Payment Successful!
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                Your payment of{' '}
                <span className="font-bold text-[#0B2545]">
                  ₹{completedOrder.totalAmount.toFixed(2)}
                </span>{' '}
                has been received.
              </p>
            </div>

            {/* 2-Column Details Boxes */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Left Box: Selected Medicines */}
              <div className="rounded-2xl bg-[#EEF7FC] border border-[#D4EBF5] p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-black text-[#0B2545]">
                    <Pill className="w-4 h-4 text-[#018AAE]" />
                    <span>Selected Medicines ({completedOrder.items.length})</span>
                  </div>

                  <div className="space-y-1.5 text-xs sm:text-sm text-[#0B2545]">
                    {completedOrder.items.map((item) => (
                      <div key={item._id} className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          &bull; {item.name} &ndash; {item.qty}{' '}
                          {item.qty === 1 ? 'Strip' : 'Strips'}
                        </span>
                        <span className="font-bold shrink-0">
                          ₹ {((item.price || 0) * item.qty).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-[#CBE4F0] flex items-center justify-between">
                  <span className="text-sm font-black text-[#0B2545]">Total Amount</span>
                  <span className="text-lg font-black text-[#0B2545]">
                    ₹ {completedOrder.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Right Box: Pickup Address & Pickup Time */}
              <div className="rounded-2xl bg-[#EEF7FC] border border-[#D4EBF5] p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#018AAE] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-black text-[#0B2545]">Pickup Address</h4>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium mt-0.5 leading-relaxed">
                      {completedOrder.address}
                      {completedOrder.pinCode ? `, ${completedOrder.pinCode}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#018AAE] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-black text-[#0B2545]">Pickup Time</h4>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium mt-0.5 leading-relaxed">
                      Mon - Sat: 9:00 AM - 7:00 PM
                      <br />
                      (Sunday Closed)
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Action Button: View Full Receipt */}
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={handleViewFullReceipt}
                className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs sm:text-sm font-black shadow-md shadow-sky-600/20 transition-all active:scale-95 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>View Full Receipt</span>
                <span>&rsaquo;</span>
              </button>
            </div>
          </div>
          )}
        </section>
      )}

      {/* 6. PATIENT DETAILS & CHECKOUT MODAL (ONLY UPI + EMAIL OTP VERIFICATION) */}
      {checkoutModalOpen && (
        <div className="fixed inset-0 z-[120] bg-slate-900/55 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[calc(100dvh-1.5rem)] overflow-y-auto my-auto">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Pill className="w-5 h-5 text-[#018AAE]" />
                <h3 className="text-base sm:text-lg font-black text-[#0B2545]">
                  {checkoutStep === 'otp'
                    ? 'Verify Email OTP for UPI Payment'
                    : 'Patient Details & Checkout'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !checkoutSubmitting && setCheckoutModalOpen(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {checkoutStep === 'otp' ? (
              <form onSubmit={handleCheckoutVerifyAndPay} className="p-6 sm:p-8 space-y-5 text-center max-w-md mx-auto">
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm text-slate-600">
                    Enter the 6-digit Email OTP sent to{' '}
                    <strong className="text-[#018AAE]">{checkoutForm.email}</strong> to confirm your UPI payment of{' '}
                    <strong className="text-[#0B2545]">₹{totalOrderAmount.toFixed(2)}</strong>.
                  </p>
                </div>

                {demoPaymentOtp && (
                  <div className="p-2.5 bg-[#E8F8FA] border border-[#BCEEF5] rounded-xl text-xs text-[#006680] flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <KeyRound className="w-4 h-4" />
                      Demo OTP:
                    </span>
                    <span className="font-mono font-black bg-white px-2.5 py-0.5 rounded border border-[#BCEEF5]">
                      {demoPaymentOtp}
                    </span>
                  </div>
                )}

                <input
                  type="text"
                  required
                  maxLength={6}
                  value={paymentOtpInput}
                  onChange={(e) => setPaymentOtpInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="• • • • • •"
                  className="w-48 mx-auto text-center font-mono text-2xl tracking-[0.35em] px-3 py-2.5 rounded-xl border-2 border-slate-300 focus:border-[#018AAE] focus:outline-hidden"
                />

                <div className="flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setCheckoutStep('details')}
                    className="px-5 py-2.5 rounded-full border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={checkoutSubmitting || paymentOtpInput.length < 6}
                    className="px-7 py-2.5 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-xs sm:text-sm font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {checkoutSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4" />
                    )}
                    <span>Verify OTP &amp; Complete Payment</span>
                  </button>
                </div>
              </form>
            ) : (
              /* Modal Form: Patient Details + UPI Only */
              <form onSubmit={handleCheckoutSendOtp} className="p-5 sm:p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {/* Left Column: Patient Information */}
                  <div className="md:col-span-6 bg-[#F7FBFE] rounded-2xl border border-slate-200/80 p-4 space-y-3">
                    <OnBehalfSelector
                      selectedMemberId={selectedFamilyMemberId}
                      onSelectMember={handleSelectFamilyMember}
                    />
                    <div className="flex items-center gap-2 text-sm font-black text-[#0B2545] pb-1.5 border-b border-slate-200/70">
                      <User className="w-4 h-4 text-[#018AAE]" />
                      <span>Patient Information</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                          First Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={checkoutForm.firstName}
                          onChange={(e) =>
                            setCheckoutForm({ ...checkoutForm, firstName: e.target.value })
                          }
                          placeholder="First name"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-[#018AAE] focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                          Last Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={checkoutForm.lastName}
                          onChange={(e) =>
                            setCheckoutForm({ ...checkoutForm, lastName: e.target.value })
                          }
                          placeholder="Last name"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-[#018AAE] focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                          Mobile Number <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          value={checkoutForm.phone}
                          onChange={(e) =>
                            setCheckoutForm({
                              ...checkoutForm,
                              phone: e.target.value.replace(/\D/g, '')
                            })
                          }
                          placeholder="10-digit number"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-[#018AAE] focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                          Email Address <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={checkoutForm.email}
                          onChange={(e) =>
                            setCheckoutForm({ ...checkoutForm, email: e.target.value })
                          }
                          placeholder="email@example.com"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-[#018AAE] focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                        Aadhaar Number <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={14}
                        value={checkoutForm.aadhaar}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, aadhaar: e.target.value })
                        }
                        placeholder="1234 5678 9012"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-[#018AAE] focus:outline-hidden"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                          Blood Group <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={checkoutForm.bloodGroup}
                          onChange={(e) =>
                            setCheckoutForm({ ...checkoutForm, bloodGroup: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold focus:border-[#018AAE] focus:outline-hidden"
                        >
                          {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                            <option key={bg} value={bg}>
                              {bg}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                          Pin Code <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          value={checkoutForm.pinCode}
                          onChange={(e) =>
                            setCheckoutForm({
                              ...checkoutForm,
                              pinCode: e.target.value.replace(/\D/g, '')
                            })
                          }
                          placeholder="110086"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-[#018AAE] focus:outline-hidden"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-[#0B2545] block mb-1">
                        Address <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={checkoutForm.address}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, address: e.target.value })
                        }
                        placeholder="House / Street, City, State"
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:border-[#018AAE] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Right Column: Order Summary + UPI Online Only */}
                  <div className="md:col-span-6 space-y-4">
                    <div className="bg-[#F7FBFE] rounded-2xl border border-slate-200/80 p-4 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-black text-[#0B2545] pb-1.5 border-b border-slate-200/70">
                        <ShoppingCart className="w-4 h-4 text-[#018AAE]" />
                        <span>Order Summary</span>
                      </div>

                      <div className="grid grid-cols-[1fr_40px_65px] text-[11px] font-bold text-slate-500 pb-1 border-b border-slate-200/60">
                        <span>Medicine Name</span>
                        <span className="text-center">Qty</span>
                        <span className="text-right">Price</span>
                      </div>

                      <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                        {cart.map((c, idx) => (
                          <div
                            key={c._id}
                            className="grid grid-cols-[1fr_40px_65px] items-center text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <img
                                src={
                                  c.image ||
                                  (idx % 2 === 0
                                    ? '/assets/images/med_box_blue.jpg'
                                    : '/assets/images/med_bottle_orange.jpg')
                                }
                                alt={c.name}
                                className="w-7 h-7 rounded bg-white border border-slate-200 object-contain shrink-0"
                              />
                              <span className="font-bold text-[#0B2545] truncate">{c.name}</span>
                            </div>
                            <span className="text-center font-semibold text-slate-700">{c.qty}</span>
                            <span className="text-right font-bold text-[#0B2545]">
                              ₹{((c.price || 0) * c.qty).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-black text-[#0B2545]">
                          Total Amount
                        </span>
                        <span className="text-base sm:text-lg font-black text-[#018AAE]">
                          ₹{totalOrderAmount.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Mode of Payment: UPI Online Only */}
                    <div className="space-y-2">
                      <label className="text-xs font-black text-[#0B2545] block">
                        Mode of Payment <span className="text-rose-500">*</span>
                      </label>
                      <div className="rounded-2xl p-3.5 border-2 border-[#018AAE] bg-[#F2FAFD] flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span className="w-4 h-4 rounded-full border border-[#018AAE] flex items-center justify-center">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#018AAE]" />
                          </span>
                          <span className="text-xs sm:text-sm font-black text-[#0B2545]">
                            UPI Online
                          </span>
                        </div>
                        <span className="text-sm font-black italic text-[#018AAE]">
                          UPI<span className="text-emerald-600">▸</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Submit Order Button */}
                <div className="flex justify-center pt-1">
                  <button
                    type="submit"
                    disabled={checkoutSubmitting}
                    className="px-8 py-3 rounded-full bg-[#018AAE] hover:bg-[#007595] text-white text-sm font-black shadow-md shadow-[#018AAE]/25 inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {checkoutSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>Pay via UPI &amp; Verify Email</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
      <ServiceAccessModal {...serviceAccess.modalProps} />
    </div>
  );
};

export default PharmacyPage;
