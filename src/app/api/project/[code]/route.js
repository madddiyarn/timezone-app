import { sql } from '@/lib/db';
import { getRecommendations } from '@/lib/scheduler';
import { NextResponse } from 'next/server';

export async function GET(request, { params }) {
  try {
    const { code } = await params;

    if (!code) {
      return NextResponse.json({ error: 'Project code is required' }, { status: 400 });
    }

    const projectResult = await sql.query(
      `SELECT id, code, name, description, meetings_required AS "meetingsRequired", meeting_duration AS "meetingDuration"
       FROM public.tz_projects
       WHERE code = $1`,
      [code.toUpperCase()]
    );

    if (projectResult.length === 0) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const project = projectResult[0];

    const participants = await sql.query(
      `SELECT id, name, schedule
       FROM public.tz_participants
       WHERE project_id = $1
       ORDER BY created_at ASC`,
      [project.id]
    );

    const recommendations = getRecommendations(
      participants,
      project.meetingDuration,
      project.meetingsRequired
    );

    return NextResponse.json({
      project,
      participants: participants.map(p => ({ id: p.id, name: p.name, schedule: p.schedule })),
      recommendations,
    });
  } catch (error) {
    console.error('Error fetching project:', error);
    return NextResponse.json({ error: 'Failed to fetch project details' }, { status: 500 });
  }
}
