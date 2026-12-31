'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  FileSpreadsheet,
  Home,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Smartphone,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { exportPatientsExcel, getBills, searchPatients } from '@/lib/api';
import { formatIndianPhone, getBillAmounts } from '@/lib/formatters';
import { PatientCardSkeleton } from '@/components/Skeleton';
import useDebounce from '@/hooks/useDebounce';
import styles from './patients.module.css';

function PatientCard({ patient, billingStats, hidePhone = false }) {
  const initial = (patient.fullName || 'P')[0].toUpperCase();
  const genderInitial = patient.gender ? patient.gender[0].toUpperCase() : '';
  const allergies = Array.isArray(patient.allergies) ? patient.allergies : [];
  const conditions = Array.isArray(patient.chronicConditions)
    ? patient.chronicConditions
    : [];

  const hasBills = Number(billingStats?.billCount ?? 0) > 0;
  const hasPartial = Boolean(billingStats?.hasPartial);
  const totalBilled = Number(billingStats?.totalBilled ?? 0);
  const totalPaid = Number(billingStats?.totalPaid ?? 0);
  const totalDue = Number(billingStats?.totalDue ?? 0);
  const paidPct =
    totalBilled > 0
      ? Math.min(100, Math.round((totalPaid / totalBilled) * 100))
      : 0;

  const accentClass = hasPartial
    ? styles.cardAccentPartial
    : totalDue > 0
      ? styles.cardAccentDue
      : hasBills
        ? styles.cardAccentCleared
        : '';

  return (
    <article className={`${styles.patientCard} ${accentClass}`}>
      <div>
        <div className={styles.cardTop}>
          <div className={styles.identity}>
            <div className={styles.avatar}>{initial}</div>
            <div style={{ minWidth: 0 }}>
              <h3 className={styles.name}>{patient.fullName}</h3>
              <p className={styles.meta}>
                {patient.relation} • {patient.age}
                {genderInitial}
              </p>
            </div>
          </div>
          <span className={styles.uhidChip}>{patient.uhid}</span>
        </div>

        <div className={styles.badgesRow} style={{ marginTop: 11 }}>
          {!hidePhone && (
            <span className={`${styles.pill} ${styles.pillPhone}`}>
              <Smartphone size={11} aria-hidden="true" />
              <span>+91 {formatIndianPhone(patient.phone)}</span>
            </span>
          )}

          {patient.bloodGroup && (
            <span className={`${styles.pill} ${styles.pillBlood}`}>
              {patient.bloodGroup}
            </span>
          )}

          {hasPartial ? (
            <span className={`${styles.pill} ${styles.pillPartial}`}>
              <Wallet size={11} aria-hidden="true" />
              <span>Partial • ₹{totalDue.toLocaleString('en-IN')}</span>
            </span>
          ) : totalDue > 0 ? (
            <span className={`${styles.pill} ${styles.pillDue}`}>
              ₹{totalDue.toLocaleString('en-IN')} due
            </span>
          ) : hasBills ? (
            <span className={`${styles.pill} ${styles.pillCleared}`}>
              <CheckCircle2 size={11} aria-hidden="true" />
              <span>Cleared</span>
            </span>
          ) : null}

          {conditions.slice(0, 2).map((c) => (
            <span key={c} className={`${styles.pill} ${styles.pillCondition}`}>
              {c}
            </span>
          ))}

          {allergies.slice(0, 2).map((a) => (
            <span key={a} className={`${styles.pill} ${styles.pillAllergy}`}>
              <AlertTriangle size={11} aria-hidden="true" />
              <span>{a}</span>
            </span>
          ))}
        </div>
      </div>

      {hasBills && (totalDue > 0 || hasPartial) && (
        <div className={styles.progressCard}>
          <div className={styles.progressTop}>
            <span className={styles.paidText}>
              Paid ₹{totalPaid.toLocaleString('en-IN')}
            </span>
            <span className={styles.dueText}>
              Due ₹{totalDue.toLocaleString('en-IN')}
            </span>
          </div>
          <div className={styles.progressTrack} aria-hidden="true">
            <div className={styles.progressFill} style={{ width: `${paidPct}%` }} />
          </div>
        </div>
      )}

      <div className={styles.cardFooter}>
        <Link href={`/patients/${patient._id}`} className={styles.historyLink}>
          <span>Clinical History &amp; Bills</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
        <Link href="/booking" className={styles.quickBookLink}>
          + Book
        </Link>
      </div>
    </article>
  );
}

