'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  ExternalLink,
  History,
  MessageSquare,
  Search,
  Smartphone,
  Stethoscope,
  Ticket,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  createAppointment,
  getAppointments,
  getBills,
  getDoctors,
  getPatientsByPhone,
  searchPatients,
  sendOtp,
  updateAppointment,
  verifyOtp,
} from '@/lib/api';
import FamilyMemberPane from '@/components/FamilyMemberPane';
import {
  FamilyCardSkeleton,
  HistoryStripSkeleton,
  QueueItemSkeleton,
  Skeleton,
} from '@/components/Skeleton';
import Snackbar from '@/components/Snackbar';
import useDebounce from '@/hooks/useDebounce';
import styles from './booking.module.css';

const MAX_FAMILY_SLOTS = 4;

const STATUS_BADGE_MAP = {
  Completed: {
    label: 'Completed',
    pillClass: styles.statusCompleted,
    tokenClass: styles.tokenCompleted,
  },
  'In-Consultation': {
    label: 'In Consultation',
    pillClass: styles.statusInConsultation,
    tokenClass: styles.tokenInConsultation,
  },
  Scheduled: {
    label: 'Waiting',
    pillClass: styles.statusWaiting,
    tokenClass: styles.tokenWaiting,
  },
  'Checked-In': {
    label: 'Waiting',
    pillClass: styles.statusWaiting,
    tokenClass: styles.tokenWaiting,
  },
};

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits.slice(0, 10);
}

