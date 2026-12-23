'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  AtSign,
  CalendarCheck,
  Check,
  Copy,
  Database,
  FileText,
  Loader2,
  Lock,
  MessageSquareText,
  Plus,
  ReceiptIndianRupee,
  RotateCcw,
  SendHorizontal,
  ShieldAlert,
  Stethoscope,
  UserRound,
  X,
} from 'lucide-react';
import useDebounce from '@/hooks/useDebounce';
import {
  askAssistant,
  getAssistantStatus,
  searchPatients,
} from '@/lib/api';
import styles from './assistant.module.css';

const MAX_ATTACHED_PATIENTS = 5;
const MENTION_PAGE_LIMIT = 5;

const STARTER_PROMPTS = [
  {
    title: 'Visit History & Doctors',
    desc: 'Summarize recent appointments, dates, and consulting doctors.',
    prompt: 'Summarize recent appointments and assigned doctors.',
    Icon: CalendarCheck,
  },
  {
    title: 'Billing & Pending Dues',
    desc: 'Check total billed amount, paid amount, and remaining balance.',
    prompt: 'Show total billed amount, amount paid, and pending dues in INR.',
    Icon: ReceiptIndianRupee,
  },
  {
    title: 'Allergies & Conditions',
    desc: 'Highlight recorded allergies, blood group, and chronic notes.',
    prompt: 'List recorded allergies, blood group, and chronic conditions.',
    Icon: ShieldAlert,
  },
  {
    title: 'Latest Chief Complaint',
    desc: 'Inspect the most recent complaint, token number, and status.',
    prompt: 'What was the latest visit complaint, token number, and status?',
    Icon: FileText,
  },
];

const SCOPED_MODELS = [
  { name: 'Patient', Icon: UserRound },
  { name: 'Appointment', Icon: CalendarCheck },
  { name: 'Bill', Icon: ReceiptIndianRupee },
  { name: 'Doctor', Icon: Stethoscope },
];

function getInitials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'PT'
  );
}

function extractActiveMention(text, cursorPos) {
  const beforeCursor = text.slice(0, cursorPos);
  const match = beforeCursor.match(/(?:^|\s)@([^\s@]*)$/);
  if (!match) return null;
  const query = match[1];
  const atIndex = beforeCursor.length - query.length - 1;
  return { query, atIndex, endIndex: cursorPos };
}

