'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from './join.module.css';

export default function JoinProject({ params }) {
  const router = useRouter();
  const { code } = use(params);
  
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');

  useEffect(() => {
    if (!code) return;
    
    async function fetchProject() {
      try {
        const res = await fetch(`/api/project/${code.toUpperCase()}`);
        if (!res.ok) {
          if (res.status === 404) {
            throw new Error('Invitation link is invalid or has expired.');
          }
          throw new Error('Failed to load project details.');
        }
        const data = await res.json();
        setProject(data.project);
      } catch (err) {
        console.error(err);
        setError(err.message || 'Something went wrong.');
      } finally {
        setLoading(false);
      }
    }

    fetchProject();
  }, [code]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      return;
    }
    
    // Redirect to the schedule page with the participant name in query params
    router.push(`/join/${code.toUpperCase()}/schedule?name=${encodeURIComponent(name.trim())}`);
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.spinner}></div>
        <p>Verifying invitation link...</p>
      </div>
    );
  }

  if (error) {
    return (
      <main className={styles.main}>
        <div className="container" style={{ maxWidth: '500px', paddingTop: '6rem' }}>
          <div className="card text-center" style={{ textAlign: 'center' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>⚠️</span>
            <h2 style={{ marginBottom: '1rem' }}>Oops! Project Not Found</h2>
            <p style={{ marginBottom: '2rem' }}>{error}</p>
            <Link href="/" className="btn btn-primary" style={{ width: '100%' }}>
              Go Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoIcon}>🕒</span>
          <span className={styles.logoText}>TimeZone</span>
        </Link>
      </header>

      <div className="container" style={{ maxWidth: '500px', paddingTop: '4rem' }}>
        <div className="card animate-fade-in">
          <div className={styles.inviteTag}>INVITATION</div>
          <h1 className={styles.projectTitle}>{project.name}</h1>
          {project.description && (
            <p className={styles.projectDesc}>{project.description}</p>
          )}

          <div className={styles.metaBadgeGrid}>
            <div className={styles.metaBadge}>
              <span className={styles.metaBadgeIcon}>📅</span>
              <div>
                <div className={styles.metaBadgeLabel}>Required Meetings</div>
                <div className={styles.metaBadgeVal}>{project.meetingsRequired} sessions</div>
              </div>
            </div>
            <div className={styles.metaBadge}>
              <span className={styles.metaBadgeIcon}>⏳</span>
              <div>
                <div className={styles.metaBadgeLabel}>Session Duration</div>
                <div className={styles.metaBadgeVal}>{project.meetingDuration} hours</div>
              </div>
            </div>
          </div>

          <div className={styles.divider}></div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="participant-name">Your Name</label>
              <input
                className="form-input"
                id="participant-name"
                type="text"
                placeholder="Enter your first and last name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={50}
                required
                autoFocus
              />
              <span className={styles.hint}>
                No registration required. This is only to identify your schedule.
              </span>
            </div>

            <button
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '1.5rem' }}
              type="submit"
            >
              Continue to Schedule ➔
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
