'use client';

import { useState, useEffect, useRef, use } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import styles from './schedule.module.css';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function SchedulePage({ params }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { code } = use(params);
  
  const name = searchParams.get('name') || '';

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  
  // Brush type: 1 = Available, 2 = Preferred, 0 = Eraser (Unavailable)
  const [brushType, setBrushType] = useState(1);

  // Initialize schedule with 0 (Unavailable) for all slots
  const [schedule, setSchedule] = useState(() => {
    const initial = {};
    DAYS.forEach(day => {
      initial[day] = Array(24).fill(0);
    });
    return initial;
  });

  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (!code) return;
    if (!name) {
      router.replace(`/join/${code.toUpperCase()}`);
      return;
    }

    async function fetchProject() {
      try {
        const res = await fetch(`/api/project/${code.toUpperCase()}`);
        if (!res.ok) {
          throw new Error('Project not found');
        }
        const data = await res.json();
        setProject(data.project);

        // Pre-fill schedule if participant already exists in project details
        const existingParticipant = data.participants.find(
          p => p.name.toLowerCase() === name.toLowerCase()
        );
        if (existingParticipant && existingParticipant.schedule) {
          setSchedule(existingParticipant.schedule);
        }
      } catch (err) {
        console.error(err);
        setError('Failed to load project details.');
      } finally {
        setLoading(false);
      }
    }

    fetchProject();
  }, [code, name, router]);

  // Handle drawing mouse actions
  const handleCellMouseDown = (day, hour) => {
    isDrawingRef.current = true;
    updateCell(day, hour);
  };

  const handleCellMouseEnter = (day, hour) => {
    if (isDrawingRef.current) {
      updateCell(day, hour);
    }
  };

  const updateCell = (day, hour) => {
    setSchedule(prev => {
      const nextDaySchedule = [...prev[day]];
      nextDaySchedule[hour] = brushType;
      return {
        ...prev,
        [day]: nextDaySchedule
      };
    });
  };

  // Listen for mouse up globally to stop drawing
  useEffect(() => {
    const handleMouseUp = () => {
      isDrawingRef.current = false;
    };

    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleClear = () => {
    if (confirm('Are you sure you want to clear your entire selection?')) {
      const cleared = {};
      DAYS.forEach(day => {
        cleared[day] = Array(24).fill(0);
      });
      setSchedule(cleared);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch(`/api/project/${code.toUpperCase()}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          schedule
        })
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to submit availability');
      }

      setSubmitted(true);
    } catch (err) {
      console.error(err);
      setError(err.message || 'An error occurred while saving your availability.');
      setSubmitting(false);
    }
  };

  const formatHourLabel = (h) => {
    const start = h.toString().padStart(2, '0');
    const end = (h + 1).toString().padStart(2, '0');
    return `${start}:00 - ${end}:00`;
  };

  const getCellClass = (val) => {
    if (val === 1) return styles.cellAvailable;
    if (val === 2) return styles.cellPreferred;
    return styles.cellUnavailable;
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Loading interactive timetable...</p>
      </div>
    );
  }

  if (submitted) {
    return (
      <main className={styles.main}>
        <div className="container" style={{ maxWidth: '550px', paddingTop: '8rem' }}>
          <div className="card text-center" style={{ textAlign: 'center' }}>
            <span style={{ fontSize: '4rem', display: 'block', marginBottom: '1.5rem' }}>🎉</span>
            <h2 style={{ marginBottom: '1rem' }}>Availability Saved!</h2>
            <p style={{ marginBottom: '2rem', fontSize: '1.05rem' }}>
              Thank you, <strong>{name}</strong>! Your schedule has been successfully recorded. 
              The project admin can now analyze everyone's schedules to find the best meeting times.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <Link href={`/project/${code.toUpperCase()}`} className="btn btn-primary">
                View Results Dashboard
              </Link>
              <button 
                className="btn btn-secondary" 
                onClick={() => setSubmitted(false)}
              >
                Modify My Schedule
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <Link href="/" className={styles.logo}>
            <span className={styles.logoIcon}>🕒</span>
            <span className={styles.logoText}>TimeZone</span>
          </Link>
          <div className={styles.headerProjectInfo}>
            <span className={styles.projectName}>{project?.name}</span>
            <span className={styles.participantName}>Scheduling as: <strong>{name}</strong></span>
          </div>
        </div>
      </header>

      <div className={styles.instructionBanner}>
        <div className={styles.instructionText}>
          <span style={{ fontSize: '1.25rem' }}>✏️</span>
          <div>
            <strong>How to Schedule:</strong> Choose a brush below, then click and drag across the timetable grid to paint your availability.
          </div>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.brushSelector}>
          <button
            className={`${styles.brushBtn} ${brushType === 1 ? styles.brushBtnActiveAvailable : ''}`}
            onClick={() => setBrushType(1)}
          >
            <span className={styles.brushColorIndicatorAvailable}></span>
            <span>🟢 Available</span>
          </button>
          
          <button
            className={`${styles.brushBtn} ${brushType === 2 ? styles.brushBtnActivePreferred : ''}`}
            onClick={() => setBrushType(2)}
          >
            <span className={styles.brushColorIndicatorPreferred}></span>
            <span>🔵 Preferred</span>
          </button>

          <button
            className={`${styles.brushBtn} ${brushType === 0 ? styles.brushBtnActiveEraser : ''}`}
            onClick={() => setBrushType(0)}
          >
            <span className={styles.brushColorIndicatorEraser}></span>
            <span>⚪ Eraser</span>
          </button>
        </div>

        <div className={styles.actionBtns}>
          <button className="btn btn-secondary" onClick={handleClear}>
            Clear Grid
          </button>
          <button 
            className="btn btn-primary" 
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? 'Submitting...' : 'Submit Availability'}
          </button>
        </div>
      </div>

      {error && (
        <div className="container" style={{ maxWidth: '1200px', paddingBottom: '0' }}>
          <div className={styles.errorAlert}>{error}</div>
        </div>
      )}

      <div className={styles.gridContainer}>
        <div className={styles.gridWrapper}>
          <div className={styles.grid}>
            {/* Headers row */}
            <div className={styles.row}>
              <div className={styles.timeHeader}>Time</div>
              {DAYS.map(day => (
                <div key={day} className={styles.dayHeader}>
                  {day}
                </div>
              ))}
            </div>

            {/* Timetable Rows */}
            {HOURS.map(hour => (
              <div key={hour} className={styles.row}>
                <div className={styles.timeLabel}>
                  {formatHourLabel(hour)}
                </div>
                {DAYS.map(day => {
                  const val = schedule[day][hour];
                  return (
                    <div
                      key={`${day}-${hour}`}
                      className={`${styles.cell} ${getCellClass(val)}`}
                      onMouseDown={() => handleCellMouseDown(day, hour)}
                      onMouseEnter={() => handleCellMouseEnter(day, hour)}
                      style={{ userSelect: 'none' }}
                      title={`${day} ${formatHourLabel(hour)}: ${
                        val === 1 ? 'Available' : val === 2 ? 'Preferred' : 'Unavailable'
                      }`}
                    >
                      {val === 2 && <span className={styles.preferredCheck}>★</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
