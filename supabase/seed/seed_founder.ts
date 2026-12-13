import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env');
}

const supabaseAdmin = createClient(url, serviceKey);

async function seedFounder() {
  const email = process.env.FOUNDER_EMAIL ?? 'aliefkaka123@gmail.com';
  const password = process.env.FOUNDER_PASSWORD ?? 'AliefKaka1234';

  const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: 'Alief Kaka' },
  });

  if (error && !error.message.toLowerCase().includes('already')) {
    throw error;
  }

  let userId = created.user?.id;
  if (!userId) {
    const { data: list } = await supabaseAdmin.auth.admin.listUsers();
    userId = list.users.find((u) => u.email === email)?.id;
  }

  if (!userId) throw new Error('Gagal menemukan ID akun Pendiri.');

  const { error: profileError } = await supabaseAdmin.from('profiles').upsert({
    id: userId,
    email,
    full_name: 'Alief Kaka',
    role: 'founder',
    kyc_status: 'verified',
    is_active: true,
  });

  if (profileError) throw profileError;
  console.log('Akun Pendiri Alief Kaka berhasil dikonfigurasi:', userId);
}

seedFounder().catch((err) => {
  console.error(err);
  process.exit(1);
});
