import React, { useState, useEffect, useCallback, useRef } from 'react';

// Ola Maps API Configuration
const OLA_MAPS_API_KEY = 'sepySg4JWlNu8mXEyC4sjo5mctkjdookCQvXglZo';
const OLA_MAPS_BASE_URL = 'https://api.olamaps.io/places/v1';

// ─────────────────────────────────────────────────────────────────────────────
// Ola Maps Places Autocomplete — reusable, debounced, keyboard-navigable
// ─────────────────────────────────────────────────────────────────────────────
function OlaPlacesAutocomplete({ value = '', onChange, onSelect, placeholder = 'Enter city', label, icon = '📍', fetchCoordinates = false }) {
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);

  const inputRef = useRef(null);
  const dropdownRef = useRef(null);
  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  const AUTOCOMPLETE_URL = 'https://api.olamaps.io/places/v1/autocomplete';
  const DETAILS_URL = 'https://api.olamaps.io/places/v1/details';

  const fetchSuggestions = useCallback(async (input) => {
    if (!input || input.length < 2) { setSuggestions([]); setIsOpen(false); return; }
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    setIsLoading(true); setError(null);
    try {
      const params = new URLSearchParams({
        input,
        api_key: OLA_MAPS_API_KEY,
        location: '20.5937,78.9629', // center of India
        radius: '1500000',
        types: 'geocode',
        language: 'en',
      });
      const res = await fetch(`${AUTOCOMPLETE_URL}?${params}`, { signal: abortRef.current.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const preds = (data.predictions || [])
        .sort((a, b) => {
          const ai = a.description?.toLowerCase().includes('india');
          const bi = b.description?.toLowerCase().includes('india');
          return (bi ? 1 : 0) - (ai ? 1 : 0);
        })
        .slice(0, 8);
      setSuggestions(preds);
      setIsOpen(preds.length > 0);
    } catch (e) {
      if (e.name !== 'AbortError') { setError('Suggestions unavailable'); setSuggestions([]); }
    } finally { setIsLoading(false); }
  }, []);

  const fetchDetails = async (placeId) => {
    if (!fetchCoordinates || !placeId) return null;
    try {
      const res = await fetch(`${DETAILS_URL}?place_id=${encodeURIComponent(placeId)}&api_key=${OLA_MAPS_API_KEY}`);
      if (!res.ok) return null;
      const data = await res.json();
      const loc = data.result?.geometry?.location;
      return loc ? { lat: loc.lat, lng: loc.lng } : null;
    } catch { return null; }
  };

  const handleChange = (e) => {
    const v = e.target.value;
    onChange(v);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(v), 300);
  };

  const handleSelect = async (s) => {
    const name = s.description || s.structured_formatting?.main_text || '';
    onChange(name);
    setIsOpen(false); setSuggestions([]); setHighlighted(-1);
    let coords = null;
    if (fetchCoordinates && s.place_id) coords = await fetchDetails(s.place_id);
    onSelect?.({ description: name, placeId: s.place_id, coordinates: coords, raw: s });
  };

  const handleKeyDown = (e) => {
    if (!isOpen) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlighted(h => Math.min(h + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlighted(h => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter' && highlighted >= 0) { e.preventDefault(); handleSelect(suggestions[highlighted]); }
    else if (e.key === 'Escape') { setIsOpen(false); setHighlighted(-1); }
  };

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target) &&
          inputRef.current && !inputRef.current.contains(e.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => () => { clearTimeout(debounceRef.current); abortRef.current?.abort(); }, []);

  return (
    <div className="relative">
      {label && (
        <label className="block text-xs font-semibold text-sky-700 mb-2 flex items-center gap-1">
          <span>{icon}</span><span>{label}</span>
        </label>
      )}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onFocus={() => value.length >= 2 && suggestions.length > 0 && setIsOpen(true)}
          placeholder={placeholder}
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none text-sm transition-all pr-9"
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
          {isLoading
            ? <div className="w-4 h-4 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
            : value
              ? <button onClick={() => { onChange(''); setSuggestions([]); setIsOpen(false); inputRef.current?.focus(); }}
                  className="pointer-events-auto text-gray-400 hover:text-gray-600 text-xs font-bold">✕</button>
              : <span className="text-sky-400 text-sm">🔍</span>
          }
        </div>
      </div>

      {error && <div className="mt-1 text-xs text-red-500">⚠️ {error}</div>}

      {isOpen && suggestions.length > 0 && (
        <ul
          ref={dropdownRef}
          role="listbox"
          className="absolute z-50 left-0 right-0 mt-1 bg-white rounded-xl shadow-2xl border-2 border-sky-200 max-h-64 overflow-y-auto"
        >
          {suggestions.map((s, i) => {
            const main = s.structured_formatting?.main_text || s.description;
            const sub = s.structured_formatting?.secondary_text || '';
            return (
              <li
                key={s.place_id || i}
                role="option"
                aria-selected={i === highlighted}
                onClick={() => handleSelect(s)}
                onMouseEnter={() => setHighlighted(i)}
                className={`flex items-start gap-3 px-4 py-3 cursor-pointer border-b border-sky-50 last:border-b-0 transition-colors ${
                  i === highlighted ? 'bg-sky-100' : 'hover:bg-sky-50'
                }`}
              >
                <span className="text-lg mt-0.5 shrink-0">📍</span>
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900 text-sm truncate">{main}</div>
                  {sub && <div className="text-xs text-gray-500 truncate mt-0.5">{sub}</div>}
                </div>
              </li>
            );
          })}
          <li className="px-4 py-2 bg-sky-50 text-center text-xs text-sky-600 font-semibold border-t border-sky-200">
            Powered by Ola Maps
          </li>
        </ul>
      )}

      {isOpen && !isLoading && suggestions.length === 0 && value.length >= 2 && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-white rounded-xl shadow-xl border-2 border-sky-200 px-4 py-4 text-center text-sm text-gray-500">
          No locations found for "<span className="font-semibold">{value}</span>"
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

export default function ParcelWalaApp() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [activeTab, setActiveTab] = useState('home');
  const [previousTab, setPreviousTab] = useState('home');
  const [showOtpVerification, setShowOtpVerification] = useState(false);
  const [otpType, setOtpType] = useState('');
  const [otpValue, setOtpValue] = useState('');
  const [userProfile, setUserProfile] = useState({
    name: 'Rajesh Kumar',
    phone: '+91 98765 43210',
    email: 'rajesh@example.com',
    address: '123, MG Road, Delhi - 110001',
    photo: null,
    phoneVerified: true,
    emailVerified: false,
    govtIdVerified: false,
    kycVerified: false,         // set to true after admin approval
  });
  const [showPriceCalculator, setShowPriceCalculator] = useState(false);
  const [selectedTravelMode, setSelectedTravelMode] = useState('');
  const [calculatedPrice, setCalculatedPrice] = useState(null);
  
  const [signupData, setSignupData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    govtIdType: '',
    govtIdNumber: ''
  });

  const [browseFilters, setbrowseFilters] = useState({
    from: '',
    to: '',
    fromCoords: null,
    toCoords: null,
    maxPrice: '',
    minRating: 0,
    travelMode: 'all',
    dateFrom: '',
    dateTo: '',
    insured: false,
    verified: false
  });

  // Parcels, trips data
  const [parcels, setParcels] = useState([
    {
      id: 1,
      from: 'Mumbai',
      to: 'Delhi',
      fromCoords: { lat: 19.0760, lng: 72.8777 },
      toCoords: { lat: 28.7041, lng: 77.1025 },
      size: 'Small',
      weight: '2kg',
      price: '₹500',
      date: '2026-02-18',
      description: 'Documents package',
      status: 'available',
      insurance: true,
      matches: 3,
      category: 'Documents'
    },
    {
      id: 2,
      from: 'Bangalore',
      to: 'Chennai',
      fromCoords: { lat: 12.9716, lng: 77.5946 },
      toCoords: { lat: 13.0827, lng: 80.2707 },
      size: 'Medium',
      weight: '5kg',
      price: '₹800',
      date: '2026-02-20',
      description: 'Electronics',
      status: 'available',
      insurance: false,
      matches: 1,
      category: 'Electronics'
    }
  ]);

  const [trips, setTrips] = useState([
    {
      id: 1,
      from: 'Mumbai',
      to: 'Delhi',
      fromCoords: { lat: 19.0760, lng: 72.8777 },
      toCoords: { lat: 28.7041, lng: 77.1025 },
      availableSpace: '15kg',
      price: '₹450',
      date: '2026-02-18',
      traveler: 'Priya S.',
      rating: 4.9,
      verified: true,
      reviews: 67,
      travelMode: 'train',
      trainNumber: '12951',
      insurance: true
    },
    {
      id: 2,
      from: 'Bangalore',
      to: 'Chennai',
      fromCoords: { lat: 12.9716, lng: 77.5946 },
      toCoords: { lat: 13.0827, lng: 80.2707 },
      availableSpace: '8kg',
      price: '₹200',
      date: '2026-02-19',
      traveler: 'Amit P.',
      rating: 4.7,
      verified: true,
      reviews: 32,
      travelMode: 'bus',
      insurance: false
    }
  ]);

  const [activeDeliveries, setActiveDeliveries] = useState([
    {
      id: 'DEL001',
      from: 'Mumbai',
      to: 'Delhi',
      description: 'Documents package',
      status: 'in_transit',
      carrier: 'Rajesh K.',
      currentLocation: { 
        lat: 21.1458, 
        lng: 79.0882, 
        city: 'Nagpur' 
      },
      pickupLocation: { 
        lat: 19.0760, 
        lng: 72.8777, 
        city: 'Mumbai' 
      },
      deliveryLocation: { 
        lat: 28.7041, 
        lng: 77.1025, 
        city: 'Delhi' 
      },
      progress: 45,
      insurance: true
    }
  ]);

  const [earnings, setEarnings] = useState({
    thisMonth: 5400,
    totalEarnings: 23500,
    completedTrips: 12
  });

  const [slideDirection, setSlideDirection] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // ── Carrier subscription state ────────────────────────────────────────────
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [showRazorpayModal, setShowRazorpayModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentStep, setPaymentStep] = useState('form'); // 'form' | 'processing' | 'success'
  const [paymentDetails, setPaymentDetails] = useState({ upi: '', card: '', expiry: '', cvv: '', method: 'upi' });
  const [subscription, setSubscription] = useState({
    active: false,
    plan: null,          // '100' | '199' | '299'
    label: '',           // '10 Deliveries' | '25 Deliveries' | 'Unlimited'
    deliveriesLeft: 0,   // number or Infinity
    deliveriesTotal: 0,
    activatedOn: null,
    expiresOn: null,
    transactionId: null,
  });
  // ──────────────────────────────────────────────────────────────────────────

  // ── KYC state ─────────────────────────────────────────────────────────────
  const [showKycModal, setShowKycModal] = useState(false);
  const [kycStep, setKycStep]           = useState('intro');   // intro|aadhaar|selfie|review|pending|approved
  const [kycData, setKycData]           = useState({
    aadhaarFile: null,
    aadhaarPreview: null,
    aadhaarNumber: '',           // masked display e.g. XXXX XXXX 3456
    selfieFile: null,
    selfiePreview: null,
    submittedAt: null,
    reviewedAt: null,
  });
  // ──────────────────────────────────────────────────────────────────────────

  const [showMapModal, setShowMapModal] = useState(false);
  const [mapSelectionType, setMapSelectionType] = useState(''); // 'from' or 'to'
  const [selectedLocation, setSelectedLocation] = useState({ lat: 0, lng: 0, name: '' });
  const [fromLocation, setFromLocation] = useState({ lat: null, lng: null, name: '' });
  const [toLocation, setToLocation] = useState({ lat: null, lng: null, name: '' });

  // Simulate loading animation when changing tabs
  const handleTabChange = (newTab) => {
    const tabs = ['home', 'browse', 'offerTrip', 'track', 'messages', 'profile'];
    const currentIndex = tabs.indexOf(activeTab);
    const newIndex = tabs.indexOf(newTab);
    
    if (newIndex > currentIndex) {
      setSlideDirection('slide-left');
    } else {
      setSlideDirection('slide-right');
    }
    
    setIsLoading(true);
    setPreviousTab(activeTab);
    setTimeout(() => {
      setActiveTab(newTab);
      setSlideDirection('');
      setIsLoading(false);
    }, 300);
  };

  const sendOtp = (type) => {
    setOtpType(type);
    setShowOtpVerification(true);
    alert(`OTP sent to your ${type === 'phone' ? 'phone' : type === 'email' ? 'email' : 'registered contact'}`);
  };

  const verifyOtp = () => {
    if (otpValue === '123456') {
      if (otpType === 'phone') {
        setUserProfile({...userProfile, phoneVerified: true});
      } else if (otpType === 'email') {
        setUserProfile({...userProfile, emailVerified: true});
      } else if (otpType === 'govtId') {
        setUserProfile({...userProfile, govtIdVerified: true});
      }
      setShowOtpVerification(false);
      setOtpValue('');
      alert('Verification successful!');
    } else {
      alert('Invalid OTP. Use 123456 for demo');
    }
  };

  const handleSignup = () => {
    if (signupData.name && signupData.phone) {
      sendOtp('phone');
      setTimeout(() => {
        setIsAuthenticated(true);
        setShowSignup(false);
        setUserProfile({
          ...userProfile,
          name: signupData.name,
          phone: signupData.phone,
          email: signupData.email,
          address: signupData.address
        });
      }, 2000);
    }
  };

  const getTravelModeInfo = (mode) => {
    const modes = {
      car: { icon: '🚗', label: 'Car' },
      bus: { icon: '🚌', label: 'Bus' },
      train: { icon: '🚆', label: 'Train' },
      bike: { icon: '🏍️', label: 'Bike' }
    };
    return modes[mode] || modes.car;
  };

  // Working Calculator
  const calculatePrice = () => {
    const distance = Number(document.getElementById('calc-distance')?.value || 0);
    const weight = Number(document.getElementById('calc-weight')?.value || 0);
    const mode = document.getElementById('calc-mode')?.value || 'bus';
    const urgency = Number(document.getElementById('calc-urgency')?.value || 1);
    const insurance = Number(document.getElementById('calc-insurance')?.value || 0);
    
    if (distance === 0 || weight === 0) {
      alert('Please enter distance and weight');
      return;
    }
    
    const ratePerKm = mode === 'bus' ? 0.3 : mode === 'car' ? 0.5 : mode === 'train' ? 0.4 : mode === 'bike' ? 0.25 : 0.3;
    const basePrice = distance * weight * ratePerKm * urgency;
    const packagingFee = weight > 10 ? 50 : 30;
    const handlingFee = 20;
    const total = Math.round(basePrice + insurance + packagingFee + handlingFee);
    
    setCalculatedPrice({
      base: Math.round(basePrice),
      insurance: insurance,
      packaging: packagingFee,
      handling: handlingFee,
      total: total
    });
  };

  // Carrier subscription plans
  const PLANS = [
    {
      id: '100',
      price: 100,
      deliveries: 10,
      label: '10 Deliveries',
      badge: 'Starter',
      badgeColor: 'sky',
      perDelivery: '₹10/delivery',
      highlight: false,
      perks: ['10 parcel deliveries', 'Basic support', 'Standard matching'],
    },
    {
      id: '199',
      price: 199,
      deliveries: 25,
      label: '25 Deliveries',
      badge: 'Popular',
      badgeColor: 'emerald',
      perDelivery: '₹7.96/delivery',
      highlight: true,
      perks: ['25 parcel deliveries', 'Priority support', 'Faster matching', 'Carrier badge'],
    },
    {
      id: '299',
      price: 299,
      deliveries: Infinity,
      label: 'Unlimited',
      badge: 'Best Value',
      badgeColor: 'purple',
      perDelivery: 'Unlimited deliveries',
      highlight: false,
      perks: ['Unlimited deliveries', '24/7 priority support', 'Top placement', 'Verified badge', 'Insurance discount'],
    },
  ];

  const activatePlan = (plan) => {
    const now = new Date();
    const expires = new Date(now);
    expires.setDate(expires.getDate() + 30);
    const txnId = 'RZP' + Math.random().toString(36).substring(2, 10).toUpperCase();
    setSubscription({
      active: true,
      plan: plan.id,
      label: plan.label,
      deliveriesLeft: plan.deliveries,
      deliveriesTotal: plan.deliveries,
      activatedOn: now.toLocaleDateString('en-IN'),
      expiresOn: expires.toLocaleDateString('en-IN'),
      transactionId: txnId,
    });
    setPaymentStep('success');
  };


  const getFilteredParcels = () => {
    return parcels.filter(parcel => {
      const matchFrom = !browseFilters.from || parcel.from.toLowerCase().includes(browseFilters.from.toLowerCase());
      const matchTo = !browseFilters.to || parcel.to.toLowerCase().includes(browseFilters.to.toLowerCase());
      const matchPrice = !browseFilters.maxPrice || parseInt(parcel.price.replace('₹', '')) <= parseInt(browseFilters.maxPrice);
      const matchInsured = !browseFilters.insured || parcel.insurance === true;
      return matchFrom && matchTo && matchPrice && matchInsured;
    });
  };

  const getFilteredTrips = () => {
    return trips.filter(trip => {
      const matchFrom = !browseFilters.from || trip.from.toLowerCase().includes(browseFilters.from.toLowerCase());
      const matchTo = !browseFilters.to || trip.to.toLowerCase().includes(browseFilters.to.toLowerCase());
      const matchPrice = !browseFilters.maxPrice || parseInt(trip.price.replace('₹', '')) <= parseInt(browseFilters.maxPrice);
      const matchRating = trip.rating >= browseFilters.minRating;
      const matchVerified = !browseFilters.verified || trip.verified === true;
      const matchMode = browseFilters.travelMode === 'all' || trip.travelMode === browseFilters.travelMode;
      return matchFrom && matchTo && matchPrice && matchRating && matchVerified && matchMode;
    });
  };

  // Login Screen
  if (!isAuthenticated) {
    return (
      <div className="flex flex-col h-screen bg-gradient-to-br from-sky-100 via-blue-50 to-sky-200 max-w-md mx-auto relative overflow-hidden">
        {/* Animated Background Elements */}
        <div className="absolute top-10 left-10 w-20 h-20 bg-sky-300 rounded-full opacity-20 float"></div>
        <div className="absolute top-40 right-20 w-16 h-16 bg-blue-400 rounded-full opacity-20 bounce"></div>
        <div className="absolute bottom-20 left-20 w-24 h-24 bg-sky-400 rounded-full opacity-20 float"></div>
        <div className="absolute top-1/2 right-10 w-12 h-12 bg-blue-300 rounded-full opacity-20 pulse"></div>
        
        {/* Decorative Pattern */}
        <div className="absolute inset-0 pattern-dots opacity-50"></div>
        
        <div className="flex-1 flex flex-col items-center justify-center p-6 relative z-10">
          {/* Animated Delivery Illustration */}
          <div className="relative mb-6">
            <div className="text-8xl">📦</div>
            <div className="absolute -top-2 -right-2 text-4xl">✨</div>
            <div className="absolute -bottom-2 -left-2 text-3xl">🚀</div>
          </div>
          
          <h1 className="text-5xl font-black mb-2 gradient-text fade-in" style={{fontFamily: "'Pacifico', cursive"}}>
            Parcel Wala
          </h1>
          <p className="text-sky-700 text-center mb-2 font-semibold fade-in">India's Trusted Parcel Delivery Network</p>
          <div className="flex gap-2 mb-8 fade-in">
            <span className="text-xs bg-white text-sky-700 px-3 py-1 rounded-full shadow-sm">🚗 Car</span>
            <span className="text-xs bg-white text-sky-700 px-3 py-1 rounded-full shadow-sm">🚆 Train</span>
            <span className="text-xs bg-white text-sky-700 px-3 py-1 rounded-full shadow-sm">🏍️ Bike</span>
          </div>
          
          {!showSignup ? (
            <div className="w-full space-y-4 fade-in">
              <div className="glass rounded-2xl p-6 shadow-2xl border-2 border-white card-hover">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-sky-400 to-blue-500 rounded-full flex items-center justify-center text-white text-2xl shadow-lg">
                    📱
                  </div>
                  <div>
                    <div className="font-bold text-sky-800">Welcome Back!</div>
                    <div className="text-xs text-sky-600">Login to continue</div>
                  </div>
                </div>
                <input 
                  type="tel" 
                  placeholder="Enter Mobile Number"
                  className="w-full p-4 bg-white rounded-xl text-gray-800 font-medium border-2 border-sky-300 focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all"
                />
                <button 
                  onClick={() => {
                    sendOtp('phone');
                    setTimeout(() => setIsAuthenticated(true), 2000);
                  }}
                  className="w-full mt-4 py-4 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold text-lg hover:from-sky-600 hover:to-blue-700 shadow-xl transform hover:scale-105 active:scale-95 transition-all"
                >
                  <span className="flex items-center justify-center gap-2">
                    <span>Login with OTP</span>
                    <span className="text-2xl">🔐</span>
                  </span>
                </button>
              </div>
              
              <button
                onClick={() => setShowSignup(true)}
                className="w-full py-4 glass border-2 border-sky-400 text-sky-700 rounded-xl font-bold hover:bg-white transition-all shadow-lg card-hover"
              >
                <span className="flex items-center justify-center gap-2">
                  <span>New User? Sign Up</span>
                  <span className="text-xl">✨</span>
                </span>
              </button>
              
              {/* Trust Indicators */}
              <div className="glass rounded-xl p-4 mt-4">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div>
                    <div className="text-2xl mb-1">🛡️</div>
                    <div className="text-xs font-semibold text-sky-700">Secure</div>
                  </div>
                  <div>
                    <div className="text-2xl mb-1">⚡</div>
                    <div className="text-xs font-semibold text-sky-700">Fast</div>
                  </div>
                  <div>
                    <div className="text-2xl mb-1">✅</div>
                    <div className="text-xs font-semibold text-sky-700">Trusted</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full bg-white rounded-2xl p-6 shadow-xl border border-sky-200 max-h-[70vh] overflow-y-auto">
              <h2 className="text-2xl font-bold mb-4 text-sky-800">Create Account</h2>
              <div className="space-y-3">
                <input 
                  type="text" 
                  placeholder="Full Name *"
                  value={signupData.name}
                  onChange={(e) => setSignupData({...signupData, name: e.target.value})}
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                />
                <input 
                  type="tel" 
                  placeholder="Mobile Number *"
                  value={signupData.phone}
                  onChange={(e) => setSignupData({...signupData, phone: e.target.value})}
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                />
                <input 
                  type="email" 
                  placeholder="Email Address"
                  value={signupData.email}
                  onChange={(e) => setSignupData({...signupData, email: e.target.value})}
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                />
                <textarea 
                  placeholder="Complete Address *"
                  value={signupData.address}
                  onChange={(e) => setSignupData({...signupData, address: e.target.value})}
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 min-h-20 border border-sky-200"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input 
                    type="text" 
                    placeholder="City"
                    value={signupData.city}
                    onChange={(e) => setSignupData({...signupData, city: e.target.value})}
                    className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                  />
                  <input 
                    type="text" 
                    placeholder="State"
                    value={signupData.state}
                    onChange={(e) => setSignupData({...signupData, state: e.target.value})}
                    className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                  />
                </div>
                <input 
                  type="text" 
                  placeholder="PIN Code"
                  value={signupData.pincode}
                  onChange={(e) => setSignupData({...signupData, pincode: e.target.value})}
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                />
                <select 
                  value={signupData.govtIdType}
                  onChange={(e) => setSignupData({...signupData, govtIdType: e.target.value})}
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                >
                  <option value="">Select Govt ID Type</option>
                  <option value="aadhaar">Aadhaar Card</option>
                  <option value="pan">PAN Card</option>
                  <option value="voter">Voter ID</option>
                  <option value="driving">Driving License</option>
                </select>
                <input 
                  type="text" 
                  placeholder="Govt ID Number"
                  value={signupData.govtIdNumber}
                  onChange={(e) => setSignupData({...signupData, govtIdNumber: e.target.value})}
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-200"
                />
                
                <button
                  onClick={handleSignup}
                  className="w-full py-4 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold text-lg shadow-lg"
                >
                  Sign Up & Verify
                </button>
                <button
                  onClick={() => setShowSignup(false)}
                  className="w-full py-2 text-sky-600 text-sm font-medium"
                >
                  Already have account? Login
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-sky-100 via-blue-50 to-sky-200 max-w-md mx-auto relative overflow-hidden">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Pacifico&family=Poppins:wght@400;500;600;700;800;900&display=swap');
        
        @keyframes slideLeft {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes slideRight {
          from { transform: translateX(-100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-20px); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        @keyframes shimmer {
          0% { background-position: -1000px 0; }
          100% { background-position: 1000px 0; }
        }
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes slideUp {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        
        .slide-left { animation: slideLeft 0.4s cubic-bezier(0.4, 0, 0.2, 1); }
        .slide-right { animation: slideRight 0.4s cubic-bezier(0.4, 0, 0.2, 1); }
        .fade-in { animation: fadeIn 0.6s ease-out; }
        .float { animation: float 3s ease-in-out infinite; }
        .pulse { animation: pulse 2s ease-in-out infinite; }
        .bounce { animation: bounce 2s ease-in-out infinite; }
        .spin { animation: spin 20s linear infinite; }
        
        .card-hover {
          transition: all 0.3s ease;
        }
        .card-hover:hover {
          transform: translateY(-8px);
          box-shadow: 0 20px 40px rgba(14, 165, 233, 0.3);
        }
        
        .shimmer {
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.5), transparent);
          background-size: 1000px 100%;
          animation: shimmer 2s infinite;
        }
        
        .gradient-text {
          background: linear-gradient(135deg, #0ea5e9 0%, #2563eb 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        
        .glass {
          background: rgba(255, 255, 255, 0.7);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.5);
        }
        
        .pattern-dots {
          background-image: radial-gradient(circle, rgba(14, 165, 233, 0.1) 1px, transparent 1px);
          background-size: 20px 20px;
        }
        
        .pattern-grid {
          background-image: linear-gradient(rgba(14, 165, 233, 0.05) 1px, transparent 1px),
                            linear-gradient(90deg, rgba(14, 165, 233, 0.05) 1px, transparent 1px);
          background-size: 30px 30px;
        }
      `}</style>

      {/* Header */}
      <div className="bg-gradient-to-r from-sky-400 to-blue-500 text-white p-4 shadow-xl">
        <div className="flex items-center justify-between">
          {activeTab !== 'home' && (
            <button 
              onClick={() => handleTabChange('home')}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-full transition-all"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}
          <div className="flex items-center gap-3 flex-1 justify-center">
            <div className="text-5xl">📦</div>
            <div>
              <h1 className="text-4xl font-black" style={{fontFamily: "'Pacifico', cursive"}}>Parcel Wala</h1>
              <p className="text-xs text-sky-100 font-medium">Trusted Delivery</p>
            </div>
          </div>
          <div className="w-8"></div>
        </div>
      </div>

      {/* Content */}
      <div className={`flex-1 overflow-y-auto p-4 ${slideDirection} relative`}>
        {/* Loading Overlay */}
        {isLoading && (
          <div className="absolute inset-0 bg-sky-100 bg-opacity-80 backdrop-blur-sm z-50 flex items-center justify-center">
            <div className="text-center">
              <div className="text-6xl mb-4 spin">📦</div>
              <div className="text-sky-800 font-bold">Loading...</div>
            </div>
          </div>
        )}
        
        {/* Home Tab */}
        {activeTab === 'home' && (
          <div className="space-y-4">
            {/* Welcome Banner with Illustration */}
            <div className="glass rounded-2xl p-6 shadow-xl border-2 border-white relative overflow-hidden card-hover">
              <div className="absolute top-0 right-0 text-9xl opacity-10 -rotate-12">📦</div>
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-14 h-14 bg-gradient-to-br from-sky-400 to-blue-500 rounded-full flex items-center justify-center text-2xl shadow-lg">
                    👋
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-sky-800">Hello, {userProfile.name.split(' ')[0]}!</div>
                    <div className="text-sm text-sky-600">Ready to deliver today?</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <span className="text-xs bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold">⭐ 4.9 Rating</span>
                  <span className="text-xs bg-sky-100 text-sky-700 px-3 py-1 rounded-full font-semibold">🚀 {earnings.completedTrips} Trips</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-xl border-2 border-sky-200 card-hover">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-sky-800 text-lg">Quick Actions</h3>
                <div className="text-2xl float">⚡</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => handleTabChange('browse')}
                  className="group p-4 bg-gradient-to-br from-sky-400 to-sky-500 text-white rounded-2xl text-center shadow-lg transform hover:scale-105 active:scale-95 transition-all relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                  <div className="text-5xl mb-2 group-hover:bounce">📦</div>
                  <div className="text-sm font-bold">Send Parcel</div>
                  <div className="text-xs opacity-90">Quick & Easy</div>
                </button>
                <button 
                  onClick={() => handleTabChange('offerTrip')}
                  className="group p-4 bg-gradient-to-br from-blue-400 to-blue-500 text-white rounded-2xl text-center shadow-lg transform hover:scale-105 active:scale-95 transition-all relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                  <div className="text-5xl mb-2 group-hover:bounce">✈️</div>
                  <div className="text-sm font-bold">Offer Trip</div>
                  <div className="text-xs opacity-90">Earn Money</div>
                </button>
                <button 
                  onClick={() => setShowPriceCalculator(true)}
                  className="group p-4 bg-gradient-to-br from-emerald-400 to-emerald-500 text-white rounded-2xl text-center shadow-lg transform hover:scale-105 active:scale-95 transition-all relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                  <div className="text-5xl mb-2 group-hover:pulse">💰</div>
                  <div className="text-sm font-bold">Calculator</div>
                  <div className="text-xs opacity-90">Check Price</div>
                </button>
                <button 
                  onClick={() => handleTabChange('track')}
                  className="group p-4 bg-gradient-to-br from-orange-400 to-orange-500 text-white rounded-2xl text-center shadow-lg transform hover:scale-105 active:scale-95 transition-all relative overflow-hidden"
                >
                  <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                  <div className="text-5xl mb-2 group-hover:bounce">📍</div>
                  <div className="text-sm font-bold">Track</div>
                  <div className="text-xs opacity-90">Live Status</div>
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl p-5 shadow-xl text-white relative overflow-hidden card-hover">
              <div className="absolute top-0 right-0 text-9xl opacity-10">💰</div>
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-white rounded-full opacity-10 -translate-x-16 translate-y-16"></div>
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-10 h-10 bg-white bg-opacity-20 rounded-full flex items-center justify-center text-2xl pulse">
                    💵
                  </div>
                  <h3 className="font-bold text-lg">Your Earnings</h3>
                </div>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div className="glass rounded-xl p-4 transform hover:scale-105 transition-all">
                    <div className="text-xs opacity-90 mb-1">This Month</div>
                    <div className="text-3xl font-bold">₹{earnings.thisMonth}</div>
                    <div className="text-xs mt-1 flex items-center gap-1">
                      <span className="text-yellow-200">📈</span>
                      <span>+28% growth</span>
                    </div>
                  </div>
                  <div className="glass rounded-xl p-4 transform hover:scale-105 transition-all">
                    <div className="text-xs opacity-90 mb-1">Total Earned</div>
                    <div className="text-3xl font-bold">₹{earnings.totalEarnings}</div>
                    <div className="text-xs mt-1 flex items-center gap-1">
                      <span className="text-yellow-200">⭐</span>
                      <span>Excellent!</span>
                    </div>
                  </div>
                </div>
                <div className="glass rounded-lg p-3 text-sm">
                  <span className="flex items-center gap-2">
                    <span className="text-xl">🎯</span>
                    <span>✓ {earnings.completedTrips} trips completed • Keep it up!</span>
                  </span>
                </div>
              </div>
            </div>

            {activeDeliveries.length > 0 ? (
              <div className="bg-white rounded-2xl p-4 shadow-xl border-2 border-sky-200 card-hover">
                <div className="flex items-center gap-2 mb-3">
                  <div className="text-2xl pulse">📦</div>
                  <h3 className="font-bold text-sky-800">Active Deliveries</h3>
                  <span className="ml-auto text-xs bg-orange-100 text-orange-700 px-2 py-1 rounded-full font-bold pulse">
                    Live
                  </span>
                </div>
                {activeDeliveries.map(delivery => (
                  <div key={delivery.id} className="bg-gradient-to-r from-sky-50 to-blue-50 rounded-xl p-4 mb-2 border-2 border-sky-200 hover:border-sky-400 transition-all cursor-pointer">
                    <div className="flex justify-between items-center mb-3">
                      <div className="font-bold text-sky-800 text-sm">{delivery.id}</div>
                      <div className="flex items-center gap-2">
                        <div className="text-xs bg-amber-400 text-gray-900 px-3 py-1 rounded-full font-bold pulse">
                          {delivery.progress}%
                        </div>
                        <div className="text-xl">🚚</div>
                      </div>
                    </div>
                    <div className="relative h-3 bg-sky-200 rounded-full mb-3 overflow-hidden">
                      <div 
                        className="absolute h-full bg-gradient-to-r from-emerald-400 via-sky-500 to-blue-500 rounded-full transition-all duration-1000 shimmer"
                        style={{width: `${delivery.progress}%`}}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="text-sky-700 flex items-center gap-1">
                        <span className="text-base">📍</span>
                        <span className="font-semibold">{delivery.currentLocation.city}</span>
                      </span>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => {
                            const lat = delivery.currentLocation.lat;
                            const lng = delivery.currentLocation.lng;
                            window.open(`https://maps.olakrutrim.com/?q=${lat},${lng}&api_key=${OLA_MAPS_API_KEY}`, '_blank');
                          }}
                          className="bg-purple-500 text-white px-3 py-1 rounded-lg font-bold hover:bg-purple-600 transform hover:scale-105 transition-all flex items-center gap-1"
                        >
                          <span>🗺️</span>
                          <span>Map</span>
                        </button>
                        <button 
                          onClick={() => handleTabChange('track')}
                          className="bg-sky-500 text-white px-3 py-1 rounded-lg font-bold hover:bg-sky-600 transform hover:scale-105 transition-all"
                        >
                          Track →
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass rounded-2xl p-8 shadow-xl border-2 border-sky-200 text-center">
                <div className="text-6xl mb-3 opacity-50">📭</div>
                <div className="text-sky-700 font-semibold">No active deliveries</div>
                <div className="text-sm text-sky-600 mt-2">Start a trip to see live tracking here</div>
              </div>
            )}
          </div>
        )}

        {/* Browse Tab with Enhanced Filters */}
        {activeTab === 'browse' && (
          <div className="space-y-4">
            {/* Filter Section */}
            <div className="bg-white rounded-2xl p-4 shadow-xl border-2 border-sky-200 relative overflow-hidden">
              <div className="absolute top-0 right-0 text-9xl opacity-5">🔍</div>
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sky-800 flex items-center gap-2">
                    <span className="text-xl">🔍</span>
                    <span>Search & Filters</span>
                  </h3>
                  <span className="text-xs bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-bold">
                    {getFilteredParcels().length + getFilteredTrips().length} results
                  </span>
                </div>
              
                <div className="space-y-3">
                  {/* From/To — Ola Maps Autocomplete */}
                  <div className="grid grid-cols-2 gap-2">
                    <OlaPlacesAutocomplete
                      value={browseFilters.from}
                      onChange={(v) => setbrowseFilters(f => ({ ...f, from: v }))}
                      onSelect={(place) => setbrowseFilters(f => ({
                        ...f,
                        from: place.description,
                        fromCoords: place.coordinates
                      }))}
                      placeholder="From City"
                      label="From"
                      icon="📍"
                      fetchCoordinates={true}
                    />
                    <OlaPlacesAutocomplete
                      value={browseFilters.to}
                      onChange={(v) => setbrowseFilters(f => ({ ...f, to: v }))}
                      onSelect={(place) => setbrowseFilters(f => ({
                        ...f,
                        to: place.description,
                        toCoords: place.coordinates
                      }))}
                      placeholder="To City"
                      label="To"
                      icon="🎯"
                      fetchCoordinates={true}
                    />
                  </div>

                  {/* Travel mode with visual cards */}
                  <div>
                    <label className="block text-xs font-semibold text-sky-700 mb-2">Travel Mode</label>
                    <div className="grid grid-cols-5 gap-1">
                      {[
                        { value: 'all', icon: '🌐', label: 'All' },
                        { value: 'car', icon: '🚗', label: 'Car' },
                        { value: 'bus', icon: '🚌', label: 'Bus' },
                        { value: 'train', icon: '🚆', label: 'Train' },
                        { value: 'bike', icon: '🏍️', label: 'Bike' }
                      ].map((mode) => (
                        <button
                          key={mode.value}
                          onClick={() => setbrowseFilters({...browseFilters, travelMode: mode.value})}
                          className={`p-2 rounded-xl text-center transition-all transform hover:scale-110 ${
                            browseFilters.travelMode === mode.value
                              ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg scale-105'
                              : 'bg-sky-50 text-sky-700 border-2 border-sky-200'
                          }`}
                        >
                          <div className={`text-2xl ${browseFilters.travelMode === mode.value ? 'pulse' : ''}`}>{mode.icon}</div>
                          <div className="text-xs font-bold mt-1">{mode.label}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-lg">💰</div>
                      <input 
                        type="number" 
                        placeholder="Max Price ₹"
                        value={browseFilters.maxPrice}
                        onChange={(e) => setbrowseFilters({...browseFilters, maxPrice: e.target.value})}
                        className="w-full pl-9 p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 text-sm focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all"
                      />
                    </div>
                    <select 
                      value={browseFilters.minRating}
                      onChange={(e) => setbrowseFilters({...browseFilters, minRating: Number(e.target.value)})}
                      className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 text-sm focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all"
                    >
                      <option value="0">⭐ Any Rating</option>
                      <option value="4">⭐ 4+ Stars</option>
                      <option value="4.5">⭐ 4.5+ Stars</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input 
                      type="date" 
                      value={browseFilters.dateFrom}
                      onChange={(e) => setbrowseFilters({...browseFilters, dateFrom: e.target.value})}
                      className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 text-sm focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all"
                    />
                    <input 
                      type="date" 
                      value={browseFilters.dateTo}
                      onChange={(e) => setbrowseFilters({...browseFilters, dateTo: e.target.value})}
                      className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 text-sm focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all"
                    />
                  </div>

                  <div className="flex gap-3 text-sm">
                    <label className={`flex-1 flex items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all transform hover:scale-105 ${
                      browseFilters.verified ? 'bg-sky-500 text-white border-sky-500' : 'bg-sky-50 text-sky-800 border-sky-200'
                    }`}>
                      <input 
                        type="checkbox" 
                        checked={browseFilters.verified}
                        onChange={(e) => setbrowseFilters({...browseFilters, verified: e.target.checked})}
                        className="hidden"
                      />
                      <span className="text-lg">✓</span>
                      <span className="font-semibold">Verified</span>
                    </label>
                    <label className={`flex-1 flex items-center gap-2 p-3 rounded-xl border-2 cursor-pointer transition-all transform hover:scale-105 ${
                      browseFilters.insured ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}>
                      <input 
                        type="checkbox" 
                        checked={browseFilters.insured}
                        onChange={(e) => setbrowseFilters({...browseFilters, insured: e.target.checked})}
                        className="hidden"
                      />
                      <span className="text-lg">🛡️</span>
                      <span className="font-semibold">Insured</span>
                    </label>
                  </div>

                  <button
                    onClick={() => setbrowseFilters({
                      from: '', to: '', fromCoords: null, toCoords: null, maxPrice: '', minRating: 0,
                      travelMode: 'all', dateFrom: '', dateTo: '',
                      insured: false, verified: false
                    })}
                    className="w-full py-3 bg-gradient-to-r from-gray-100 to-gray-200 text-gray-700 rounded-xl font-bold text-sm hover:from-gray-200 hover:to-gray-300 transform hover:scale-105 active:scale-95 transition-all shadow-md"
                  >
                    <span className="flex items-center justify-center gap-2">
                      <span>🔄</span>
                      <span>Clear All Filters</span>
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Results */}
            <div className="bg-sky-50 rounded-xl p-3 border border-sky-200">
              <div className="text-sm font-bold text-sky-800">
                {getFilteredParcels().length} parcels, {getFilteredTrips().length} trips found
              </div>
            </div>

            <h2 className="text-xl font-bold text-sky-800 flex items-center gap-2">
              <span>📦</span>
              <span>Available Parcels</span>
            </h2>
            {getFilteredParcels().map((parcel) => (
              <div key={parcel.id} className="bg-white rounded-2xl p-4 shadow-xl border-2 border-sky-200 card-hover relative overflow-hidden group">
                <div className="absolute top-0 right-0 text-7xl opacity-5 group-hover:opacity-10 transition-opacity">📦</div>
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="font-bold text-sky-800 text-lg flex items-center gap-2">
                        <span>{parcel.from}</span>
                        <span className="text-sky-400">→</span>
                        <span>{parcel.to}</span>
                      </div>
                      <div className="text-xs text-sky-600 mt-2 flex flex-wrap gap-2">
                        <span className="bg-sky-100 text-sky-700 px-3 py-1 rounded-full font-semibold border border-sky-200">
                          {parcel.category}
                        </span>
                        {parcel.insurance && (
                          <span className="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold border border-emerald-200">
                            🛡️ Insured
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-black text-emerald-600 gradient-text">{parcel.price}</div>
                      <div className="text-xs text-sky-600 mt-1">per delivery</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-sky-700 mb-4">
                    <span className="flex items-center gap-1">
                      <span className="text-lg">📏</span>
                      <span className="font-medium">{parcel.size}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="text-lg">⚖️</span>
                      <span className="font-medium">{parcel.weight}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="text-lg">📅</span>
                      <span className="font-medium">{parcel.date}</span>
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button className="flex-1 py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl font-bold transform hover:scale-105 active:scale-95 transition-all shadow-lg group-hover:shadow-2xl">
                      <span className="flex items-center justify-center gap-2">
                        <span>Accept & Chat</span>
                        <span className="text-xl">💬</span>
                      </span>
                    </button>
                    <button 
                      onClick={() => {
                        // Show map with both pins
                        const from = `${parcel.fromCoords.lat},${parcel.fromCoords.lng}`;
                        const to = `${parcel.toCoords.lat},${parcel.toCoords.lng}`;
                        window.open(`https://maps.olakrutrim.com/directions?origin=${from}&destination=${to}&api_key=${OLA_MAPS_API_KEY}`, '_blank');
                      }}
                      className="px-4 py-4 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-bold transform hover:scale-105 active:scale-95 transition-all shadow-lg"
                      title="View pickup & delivery locations on map"
                    >
                      <span className="text-xl">🗺️</span>
                    </button>
                  </div>
                  
                  {/* Location Pins Display */}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="bg-emerald-50 rounded-lg p-2 border border-emerald-200">
                      <div className="text-xs text-emerald-700 font-semibold mb-1 flex items-center gap-1">
                        <span>📍</span>
                        <span>Pickup</span>
                      </div>
                      <div className="text-xs text-sky-700">
                        {parcel.fromCoords.lat.toFixed(3)}, {parcel.fromCoords.lng.toFixed(3)}
                      </div>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-2 border border-blue-200">
                      <div className="text-xs text-blue-700 font-semibold mb-1 flex items-center gap-1">
                        <span>🎯</span>
                        <span>Delivery</span>
                      </div>
                      <div className="text-xs text-sky-700">
                        {parcel.toCoords.lat.toFixed(3)}, {parcel.toCoords.lng.toFixed(3)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            <h2 className="text-xl font-bold text-sky-800 mt-6 flex items-center gap-2">
              <span>✈️</span>
              <span>Available Trips</span>
            </h2>
            {getFilteredTrips().map((trip) => (
              <div key={trip.id} className="bg-white rounded-2xl p-4 shadow-xl border-2 border-sky-200 card-hover relative overflow-hidden group">
                <div className="absolute top-0 right-0 text-7xl opacity-5 group-hover:opacity-10 transition-opacity">
                  {getTravelModeInfo(trip.travelMode).icon}
                </div>
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="font-bold text-sky-800 text-lg flex items-center gap-2">
                        <span>{trip.from}</span>
                        <span className="text-sky-400">→</span>
                        <span>{trip.to}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-2 text-sm text-sky-700 flex-wrap">
                        <span className="flex items-center gap-1">
                          <span className="text-lg">👤</span>
                          <span className="font-semibold">{trip.traveler}</span>
                        </span>
                        {userProfile.kycVerified ? (
                          <span className="inline-flex items-center gap-1 bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-xs px-2 py-0.5 rounded-full font-bold shadow-sm">
                            <span>🛡️</span><span>Verified Carrier</span>
                          </span>
                        ) : trip.verified ? (
                          <span className="text-emerald-500 text-lg">✓</span>
                        ) : null}
                        <span className="flex items-center gap-1">
                          <span className="text-amber-400">⭐</span>
                          <span className="font-semibold">{trip.rating}</span>
                        </span>
                      </div>
                      <span className="inline-block mt-2 px-3 py-1 bg-gradient-to-r from-sky-100 to-blue-100 text-sky-700 rounded-full text-xs font-bold border-2 border-sky-200">
                        {getTravelModeInfo(trip.travelMode).icon} {getTravelModeInfo(trip.travelMode).label}
                      </span>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-black text-sky-600 gradient-text">{trip.price}</div>
                      <div className="text-xs text-sky-600 mt-1">per kg</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-sky-700 mb-4">
                    <span className="flex items-center gap-1">
                      <span className="text-lg">📦</span>
                      <span className="font-medium">{trip.availableSpace}</span>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="text-lg">📅</span>
                      <span className="font-medium">{trip.date}</span>
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button className="flex-1 py-4 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold transform hover:scale-105 active:scale-95 transition-all shadow-lg group-hover:shadow-2xl">
                      <span className="flex items-center justify-center gap-2">
                        <span>Request & Chat</span>
                        <span className="text-xl">💬</span>
                      </span>
                    </button>
                    <button 
                      onClick={() => {
                        // Show map with both pins
                        const from = `${trip.fromCoords.lat},${trip.fromCoords.lng}`;
                        const to = `${trip.toCoords.lat},${trip.toCoords.lng}`;
                        window.open(`https://maps.olakrutrim.com/directions?origin=${from}&destination=${to}&api_key=${OLA_MAPS_API_KEY}`, '_blank');
                      }}
                      className="px-4 py-4 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-bold transform hover:scale-105 active:scale-95 transition-all shadow-lg"
                      title="View route on map"
                    >
                      <span className="text-xl">🗺️</span>
                    </button>
                  </div>
                  
                  {/* Location Pins Display */}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="bg-emerald-50 rounded-lg p-2 border border-emerald-200">
                      <div className="text-xs text-emerald-700 font-semibold mb-1 flex items-center gap-1">
                        <span>📍</span>
                        <span>Start</span>
                      </div>
                      <div className="text-xs text-sky-700">
                        {trip.fromCoords.lat.toFixed(3)}, {trip.fromCoords.lng.toFixed(3)}
                      </div>
                    </div>
                    <div className="bg-blue-50 rounded-lg p-2 border border-blue-200">
                      <div className="text-xs text-blue-700 font-semibold mb-1 flex items-center gap-1">
                        <span>🎯</span>
                        <span>End</span>
                      </div>
                      <div className="text-xs text-sky-700">
                        {trip.toCoords.lat.toFixed(3)}, {trip.toCoords.lng.toFixed(3)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Offer Trip Tab */}
        {activeTab === 'offerTrip' && (
          <div className="space-y-4">
            {/* Header with illustration */}
            <div className="glass rounded-2xl p-6 shadow-xl border-2 border-white relative overflow-hidden">
              <div className="absolute top-0 right-0 text-9xl opacity-10">✈️</div>
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-sky-300 rounded-full opacity-10 -translate-x-12 translate-y-12"></div>
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-500 rounded-full flex items-center justify-center text-2xl shadow-lg">
                    ✈️
                  </div>
                  <div>
                    <h2 className="text-2xl font-bold text-sky-800">Offer Your Trip</h2>
                    <p className="text-sm text-sky-600">Turn your journey into income</p>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <span className="text-xs bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold">💰 Earn ₹500-2000</span>
                  <span className="text-xs bg-sky-100 text-sky-700 px-3 py-1 rounded-full font-semibold">⚡ Instant Approval</span>
                </div>
              </div>
            </div>

            {/* Travel Mode Selection Cards */}
            <div className="glass rounded-2xl p-4 shadow-xl border-2 border-white">
              <h3 className="font-bold text-sky-800 mb-3 flex items-center gap-2">
                <span className="text-xl">🚗</span>
                <span>How are you traveling?</span>
              </h3>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {[
                  { mode: 'car', icon: '🚗', label: 'Car', color: 'from-blue-400 to-blue-500' },
                  { mode: 'train', icon: '🚆', label: 'Train', color: 'from-purple-400 to-purple-500' },
                  { mode: 'bus', icon: '🚌', label: 'Bus', color: 'from-green-400 to-green-500' },
                  { mode: 'bike', icon: '🏍️', label: 'Bike', color: 'from-orange-400 to-orange-500' }
                ].map((item) => (
                  <button
                    key={item.mode}
                    onClick={() => setSelectedTravelMode(item.mode)}
                    className={`p-3 rounded-xl text-white font-bold text-sm shadow-lg transform hover:scale-105 active:scale-95 transition-all ${
                      selectedTravelMode === item.mode 
                        ? `bg-gradient-to-br ${item.color} ring-4 ring-sky-300` 
                        : `bg-gradient-to-br ${item.color} opacity-60`
                    }`}
                  >
                    <div className={`text-3xl mb-1 ${selectedTravelMode === item.mode ? 'pulse' : ''}`}>{item.icon}</div>
                    <div>{item.label}</div>
                  </button>
                ))}
              </div>
            </div>

            <form className="space-y-3 bg-white rounded-2xl p-4 shadow-xl border-2 border-sky-200">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <OlaPlacesAutocomplete
                    value={fromLocation.name || ''}
                    onChange={(v) => setFromLocation(l => ({ ...l, name: v }))}
                    onSelect={(place) => setFromLocation({
                      name: place.description,
                      lat: place.coordinates?.lat ?? null,
                      lng: place.coordinates?.lng ?? null,
                    })}
                    placeholder="Starting city"
                    label="From"
                    icon="📍"
                    fetchCoordinates={true}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setMapSelectionType('from');
                      setSelectedLocation(fromLocation.lat ? fromLocation : { lat: 0, lng: 0, name: '' });
                      setShowMapModal(true);
                    }}
                    className="w-full mt-2 py-2 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-lg text-xs font-bold shadow-md hover:scale-105 transition-all flex items-center justify-center gap-1"
                  >
                    <span>🗺️</span>
                    <span>{fromLocation.lat ? 'Change Pin' : 'Pin on Map'}</span>
                  </button>
                  {fromLocation.lat && (
                    <div className="mt-2 p-2 bg-emerald-50 rounded-lg border border-emerald-200">
                      <div className="text-xs text-emerald-700 font-semibold">
                        📍 {fromLocation.lat.toFixed(4)}, {fromLocation.lng.toFixed(4)}
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <OlaPlacesAutocomplete
                    value={toLocation.name || ''}
                    onChange={(v) => setToLocation(l => ({ ...l, name: v }))}
                    onSelect={(place) => setToLocation({
                      name: place.description,
                      lat: place.coordinates?.lat ?? null,
                      lng: place.coordinates?.lng ?? null,
                    })}
                    placeholder="Destination"
                    label="To"
                    icon="🎯"
                    fetchCoordinates={true}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setMapSelectionType('to');
                      setSelectedLocation(toLocation.lat ? toLocation : { lat: 0, lng: 0, name: '' });
                      setShowMapModal(true);
                    }}
                    className="w-full mt-2 py-2 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-lg text-xs font-bold shadow-md hover:scale-105 transition-all flex items-center justify-center gap-1"
                  >
                    <span>🗺️</span>
                    <span>{toLocation.lat ? 'Change Pin' : 'Pin on Map'}</span>
                  </button>
                  {toLocation.lat && (
                    <div className="mt-2 p-2 bg-emerald-50 rounded-lg border border-emerald-200">
                      <div className="text-xs text-emerald-700 font-semibold">
                        📍 {toLocation.lat.toFixed(4)}, {toLocation.lng.toFixed(4)}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-2 flex items-center gap-1">
                    <span className="text-base">⚖️</span>
                    <span>Space (kg)</span>
                  </label>
                  <input type="number" placeholder="10" required 
                    className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-2 flex items-center gap-1">
                    <span className="text-base">📅</span>
                    <span>Date</span>
                  </label>
                  <input type="date" required 
                    className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-sky-700 mb-2 flex items-center gap-1">
                  <span className="text-base">💰</span>
                  <span>Price Per kg (₹)</span>
                </label>
                <input type="number" placeholder="50" required 
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border-2 border-sky-200 focus:border-sky-500 focus:ring-4 focus:ring-sky-200 outline-none transition-all" />
                <div className="text-xs text-sky-600 mt-2 flex items-center gap-1">
                  <span>💡</span>
                  <span>Suggested: Bus/Train ₹30-50, Car ₹50-80, Flight ₹80-150</span>
                </div>
              </div>

              <button type="submit" 
                className="w-full py-4 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl font-bold shadow-xl transform hover:scale-105 active:scale-95 transition-all relative overflow-hidden group">
                <div className="absolute inset-0 bg-white opacity-0 group-hover:opacity-20 transition-opacity"></div>
                <span className="relative z-10 flex items-center justify-center gap-2">
                  <span>Post Trip & Start Earning</span>
                  <span className="text-2xl group-hover:bounce">🚀</span>
                </span>
              </button>
            </form>

            {/* Benefits Card */}
            <div className="glass rounded-2xl p-5 shadow-xl border-2 border-white">
              <h3 className="font-bold text-sky-800 mb-3 flex items-center gap-2">
                <span className="text-xl">✨</span>
                <span>Why Offer Your Trip?</span>
              </h3>
              <div className="space-y-3">
                {[
                  { icon: '💰', text: 'Earn extra income on every journey', color: 'emerald' },
                  { icon: '🛡️', text: 'Insurance coverage on all deliveries', color: 'blue' },
                  { icon: '⚡', text: 'Get matched with parcels instantly', color: 'amber' },
                  { icon: '🌟', text: 'Build your ratings & reputation', color: 'purple' }
                ].map((item, idx) => (
                  <div key={idx} className={`flex items-center gap-3 p-3 bg-${item.color}-50 rounded-xl border-2 border-${item.color}-200 transform hover:scale-105 transition-all`}>
                    <div className={`w-10 h-10 bg-gradient-to-br from-${item.color}-400 to-${item.color}-500 rounded-full flex items-center justify-center text-xl shadow-lg`}>
                      {item.icon}
                    </div>
                    <span className="text-sm font-semibold text-sky-800">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Track Tab */}
        {activeTab === 'track' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-4">
              <h2 className="text-xl font-bold text-sky-800 flex items-center gap-2">
                <span>📍</span>
                <span>Active Deliveries</span>
              </h2>
            </div>
            {activeDeliveries.map((delivery) => (
              <div key={delivery.id} className="bg-white rounded-2xl overflow-hidden shadow-xl border-2 border-sky-200 card-hover">
                <div className="bg-gradient-to-r from-sky-400 to-blue-500 text-white p-4 relative overflow-hidden">
                  {/* Animated Road Pattern */}
                  <div className="absolute inset-0 opacity-10">
                    <div className="h-full flex items-center">
                      <div className="w-full border-t-4 border-dashed border-white animate-pulse"></div>
                    </div>
                  </div>
                  
                  <div className="relative z-10">
                    <div className="flex justify-between items-center">
                      <div>
                        <div className="text-xs opacity-80">Tracking ID</div>
                        <div className="font-bold text-lg">{delivery.id}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-xs bg-amber-400 text-gray-900 px-3 py-1 rounded-full font-bold pulse">
                          In Transit
                        </div>
                        {/* Animated Delivery Truck */}
                        <div className="text-3xl">🚚</div>
                      </div>
                    </div>
                    <div className="text-sm font-bold mt-2 flex items-center gap-2">
                      <span>{delivery.from}</span>
                      <span className="text-2xl">→</span>
                      <span>{delivery.to}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4">
                  {/* Animated Progress Road */}
                  <div className="relative mb-4">
                    <div className="h-4 bg-sky-100 rounded-full overflow-hidden border-2 border-sky-200">
                      <div 
                        className="h-full bg-gradient-to-r from-emerald-400 via-sky-500 to-blue-500 rounded-full transition-all duration-1000 relative"
                        style={{width: `${delivery.progress}%`}}
                      >
                        <div className="absolute inset-0 shimmer"></div>
                      </div>
                    </div>
                    {/* Moving truck icon on progress bar */}
                    <div 
                      className="absolute -top-1 transition-all duration-1000"
                      style={{left: `calc(${delivery.progress}% - 12px)`}}
                    >
                      <div className="text-2xl">🚛</div>
                    </div>
                  </div>

                  {/* Journey Visualization */}
                  <div className="bg-gradient-to-r from-sky-50 to-blue-50 rounded-xl p-4 mb-4 border-2 border-sky-200">
                    <div className="flex justify-between items-center mb-3">
                      <div className="text-center flex-1">
                        <div className="text-2xl mb-1">🏁</div>
                        <div className="text-xs font-semibold text-sky-800">{delivery.from}</div>
                        <div className="text-xs text-sky-600">Origin</div>
                      </div>
                      <div className="flex-1 flex items-center justify-center">
                        <div className="w-full border-t-2 border-dashed border-sky-400 relative">
                          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-white px-2">
                            <div className="text-xl pulse">📍</div>
                          </div>
                        </div>
                      </div>
                      <div className="text-center flex-1">
                        <div className="text-2xl mb-1">🎯</div>
                        <div className="text-xs font-semibold text-sky-800">{delivery.to}</div>
                        <div className="text-xs text-sky-600">Destination</div>
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="inline-block bg-white px-4 py-2 rounded-full border-2 border-emerald-300">
                        <div className="text-xs text-sky-700 mb-1">Currently at</div>
                        <div className="font-bold text-emerald-600 flex items-center gap-1 justify-center">
                          <span className="text-lg">📍</span>
                          <span>{delivery.currentLocation.city}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Embedded Ola Maps Preview */}
                  <div className="bg-white rounded-xl p-3 mb-4 border-2 border-purple-200">
                    <div className="flex items-center justify-between mb-2">
                      <div className="font-bold text-sky-800 text-sm">📍 Live Map View</div>
                      <div className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full font-semibold">
                        Powered by Ola Maps
                      </div>
                    </div>
                    <div className="relative w-full h-48 bg-gradient-to-br from-sky-50 to-blue-100 rounded-lg overflow-hidden border-2 border-sky-200">
                      {/* Placeholder map with route visualization */}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="text-center">
                          <div className="text-4xl mb-2">🗺️</div>
                          <div className="text-sm font-semibold text-sky-700 mb-1">Interactive Map</div>
                          <div className="text-xs text-sky-600 mb-3">Current Location: {delivery.currentLocation.city}</div>
                          <button 
                            onClick={() => {
                              const lat = delivery.currentLocation.lat;
                              const lng = delivery.currentLocation.lng;
                              window.open(`https://maps.olakrutrim.com/?q=${lat},${lng}&api_key=${OLA_MAPS_API_KEY}`, '_blank');
                            }}
                            className="px-4 py-2 bg-purple-500 text-white rounded-lg text-xs font-bold hover:bg-purple-600 transform hover:scale-105 transition-all"
                          >
                            Open Full Map →
                          </button>
                        </div>
                      </div>
                      {/* Route line visualization */}
                      <svg className="absolute inset-0 w-full h-full opacity-20">
                        <path
                          d="M 20 40 Q 100 20, 180 40 T 360 40"
                          stroke="#0ea5e9"
                          strokeWidth="3"
                          fill="none"
                          strokeDasharray="5,5"
                        />
                        <circle cx="20" cy="40" r="4" fill="#10b981" />
                        <circle cx="180" cy="40" r="4" fill="#f59e0b" />
                        <circle cx="360" cy="40" r="4" fill="#ef4444" />
                      </svg>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between p-3 bg-sky-50 rounded-lg">
                      <span className="text-sky-700 flex items-center gap-2">
                        <span className="text-lg">👤</span>
                        <span>Carrier:</span>
                      </span>
                      <span className="font-bold text-sky-800">{delivery.carrier}</span>
                    </div>
                    <div className="flex justify-between p-3 bg-emerald-50 rounded-lg">
                      <span className="text-emerald-700 flex items-center gap-2">
                        <span className="text-lg">📊</span>
                        <span>Progress:</span>
                      </span>
                      <span className="font-bold text-emerald-600">{delivery.progress}%</span>
                    </div>
                    {delivery.insurance && (
                      <div className="flex justify-between p-3 bg-amber-50 rounded-lg">
                        <span className="text-amber-700 flex items-center gap-2">
                          <span className="text-lg">🛡️</span>
                          <span>Insurance:</span>
                        </span>
                        <span className="font-bold text-amber-600">Protected</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <button 
                      onClick={() => {
                        // Ola Maps location view with API key
                        const lat = delivery.currentLocation.lat || 21.1458;
                        const lng = delivery.currentLocation.lng || 79.0882;
                        window.open(`https://maps.olakrutrim.com/?q=${lat},${lng}&api_key=${OLA_MAPS_API_KEY}`, '_blank');
                      }}
                      className="py-3 bg-gradient-to-r from-purple-500 to-purple-600 text-white rounded-xl font-bold text-sm shadow-lg transform hover:scale-105 active:scale-95 transition-all"
                    >
                      <span className="flex items-center justify-center gap-1">
                        <span>🗺️</span>
                        <span>View on Ola Maps</span>
                      </span>
                    </button>
                    <button 
                      onClick={() => {
                        // Ola Maps directions with API key
                        const destLat = delivery.deliveryLocation?.lat || 28.7041;
                        const destLng = delivery.deliveryLocation?.lng || 77.1025;
                        window.open(`https://maps.olakrutrim.com/directions?destination=${destLat},${destLng}&api_key=${OLA_MAPS_API_KEY}`, '_blank');
                      }}
                      className="py-3 bg-gradient-to-r from-indigo-500 to-indigo-600 text-white rounded-xl font-bold text-sm shadow-lg transform hover:scale-105 active:scale-95 transition-all"
                    >
                      <span className="flex items-center justify-center gap-1">
                        <span>🧭</span>
                        <span>Get Directions</span>
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <button className="py-3 bg-gradient-to-r from-sky-500 to-sky-600 text-white rounded-xl font-bold text-sm shadow-lg transform hover:scale-105 active:scale-95 transition-all">
                      <span className="flex items-center justify-center gap-1">
                        <span>📱</span>
                        <span>Call</span>
                      </span>
                    </button>
                    <button className="py-3 bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl font-bold text-sm shadow-lg transform hover:scale-105 active:scale-95 transition-all">
                      <span className="flex items-center justify-center gap-1">
                        <span>💬</span>
                        <span>Chat</span>
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Messages Tab */}
        {activeTab === 'messages' && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-sky-800 flex items-center gap-2">
              <span>💬</span>
              <span>Messages</span>
            </h2>
            <div className="glass rounded-2xl p-12 shadow-xl border-2 border-sky-200 text-center">
              <div className="relative inline-block mb-4">
                <div className="text-8xl opacity-50">💬</div>
                <div className="absolute -top-2 -right-2 text-3xl">✨</div>
              </div>
              <div className="text-sky-800 font-bold text-lg mb-2">No messages yet</div>
              <div className="text-sm text-sky-600 mb-4">Start a conversation when you accept a delivery</div>
              <button 
                onClick={() => handleTabChange('browse')}
                className="px-6 py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold shadow-lg transform hover:scale-105 active:scale-95 transition-all"
              >
                Browse Parcels →
              </button>
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="space-y-4">
            <div className="text-center py-6 glass rounded-2xl shadow-xl border-2 border-white relative overflow-hidden">
              {/* Decorative Elements */}
              <div className="absolute top-0 right-0 w-20 h-20 bg-sky-300 rounded-full opacity-10 -translate-y-10 translate-x-10"></div>
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-400 rounded-full opacity-10 translate-y-16 -translate-x-16"></div>
              
              <div className="relative z-10">
                <div className="relative inline-block mb-4">
                  {userProfile.photo ? (
                    <div className="relative">
                      <img src={userProfile.photo} alt="Profile" className="w-28 h-28 rounded-full border-4 border-white shadow-2xl" />
                      <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-white text-xl shadow-lg pulse">
                        ✓
                      </div>
                    </div>
                  ) : (
                    <div className="relative">
                      <div className="w-28 h-28 bg-gradient-to-br from-sky-400 to-blue-500 rounded-full border-4 border-white shadow-2xl flex items-center justify-center text-white text-6xl font-bold">
                        {userProfile.name.charAt(0)}
                      </div>
                      <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-white text-xl shadow-lg pulse">
                        ✓
                      </div>
                    </div>
                  )}
                  <label className="absolute bottom-0 right-0 bg-white text-sky-600 rounded-full p-3 shadow-xl cursor-pointer border-2 border-sky-400 hover:scale-110 transition-all">
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                    </svg>
                    <input type="file" className="hidden" accept="image/*" 
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (e) => setUserProfile({...userProfile, photo: e.target.result});
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="text-4xl font-black text-sky-800 mt-4 gradient-text" style={{fontFamily: "'Poppins', sans-serif"}}>{userProfile.name}</div>
                <div className="text-sky-600 text-sm mt-1 font-medium">{userProfile.phone}</div>
                <div className="flex justify-center gap-2 mt-3 flex-wrap">
                  {userProfile.phoneVerified && (
                    <span className="text-xs bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold shadow-sm border border-emerald-200">
                      ✓ Phone
                    </span>
                  )}
                  {userProfile.emailVerified && (
                    <span className="text-xs bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold shadow-sm border border-emerald-200">
                      ✓ Email
                    </span>
                  )}
                  {userProfile.govtIdVerified && (
                    <span className="text-xs bg-emerald-100 text-emerald-700 px-3 py-1 rounded-full font-semibold shadow-sm border border-emerald-200">
                      ✓ ID
                    </span>
                  )}
                  {userProfile.kycVerified && (
                    <span className="text-xs bg-gradient-to-r from-indigo-500 to-purple-600 text-white px-3 py-1 rounded-full font-bold shadow-md border border-purple-300 pulse flex items-center gap-1">
                      <span>🛡️</span><span>Verified Carrier</span>
                    </span>
                  )}
                  {!userProfile.kycVerified && kycData.submittedAt && kycStep !== 'approved' && (
                    <span className="text-xs bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-semibold border border-amber-300 flex items-center gap-1">
                      <span>⏳</span><span>KYC Pending</span>
                    </span>
                  )}
                  <span className="text-xs bg-amber-100 text-amber-700 px-3 py-1 rounded-full font-semibold shadow-sm border border-amber-200">
                    ⭐ 4.9 Rating
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-lg border border-sky-200">
              <h3 className="font-bold text-sky-800 mb-3">🛡️ Verification</h3>
              <div className="space-y-2">
                {['phone', 'email', 'govtId'].map((type) => {
                  const verified = type === 'phone' ? userProfile.phoneVerified : type === 'email' ? userProfile.emailVerified : userProfile.govtIdVerified;
                  return (
                    <div key={type} className="flex items-center justify-between py-2 border-b border-sky-100 last:border-0">
                      <div className="flex items-center gap-2 text-sky-800">
                        <span className={verified ? 'text-emerald-500 text-xl' : 'text-gray-400'}>
                          {verified ? '✓' : '○'}
                        </span>
                        <span className="text-sm capitalize">{type === 'govtId' ? 'Govt ID' : type}</span>
                      </div>
                      {!verified && (
                        <button onClick={() => sendOtp(type)} className="text-xs bg-amber-400 text-gray-900 px-3 py-1 rounded-full font-bold hover:bg-amber-500">
                          Verify
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ── KYC Card ──────────────────────────────────────────────────── */}
            {(() => {
              const isApproved = userProfile.kycVerified;
              const isPending  = !isApproved && kycData.submittedAt;
              const isNew      = !isApproved && !isPending;

              return (
                <div className={`rounded-2xl p-4 shadow-xl border-2 relative overflow-hidden transition-all ${
                  isApproved ? 'bg-gradient-to-br from-indigo-500 to-purple-600 border-purple-400'
                  : isPending ? 'bg-gradient-to-br from-amber-50 to-orange-50 border-amber-300'
                  : 'bg-white border-sky-200'
                }`}>
                  <div className="absolute top-0 right-0 text-7xl opacity-10">🛡️</div>
                  <div className="relative z-10">

                    {/* Header */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-md ${
                          isApproved ? 'bg-white bg-opacity-20' : isPending ? 'bg-amber-200' : 'bg-indigo-100'
                        }`}>🪪</div>
                        <div>
                          <div className={`font-bold text-sm ${isApproved ? 'text-white' : 'text-sky-800'}`}>
                            Carrier KYC
                          </div>
                          <div className={`text-xs ${isApproved ? 'text-purple-200' : isPending ? 'text-amber-600 font-semibold' : 'text-sky-500'}`}>
                            {isApproved ? 'Identity Verified ✓' : isPending ? 'Under Review — 24–48 hrs' : 'Optional · Unlock Verified Badge'}
                          </div>
                        </div>
                      </div>
                      {isApproved && (
                        <span className="text-xs bg-white bg-opacity-20 text-white px-3 py-1 rounded-full font-bold border border-white border-opacity-30 pulse">
                          🛡️ Verified
                        </span>
                      )}
                      {isPending && (
                        <span className="text-xs bg-amber-400 text-gray-900 px-3 py-1 rounded-full font-bold pulse">
                          ⏳ Pending
                        </span>
                      )}
                    </div>

                    {/* Approved state */}
                    {isApproved && (
                      <div className="bg-white bg-opacity-15 rounded-xl p-4 border border-white border-opacity-20">
                        <div className="flex items-center gap-3 mb-3">
                          {kycData.selfiePreview
                            ? <img src={kycData.selfiePreview} alt="Selfie" className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-lg" />
                            : <div className="w-14 h-14 rounded-full bg-white bg-opacity-30 flex items-center justify-center text-3xl">🤳</div>
                          }
                          <div>
                            <div className="font-bold text-white">{userProfile.name}</div>
                            <div className="text-xs text-purple-200 mt-0.5">Aadhaar: {kycData.aadhaarNumber || 'XXXX XXXX 3456'}</div>
                            <div className="text-xs text-purple-200">Verified on {kycData.reviewedAt}</div>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          {['Aadhaar Upload ✓','Selfie Match ✓','Name Match ✓','ID Authenticity ✓'].map(c => (
                            <div key={c} className="bg-white bg-opacity-10 rounded-lg px-2 py-1.5 text-purple-100 font-medium">{c}</div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Pending state */}
                    {isPending && !isApproved && (
                      <>
                        <div className="bg-amber-100 rounded-xl p-3 mb-3 border border-amber-200">
                          <div className="flex items-center gap-3 mb-2">
                            {kycData.selfiePreview
                              ? <img src={kycData.selfiePreview} alt="Selfie" className="w-12 h-12 rounded-full object-cover border-2 border-amber-300 shadow" />
                              : <div className="w-12 h-12 rounded-full bg-amber-200 flex items-center justify-center text-2xl">🤳</div>
                            }
                            <div>
                              <div className="font-bold text-amber-800 text-sm">Documents Submitted</div>
                              <div className="text-xs text-amber-600 mt-0.5">Submitted on {kycData.submittedAt}</div>
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            {[
                              ['Masked Aadhaar', kycData.aadhaarFile ? '✓ Uploaded' : '—', !!kycData.aadhaarFile],
                              ['Selfie Photo',   kycData.selfieFile  ? '✓ Uploaded' : '—', !!kycData.selfieFile],
                              ['Admin Review', 'In Progress…', false],
                            ].map(([label, status, done]) => (
                              <div key={label} className="flex items-center justify-between text-xs">
                                <span className="text-amber-700 font-medium">{label}</span>
                                <span className={`font-bold ${done ? 'text-emerald-600' : 'text-amber-500'}`}>{status}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        {/* Demo: Simulate admin approval */}
                        <button
                          onClick={() => {
                            setKycData(d => ({ ...d, reviewedAt: new Date().toLocaleDateString('en-IN') }));
                            setKycStep('approved');
                            setUserProfile(p => ({ ...p, kycVerified: true }));
                          }}
                          className="w-full py-2 border-2 border-dashed border-amber-400 text-amber-700 rounded-xl text-xs font-bold hover:bg-amber-50 transition-all"
                        >
                          🔧 Simulate Admin Approval (Demo)
                        </button>
                      </>
                    )}

                    {/* New / not submitted */}
                    {isNew && (
                      <>
                        <div className="grid grid-cols-3 gap-2 mb-3">
                          {[
                            { icon: '🪪', label: 'Upload Aadhaar', sub: 'Masked copy' },
                            { icon: '🤳', label: 'Take Selfie',    sub: 'Live photo' },
                            { icon: '🛡️', label: 'Get Verified',  sub: 'Earn badge' },
                          ].map((s, i) => (
                            <div key={i} className="bg-sky-50 rounded-xl p-2.5 text-center border border-sky-200">
                              <div className="text-2xl mb-1">{s.icon}</div>
                              <div className="text-xs font-bold text-sky-800">{s.label}</div>
                              <div className="text-xs text-sky-500 mt-0.5">{s.sub}</div>
                            </div>
                          ))}
                        </div>
                        <div className="bg-sky-50 rounded-xl p-3 mb-3 border border-sky-200 text-xs text-sky-700 space-y-1">
                          {['Unlock "Verified Carrier" badge on your profile',
                            'Appear higher in sender search results',
                            'Earn trust — 3× more parcel matches'].map(b => (
                            <div key={b} className="flex items-center gap-2">
                              <span className="text-emerald-500 font-bold">✓</span>{b}
                            </div>
                          ))}
                        </div>
                        <button
                          onClick={() => { setKycStep('intro'); setShowKycModal(true); }}
                          className="w-full py-3 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-xl font-bold shadow-lg hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
                        >
                          <span>🪪</span><span>Start KYC Verification</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}
            {/* ────────────────────────────────────────────────────────────── */}

            {/* ── Carrier Dashboard ─────────────────────────────────────────── */}
            <div className={`rounded-2xl p-5 shadow-xl border-2 relative overflow-hidden ${
              subscription.active
                ? 'bg-gradient-to-br from-emerald-500 to-green-600 border-emerald-400 text-white'
                : 'bg-white border-sky-200'
            }`}>
              {/* decorative glow */}
              <div className="absolute top-0 right-0 text-8xl opacity-10">🚚</div>
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl shadow-lg ${
                      subscription.active ? 'bg-white bg-opacity-20' : 'bg-sky-100'
                    }`}>🚚</div>
                    <div>
                      <div className={`font-bold text-base ${subscription.active ? 'text-white' : 'text-sky-800'}`}>
                        Carrier Dashboard
                      </div>
                      <div className={`text-xs font-medium ${subscription.active ? 'text-emerald-100' : 'text-sky-500'}`}>
                        {subscription.active ? `Plan: ₹${subscription.plan} — ${subscription.label}` : 'No active plan'}
                      </div>
                    </div>
                  </div>
                  {subscription.active && (
                    <span className="text-xs bg-white bg-opacity-25 text-white px-3 py-1 rounded-full font-bold border border-white border-opacity-30 pulse">
                      ✓ Active
                    </span>
                  )}
                </div>

                {subscription.active ? (
                  <>
                    {/* Deliveries counter */}
                    <div className="bg-white bg-opacity-20 rounded-xl p-4 mb-3 border border-white border-opacity-20">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-emerald-50">Deliveries Remaining</span>
                        <span className="text-2xl font-black text-white">
                          {subscription.deliveriesLeft === Infinity ? '∞' : subscription.deliveriesLeft}
                          {subscription.deliveriesTotal !== Infinity && (
                            <span className="text-base font-medium text-emerald-100"> / {subscription.deliveriesTotal}</span>
                          )}
                        </span>
                      </div>
                      {subscription.deliveriesTotal !== Infinity && (
                        <div className="h-2 bg-white bg-opacity-30 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-white rounded-full transition-all duration-700"
                            style={{ width: `${(subscription.deliveriesLeft / subscription.deliveriesTotal) * 100}%` }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                      <div className="bg-white bg-opacity-15 rounded-lg p-2 border border-white border-opacity-20">
                        <div className="text-emerald-100 mb-0.5">Activated</div>
                        <div className="font-bold text-white">{subscription.activatedOn}</div>
                      </div>
                      <div className="bg-white bg-opacity-15 rounded-lg p-2 border border-white border-opacity-20">
                        <div className="text-emerald-100 mb-0.5">Expires</div>
                        <div className="font-bold text-white">{subscription.expiresOn}</div>
                      </div>
                    </div>
                    <div className="bg-white bg-opacity-10 rounded-lg px-3 py-2 text-xs text-emerald-100 mb-3 border border-white border-opacity-15">
                      Txn: <span className="font-mono font-bold text-white">{subscription.transactionId}</span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => { setSelectedPlan(null); setPaymentStep('form'); setShowPlanModal(true); }}
                        className="flex-1 py-2.5 bg-white bg-opacity-20 text-white rounded-xl font-bold text-sm border border-white border-opacity-30 hover:bg-opacity-30 transition-all"
                      >
                        🔄 Upgrade / Renew
                      </button>
                      {subscription.deliveriesLeft !== Infinity && subscription.deliveriesLeft > 0 && (
                        <button
                          onClick={() => setSubscription(s => ({ ...s, deliveriesLeft: s.deliveriesLeft - 1 }))}
                          className="flex-1 py-2.5 bg-white text-emerald-600 rounded-xl font-bold text-sm shadow-lg hover:shadow-xl transition-all"
                        >
                          ✓ Use 1 Delivery
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-sky-600 mb-4">
                      Activate a carrier plan to start accepting parcels and earning from your trips.
                    </p>
                    <div className="flex gap-2 mb-3">
                      <div className="flex-1 bg-sky-50 rounded-lg p-2 text-center border border-sky-200">
                        <div className="text-lg">📦</div>
                        <div className="text-xs font-bold text-sky-700 mt-1">10 Deliveries</div>
                        <div className="text-xs text-sky-600">₹100</div>
                      </div>
                      <div className="flex-1 bg-emerald-50 rounded-lg p-2 text-center border border-emerald-200">
                        <div className="text-lg">🚀</div>
                        <div className="text-xs font-bold text-emerald-700 mt-1">25 Deliveries</div>
                        <div className="text-xs text-emerald-600">₹199</div>
                      </div>
                      <div className="flex-1 bg-purple-50 rounded-lg p-2 text-center border border-purple-200">
                        <div className="text-lg">♾️</div>
                        <div className="text-xs font-bold text-purple-700 mt-1">Unlimited</div>
                        <div className="text-xs text-purple-600">₹299</div>
                      </div>
                    </div>
                    <button
                      onClick={() => { setSelectedPlan(null); setPaymentStep('form'); setShowPlanModal(true); }}
                      className="w-full py-3.5 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold shadow-lg transform hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
                    >
                      <span>⚡</span>
                      <span>Activate Carrier Plan</span>
                    </button>
                  </>
                )}
              </div>
            </div>
            {/* ────────────────────────────────────────────────────────────── */}

            <div className="bg-white rounded-2xl p-4 shadow-lg border border-sky-200">
              <h3 className="font-bold text-sky-800 mb-3">📊 Carrier Stats</h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-sky-50 rounded-xl p-3 border border-sky-200">
                  <div className="text-2xl font-black text-sky-700">{earnings.completedTrips}</div>
                  <div className="text-xs text-sky-600 font-medium mt-1">Trips Done</div>
                </div>
                <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                  <div className="text-2xl font-black text-emerald-700">₹{(earnings.thisMonth/1000).toFixed(1)}k</div>
                  <div className="text-xs text-emerald-600 font-medium mt-1">This Month</div>
                </div>
                <div className="bg-amber-50 rounded-xl p-3 border border-amber-200">
                  <div className="text-2xl font-black text-amber-700">4.9⭐</div>
                  <div className="text-xs text-amber-600 font-medium mt-1">Rating</div>
                </div>
              </div>
            </div>


            <div className="bg-white rounded-2xl overflow-hidden shadow-lg border border-sky-200">
              {['My Bookings', 'My Trips', 'Payment Methods', 'Wallet', 'Insurance Plans', 'Ratings & Reviews', 'Referral Program', 'Help & Support', 'Settings', 'Privacy Policy'].map((item, i) => (
                <div key={i} className="flex items-center justify-between p-4 border-b border-sky-100 last:border-0 text-sky-800 hover:bg-sky-50 cursor-pointer transition-colors">
                  <span className="font-medium">{item}</span>
                  <span className="text-sky-400">›</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => setIsAuthenticated(false)}
              className="w-full py-4 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-2xl font-bold transform active:scale-95 transition-all shadow-lg"
            >
              Logout
            </button>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <div className="bg-white border-t-2 border-sky-200 px-2 py-3 flex justify-around shadow-2xl relative">
        {/* Decorative top border animation */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-400 via-blue-500 to-sky-400 shimmer"></div>
        
        {[
          { id: 'home', icon: '🏠', label: 'Home' },
          { id: 'browse', icon: '🔍', label: 'Browse' },
          { id: 'offerTrip', icon: '✈️', label: 'Offer' },
          { id: 'track', icon: '📍', label: 'Track' },
          { id: 'messages', icon: '💬', label: 'Chat' },
          { id: 'profile', icon: '👤', label: 'Profile' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => handleTabChange(tab.id)}
            className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl transition-all transform relative ${
              activeTab === tab.id 
                ? 'scale-110 text-sky-600' 
                : 'text-sky-400 hover:text-sky-600 hover:scale-105'
            }`}
          >
            {/* Active indicator */}
            {activeTab === tab.id && (
              <div className="absolute inset-0 bg-gradient-to-br from-sky-100 to-blue-100 rounded-xl -z-10 shadow-lg">
                <div className="absolute inset-0 bg-white opacity-50 rounded-xl animate-pulse"></div>
              </div>
            )}
            
            <span className={`text-2xl ${activeTab === tab.id ? 'pulse' : ''}`}>{tab.icon}</span>
            <span className={`text-xs font-bold ${activeTab === tab.id ? 'gradient-text' : ''}`}>{tab.label}</span>
            
            {/* Notification badges for messages */}
            {tab.id === 'messages' && (
              <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center font-bold pulse shadow-lg">
                3
              </div>
            )}
          </button>
        ))}
      </div>

      {/* OTP Verification Modal */}
      {showOtpVerification && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border-2 border-sky-300">
            <h3 className="text-2xl font-bold text-sky-800 mb-4">Enter OTP</h3>
            <p className="text-sky-600 text-sm mb-4">
              We've sent a 6-digit OTP to verify your {otpType}
            </p>
            <input 
              type="text" 
              maxLength="6"
              placeholder="Enter 6-digit OTP"
              value={otpValue}
              onChange={(e) => setOtpValue(e.target.value)}
              className="w-full p-4 bg-sky-50 rounded-xl text-gray-800 text-center text-2xl font-bold tracking-widest mb-4 border-2 border-sky-300"
            />
            <p className="text-xs text-sky-600 mb-4 text-center">Demo OTP: 123456</p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowOtpVerification(false);
                  setOtpValue('');
                }}
                className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200"
              >
                Cancel
              </button>
              <button
                onClick={verifyOtp}
                className="flex-1 py-3 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold shadow-lg"
              >
                Verify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Price Calculator Modal */}
      {showPriceCalculator && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border-2 border-sky-300 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-2xl font-bold text-sky-800">Price Calculator</h3>
              <button onClick={() => {
                setShowPriceCalculator(false);
                setCalculatedPrice(null);
              }} className="text-sky-600 text-3xl font-bold hover:text-sky-800">×</button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-semibold text-sky-700 mb-2">Distance (km)</label>
                <input type="number" id="calc-distance" placeholder="e.g., 500" 
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-300 font-medium" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-sky-700 mb-2">Weight (kg)</label>
                <input type="number" id="calc-weight" placeholder="e.g., 5" 
                  className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-300 font-medium" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-sky-700 mb-2">Travel Mode</label>
                <select id="calc-mode" className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-300 font-medium">
                  <option value="bus">🚌 Bus/Train (₹0.3/km)</option>
                  <option value="car">🚗 Car (₹0.5/km)</option>
                  <option value="train">🚆 Train (₹0.4/km)</option>
                  <option value="bike">🏍️ Bike (₹0.25/km)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-sky-700 mb-2">Urgency</label>
                <select id="calc-urgency" className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-300 font-medium">
                  <option value="1">Normal (3-5 days)</option>
                  <option value="1.5">Express (1-2 days)</option>
                  <option value="2">Same Day</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-sky-700 mb-2">Insurance</label>
                <select id="calc-insurance" className="w-full p-3 bg-sky-50 rounded-xl text-gray-800 border border-sky-300 font-medium">
                  <option value="0">No Insurance</option>
                  <option value="50">Basic Cover (₹50)</option>
                  <option value="150">Premium Cover (₹150)</option>
                </select>
              </div>

              {calculatedPrice && (
                <div className="bg-gradient-to-br from-emerald-50 to-sky-50 rounded-2xl p-4 border-2 border-emerald-300">
                  <h4 className="font-bold text-emerald-800 mb-3">Price Breakdown</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-sky-700">Base Price:</span>
                      <span className="font-bold text-sky-800">₹{calculatedPrice.base}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sky-700">Insurance:</span>
                      <span className="font-bold text-sky-800">₹{calculatedPrice.insurance}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sky-700">Packaging:</span>
                      <span className="font-bold text-sky-800">₹{calculatedPrice.packaging}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sky-700">Handling:</span>
                      <span className="font-bold text-sky-800">₹{calculatedPrice.handling}</span>
                    </div>
                    <div className="border-t-2 border-emerald-300 pt-2 mt-2 flex justify-between">
                      <span className="font-bold text-emerald-800 text-lg">Total:</span>
                      <span className="font-bold text-emerald-600 text-2xl">₹{calculatedPrice.total}</span>
                    </div>
                  </div>
                </div>
              )}

              <button 
                onClick={calculatePrice}
                className="w-full py-4 bg-gradient-to-r from-sky-500 to-blue-600 text-white rounded-xl font-bold shadow-lg text-lg"
              >
                Calculate Price
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ── KYC Modal ────────────────────────────────────────────────────── */}
      {showKycModal && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-end justify-center z-50">
          <div className="bg-white rounded-t-3xl w-full max-w-md shadow-2xl max-h-[92vh] overflow-y-auto">

            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
            </div>

            {/* Progress stepper */}
            {kycStep !== 'pending' && kycStep !== 'approved' && (
              <div className="px-5 pt-2 pb-0">
                <div className="flex items-center gap-0">
                  {[['intro','1','Intro'],['aadhaar','2','Aadhaar'],['selfie','3','Selfie'],['review','4','Review']].map(([s, n, label], i, arr) => {
                    const steps = ['intro','aadhaar','selfie','review'];
                    const cur   = steps.indexOf(kycStep);
                    const mine  = steps.indexOf(s);
                    const done  = cur > mine;
                    const active= cur === mine;
                    return (
                      <React.Fragment key={s}>
                        <div className="flex flex-col items-center">
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                            done   ? 'bg-emerald-500 text-white'
                            : active ? 'bg-indigo-600 text-white ring-4 ring-indigo-200'
                            : 'bg-gray-200 text-gray-400'}`}>
                            {done ? '✓' : n}
                          </div>
                          <div className={`text-xs mt-1 font-semibold ${active ? 'text-indigo-600' : done ? 'text-emerald-600' : 'text-gray-400'}`}>{label}</div>
                        </div>
                        {i < arr.length - 1 && (
                          <div className={`flex-1 h-0.5 mb-4 mx-1 ${done ? 'bg-emerald-400' : 'bg-gray-200'}`} />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="px-5 pb-7 pt-3">

              {/* ─── STEP: Intro ─── */}
              {kycStep === 'intro' && (
                <div>
                  <div className="text-center mb-5">
                    <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-3xl flex items-center justify-center text-4xl mx-auto mb-4 shadow-xl">🪪</div>
                    <h3 className="text-2xl font-black text-gray-900">KYC Verification</h3>
                    <p className="text-sm text-gray-500 mt-1">Takes less than 2 minutes</p>
                  </div>
                  <div className="space-y-3 mb-5">
                    {[
                      { step:'1', icon:'🪪', title:'Upload Masked Aadhaar', desc:'Only last 4 digits visible — your privacy is protected' },
                      { step:'2', icon:'🤳', title:'Take a Selfie',         desc:'Live photo to match your identity' },
                      { step:'3', icon:'👀', title:'Admin Reviews',         desc:'Typically approved within 24–48 hours' },
                      { step:'4', icon:'🛡️', title:'Verified Badge',       desc:'"Verified Carrier" appears on all your trip listings' },
                    ].map(item => (
                      <div key={item.step} className="flex items-start gap-3 p-3 bg-indigo-50 rounded-xl border border-indigo-100">
                        <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center text-white text-lg shrink-0 shadow-md">{item.icon}</div>
                        <div>
                          <div className="font-bold text-gray-800 text-sm">{item.title}</div>
                          <div className="text-xs text-gray-500 mt-0.5">{item.desc}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-700 flex gap-2">
                    <span>ℹ️</span>
                    <span>Your documents are encrypted and stored securely. We never share your data with third parties.</span>
                  </div>
                  <button onClick={() => setKycStep('aadhaar')}
                    className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl font-black text-base shadow-xl hover:scale-105 active:scale-95 transition-all">
                    Start Verification →
                  </button>
                  <button onClick={() => setShowKycModal(false)} className="w-full mt-2 py-2 text-gray-400 text-sm">
                    Maybe Later
                  </button>
                </div>
              )}

              {/* ─── STEP: Aadhaar Upload ─── */}
              {kycStep === 'aadhaar' && (
                <div>
                  <h3 className="text-xl font-black text-gray-900 mb-1">Upload Masked Aadhaar</h3>
                  <p className="text-sm text-gray-500 mb-4">Make sure the first 8 digits are blacked out. Only last 4 digits should be visible.</p>

                  {/* Example of what masked Aadhaar looks like */}
                  <div className="bg-gray-900 rounded-2xl p-4 mb-4 border-2 border-gray-700 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-gray-800 to-gray-900 opacity-80" />
                    <div className="relative z-10">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-white font-bold text-xs">आ</div>
                        <div>
                          <div className="text-white text-xs font-bold">आधार कार्ड / AADHAAR CARD</div>
                          <div className="text-gray-400 text-xs">Government of India</div>
                        </div>
                      </div>
                      <div className="text-gray-300 text-xs font-medium mb-1">{userProfile.name}</div>
                      <div className="flex gap-2 items-center">
                        <div className="flex gap-1">
                          {['████','████'].map((b,i) => (
                            <span key={i} className="bg-gray-700 text-gray-500 px-2 py-1 rounded text-xs font-mono">{b}</span>
                          ))}
                          <span className="bg-gray-700 text-white px-2 py-1 rounded text-xs font-mono">3456</span>
                        </div>
                        <span className="text-gray-500 text-xs">← Masked</span>
                      </div>
                    </div>
                  </div>

                  {/* Upload zone */}
                  <label className={`block w-full border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all mb-3 ${
                    kycData.aadhaarPreview ? 'border-emerald-400 bg-emerald-50' : 'border-indigo-300 bg-indigo-50 hover:bg-indigo-100'}`}>
                    {kycData.aadhaarPreview ? (
                      <div>
                        <img src={kycData.aadhaarPreview} alt="Aadhaar" className="w-full max-h-36 object-cover rounded-xl mb-2 border border-emerald-200" />
                        <div className="text-emerald-700 font-bold text-sm">✓ Aadhaar Uploaded</div>
                        <div className="text-xs text-emerald-500 mt-1">Tap to change</div>
                      </div>
                    ) : (
                      <div>
                        <div className="text-4xl mb-2">📤</div>
                        <div className="font-bold text-indigo-700 text-sm">Tap to upload Aadhaar</div>
                        <div className="text-xs text-indigo-400 mt-1">JPG, PNG, PDF • Max 5MB</div>
                      </div>
                    )}
                    <input type="file" accept="image/*,application/pdf" className="hidden"
                      onChange={e => {
                        const f = e.target.files[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = ev => setKycData(d => ({ ...d, aadhaarFile: f, aadhaarPreview: ev.target.result }));
                        reader.readAsDataURL(f);
                      }} />
                  </label>

                  {/* Aadhaar last 4 digits */}
                  <div className="mb-4">
                    <label className="block text-xs font-bold text-gray-600 mb-1">Last 4 digits of Aadhaar</label>
                    <div className="flex gap-2 items-center">
                      <div className="flex gap-1">
                        {['XXXX','XXXX'].map((p,i) => (
                          <div key={i} className="w-16 h-11 bg-gray-100 border border-gray-300 rounded-lg flex items-center justify-center text-gray-400 font-mono text-sm">{p}</div>
                        ))}
                        <input
                          type="text"
                          maxLength="4"
                          placeholder="3456"
                          value={kycData.aadhaarNumber}
                          onChange={e => setKycData(d => ({ ...d, aadhaarNumber: 'XXXX XXXX ' + e.target.value.replace(/\D/g,'').slice(0,4) }))}
                          className="w-16 h-11 border-2 border-indigo-300 rounded-lg text-center font-mono text-sm focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 outline-none font-bold"
                        />
                      </div>
                      <span className="text-xs text-gray-400">Only last 4 visible</span>
                    </div>
                  </div>

                  <div className="bg-blue-50 rounded-xl p-3 mb-4 text-xs text-blue-700 flex gap-2">
                    <span>🔒</span>
                    <span>Your Aadhaar is stored with AES-256 encryption and never shared externally.</span>
                  </div>

                  <button
                    onClick={() => { if (kycData.aadhaarFile || true) setKycStep('selfie'); }}
                    className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl font-black shadow-xl hover:scale-105 active:scale-95 transition-all"
                  >
                    Continue to Selfie →
                  </button>
                  <button onClick={() => setKycStep('intro')} className="w-full mt-2 py-2 text-gray-400 text-sm">← Back</button>
                </div>
              )}

              {/* ─── STEP: Selfie ─── */}
              {kycStep === 'selfie' && (
                <div>
                  <h3 className="text-xl font-black text-gray-900 mb-1">Take a Selfie</h3>
                  <p className="text-sm text-gray-500 mb-4">A clear front-facing photo so we can verify your identity matches your Aadhaar.</p>

                  {/* Tips */}
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    {[['💡','Good Lighting','Well-lit face'],['👀','Face Forward','Look at camera'],
                      ['🚫','No Glasses','Remove sunglasses'],['🎭','No Filters','No beauty mode']].map(([i,t,d]) => (
                      <div key={t} className="bg-gray-50 rounded-xl p-2.5 border border-gray-200 flex items-start gap-2">
                        <span className="text-lg">{i}</span>
                        <div>
                          <div className="text-xs font-bold text-gray-700">{t}</div>
                          <div className="text-xs text-gray-400">{d}</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Selfie upload */}
                  <label className={`block w-full border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all mb-4 ${
                    kycData.selfiePreview ? 'border-emerald-400 bg-emerald-50' : 'border-indigo-300 bg-indigo-50 hover:bg-indigo-100'}`}>
                    {kycData.selfiePreview ? (
                      <div>
                        <img src={kycData.selfiePreview} alt="Selfie" className="w-32 h-32 object-cover rounded-full border-4 border-emerald-300 shadow-lg mx-auto mb-2" />
                        <div className="text-emerald-700 font-bold text-sm">✓ Selfie Captured</div>
                        <div className="text-xs text-emerald-500 mt-1">Tap to retake</div>
                      </div>
                    ) : (
                      <div>
                        {/* Selfie frame graphic */}
                        <div className="relative w-28 h-28 mx-auto mb-3">
                          <div className="w-full h-full rounded-full bg-indigo-100 border-4 border-dashed border-indigo-300 flex items-center justify-center">
                            <div className="text-5xl">🤳</div>
                          </div>
                          {/* Corner brackets */}
                          {['-top-1 -left-1','top-1 -left-1','-top-1 -right-1','top-1 -right-1'].slice(0,1).map(c => null)}
                        </div>
                        <div className="font-bold text-indigo-700 text-sm">Tap to take selfie / upload photo</div>
                        <div className="text-xs text-indigo-400 mt-1">Camera or gallery • JPG, PNG</div>
                      </div>
                    )}
                    <input type="file" accept="image/*" capture="user" className="hidden"
                      onChange={e => {
                        const f = e.target.files[0];
                        if (!f) return;
                        const reader = new FileReader();
                        reader.onload = ev => setKycData(d => ({ ...d, selfieFile: f, selfiePreview: ev.target.result }));
                        reader.readAsDataURL(f);
                      }} />
                  </label>

                  <button
                    onClick={() => { if (kycData.selfieFile || true) setKycStep('review'); }}
                    className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl font-black shadow-xl hover:scale-105 active:scale-95 transition-all"
                  >
                    Review & Submit →
                  </button>
                  <button onClick={() => setKycStep('aadhaar')} className="w-full mt-2 py-2 text-gray-400 text-sm">← Back</button>
                </div>
              )}

              {/* ─── STEP: Review ─── */}
              {kycStep === 'review' && (
                <div>
                  <h3 className="text-xl font-black text-gray-900 mb-1">Review & Submit</h3>
                  <p className="text-sm text-gray-500 mb-4">Check everything looks good before submitting.</p>

                  <div className="space-y-3 mb-5">
                    {/* Aadhaar preview */}
                    <div className={`rounded-2xl p-4 border-2 ${kycData.aadhaarFile ? 'border-emerald-200 bg-emerald-50' : 'border-gray-200 bg-gray-50'}`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="font-bold text-gray-800 text-sm flex items-center gap-2"><span>🪪</span>Masked Aadhaar</div>
                        {kycData.aadhaarFile
                          ? <span className="text-xs text-emerald-600 font-bold bg-emerald-100 px-2 py-0.5 rounded-full">✓ Uploaded</span>
                          : <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">Demo Mode</span>
                        }
                      </div>
                      {kycData.aadhaarPreview
                        ? <img src={kycData.aadhaarPreview} alt="Aadhaar" className="w-full h-20 object-cover rounded-xl border border-emerald-200" />
                        : <div className="w-full h-12 bg-gray-900 rounded-xl flex items-center justify-center text-gray-400 text-xs">████ ████ 3456 (demo)</div>
                      }
                      <div className="text-xs text-gray-500 mt-2">Number: {kycData.aadhaarNumber || 'XXXX XXXX 3456'}</div>
                    </div>

                    {/* Selfie preview */}
                    <div className={`rounded-2xl p-4 border-2 ${kycData.selfieFile ? 'border-emerald-200 bg-emerald-50' : 'border-gray-200 bg-gray-50'}`}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="font-bold text-gray-800 text-sm flex items-center gap-2"><span>🤳</span>Selfie Photo</div>
                        {kycData.selfieFile
                          ? <span className="text-xs text-emerald-600 font-bold bg-emerald-100 px-2 py-0.5 rounded-full">✓ Captured</span>
                          : <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">Demo Mode</span>
                        }
                      </div>
                      <div className="flex items-center gap-3">
                        {kycData.selfiePreview
                          ? <img src={kycData.selfiePreview} alt="Selfie" className="w-16 h-16 rounded-full object-cover border-2 border-emerald-300" />
                          : <div className="w-16 h-16 rounded-full bg-indigo-100 flex items-center justify-center text-3xl border-2 border-indigo-200">🤳</div>
                        }
                        <div className="text-xs text-gray-500">
                          <div className="font-medium text-gray-700">{userProfile.name}</div>
                          <div className="mt-0.5">Live selfie match enabled</div>
                        </div>
                      </div>
                    </div>

                    {/* Checklist */}
                    <div className="bg-indigo-50 rounded-xl p-3 border border-indigo-200">
                      <div className="text-xs font-bold text-indigo-800 mb-2">Submission Checklist</div>
                      {[
                        ['Aadhaar has first 8 digits masked', true],
                        ['Last 4 digits are clearly visible', true],
                        ['Selfie is well-lit and clear', !!kycData.selfieFile],
                        ['Name matches Aadhaar card', true],
                      ].map(([t, ok]) => (
                        <div key={t} className="flex items-center gap-2 text-xs py-1">
                          <span className={ok ? 'text-emerald-500 font-bold' : 'text-amber-500'}>
                            {ok ? '✓' : '○'}
                          </span>
                          <span className={ok ? 'text-gray-700' : 'text-amber-600'}>{t}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setKycData(d => ({ ...d, submittedAt: new Date().toLocaleDateString('en-IN') }));
                      setKycStep('pending');
                    }}
                    className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl font-black shadow-xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <span>🚀</span><span>Submit for Verification</span>
                  </button>
                  <button onClick={() => setKycStep('selfie')} className="w-full mt-2 py-2 text-gray-400 text-sm">← Back</button>
                </div>
              )}

              {/* ─── STEP: Pending ─── */}
              {kycStep === 'pending' && (
                <div className="py-4 text-center">
                  {/* Pulsing shield animation */}
                  <div className="relative inline-flex items-center justify-center mb-6">
                    <div className="w-28 h-28 rounded-full bg-amber-100 animate-pulse" />
                    <div className="absolute w-20 h-20 rounded-full bg-amber-200 flex items-center justify-center text-5xl">⏳</div>
                  </div>
                  <h3 className="text-2xl font-black text-gray-900 mb-1">Documents Submitted!</h3>
                  <p className="text-sm text-gray-500 mb-5">Our team is reviewing your KYC documents.</p>

                  <div className="bg-amber-50 rounded-2xl p-4 border-2 border-amber-200 text-left mb-4 space-y-3">
                    <div className="font-bold text-amber-800 text-sm">What happens next?</div>
                    {[
                      { icon: '📥', text: 'Documents received securely', done: true },
                      { icon: '🔍', text: 'Admin reviews Aadhaar & Selfie', done: false },
                      { icon: '✅', text: 'KYC approved within 24–48 hrs', done: false },
                      { icon: '🛡️', text: '"Verified Carrier" badge unlocked', done: false },
                    ].map(item => (
                      <div key={item.text} className="flex items-center gap-3">
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm shrink-0 ${item.done ? 'bg-emerald-100' : 'bg-amber-100'}`}>
                          {item.icon}
                        </div>
                        <span className={`text-xs font-medium ${item.done ? 'text-emerald-700' : 'text-amber-700'}`}>{item.text}</span>
                        {item.done && <span className="ml-auto text-emerald-500 text-sm font-bold">✓</span>}
                      </div>
                    ))}
                  </div>

                  <div className="text-xs text-gray-400 mb-5">Submitted on {kycData.submittedAt}</div>

                  {/* Demo admin approval trigger */}
                  <button
                    onClick={() => {
                      setKycData(d => ({ ...d, reviewedAt: new Date().toLocaleDateString('en-IN') }));
                      setKycStep('approved');
                      setUserProfile(p => ({ ...p, kycVerified: true }));
                    }}
                    className="w-full py-2.5 mb-3 border-2 border-dashed border-amber-400 text-amber-600 rounded-xl text-sm font-bold hover:bg-amber-50 transition-all"
                  >
                    🔧 Simulate Admin Approval (Demo Only)
                  </button>

                  <button onClick={() => setShowKycModal(false)} className="w-full py-3 bg-gray-100 text-gray-600 rounded-xl font-bold text-sm hover:bg-gray-200 transition-all">
                    Close — I'll check back later
                  </button>
                </div>
              )}

              {/* ─── STEP: Approved ─── */}
              {kycStep === 'approved' && (
                <div className="py-4 text-center">
                  <div className="relative inline-flex items-center justify-center mb-5">
                    <div className="w-28 h-28 rounded-full bg-gradient-to-br from-indigo-100 to-purple-100" />
                    <div className="absolute w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-4xl shadow-xl pulse">
                      🛡️
                    </div>
                    <div className="absolute -top-2 -right-2 text-3xl">🎉</div>
                    <div className="absolute -bottom-1 -left-1 text-2xl">⭐</div>
                  </div>

                  <div className="inline-flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white px-5 py-2 rounded-full font-black text-sm shadow-lg mb-4">
                    <span>🛡️</span><span>Verified Carrier</span>
                  </div>

                  <h3 className="text-2xl font-black text-gray-900 mb-1">KYC Approved!</h3>
                  <p className="text-sm text-gray-500 mb-5">Your identity has been verified. The badge is now live on your profile and all trip listings.</p>

                  <div className="bg-gradient-to-br from-indigo-50 to-purple-50 rounded-2xl p-4 border-2 border-indigo-200 text-left mb-5 space-y-2">
                    {[
                      '🛡️ "Verified Carrier" badge on your profile',
                      '🔝 Higher ranking in sender search results',
                      '📦 3× more parcel match notifications',
                      '💰 Unlock premium pricing requests',
                      '✅ Trusted status across the platform',
                    ].map(b => (
                      <div key={b} className="text-sm text-indigo-800 font-medium flex items-center gap-2">
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>

                  <div className="text-xs text-gray-400 mb-5">Verified on {kycData.reviewedAt}</div>

                  <button
                    onClick={() => { setShowKycModal(false); }}
                    className="w-full py-4 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-2xl font-black shadow-xl hover:scale-105 active:scale-95 transition-all"
                  >
                    🚀 View My Verified Profile
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      )}
      {/* ────────────────────────────────────────────────────────────────── */}

      {/* ── Plan Selection Modal ──────────────────────────────────────────── */}
      {showPlanModal && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-end justify-center z-50 p-0">
          <div className="bg-white rounded-t-3xl w-full max-w-md shadow-2xl max-h-[92vh] overflow-y-auto">
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-12 h-1.5 bg-gray-300 rounded-full" />
            </div>

            <div className="px-5 pb-6 pt-2">
              <div className="flex items-center justify-between mb-1">
                <div>
                  <h3 className="text-2xl font-black text-sky-800">Choose Your Plan</h3>
                  <p className="text-sm text-sky-600 mt-0.5">Carry parcels. Earn on every trip.</p>
                </div>
                <button onClick={() => setShowPlanModal(false)} className="text-gray-400 text-3xl font-bold hover:text-gray-600 transition-colors">×</button>
              </div>

              {/* Trust bar */}
              <div className="flex gap-3 my-4">
                {[['🔒','Secure Pay'],['✅','Instant Activation'],['📱','Razorpay']].map(([ic, lb]) => (
                  <div key={lb} className="flex-1 bg-sky-50 rounded-xl p-2 text-center border border-sky-200">
                    <div className="text-lg">{ic}</div>
                    <div className="text-xs font-semibold text-sky-700 mt-0.5">{lb}</div>
                  </div>
                ))}
              </div>

              {/* Plan cards */}
              <div className="space-y-3 mb-5">
                {PLANS.map((plan) => (
                  <div
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan)}
                    className={`relative rounded-2xl p-4 border-2 cursor-pointer transition-all transform hover:scale-[1.02] ${
                      selectedPlan?.id === plan.id
                        ? plan.highlight
                          ? 'border-emerald-500 bg-gradient-to-br from-emerald-50 to-green-50 shadow-lg shadow-emerald-100'
                          : plan.id === '299'
                            ? 'border-purple-500 bg-gradient-to-br from-purple-50 to-violet-50 shadow-lg'
                            : 'border-sky-500 bg-gradient-to-br from-sky-50 to-blue-50 shadow-lg'
                        : 'border-gray-200 bg-white hover:border-sky-300'
                    }`}
                  >
                    {/* Badge */}
                    <div className={`absolute -top-2.5 left-4 text-xs font-black px-3 py-1 rounded-full text-white ${
                      plan.badgeColor === 'emerald' ? 'bg-emerald-500' :
                      plan.badgeColor === 'purple' ? 'bg-purple-500' : 'bg-sky-500'
                    }`}>
                      {plan.badge}
                    </div>

                    {plan.highlight && (
                      <div className="absolute -top-2.5 right-4 text-xs font-black px-3 py-1 rounded-full bg-amber-400 text-gray-900">
                        ⭐ Most Popular
                      </div>
                    )}

                    <div className="flex items-center justify-between mt-1">
                      <div>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-3xl font-black text-gray-900">₹{plan.price}</span>
                          <span className="text-sm text-gray-500 font-medium">/ month</span>
                        </div>
                        <div className="text-sm font-bold text-gray-700 mt-0.5">{plan.label}</div>
                        <div className={`text-xs font-semibold mt-1 ${
                          plan.badgeColor === 'emerald' ? 'text-emerald-600' :
                          plan.badgeColor === 'purple' ? 'text-purple-600' : 'text-sky-600'
                        }`}>{plan.perDelivery}</div>
                      </div>
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl ${
                        plan.badgeColor === 'emerald' ? 'bg-emerald-100' :
                        plan.badgeColor === 'purple' ? 'bg-purple-100' : 'bg-sky-100'
                      }`}>
                        {plan.id === '100' ? '📦' : plan.id === '199' ? '🚀' : '♾️'}
                      </div>
                    </div>

                    {/* Perks */}
                    <div className="mt-3 space-y-1">
                      {plan.perks.map((p) => (
                        <div key={p} className="flex items-center gap-2 text-xs text-gray-600">
                          <span className={`font-bold ${
                            plan.badgeColor === 'emerald' ? 'text-emerald-500' :
                            plan.badgeColor === 'purple' ? 'text-purple-500' : 'text-sky-500'
                          }`}>✓</span>
                          {p}
                        </div>
                      ))}
                    </div>

                    {/* Selection ring */}
                    {selectedPlan?.id === plan.id && (
                      <div className={`absolute top-3 right-3 w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                        plan.badgeColor === 'emerald' ? 'bg-emerald-500' :
                        plan.badgeColor === 'purple' ? 'bg-purple-500' : 'bg-sky-500'
                      }`}>✓</div>
                    )}
                  </div>
                ))}
              </div>

              {/* CTA */}
              <button
                onClick={() => {
                  if (!selectedPlan) return;
                  setShowPlanModal(false);
                  setPaymentStep('form');
                  setPaymentDetails({ upi: '', card: '', expiry: '', cvv: '', method: 'upi' });
                  setShowRazorpayModal(true);
                }}
                disabled={!selectedPlan}
                className={`w-full py-4 rounded-2xl font-black text-lg shadow-xl transition-all transform ${
                  selectedPlan
                    ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:scale-105 active:scale-95'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                {selectedPlan ? `Pay ₹${selectedPlan.price} →` : 'Select a Plan to Continue'}
              </button>
              <p className="text-center text-xs text-gray-400 mt-3">
                🔒 256-bit encrypted • Auto-renews monthly • Cancel anytime
              </p>
            </div>
          </div>
        </div>
      )}
      {/* ────────────────────────────────────────────────────────────────── */}

      {/* ── Razorpay Payment Modal ───────────────────────────────────────── */}
      {showRazorpayModal && selectedPlan && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden">

            {/* Razorpay-style header */}
            <div className="bg-[#072654] px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-[#3395FF] rounded-lg flex items-center justify-center text-white font-black text-lg">R</div>
                <div>
                  <div className="text-white font-bold text-sm">Parcel Wala</div>
                  <div className="text-blue-300 text-xs">Secure Checkout</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-white font-black text-xl">₹{selectedPlan.price}</div>
                <div className="text-blue-300 text-xs">{selectedPlan.label}</div>
              </div>
            </div>

            <div className="p-5">
              {paymentStep === 'form' && (
                <>
                  {/* Method tabs */}
                  <div className="flex gap-1 bg-gray-100 p-1 rounded-xl mb-4">
                    {[['upi','UPI'],['card','Card'],['nb','Net Banking']].map(([m, l]) => (
                      <button
                        key={m}
                        onClick={() => setPaymentDetails(d => ({ ...d, method: m }))}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                          paymentDetails.method === m
                            ? 'bg-white shadow text-[#3395FF]'
                            : 'text-gray-500 hover:text-gray-700'
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>

                  {paymentDetails.method === 'upi' && (
                    <div className="space-y-3">
                      <label className="block text-xs font-bold text-gray-600 mb-1">UPI ID</label>
                      <input
                        type="text"
                        placeholder="yourname@upi"
                        value={paymentDetails.upi}
                        onChange={e => setPaymentDetails(d => ({ ...d, upi: e.target.value }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-xl text-sm focus:border-[#3395FF] focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                      />
                      <div className="grid grid-cols-4 gap-2">
                        {['@okaxis','@ybl','@paytm','@gpay'].map(u => (
                          <button key={u} onClick={() => setPaymentDetails(d => ({ ...d, upi: 'user' + u }))}
                            className="py-1.5 text-xs bg-blue-50 text-[#3395FF] rounded-lg font-semibold border border-blue-200 hover:bg-blue-100 transition-all">
                            {u}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {paymentDetails.method === 'card' && (
                    <div className="space-y-3">
                      <input
                        type="text"
                        placeholder="Card Number"
                        maxLength="19"
                        value={paymentDetails.card}
                        onChange={e => setPaymentDetails(d => ({
                          ...d,
                          card: e.target.value.replace(/\D/g,'').replace(/(.{4})/g,'$1 ').trim().slice(0,19)
                        }))}
                        className="w-full p-3 border-2 border-gray-200 rounded-xl text-sm font-mono tracking-widest focus:border-[#3395FF] outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="MM / YY"
                          maxLength="5"
                          value={paymentDetails.expiry}
                          onChange={e => {
                            let v = e.target.value.replace(/\D/g,'');
                            if (v.length >= 3) v = v.slice(0,2) + '/' + v.slice(2,4);
                            setPaymentDetails(d => ({ ...d, expiry: v }));
                          }}
                          className="w-full p-3 border-2 border-gray-200 rounded-xl text-sm focus:border-[#3395FF] outline-none"
                        />
                        <input
                          type="password"
                          placeholder="CVV"
                          maxLength="3"
                          value={paymentDetails.cvv}
                          onChange={e => setPaymentDetails(d => ({ ...d, cvv: e.target.value.replace(/\D/g,'').slice(0,3) }))}
                          className="w-full p-3 border-2 border-gray-200 rounded-xl text-sm focus:border-[#3395FF] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {paymentDetails.method === 'nb' && (
                    <div className="grid grid-cols-3 gap-2">
                      {[['🏦','SBI'],['🏦','HDFC'],['🏦','ICICI'],['🏦','Axis'],['🏦','Kotak'],['🏦','Other']].map(([ic, bank]) => (
                        <button key={bank}
                          className="py-3 bg-blue-50 border border-blue-200 rounded-xl text-xs font-bold text-sky-700 hover:bg-blue-100 transition-all flex flex-col items-center gap-1">
                          <span className="text-xl">{ic}</span>{bank}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    onClick={() => {
                      setPaymentStep('processing');
                      setTimeout(() => activatePlan(selectedPlan), 2200);
                    }}
                    className="w-full mt-4 py-4 bg-[#3395FF] text-white rounded-2xl font-black text-base shadow-lg hover:bg-[#2277dd] active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <span>🔒</span>
                    <span>Pay ₹{selectedPlan.price} Securely</span>
                  </button>

                  <div className="flex items-center justify-center gap-4 mt-3 text-gray-400 text-xs">
                    <span>256-bit SSL</span>
                    <span>•</span>
                    <span>PCI DSS Compliant</span>
                    <span>•</span>
                    <span>Razorpay</span>
                  </div>
                </>
              )}

              {paymentStep === 'processing' && (
                <div className="py-8 text-center">
                  <div className="relative inline-flex items-center justify-center mb-5">
                    <div className="w-20 h-20 border-4 border-blue-100 border-t-[#3395FF] rounded-full animate-spin" />
                    <div className="absolute text-3xl">💳</div>
                  </div>
                  <div className="font-bold text-gray-800 text-lg mb-1">Processing Payment</div>
                  <div className="text-sm text-gray-500 mb-4">Please do not close this window...</div>
                  <div className="space-y-2 text-left bg-gray-50 rounded-xl p-3 text-xs text-gray-500">
                    <div className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Initiating payment gateway</div>
                    <div className="flex items-center gap-2"><span className="text-emerald-500">✓</span> Verifying payment details</div>
                    <div className="flex items-center gap-2 animate-pulse"><span className="text-[#3395FF]">⟳</span> Confirming with bank...</div>
                  </div>
                </div>
              )}

              {paymentStep === 'success' && (
                <div className="py-6 text-center">
                  {/* Success animation */}
                  <div className="relative inline-flex items-center justify-center mb-4">
                    <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center">
                      <div className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center text-white text-4xl pulse">✓</div>
                    </div>
                    <div className="absolute -top-1 -right-1 text-2xl">🎉</div>
                  </div>

                  <div className="font-black text-gray-900 text-xl mb-1">Payment Successful!</div>
                  <div className="text-sm text-emerald-600 font-semibold mb-4">Your carrier plan is now active</div>

                  <div className="bg-gradient-to-br from-emerald-50 to-green-50 rounded-2xl p-4 mb-4 border-2 border-emerald-200 text-left space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Plan</span>
                      <span className="font-bold text-gray-800">{selectedPlan.label} — ₹{selectedPlan.price}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Deliveries</span>
                      <span className="font-bold text-emerald-700">
                        {subscription.deliveriesLeft === Infinity ? 'Unlimited ♾️' : subscription.deliveriesLeft}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Valid Until</span>
                      <span className="font-bold text-gray-800">{subscription.expiresOn}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">Transaction ID</span>
                      <span className="font-mono font-bold text-gray-700 text-xs">{subscription.transactionId}</span>
                    </div>
                  </div>

                  <button
                    onClick={() => { setShowRazorpayModal(false); handleTabChange('profile'); }}
                    className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-2xl font-black shadow-lg hover:scale-105 active:scale-95 transition-all"
                  >
                    🚀 Start Accepting Deliveries
                  </button>
                </div>
              )}
            </div>

            {paymentStep !== 'success' && (
              <button
                onClick={() => { setShowRazorpayModal(false); setPaymentStep('form'); }}
                className="w-full pb-4 text-gray-400 text-sm font-medium hover:text-gray-600 transition-colors"
              >
                Cancel & Go Back
              </button>
            )}
          </div>
        </div>
      )}
      {/* ────────────────────────────────────────────────────────────────── */}

      {/* Location Pin Map Modal */}
      {showMapModal && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl p-6 max-w-2xl w-full shadow-2xl border-2 border-sky-300 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-2xl font-bold text-sky-800 flex items-center gap-2">
                  <span>📍</span>
                  <span>Pin {mapSelectionType === 'from' ? 'Pickup' : 'Delivery'} Location</span>
                </h3>
                <p className="text-sm text-sky-600 mt-1">Click on the map to select your location</p>
              </div>
              <button 
                onClick={() => setShowMapModal(false)}
                className="text-sky-600 text-3xl font-bold hover:text-sky-800"
              >×</button>
            </div>

            {/* Map Container */}
            <div className="bg-gradient-to-br from-sky-50 to-blue-100 rounded-2xl p-4 mb-4 border-2 border-sky-300">
              <div className="relative w-full h-96 bg-white rounded-xl overflow-hidden border-2 border-sky-200">
                {/* Interactive Map Placeholder with Grid */}
                <div className="absolute inset-0 grid grid-cols-8 grid-rows-6">
                  {Array.from({ length: 48 }).map((_, idx) => {
                    const row = Math.floor(idx / 8);
                    const col = idx % 8;
                    const lat = 28.7 - (row * 0.5); // Latitude decreases going down
                    const lng = 77.1 + (col * 0.5); // Longitude increases going right
                    
                    return (
                      <button
                        key={idx}
                        onClick={() => {
                          setSelectedLocation({
                            lat: lat,
                            lng: lng,
                            name: `Location ${idx + 1}`
                          });
                        }}
                        className="border border-sky-100 hover:bg-sky-200 transition-all relative group"
                      >
                        {selectedLocation.lat === lat && selectedLocation.lng === lng && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="text-4xl bounce">📍</div>
                          </div>
                        )}
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 text-xs text-sky-700">
                          {lat.toFixed(2)}, {lng.toFixed(2)}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Map Overlay UI */}
                <div className="absolute top-4 left-4 bg-white px-4 py-2 rounded-lg shadow-lg border-2 border-purple-300">
                  <div className="text-xs font-semibold text-purple-700">Powered by Ola Maps</div>
                  <div className="text-xs text-sky-600 mt-1">Click any area to pin location</div>
                </div>

                {/* Current Selection Display */}
                {selectedLocation.lat !== 0 && (
                  <div className="absolute bottom-4 left-4 right-4 bg-white px-4 py-3 rounded-lg shadow-lg border-2 border-emerald-300">
                    <div className="text-xs font-semibold text-sky-700 mb-1">Selected Location:</div>
                    <div className="font-bold text-emerald-600 text-sm">
                      📍 {selectedLocation.lat.toFixed(4)}, {selectedLocation.lng.toFixed(4)}
                    </div>
                  </div>
                )}
              </div>

              {/* City Quick Select */}
              <div className="mt-4">
                <div className="text-sm font-semibold text-sky-800 mb-2">Quick Select Cities:</div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
                    { name: 'Delhi', lat: 28.7041, lng: 77.1025 },
                    { name: 'Bangalore', lat: 12.9716, lng: 77.5946 },
                    { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
                    { name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
                    { name: 'Pune', lat: 18.5204, lng: 73.8567 },
                    { name: 'Hyderabad', lat: 17.3850, lng: 78.4867 },
                    { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714 }
                  ].map((city) => (
                    <button
                      key={city.name}
                      onClick={() => {
                        setSelectedLocation({
                          lat: city.lat,
                          lng: city.lng,
                          name: city.name
                        });
                      }}
                      className={`p-2 rounded-lg text-xs font-bold transition-all transform hover:scale-105 ${
                        selectedLocation.lat === city.lat && selectedLocation.lng === city.lng
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white'
                          : 'bg-sky-100 text-sky-700 hover:bg-sky-200'
                      }`}
                    >
                      {city.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Manual Input */}
            <div className="bg-sky-50 rounded-xl p-4 mb-4 border-2 border-sky-200">
              <div className="text-sm font-semibold text-sky-800 mb-3">Or Enter Coordinates Manually:</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-sky-700 mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={selectedLocation.lat || ''}
                    onChange={(e) => setSelectedLocation({...selectedLocation, lat: parseFloat(e.target.value) || 0})}
                    placeholder="e.g., 19.0760"
                    className="w-full p-2 bg-white rounded-lg text-gray-800 border-2 border-sky-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-sky-700 mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={selectedLocation.lng || ''}
                    onChange={(e) => setSelectedLocation({...selectedLocation, lng: parseFloat(e.target.value) || 0})}
                    placeholder="e.g., 72.8777"
                    className="w-full p-2 bg-white rounded-lg text-gray-800 border-2 border-sky-300 text-sm"
                  />
                </div>
              </div>
              <input
                type="text"
                value={selectedLocation.name || ''}
                onChange={(e) => setSelectedLocation({...selectedLocation, name: e.target.value})}
                placeholder="Location name (optional)"
                className="w-full p-2 bg-white rounded-lg text-gray-800 border-2 border-sky-300 text-sm mt-3"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => setShowMapModal(false)}
                className="flex-1 py-3 bg-gray-100 text-gray-700 rounded-xl font-bold hover:bg-gray-200 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (selectedLocation.lat !== 0 && selectedLocation.lng !== 0) {
                    if (mapSelectionType === 'from') {
                      setFromLocation(selectedLocation);
                    } else {
                      setToLocation(selectedLocation);
                    }
                    setShowMapModal(false);
                    alert(`${mapSelectionType === 'from' ? 'Pickup' : 'Delivery'} location pinned successfully!`);
                  } else {
                    alert('Please select a location on the map');
                  }
                }}
                className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white rounded-xl font-bold shadow-lg transform hover:scale-105 transition-all"
              >
                <span className="flex items-center justify-center gap-2">
                  <span>Confirm Location</span>
                  <span>📍</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