function formatIndianMobile(digits) {
  if (!digits || digits.length !== 10) return digits;
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function renderHighlightedPhone(phone, queryDigits, highlightClass) {
  const digits = normalizePhone(phone);
  if (!queryDigits || !digits.includes(queryDigits)) {
    return `+91 ${formatIndianMobile(digits)}`;
  }
  const matchIdx = digits.indexOf(queryDigits);
  const before = digits.slice(0, matchIdx);
  const match = digits.slice(matchIdx, matchIdx + queryDigits.length);
  const after = digits.slice(matchIdx + queryDigits.length);
  return (
    <>
      +91 {before}
      <mark className={highlightClass}>{match}</mark>
      {after}
    </>
  );
}

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function BookingPage() {
  const [phoneInput, setPhoneInput] = useState('');
  const debouncedPhoneInput = useDebounce(phoneInput, 350);
  const [checkedPhone, setCheckedPhone] = useState('');
  const [phoneSuggestions, setPhoneSuggestions] = useState([]);
  const [suggestionPagination, setSuggestionPagination] = useState({
    total: 0,
    page: 1,
    limit: 5,
    totalPages: 1,
  });
  const [suggestionPage, setSuggestionPage] = useState(1);
  const [isSearchingSuggestions, setIsSearchingSuggestions] = useState(false);
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [activeSuggestionIdx, setActiveSuggestionIdx] = useState(-1);
  const phoneSearchRef = useRef(null);
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const otpInputRefs = useRef([]);
  const [devOtpHint, setDevOtpHint] = useState('');

  const [familyMembers, setFamilyMembers] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [isAddingMember, setIsAddingMember] = useState(false);

  const [historyState, setHistoryState] = useState({
    patientId: '',
    visits: [],
    balance: 0,
  });

  const [doctors, setDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [isDoctorMenuOpen, setIsDoctorMenuOpen] = useState(false);
  const doctorDropdownRef = useRef(null);
  const mobileInputRef = useRef(null);
  const step2Ref = useRef(null);
  const bookingFormRef = useRef(null);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [queueAppointments, setQueueAppointments] = useState([]);
  const [isLoadingQueue, setIsLoadingQueue] = useState(true);
  const [updatingQueueId, setUpdatingQueueId] = useState('');

  const [isCheckingPhone, setIsCheckingPhone] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isBooking, setIsBooking] = useState(false);

  const [bookingError, setBookingError] = useState('');
  const [snackbarMessage, setSnackbarMessage] = useState('');

  const selectedPatient = useMemo(
    () => familyMembers.find((m) => m._id === selectedPatientId) || null,
    [familyMembers, selectedPatientId]
  );

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d._id === selectedDoctorId) || null,
    [doctors, selectedDoctorId]
  );

  // Auto-scroll smoothly to Step 2 when a mobile number is looked up
  useEffect(() => {
    if (!checkedPhone || isAddingMember) return undefined;
    const timer = setTimeout(() => {
      step2Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => clearTimeout(timer);
  }, [checkedPhone, isAddingMember]);

  // Auto-scroll smoothly to Step 3 once OTP is verified & a patient is selected
  useEffect(() => {
    if (!isOtpVerified || !selectedPatientId || isAddingMember) return undefined;
    const timer = setTimeout(() => {
      bookingFormRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 140);
    return () => clearTimeout(timer);
  }, [isOtpVerified, selectedPatientId, isAddingMember]);

  useEffect(() => {
    if (!isDoctorMenuOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (
        doctorDropdownRef.current &&
        !doctorDropdownRef.current.contains(event.target)
      ) {
        setIsDoctorMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsDoctorMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDoctorMenuOpen]);

  const isLoadingHistory = Boolean(
    selectedPatientId &&
      !isAddingMember &&
      historyState.patientId !== selectedPatientId
  );
  const recentVisits =
    selectedPatientId && historyState.patientId === selectedPatientId
      ? historyState.visits
      : [];
  const unpaidBalance =
    selectedPatientId && historyState.patientId === selectedPatientId
      ? historyState.balance
      : 0;

  const loadDoctorsAndQueue = useCallback(async () => {
    try {
      const today = getTodayIsoDate();
      const [docRes, queueRes] = await Promise.all([
        getDoctors({ availableToday: true }),
        getAppointments({ date: today }),
      ]);

      const doctorList = docRes?.doctors || [];
      setDoctors(doctorList);
      if (doctorList.length > 0) {
        setSelectedDoctorId((prev) => prev || doctorList[0]._id);
      }
      setQueueAppointments(queueRes?.appointments || []);
    } catch {
      // Initial load may fail if server is offline or unauthenticated; keep UI responsive
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const today = getTodayIsoDate();
        const [docRes, queueRes] = await Promise.all([
          getDoctors({ availableToday: true }),
          getAppointments({ date: today }),
        ]);

        if (cancelled) return;
        const doctorList = docRes?.doctors || [];
        setDoctors(doctorList);
        if (doctorList.length > 0) {
          setSelectedDoctorId((prev) => prev || doctorList[0]._id);
        }
        setQueueAppointments(queueRes?.appointments || []);
      } catch {
        // Initial load may fail if server is offline or unauthenticated; keep UI responsive
      } finally {
        if (!cancelled) {
          setIsLoadingQueue(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load quick history & unpaid balance when selected patient changes
  useEffect(() => {
    if (!selectedPatientId || isAddingMember) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        const [apptRes, billRes] = await Promise.all([
          getAppointments({ patientId: selectedPatientId }),
          getBills({ patientId: selectedPatientId }),
        ]);

        if (cancelled) return;
        const appts = apptRes?.appointments || [];
        const totalDue = (billRes?.bills || []).reduce((sum, b) => {
          if (b.paymentStatus === 'Paid' || b.paymentStatus === 'Refunded') {
            return sum;
          }
          if (b.dueAmount !== undefined && b.dueAmount !== null) {
            return sum + Math.max(0, Number(b.dueAmount));
          }
          const grandTotal = Number(b.grandTotal || 0);
          const paid = Number(b.amountPaid || 0);
          return sum + Math.max(0, grandTotal - paid);
        }, 0);
        setHistoryState({
          patientId: selectedPatientId,
          visits: appts.slice(0, 3),
          balance: totalDue,
        });
      } catch {
        if (!cancelled) {
          setHistoryState({
            patientId: selectedPatientId,
            visits: [],
            balance: 0,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedPatientId, isAddingMember]);

  // Booking page keyboard shortcuts: Ctrl+K (focus phone), Alt+A (add family member), Ctrl+Enter (submit), Esc (close pane)
  useEffect(() => {
    const handleShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        mobileInputRef.current?.focus();
        return;
      }

      if (
        e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        e.key.toLowerCase() === 'a' &&
        checkedPhone &&
        isOtpVerified &&
        !isAddingMember &&
        familyMembers.length < MAX_FAMILY_SLOTS
      ) {
        e.preventDefault();
        setIsAddingMember(true);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (!isAddingMember && isOtpVerified && selectedPatient) {
          e.preventDefault();
          bookingFormRef.current?.requestSubmit();
        }
        return;
      }

      if (e.key === 'Escape' && isAddingMember) {
        e.preventDefault();
        setIsAddingMember(false);
      }
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [
    checkedPhone,
    isOtpVerified,
    isAddingMember,
    familyMembers.length,
    selectedPatient,
  ]);

  // Close phone suggestions dropdown on outside click or Escape
  useEffect(() => {
    if (!isSuggestionsOpen) return undefined;
    const handleOutside = (event) => {
      if (
        phoneSearchRef.current &&
        !phoneSearchRef.current.contains(event.target)
      ) {
        setIsSuggestionsOpen(false);
      }
    };
    const handleKey = (event) => {
      if (event.key === 'Escape') {
        setIsSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isSuggestionsOpen]);

  // Google-style paginated typeahead search from 4 to 10 digits
  useEffect(() => {
    const digits = normalizePhone(debouncedPhoneInput);
    if (digits.length < 4) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      setIsSearchingSuggestions(true);
      try {
        const res = await searchPatients(digits, {
          page: suggestionPage,
          limit: 5,
        });
        if (cancelled) return;
        setPhoneSuggestions(res?.patients || []);
        setSuggestionPagination(
          res?.pagination || {
            total: (res?.patients || []).length,
            page: suggestionPage,
            limit: 5,
            totalPages: 1,
          }
        );
        setIsSuggestionsOpen(true);
      } catch {
        if (!cancelled) {
          setPhoneSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearchingSuggestions(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedPhoneInput, suggestionPage]);

  const handleSelectSuggestion = async (patient) => {
    const digits = normalizePhone(patient.phone);
    setPhoneInput(digits);
    setIsSuggestionsOpen(false);
    setSuggestionPage(1);
    setBookingError('');
    setIsAddingMember(false);
    setOtpSent(false);
    setOtpInput('');
    setDevOtpHint('');
    setIsCheckingPhone(true);

    try {
      const res = await getPatientsByPhone(digits);
      const list = res?.patients || [];
      setCheckedPhone(digits);
      setFamilyMembers(list);
      setSelectedPatientId(patient._id || list[0]?._id || '');
      setIsOtpVerified(false);
    } catch (err) {
      setBookingError(err.message || 'Failed to load family profiles.');
    } finally {
      setIsCheckingPhone(false);
    }
  };

  // Auto-lookup family profiles from DB when a debounced 10-digit mobile number is entered
  useEffect(() => {
    const digits = normalizePhone(debouncedPhoneInput);
    if (digits.length !== 10 || digits === checkedPhone) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      setIsCheckingPhone(true);
      setBookingError('');
      setIsAddingMember(false);
      setOtpSent(false);
      setOtpInput('');
      setDevOtpHint('');

      try {
        const res = await getPatientsByPhone(digits);
        if (cancelled) return;
        const list = res?.patients || [];
        setCheckedPhone(digits);
        setFamilyMembers(list);
        setSelectedPatientId(list[0]?._id || '');
        setIsOtpVerified(false);
        setIsSuggestionsOpen(false);
      } catch (err) {
        if (!cancelled) {
          setBookingError(err.message || 'Failed to look up mobile number.');
        }
      } finally {
        if (!cancelled) {
          setIsCheckingPhone(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedPhoneInput, checkedPhone]);

  const handleCheckNumber = async () => {
    setBookingError('');
    const digits = normalizePhone(phoneInput);
    if (digits.length !== 10) {
      setBookingError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setIsCheckingPhone(true);
    setIsAddingMember(false);
    setOtpSent(false);
    setOtpInput('');
    setDevOtpHint('');

    try {
      const res = await getPatientsByPhone(digits);
      const list = res?.patients || [];
      setCheckedPhone(digits);
      setFamilyMembers(list);
      setSelectedPatientId(list[0]?._id || '');
      setIsOtpVerified(false);
    } catch (err) {
      setBookingError(err.message || 'Failed to look up mobile number.');
    } finally {
      setIsCheckingPhone(false);
    }
  };

  const handleSendOtp = async () => {
    const digits = checkedPhone || normalizePhone(phoneInput);
    if (digits.length !== 10) {
      setBookingError('Enter a valid 10-digit mobile number first.');
      return;
    }

    setBookingError('');
    setIsSendingOtp(true);
    try {
      const res = await sendOtp(digits);
      setCheckedPhone(digits);
      setOtpSent(true);
      setDevOtpHint(res?.devOtp ? `Dev OTP: ${res.devOtp}` : '');
      setSnackbarMessage(`OTP sent to +91 ${formatIndianMobile(digits)}`);
    } catch (err) {
      setBookingError(err.message || 'Failed to send OTP.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!checkedPhone) return;
    setBookingError('');
    setIsVerifyingOtp(true);
    try {
      const res = await verifyOtp({ phone: checkedPhone, otp: otpInput.trim() });
      const list = res?.patients || [];
      setIsOtpVerified(true);
      setOtpSent(false);
      setOtpInput('');
      setDevOtpHint('');
      setFamilyMembers(list);
      setSelectedPatientId(list[0]?._id || '');
      setSnackbarMessage('Mobile number OTP verified.');
      if (list.length === 0) {
        setIsAddingMember(true);
      }
    } catch (err) {
      setBookingError(err.message || 'Invalid OTP. Please try again.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleOpenAddMember = () => {
    setBookingError('');
    if (!isOtpVerified) {
      setBookingError(
        'Please verify OTP for this mobile number before adding a new family member.'
      );
      return;
    }
    setIsAddingMember(true);
  };

  const handleMemberSaved = (newPatient) => {
    setFamilyMembers((prev) => [...prev, newPatient]);
    setSelectedPatientId(newPatient._id);
    setIsAddingMember(false);
    setSnackbarMessage(`${newPatient.fullName} added and selected.`);
  };

  const handleStartConsult = async (appointmentId) => {
    setUpdatingQueueId(appointmentId);
    setBookingError('');
    try {
      const res = await updateAppointment(appointmentId, {
        status: 'In-Consultation',
      });
      const updated = res?.appointment;
      setQueueAppointments((prev) =>
        prev.map((item) =>
          item._id === appointmentId
            ? updated || { ...item, status: 'In-Consultation' }
            : item
        )
      );
      setSnackbarMessage(
        res?.bill
          ? `Moved to In Consultation. Bill created (₹${Number(res.bill.dueAmount ?? res.bill.grandTotal ?? 0).toLocaleString('en-IN')} due).`
          : 'Moved to In Consultation.'
      );
    } catch (err) {
      setBookingError(err.message || 'Failed to update consultation status.');
    } finally {
      setUpdatingQueueId('');
    }
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setBookingError('');

    if (!isOtpVerified) {
      setBookingError(
        'Please verify OTP for this mobile number before booking.'
      );
      return;
    }
    if (!selectedPatient) {
      setBookingError('Please select a family member profile first.');
      return;
    }
    if (!selectedDoctorId) {
      setBookingError('Please select a consulting doctor.');
      return;
    }
    if (!chiefComplaint.trim()) {
      setBookingError('Please enter the patient problem or chief complaint.');
      return;
    }

    setIsBooking(true);
    try {
      const res = await createAppointment({
        patientId: selectedPatient._id,
        doctorId: selectedDoctorId,
        bookedByPhone: checkedPhone || selectedPatient.phone,
        appointmentDate: getTodayIsoDate(),
        timeSlot: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }),
        bookingType: 'Walk-In',
        chiefComplaint: chiefComplaint.trim(),
      });

      const created = res?.appointment;
      if (created) {
        setQueueAppointments((prev) => [...prev, created]);
        setSnackbarMessage(
          `Token #${created.tokenNumber} issued for ${selectedPatient.fullName}.`
        );
      } else {
        await loadDoctorsAndQueue();
        setSnackbarMessage(`Booking confirmed for ${selectedPatient.fullName}.`);
      }
      setChiefComplaint('');
    } catch (err) {
      setBookingError(
        err.message || 'Unable to confirm booking. Please try again.'
      );
    } finally {
      setIsBooking(false);
    }
  };

  const nextSlotNumber = Math.min(familyMembers.length + 1, MAX_FAMILY_SLOTS);
  const isBookingLocked = isAddingMember || !isOtpVerified;

  return (
    <>
      <div
        className={isAddingMember ? styles.gridSupporting : styles.gridDefault}
      >
        {/* LEFT COLUMN: Walk-In & Phone Booking */}
        <section
          aria-labelledby="booking-heading"
          className={
            isAddingMember
              ? styles.bookingColSupporting
              : styles.bookingColDefault
          }
        >
          <article className={styles.card}>
            <header className={styles.cardHeader}>
              <div className={styles.bookingHeaderTop}>
                <div>
                  <h2 id="booking-heading" className={styles.cardHeading}>
                    Walk-In &amp; Phone Booking
                  </h2>
                  <p className={styles.cardSubheading}>
                    {isAddingMember
                      ? 'Select a verified family member or complete the new profile on the right.'
                      : 'Follow steps 1 → 3 to verify mobile, pick patient, and issue a queue token.'}
                  </p>
                </div>
                <div className={styles.stepMiniTrack} aria-hidden="true">
                  <span className={`${styles.stepDot} ${styles.stepDotActive}`}>
                    1
                  </span>
                  <span className={styles.stepDash} />
                  <span
                    className={`${styles.stepDot} ${
                      checkedPhone ? styles.stepDotActive : ''
                    }`}
                  >
                    2
                  </span>
                  <span className={styles.stepDash} />
                  <span
                    className={`${styles.stepDot} ${
                      isOtpVerified && selectedPatientId
                        ? styles.stepDotActive
                        : ''
                    }`}
                  >
                    3
                  </span>
                </div>
              </div>
            </header>

            <div className={styles.stepBlock}>
              <div className={styles.stepBlockHeader}>
                <span className={styles.stepBlockNum}>1</span>
                <span className={styles.stepBlockTitle}>Mobile Number Lookup</span>
                <span className={styles.stepHintKey}>Ctrl + K</span>
              </div>

            {/* Mobile Number Input + Check Number (Default Mode) OR Verified Bar (Supporting Pane Mode) */}
            {isAddingMember ? (
              <div className={styles.verifiedBar}>
                <div className={styles.verifiedBarLeft}>
                  <Smartphone
                    size={20}
                    className={styles.verifiedBarIcon}
                    aria-hidden="true"
                  />
                  <div>
                    <p className={styles.fieldLabel}>Registered Family Number</p>
                    <p className={styles.verifiedBarNumber}>
                      +91 {formatIndianMobile(checkedPhone)}
                    </p>
                  </div>
                </div>

                <div className={styles.verifiedBarBadges}>
                  <span className={styles.verifiedChip}>
                    <BadgeCheck size={16} aria-hidden="true" />
                    <span>OTP Verified</span>
                  </span>
                  <span className={styles.slotsCounter}>
                    {familyMembers.length} / {MAX_FAMILY_SLOTS} Slots
                  </span>
                </div>
              </div>
            ) : (
              <div className={styles.phoneRow}>
                <div ref={phoneSearchRef} className={styles.phoneSearchWrap}>
                  <label className={styles.fieldGroup}>
                    <span className={styles.fieldLabel}>
                      Registered Mobile Number
                    </span>
                    <div className={styles.phoneInputBox}>
                      <span aria-hidden="true" className={styles.phonePrefix}>
                        +91
                      </span>
                      <input
                        ref={mobileInputRef}
                        id="mobile-input"
                        type="number"
                        min="0"
                        value={phoneInput}
                        onFocus={() => {
                          if (
                            normalizePhone(phoneInput).length >= 4 &&
                            phoneSuggestions.length > 0
                          ) {
                            setIsSuggestionsOpen(true);
                          }
                        }}
                        onChange={(e) => {
                          const digits = e.target.value
                            .replace(/\D/g, '')
                            .slice(0, 10);
                          setPhoneInput(digits);
                          setSuggestionPage(1);
                          if (digits.length < 4) {
                            setIsSuggestionsOpen(false);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (['e', 'E', '+', '-', '.'].includes(e.key)) {
                            e.preventDefault();
                          }
                          if (
                            isSuggestionsOpen &&
                            phoneSuggestions.length > 0
                          ) {
                            if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              setActiveSuggestionIdx((prev) =>
                                prev < phoneSuggestions.length - 1 ? prev + 1 : 0
                              );
                              return;
                            }
                            if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              setActiveSuggestionIdx((prev) =>
                                prev > 0 ? prev - 1 : phoneSuggestions.length - 1
                              );
                              return;
                            }
                            if (e.key === 'Enter' && activeSuggestionIdx >= 0) {
                              e.preventDefault();
                              const chosen =
                                phoneSuggestions[activeSuggestionIdx];
                              if (chosen) {
                                handleSelectSuggestion(chosen);
                                setActiveSuggestionIdx(-1);
                              }
                              return;
                            }
                          }
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            setIsSuggestionsOpen(false);
                            handleCheckNumber();
                          }
                        }}
                        inputMode="numeric"
                        placeholder="Type 4–10 digits to search..."
                        className={styles.phoneInput}
                      />
                    </div>
                  </label>

                  {isSuggestionsOpen && normalizePhone(phoneInput).length >= 4 ? (
                    <div
                      className={styles.suggestionsDropdown}
                      role="listbox"
                      aria-label="Matching mobile numbers"
                    >
                      <div className={styles.suggestionsHeader}>
                        <span>
                          {isSearchingSuggestions
                            ? 'Searching clinic directory...'
                            : `${suggestionPagination.total} matching patient${suggestionPagination.total === 1 ? '' : 's'}`}
                        </span>
                        <span className={styles.digitCountPill}>
                          {normalizePhone(phoneInput).length} / 10 digits
                        </span>
                      </div>

                      <div className={styles.digitProgressTrack} aria-hidden="true">
                        <div
                          className={styles.digitProgressFill}
                          style={{
                            width: `${(normalizePhone(phoneInput).length / 10) * 100}%`,
                          }}
                        />
                      </div>

                      {isSearchingSuggestions ? (
                        <div
                          className={styles.suggestionsList}
                          role="status"
                          aria-label="Searching database"
                        >
                          {[0, 1, 2].map((i) => (
                            <div key={i} className={styles.suggestionSkeletonRow}>
                              <div className={styles.suggestionLeft} style={{ flex: 1 }}>
                                <Skeleton variant="circle" width={36} height={36} />
                                <div className={styles.suggestionInfo} style={{ flex: 1, gap: '6px' }}>
                                  <Skeleton width="48%" height={14} />
                                  <Skeleton width="72%" height={12} />
                                </div>
                              </div>
                              <Skeleton variant="pill" width={92} height={20} />
                            </div>
                          ))}
                        </div>
                      ) : phoneSuggestions.length === 0 ? (
                        <div className={styles.suggestionsEmpty}>
                          <Search
                            size={20}
                            style={{ color: 'var(--outline)' }}
                            aria-hidden="true"
                          />
                          <p className={styles.suggestionsEmptyTitle}>
                            No matching patients
                          </p>
                          <p>
                            No records match &ldquo;{normalizePhone(phoneInput)}&rdquo;. Finish typing or press{' '}
                            <strong>Check Number</strong> to register.
                          </p>
                        </div>
                      ) : (
                        <ul className={styles.suggestionsList}>
                          {phoneSuggestions.map((patient, idx) => {
                            const gInit = patient.gender
                              ? patient.gender[0].toUpperCase()
                              : '';
                            const avatarInit = (patient.fullName || 'P')
                              .split(/\s+/)
                              .map((part) => part[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase();
                            const isActiveRow = idx === activeSuggestionIdx;

                            return (
                              <li key={patient._id}>
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={
                                    isActiveRow ||
                                    selectedPatientId === patient._id
                                  }
                                  onMouseEnter={() => setActiveSuggestionIdx(idx)}
                                  onClick={() => {
                                    setActiveSuggestionIdx(-1);
                                    handleSelectSuggestion(patient);
                                  }}
                                  className={`${styles.suggestionItem} ${
                                    isActiveRow ? styles.suggestionItemActive : ''
                                  }`}
                                >
                                  <span className={styles.suggestionLeft}>
                                    <span
                                      className={styles.suggestionAvatar}
                                      aria-hidden="true"
                                    >
                                      {avatarInit}
                                    </span>
                                    <span className={styles.suggestionInfo}>
                                      <span className={styles.suggestionPhone}>
                                        {renderHighlightedPhone(
                                          patient.phone,
                                          normalizePhone(phoneInput),
                                          styles.phoneMatch
                                        )}
                                      </span>
                                      <span className={styles.suggestionMeta}>
                                        {patient.fullName} • {patient.relation} •{' '}
                                        {patient.age}
                                        {gInit}
                                      </span>
                                    </span>
                                  </span>
                                  <span className={styles.suggestionRight}>
                                    <span className={styles.suggestionUhid}>
                                      {patient.uhid}
                                    </span>
                                    <ChevronRight
                                      size={16}
                                      className={styles.suggestionArrow}
                                      aria-hidden="true"
                                    />
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {suggestionPagination.totalPages > 1 ? (
                        <div className={styles.suggestionsFooter}>
                          <span className={styles.pageInfo}>
                            Page {suggestionPagination.page} of{' '}
                            {suggestionPagination.totalPages}
                          </span>
                          <div className={styles.pageBtns}>
                            <button
                              type="button"
                              disabled={suggestionPage <= 1 || isSearchingSuggestions}
                              onClick={() =>
                                setSuggestionPage((prev) => Math.max(1, prev - 1))
                              }
                              className={styles.pageBtn}
                            >
                              <ChevronLeft size={14} aria-hidden="true" />
                              <span>Prev</span>
                            </button>
                            <button
                              type="button"
                              disabled={
                                suggestionPage >= suggestionPagination.totalPages ||
                                isSearchingSuggestions
                              }
                              onClick={() =>
                                setSuggestionPage((prev) =>
                                  Math.min(
                                    suggestionPagination.totalPages,
                                    prev + 1
                                  )
                                )
                              }
                              className={styles.pageBtn}
                            >
                              <span>Next</span>
                              <ChevronRight size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={handleCheckNumber}
                  disabled={isCheckingPhone}
                  className={styles.secondaryButton}
                >
                  <Search size={18} aria-hidden="true" />
                  <span>
                    {isCheckingPhone ? 'Checking...' : 'Check Number'}
                  </span>
                </button>
              </div>
            )}

            {/* Verification & Family Profiles Section */}
            </div>

            {checkedPhone ? (
              <div
                ref={step2Ref}
                className={`${styles.familySection} ${styles.stepBlock} ${styles.stepBlockFamily}`}
              >
                <div className={styles.stepBlockHeader}>
                  <span className={styles.stepBlockNum}>2</span>
                  <span className={styles.stepBlockTitle}>
                    OTP Verification &amp; Family Profile
                  </span>
                  <span className={styles.slotsCounter}>
                    {familyMembers.length} / {MAX_FAMILY_SLOTS} Slots
                  </span>
                </div>
                {!isAddingMember ? (
                  <div className={styles.statusRow}>
                    <div className={styles.statusLeft}>
                      {isOtpVerified ? (
                        <span className={styles.verifiedChip}>
                          <BadgeCheck size={16} aria-hidden="true" />
                          <span>OTP Verified</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={isSendingOtp}
                          className={styles.unverifiedChip}
                          style={{ border: 0, cursor: 'pointer' }}
                        >
                          <MessageSquare size={16} aria-hidden="true" />
                          <span>
                            {isSendingOtp ? 'Sending OTP...' : 'Verify OTP'}
                          </span>
                        </button>
                      )}

                      <span className={styles.linkedPhoneText}>
                        Linked to +91 {formatIndianMobile(checkedPhone)}
                      </span>
                    </div>

                    <span className={styles.slotsCounter}>
                      {familyMembers.length} / {MAX_FAMILY_SLOTS} Family Slots
                      Used
                    </span>
                  </div>
                ) : (
                  <span className={styles.fieldLabel}>Family Profiles</span>
                )}

                {/* Inline OTP Verification Card */}
                {!isOtpVerified && !isAddingMember ? (
                  <div className={styles.otpBar}>
                    <div className={styles.otpHeader}>
                      <div className={styles.otpTitleRow}>
                        <div className={styles.otpTitleLeft}>
                          <MessageSquare
                            size={20}
                            className={styles.otpTitleIcon}
                            aria-hidden="true"
                          />
                          <h3 className={styles.otpTitle}>
                            Verify Mobile Number
                          </h3>
                        </div>
                        {devOtpHint ? (
                          <span className={styles.otpDevBadge}>
                            {devOtpHint}
                          </span>
                        ) : null}
                      </div>
                      <p className={styles.otpSubtitle}>
                        {familyMembers.length === 0
                          ? 'First-time patient number — verify once to unlock up to 4 family profiles & booking.'
                          : `Verify +91 ${formatIndianMobile(checkedPhone)} via OTP to enter a chief complaint and issue a token.`}
                      </p>
                    </div>

                    {!otpSent ? (
                      <div className={styles.otpControls}>
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={isSendingOtp}
                          className={styles.otpBtn}
                        >
                          {isSendingOtp ? 'Sending OTP...' : 'Send OTP'}
                        </button>
                      </div>
                    ) : (
                      <div className={styles.otpControls}>
                        <div
                          className={styles.otpDigitsRow}
                          role="group"
                          aria-label="6-digit OTP"
                        >
                          {[0, 1, 2, 3, 4, 5].map((idx) => {
                            const digit = otpInput[idx] || '';
                            return (
                              <input
                                key={idx}
                                ref={(el) => {
                                  otpInputRefs.current[idx] = el;
                                }}
                                type="text"
                                inputMode="numeric"
                                maxLength={1}
                                value={digit}
                                placeholder="•"
                                aria-label={`OTP digit ${idx + 1}`}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/\D/g, '');
                                  const chars = otpInput.padEnd(6, ' ').split('');
                                  if (!val) {
                                    chars[idx] = ' ';
                                    setOtpInput(chars.join('').trimEnd());
                                    return;
                                  }
                                  chars[idx] = val[val.length - 1];
                                  setOtpInput(chars.join('').trimEnd());
                                  if (idx < 5) {
                                    otpInputRefs.current[idx + 1]?.focus();
                                  }
                                }}
                                onKeyDown={(e) => {
                                  if (
                                    e.key === 'Backspace' &&
                                    !otpInput[idx] &&
                                    idx > 0
                                  ) {
                                    otpInputRefs.current[idx - 1]?.focus();
                                  } else if (
                                    e.key === 'ArrowLeft' &&
                                    idx > 0
                                  ) {
                                    otpInputRefs.current[idx - 1]?.focus();
                                  } else if (
                                    e.key === 'ArrowRight' &&
                                    idx < 5
                                  ) {
                                    otpInputRefs.current[idx + 1]?.focus();
                                  } else if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleVerifyOtp();
                                  }
                                }}
                                onPaste={(e) => {
                                  const pasted = e.clipboardData
                                    .getData('text')
                                    .replace(/\D/g, '')
                                    .slice(0, 6);
                                  if (pasted) {
                                    e.preventDefault();
                                    setOtpInput(pasted);
                                    const nextIdx = Math.min(pasted.length, 5);
                                    otpInputRefs.current[nextIdx]?.focus();
                                  }
                                }}
                                className={styles.otpDigitBox}
                              />
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={
                            isVerifyingOtp ||
                            otpInput.replace(/\D/g, '').length < 6
                          }
                          className={styles.otpBtn}
                        >
                          {isVerifyingOtp ? 'Verifying...' : 'Verify OTP'}
                        </button>

                        <button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={isSendingOtp}
                          className={styles.otpResendBtn}
                        >
                          {isSendingOtp ? 'Sending...' : 'Resend'}
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* 2x2 Grid of Family Member Cards */}
                <div
                  className={styles.familyGrid}
                  role="radiogroup"
                  aria-label="Select family member"
                >
                  {isCheckingPhone ? (
                    <FamilyCardSkeleton count={2} />
                  ) : (
                    familyMembers.map((member) => {
                    const isSelected =
                      !isAddingMember && selectedPatientId === member._id;
                    const genderInitial = member.gender
                      ? member.gender[0].toUpperCase()
                      : '';
                    const firstAllergy = member.allergies?.[0];
                    const firstCondition = member.chronicConditions?.[0];

                    return (
                      <button
                        key={member._id}
                        type="button"
                        aria-pressed={isSelected}
                        disabled={isAddingMember}
                        onClick={() => setSelectedPatientId(member._id)}
                        className={
                          isSelected
                            ? styles.familyCardSelected
                            : styles.familyCard
                        }
                      >
                        <div className={styles.familyCardTop}>
                          <div>
                            <p className={styles.memberName}>
                              {member.fullName}
                            </p>
                            <p className={styles.memberMeta}>
                              {member.relation} • {member.age}
                              {genderInitial} • {member.uhid}
                            </p>
                          </div>
                          {isSelected ? (
                            <CheckCircle2
                              size={20}
                              className={styles.checkIconSelected}
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              size={20}
                              className={styles.checkIconIdle}
                              aria-hidden="true"
                            />
                          )}
                        </div>

                        {firstAllergy ? (
                          <span className={styles.allergyChip}>
                            <AlertTriangle size={14} aria-hidden="true" />
                            <span>{firstAllergy}</span>
                          </span>
                        ) : (
                          <span className={styles.memberMeta}>
                            {firstCondition || 'No known allergies'}
                          </span>
                        )}
                      </button>
                    );
                  })
                  )}

                  {/* Active Highlighted Slot Card when Supporting Pane is open */}
                  {isAddingMember ? (
                    <div className={styles.draftSlotCard}>
                      <div className={styles.familyCardTop}>
                        <div>
                          <p className={styles.draftSlotTitle}>
                            Adding Member {nextSlotNumber} of {MAX_FAMILY_SLOTS}
                            ...
                          </p>
                          <p className={styles.memberMeta}>
                            Drafting profile in right pane
                          </p>
                        </div>
                        <UserPlus
                          size={20}
                          className={styles.checkIconSelected}
                          aria-hidden="true"
                        />
                      </div>
                      <span className={styles.activeSlotBadge}>Active Slot</span>
                    </div>
                  ) : familyMembers.length < MAX_FAMILY_SLOTS ? (
                    <button
                      type="button"
                      onClick={handleOpenAddMember}
                      className={styles.addMemberCard}
                    >
                      <UserPlus size={20} aria-hidden="true" />
                      <span>+ Add Family Member</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className={styles.emptyStateBox}>
                <Users
                  size={20}
                  className={styles.verifiedBarIcon}
                  aria-hidden="true"
                />
                <p className={styles.memberName}>Look up a family number</p>
                <p className={styles.cardSubheading}>
                  Enter a 10-digit Indian mobile number above and click{' '}
                  <strong>Check Number</strong> to view linked family profiles
                  or register a new patient.
                </p>
              </div>
            )}

            {/* Inline Quick-History Strip (Default Mode when patient selected) */}
            {!isAddingMember && selectedPatient ? (
              <div className={styles.historyStrip}>
                <div className={styles.historyHeader}>
                  <div className={styles.historyTitleRow}>
                    <History
                      size={18}
                      style={{ color: 'var(--primary)' }}
                      aria-hidden="true"
                    />
                    <span className={styles.historyTitle}>
                      {selectedPatient.fullName} ({selectedPatient.uhid}) —
                      Recent Visits
                    </span>
                  </div>

                  <Link
                    href={`/patients/${selectedPatient._id}`}
                    className={styles.historyLink}
                  >
                    <span>View Full History</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>

                {isLoadingHistory ? (
                  <HistoryStripSkeleton />
                ) : (
                  <div className={styles.historyBody}>
                    <div className={styles.historyProblems}>
                      {recentVisits.length > 0 ? (
                        recentVisits.map((visit) => (
                          <span key={visit._id} className={styles.problemPill}>
                            {visit.chiefComplaint || 'General Consultation'}
                          </span>
                        ))
                      ) : (
                        <span className={styles.problemPill}>
                          No previous visits recorded
                        </span>
                      )}
                    </div>

                    <span
                      className={
                        unpaidBalance > 0
                          ? styles.dueBadge
                          : styles.clearedBadge
                      }
                    >
                      {unpaidBalance > 0
                        ? `Unpaid Balance: ₹${unpaidBalance}`
                        : 'All Dues Cleared (₹0)'}
                    </span>
                  </div>
                )}
              </div>
            ) : null}

            {/* Error Banner */}
            {bookingError ? (
              <div role="alert" className={styles.inlineError}>
                <AlertCircle
                  size={18}
                  className={styles.inlineErrorIcon}
                  aria-hidden="true"
                />
                <span>{bookingError}</span>
              </div>
            ) : null}

            {/* Bottom Booking Form (Disabled while drafting in Supporting Pane or before OTP verification) */}
            <form
              ref={bookingFormRef}
              className={`${styles.stepBlock} ${styles.stepBlockForm} ${
                isBookingLocked
                  ? styles.bookingFormDisabled
                  : styles.bookingForm
              }`}
              onSubmit={handleConfirmBooking}
              noValidate
            >
              <div className={styles.stepBlockHeader}>
                <span className={styles.stepBlockNum}>3</span>
                <span className={styles.stepBlockTitle}>
                  Complaint, Doctor &amp; Token
                </span>
                <span className={styles.stepHintKey}>
                  {isBookingLocked ? 'Locked until OTP & patient selected' : 'Ctrl + Enter'}
                </span>
              </div>
              <div className={styles.bookingFieldsGrid}>
                <label
                  className={`${styles.fieldGroup} ${styles.complaintField}`}
                >
                  <span className={styles.fieldLabel}>
                    Patient Problem / Chief Complaint
                  </span>
                  <input
                    type="text"
                    disabled={isBookingLocked}
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                    placeholder={
                      isAddingMember
                        ? 'Save new member to continue booking'
                        : !isOtpVerified
                          ? 'Verify OTP above to enter chief complaint & book'
                          : 'Enter chief complaint or reason for visit'
                    }
                    className={styles.textInput}
                  />
                </label>

                <div className={styles.fieldGroup}>
                  <span id="consulting-doctor-label" className={styles.fieldLabel}>
                    Consulting Doctor
                  </span>
                  <div
                    ref={doctorDropdownRef}
                    className={styles.doctorSelectWrap}
                  >
                    <button
                      type="button"
                      disabled={isBookingLocked}
                      aria-labelledby="consulting-doctor-label"
                      aria-haspopup="listbox"
                      aria-expanded={isDoctorMenuOpen}
                      onClick={() => setIsDoctorMenuOpen((prev) => !prev)}
                      className={`${styles.doctorTrigger} ${
                        isDoctorMenuOpen ? styles.doctorTriggerOpen : ''
                      }`}
                    >
                      <span className={styles.doctorTriggerLeft}>
                        <Stethoscope
                          size={18}
                          className={styles.doctorTriggerIcon}
                          aria-hidden="true"
                        />
                        <span className={styles.doctorTriggerName}>
                          {selectedDoctor
                            ? selectedDoctor.name
                            : doctors.length === 0
                              ? 'No doctors available'
                              : 'Select doctor'}
                        </span>
                      </span>
                      <ChevronDown
                        size={18}
                        className={`${styles.doctorChevron} ${
                          isDoctorMenuOpen ? styles.doctorChevronOpen : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {!isBookingLocked ? (
                      <div
                        role="listbox"
                        aria-labelledby="consulting-doctor-label"
                        aria-hidden={!isDoctorMenuOpen}
                        className={`${styles.doctorMenu} ${
                          isDoctorMenuOpen ? styles.doctorMenuOpen : ''
                        }`}
                      >
                        {doctors.length === 0 ? (
                          <p className={styles.doctorMenuEmpty}>
                            No doctors available today
                          </p>
                        ) : (
                          doctors.map((doc) => {
                            const isSelected = doc._id === selectedDoctorId;
                            const initials = doc.name
                              .replace(/^Dr\.?\s*/i, '')
                              .split(/\s+/)
                              .map((part) => part[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase();

                            return (
                              <button
                                key={doc._id}
                                type="button"
                                role="option"
                                tabIndex={isDoctorMenuOpen ? 0 : -1}
                                aria-selected={isSelected}
                                onClick={() => {
                                  setSelectedDoctorId(doc._id);
                                  setIsDoctorMenuOpen(false);
                                }}
                                className={`${styles.doctorOption} ${
                                  isSelected ? styles.doctorOptionSelected : ''
                                }`}
                              >
                                <span className={styles.doctorOptionLeft}>
                                  <span
                                    className={`${styles.doctorAvatar} ${
                                      isSelected
                                        ? styles.doctorAvatarSelected
                                        : ''
                                    }`}
                                    aria-hidden="true"
                                  >
                                    {initials || 'DR'}
                                  </span>
                                  <span className={styles.doctorOptionInfo}>
                                    <span className={styles.doctorOptionName}>
                                      {doc.name}
                                    </span>
                                    {doc.specialization ? (
                                      <span className={styles.doctorOptionSpec}>
                                        {doc.specialization}
                                      </span>
                                    ) : null}
                                  </span>
                                </span>
                                <span className={styles.doctorOptionRight}>
                                  {doc.consultationFee !== undefined ? (
                                    <span className={styles.doctorFeePill}>
                                      ₹{doc.consultationFee}
                                    </span>
                                  ) : null}
                                  {isSelected ? (
                                    <Check
                                      size={16}
                                      className={styles.doctorCheck}
                                      aria-hidden="true"
                                    />
                                  ) : null}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className={styles.bookingActions}>
                <button
                  type="submit"
                  disabled={isBookingLocked || isBooking || !selectedPatient}
                  className={styles.primaryButton}
                >
                  <Ticket size={18} aria-hidden="true" />
                  <span>
                    {isBooking
                      ? 'Generating Token...'
                      : 'Confirm Booking & Generate Token'}
                  </span>
                </button>
              </div>
            </form>
          </article>
        </section>

        {/* RIGHT COLUMN: Either Supporting Pane (New Family Profile) OR Today's Live Queue */}
        {isAddingMember ? (
          <FamilyMemberPane
            phone={checkedPhone}
            slotNumber={nextSlotNumber}
            maxSlots={MAX_FAMILY_SLOTS}
            onClose={() => setIsAddingMember(false)}
            onSaved={handleMemberSaved}
          />
        ) : (
          <section
            aria-labelledby="live-queue-heading"
            className={styles.queueCol}
          >
            <article className={styles.queueCard}>
              <header className={styles.queueHeader}>
                <div>
                  <h2 id="live-queue-heading" className={styles.queueHeading}>
                    Today&apos;s Live Queue
                  </h2>
                  <p className={styles.queueSubtitle}>
                    Updated in real time • {queueAppointments.length} total
                    patients
                  </p>
                </div>

                <Link href="/queue" className={styles.fullBoardLink}>
                  <span>Full Board</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </Link>
              </header>

              {isLoadingQueue ? (
                <QueueItemSkeleton count={4} />
              ) : queueAppointments.length === 0 ? (
                <div className={styles.emptyStateBox}>
                  <CalendarClock
                    size={20}
                    className={styles.verifiedBarIcon}
                    aria-hidden="true"
                  />
                  <p className={styles.memberName}>No tokens issued yet</p>
                  <p className={styles.cardSubheading}>
                    Confirmed walk-in and phone bookings for today will appear
                    here in token order.
                  </p>
                </div>
              ) : (
                <ul className={styles.queueList}>
                  {queueAppointments.map((appt) => {
                    const badge =
                      STATUS_BADGE_MAP[appt.status] ||
                      STATUS_BADGE_MAP.Scheduled;
                    const isConsulting = appt.status === 'In-Consultation';
                    const isWaiting =
                      appt.status === 'Scheduled' ||
                      appt.status === 'Checked-In';
                    const patientId = appt.patientId?._id;
                    const patientName =
                      appt.patientId?.fullName || 'Patient';
                    const doctorName = appt.doctorId?.name || 'Doctor';
                    const complaint =
                      appt.chiefComplaint || 'General Consultation';

                    return (
                      <li
                        key={appt._id}
                        className={
                          isConsulting
                            ? styles.queueItemActive
                            : styles.queueItem
                        }
                      >
                        <div className={styles.queueItemLeft}>
                          <span
                            className={`${styles.tokenBadge} ${badge.tokenClass}`}
                          >
                            #{appt.tokenNumber}
                          </span>
                          <div className={styles.queuePatientInfo}>
                            {patientId ? (
                              <Link
                                href={`/patients/${patientId}`}
                                className={styles.queuePatientLink}
                                title="View clinical history & billing"
                              >
                                {patientName}
                              </Link>
                            ) : (
                              <p className={styles.queuePatientName}>
                                {patientName}
                              </p>
                            )}
                            <p className={styles.queuePatientMeta}>
                              {complaint} • {doctorName}
                            </p>
                          </div>
                        </div>

                        {isWaiting ? (
                          <button
                            type="button"
                            disabled={updatingQueueId === appt._id}
                            onClick={() => handleStartConsult(appt._id)}
                            title="Click to mark In Consultation"
                            className={styles.quickConsultBtn}
                          >
                            <span>
                              {updatingQueueId === appt._id
                                ? 'Starting...'
                                : 'Start Consult'}
                            </span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        ) : (
                          <span
                            className={`${styles.statusPill} ${badge.pillClass}`}
                          >
                            {badge.label}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </article>
          </section>
        )}
      </div>

      <Snackbar
        message={snackbarMessage}
        onClose={() => setSnackbarMessage('')}
      />
    </>
  );
}
