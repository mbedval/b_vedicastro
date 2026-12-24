import { useMemo, useState } from 'react';
import { BellPlus, CalendarHeart, History } from 'lucide-react';
import { buildRemedyIcsContent } from '../astro/remedySchedule';
import type { ScheduledRemedyDay } from '../astro/remedySchedule';

type ScheduleFilter = 'key' | 'all' | 'dosha';

interface RemedyScheduleCardProps {
  schedule: ScheduledRemedyDay[];
  personName: string;
  timeframeLabel: string;
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  onOpenTithiLookup?: (dateStr?: string) => void;
  todayRefStr?: string;
}

function getLocalTodayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function downloadIcs(day: ScheduledRemedyDay, personName: string) {
  const content = buildRemedyIcsContent(day, personName);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vedic-remedy-${day.dateStr}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function RemedyScheduleCard({
  schedule,
  personName,
  timeframeLabel,
  selectedDate,
  onSelectDate,
  onOpenTithiLookup,
  todayRefStr,
}: RemedyScheduleCardProps) {
  const [filter, setFilter] = useState<ScheduleFilter>('key');
  const [doshaFilter, setDoshaFilter] = useState<string>('all');

  const todayStr = todayRefStr ?? getLocalTodayStr();

  // Keep only today and future dates in the "Upcoming" reminders section
  const upcomingSchedule = useMemo(
    () => schedule.filter((day) => day.dateStr >= todayStr),
    [schedule, todayStr]
  );
  const pastHiddenCount = schedule.length - upcomingSchedule.length;

  const uniqueDoshas = useMemo(() => {
    const map = new Map<string, string>();
    for (const day of upcomingSchedule) {
      for (const it of day.items) {
        if (it.source === 'dosha' && it.doshaId) {
          map.set(it.doshaId, it.doshaName);
        }
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [upcomingSchedule]);

  const keyCount = upcomingSchedule.filter((d) => d.isKeyTithi).length;
  const doshaCount = upcomingSchedule.filter((d) => d.hasDoshaRemedy).length;

  const filtered = useMemo(() => {
    return upcomingSchedule.filter((day) => {
      if (doshaFilter !== 'all') {
        return day.items.some((i) => i.doshaId === doshaFilter);
      }
      if (filter === 'key') return day.isKeyTithi;
      if (filter === 'dosha') return day.hasDoshaRemedy;
      return true;
    });
  }, [upcomingSchedule, filter, doshaFilter]);

  return (
    <div className="table-card remedy-schedule-card">
      <div className="table-header-row">
        <div>
          <h3 className="section-title">
            <CalendarHeart size={18} style={{ verticalAlign: 'middle', marginRight: 6, color: '#9a3412' }} />
            Upcoming Tithis &amp; Remedy Schedule ({timeframeLabel})
          </h3>
          <p className="section-subtitle">
            Only today &amp; upcoming reminders are listed here (past events removed).
          </p>
        </div>

        <div className="remedy-head-actions no-print">
          {onOpenTithiLookup && (
            <button
              type="button"
              className="secondary-btn tithi-history-link"
              onClick={() => onOpenTithiLookup(selectedDate < todayStr ? selectedDate : undefined)}
            >
              <History size={14} />
              Tithi Lookup
            </button>
          )}
          <div className="navatara-filter-pills" role="tablist" aria-label="Filter remedy schedule">
            <button
              type="button"
              role="tab"
              aria-selected={doshaFilter === 'all' && filter === 'key'}
              className={`filter-pill filter-good${doshaFilter === 'all' && filter === 'key' ? ' is-active' : ''}`}
              onClick={() => {
                setDoshaFilter('all');
                setFilter('key');
              }}
            >
              Key Tithis ({keyCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={doshaFilter === 'all' && filter === 'dosha'}
              className={`filter-pill filter-caution${doshaFilter === 'all' && filter === 'dosha' ? ' is-active' : ''}`}
              onClick={() => {
                setDoshaFilter('all');
                setFilter('dosha');
              }}
            >
              My Doshas ({doshaCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={doshaFilter === 'all' && filter === 'all'}
              className={`filter-pill filter-all${doshaFilter === 'all' && filter === 'all' ? ' is-active' : ''}`}
              onClick={() => {
                setDoshaFilter('all');
                setFilter('all');
              }}
            >
              All Days ({upcomingSchedule.length})
            </button>
          </div>
        </div>
      </div>

      {/* Note about hidden past dates + link to Historical Tithi Lookup */}
      {pastHiddenCount > 0 && (
        <div className="remedy-past-notice no-print">
          <span>
            {pastHiddenCount} past date{pastHiddenCount === 1 ? ' was' : 's were'} hidden from upcoming reminders
            (before <strong className="mono">{todayStr}</strong>).
          </span>
          {onOpenTithiLookup && (
            <button
              type="button"
              className="link-button-inline"
              onClick={() => onOpenTithiLookup(selectedDate < todayStr ? selectedDate : schedule[0]?.dateStr)}
            >
              <History size={12} /> View historical dates in Tithi Lookup →
            </button>
          )}
        </div>
      )}

      {/* Personalized Dosha-specific Quick Chips */}
      {uniqueDoshas.length > 0 && (
        <div className="remedy-dosha-chips no-print">
          <span className="remedy-chips-label">Filter by your dosha:</span>
          {uniqueDoshas.map((d) => {
            const active = doshaFilter === d.id;
            return (
              <button
                key={d.id}
                type="button"
                className={`filter-pill filter-mixed${active ? ' is-active' : ''}`}
                onClick={() => setDoshaFilter(active ? 'all' : d.id)}
              >
                {d.name}
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="muted-cell">
          No upcoming sacred tithi or remedy days in this window. Try stepping to the next month/week
          {onOpenTithiLookup ? (
            <>
              {' '}or open{' '}
              <button
                type="button"
                className="link-button-inline"
                onClick={() => onOpenTithiLookup(selectedDate)}
              >
                Tithi Lookup
              </button>{' '}
              for past dates.
            </>
          ) : (
            '.'
          )}
        </p>
      ) : (
        <div className="table-scroll">
          <table className="planet-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Tithi &amp; Nakshatra</th>
                <th>Best Muhurta (Abhijit)</th>
                <th>Avoid (Rahu Kaal)</th>
                <th>Suggested Remedy / Practice</th>
                <th className="no-print center-col">Remind</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((day) => {
                const isSelected = day.dateStr === selectedDate;
                const displayItems =
                  doshaFilter !== 'all'
                    ? day.items.filter((i) => i.doshaId === doshaFilter)
                    : filter === 'key'
                    ? day.items
                    : filter === 'dosha'
                    ? day.items.filter((i) => i.source === 'dosha')
                    : day.items;

                return (
                  <tr
                    key={day.dateStr}
                    className={`planet-row clickable-row${isSelected ? ' is-highlighted' : ''}`}
                    onClick={() => onSelectDate(day.dateStr)}
                  >
                    <td>
                      <div className="mono"><strong>{day.dateStr}</strong></div>
                      <div className="graha-sanskrit">{day.weekdayName}</div>
                    </td>
                    <td>
                      <div className="sign-name">{day.paksha} {day.tithiName}</div>
                      <div className="sign-sanskrit">{day.moonNakshatraName}</div>
                      {day.badges.length > 0 && (
                        <div className="remedy-day-badges">
                          {day.badges.map((b) => (
                            <span
                              key={b}
                              className={`pada-chip${b === 'Amavasya' || b === 'Janma Star' ? ' tara-active-chip' : ''}`}
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="mono" style={{ color: '#166534', fontWeight: 600 }}>
                      {day.abhijitWindow}
                    </td>
                    <td className="mono" style={{ color: '#991b1b' }}>
                      {day.rahuKaalWindow}
                    </td>
                    <td className="reason-cell">
                      <div className="remedy-row-items">
                        {displayItems.map((it) => (
                          <div key={it.id} className="remedy-row-item">
                            <span
                              className={`badge ${
                                it.state === 'active'
                                  ? 'badge-debilitated'
                                  : it.state === 'partial'
                                  ? 'badge-own'
                                  : 'badge-exalted'
                              }`}
                            >
                              {it.doshaName}
                            </span>{' '}
                            <strong>{it.title}:</strong> {it.action}
                            {it.mantra && (
                              <span className="mono remedy-inline-mantra"> ({it.mantra})</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="center-col no-print">
                      <button
                        type="button"
                        className="secondary-btn remind-ics-btn"
                        title="Download .ics calendar reminder for Google/Apple/Outlook Calendar"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadIcs(day, personName);
                        }}
                      >
                        <BellPlus size={13} />
                        .ics
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="dosha-disclaimer">
        Schedules are computed from your local sunrise/sunset, actual lunar Tithi (elongation),
        Moon Nakshatra transit, and your chart&apos;s active/partial doshas. Click{' '}
        <strong>.ics</strong> on any row to add an upcoming reminder to your calendar.
      </p>
    </div>
  );
}
