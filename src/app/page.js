'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import styles from './page.module.css';

export default function Home() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [meetingsRequired, setMeetingsRequired] = useState(4);
  const [meetingDuration, setMeetingDuration] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Project name is required');
      return;
    }
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/project', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          meetingsRequired,
          meetingDuration,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to create project');
      }

      const project = await res.json();
      router.push(`/project/${project.code}`);
    } catch (err) {
      console.error(err);
      setError(err.message || 'An error occurred. Please try again.');
      setLoading(false);
    }
  };

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>🕒</span>
          <span className={styles.logoText}>TimeZone</span>
        </div>
      </header>

      <div className={styles.heroSection}>
        <h1 className={styles.heroTitle}>Find the Perfect Time.<br />Without the Friction.</h1>
        <p className={styles.heroSubtitle}>
          TimeZone helps teams, students, and project groups instantly find the best meeting times. 
          No registration, no emails, no calendars integration needed.
        </p>
      </div>

      <div className="container" style={{ maxWidth: '600px', padding: '0 1rem 4rem' }}>
        <div className="card animate-fade-in">
          <h2 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>🚀</span> Create New Project
          </h2>

          <form onSubmit={handleSubmit}>
            {error && <div className={styles.errorAlert}>{error}</div>}

            <div className="form-group">
              <label className="form-label" htmlFor="proj-name">Project Name</label>
              <input
                className="form-input"
                id="proj-name"
                type="text"
                placeholder="e.g. Physics Research, CCSN Team Project"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
                disabled={loading}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="proj-desc">Description (Optional)</label>
              <textarea
                className="form-input"
                id="proj-desc"
                placeholder="Briefly describe what this project group is about..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                rows={3}
                disabled={loading}
              />
            </div>

            <div className={styles.formGrid}>
              <div className="form-group">
                <label className="form-label" htmlFor="proj-meetings">Meetings Required</label>
                <div className={styles.numberInputContainer}>
                  <input
                    className="form-input"
                    id="proj-meetings"
                    type="number"
                    min="1"
                    max="50"
                    value={meetingsRequired}
                    onChange={(e) => setMeetingsRequired(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    required
                    disabled={loading}
                  />
                  <span className={styles.unitLabel}>sessions</span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="proj-duration">Meeting Duration</label>
                <div className={styles.numberInputContainer}>
                  <input
                    className="form-input"
                    id="proj-duration"
                    type="number"
                    min="1"
                    max="24"
                    value={meetingDuration}
                    onChange={(e) => setMeetingDuration(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    required
                    disabled={loading}
                  />
                  <span className={styles.unitLabel}>hours</span>
                </div>
              </div>
            </div>

            <button
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '1rem' }}
              type="submit"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className={styles.spinner}></span> Creating...
                </>
              ) : (
                'Create Project'
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
