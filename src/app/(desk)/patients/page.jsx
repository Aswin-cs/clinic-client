'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Home,
  Search,
  Smartphone,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { getBills, searchPatients } from '@/lib/api';
import { PatientCardSkeleton } from '@/components/Skeleton';
import useDebounce from '@/hooks/useDebounce';
import styles from './patients.module.css';

function formatIndianPhone(digits) {
  if (!digits || digits.length !== 10) return digits || '—';
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function getBillAmounts(bill) {
  const grandTotal = Number(bill?.grandTotal ?? 0);
  const paidAmt =
    bill?.amountPaid !== undefined && bill?.amountPaid !== null
      ? Number(bill.amountPaid)
      : bill?.paymentStatus === 'Paid'
        ? grandTotal
        : 0;
  const dueAmt =
    bill?.dueAmount !== undefined && bill?.dueAmount !== null
      ? Math.max(0, Number(bill.dueAmount))
      : Math.max(0, grandTotal - paidAmt);
  return { grandTotal, paidAmt, dueAmt };
}

function PatientCard({ patient, billingStats, hidePhone = false }) {
  const initial = (patient.fullName || 'P')[0].toUpperCase();
  const genderInitial = patient.gender ? patient.gender[0].toUpperCase() : '';
  const firstAlert = patient.allergies?.[0] || patient.chronicConditions?.[0];

  const hasBills = Number(billingStats?.billCount ?? 0) > 0;
  const hasPartial = Boolean(billingStats?.hasPartial);
  const totalBilled = Number(billingStats?.totalBilled ?? 0);
  const totalPaid = Number(billingStats?.totalPaid ?? 0);
  const totalDue = Number(billingStats?.totalDue ?? 0);
  const paidPct =
    totalBilled > 0
      ? Math.min(100, Math.round((totalPaid / totalBilled) * 100))
      : 0;

  return (
    <article className={styles.patientCard}>
      <div>
        <div className={styles.cardTop}>
          <div className={styles.cardIdentity}>
            <div className={styles.avatar}>{initial}</div>
            <div style={{ minWidth: 0 }}>
              <h3 className={styles.name}>{patient.fullName}</h3>
              <p className={styles.meta}>
                {patient.relation} • {patient.age}
                {genderInitial}
                {patient.bloodGroup ? ` • ${patient.bloodGroup}` : ''}
              </p>
            </div>
          </div>
          <span className={styles.uhidChip}>{patient.uhid}</span>
        </div>

        <div className={styles.badgesRow} style={{ marginTop: '12px' }}>
          {!hidePhone ? (
            <span className={styles.phonePill}>
              <Smartphone size={12} aria-hidden="true" />
              <span>+91 {formatIndianPhone(patient.phone)}</span>
            </span>
          ) : null}

          {hasPartial ? (
            <span className={styles.partialPill}>
              <Wallet size={12} aria-hidden="true" />
              <span>Partial • ₹{totalDue.toLocaleString('en-IN')} due</span>
            </span>
          ) : totalDue > 0 ? (
            <span className={styles.duePill}>
              <span>₹{totalDue.toLocaleString('en-IN')} due</span>
            </span>
          ) : hasBills ? (
            <span className={styles.clearedPill}>
              <CheckCircle2 size={12} aria-hidden="true" />
              <span>Cleared</span>
            </span>
          ) : null}

          {firstAlert ? (
            <span className={styles.alertPill}>
              <AlertTriangle size={12} aria-hidden="true" />
              <span>{firstAlert}</span>
            </span>
          ) : null}
        </div>
      </div>

      {hasBills && (totalDue > 0 || hasPartial) ? (
        <div className={styles.paymentProgressCard}>
          <div className={styles.paymentProgressTop}>
            <span className={styles.paidText}>
              Paid ₹{totalPaid.toLocaleString('en-IN')}
            </span>
            <span className={styles.dueText}>
              Due ₹{totalDue.toLocaleString('en-IN')}
            </span>
          </div>
          <div className={styles.progressTrack} aria-hidden="true">
            <div
              className={
                totalDue === 0
                  ? styles.progressFillPaid
                  : styles.progressFillPartial
              }
              style={{ width: `${paidPct}%` }}
            />
          </div>
        </div>
      ) : null}

      <div className={styles.cardFooter}>
        <Link
          href={`/patients/${patient._id}`}
          className={styles.historyLink}
        >
          <span>View Clinical History &amp; Billing</span>
          <ArrowRight
            size={16}
            className={styles.historyArrow}
            aria-hidden="true"
          />
        </Link>
      </div>
    </article>
  );
}

export default function PatientsPage() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'family' | 'partial'
  const [patients, setPatients] = useState([]);
  const [bills, setBills] = useState([]);
  const [billsUnavailable, setBillsUnavailable] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const searchInputRef = useRef(null);

  // Patients shortcuts: Ctrl+K (focus search), 1-3 (switch All / Family / Partial filter)
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === '1') setFilterMode('all');
      else if (e.key === '2') setFilterMode('family');
      else if (e.key === '3') setFilterMode('partial');
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [patientsRes, billsRes] = await Promise.all([
          searchPatients(debouncedQuery),
          getBills().catch(() => {
            if (!cancelled) setBillsUnavailable(true);
            return { bills: [] };
          }),
        ]);
        if (!cancelled) {
          setPatients(patientsRes?.patients || []);
          setBills(billsRes?.bills || []);
        }
      } catch {
        if (!cancelled) {
          setPatients([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  const handleSearch = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const [patientsRes, billsRes] = await Promise.all([
        searchPatients(query),
        getBills().catch(() => {
          setBillsUnavailable(true);
          return { bills: [] };
        }),
      ]);
      setPatients(patientsRes?.patients || []);
      setBills(billsRes?.bills || []);
    } catch {
      setPatients([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Map patientId -> { totalBilled, totalPaid, totalDue, hasPartial, billCount }
  const billingByPatient = useMemo(() => {
    const map = new Map();

    for (const bill of bills) {
      const patientId = bill.patientId?._id || bill.patientId;
      if (!patientId) continue;

      const { grandTotal, paidAmt, dueAmt } = getBillAmounts(bill);
      const isPartial =
        bill.paymentStatus === 'Partially Paid' ||
        (paidAmt > 0 && dueAmt > 0);

      const current = map.get(patientId) || {
        totalBilled: 0,
        totalPaid: 0,
        totalDue: 0,
        hasPartial: false,
        billCount: 0,
      };

      current.billCount += 1;
      current.totalBilled += grandTotal;
      current.totalPaid += paidAmt;
      if (bill.paymentStatus !== 'Refunded') {
        current.totalDue += dueAmt;
      }
      if (isPartial) {
        current.hasPartial = true;
      }

      map.set(patientId, current);
    }

    return map;
  }, [bills]);

  const partialPatients = useMemo(() => {
    return patients.filter((p) => billingByPatient.get(p._id)?.hasPartial);
  }, [patients, billingByPatient]);

  const familyGroups = useMemo(() => {
    const groupMap = new Map();

    for (const p of patients) {
      const key = p.phone || 'unknown';
      const existing = groupMap.get(key) || {
        phone: key,
        members: [],
        familyDue: 0,
        billCount: 0,
        hasPartial: false,
      };

      existing.members.push(p);
      const stats = billingByPatient.get(p._id);
      if (stats) {
        existing.familyDue += stats.totalDue;
        existing.billCount += stats.billCount;
        if (stats.hasPartial) existing.hasPartial = true;
      }

      groupMap.set(key, existing);
    }

    return Array.from(groupMap.values()).sort(
      (a, b) => b.members.length - a.members.length
    );
  }, [patients, billingByPatient]);

  const totalOutstanding = useMemo(() => {
    let sum = 0;
    for (const p of patients) {
      sum += Number(billingByPatient.get(p._id)?.totalDue ?? 0);
    }
    return sum;
  }, [patients, billingByPatient]);

  return (
    <div className={styles.container}>
      {/* Locked Top Hero Command Card */}
      <header className={styles.heroCard}>
        <div className={styles.heroTopRow}>
          <div className={styles.titleGroup}>
            <span className={styles.heroIconBox} aria-hidden="true">
              <Users size={24} strokeWidth={2} />
            </span>
            <div>
              <h2 className={styles.heading}>Patients Directory</h2>
              <p className={styles.subheading}>
                Instant search across patients, family groups, and partial
                payment balances.
              </p>
            </div>
          </div>

          <div className={styles.kpiStrip} aria-label="Directory summary">
            <div className={styles.kpiMiniCard}>
              <span
                className={`${styles.kpiMiniIcon} ${styles.kpiTeal}`}
                aria-hidden="true"
              >
                <Users size={15} />
              </span>
              <div>
                <p className={styles.kpiMiniLabel}>Patients</p>
                <p className={styles.kpiMiniVal}>{patients.length}</p>
              </div>
            </div>

            <div className={styles.kpiMiniCard}>
              <span
                className={`${styles.kpiMiniIcon} ${styles.kpiNeutral}`}
                aria-hidden="true"
              >
                <Home size={15} />
              </span>
              <div>
                <p className={styles.kpiMiniLabel}>Families</p>
                <p className={styles.kpiMiniVal}>{familyGroups.length}</p>
              </div>
            </div>

            <div className={styles.kpiMiniCard}>
              <span
                className={`${styles.kpiMiniIcon} ${styles.kpiWarn}`}
                aria-hidden="true"
              >
                <Wallet size={15} />
              </span>
              <div>
                <p className={styles.kpiMiniLabel}>Partial</p>
                <p className={styles.kpiMiniVal}>{partialPatients.length}</p>
              </div>
            </div>

            <div className={styles.kpiMiniCard}>
              <span
                className={`${styles.kpiMiniIcon} ${styles.kpiDue}`}
                aria-hidden="true"
              >
                <AlertCircle size={15} />
              </span>
              <div>
                <p className={styles.kpiMiniLabel}>Total Due</p>
                <p
                  className={`${styles.kpiMiniVal} ${
                    totalOutstanding > 0 ? styles.kpiMiniValDue : ''
                  }`}
                >
                  ₹{totalOutstanding.toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className={styles.controlsRow}>
          <form className={styles.searchForm} onSubmit={handleSearch}>
            <div className={styles.searchBox}>
              <Search
                size={18}
                className={styles.searchIcon}
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, UHID, or mobile..."
                aria-label="Search patients"
                className={styles.searchInput}
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className={styles.clearBtn}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <button type="submit" className={styles.searchBtn}>
              Search
            </button>
          </form>

          <div
            className={styles.filterGroup}
            role="group"
            aria-label="Categorize patients"
          >
            <button
              type="button"
              aria-pressed={filterMode === 'all'}
              onClick={() => setFilterMode('all')}
              className={`${styles.filterChip} ${
                filterMode === 'all' ? styles.filterChipActive : ''
              }`}
            >
              <Users size={15} aria-hidden="true" />
              <span>All Patients</span>
              <span
                className={`${styles.filterCount} ${
                  filterMode === 'all' ? styles.filterCountActive : ''
                }`}
              >
                {patients.length}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={filterMode === 'family'}
              onClick={() => setFilterMode('family')}
              className={`${styles.filterChip} ${
                filterMode === 'family' ? styles.filterChipActive : ''
              }`}
            >
              <Home size={15} aria-hidden="true" />
              <span>By Family</span>
              <span
                className={`${styles.filterCount} ${
                  filterMode === 'family' ? styles.filterCountActive : ''
                }`}
              >
                {familyGroups.length}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={filterMode === 'partial'}
              onClick={() => setFilterMode('partial')}
              className={`${styles.filterChip} ${
                filterMode === 'partial' ? styles.filterChipActive : ''
              }`}
            >
              <Wallet size={15} aria-hidden="true" />
              <span>Partial Payment</span>
              <span
                className={`${styles.filterCount} ${
                  partialPatients.length > 0
                    ? styles.filterCountWarn
                    : filterMode === 'partial'
                      ? styles.filterCountActive
                      : ''
                }`}
              >
                {partialPatients.length}
              </span>
            </button>

            <Link href="/booking" className={styles.newBookingBtn}>
              <CalendarPlus size={15} aria-hidden="true" />
              <span>New Booking</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Scrollable Results Area */}
      <div className={styles.resultsScrollArea}>
        {isLoading ? (
          <div
            className={styles.grid}
            role="status"
            aria-label="Loading patients"
          >
            <PatientCardSkeleton count={6} />
          </div>
        ) : filterMode === 'family' ? (
          familyGroups.length === 0 ? (
            <div className={styles.emptyBox}>
              <p className={styles.emptyTitle}>No matching families</p>
              <p>Try clearing your search or register a new family on /booking.</p>
            </div>
          ) : (
            <div className={styles.familyList}>
              {familyGroups.map((group) => (
                <section
                  key={group.phone}
                  aria-label={`Family ${formatIndianPhone(group.phone)}`}
                  className={styles.familyGroupCard}
                >
                  <div className={styles.familyGroupHeader}>
                    <div className={styles.familyHeaderLeft}>
                      <span className={styles.familyIconBox} aria-hidden="true">
                        <Home size={18} />
                      </span>
                      <div>
                        <p className={styles.familyPhone}>
                          +91 {formatIndianPhone(group.phone)}
                        </p>
                        <p className={styles.familySub}>
                          {group.members.map((m) => m.fullName).join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className={styles.familyHeaderBadges}>
                      <span className={styles.slotsMeter}>
                        <span className={styles.slotDots} aria-hidden="true">
                          {[0, 1, 2, 3].map((slotIdx) => (
                            <span
                              key={slotIdx}
                              className={
                                slotIdx < group.members.length
                                  ? styles.slotDotFilled
                                  : styles.slotDotEmpty
                              }
                            />
                          ))}
                        </span>
                        <span>{group.members.length} / 4 Members</span>
                      </span>

                      {group.hasPartial ? (
                        <span className={styles.partialPill}>
                          <Wallet size={12} aria-hidden="true" />
                          <span>Partial Payment</span>
                        </span>
                      ) : null}

                      {group.familyDue > 0 ? (
                        <span className={styles.duePill}>
                          Family Due: ₹
                          {group.familyDue.toLocaleString('en-IN')}
                        </span>
                      ) : group.billCount > 0 ? (
                        <span className={styles.clearedPill}>
                          <CheckCircle2 size={12} aria-hidden="true" />
                          <span>All Dues Cleared</span>
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className={styles.familyGridInner}>
                    {group.members.map((member) => (
                      <PatientCard
                        key={member._id}
                        patient={member}
                        billingStats={billingByPatient.get(member._id)}
                        hidePhone
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )
        ) : filterMode === 'partial' ? (
          partialPatients.length === 0 ? (
            <div className={styles.emptyBox}>
              <p className={styles.emptyTitle}>
                {billsUnavailable
                  ? 'Sign in required'
                  : 'No partial payments found'}
              </p>
              <p>
                {billsUnavailable
                  ? 'Please sign in at /login to view patient billing and partial payment balances.'
                  : 'All active bills are either fully settled or pending initial payment.'}
              </p>
            </div>
          ) : (
            <div className={styles.grid}>
              {partialPatients.map((patient) => (
                <PatientCard
                  key={patient._id}
                  patient={patient}
                  billingStats={billingByPatient.get(patient._id)}
                />
              ))}
            </div>
          )
        ) : patients.length === 0 ? (
          <div className={styles.emptyBox}>
            <p className={styles.emptyTitle}>No matching patient profiles</p>
            <p>
              Try searching by another name, UHID, or 10-digit mobile number.
            </p>
          </div>
        ) : (
          <div className={styles.grid}>
            {patients.map((patient) => (
              <PatientCard
                key={patient._id}
                patient={patient}
                billingStats={billingByPatient.get(patient._id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
