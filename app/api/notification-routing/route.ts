import { NextRequest, NextResponse } from 'next/server';
import { guardPermissions } from '@/lib/api-guard';
import { PERMISSIONS } from '@/lib/rbac';
import { getActorClient } from '@/lib/supabase-actor';

async function getClient(request?: NextRequest) {
  // Client dengan header aktor — audit_log mencatat pelaku (migration 036).
  return getActorClient({ request });
}

// GET /api/notification-routing — list all routing rules
export async function GET() {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.ACCESS_USER_MANAGEMENT, PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk melihat konfigurasi notifikasi',
    );
    if (guard.error) return guard.error;

    const { data, error } = await (await getClient())
      .from('notification_routing')
      .select('*')
      .order('event_type', { ascending: true });

    if (error) throw error;

    return NextResponse.json({ data: data || [] });
  } catch (error: unknown) {
    console.error('GET /api/notification-routing error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/notification-routing — create a new routing rule
export async function POST(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk menambah konfigurasi notifikasi',
    );
    if (guard.error) return guard.error;

    const body = await request.json();
    const { event_type, event_label, description, target_role_slugs, is_enabled } = body;

    if (!event_type || !event_label) {
      return NextResponse.json({ error: 'event_type and event_label are required' }, { status: 400 });
    }

    // Check if event_type already exists
    const { data: existing } = await (await getClient(request))
      .from('notification_routing')
      .select('id')
      .eq('event_type', event_type)
      .single();

    if (existing) {
      return NextResponse.json({ error: 'Event type already exists' }, { status: 409 });
    }

    const { data, error } = await (await getClient(request))
      .from('notification_routing')
      .insert({
        event_type,
        event_label,
        description: description || null,
        target_role_slugs: target_role_slugs ?? [],
        is_enabled: is_enabled ?? true,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ data }, { status: 201 });
  } catch (error: unknown) {
    console.error('POST /api/notification-routing error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// PUT /api/notification-routing — bulk-update routing rules
// Body: Array<{ event_type: string; target_role_slugs: string[]; is_enabled: boolean }>
export async function PUT(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk mengubah konfigurasi notifikasi',
    );
    if (guard.error) return guard.error;

    const body = await request.json();
    const rules: Array<{ event_type: string; target_role_slugs: string[]; is_enabled: boolean }> = body.rules;

    if (!Array.isArray(rules)) {
      return NextResponse.json({ error: 'rules must be an array' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const updates = await Promise.all(
      rules.map(async (rule) => {
        const { data, error } = await (await getClient(request))
          .from('notification_routing')
          .update({
            target_role_slugs: rule.target_role_slugs,
            is_enabled: rule.is_enabled,
            updated_at: now,
          })
          .eq('event_type', rule.event_type)
          .select()
          .single();

        if (error) throw new Error(`Failed to update ${rule.event_type}: ${error.message}`);
        return data;
      })
    );

    return NextResponse.json({ data: updates });
  } catch (error: unknown) {
    console.error('PUT /api/notification-routing error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/notification-routing?event_type=xxx — delete a routing rule
export async function DELETE(request: NextRequest) {
  try {
    const guard = await guardPermissions(
      [PERMISSIONS.MANAGE_SYSTEM],
      'Anda tidak memiliki akses untuk menghapus konfigurasi notifikasi',
    );
    if (guard.error) return guard.error;

    const eventType = request.nextUrl.searchParams.get('event_type');
    if (!eventType) {
      return NextResponse.json({ error: 'event_type query param is required' }, { status: 400 });
    }

    const { error } = await (await getClient(request))
      .from('notification_routing')
      .delete()
      .eq('event_type', eventType);

    if (error) throw error;

    return NextResponse.json({ message: 'Routing rule deleted' });
  } catch (error: unknown) {
    console.error('DELETE /api/notification-routing error:', error);
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan pada server';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