export default function AssistantPage() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [attachedPatients, setAttachedPatients] = useState([]);
  const [statusInfo, setStatusInfo] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // @mention dropdown + pagination state
  const [mentionState, setMentionState] = useState(null);
  const [mentionResults, setMentionResults] = useState([]);
  const [mentionLoading, setMentionLoading] = useState(false);
  const [mentionPage, setMentionPage] = useState(1);
  const [mentionPagination, setMentionPagination] = useState({
    total: 0,
    page: 1,
    limit: MENTION_PAGE_LIMIT,
    totalPages: 1,
  });
  const [activeOptionIdx, setActiveOptionIdx] = useState(0);

  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const debouncedMentionQuery = useDebounce(mentionState?.query ?? '', 350);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await getAssistantStatus();
        if (!cancelled) setStatusInfo(res);
      } catch {
        // Errors surface clearly on send
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Debounced paginated patient search triggered when @mention is open
  useEffect(() => {
    if (!mentionState) return undefined;

    let cancelled = false;
    (async () => {
      setMentionLoading(true);
      try {
        const res = await searchPatients(debouncedMentionQuery, {
          page: mentionPage,
          limit: MENTION_PAGE_LIMIT,
        });
        if (!cancelled) {
          const list = Array.isArray(res?.patients) ? res.patients : [];
          setMentionResults(list);
          setMentionPagination(
            res?.pagination || {
              total: list.length,
              page: mentionPage,
              limit: MENTION_PAGE_LIMIT,
              totalPages: 1,
            }
          );
          setActiveOptionIdx(0);
        }
      } catch {
        if (!cancelled) {
          setMentionResults([]);
          setMentionPagination({
            total: 0,
            page: 1,
            limit: MENTION_PAGE_LIMIT,
            totalPages: 1,
          });
        }
      } finally {
        if (!cancelled) {
          setMentionLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mentionState, debouncedMentionQuery, mentionPage]);

  function handleInputChange(e) {
    const nextValue = e.target.value;
    const cursorPos = e.target.selectionStart ?? nextValue.length;
    setInput(nextValue);

    const active = extractActiveMention(nextValue, cursorPos);
    if (active) {
      if (active.query !== mentionState?.query) {
        setMentionPage(1);
      }
      setMentionState(active);
    } else {
      setMentionState(null);
      setMentionResults([]);
      setMentionPage(1);
    }
  }

  function handleOpenMentionPicker() {
    if (mentionState) {
      setMentionState(null);
      setMentionResults([]);
      return;
    }

    const needsSpace = input.length > 0 && !/\s$/.test(input);
    const nextText = `${input}${needsSpace ? ' ' : ''}@`;
    const cursorPos = nextText.length;
    setInput(nextText);
    setMentionPage(1);
    setMentionState({ query: '', atIndex: cursorPos - 1, endIndex: cursorPos });

    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(cursorPos, cursorPos);
      }
    });
  }

  function handleSelectPatient(patient) {
    if (!patient?._id) return;

    setAttachedPatients((prev) => {
      if (prev.some((p) => p._id === patient._id)) return prev;
      if (prev.length >= MAX_ATTACHED_PATIENTS) return prev;
      return [...prev, patient];
    });

    if (mentionState) {
      const prefix = input.slice(0, mentionState.atIndex);
      const suffix = input.slice(mentionState.endIndex);
      const inserted = `@${patient.fullName} `;
      const updated = `${prefix}${inserted}${suffix}`;
      setInput(updated);

      const nextCursor = prefix.length + inserted.length;
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.setSelectionRange(nextCursor, nextCursor);
        }
      });
    } else {
      inputRef.current?.focus();
    }

    setMentionState(null);
    setMentionResults([]);
    setMentionPage(1);
  }

  function handleRemovePatient(patientId) {
    setAttachedPatients((prev) => prev.filter((p) => p._id !== patientId));
  }

  async function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    const currentPatients = [...attachedPatients];
    const patientIds = currentPatients.map((p) => p._id);

    const history = messages
      .filter((m) => m.role === 'user' || m.role === 'model')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsg = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      scopedPatients: currentPatients.map((p) => ({
        _id: p._id,
        fullName: p.fullName,
        uhid: p.uhid,
      })),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setMentionState(null);
    setMentionResults([]);
    setMentionPage(1);
    setSending(true);

    try {
      const res = await askAssistant({
        message: trimmed,
        patientIds,
        history,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: res.reply,
          modelUsed: res.modelUsed,
          fallbackAttempts: res.fallbackAttempts || 0,
          scopedPatients: res.scopedPatients || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text:
            err?.message ||
            'Unable to reach the AI assistant right now. Please try again.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    if (mentionState && mentionResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveOptionIdx((prev) => (prev + 1) % mentionResults.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveOptionIdx(
          (prev) => (prev - 1 + mentionResults.length) % mentionResults.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        handleSelectPatient(mentionResults[activeOptionIdx]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionState(null);
        setMentionResults([]);
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleUseStarter(promptText) {
    if (attachedPatients.length === 0) {
      const next = `@ ${promptText}`;
      setInput(next);
      setMentionPage(1);
      setMentionState({ query: '', atIndex: 0, endIndex: 1 });
      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.setSelectionRange(1, 1);
        }
      });
    } else {
      setInput(promptText);
      inputRef.current?.focus();
    }
  }

  async function handleCopyReply(id, text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1600);
    } catch {
      // Clipboard blocked
    }
  }

  function handleClearChat() {
    setMessages([]);
    setAttachedPatients([]);
    setInput('');
    setMentionState(null);
    setMentionResults([]);
    setMentionPage(1);
  }

  const sessionTitle =
    attachedPatients.length === 0
      ? 'Clinic AI Assistant'
      : attachedPatients.length === 1
      ? `Context: ${attachedPatients[0].fullName}`
      : `Context: ${attachedPatients[0].fullName} +${attachedPatients.length - 1}`;

  return (
    <div className={styles.workspace}>
      {/* Left Context Panel */}
      <aside className={styles.sidebar} aria-label="Assistant context panel">
        <div className={styles.sidebarBrand}>
          <span className={styles.brandIcon} aria-hidden="true">
            <MessageSquareText size={18} />
          </span>
          <div>
            <p className={styles.brandTitle}>CarePlus Assistant</p>
            <p className={styles.brandSub}>Scoped clinical lookup</p>
          </div>
        </div>

        {/* Active Patient Scope */}
        <div className={styles.sideSection}>
          <div className={styles.sideSectionHeader}>
            <span className={styles.sideSectionLabel}>Active Context</span>
            <span className={styles.scopeCountBadge}>
              {attachedPatients.length}/{MAX_ATTACHED_PATIENTS}
            </span>
          </div>

          {attachedPatients.length === 0 ? (
            <div className={styles.sideEmptyScope}>
              No patients attached yet. Type <strong>@</strong> in the input
              bar to scope records.
            </div>
          ) : (
            <div className={styles.sidePatientList}>
              {attachedPatients.map((patient) => (
                <div key={patient._id} className={styles.sidePatientCard}>
                  <div className={styles.sidePatientLeft}>
                    <span className={styles.miniAvatar} aria-hidden="true">
                      {getInitials(patient.fullName)}
                    </span>
                    <div className={styles.sidePatientMeta}>
                      <Link
                        href={`/patients/${patient._id}`}
                        className={styles.sidePatientName}
                      >
                        {patient.fullName}
                      </Link>
                      <span className={styles.sidePatientSub}>
                        {patient.uhid}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePatient(patient._id)}
                    aria-label={`Remove ${patient.fullName}`}
                    className={styles.sideRemoveBtn}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Read-Only Database Scope */}
        <div className={styles.sideSection}>
          <div className={styles.sideSectionHeader}>
            <span className={styles.sideSectionLabel}>Data Access</span>
            <Database size={13} color="#556866" aria-hidden="true" />
          </div>
          <div className={styles.modelScopeList}>
            {SCOPED_MODELS.map(({ name, Icon }) => (
              <div key={name} className={styles.modelScopeItem}>
                <span className={styles.modelScopeLeft}>
                  <Icon size={14} color="#006a6a" aria-hidden="true" />
                  <span>{name}</span>
                </span>
                <span className={styles.readTag}>READ</span>
              </div>
            ))}
          </div>
        </div>

        {/* Fallback Chain Status */}
        <div className={styles.sideSection}>
          <span className={styles.sideSectionLabel}>Engine</span>
          <div className={styles.fallbackCard}>
            <p className={styles.fallbackTitle}>Gemini Free-Tier Fallback</p>
            <p className={styles.fallbackText}>
              {statusInfo?.models?.length
                ? `${statusInfo.models.length} models configured with automatic fallback on rate limits.`
                : 'Automatic fallback across configured free-tier Gemini models.'}
            </p>
          </div>
        </div>

        <div className={styles.sidebarFooter}>
          <button
            type="button"
            onClick={handleClearChat}
            className={styles.newChatSideBtn}
          >
            <Plus size={15} aria-hidden="true" />
            <span>New Conversation</span>
          </button>
        </div>
      </aside>

      {/* Main Chat Canvas */}
      <section className={styles.canvas} aria-label="AI Assistant conversation">
        <header className={styles.canvasHeader}>
          <div className={styles.canvasHeaderLeft}>
            <h2 className={styles.canvasTitle}>{sessionTitle}</h2>
            <span className={styles.lockPill}>
              <Lock size={12} aria-hidden="true" />
              <span>Read-Only</span>
            </span>
          </div>

          <div className={styles.canvasHeaderRight}>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={handleClearChat}
                className={styles.ghostBtn}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </header>

        {statusInfo && statusInfo.configured === false && (
          <div className={styles.noticeBanner} role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>
              <strong>GEMINI_API_KEY</strong> is missing in{' '}
              <code>server/.env</code>. Add your key and restart the backend
              server to enable chat responses.
            </span>
          </div>
        )}

        {/* Scrollable Message Feed */}
        <div className={styles.feedScroll}>
          <div className={styles.feedInner}>
            {messages.length === 0 ? (
              <div className={styles.emptyHero}>
                <span className={styles.emptyMonogram} aria-hidden="true">
                  <MessageSquareText size={24} />
                </span>
                <h3 className={styles.emptyHeading}>
                  Ask about any patient record.
                </h3>
                <p className={styles.emptySub}>
                  Type <span className={styles.inlineKey}>@</span> to search and
                  attach a patient. The assistant strictly reads only the
                  mentioned patient&apos;s appointments, bills, and doctor
                  details—never the entire database.
                </p>

                <div className={styles.starterGrid}>
                  {STARTER_PROMPTS.map(({ title, desc, prompt, Icon }) => (
                    <button
                      key={title}
                      type="button"
                      onClick={() => handleUseStarter(prompt)}
                      className={styles.starterCard}
                    >
                      <span className={styles.starterIcon} aria-hidden="true">
                        <Icon size={17} />
                      </span>
                      <div>
                        <p className={styles.starterTitle}>{title}</p>
                        <p className={styles.starterDesc}>{desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className={styles.msgUserWrap}>
                      <div className={styles.msgUserBubble}>{msg.text}</div>
                      {msg.scopedPatients?.length > 0 && (
                        <div className={styles.msgScopeRow}>
                          {msg.scopedPatients.map((p) => (
                            <span key={p._id} className={styles.msgScopePill}>
                              @{p.fullName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                }

                if (msg.role === 'error') {
                  return (
                    <div key={msg.id} className={styles.msgBotWrap}>
                      <span className={styles.botMonogram} aria-hidden="true">
                        <AlertCircle size={16} />
                      </span>
                      <div className={styles.botBody}>
                        <div className={styles.botError} role="alert">
                          <span>{msg.text}</span>
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className={styles.msgBotWrap}>
                    <span className={styles.botMonogram} aria-hidden="true">
                      <MessageSquareText size={16} />
                    </span>
                    <div className={styles.botBody}>
                      <div className={styles.botContent}>{msg.text}</div>
                      <div className={styles.botFooter}>
                        <div className={styles.botMetaGroup}>
                          {msg.modelUsed && (
                            <span className={styles.modelPill}>
                              {msg.modelUsed}
                            </span>
                          )}
                          {msg.scopedPatients?.map((p) => (
                            <Link
                              key={p._id}
                              href={`/patients/${p._id}`}
                              className={styles.sourceChip}
                            >
                              <span>{p.fullName}</span>
                              <ArrowUpRight size={11} aria-hidden="true" />
                            </Link>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyReply(msg.id, msg.text)}
                          className={styles.copyBtn}
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check size={12} aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className={styles.msgBotWrap}>
                <span className={styles.botMonogram} aria-hidden="true">
                  <Loader2
                    size={16}
                    className={styles.spinner}
                    aria-hidden="true"
                  />
                </span>
                <div className={styles.thinkingCard}>
                  <span className={styles.thinkingLabel}>
                    Reading scoped records &amp; preparing response...
                  </span>
                  <div className={styles.shimmerLines} aria-hidden="true">
                    <div
                      className={`${styles.shimmerBar} ${styles.shimmerLong}`}
                    />
                    <div
                      className={`${styles.shimmerBar} ${styles.shimmerMid}`}
                    />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Anchored Command Composer */}
        <div className={styles.composerOuter}>
          <div className={styles.composerInner}>
            {/* Paginated @Mention Popover */}
            {mentionState && (
              <div
                className={styles.mentionPopover}
                role="listbox"
                aria-label="Search patients to mention"
              >
                <div className={styles.mentionHeader}>
                  <span>Attach Patient Context</span>
                  <span>↑↓ move • Enter select • Esc close</span>
                </div>

                <div className={styles.mentionList}>
                  {mentionLoading ? (
                    <div className={styles.mentionEmpty}>
                      Searching patients...
                    </div>
                  ) : mentionResults.length === 0 ? (
                    <div className={styles.mentionEmpty}>
                      No patients found for &ldquo;{debouncedMentionQuery}&rdquo;
                    </div>
                  ) : (
                    mentionResults.map((patient, idx) => (
                      <button
                        key={patient._id}
                        type="button"
                        role="option"
                        aria-selected={idx === activeOptionIdx}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectPatient(patient);
                        }}
                        className={`${styles.mentionOption} ${
                          idx === activeOptionIdx
                            ? styles.mentionOptionActive
                            : ''
                        }`}
                      >
                        <div className={styles.mentionOptionLeft}>
                          <span className={styles.miniAvatar} aria-hidden="true">
                            {getInitials(patient.fullName)}
                          </span>
                          <div>
                            <div className={styles.mentionName}>
                              {patient.fullName}
                            </div>
                            <div className={styles.mentionMeta}>
                              {patient.phone} • {patient.relation} •{' '}
                              {patient.age}
                              {patient.gender ? patient.gender[0] : ''}
                            </div>
                          </div>
                        </div>
                        <span className={styles.mentionUhid}>
                          {patient.uhid}
                        </span>
                      </button>
                    ))
                  )}
                </div>

                {mentionPagination.total > 0 && (
                  <div className={styles.mentionFooter}>
                    <span className={styles.mentionPageInfo}>
                      Page {mentionPagination.page} of{' '}
                      {mentionPagination.totalPages} • {mentionPagination.total}{' '}
                      patient{mentionPagination.total === 1 ? '' : 's'}
                    </span>
                    <div className={styles.mentionPageActions}>
                      <button
                        type="button"
                        disabled={mentionLoading || mentionPagination.page <= 1}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setMentionPage((prev) => Math.max(1, prev - 1));
                        }}
                        className={styles.mentionPageBtn}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        disabled={
                          mentionLoading ||
                          mentionPagination.page >= mentionPagination.totalPages
                        }
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setMentionPage((prev) =>
                            Math.min(mentionPagination.totalPages, prev + 1)
                          );
                        }}
                        className={styles.mentionPageBtn}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className={styles.composerBox}>
              {attachedPatients.length > 0 && (
                <div className={styles.attachedChipsRow}>
                  {attachedPatients.map((patient) => (
                    <span key={patient._id} className={styles.attachedChip}>
                      <UserRound size={12} aria-hidden="true" />
                      <span>{patient.fullName}</span>
                      <button
                        type="button"
                        onClick={() => handleRemovePatient(patient._id)}
                        aria-label={`Remove ${patient.fullName}`}
                        className={styles.chipRemoveBtn}
                      >
                        <X size={12} aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Type @ to attach a patient, then ask about appointments, bills, or doctors..."
                className={styles.textarea}
                disabled={sending}
                aria-label="Message clinic AI assistant"
              />

              <div className={styles.composerToolbar}>
                <div className={styles.toolbarLeft}>
                  <button
                    type="button"
                    onClick={handleOpenMentionPicker}
                    className={styles.mentionTriggerBtn}
                    disabled={sending}
                  >
                    <AtSign size={13} aria-hidden="true" />
                    <span>Mention Patient</span>
                  </button>
                  <span className={styles.toolbarHint}>
                    Ctrl+K focus • Enter send
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!input.trim() || sending}
                  className={styles.sendBtn}
                >
                  {sending ? (
                    <Loader2
                      size={14}
                      className={styles.spinner}
                      aria-hidden="true"
                    />
                  ) : (
                    <SendHorizontal size={14} aria-hidden="true" />
                  )}
                  <span>Send</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