function PatientsTable({ list, billingByPatient }) {
  return (
    <div className={styles.tableCard}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Patient</th>
            <th>Mobile</th>
            <th>Blood &amp; Medical Alerts</th>
            <th>Billing Status</th>
            <th style={{ textAlign: 'right' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {list.map((patient) => {
            const stats = billingByPatient.get(patient._id);
            const hasBills = Number(stats?.billCount ?? 0) > 0;
            const hasPartial = Boolean(stats?.hasPartial);
            const totalDue = Number(stats?.totalDue ?? 0);
            const initial = (patient.fullName || 'P')[0].toUpperCase();
            const genderInitial = patient.gender
              ? patient.gender[0].toUpperCase()
              : '';
            const allergies = Array.isArray(patient.allergies)
              ? patient.allergies
              : [];
            const conditions = Array.isArray(patient.chronicConditions)
              ? patient.chronicConditions
              : [];

            return (
              <tr key={patient._id}>
                <td>
                  <div className={styles.tablePatientCell}>
                    <span className={styles.avatarSm}>{initial}</span>
                    <div>
                      <div className={styles.name}>{patient.fullName}</div>
                      <div className={styles.meta}>
                        {patient.uhid} • {patient.relation} • {patient.age}
                        {genderInitial}
                      </div>
                    </div>
                  </div>
                </td>
                <td style={{ fontVariantNumeric: 'tabular-nums' }}>
                  +91 {formatIndianPhone(patient.phone)}
                </td>
                <td>
                  <div className={styles.badgesRow}>
                    {patient.bloodGroup && (
                      <span className={`${styles.pill} ${styles.pillBlood}`}>
                        {patient.bloodGroup}
                      </span>
                    )}
                    {conditions.slice(0, 2).map((c) => (
                      <span
                        key={c}
                        className={`${styles.pill} ${styles.pillCondition}`}
                      >
                        {c}
                      </span>
                    ))}
                    {allergies.slice(0, 2).map((a) => (
                      <span
                        key={a}
                        className={`${styles.pill} ${styles.pillAllergy}`}
                      >
                        {a}
                      </span>
                    ))}
                    {!patient.bloodGroup &&
                      conditions.length === 0 &&
                      allergies.length === 0 && (
                        <span className={styles.meta}>—</span>
                      )}
                  </div>
                </td>
                <td>
                  {hasPartial ? (
                    <span className={`${styles.pill} ${styles.pillPartial}`}>
                      Partial • ₹{totalDue.toLocaleString('en-IN')} due
                    </span>
                  ) : totalDue > 0 ? (
                    <span className={`${styles.pill} ${styles.pillDue}`}>
                      ₹{totalDue.toLocaleString('en-IN')} due
                    </span>
                  ) : hasBills ? (
                    <span className={`${styles.pill} ${styles.pillCleared}`}>
                      Cleared
                    </span>
                  ) : (
                    <span className={styles.meta}>No bills</span>
                  )}
                </td>
                <td>
                  <div className={styles.tableActionsCell}>
                    <Link
                      href={`/patients/${patient._id}`}
                      className={styles.historyLink}
                    >
                      <span>History</span>
                      <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                    <Link href="/booking" className={styles.quickBookLink}>
                      + Book
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function PatientsPage() {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'family' | 'dues'
  const [partialOnly, setPartialOnly] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [patients, setPatients] = useState([]);
  const [bills, setBills] = useState([]);
  const [billsUnavailable, setBillsUnavailable] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState(null);
  const searchInputRef = useRef(null);

  // Shortcuts: Ctrl+K (focus search), 1-3 (switch filter tabs)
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
      else if (e.key === '3') setFilterMode('dues');
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Load bills once on mount (independent of patient search query)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const billsRes = await getBills();
        if (!cancelled) {
          setBills(billsRes?.bills || []);
        }
      } catch {
        if (!cancelled) {
          setBillsUnavailable(true);
          setBills([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Re-fetch only patients when the debounced search query changes
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const patientsRes = await searchPatients(debouncedQuery);
        if (!cancelled) {
          setPatients(patientsRes?.patients || []);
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
      const patientsRes = await searchPatients(query);
      setPatients(patientsRes?.patients || []);
    } catch {
      setPatients([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportExcel = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportNotice({
      type: 'loading',
      text: 'Preparing Excel sheet…',
    });
    try {
      const { blob, filename } = await exportPatientsExcel({
        search: query,
        filter: filterMode,
        partialOnly: filterMode === 'dues' && partialOnly,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportNotice({
        type: 'success',
        text: `Downloaded ${filename}`,
      });
    } catch (err) {
      setExportNotice({
        type: 'error',
        text:
          err?.status === 401
            ? 'Please sign in at /login to export Excel.'
            : err?.message || 'Could not generate Excel file.',
      });
    } finally {
      setIsExporting(false);
      setTimeout(() => {
        setExportNotice((curr) => (curr?.type === 'loading' ? curr : null));
      }, 3200);
    }
  };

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

  const duePatients = useMemo(
    () => patients.filter((p) => Number(billingByPatient.get(p._id)?.totalDue ?? 0) > 0),
    [patients, billingByPatient]
  );

  const partialDuePatients = useMemo(
    () => duePatients.filter((p) => billingByPatient.get(p._id)?.hasPartial),
    [duePatients, billingByPatient]
  );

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

  const visibleList =
    filterMode === 'dues'
      ? partialOnly
        ? partialDuePatients
        : duePatients
      : patients;

  return (
    <div className={styles.container}>
      {/* Locked Command Header */}
      <header className={styles.headerCard}>
        <div className={styles.headerTop}>
          <div className={styles.titleGroup}>
            <span className={styles.titleIcon} aria-hidden="true">
              <Users size={22} />
            </span>
            <div>
              <h2 className={styles.heading}>Patients Directory</h2>
              <p className={styles.subheading}>
                Search by name, UHID, or mobile • Color-coded billing &amp;
                medical alert overview.
              </p>
            </div>
          </div>

          <div className={styles.statsRow} aria-label="Directory summary">
            <div className={styles.statTile}>
              <span className={styles.statLabel}>Patients</span>
              <span className={styles.statVal}>{patients.length}</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statLabel}>Families</span>
              <span className={styles.statVal}>{familyGroups.length}</span>
            </div>
            <div className={styles.statTile}>
              <span className={styles.statLabel}>Dues</span>
              <span className={styles.statVal}>{duePatients.length}</span>
            </div>
            <div
              className={`${styles.statTile} ${
                totalOutstanding > 0 ? styles.statTileAlert : ''
              }`}
            >
              <span className={styles.statLabel}>Total Due</span>
              <span
                className={`${styles.statVal} ${
                  totalOutstanding > 0 ? styles.statValDue : ''
                }`}
              >
                ₹{totalOutstanding.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Search, Filter Tabs, View Switcher & CTA */}
        <div className={styles.toolbar}>
          <form className={styles.searchForm} onSubmit={handleSearch}>
            <div className={styles.searchBox}>
              <Search size={16} color="#006a6a" aria-hidden="true" />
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
                  <X size={12} aria-hidden="true" />
                </button>
              ) : (
                <span className={styles.kbdHint}>Ctrl K</span>
              )}
            </div>
            <button type="submit" className={styles.searchBtn}>
              Search
            </button>
          </form>

          <div className={styles.toolbarRight}>
            <div
              className={styles.filterTabs}
              role="group"
              aria-label="Categorize patients"
            >
              <button
                type="button"
                aria-pressed={filterMode === 'all'}
                onClick={() => setFilterMode('all')}
                className={`${styles.filterTab} ${
                  filterMode === 'all' ? styles.filterTabActive : ''
                }`}
              >
                <Users size={13} aria-hidden="true" />
                <span>All</span>
                <span className={styles.tabCount}>{patients.length}</span>
              </button>

              <button
                type="button"
                aria-pressed={filterMode === 'family'}
                onClick={() => setFilterMode('family')}
                className={`${styles.filterTab} ${
                  filterMode === 'family' ? styles.filterTabActive : ''
                }`}
              >
                <Home size={13} aria-hidden="true" />
                <span>By Family</span>
                <span className={styles.tabCount}>{familyGroups.length}</span>
              </button>

              <button
                type="button"
                aria-pressed={filterMode === 'dues'}
                onClick={() => setFilterMode('dues')}
                className={`${styles.filterTab} ${
                  filterMode === 'dues' ? styles.filterTabActive : ''
                }`}
              >
                <Wallet size={13} aria-hidden="true" />
                <span>Dues</span>
                <span
                  className={`${styles.tabCount} ${
                    duePatients.length > 0 ? styles.tabCountWarn : ''
                  }`}
                >
                  {duePatients.length}
                </span>
              </button>
            </div>

            <div
              className={`${styles.viewToggle} ${
                filterMode === 'family' ? styles.viewToggleHidden : ''
              }`}
              role="group"
              aria-label="Display layout"
              aria-hidden={filterMode === 'family'}
            >
              <button
                type="button"
                tabIndex={filterMode === 'family' ? -1 : 0}
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                title="Card Grid View"
                className={`${styles.viewBtn} ${
                  viewMode === 'grid' ? styles.viewBtnActive : ''
                }`}
              >
                <LayoutGrid size={15} aria-hidden="true" />
              </button>
              <button
                type="button"
                tabIndex={filterMode === 'family' ? -1 : 0}
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                title="Compact Table View"
                className={`${styles.viewBtn} ${
                  viewMode === 'table' ? styles.viewBtnActive : ''
                }`}
              >
                <List size={15} aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting}
              className={styles.exportExcelBtn}
              title="Export current patient view to Excel (.xlsx)"
            >
              {isExporting ? (
                <Loader2
                  size={15}
                  className={styles.spinIcon}
                  aria-hidden="true"
                />
              ) : (
                <FileSpreadsheet size={15} aria-hidden="true" />
              )}
              <span>{isExporting ? 'Preparing…' : 'Export Excel'}</span>
            </button>

            <Link href="/booking" className={styles.newBookingBtn}>
              <CalendarPlus size={15} aria-hidden="true" />
              <span>New Booking</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Scrollable Directory Results */}
      <div className={styles.resultsScroll}>
        {exportNotice && (
          <div
            role="status"
            aria-live="polite"
            className={`${styles.exportToast} ${
              exportNotice.type === 'error'
                ? styles.exportToastError
                : exportNotice.type === 'success'
                  ? styles.exportToastSuccess
                  : styles.exportToastLoading
            }`}
          >
            {exportNotice.type === 'loading' ? (
              <Loader2
                size={15}
                className={styles.spinIcon}
                aria-hidden="true"
              />
            ) : exportNotice.type === 'success' ? (
              <CheckCircle2 size={15} aria-hidden="true" />
            ) : (
              <AlertTriangle size={15} aria-hidden="true" />
            )}
            <span>{exportNotice.text}</span>
          </div>
        )}

        {filterMode === 'dues' && !isLoading && (
          <div className={styles.duesFilterBar}>
            <div className={styles.duesFilterInfo}>
              <Wallet size={15} color="#b45309" aria-hidden="true" />
              <span>
                Showing <strong>{visibleList.length}</strong>{' '}
                {partialOnly ? 'partial payment' : 'pending due'}{' '}
                {visibleList.length === 1 ? 'patient' : 'patients'}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={partialOnly}
              onClick={() => setPartialOnly((prev) => !prev)}
              className={`${styles.partialToggleBtn} ${
                partialOnly ? styles.partialToggleBtnOn : ''
              }`}
            >
              <span
                className={`${styles.toggleTrack} ${
                  partialOnly ? styles.toggleTrackOn : ''
                }`}
                aria-hidden="true"
              >
                <span
                  className={`${styles.toggleThumb} ${
                    partialOnly ? styles.toggleThumbOn : ''
                  }`}
                />
              </span>
              <span>Partial</span>
              <span className={styles.toggleCount}>
                {partialDuePatients.length}
              </span>
            </button>
          </div>
        )}

        {isLoading ? (
          <div className={styles.grid} role="status" aria-label="Loading patients">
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
                  className={styles.familyCard}
                >
                  <div className={styles.familyHeader}>
                    <div className={styles.familyHeaderLeft}>
                      <span className={styles.familyIcon} aria-hidden="true">
                        <Home size={17} />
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

                    <div className={styles.familyBadges}>
                      <span className={styles.slotMeter}>
                        <span className={styles.slotDots} aria-hidden="true">
                          {[0, 1, 2, 3].map((slotIdx) => (
                            <span
                              key={slotIdx}
                              className={
                                slotIdx < group.members.length
                                  ? styles.slotDotOn
                                  : styles.slotDotOff
                              }
                            />
                          ))}
                        </span>
                        <span>{group.members.length} / 4</span>
                      </span>

                      {group.hasPartial && (
                        <span className={`${styles.pill} ${styles.pillPartial}`}>
                          Partial Payment
                        </span>
                      )}

                      {group.familyDue > 0 ? (
                        <span className={`${styles.pill} ${styles.pillDue}`}>
                          Due: ₹{group.familyDue.toLocaleString('en-IN')}
                        </span>
                      ) : group.billCount > 0 ? (
                        <span className={`${styles.pill} ${styles.pillCleared}`}>
                          All Cleared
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
        ) : visibleList.length === 0 ? (
          <div className={styles.emptyBox}>
            <p className={styles.emptyTitle}>
              {filterMode === 'dues' && billsUnavailable
                ? 'Sign in required'
                : filterMode === 'dues' && partialOnly
                  ? 'No partial payments found'
                  : filterMode === 'dues'
                    ? 'No pending dues found'
                    : 'No matching patient profiles'}
            </p>
            <p>
              {filterMode === 'dues' && billsUnavailable
                ? 'Please sign in at /login to view patient billing balances.'
                : filterMode === 'dues' && partialOnly
                  ? 'Toggle off Partial to see all patients with unpaid balances.'
                  : filterMode === 'dues'
                    ? 'All active patient bills are fully settled.'
                    : 'Try searching by another name, UHID, or 10-digit mobile number.'}
            </p>
          </div>
        ) : viewMode === 'table' ? (
          <PatientsTable
            list={visibleList}
            billingByPatient={billingByPatient}
          />
        ) : (
          <div className={styles.grid}>
            {visibleList.map((patient) => (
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
