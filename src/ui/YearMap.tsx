import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { type Day, addDays, formatDay, startOfWeek } from '../lib/days';

const PITCH = 20;
const SIZE = 16;
const TOP = 22;
const WEEKS = 53;

interface Props {
  today: Day; weekStart: number; label: string; legend: ReactNode; selected?: Day;
  /** 0 to 1, "skip", or null when nothing was expected. */
  level: (day: Day) => number | 'skip' | null;
  describe: (day: Day) => string;
  onPick?: (day: Day) => void;
}

export function YearMap({ today, weekStart, label, level, describe, legend, onPick, selected }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const first = addDays(startOfWeek(today, weekStart), -7 * (WEEKS - 1));
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, []);

  const months = useMemo(() => {
    const out: { x: number; name: string }[] = [];
    for (let w = 0; w < WEEKS; w++) {
      const day = addDays(first, w * 7);
      const previous = w ? addDays(day, -7) : null;
      if (w < WEEKS - 1 && (!previous || previous.slice(0, 7) !== day.slice(0, 7))) out.push({ x: w * PITCH, name: formatDay(day, { month: 'short' }) });
    }
    // The first month is dropped when it is too short for its name.
    return out.length > 1 && out[1]!.x - out[0]!.x < PITCH * 2 ? out.slice(1) : out;
  }, [first]);

  const cells = [];
  for (let i = 0; i < WEEKS * 7; i++) {
    const day = addDays(first, i);
    if (day > today) break;
    const l = level(day);
    cells.push(
      <rect
        key={day} x={Math.floor(i / 7) * PITCH} y={TOP + (i % 7) * PITCH} width={SIZE} height={SIZE} rx={4} data-day={day}
        data-level={l === null ? 'none' : l === 'skip' ? 'skip' : l === 0 ? 0 : l === 1 ? 4 : Math.ceil(l * 3)} data-selected={day === selected || undefined}
      ><title>{`${formatDay(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}: ${describe(day)}`}</title></rect>,
    );
  }
  return (
    <>
      <div className="year" ref={scroller} tabIndex={0} role="group" aria-label="The last year, scrolls sideways">
        {/* The day editor under a habit's map does the same by keyboard. */}
        <svg viewBox={`-1 0 ${WEEKS * PITCH - (PITCH - SIZE) + 2} ${TOP + 7 * PITCH - (PITCH - SIZE) + 1}`} role="img" aria-label={label} data-pick={onPick ? '' : undefined}
          onClick={(e) => { const day = (e.target as SVGElement).closest<SVGElement>('[data-day]')?.dataset.day; if (day) onPick?.(day); }}>
          {months.map((m) => <text key={m.x} x={m.x} y={12}>{m.name}</text>)}
          {cells}
        </svg>
      </div>
      <p className="legend" aria-hidden="true">{legend}</p>
    </>
  );
}
