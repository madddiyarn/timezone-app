import { sql } from '@/lib/db';
import { NextResponse } from 'next/server';

function generateCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, description, meetingsRequired, meetingDuration } = body;

    if (!name || name.trim() === '') {
      return NextResponse.json({ error: 'Project name is required' }, { status: 400 });
    }

    const mRequired = parseInt(meetingsRequired, 10) || 1;
    const mDuration = parseInt(meetingDuration, 10) || 1;

    let code = generateCode();
    // Check for collisions
    for (let i = 0; i < 5; i++) {
      const existing = await sql.query('SELECT id FROM public.tz_projects WHERE code = $1', [code]);
      if (existing.length === 0) break;
      code = generateCode();
    }

    const result = await sql.query(
      `INSERT INTO public.tz_projects (code, name, description, meetings_required, meeting_duration)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, code, name, description, meetings_required AS "meetingsRequired", meeting_duration AS "meetingDuration"`,
      [code, name.trim(), description ? description.trim() : '', mRequired, mDuration]
    );

    return NextResponse.json(result[0]);
  } catch (error) {
    console.error('Error creating project:', error);
    return NextResponse.json({ error: 'Failed to create project' }, { status: 500 });
  }
}
