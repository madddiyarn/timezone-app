// AI Scheduling Algorithm for TimeZone MVP

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * Format hour number to HH:MM format
 * @param {number} hour 
 * @returns {string}
 */
function formatHour(hour) {
  return `${hour.toString().padStart(2, '0')}:00`;
}

/**
 * Calculate stars rating based on availability and preferences
 */
function calculateStars(availableCount, preferredCount, totalParticipants) {
  if (totalParticipants === 0) return 0;
  
  if (availableCount === totalParticipants) {
    if (preferredCount === totalParticipants) {
      return 5.0; // ★★★★★
    } else if (preferredCount >= totalParticipants / 2) {
      return 4.5; // ★★★★☆
    } else {
      return 4.0; // ★★★★
    }
  }
  
  // If not all are available, scale down based on availability ratio
  const ratio = availableCount / totalParticipants;
  const stars = Math.round(ratio * 4 * 2) / 2; // scale from 1 to 4 stars, half-stars allowed
  return Math.max(1.0, stars);
}

/**
 * Generates natural language AI explanation for a recommendation
 */
function generateExplanation(bestSlot, totalParticipants) {
  if (!bestSlot) {
    return "No suitable meeting slots could be found. Please check if participants have submitted their schedules.";
  }
  
  const { day, startHour, endHour, availableCount, preferredCount } = bestSlot;
  const timeStr = `${formatHour(startHour)} - ${formatHour(endHour)}`;
  
  if (availableCount === totalParticipants) {
    if (preferredCount === totalParticipants) {
      return `The best meeting time is ${day} from ${timeStr} because all participants are available, and all of them marked this period as preferred.`;
    } else if (preferredCount > 0) {
      return `The best meeting time is ${day} from ${timeStr} because all ${totalParticipants} participants are available, and the majority (${preferredCount}) prefer this slot.`;
    } else {
      return `The best meeting time is ${day} from ${timeStr} because all ${totalParticipants} participants are available during this slot.`;
    }
  } else {
    const missing = totalParticipants - availableCount;
    return `The best meeting time is ${day} from ${timeStr} since it maximizes attendance with ${availableCount} of ${totalParticipants} participants available. Note that ${missing} participant(s) will not be able to attend.`;
  }
}

/**
 * Get recommended meeting windows
 * @param {Array} participants - List of participants with name and schedule JSON
 * @param {number} duration - Meeting duration in hours
 * @param {number} meetingsRequired - Number of meetings needed
 */
export function getRecommendations(participants, duration, meetingsRequired) {
  const totalParticipants = participants.length;
  
  if (totalParticipants === 0) {
    return {
      best: null,
      alternatives: [],
      explanation: "Waiting for participants to submit their availability."
    };
  }

  const candidates = [];

  // Iterate over all days and hours
  for (const day of DAYS) {
    // startHour can go up to 24 - duration
    const maxStart = 24 - duration;
    for (let startHour = 0; startHour <= maxStart; startHour++) {
      const endHour = startHour + duration;
      
      let availableCount = 0;
      let preferredCount = 0;
      let totalScore = 0;
      const availableNames = [];
      const preferredNames = [];

      for (const p of participants) {
        const schedule = p.schedule || {};
        const daySlots = schedule[day] || Array(24).fill(0);
        
        // Check window slots: [startHour, endHour - 1]
        let isAvailable = true;
        let isPreferred = true;
        let participantScore = 0;

        for (let h = startHour; h < endHour; h++) {
          const val = daySlots[h] !== undefined ? daySlots[h] : 0;
          if (val === 0) {
            isAvailable = false;
            isPreferred = false;
            break;
          }
          if (val < 2) {
            isPreferred = false;
          }
          participantScore += val; // Available is 1, Preferred is 2
        }

        if (isAvailable) {
          availableCount++;
          availableNames.push(p.name);
          totalScore += participantScore;
          
          if (isPreferred) {
            preferredCount++;
            preferredNames.push(p.name);
          }
        }
      }

      // We only consider windows where at least 1 person is available
      if (availableCount > 0) {
        // Social hours bonus: prefer standard meeting times (e.g. 08:00 to 22:00)
        // Overnights (22:00 - 07:00) get a tiny scoring penalty
        const isSocialHours = startHour >= 8 && endHour <= 22;
        const socialBonus = isSocialHours ? 0.1 : 0.0;
        
        candidates.push({
          day,
          startHour,
          endHour,
          availableCount,
          preferredCount,
          totalScore: totalScore + socialBonus,
          availableNames,
          preferredNames,
          stars: calculateStars(availableCount, preferredCount, totalParticipants)
        });
      }
    }
  }

  // Sort candidates:
  // 1. Available count (descending) - maximize attendance
  // 2. Total score (descending) - maximize satisfaction
  // 3. Preferred count (descending)
  // 4. Social hours / early start hour
  candidates.sort((a, b) => {
    if (b.availableCount !== a.availableCount) {
      return b.availableCount - a.availableCount;
    }
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    if (b.preferredCount !== a.preferredCount) {
      return b.preferredCount - a.preferredCount;
    }
    // As a final tie breaker, prefer earlier daytime hours over night
    return a.startHour - b.startHour;
  });

  if (candidates.length === 0) {
    return {
      best: null,
      alternatives: [],
      explanation: "No available meeting times found."
    };
  }

  const best = candidates[0];
  
  // Find alternatives that do not overlap with the best slot (or just the next highest scoring ones)
  // Let's filter out candidates that are the exact same day/time
  const alternatives = [];
  for (let i = 1; i < candidates.length; i++) {
    const cand = candidates[i];
    
    // Check if it's the same day and overlaps significantly with the best slot
    const isSameDay = cand.day === best.day;
    const overlapsWithBest = isSameDay && (
      (cand.startHour >= best.startHour && cand.startHour < best.endHour) ||
      (cand.endHour > best.startHour && cand.endHour <= best.endHour)
    );

    // If it's a completely different slot or doesn't overlap with best, add it
    // Or if we need a few options, we can list it. Let's filter out same-day overlaps to provide diverse choices!
    if (!overlapsWithBest || !isSameDay) {
      // Also check that it doesn't overlap with other selected alternatives
      const overlapsWithAlt = alternatives.some(alt => 
        alt.day === cand.day && (
          (cand.startHour >= alt.startHour && cand.startHour < alt.endHour) ||
          (cand.endHour > alt.startHour && cand.endHour <= alt.endHour)
        )
      );
      
      if (!overlapsWithAlt) {
        alternatives.push(cand);
      }
    }
    
    if (alternatives.length >= 4) break; // we want up to 2-4 alternatives
  }

  // If we couldn't find enough non-overlapping alternatives, just add whatever is next
  if (alternatives.length < 2) {
    for (let i = 1; i < candidates.length; i++) {
      const cand = candidates[i];
      if (!alternatives.some(a => a.day === cand.day && a.startHour === cand.startHour) && 
          !(cand.day === best.day && cand.startHour === best.startHour)) {
        alternatives.push(cand);
      }
      if (alternatives.length >= 2) break;
    }
  }

  // Keep only top 2-3 alternatives
  const finalAlternatives = alternatives.slice(0, 3);

  return {
    best,
    alternatives: finalAlternatives,
    explanation: generateExplanation(best, totalParticipants)
  };
}
