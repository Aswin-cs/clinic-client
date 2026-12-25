'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Pill,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import useDebounce from '@/hooks/useDebounce';
import {
  getAppointments,
  getBills,
  getMedicines,
  getVisitByAppointment,
  saveBill,
  saveVisitRecord,
} from '@/lib/api';
import styles from './billing.module.css';

const ROUTES = ['Oral', 'Topical', 'Sublingual', 'Inhalation', 'IV', 'IM', 'Drops', 'Other'];
const TIMINGS = ['Before Food', 'After Food', 'With Food', 'Bedtime', 'Anytime'];

function inferRouteFromForm(form = '') {
  if (form === 'Inhaler') return 'Inhalation';
  if (form === 'Drops') return 'Drops';
  if (form === 'Ointment' || form === 'Cream' || form === 'Gel') return 'Topical';
  if (form === 'Injection') return 'IM';
  return 'Oral';
}

function BillingWorkspace() {
  const searchParams = useSearchParams();
  const initialApptParam = searchParams.get('appointmentId') || '';

  const [appointments, setAppointments] = useState([]);
  const [selectedApptId, setSelectedApptId] = useState(initialApptParam);
  const [loadingAppts, setLoadingAppts] = useState(true);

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

  // Medicine search state
  const [medQuery, setMedQuery] = useState('');
  const [medResults, setMedResults] = useState([]);
  const [medSearching, setMedSearching] = useState(false);
  const [showMedDropdown, setShowMedDropdown] = useState(false);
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

  const selectedAppt = useMemo(
    () => appointments.find((a) => a._id === selectedApptId) || null,
    [appointments, selectedApptId]
  );

  // Load recent appointments once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getAppointments();
        if (cancelled) return;
        const list = Array.isArray(res?.appointments) ? res.appointments : [];
        setAppointments(list);
        if (!initialApptParam && list.length > 0) {
          setSelectedApptId(list[0]._id);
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
  }, [initialApptParam]);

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

  // Debounced medicine search against Medicine collection
  useEffect(() => {
    if (!showMedDropdown) return undefined;
    let cancelled = false;

    (async () => {
      setMedSearching(true);
      try {
        const res = await getMedicines({
          search: debouncedMedQuery,
          limit: 12,
        });
        if (!cancelled) {
          setMedResults(Array.isArray(res?.medicines) ? res.medicines : []);
        }
      } catch {
        if (!cancelled) setMedResults([]);
      } finally {
        if (!cancelled) setMedSearching(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedMedQuery, showMedDropdown]);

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
          strength: med.strength,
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
    return { subTotal, disc, grandTotal, paid, due };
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

  const patient = selectedAppt?.patientId;

  return (
    <div className={styles.page}>
      {/* Top Appointment Selection & Patient Safety Strip */}
      <section className={styles.topStrip}>
        <div className={styles.stripHeader}>
          <div>
            <h2 className={styles.heading}>Pharmacy Billing &amp; Prescriptions</h2>
            <p className={styles.subheading}>
              Select an appointment, prescribe medicines from the catalog, and
              save directly to <strong>VisitRecord</strong> &amp; <strong>Bill</strong>.
            </p>
          </div>
          {existingInvoice && (
            <span className={`${styles.pill} ${styles.pillTeal}`}>
              {existingInvoice}
            </span>
          )}
        </div>

        <div className={styles.apptSelectRow}>
          <select
            value={selectedApptId}
            onChange={(e) => setSelectedApptId(e.target.value)}
            disabled={loadingAppts}
            className={styles.apptSelect}
            aria-label="Select appointment"
          >
            <option value="">
              {loadingAppts ? 'Loading appointments...' : 'Select an appointment...'}
            </option>
            {appointments.map((appt) => (
              <option key={appt._id} value={appt._id}>
                #{appt.tokenNumber ?? '—'} • {appt.patientId?.fullName || 'Patient'} •{' '}
                {appt.doctorId?.name || 'Doctor'} [{appt.status}]
              </option>
            ))}
          </select>

          {selectedApptId && (
            <Link
              href={`/print/${selectedApptId}`}
              className={styles.secondaryBtn}
            >
              <Printer size={15} aria-hidden="true" />
              <span>Print Receipt</span>
            </Link>
          )}
        </div>

        {patient && (
          <div className={styles.patientAlertBar}>
            <div className={styles.patientMetaLeft}>
              <span className={styles.patientName}>{patient.fullName}</span>
              <span className={`${styles.pill} ${styles.pillTeal}`}>
                {patient.uhid}
              </span>
              <span>
                {patient.age}
                {patient.gender?.[0] || ''} • {patient.phone}
              </span>
              {patient.bloodGroup && (
                <span className={`${styles.pill} ${styles.pillBlue}`}>
                  {patient.bloodGroup}
                </span>
              )}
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

            <Link
              href={`/patients/${patient._id}`}
              className={styles.historyLink}
            >
              <span>Full History</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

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

      <div className={styles.layout}>
        {/* Left Column: Vitals, Diagnosis & Medicine Prescriptions */}
        <div className={styles.leftCol}>
          <section className={styles.card}>
            <header className={styles.cardHeader}>
              <div className={styles.cardTitleGroup}>
                <Activity size={17} color="#006a6a" aria-hidden="true" />
                <h3 className={styles.cardTitle}>Vitals &amp; Diagnosis</h3>
              </div>
              {bmiPreview && (
                <span className={`${styles.pill} ${styles.pillTeal}`}>
                  BMI: {bmiPreview}
                </span>
              )}
            </header>

            <div className={styles.vitalsGrid}>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>BP</label>
                <input
                  type="text"
                  placeholder="120/80"
                  value={vitals.bloodPressure}
                  onChange={(e) =>
                    setVitals((p) => ({ ...p, bloodPressure: e.target.value }))
                  }
                  className={styles.input}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Temp (°F)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="98.6"
                  value={vitals.temperatureF}
                  onChange={(e) =>
                    setVitals((p) => ({ ...p, temperatureF: e.target.value }))
                  }
                  className={styles.input}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Pulse</label>
                <input
                  type="number"
                  placeholder="72"
                  value={vitals.pulseBpm}
                  onChange={(e) =>
                    setVitals((p) => ({ ...p, pulseBpm: e.target.value }))
                  }
                  className={styles.input}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>SpO₂ (%)</label>
                <input
                  type="number"
                  placeholder="98"
                  value={vitals.spo2Percent}
                  onChange={(e) =>
                    setVitals((p) => ({ ...p, spo2Percent: e.target.value }))
                  }
                  className={styles.input}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="65"
                  value={vitals.weightKg}
                  onChange={(e) =>
                    setVitals((p) => ({ ...p, weightKg: e.target.value }))
                  }
                  className={styles.input}
                />
              </div>
              <div className={styles.fieldGroup}>
                <label className={styles.fieldLabel}>Height (cm)</label>
                <input
                  type="number"
                  placeholder="170"
                  value={vitals.heightCm}
                  onChange={(e) =>
                    setVitals((p) => ({ ...p, heightCm: e.target.value }))
                  }
                  className={styles.input}
                />
              </div>
            </div>

            <div className={styles.diagnosisRow}>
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
                  placeholder="Examination notes or advice..."
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  className={styles.input}
                />
              </div>
            </div>
          </section>

          <section className={styles.card}>
            <header className={styles.cardHeader}>
              <div className={styles.cardTitleGroup}>
                <Pill size={17} color="#006a6a" aria-hidden="true" />
                <h3 className={styles.cardTitle}>Prescribed Medicines</h3>
              </div>
              <span className={styles.cardSub}>
                {prescriptions.length} item{prescriptions.length === 1 ? '' : 's'}
              </span>
            </header>

            {/* Debounced Medicine Search Picker */}
            <div className={styles.searchBox}>
              <div className={styles.searchInputWrap}>
                <Search size={16} color="#556866" aria-hidden="true" />
                <input
                  type="text"
                  value={medQuery}
                  onFocus={() => setShowMedDropdown(true)}
                  onBlur={() => setTimeout(() => setShowMedDropdown(false), 160)}
                  onChange={(e) => {
                    setMedQuery(e.target.value);
                    setShowMedDropdown(true);
                  }}
                  placeholder="Search medicines by name, generic, category, or code..."
                  className={styles.searchInput}
                />
              </div>

              {showMedDropdown && (
                <div className={styles.resultsDropdown} role="listbox">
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
              )}
            </div>

            {prescriptions.length === 0 ? (
              <div className={styles.emptyBox}>
                Search above to add medicines from your clinic inventory. Each
                medicine links automatically to <strong>VisitRecord</strong> and
                populates the bill on the right.
              </div>
            ) : (
              <div className={styles.rxList}>
                {prescriptions.map((rx) => (
                  <div key={rx.rowId} className={styles.rxCard}>
                    <div className={styles.rxTop}>
                      <div>
                        <p className={styles.rxName}>{rx.medicineName}</p>
                        <p className={styles.rxMeta}>
                          {rx.genericName || 'Medicine'} • ₹{rx.unitPrice} /{' '}
                          {rx.unit}
                        </p>
                      </div>
                      <div className={styles.rxTopRight}>
                        <span className={`${styles.pill} ${styles.pillTeal}`}>
                          ₹{(Number(rx.quantity) || 1) * (Number(rx.unitPrice) || 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRx(rx.rowId)}
                          aria-label={`Remove ${rx.medicineName}`}
                          className={styles.removeBtn}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className={styles.rxFieldsGrid}>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Dosage</label>
                        <input
                          type="text"
                          value={rx.dosage}
                          onChange={(e) =>
                            handleUpdateRx(rx.rowId, 'dosage', e.target.value)
                          }
                          className={styles.input}
                        />
                      </div>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Frequency</label>
                        <input
                          type="text"
                          placeholder="1-0-1"
                          value={rx.frequency}
                          onChange={(e) =>
                            handleUpdateRx(rx.rowId, 'frequency', e.target.value)
                          }
                          className={styles.input}
                        />
                      </div>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Route</label>
                        <select
                          value={rx.route}
                          onChange={(e) =>
                            handleUpdateRx(rx.rowId, 'route', e.target.value)
                          }
                          className={styles.select}
                        >
                          {ROUTES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Timing</label>
                        <select
                          value={rx.timing}
                          onChange={(e) =>
                            handleUpdateRx(rx.rowId, 'timing', e.target.value)
                          }
                          className={styles.select}
                        >
                          {TIMINGS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Duration</label>
                        <input
                          type="text"
                          placeholder="5 days"
                          value={rx.duration}
                          onChange={(e) =>
                            handleUpdateRx(rx.rowId, 'duration', e.target.value)
                          }
                          className={styles.input}
                        />
                      </div>
                      <div className={styles.fieldGroup}>
                        <label className={styles.fieldLabel}>Qty</label>
                        <input
                          type="number"
                          min="1"
                          value={rx.quantity}
                          onChange={(e) =>
                            handleUpdateRx(rx.rowId, 'quantity', e.target.value)
                          }
                          className={styles.input}
                        />
                      </div>
                    </div>

                    <div className={styles.fieldGroup}>
                      <label className={styles.fieldLabel}>Instructions</label>
                      <input
                        type="text"
                        placeholder="Optional notes (e.g. take with warm water)"
                        value={rx.instructions}
                        onChange={(e) =>
                          handleUpdateRx(
                            rx.rowId,
                            'instructions',
                            e.target.value
                          )
                        }
                        className={styles.input}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Sticky Column: Bill Summary */}
        <aside className={styles.rightCol}>
          <section className={styles.card}>
            <header className={styles.cardHeader}>
              <div className={styles.cardTitleGroup}>
                <ReceiptIndianRupee
                  size={17}
                  color="#006a6a"
                  aria-hidden="true"
                />
                <h3 className={styles.cardTitle}>Bill Summary (INR ₹)</h3>
              </div>
            </header>

            <label className={styles.toggleRow}>
              <input
                type="checkbox"
                checked={includeConsultation}
                onChange={(e) => setIncludeConsultation(e.target.checked)}
              />
              <span>
                Include Doctor Consultation Fee
                {selectedAppt?.doctorId
                  ? ` (₹${selectedAppt.doctorId.consultationFee ?? 0})`
                  : ''}
              </span>
            </label>

            <div className={styles.billItemList}>
              {billItems.length === 0 ? (
                <div className={styles.emptyBox}>No billable items yet.</div>
              ) : (
                billItems.map((item, idx) => (
                  <div key={`${item.description}-${idx}`} className={styles.billItem}>
                    <div className={styles.billItemDesc}>
                      <div className={styles.billItemName}>
                        {item.description}
                      </div>
                      <div className={styles.billItemMeta}>
                        {item.quantity} × ₹{item.unitPrice}
                      </div>
                    </div>
                    <span className={styles.billItemAmt}>
                      ₹{item.quantity * item.unitPrice}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className={styles.extraChargeRow}>
              <input
                type="text"
                placeholder="Extra charge (lab / procedure)"
                value={newChargeDesc}
                onChange={(e) => setNewChargeDesc(e.target.value)}
                className={styles.input}
              />
              <input
                type="number"
                min="0"
                placeholder="₹"
                value={newChargePrice}
                onChange={(e) => setNewChargePrice(e.target.value)}
                className={styles.input}
              />
              <button
                type="button"
                onClick={handleAddExtraCharge}
                className={styles.addMiniBtn}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            <hr className={styles.divider} />

            <div className={styles.paymentInputs}>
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
                <input
                  type="number"
                  min="0"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                  className={styles.input}
                />
              </div>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel}>Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className={styles.select}
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="None">None</option>
              </select>
            </div>

            <hr className={styles.divider} />

            <div className={styles.totalsBlock}>
              <div className={styles.billRow}>
                <span>Subtotal</span>
                <span>₹{totals.subTotal}</span>
              </div>
              <div className={styles.billRow}>
                <span>Discount</span>
                <span>− ₹{totals.disc}</span>
              </div>
              <div className={styles.grandTotalRow}>
                <span>Grand Total</span>
                <span>₹{totals.grandTotal}</span>
              </div>
              <div className={`${styles.dueRow} ${totals.due === 0 ? styles.paidRow : ''}`}>
                <span>{totals.due === 0 ? 'Balance Cleared' : 'Due Amount'}</span>
                <span>₹{totals.due}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={saving || !selectedApptId}
              onClick={handleSaveAll}
              className={styles.primaryBtn}
            >
              <Save size={16} aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save Prescription & Bill'}</span>
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className={styles.emptyBox}>Loading billing workspace...</div>
      }
    >
      <BillingWorkspace />
    </Suspense>
  );
}
