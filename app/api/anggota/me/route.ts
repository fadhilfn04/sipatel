import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-storage';
import { getCurrentUser, notAuthenticatedResponse } from '@/lib/rbac-server';

// GET /api/anggota/me - Get the anggota record linked to the currently logged-in user
export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return notAuthenticatedResponse();
  }

  // S1: baca data bisnis memakai service-role client (authorization di atas).
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: 'Supabase admin client tidak dikonfigurasi' },
      { status: 503 },
    );
  }

  const { data, error } = await supabaseAdmin
    .from('anggota')
    .select('*')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .single();

  if (error || !data) {
    return NextResponse.json({ data: null }, { status: 200 });
  }

  return NextResponse.json({ data });
}
