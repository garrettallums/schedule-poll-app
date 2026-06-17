import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from './supabaseClient.js';

function uid(len = 8) {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

function toDateStr(year, month, day) {
  const mm = String(month + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function formatDateLabel(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function getMonthGrid(year, month) {
  const firstOfMonth = new Date(year, month, 1);
  const startWeekday = firstOfMonth.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, dateStr: toDateStr(year, month, d) });
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function todayStr() {
  const now = new Date();
  return toDateStr(now.getFullYear(), now.getMonth(), now.getDate());
}

function MiniCalendar({ year, month, selected, onToggle, onPrevMonth, onNextMonth, disablePast, highlightCounts, maxCount, candidateDates }) {
  const weeks = getMonthGrid(year, month);
  const today = todayStr();
  return (
    <div style={{ maxWidth: 320 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <button onClick={onPrevMonth} aria-label="Previous month">‹</button>
        <span style={{ fontSize: 14, fontWeight: 500 }}>{MONTH_NAMES[month]} {year}</span>
        <button onClick={onNextMonth} aria-label="Next month">›</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 4 }}>
        {WEEKDAY_LABELS.map(w => (
          <div key={w} style={{ textAlign: 'center', fontSize: 11, color: 'var(--text-tertiary)', padding: '2px 0' }}>{w}</div>
        ))}
      </div>
      {weeks.map((week, wi) => (
        <div key={wi} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginBottom: 4 }}>
          {week.map((cell, ci) => {
            if (!cell) return <div key={ci} />;
            const isCandidate = !candidateDates || candidateDates.includes(cell.dateStr);
            const isPast = disablePast && cell.dateStr < today;
            const isDisabled = isPast || !isCandidate;
            const isSelected = selected.includes(cell.dateStr);
            const isToday = cell.dateStr === today;
            const count = highlightCounts ? (highlightCounts[cell.dateStr] || 0) : null;
            let bg = 'var(--bg)';
            let color = 'var(--text-primary)';
            let border = '0.5px solid var(--border)';
            if (isSelected) {
              bg = 'var(--success-bg)';
              color = 'var(--success-text)';
              border = '0.5px solid var(--success-border)';
            } else if (candidateDates && isCandidate && !isPast) {
              border = '0.5px solid var(--info-border)';
            } else if (isDisabled) {
              color = 'var(--text-tertiary)';
            }
            return (
              <button
                key={ci}
                onClick={() => !isDisabled && onToggle(cell.dateStr)}
                disabled={isDisabled}
                aria-pressed={isSelected}
                style={{
                  aspectRatio: '1', padding: 0, display: 'flex', flexDirection: 'column',
                  alignItems: 'center', justifyContent: 'center', fontSize: 13,
                  background: bg, color, border,
                  borderRadius: 'var(--radius-md)',
                  opacity: isDisabled ? (candidateDates ? 0.35 : 0.4) : 1,
                  cursor: isDisabled ? 'default' : 'pointer',
                  outline: isToday ? '1px solid var(--info-text)' : 'none',
                  position: 'relative',
                }}
              >
                <span>{cell.day}</span>
                {highlightCounts && count > 0 && (
                  <span style={{ fontSize: 9, marginTop: 1, color: count === maxCount ? 'var(--success-text)' : 'var(--text-tertiary)', fontWeight: count === maxCount ? 500 : 400 }}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function getPollIdFromUrl() {
  const path = window.location.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  return path || null;
}

export default function App() {
  const [view, setView] = useState('loading');
  const [pollId, setPollId] = useState(null);
  const [isOwner, setIsOwner] = useState(false);
  const [poll, setPoll] = useState(null);
  const [error, setError] = useState('');
  const [copyState, setCopyState] = useState('idle');

  const [title, setTitle] = useState('');
  const now = new Date();
  const [createYear, setCreateYear] = useState(now.getFullYear());
  const [createMonth, setCreateMonth] = useState(now.getMonth());
  const [selectedDates, setSelectedDates] = useState([]);
  const [joinCode, setJoinCode] = useState('');

  const [name, setName] = useState('');
  const [myDates, setMyDates] = useState([]);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [voteYear, setVoteYear] = useState(now.getFullYear());
  const [voteMonth, setVoteMonth] = useState(now.getMonth());
  const [resultsMonth, setResultsMonth] = useState(null);

  useEffect(() => {
    const idFromUrl = getPollIdFromUrl();
    if (idFromUrl) {
      const ownerFlag = localStorage.getItem(`owner:${idFromUrl}`) === 'true';
      openPoll(idFromUrl, ownerFlag);
    } else {
      setView('landing');
    }
  }, []);

  const loadPoll = useCallback(async (id) => {
    const { data, error: dbError } = await supabase.from('polls').select('*').eq('id', id).single();
    if (dbError || !data) return null;
    return { title: data.title, dates: data.dates, responses: data.responses || {} };
  }, []);

  async function openPoll(id, owner) {
    const data = await loadPoll(id);
    if (!data) {
      setError('That poll code was not found. Double check the link and try again.');
      setView('landing');
      return;
    }
    setPoll(data);
    setPollId(id);
    setIsOwner(!!owner);
    setError('');
    if (data.dates && data.dates.length > 0) {
      const [y, m] = data.dates[0].split('-').map(Number);
      setVoteYear(y);
      setVoteMonth(m - 1);
      setResultsMonth({ year: y, month: m - 1 });
    }
    window.history.replaceState(null, '', `/${id}`);
    setView('poll');
  }

  function toggleCreateDate(dateStr) {
    setSelectedDates(d => d.includes(dateStr) ? d.filter(x => x !== dateStr) : [...d, dateStr].sort());
  }

  function toggleMyDate(dateStr) {
    setMyDates(d => d.includes(dateStr) ? d.filter(x => x !== dateStr) : [...d, dateStr].sort());
  }

  async function createPoll() {
    if (!title.trim() || selectedDates.length === 0) {
      setError('Add a title and select at least one date.');
      return;
    }
    const id = uid(8);
    const { error: dbError } = await supabase.from('polls').insert({
      id,
      title: title.trim(),
      dates: [...selectedDates].sort(),
      responses: {},
    });
    if (dbError) {
      setError('Could not save the poll. Try again.');
      return;
    }
    localStorage.setItem(`owner:${id}`, 'true');
    await openPoll(id, true);
  }

  async function submitResponse() {
    if (!name.trim()) {
      setError('Enter your name so others know whose answers these are.');
      return;
    }
    const fresh = await loadPoll(pollId);
    if (!fresh) {
      setError('This poll could not be found anymore.');
      return;
    }
    const responses = { ...fresh.responses, [name.trim()]: [...myDates].sort() };
    const { error: dbError } = await supabase.from('polls').update({ responses }).eq('id', pollId);
    if (dbError) {
      setError('Could not save your response. Try again.');
      return;
    }
    setPoll({ ...fresh, responses });
    setHasSubmitted(true);
    setError('');
  }

  async function refreshPoll() {
    const fresh = await loadPoll(pollId);
    if (fresh) setPoll(fresh);
  }

  async function removeResponse(respName) {
    const fresh = await loadPoll(pollId);
    if (!fresh) return;
    const responses = { ...fresh.responses };
    delete responses[respName];
    const { error: dbError } = await supabase.from('polls').update({ responses }).eq('id', pollId);
    if (!dbError) setPoll({ ...fresh, responses });
  }

  function leavePoll() {
    setPoll(null);
    setPollId(null);
    setIsOwner(false);
    setTitle('');
    setSelectedDates([]);
    setName('');
    setMyDates([]);
    setHasSubmitted(false);
    setError('');
    window.history.replaceState(null, '', '/');
    setView('landing');
  }

  function copyLink() {
    if (!pollId) return;
    const url = `${window.location.origin}/${pollId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 1500);
    }).catch(() => {});
  }

  if (view === 'loading') {
    return <div style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14 }}>Loading…</div>;
  }

  if (view === 'landing') {
    return (
      <div style={{ maxWidth: 480 }}>
        <h2 style={{ marginBottom: 4 }}>Find a time</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 0, marginBottom: '1.5rem' }}>
          Create a new scheduling poll, or open a link someone shared with you.
        </p>
        {error && (
          <div style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)', fontSize: 13, padding: '8px 12px', borderRadius: 'var(--radius-md)', marginBottom: 16 }}>{error}</div>
        )}
        <button onClick={() => { setError(''); setView('create'); }} style={{ width: '100%', marginBottom: 24, fontWeight: 500 }}>
          Create a new poll
        </button>
        <div style={{ borderTop: '0.5px solid var(--border)', paddingTop: 20 }}>
          <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>Have a poll code?</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input type="text" placeholder="e.g. k3p9xr2q" value={joinCode} onChange={e => setJoinCode(e.target.value.trim().toLowerCase())} style={{ flex: 1 }} />
            <button onClick={() => joinCode && openPoll(joinCode, false)} disabled={!joinCode}>Open</button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'create') {
    return (
      <div style={{ maxWidth: 520 }}>
        <h2 style={{ marginBottom: 4 }}>New scheduling poll</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 0, marginBottom: '1.5rem' }}>
          Pick the dates you're considering. Anyone with the link can mark which ones work for them.
        </p>
        {error && (
          <div style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)', fontSize: 13, padding: '8px 12px', borderRadius: 'var(--radius-md)', marginBottom: 16 }}>{error}</div>
        )}
        <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Poll title</label>
        <input type="text" placeholder="e.g. Team retro, Caladria session 12" value={title} onChange={e => setTitle(e.target.value)} style={{ width: '100%', marginBottom: 20 }} />
        <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>Tap dates to add them as options</label>
        <MiniCalendar
          year={createYear} month={createMonth} selected={selectedDates} onToggle={toggleCreateDate} disablePast={true}
          onPrevMonth={() => { if (createMonth === 0) { setCreateMonth(11); setCreateYear(y => y - 1); } else setCreateMonth(m => m - 1); }}
          onNextMonth={() => { if (createMonth === 11) { setCreateMonth(0); setCreateYear(y => y + 1); } else setCreateMonth(m => m + 1); }}
        />
        <div style={{ margin: '16px 0 24px' }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>
            {selectedDates.length === 0 ? 'No dates selected yet' : `${selectedDates.length} date${selectedDates.length > 1 ? 's' : ''} selected`}
          </span>
          {selectedDates.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {selectedDates.map(d => (
                <span key={d} style={{ fontSize: 12, background: 'var(--success-bg)', color: 'var(--success-text)', padding: '3px 10px', borderRadius: 'var(--radius-md)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  {formatDateLabel(d)}
                  <button onClick={() => toggleCreateDate(d)} aria-label={`Remove ${formatDateLabel(d)}`} style={{ border: 'none', background: 'none', padding: 0 }}>×</button>
                </span>
              ))}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => { setError(''); setView('landing'); }}>Back</button>
          <button onClick={createPoll} style={{ flex: 1, fontWeight: 500 }}>Create poll</button>
        </div>
      </div>
    );
  }

  if (view === 'poll' && poll) {
    const respondentNames = Object.keys(poll.responses || {});
    const totalRespondents = respondentNames.length;
    const dateCounts = {};
    poll.dates.forEach(d => { dateCounts[d] = respondentNames.filter(rn => (poll.responses[rn] || []).includes(d)).length; });
    const maxCount = totalRespondents > 0 ? Math.max(0, ...Object.values(dateCounts)) : 0;
    const firstDate = poll.dates[0] ? poll.dates[0].split('-').map(Number) : [now.getFullYear(), now.getMonth() + 1];
    const resultsMonthInfo = resultsMonth || { year: firstDate[0], month: firstDate[1] - 1 };

    return (
      <div style={{ maxWidth: 640 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4, gap: 12 }}>
          <h2 style={{ margin: 0 }}>{poll.title}</h2>
          <button onClick={leavePoll} style={{ fontSize: 13, flexShrink: 0 }}>Leave</button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <button onClick={copyLink} style={{ fontSize: 12, padding: '4px 10px' }}>
            {copyState === 'copied' ? 'Link copied' : 'Copy link to share'}
          </button>
          {isOwner && (
            <span style={{ fontSize: 12, color: 'var(--info-text)', background: 'var(--info-bg)', padding: '3px 10px', borderRadius: 'var(--radius-md)' }}>You created this poll</span>
          )}
        </div>
        {error && (
          <div style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)', fontSize: 13, padding: '8px 12px', borderRadius: 'var(--radius-md)', marginBottom: 16 }}>{error}</div>
        )}
        {!hasSubmitted && !respondentNames.includes(name.trim()) && (
          <div style={{ background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)', padding: '1rem 1.25rem', marginBottom: 24 }}>
            <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Your name</label>
            <input type="text" placeholder="So others know it's you" value={name} onChange={e => setName(e.target.value)} style={{ width: '100%', marginBottom: 16, maxWidth: 280 }} />
            <label style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'block', marginBottom: 8 }}>Tap the dates you can make it</label>
            <MiniCalendar
              year={voteYear} month={voteMonth} selected={myDates} onToggle={toggleMyDate} candidateDates={poll.dates}
              onPrevMonth={() => { if (voteMonth === 0) { setVoteMonth(11); setVoteYear(y => y - 1); } else setVoteMonth(m => m - 1); }}
              onNextMonth={() => { if (voteMonth === 11) { setVoteMonth(0); setVoteYear(y => y + 1); } else setVoteMonth(m => m + 1); }}
            />
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)', margin: '10px 0 16px' }}>
              Dates outlined in blue are the ones being considered. Tap to mark yourself available; tap again to unmark.
            </p>
            <button onClick={submitResponse} style={{ fontWeight: 500 }}>Submit availability</button>
          </div>
        )}
        {(hasSubmitted || respondentNames.includes(name.trim())) && !isOwner && (
          <div style={{ fontSize: 13, color: 'var(--success-text)', marginBottom: 20 }}>Your availability has been saved.</div>
        )}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
          <h3 style={{ margin: 0 }}>Results</h3>
          <button onClick={refreshPoll} style={{ fontSize: 12, padding: '4px 10px' }}>Refresh</button>
        </div>
        {totalRespondents === 0 ? (
          <p style={{ fontSize: 14, color: 'var(--text-secondary)' }}>No responses yet. Share the link above to start collecting availability.</p>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap', marginBottom: 20 }}>
              <MiniCalendar
                year={resultsMonthInfo.year} month={resultsMonthInfo.month} selected={[]} onToggle={() => {}}
                candidateDates={poll.dates} highlightCounts={dateCounts} maxCount={maxCount}
                onPrevMonth={() => { if (resultsMonthInfo.month === 0) setResultsMonth({ year: resultsMonthInfo.year - 1, month: 11 }); else setResultsMonth({ year: resultsMonthInfo.year, month: resultsMonthInfo.month - 1 }); }}
                onNextMonth={() => { if (resultsMonthInfo.month === 11) setResultsMonth({ year: resultsMonthInfo.year + 1, month: 0 }); else setResultsMonth({ year: resultsMonthInfo.year, month: resultsMonthInfo.month + 1 }); }}
              />
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {poll.dates.map(d => {
                    const count = dateCounts[d] || 0;
                    const isBest = count > 0 && count === maxCount;
                    return (
                      <div key={d} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 10px', borderRadius: 'var(--radius-md)', background: isBest ? 'var(--success-bg)' : 'var(--bg-secondary)' }}>
                        <span style={{ fontSize: 13, color: isBest ? 'var(--success-text)' : 'var(--text-primary)' }}>{formatDateLabel(d)}</span>
                        <span style={{ fontSize: 13, fontWeight: 500, color: isBest ? 'var(--success-text)' : 'var(--text-secondary)' }}>{count}/{totalRespondents}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {respondentNames.map(rn => (
                <div key={rn} style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13 }}>
                  <span style={{ fontWeight: 500, minWidth: 90 }}>{rn}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {(poll.responses[rn] || []).length === 0 ? 'No dates marked' : poll.responses[rn].map(formatDateLabel).join(', ')}
                  </span>
                  {isOwner && (
                    <button onClick={() => removeResponse(rn)} aria-label={`Remove ${rn}'s response`} style={{ padding: '0 4px', fontSize: 11, border: 'none', background: 'none', marginLeft: 'auto' }}>×</button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 20 }}>
          Anyone with this link can view and respond to this poll. Share it only with people you want included.
        </p>
      </div>
    );
  }

  return null;
}
