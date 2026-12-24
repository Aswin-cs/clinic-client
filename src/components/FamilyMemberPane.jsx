'use client';

import { useState } from 'react';
import { AlertCircle, Check, Droplet, X } from 'lucide-react';
import { createPatient } from '@/lib/api';
import styles from '@/app/(desk)/booking/booking.module.css';

const GENDERS = ['Male', 'Female', 'Other'];
const RELATIONS = ['Self', 'Spouse', 'Child', 'Parent'];
const ABO_GROUPS = ['A', 'B', 'AB', 'O'];
const RH_FACTORS = ['+', '-'];
const MEDICAL_ALERT_PRESETS = [
  { label: 'Diabetes', kind: 'chronic' },
  { label: 'Hypertension', kind: 'chronic' },
  { label: 'Penicillin Allergy', kind: 'allergy' },
  { label: 'Asthma', kind: 'chronic' },
];

export default function FamilyMemberPane({
  phone,
  slotNumber,
  maxSlots = 4,
  onClose,
  onSaved,
}) {
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Female');
  const [relation, setRelation] = useState('Parent');
  const [aboGroup, setAboGroup] = useState('');
  const [rhFactor, setRhFactor] = useState('+');
  const [selectedAlerts, setSelectedAlerts] = useState([]);
  const [allergiesInput, setAllergiesInput] = useState('');
  const [customAlert, setCustomAlert] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const bloodGroup = aboGroup ? `${aboGroup}${rhFactor}` : '';

  const toggleAlert = (label) => {
    setSelectedAlerts((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = fullName.trim();
    const numericAge = Number(age);

    if (!trimmedName) {
      setError('Patient full name is required.');
      return;
    }
    if (!age || Number.isNaN(numericAge) || numericAge < 0 || numericAge > 130) {
      setError('Please enter a valid age between 0 and 130.');
      return;
    }

    const allergies = [];
    const chronicConditions = [];

    for (const label of selectedAlerts) {
      const preset = MEDICAL_ALERT_PRESETS.find((p) => p.label === label);
      if (preset?.kind === 'allergy' || /allergy/i.test(label)) {
        allergies.push(label);
      } else {
        chronicConditions.push(label);
      }
    }

    const extraAllergies = allergiesInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    for (const item of extraAllergies) {
      if (!allergies.includes(item)) {
        allergies.push(item);
      }
    }

    const extraItems = customAlert
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    for (const item of extraItems) {
      if (/allergy/i.test(item)) {
        if (!allergies.includes(item)) {
          allergies.push(item);
        }
      } else {
        chronicConditions.push(item);
      }
    }

    setIsSaving(true);
    try {
      const data = await createPatient({
        phone,
        fullName: trimmedName,
        age: numericAge,
        gender,
        relation,
        bloodGroup,
        allergies,
        chronicConditions,
      });

      if (onSaved && data?.patient) {
        onSaved(data.patient);
      }
    } catch (err) {
      setError(err.message || 'Unable to save family member profile.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <aside aria-labelledby="supporting-pane-title" className={styles.supportingCol}>
      <article className={styles.supportingCard}>
        <header className={styles.supportingHeader}>
          <div className={styles.supportingTitleRow}>
            <h2 id="supporting-pane-title" className={styles.cardHeading}>
              New Family Profile
            </h2>
            <span className={styles.slotBadge}>
              Slot {slotNumber} / {maxSlots}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close supporting pane"
            className={styles.iconButton}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className={styles.supportingForm} onSubmit={handleSubmit} noValidate>
          {/* Floating Label: Patient Full Name */}
          <div className={styles.floatingField}>
            <label htmlFor="patient-full-name" className={styles.floatingLabel}>
              Patient Full Name
            </label>
            <input
              id="patient-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter patient full name"
              className={styles.textInput}
              required
            />
          </div>

          {/* Age + Gender Segmented Button Group */}
          <div className={styles.ageGenderRow}>
            <div className={`${styles.floatingField} ${styles.ageCol}`}>
              <label htmlFor="patient-age" className={styles.floatingLabel}>
                Age
              </label>
              <input
                id="patient-age"
                type="number"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                min="0"
                max="130"
                inputMode="numeric"
                placeholder="32"
                className={`${styles.textInput} ${styles.tabular}`}
                required
              />
            </div>

            <div className={styles.genderCol}>
              <div
                role="group"
                aria-label="Gender"
                className={styles.segmentedGroup}
              >
                {GENDERS.map((g, idx) => {
                  const active = gender === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setGender(g)}
                      className={`${styles.segmentBtn} ${
                        active ? styles.segmentBtnActive : styles.segmentBtnIdle
                      } ${idx < GENDERS.length - 1 ? styles.segmentDivider : ''}`}
                    >
                      {active ? (
                        <Check size={16} aria-hidden="true" />
                      ) : null}
                      <span>{g}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Relation M3 Filter Chips */}
          <div className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Relation</span>
            <div className={styles.chipRow} role="group" aria-label="Relation">
              {RELATIONS.map((rel) => {
                const active = relation === rel;
                return (
                  <button
                    key={rel}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setRelation(rel)}
                    className={`${styles.filterChip} ${
                      active ? styles.filterChipActive : styles.filterChipIdle
                    }`}
                  >
                    {active ? (
                      <Check size={16} aria-hidden="true" />
                    ) : null}
                    <span>{rel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Single-Row Blood Group (ABO + Rh) Toggle */}
          <div className={styles.fieldGroup}>
            <div className={styles.bloodGroupHeader}>
              <span className={styles.bloodGroupTitle}>
                <Droplet size={14} className={styles.bloodDropIcon} aria-hidden="true" />
                <span>Blood Group</span>
              </span>
              {bloodGroup ? (
                <div className={styles.bloodSelectedRow}>
                  <span className={styles.bloodValueBadge}>{bloodGroup}</span>
                  <button
                    type="button"
                    onClick={() => setAboGroup('')}
                    className={styles.bloodClearBtn}
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <span className={styles.medicalHint}>Optional</span>
              )}
            </div>

            <div className={styles.bloodCompactRow}>
              <div
                role="radiogroup"
                aria-label="ABO blood group"
                className={styles.aboSegment}
              >
                {ABO_GROUPS.map((grp) => {
                  const active = aboGroup === grp;
                  return (
                    <button
                      key={grp}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        setAboGroup((prev) => (prev === grp ? '' : grp))
                      }
                      className={`${styles.bloodSegBtn} ${
                        active ? styles.bloodSegBtnActive : ''
                      }`}
                    >
                      {grp}
                    </button>
                  );
                })}
              </div>

              <div
                role="radiogroup"
                aria-label="Rh factor"
                className={styles.rhSegment}
              >
                {RH_FACTORS.map((rh) => {
                  const active = Boolean(aboGroup) && rhFactor === rh;
                  return (
                    <button
                      key={rh}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setRhFactor(rh)}
                      className={`${styles.bloodSegBtn} ${
                        active ? styles.bloodSegRhActive : ''
                      }`}
                      title={rh === '+' ? 'Positive (+)' : 'Negative (-)'}
                    >
                      {rh === '+' ? '+' : '−'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Medical Alerts Section */}
          <div className={styles.medicalBox}>
            <div className={styles.medicalHeader}>
              <span className={styles.medicalTitle}>
                Medical Alerts &amp; Conditions
              </span>
              <span className={styles.medicalHint}>Tap to toggle</span>
            </div>

            <div
              className={styles.chipRow}
              role="group"
              aria-label="Common clinic medical alerts"
            >
              {MEDICAL_ALERT_PRESETS.map((preset) => {
                const active = selectedAlerts.includes(preset.label);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleAlert(preset.label)}
                    className={`${styles.alertToggleChip} ${
                      active
                        ? styles.alertToggleChipActive
                        : styles.alertToggleChipIdle
                    }`}
                  >
                    {active ? (
                      <Check size={14} aria-hidden="true" />
                    ) : null}
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className={styles.customAlertWrap}>
              <label htmlFor="patient-allergies-input" className={styles.fieldLabel}>
                Allergies (comma-separated)
              </label>
              <input
                id="patient-allergies-input"
                type="text"
                value={allergiesInput}
                onChange={(e) => setAllergiesInput(e.target.value)}
                placeholder="e.g. Penicillin, Dust, Peanuts"
                className={styles.customAlertInput}
              />
            </div>

            <div className={styles.customAlertWrap}>
              <label htmlFor="custom-allergy-input" className={styles.fieldLabel}>
                Chronic Conditions (comma-separated)
              </label>
              <input
                id="custom-allergy-input"
                type="text"
                value={customAlert}
                onChange={(e) => setCustomAlert(e.target.value)}
                placeholder="e.g. Diabetes, Hypertension, Asthma"
                className={styles.customAlertInput}
              />
            </div>
          </div>

          {error ? (
            <div role="alert" className={styles.inlineError}>
              <AlertCircle
                size={18}
                className={styles.inlineErrorIcon}
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          ) : null}

          <footer className={styles.supportingFooter}>
            <button
              type="button"
              onClick={onClose}
              className={styles.textButton}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className={styles.primaryButton}
            >
              {isSaving ? 'Saving...' : 'Save & Select Member'}
            </button>
          </footer>
        </form>
      </article>
    </aside>
  );
}
