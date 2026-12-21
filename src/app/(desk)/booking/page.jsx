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
  sendOtp,
  verifyOtp,
} from '@/lib/api';
import FamilyMemberPane from '@/components/FamilyMemberPane';
import Snackbar from '@/components/Snackbar';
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

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function BookingPage() {
  const [phoneInput, setPhoneInput] = useState('');
  const [checkedPhone, setCheckedPhone] = useState('');
  const [isOtpVerified, setIsOtpVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpInput, setOtpInput] = useState('');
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
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [queueAppointments, setQueueAppointments] = useState([]);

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
        const pendingBills = (billRes?.bills || []).filter(
          (b) => b.paymentStatus !== 'Paid'
        );
        const totalDue = pendingBills.reduce(
          (sum, b) => sum + Number(b.grandTotal || 0),
          0
        );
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

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    setBookingError('');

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
              <h2 id="booking-heading" className={styles.cardHeading}>
                Walk-In &amp; Phone Booking
              </h2>
              <p className={styles.cardSubheading}>
                {isAddingMember
                  ? 'Select a verified family member or complete the new profile on the right.'
                  : 'Verify family mobile number, select patient profile, and issue a queue token.'}
              </p>
            </header>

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
                <label className={styles.fieldGroup}>
                  <span className={styles.fieldLabel}>
                    Registered Mobile Number
                  </span>
                  <div className={styles.phoneInputBox}>
                    <span aria-hidden="true" className={styles.phonePrefix}>
                      +91
                    </span>
                    <input
                      id="mobile-input"
                      type="number"
                      min="0"
                      value={phoneInput}
                      onChange={(e) => {
                        const digits = e.target.value
                          .replace(/\D/g, '')
                          .slice(0, 10);
                        setPhoneInput(digits);
                      }}
                      onKeyDown={(e) => {
                        if (['e', 'E', '+', '-', '.'].includes(e.key)) {
                          e.preventDefault();
                        }
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCheckNumber();
                        }
                      }}
                      inputMode="numeric"
                      placeholder="10-digit mobile number"
                      className={styles.phoneInput}
                    />
                  </div>
                </label>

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
            {checkedPhone ? (
              <div className={styles.familySection}>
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

                {/* Inline OTP Entry Bar */}
                {otpSent && !isOtpVerified && !isAddingMember ? (
                  <div className={styles.otpBar}>
                    <div>
                      <p className={styles.fieldLabel}>
                        Enter 6-digit OTP sent to +91{' '}
                        {formatIndianMobile(checkedPhone)}
                      </p>
                      {devOtpHint ? (
                        <p className={styles.otpHint}>{devOtpHint}</p>
                      ) : null}
                    </div>
                    <div className={styles.otpControls}>
                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={otpInput}
                        onChange={(e) => {
                          const digits = e.target.value
                            .replace(/\D/g, '')
                            .slice(0, 6);
                          setOtpInput(digits);
                        }}
                        onKeyDown={(e) => {
                          if (['e', 'E', '+', '-', '.'].includes(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        placeholder="6-digit OTP"
                        className={styles.otpInput}
                        aria-label="6-digit OTP"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={isVerifyingOtp}
                        className={styles.otpBtn}
                      >
                        {isVerifyingOtp ? 'Verifying...' : 'Verify'}
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* 2x2 Grid of Family Member Cards */}
                <div
                  className={styles.familyGrid}
                  role="radiogroup"
                  aria-label="Select family member"
                >
                  {familyMembers.map((member) => {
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
                  })}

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

            {/* Bottom Booking Form (Disabled while drafting in Supporting Pane) */}
            <form
              className={
                isAddingMember
                  ? styles.bookingFormDisabled
                  : styles.bookingForm
              }
              onSubmit={handleConfirmBooking}
              noValidate
            >
              <div className={styles.bookingFieldsGrid}>
                <label
                  className={`${styles.fieldGroup} ${styles.complaintField}`}
                >
                  <span className={styles.fieldLabel}>
                    Patient Problem / Chief Complaint
                  </span>
                  <input
                    type="text"
                    disabled={isAddingMember}
                    value={chiefComplaint}
                    onChange={(e) => setChiefComplaint(e.target.value)}
                    placeholder={
                      isAddingMember
                        ? 'Save new member to continue booking'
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
                      disabled={isAddingMember}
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

                    {!isAddingMember ? (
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
                  disabled={isAddingMember || isBooking || !selectedPatient}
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

              {queueAppointments.length === 0 ? (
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
                            <p className={styles.queuePatientName}>
                              {patientName}
                            </p>
                            <p className={styles.queuePatientMeta}>
                              {complaint} • {doctorName}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`${styles.statusPill} ${badge.pillClass}`}
                        >
                          {badge.label}
                        </span>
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
