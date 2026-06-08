'use client';

import { useState, useEffect, use, useRef } from 'react';
import Link from 'next/link';
import styles from './project.module.css';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function ProjectDashboard({ params }) {
  const { code } = use(params);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);
  
  // State for aggregate heatmap hover inspector
  const [hoveredCell, setHoveredCell] = useState(null);
  const tooltipRef = useRef(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const fetchProjectData = async (isSilent = false) => {
    if (!isSilent) setRefreshing(true);
    try {
      const res = await fetch(`/api/project/${code.toUpperCase()}`);
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error('Project not found');
        }
        throw new Error('Failed to load dashboard data');
      }
      const json = await res.json();
      setData(json);
      setError('');
    } catch (err) {
      console.error(err);
      if (!isSilent) setError(err.message || 'Failed to fetch project details.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Poll for updates every 10 seconds
  useEffect(() => {
    if (!code) return;
    
    fetchProjectData();
    
    const interval = setInterval(() => {
      fetchProjectData(true);
    }, 10000);

    return () => clearInterval(interval);
  }, [code]);

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    const inviteUrl = `${window.location.origin}/join/${code.toUpperCase()}`;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getInviteUrl = () => {
    if (typeof window === 'undefined') return `/join/${code.toUpperCase()}`;
    return `${window.location.origin}/join/${code.toUpperCase()}`;
  };

  const formatHourLabel = (h) => {
    const start = h.toString().padStart(2, '0');
    const end = (h + 1).toString().padStart(2, '0');
    return `${start}:00 - ${end}:00`;
  };

  const renderStars = (rating) => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalf = rating % 1 !== 0;

    for (let i = 1; i <= 5; i++) {
      if (i <= fullStars) {
        stars.push(<span key={i} className={styles.star}>★</span>);
      } else if (i === fullStars + 1 && hasHalf) {
        stars.push(<span key={i} className={styles.starHalf}>★</span>);
      } else {
        stars.push(<span key={i} className={styles.starEmpty}>☆</span>);
      }
    }
    return <div className="stars">{stars}</div>;
  };

  // Heatmap helper calculations
  const getCellStats = (day, hour) => {
    if (!data || !data.participants || data.participants.length === 0) {
      return { availableCount: 0, preferredCount: 0, available: [], preferred: [], unavailable: [] };
    }
    
    const participants = data.participants;
    const available = [];
    const preferred = [];
    const unavailable = [];

    participants.forEach(p => {
      const userSchedule = p.schedule || {};
      const daySlots = userSchedule[day] || Array(24).fill(0);
      const val = daySlots[hour] || 0;

      if (val === 2) {
        preferred.push(p.name);
        available.push(p.name);
      } else if (val === 1) {
        available.push(p.name);
      } else {
        unavailable.push(p.name);
      }
    });

    return {
      availableCount: available.length,
      preferredCount: preferred.length,
      available,
      preferred,
      unavailable
    };
  };

  const handleCellMouseMove = (e, day, hour, stats) => {
    setHoveredCell({
      day,
      hour,
      ...stats
    });
    // Set tooltip position
    setTooltipPos({
      x: e.clientX + 15,
      y: e.clientY + 15
    });
  };

  const handleCellMouseLeave = () => {
    setHoveredCell(null);
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Loading project dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <main className={styles.main}>
        <div className="container" style={{ maxWidth: '500px', paddingTop: '8rem' }}>
          <div className="card text-center" style={{ textAlign: 'center' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>⚠️</span>
            <h2 style={{ marginBottom: '1rem' }}>Oops! Something went wrong</h2>
            <p style={{ marginBottom: '2rem' }}>{error}</p>
            <Link href="/" className="btn btn-primary" style={{ width: '100%' }}>
              Go Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const { project, participants, recommendations } = data;
  const totalParticipants = participants.length;

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <div className={styles.headerContent}>
          <Link href="/" className={styles.logo}>
            <span className={styles.logoIcon}>🕒</span>
            <span className={styles.logoText}>TimeZone</span>
          </Link>
          <div className={styles.headerActions}>
            <button
              className={`btn btn-secondary ${styles.refreshBtn} ${refreshing ? styles.spinning : ''}`}
              onClick={() => fetchProjectData()}
              disabled={refreshing}
              title="Refresh availability and recalculate"
            >
              🔄 {refreshing ? 'Syncing...' : 'Sync Data'}
            </button>
            <Link href={`/join/${project.code}`} className="btn btn-secondary">
              Open Participant View
            </Link>
          </div>
        </div>
      </header>

      <div className="container">
        {/* Project Header Info */}
        <div className={styles.projectHero}>
          <div>
            <span className={styles.projectCode}>CODE: {project.code}</span>
            <h1 className={styles.projectTitle}>{project.name}</h1>
            {project.description && (
              <p className={styles.projectDesc}>{project.description}</p>
            )}
          </div>
          <div className={styles.projectStatsCard}>
            <div className={styles.statBox}>
              <div className={styles.statLabel}>Meetings Needed</div>
              <div className={styles.statVal}>{project.meetingsRequired} sessions</div>
            </div>
            <div className={styles.statBox}>
              <div className={styles.statLabel}>Meeting Duration</div>
              <div className={styles.statVal}>{project.meetingDuration} hours</div>
            </div>
            <div className={styles.statBox}>
              <div className={styles.statLabel}>Participants</div>
              <div className={styles.statVal}>{totalParticipants} active</div>
            </div>
          </div>
        </div>

        {/* Shareable Link Card */}
        <div className={`${styles.shareCard} card`}>
          <div className={styles.shareInfo}>
            <h3>👥 Invite Your Team</h3>
            <p>Share this link with your participants. They can submit their availability without creating an account.</p>
          </div>
          <div className={styles.shareActionContainer}>
            <input 
              className={styles.shareInput} 
              type="text" 
              readOnly 
              value={getInviteUrl()} 
              onClick={(e) => e.target.select()}
            />
            <button 
              className={`btn ${copied ? 'btn-secondary' : 'btn-primary'}`} 
              onClick={handleCopyLink}
              style={{ minWidth: '110px' }}
            >
              {copied ? '✓ Copied' : '📋 Copy Link'}
            </button>
          </div>
        </div>

        {totalParticipants === 0 ? (
          /* Empty State: No participants joined yet */
          <div className={`${styles.emptyStateCard} card`}>
            <span className={styles.emptyIcon}>⏳</span>
            <h2>Waiting for Participants</h2>
            <p>No schedules have been submitted for this project yet. Copy the invitation link above and send it to your team to begin scheduling meetings.</p>
            <div className={styles.pulseContainer}>
              <span className={styles.pulseDot}></span>
              <span>Listening for submissions (auto-updates)...</span>
            </div>
          </div>
        ) : (
          /* Full Results View */
          <div className={styles.dashboardGrid}>
            
            {/* Left side: Recommendations */}
            <div className={styles.recommendationsColumn}>
              <h2 style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>🎯</span> AI Recommendations
              </h2>

              {recommendations.best ? (
                <>
                  {/* Best Recommended Slot */}
                  <div className={`${styles.bestCard} card`}>
                    <div className={styles.bestBadge}>🌟 BEST OPTION</div>
                    <div className={styles.ratingRow}>
                      {renderStars(recommendations.best.stars)}
                      <span className={styles.starsVal}>({recommendations.best.stars} / 5.0)</span>
                    </div>
                    <h3 className={styles.slotTime}>
                      {recommendations.best.day}s <br />
                      <span>{formatHourLabel(recommendations.best.startHour).split(' - ')[0]} - {formatHourLabel(recommendations.best.endHour - 1).split(' - ')[1]}</span>
                    </h3>
                    <div className={styles.slotStatsGrid}>
                      <div className={styles.slotStat}>
                        <div className={styles.slotStatLabel}>Available</div>
                        <div className={styles.slotStatVal}>
                          {recommendations.best.availableCount} / {totalParticipants}
                        </div>
                      </div>
                      <div className={styles.slotStat}>
                        <div className={styles.slotStatLabel}>Preferred</div>
                        <div className={styles.slotStatVal}>
                          {recommendations.best.preferredCount} / {totalParticipants}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* AI Explanation Box */}
                  <div className={styles.explanationBox}>
                    <div className={styles.explanationHeader}>
                      <span className={styles.explanationIcon}>🧠</span>
                      <strong>AI Explanation</strong>
                    </div>
                    <p className={styles.explanationText}>
                      "{recommendations.explanation}"
                    </p>
                  </div>

                  {/* Alternative Options */}
                  {recommendations.alternatives && recommendations.alternatives.length > 0 && (
                    <div className={styles.alternativesSection}>
                      <h4 style={{ marginBottom: '1rem', color: 'hsl(var(--foreground-subtle))' }}>Alternative Meeting Times</h4>
                      <div className={styles.alternativesGrid}>
                        {recommendations.alternatives.map((alt, index) => (
                          <div key={index} className={styles.altCard}>
                            <div className={styles.altRating}>
                              {renderStars(alt.stars)}
                            </div>
                            <div className={styles.altTime}>
                              <strong>{alt.day}</strong>
                              <span>{formatHourLabel(alt.startHour).split(' - ')[0]} - {formatHourLabel(alt.endHour - 1).split(' - ')[1]}</span>
                            </div>
                            <div className={styles.altDetails}>
                              {alt.availableCount}/{totalParticipants} available · {alt.preferredCount} prefer
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="card">No recommended schedules could be calculated.</div>
              )}
            </div>

            {/* Right side: Participant Roster & Combined Heatmap */}
            <div className={styles.heatmapColumn}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>📊</span> Combined Availability Heatmap
                </h2>
              </div>

              {/* Heatmap Grid */}
              <div className={styles.heatmapCard}>
                <div className={styles.heatmapGridContainer}>
                  <div className={styles.heatmapGrid}>
                    {/* Headers Row */}
                    <div className={styles.heatmapRow}>
                      <div className={styles.timeHeader}>Time</div>
                      {DAYS.map(day => (
                        <div key={day} className={styles.dayHeader}>
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* Hour Rows */}
                    {HOURS.map(hour => (
                      <div key={hour} className={styles.heatmapRow}>
                        <div className={styles.timeLabel}>
                          {formatHourLabel(hour)}
                        </div>
                        {DAYS.map(day => {
                          const stats = getCellStats(day, hour);
                          const ratio = stats.availableCount / totalParticipants;
                          
                          // Calculate background color dynamically using indigo primary HSL and ratio
                          // Base opacity ranges from 0.0 (white/unavailable) to 1.0 (deep indigo)
                          const opacity = stats.availableCount > 0 ? 0.08 + ratio * 0.82 : 0;
                          const bgStyle = stats.availableCount > 0 
                            ? { backgroundColor: `rgba(99, 102, 241, ${opacity})`, borderLeft: '1px solid hsl(var(--border))' }
                            : { backgroundColor: '#ffffff', borderLeft: '1px solid hsl(var(--border))' };

                          return (
                            <div
                              key={`${day}-${hour}`}
                              className={styles.heatmapCell}
                              style={bgStyle}
                              onMouseMove={(e) => handleCellMouseMove(e, day, hour, stats)}
                              onMouseLeave={handleCellMouseLeave}
                            >
                              {stats.availableCount > 0 && (
                                <span className={styles.heatmapCellCount}>
                                  {stats.availableCount}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Heatmap Legend */}
              <div className={styles.legend}>
                <span className={styles.legendLabel}>Less Available</span>
                <div className={styles.legendBar}>
                  <div className={styles.legendColor} style={{ backgroundColor: 'rgba(99, 102, 241, 0.08)' }}></div>
                  <div className={styles.legendColor} style={{ backgroundColor: 'rgba(99, 102, 241, 0.35)' }}></div>
                  <div className={styles.legendColor} style={{ backgroundColor: 'rgba(99, 102, 241, 0.65)' }}></div>
                  <div className={styles.legendColor} style={{ backgroundColor: 'rgba(99, 102, 241, 0.9)' }}></div>
                </div>
                <span className={styles.legendLabel}>Highly Available</span>
              </div>

              {/* Team Roster */}
              <div className={styles.rosterSection}>
                <h3 style={{ marginBottom: '0.75rem' }}>👥 Team Submissions ({totalParticipants})</h3>
                <div className={styles.rosterGrid}>
                  {participants.map((p, index) => (
                    <div key={p.id || index} className={styles.rosterCard}>
                      <span className={styles.rosterAvatar}>👤</span>
                      <div className={styles.rosterName}>{p.name}</div>
                      <span className={styles.rosterStatusBadge}>✓ Submitted</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>
        )}
      </div>

      {/* Floating Tooltip Inspector */}
      {hoveredCell && (
        <div 
          className={styles.tooltip}
          style={{ 
            left: `${tooltipPos.x}px`, 
            top: `${tooltipPos.y}px` 
          }}
          ref={tooltipRef}
        >
          <div className={styles.tooltipTime}>
            {hoveredCell.day}s {formatHourLabel(hoveredCell.hour)}
          </div>
          <div className={styles.tooltipSummary}>
            <strong>{hoveredCell.availableCount} of {totalParticipants} available</strong>
          </div>
          <div className={styles.tooltipDivider}></div>
          <div className={styles.tooltipDetailSection}>
            <div className={styles.tooltipDetailTitle}>🟢 Available ({hoveredCell.availableCount}):</div>
            <div className={styles.tooltipNames}>
              {hoveredCell.available.length > 0 
                ? hoveredCell.available.join(', ') 
                : 'No one'
              }
            </div>
          </div>
          <div className={styles.tooltipDetailSection}>
            <div className={styles.tooltipDetailTitle}>⚪ Unavailable ({hoveredCell.unavailable.length}):</div>
            <div className={styles.tooltipNames}>
              {hoveredCell.unavailable.length > 0 
                ? hoveredCell.unavailable.join(', ') 
                : 'No one'
              }
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
