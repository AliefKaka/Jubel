import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

async function sha512Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-512', bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });

  const payload = await req.json();
  const serverKey = Deno.env.get('PAYMENT_GATEWAY_SERVER_KEY')!;
  const expectedSig = await sha512Hex(
    `${payload.order_id}${payload.status_code}${payload.gross_amount}${serverKey}`
  );

  if (expectedSig !== payload.signature_key) {
    return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 401 });
  }

  if (!['settlement', 'capture'].includes(payload.transaction_status)) {
    return new Response(JSON.stringify({ ignored: true }), { status: 200 });
  }

  const { data: tx, error: txErr } = await supabaseAdmin
    .from('transactions')
    .select('*')
    .eq('order_code', payload.order_id)
    .single();

  if (txErr || !tx) {
    return new Response(JSON.stringify({ error: 'Transaction not found' }), { status: 404 });
  }

  if (tx.status !== 'pending_payment') {
    return new Response(JSON.stringify({ already_processed: true }), { status: 200 });
  }

  const { error: updateErr } = await supabaseAdmin
    .from('transactions')
    .update({
      status: 'paid_in_escrow',
      paid_at: new Date().toISOString(),
      gateway_reference: payload.transaction_id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', tx.id)
    .eq('status', 'pending_payment');

  if (updateErr) {
    return new Response(JSON.stringify({ error: updateErr.message }), { status: 500 });
  }

  if (tx.product_type === 'game_account' && tx.rekber_admin_id) {
    const { data: forum, error: forumErr } = await supabaseAdmin
      .from('rekber_forums')
      .insert({
        transaction_id: tx.id,
        buyer_id: tx.buyer_id,
        seller_id: tx.seller_id,
        rekber_admin_id: tx.rekber_admin_id,
        status: 'active',
      })
      .select('id')
      .single();

    if (!forumErr && forum) {
      await supabaseAdmin.from('rekber_messages').insert({
        forum_id: forum.id,
        is_system_message: true,
        message_text: `Pembayaran Rp${tx.total_payable.toLocaleString('id-ID')} telah diterima di Escrow. Silakan lakukan proses serah terima akun didampingi Admin Rekber.`,
      });
    }
  }

  return new Response(JSON.stringify({ ok: true }), { status: 200 });
});
