'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Search } from 'lucide-react';
import { searchPatients } from '@/lib/api';
import { PatientCardSkeleton } from '@/components/Skeleton';
import styles from './patients.module.css';

function formatIndianPhone(digits) {
  if (!digits || digits.length !== 10) return digits || '—';
  return `${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export default function PatientsPage() {
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await searchPatients('');
        if (!cancelled) {
          setPatients(res?.patients || []);
        }
      } catch {
        // Keep empty list if backend is offline
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await searchPatients(query);
      setPatients(res?.patients || []);
    } catch {
      setPatients([]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.headerCard}>
        <div className={styles.titleGroup}>
          <h2 className={styles.heading}>Patients Directory</h2>
          <p className={styles.subheading}>
            Search by patient name, UHID, or 10-digit mobile number to view
            clinical history and billing.
          </p>
        </div>

        <form className={styles.searchForm} onSubmit={handleSearch}>
          <div className={styles.searchBox}>
            <Search size={18} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, UHID, or mobile..."
              aria-label="Search patients"
              className={styles.searchInput}
            />
          </div>
          <button type="submit" className={styles.searchBtn}>
            Search
          </button>
        </form>
      </header>

      {isLoading ? (
        <div className={styles.grid} role="status" aria-label="Loading patients">
          <PatientCardSkeleton count={6} />
        </div>
      ) : patients.length === 0 ? (
        <div className={styles.emptyBox}>
          No matching patient profiles found.
        </div>
      ) : (
        <div className={styles.grid}>
          {patients.map((patient) => {
            const initial = (patient.fullName || 'P')[0].toUpperCase();
            const genderInitial = patient.gender
              ? patient.gender[0].toUpperCase()
              : '';
            const firstAlert =
              patient.allergies?.[0] || patient.chronicConditions?.[0];

            return (
              <article key={patient._id} className={styles.patientCard}>
                <div className={styles.cardTop}>
                  <div className={styles.avatar}>{initial}</div>
                  <div>
                    <h3 className={styles.name}>{patient.fullName}</h3>
                    <p className={styles.meta}>
                      {patient.relation} • {patient.age}
                      {genderInitial} • {patient.uhid}
                    </p>
                  </div>
                </div>

                <div className={styles.badgesRow}>
                  <span className={styles.phonePill}>
                    +91 {formatIndianPhone(patient.phone)}
                  </span>
                  {firstAlert ? (
                    <span className={styles.alertPill}>
                      <AlertTriangle size={12} aria-hidden="true" />
                      <span>{firstAlert}</span>
                    </span>
                  ) : null}
                </div>

                <div className={styles.cardFooter}>
                  <Link
                    href={`/patients/${patient._id}`}
                    className={styles.historyLink}
                  >
                    <span>Clinical History &amp; Billing</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
