import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

export async function POST(request, { params }) {
  try {
    const { code } = await params;
    const body = await request.json();
    const { name, schedule } = body;

    if (!code) {
      return NextResponse.json({ error: 'Project code is required' }, { status: 400 });
    }

    if (!name || name.trim() === '') {
      return NextResponse.json({ error: 'Your name is required' }, { status: 400 });
    }

    if (!schedule || typeof schedule !== 'object') {
      return NextResponse.json({ error: 'Schedule data is required' }, { status: 400 });
    }

    // Find the project first
    const projectResult = await sql.query(
      'SELECT id FROM public.tz_projects WHERE code = $1',
      [code.toUpperCase()]
    );

    if (projectResult.length === 0) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 });
    }

    const projectId = projectResult[0].id;
    const participantName = name.trim();

    // Check if participant with the same name already exists in this project
    const existing = await sql.query(
      'SELECT id FROM public.tz_participants WHERE project_id = $1 AND LOWER(name) = LOWER($2)',
      [projectId, participantName]
    );

    if (existing.length > 0) {
      // Update existing participant's schedule
      await sql.query(
        'UPDATE public.tz_participants SET schedule = $1 WHERE id = $2',
        [JSON.stringify(schedule), existing[0].id]
      );
      return NextResponse.json({ success: true, message: 'Availability updated successfully' });
    } else {
      // Insert new participant
      await sql.query(
        'INSERT INTO public.tz_participants (project_id, name, schedule) VALUES ($1, $2, $3)',
        [projectId, participantName, JSON.stringify(schedule)]
      );
      return NextResponse.json({ success: true, message: 'Availability submitted successfully' });
    }
  } catch (error) {
    console.error('Error recording schedule:', error);
    return NextResponse.json({ error: 'Failed to record schedule' }, { status: 500 });
  }
}
