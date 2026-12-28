'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Pill,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import useDebounce from '@/hooks/useDebounce';
import HoldButton from '@/components/HoldButton';
import {
  getAppointments,
  getBills,
  getMedicines,
  getVisitByAppointment,
  saveBill,
  saveVisitRecord,
} from '@/lib/api';
import styles from '@/app/(desk)/billing/billing.module.css';

const ROUTES = ['Oral', 'Topical', 'Sublingual', 'Inhalation', 'IV', 'IM', 'Drops', 'Other'];
const TIMINGS = ['Before Food', 'After Food', 'With Food', 'Bedtime', 'Anytime'];
const FREQ_PRESETS = ['1-0-1', '1-1-1', '1-0-0', '0-0-1', 'SOS'];
const PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'None'];
const MED_PAGE_LIMIT = 5;
const APPT_PAGE_LIMIT = 5;

function inferRouteFromForm(form = '') {
  if (form === 'Inhaler') return 'Inhalation';
  if (form === 'Drops') return 'Drops';
  if (form === 'Ointment' || form === 'Cream' || form === 'Gel') return 'Topical';
  if (form === 'Injection') return 'IM';
  return 'Oral';
}

function BillingWorkspaceInner({ initialAppointmentId = '' }) {
  const searchParams = useSearchParams();
  const initialApptParam =
    initialAppointmentId || searchParams.get('appointmentId') || '';

  const [appointments, setAppointments] = useState([]);
  const [selectedApptId, setSelectedApptId] = useState(initialApptParam);
  const [selectedApptCache, setSelectedApptCache] = useState(null);
  const [loadingAppts, setLoadingAppts] = useState(true);
  const [apptPickerOpen, setApptPickerOpen] = useState(false);
  const [apptSearch, setApptSearch] = useState('');
  const [apptPage, setApptPage] = useState(1);
  const [apptPagination, setApptPagination] = useState({
    total: 0,
    page: 1,
    limit: APPT_PAGE_LIMIT,
    totalPages: 1,
  });
  const debouncedApptSearch = useDebounce(apptSearch, 300);
  const apptPickerRef = useRef(null);
  const sheetTopRef = useRef(null);
  const sectionPatientRef = useRef(null);
  const sectionRxRef = useRef(null);
  const sectionPaymentRef = useRef(null);
  const scrollToStep = (ref, block = 'start') => {
    setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: 'smooth', block });
    }, 120);
  };

  // VisitRecord state
  const [vitals, setVitals] = useState({
    bloodPressure: '',
    temperatureF: '',
    pulseBpm: '',
    spo2Percent: '',
    weightKg: '',
    heightCm: '',
  });
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [prescriptions, setPrescriptions] = useState([]);

  // Medicine search state (debounced + paginated)
  const [medQuery, setMedQuery] = useState('');
  const [medResults, setMedResults] = useState([]);
  const [medSearching, setMedSearching] = useState(false);
  const [showMedDropdown, setShowMedDropdown] = useState(false);
  const [medPage, setMedPage] = useState(1);
  const [medPagination, setMedPagination] = useState({
    total: 0,
    page: 1,
    limit: MED_PAGE_LIMIT,
    totalPages: 1,
  });
  const debouncedMedQuery = useDebounce(medQuery, 300);

  // Billing state
  const [includeConsultation, setIncludeConsultation] = useState(true);
  const [extraCharges, setExtraCharges] = useState([]);
  const [newChargeDesc, setNewChargeDesc] = useState('');
  const [newChargePrice, setNewChargePrice] = useState('');
  const [discount, setDiscount] = useState('0');
  const [amountPaid, setAmountPaid] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('UPI');

  // UI feedback
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [existingInvoice, setExistingInvoice] = useState('');

  const selectedAppt = useMemo(() => {
    if (selectedApptCache && selectedApptCache._id === selectedApptId) {
      return selectedApptCache;
    }
    return appointments.find((a) => a._id === selectedApptId) || null;
  }, [appointments, selectedApptId, selectedApptCache]);

  useEffect(() => {
    if (!apptPickerOpen) return undefined;
    const onMouseDown = (e) => {
      if (apptPickerRef.current && !apptPickerRef.current.contains(e.target)) {
        setApptPickerOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setApptPickerOpen(false);
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [apptPickerOpen]);

  // Load paginated & debounced-searched appointments from MongoDB
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingAppts(true);
      try {
        const res = await getAppointments({
          search: debouncedApptSearch,
          page: apptPage,
          limit: APPT_PAGE_LIMIT,
        });
        if (cancelled) return;
        const list = Array.isArray(res?.appointments) ? res.appointments : [];
        setAppointments(list);
        setApptPagination(
          res?.pagination || {
            total: list.length,
            page: apptPage,
            limit: APPT_PAGE_LIMIT,
            totalPages: 1,
          }
        );
        if (!debouncedApptSearch && apptPage === 1 && list.length > 0) {
          if (!initialApptParam && !selectedApptId) {
            setSelectedApptId(list[0]._id);
            setSelectedApptCache(list[0]);
          } else if (selectedApptId) {
            const match = list.find((a) => a._id === selectedApptId);
            if (match) setSelectedApptCache(match);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(err?.message || 'Unable to load appointments.');
        }
      } finally {
        if (!cancelled) setLoadingAppts(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedApptSearch, apptPage, initialApptParam, selectedApptId]);

  // Load existing VisitRecord + Bill when selected appointment changes
  useEffect(() => {
    if (!selectedApptId) return undefined;
    let cancelled = false;

    (async () => {
      try {
        const [visitRes, billRes] = await Promise.allSettled([
          getVisitByAppointment(selectedApptId),
          getBills({ appointmentId: selectedApptId }),
        ]);

        if (cancelled) return;

        setSaveMessage('');
        setErrorMessage('');

        if (visitRes.status === 'fulfilled' && visitRes.value?.visit) {
          const v = visitRes.value.visit;
          setVitals({
            bloodPressure: v.vitals?.bloodPressure || '',
            temperatureF: v.vitals?.temperatureF ?? '',
            pulseBpm: v.vitals?.pulseBpm ?? '',
            spo2Percent: v.vitals?.spo2Percent ?? '',
            weightKg: v.vitals?.weightKg ?? '',
            heightCm: v.vitals?.heightCm ?? '',
          });
          setDiagnosis(v.diagnosis || '');
          setClinicalNotes(v.clinicalNotes || '');
          setPrescriptions(
            (v.prescriptions || []).map((p, idx) => ({
              rowId: `rx-${idx}-${Date.now()}`,
              medicineId: p.medicineId?._id || p.medicineId || '',
              medicineName: p.medicineName || p.medicineId?.name || '',
              genericName: p.medicineId?.genericName || '',
              unitPrice: Number(p.medicineId?.unitPrice ?? 0),
              unit: p.medicineId?.unit || 'Unit',
              dosage: p.dosage || '',
              frequency: p.frequency || '1-0-1',
              route: p.route || 'Oral',
              timing: p.timing || 'After Food',
              duration: p.duration || '5 days',
              quantity: Number(p.quantity || 1),
              instructions: p.instructions || '',
            }))
          );
        } else {
          setVitals({
            bloodPressure: '',
            temperatureF: '',
            pulseBpm: '',
            spo2Percent: '',
            weightKg: '',
            heightCm: '',
          });
          setDiagnosis('');
          setClinicalNotes('');
          setPrescriptions([]);
        }

        const existingBill =
          billRes.status === 'fulfilled' && Array.isArray(billRes.value?.bills)
            ? billRes.value.bills[0]
            : null;

        if (existingBill) {
          setExistingInvoice(existingBill.invoiceNumber || '');
          setDiscount(String(existingBill.discount ?? 0));
          setAmountPaid(String(existingBill.amountPaid ?? 0));
          setPaymentMethod(existingBill.paymentMethod || 'UPI');
        } else {
          setExistingInvoice('');
          setDiscount('0');
          setAmountPaid('0');
          setPaymentMethod('UPI');
        }
      } catch {
        // Keep current form state if loading fails
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedApptId]);

  // Debounced paginated medicine search against Medicine collection
  useEffect(() => {
    if (!showMedDropdown) return undefined;
    let cancelled = false;

    (async () => {
      setMedSearching(true);
      try {
        const res = await getMedicines({
          search: debouncedMedQuery,
          page: medPage,
          limit: MED_PAGE_LIMIT,
        });
        if (!cancelled) {
          const list = Array.isArray(res?.medicines) ? res.medicines : [];
          setMedResults(list);
          setMedPagination(
            res?.pagination || {
              total: list.length,
              page: medPage,
              limit: MED_PAGE_LIMIT,
              totalPages: 1,
            }
          );
        }
      } catch {
        if (!cancelled) {
          setMedResults([]);
          setMedPagination({
            total: 0,
            page: 1,
            limit: MED_PAGE_LIMIT,
            totalPages: 1,
          });
        }
      } finally {
        if (!cancelled) setMedSearching(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedMedQuery, showMedDropdown, medPage]);

  function handleAddMedicine(med) {
    setPrescriptions((prev) => {
      const existingIdx = prev.findIndex((p) => p.medicineId === med._id);
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx
            ? { ...item, quantity: Number(item.quantity || 1) + 1 }
            : item
        );
      }
      return [
        ...prev,
        {
          rowId: `rx-${med._id}-${Date.now()}`,
          medicineId: med._id,
          medicineName: med.name,
          genericName: med.genericName,
          unit: med.unit || 'Unit',
          unitPrice: Number(med.unitPrice || 0),
          dosage: med.strength || '',
          frequency: '1-0-1',
          route: inferRouteFromForm(med.dosageForm),
          timing: 'After Food',
          duration: '5 days',
          quantity: 1,
          instructions: '',
        },
      ];
    });
    setMedQuery('');
    setMedPage(1);
    setShowMedDropdown(false);
  }

  function handleUpdateRx(rowId, field, value) {
    setPrescriptions((prev) =>
      prev.map((item) =>
        item.rowId === rowId ? { ...item, [field]: value } : item
      )
    );
  }

  function handleRemoveRx(rowId) {
    setPrescriptions((prev) => prev.filter((item) => item.rowId !== rowId));
  }

  function handleAddExtraCharge() {
    const desc = newChargeDesc.trim();
    const price = Number(newChargePrice);
    if (!desc || !Number.isFinite(price) || price < 0) return;

    setExtraCharges((prev) => [
      ...prev,
      { id: `ec-${Date.now()}`, description: desc, quantity: 1, unitPrice: price },
    ]);
    setNewChargeDesc('');
    setNewChargePrice('');
  }

  function handleRemoveExtraCharge(id) {
    setExtraCharges((prev) => prev.filter((item) => item.id !== id));
  }

  const bmiPreview = useMemo(() => {
    const w = Number(vitals.weightKg);
    const h = Number(vitals.heightCm);
    if (w > 0 && h > 0) {
      const hm = h / 100;
      return (w / (hm * hm)).toFixed(1);
    }
    return '';
  }, [vitals.weightKg, vitals.heightCm]);

  const billItems = useMemo(() => {
    const items = [];
    if (includeConsultation && selectedAppt?.doctorId) {
      items.push({
        description: selectedAppt.chiefComplaint
          ? `Consultation (${selectedAppt.chiefComplaint})`
          : `Consultation — ${selectedAppt.doctorId.name}`,
        quantity: 1,
        unitPrice: Number(selectedAppt.doctorId.consultationFee ?? 0),
      });
    }
    for (const rx of prescriptions) {
      const qty = Math.max(1, Number(rx.quantity) || 1);
      const price = Math.max(0, Number(rx.unitPrice) || 0);
      items.push({
        description: `${rx.medicineName}${rx.dosage ? ` (${rx.dosage})` : ''}`,
        quantity: qty,
        unitPrice: price,
      });
    }
    for (const ec of extraCharges) {
      items.push({
        description: ec.description,
        quantity: ec.quantity,
        unitPrice: ec.unitPrice,
      });
    }
    return items;
  }, [includeConsultation, selectedAppt, prescriptions, extraCharges]);

  const totals = useMemo(() => {
    const subTotal = billItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0
    );
    const disc = Math.max(0, Number(discount) || 0);
    const grandTotal = Math.max(0, subTotal - disc);
    const paid = Math.min(grandTotal, Math.max(0, Number(amountPaid) || 0));
    const due = Math.max(0, grandTotal - paid);
    const statusLabel =
      grandTotal > 0 && due === 0
        ? 'Paid'
        : paid > 0 && due > 0
        ? 'Partially Paid'
        : 'Pending';
    return { subTotal, disc, grandTotal, paid, due, statusLabel };
  }, [billItems, discount, amountPaid]);

  async function handleSaveAll() {
    if (!selectedApptId) {
      setErrorMessage('Please select an appointment first.');
      return;
    }

    setSaving(true);
    setSaveMessage('');
    setErrorMessage('');

    try {
      const vitalsPayload = {
        bloodPressure: vitals.bloodPressure.trim(),
        temperatureF: vitals.temperatureF ? Number(vitals.temperatureF) : undefined,
        pulseBpm: vitals.pulseBpm ? Number(vitals.pulseBpm) : undefined,
        spo2Percent: vitals.spo2Percent ? Number(vitals.spo2Percent) : undefined,
        weightKg: vitals.weightKg ? Number(vitals.weightKg) : undefined,
        heightCm: vitals.heightCm ? Number(vitals.heightCm) : undefined,
      };

      const rxPayload = prescriptions.map((rx) => ({
        medicineId: rx.medicineId || undefined,
        medicineName: rx.medicineName,
        dosage: rx.dosage || 'As directed',
        frequency: rx.frequency,
        route: rx.route,
        timing: rx.timing,
        duration: rx.duration || '5 days',
        quantity: Math.max(1, Number(rx.quantity) || 1),
        instructions: rx.instructions,
      }));

      const [visitRes, billRes] = await Promise.all([
        saveVisitRecord({
          appointmentId: selectedApptId,
          vitals: vitalsPayload,
          diagnosis,
          clinicalNotes,
          prescriptions: rxPayload,
        }),
        saveBill({
          appointmentId: selectedApptId,
          patientId: selectedAppt?.patientId?._id,
          items: billItems,
          discount: totals.disc,
          amountPaid: totals.paid,
          paymentMethod,
        }),
      ]);

      if (billRes?.bill?.invoiceNumber) {
        setExistingInvoice(billRes.bill.invoiceNumber);
      }

      setSaveMessage(
        `Saved ${visitRes?.visit?.prescriptions?.length ?? 0} prescription(s) to VisitRecord and updated invoice ${
          billRes?.bill?.invoiceNumber || ''
        }.`
      );
    } catch (err) {
      setErrorMessage(
        err?.message || 'Unable to save prescription and billing details.'
      );
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!saveMessage && !errorMessage) return undefined;
    const timer = setTimeout(() => {
      sheetTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    return () => clearTimeout(timer);
  }, [saveMessage, errorMessage]);

  useEffect(() => {
    if (!selectedApptId || !initialAppointmentId) return undefined;
    const timer = setTimeout(() => {
      sectionPatientRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [selectedApptId, initialAppointmentId]);

  const patient = selectedAppt?.patientId;
  const statusPillClass =
    totals.statusLabel === 'Paid'
      ? styles.pillGreen
      : totals.statusLabel === 'Partially Paid'
      ? styles.pillAmber
      : styles.pillRed;

  return (
    <article ref={sheetTopRef} className={styles.sheet}>
      {/* Invoice Top Header */}
      <header className={styles.header}>
        <div className={styles.headerBrand}>
          <div className={styles.titleRow}>
            <h2 className={styles.pageTitle}>Pharmacy Bill &amp; e-Rx</h2>
            <span className={`${styles.pill} ${statusPillClass}`}>
              {totals.statusLabel}
            </span>
          </div>
          <p className={styles.pageSub}>
            Arogya Dental &amp; Medical Clinic • Itemized prescription invoice
          </p>
        </div>

        <div className={styles.headerRight}>
          {existingInvoice && (
            <span className={styles.invoiceBadge}>{existingInvoice}</span>
          )}
          <div className={styles.apptPickerWrap} ref={apptPickerRef}>
            <button
              type="button"
              disabled={loadingAppts}
              onClick={() => setApptPickerOpen((prev) => !prev)}
              aria-haspopup="listbox"
              aria-expanded={apptPickerOpen}
              className={`${styles.apptTrigger} ${
                apptPickerOpen ? styles.apptTriggerOpen : ''
              }`}
            >
              {selectedAppt ? (
                <span className={styles.apptTriggerMain}>
                  <span className={styles.tokenChip}>
                    #{selectedAppt.tokenNumber ?? '—'}
                  </span>
                  <span className={styles.apptTriggerText}>
                    <span className={styles.apptTriggerName}>
                      {selectedAppt.patientId?.fullName || 'Patient'}
                    </span>
                    <span className={styles.apptTriggerMeta}>
                      {selectedAppt.doctorId?.name || 'Doctor'}
                    </span>
                  </span>
                  <span
                    className={`${styles.pill} ${
                      selectedAppt.status === 'Completed'
                        ? styles.pillGreen
                        : selectedAppt.status === 'In-Consultation'
                        ? styles.pillBlue
                        : styles.pillAmber
                    }`}
                  >
                    {selectedAppt.status}
                  </span>
                </span>
              ) : (
                <span className={styles.apptTriggerPlaceholder}>
                  {loadingAppts
                    ? 'Loading appointments...'
                    : 'Select a patient appointment...'}
                </span>
              )}
              <ChevronDown
                size={16}
                className={`${styles.apptChevron} ${
                  apptPickerOpen ? styles.apptChevronOpen : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {apptPickerOpen && (
              <div
                className={styles.apptMenu}
                role="listbox"
                aria-label="Select patient appointment"
              >
                <div className={styles.apptMenuSearch}>
                  <Search size={14} color="#556a68" aria-hidden="true" />
                  <input
                    type="text"
                    autoFocus
                    value={apptSearch}
                    onChange={(e) => {
                      setApptSearch(e.target.value);
                      setApptPage(1);
                    }}
                    placeholder="Search name, phone, token #, UHID, doctor..."
                    className={styles.apptSearchInput}
                  />
                </div>

                <div className={styles.apptMenuList}>
                  {loadingAppts ? (
                    <div className={styles.dropdownEmpty}>
                      Loading patients...
                    </div>
                  ) : appointments.length === 0 ? (
                    <div className={styles.dropdownEmpty}>
                      No matching appointments found.
                    </div>
                  ) : (
                    appointments.map((appt) => {
                      const active = appt._id === selectedApptId;
                      const apptDate = appt.appointmentDate
                        ? new Date(appt.appointmentDate)
                            .toISOString()
                            .slice(0, 10)
                        : '';
                      const statusCls =
                        appt.status === 'Completed'
                          ? styles.pillGreen
                          : appt.status === 'In-Consultation'
                          ? styles.pillBlue
                          : styles.pillAmber;

                      return (
                        <button
                          key={appt._id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setSelectedApptId(appt._id);
                            setSelectedApptCache(appt);
                            setApptPickerOpen(false);
                            scrollToStep(sectionRxRef, 'start');
                          }}
                          className={`${styles.apptOption} ${
                            active ? styles.apptOptionActive : ''
                          }`}
                        >
                          <div className={styles.apptOptionLeft}>
                            <span
                              className={`${styles.tokenChip} ${
                                active ? styles.tokenChipActive : ''
                              }`}
                            >
                              #{appt.tokenNumber ?? '—'}
                            </span>
                            <div className={styles.apptOptionInfo}>
                              <div className={styles.apptOptionName}>
                                {appt.patientId?.fullName || 'Patient'}
                              </div>
                              <div className={styles.apptOptionMeta}>
                                {appt.doctorId?.name || 'Doctor'}
                                {apptDate ? ` • ${apptDate}` : ''}
                                {appt.patientId?.phone
                                  ? ` • ${appt.patientId.phone}`
                                  : ''}
                              </div>
                            </div>
                          </div>

                          <div className={styles.apptOptionRight}>
                            <span className={`${styles.pill} ${statusCls}`}>
                              {appt.status}
                            </span>
                            {active && (
                              <Check
                                size={15}
                                color="#006a6a"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>

                {apptPagination.total > 0 && (
                  <div className={styles.paginationFooter}>
                    <span className={styles.paginationInfo}>
                      Page {apptPagination.page} of {apptPagination.totalPages}{' '}
                      • {apptPagination.total} total
                    </span>
                    <div className={styles.paginationActions}>
                      <button
                        type="button"
                        disabled={loadingAppts || apptPagination.page <= 1}
                        onClick={() =>
                          setApptPage((prev) => Math.max(1, prev - 1))
                        }
                        className={styles.pageBtn}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={
                          loadingAppts ||
                          apptPagination.page >= apptPagination.totalPages
                        }
                        onClick={() =>
                          setApptPage((prev) =>
                            Math.min(apptPagination.totalPages, prev + 1)
                          )
                        }
                        className={styles.pageBtn}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {saveMessage && (
        <div className={styles.alertSuccess} role="status">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{saveMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className={styles.alertError} role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Section 1: Patient & Provider Info */}
      {patient && (
        <section
          ref={sectionPatientRef}
          className={`${styles.section} ${styles.sectionPatient}`}
        >
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <span className={styles.sectionBadgeNum}>1</span>
              <h3 className={styles.sectionTitle}>Patient &amp; Provider</h3>
            </div>
            <Link
              href={`/patients/${patient._id}`}
              className={styles.historyLink}
              style={{ marginTop: 0 }}
            >
              <span>Open Clinical History</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>

          <div className={styles.metaGrid}>
            <div className={styles.metaCard}>
              <span className={styles.metaLabel}>Billed To (Patient)</span>
              <div className={styles.patientRow}>
                <span className={styles.patientName}>{patient.fullName}</span>
                <span className={styles.uhidMono}>{patient.uhid}</span>
                {patient.bloodGroup && (
                  <span className={`${styles.pill} ${styles.pillBlue}`}>
                    {patient.bloodGroup}
                  </span>
                )}
              </div>
              <span className={styles.metaSub}>
                {patient.age}
                {patient.gender?.[0] || ''} • {patient.phone}
              </span>
              {(patient.chronicConditions?.length > 0 ||
                patient.allergies?.length > 0) && (
                <div className={styles.alertPillsRow}>
                  {(patient.chronicConditions || []).map((c) => (
                    <span key={c} className={`${styles.pill} ${styles.pillAmber}`}>
                      {c}
                    </span>
                  ))}
                  {(patient.allergies || []).map((a) => (
                    <span key={a} className={`${styles.pill} ${styles.pillRed}`}>
                      Allergy: {a}
                    </span>
                  ))}
                </div>
              )}
              <Link
                href={`/patients/${patient._id}`}
                className={styles.historyLink}
              >
                <span>Open Clinical History</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            </div>

            <div className={styles.metaCard}>
              <span className={styles.metaLabel}>Consulting Provider</span>
              <span className={styles.patientName}>
                {selectedAppt?.doctorId?.name || 'Consulting Doctor'}
              </span>
              <span className={styles.metaSub}>
                {selectedAppt?.doctorId?.specialization || 'General Practice'}
              </span>
              <span className={styles.metaSub}>
                Token #{selectedAppt?.tokenNumber ?? '—'} • Consultation Fee ₹
                {selectedAppt?.doctorId?.consultationFee ?? 0}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Optional Collapsible Vitals & Diagnosis */}
      <section className={styles.sectionCompact}>
        <details className={styles.vitalsAccordion}>
          <summary className={styles.vitalsSummary}>
            <div className={styles.sectionTitleGroup}>
              <Activity size={16} color="#006a6a" aria-hidden="true" />
              <h3 className={styles.sectionTitle}>Vitals &amp; Diagnosis</h3>
              <span className={styles.optionalTag}>Optional</span>
            </div>
            <div className={styles.vitalsSummaryRight}>
              {vitals.bloodPressure && (
                <span className={`${styles.pill} ${styles.pillTeal}`}>
                  BP {vitals.bloodPressure}
                </span>
              )}
              {bmiPreview && (
                <span className={`${styles.pill} ${styles.pillTeal}`}>
                  BMI {bmiPreview}
                </span>
              )}
              {diagnosis && (
                <span className={`${styles.pill} ${styles.pillBlue}`}>
                  {diagnosis}
                </span>
              )}
              <ChevronDown
                size={16}
                color="#526765"
                className={styles.accordionChevron}
                aria-hidden="true"
              />
            </div>
          </summary>

          <div className={styles.vitalsAccordionBody}>
            <div className={styles.vitalsGrid}>
              <div className={styles.vitalCell}>
                <span className={styles.vitalLabel}>BP</span>
                <div className={styles.vitalInputRow}>
                  <input
                    type="text"
                    placeholder="120/80"
                    value={vitals.bloodPressure}
                    onChange={(e) =>
                      setVitals((p) => ({ ...p, bloodPressure: e.target.value }))
                    }
                    className={styles.vitalInput}
                  />
                </div>
              </div>
              <div className={styles.vitalCell}>
                <span className={styles.vitalLabel}>Temp</span>
                <div className={styles.vitalInputRow}>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="98.6"
                    value={vitals.temperatureF}
                    onChange={(e) =>
                      setVitals((p) => ({ ...p, temperatureF: e.target.value }))
                    }
                    className={styles.vitalInput}
                  />
                  <span className={styles.vitalUnit}>°F</span>
                </div>
              </div>
              <div className={styles.vitalCell}>
                <span className={styles.vitalLabel}>Pulse</span>
                <div className={styles.vitalInputRow}>
                  <input
                    type="number"
                    placeholder="72"
                    value={vitals.pulseBpm}
                    onChange={(e) =>
                      setVitals((p) => ({ ...p, pulseBpm: e.target.value }))
                    }
                    className={styles.vitalInput}
                  />
                  <span className={styles.vitalUnit}>bpm</span>
                </div>
              </div>
              <div className={styles.vitalCell}>
                <span className={styles.vitalLabel}>SpO₂</span>
                <div className={styles.vitalInputRow}>
                  <input
                    type="number"
                    placeholder="98"
                    value={vitals.spo2Percent}
                    onChange={(e) =>
                      setVitals((p) => ({ ...p, spo2Percent: e.target.value }))
                    }
                    className={styles.vitalInput}
                  />
                  <span className={styles.vitalUnit}>%</span>
                </div>
              </div>
              <div className={styles.vitalCell}>
                <span className={styles.vitalLabel}>Weight</span>
                <div className={styles.vitalInputRow}>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="65"
                    value={vitals.weightKg}
                    onChange={(e) =>
                      setVitals((p) => ({ ...p, weightKg: e.target.value }))
                    }
                    className={styles.vitalInput}
                  />
                  <span className={styles.vitalUnit}>kg</span>
                </div>
              </div>
              <div className={styles.vitalCell}>
                <span className={styles.vitalLabel}>Height</span>
                <div className={styles.vitalInputRow}>
                  <input
                    type="number"
                    placeholder="170"
                    value={vitals.heightCm}
                    onChange={(e) =>
                      setVitals((p) => ({ ...p, heightCm: e.target.value }))
                    }
                    className={styles.vitalInput}
                  />
                  <span className={styles.vitalUnit}>cm</span>
                </div>
              </div>
            </div>

            <div className={styles.diagnosisGrid}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Primary Diagnosis</label>
                <input
                  type="text"
                  placeholder="e.g. Acute viral fever"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className={styles.input}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Clinical Notes</label>
                <input
                  type="text"
                  placeholder="Exam findings or advice..."
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  className={styles.input}
                />
              </div>
            </div>
          </div>
        </details>
      </section>

      {/* Section 2: Itemized Medicines & Billing Table */}
      <section
        ref={sectionRxRef}
        className={`${styles.section} ${styles.sectionRx}`}
      >
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionBadgeNum}>2</span>
            <Pill size={16} color="#006a6a" aria-hidden="true" />
            <h3 className={styles.sectionTitle}>
              Itemized Bill &amp; Prescriptions
            </h3>
          </div>
          <span className={`${styles.pill} ${styles.pillTeal}`}>
            {billItems.length} line item{billItems.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Debounced Paginated Medicine Search */}
        <div className={styles.searchBox}>
          <div className={styles.searchInputWrap}>
            <Search size={17} color="#4e6361" aria-hidden="true" />
            <input
              type="text"
              value={medQuery}
              onFocus={() => setShowMedDropdown(true)}
              onBlur={() => setTimeout(() => setShowMedDropdown(false), 160)}
              onChange={(e) => {
                setMedQuery(e.target.value);
                setMedPage(1);
                setShowMedDropdown(true);
              }}
              placeholder="Search and add medicine by name, generic, category, or SKU..."
              className={styles.searchInput}
            />
          </div>

          {showMedDropdown && (
            <div className={styles.resultsDropdown} role="listbox">
              <div className={styles.resultsList}>
                {medSearching ? (
                  <div className={styles.dropdownEmpty}>
                    Searching medicine catalog...
                  </div>
                ) : medResults.length === 0 ? (
                  <div className={styles.dropdownEmpty}>
                    No medicines found for &ldquo;{debouncedMedQuery}&rdquo;
                  </div>
                ) : (
                  medResults.map((med) => {
                    const lowStock =
                      Number(med.stockQuantity) <=
                      Number(med.minimumStockThreshold ?? 10);
                    return (
                      <button
                        key={med._id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleAddMedicine(med);
                        }}
                        className={styles.medResultBtn}
                      >
                        <div>
                          <div className={styles.medResultName}>
                            {med.name} ({med.strength})
                          </div>
                          <div className={styles.medResultSub}>
                            {med.genericName} • {med.dosageForm} •{' '}
                            {med.category}
                          </div>
                        </div>
                        <div className={styles.medResultRight}>
                          <span
                            className={`${styles.pill} ${
                              lowStock ? styles.pillAmber : styles.pillGreen
                            }`}
                          >
                            Stock: {med.stockQuantity}
                          </span>
                          <span className={styles.medPrice}>
                            ₹{med.unitPrice}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {medPagination.total > 0 && (
                <div className={styles.paginationFooter}>
                  <span className={styles.paginationInfo}>
                    Page {medPagination.page} of {medPagination.totalPages} •{' '}
                    {medPagination.total} medicine
                    {medPagination.total === 1 ? '' : 's'}
                  </span>
                  <div className={styles.paginationActions}>
                    <button
                      type="button"
                      disabled={medSearching || medPagination.page <= 1}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setMedPage((prev) => Math.max(1, prev - 1));
                      }}
                      className={styles.pageBtn}
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={
                        medSearching ||
                        medPagination.page >= medPagination.totalPages
                      }
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setMedPage((prev) =>
                          Math.min(medPagination.totalPages, prev + 1)
                        );
                      }}
                      className={styles.pageBtn}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Full-Width Itemized Table */}
        <div className={styles.tableWrap}>
          <table className={styles.billTable}>
            <thead>
              <tr>
                <th>Item &amp; Prescription Details</th>
                <th className={styles.colNum}>Qty</th>
                <th className={styles.colNum}>Rate (₹)</th>
                <th className={styles.colNum}>Amount (₹)</th>
                <th aria-label="Remove" />
              </tr>
            </thead>
            <tbody>
              {/* Doctor Consultation Row */}
              {selectedAppt?.doctorId && (
                <tr>
                  <td>
                    <label className={styles.consultToggle}>
                      <input
                        type="checkbox"
                        checked={includeConsultation}
                        onChange={(e) =>
                          setIncludeConsultation(e.target.checked)
                        }
                      />
                      <div>
                        <div className={styles.itemName}>
                          Doctor Consultation — {selectedAppt.doctorId.name}
                        </div>
                        <div className={styles.itemSub}>
                          {selectedAppt.chiefComplaint || 'General consultation'}
                        </div>
                      </div>
                    </label>
                  </td>
                  <td className={styles.colNum}>1</td>
                  <td className={styles.colNum}>
                    ₹{selectedAppt.doctorId.consultationFee ?? 0}
                  </td>
                  <td className={styles.colNum}>
                    <strong>
                      ₹
                      {includeConsultation
                        ? selectedAppt.doctorId.consultationFee ?? 0
                        : 0}
                    </strong>
                  </td>
                  <td />
                </tr>
              )}

              {/* Prescribed Medicine Rows */}
              {prescriptions.map((rx) => {
                const qty = Math.max(1, Number(rx.quantity) || 1);
                const rate = Math.max(0, Number(rx.unitPrice) || 0);
                return (
                  <tr key={rx.rowId}>
                    <td>
                      <div className={styles.itemName}>{rx.medicineName}</div>
                      <div className={styles.itemSub}>
                        {rx.genericName || 'Medicine'} • {rx.dosage || '—'} •{' '}
                        {rx.frequency || '1-0-1'} • {rx.timing} • {rx.duration}
                      </div>

                      <details className={styles.rxDetailsToggle}>
                        <summary className={styles.rxDetailsSummary}>
                          Edit Rx schedule &amp; instructions
                        </summary>
                        <div className={styles.rxDetailsPanel}>
                          <div className={styles.freqChipRow}>
                            {FREQ_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  handleUpdateRx(rx.rowId, 'frequency', preset)
                                }
                                className={`${styles.freqChip} ${
                                  rx.frequency === preset
                                    ? styles.freqChipActive
                                    : ''
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>

                          <div className={styles.rxInlineControls}>
                            <input
                              type="text"
                              value={rx.dosage}
                              onChange={(e) =>
                                handleUpdateRx(
                                  rx.rowId,
                                  'dosage',
                                  e.target.value
                                )
                              }
                              placeholder="Dosage"
                              className={styles.miniInput}
                              style={{ width: 92 }}
                            />
                            <select
                              value={rx.route}
                              onChange={(e) =>
                                handleUpdateRx(rx.rowId, 'route', e.target.value)
                              }
                              className={styles.miniSelect}
                            >
                              {ROUTES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                            <select
                              value={rx.timing}
                              onChange={(e) =>
                                handleUpdateRx(
                                  rx.rowId,
                                  'timing',
                                  e.target.value
                                )
                              }
                              className={styles.miniSelect}
                            >
                              {TIMINGS.map((t) => (
                                <option key={t} value={t}>
                                  {t}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={rx.duration}
                              onChange={(e) =>
                                handleUpdateRx(
                                  rx.rowId,
                                  'duration',
                                  e.target.value
                                )
                              }
                              placeholder="Duration"
                              className={styles.miniInput}
                              style={{ width: 84 }}
                            />
                            <input
                              type="text"
                              value={rx.instructions}
                              onChange={(e) =>
                                handleUpdateRx(
                                  rx.rowId,
                                  'instructions',
                                  e.target.value
                                )
                              }
                              placeholder="Notes"
                              className={styles.miniInput}
                              style={{ width: 120 }}
                            />
                          </div>
                        </div>
                      </details>
                    </td>
                    <td className={styles.colNum}>
                      <div className={styles.qtyStepper}>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateRx(
                              rx.rowId,
                              'quantity',
                              Math.max(1, (Number(rx.quantity) || 1) - 1)
                            )
                          }
                          className={styles.qtyStepBtn}
                          aria-label={`Decrease quantity for ${rx.medicineName}`}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={rx.quantity}
                          onChange={(e) =>
                            handleUpdateRx(rx.rowId, 'quantity', e.target.value)
                          }
                          className={styles.qtyStepInput}
                          aria-label={`Quantity for ${rx.medicineName}`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateRx(
                              rx.rowId,
                              'quantity',
                              (Number(rx.quantity) || 1) + 1
                            )
                          }
                          className={styles.qtyStepBtn}
                          aria-label={`Increase quantity for ${rx.medicineName}`}
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td className={styles.colNum}>₹{rate}</td>
                    <td className={styles.colNum}>
                      <strong>₹{qty * rate}</strong>
                    </td>
                    <td className={styles.colNum}>
                      <button
                        type="button"
                        onClick={() => handleRemoveRx(rx.rowId)}
                        aria-label={`Remove ${rx.medicineName}`}
                        className={styles.removeIconBtn}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {/* Extra Charges */}
              {extraCharges.map((ec) => (
                <tr key={ec.id}>
                  <td>
                    <div className={styles.itemName}>{ec.description}</div>
                    <div className={styles.itemSub}>Additional charge</div>
                  </td>
                  <td className={styles.colNum}>{ec.quantity}</td>
                  <td className={styles.colNum}>₹{ec.unitPrice}</td>
                  <td className={styles.colNum}>
                    <strong>₹{ec.quantity * ec.unitPrice}</strong>
                  </td>
                  <td className={styles.colNum}>
                    <button
                      type="button"
                      onClick={() => handleRemoveExtraCharge(ec.id)}
                      aria-label={`Remove ${ec.description}`}
                      className={styles.removeIconBtn}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}

              {!selectedAppt?.doctorId &&
                prescriptions.length === 0 &&
                extraCharges.length === 0 && (
                  <tr>
                    <td colSpan={5} className={styles.emptyRowCell}>
                      Select an appointment or search medicines above to add
                      items to this bill.
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>

        {/* Add Extra Charge Row */}
        <div className={styles.extraChargeBar}>
          <input
            type="text"
            placeholder="Add extra charge (e.g. Lab test, X-Ray, Dressing)"
            value={newChargeDesc}
            onChange={(e) => setNewChargeDesc(e.target.value)}
            className={styles.input}
          />
          <input
            type="number"
            min="0"
            placeholder="Amount (₹)"
            value={newChargePrice}
            onChange={(e) => setNewChargePrice(e.target.value)}
            className={styles.input}
          />
          <button
            type="button"
            onClick={handleAddExtraCharge}
            className={styles.addChargeBtn}
          >
            <Plus size={15} aria-hidden="true" />
            <span>Add Charge</span>
          </button>
        </div>
      </section>

      {/* Section 3: Payment & Ledger Totals */}
      <footer ref={sectionPaymentRef} className={styles.invoiceFooter}>
        <div className={styles.footerHeaderBand}>
          <div className={styles.sectionTitleGroup}>
            <span className={styles.sectionBadgeNum}>3</span>
            <h3 className={styles.sectionTitle}>Payment &amp; Settlement</h3>
          </div>
          <span className={`${styles.pill} ${statusPillClass}`}>
            {totals.statusLabel}
          </span>
        </div>
        <div className={styles.footerSplit}>
          <div className={styles.paymentControls}>
            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>Payment Method</span>
              <div
                role="radiogroup"
                aria-label="Payment method"
                className={styles.paymentSegment}
              >
                {PAYMENT_METHODS.map((method) => (
                  <button
                    key={method}
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === method}
                    onClick={() => setPaymentMethod(method)}
                    className={`${styles.paySegBtn} ${
                      paymentMethod === method ? styles.paySegBtnActive : ''
                    }`}
                  >
                    {method}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.payInputsRow}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Discount (₹)</label>
                <input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className={styles.input}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Amount Paid (₹)</label>
                <div className={styles.amountPaidRow}>
                  <input
                    type="number"
                    min="0"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    className={styles.input}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAmountPaid(String(totals.grandTotal));
                      scrollToStep(sectionPaymentRef, 'end');
                    }}
                    disabled={totals.grandTotal === 0 || Number(amountPaid) === totals.grandTotal}
                    className={styles.payFullBtn}
                    title={`Fill full amount ₹${totals.grandTotal}`}
                  >
                    Full ₹{totals.grandTotal}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className={styles.totalsLedger}>
            <div className={styles.totalLine}>
              <span>Subtotal</span>
              <span>₹{totals.subTotal}</span>
            </div>
            <div className={styles.totalLine}>
              <span>Discount</span>
              <span>− ₹{totals.disc}</span>
            </div>
            <div className={styles.grandTotalLine}>
              <span>Grand Total</span>
              <span>₹{totals.grandTotal}</span>
            </div>
            <div
              className={`${styles.dueRow} ${
                totals.due === 0 ? styles.dueCleared : styles.duePending
              }`}
            >
              <span>
                {totals.due === 0 ? 'Balance Cleared' : 'Due Amount'}
              </span>
              <span>₹{totals.due}</span>
            </div>
          </div>
        </div>

        <div className={styles.actionBar}>
          {selectedApptId && (
            <Link
              href={`/print/${selectedApptId}`}
              className={styles.secondaryBtn}
            >
              <Printer size={15} aria-hidden="true" />
              <span>Open Printable Receipt</span>
            </Link>
          )}
          <HoldButton
            onComplete={handleSaveAll}
            duration={2000}
            disabled={!selectedApptId}
            loading={saving}
            icon={<Save size={16} aria-hidden="true" />}
            label="Hold to Save Prescription & Bill"
            holdingLabel="Hold to confirm…"
            loadingLabel="Saving…"
          />
        </div>
      </footer>
    </article>
  );
}

export default function BillingWorkspace({ initialAppointmentId = '' }) {
  return (
    <Suspense
      fallback={
        <div className={styles.emptyRowCell}>Loading billing sheet...</div>
      }
    >
      <BillingWorkspaceInner initialAppointmentId={initialAppointmentId} />
    </Suspense>
  );
}
