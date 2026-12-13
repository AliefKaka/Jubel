import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

    const supabaseUser = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401, headers: corsHeaders });

    const { product_id, rekber_admin_id } = await req.json();

    const { data: product, error: prodErr } = await supabaseAdmin
      .from('products')
      .select('*')
      .eq('id', product_id)
      .eq('is_active', true)
      .single();

    if (prodErr || !product || product.stock < 1) {
      return new Response(JSON.stringify({ error: 'Produk tidak tersedia' }), { status: 400, headers: corsHeaders });
    }

    const { data: settings } = await supabaseAdmin
      .from('platform_settings')
      .select('platform_fee_percent')
      .eq('id', 1)
      .single();

    const platformFee = Math.round((product.price * Number(settings?.platform_fee_percent ?? 1.5)) / 100);
    let rekberFee = 0;
    let isFounderOverride = false;

    if (product.type === 'game_account') {
      if (!rekber_admin_id) {
        return new Response(JSON.stringify({ error: 'Admin Rekber wajib dipilih untuk transaksi akun game' }), { status: 400, headers: corsHeaders });
      }
      const { data: feeRows, error: feeErr } = await supabaseAdmin.rpc('calculate_rekber_fee', {
        p_admin_id: rekber_admin_id,
        p_item_price: product.price,
      });
      if (feeErr || !feeRows?.[0]) {
        return new Response(JSON.stringify({ error: feeErr?.message ?? 'Gagal menghitung fee rekber' }), { status: 400, headers: corsHeaders });
      }
      rekberFee = Number(feeRows[0].calculated_fee);
      isFounderOverride = Boolean(feeRows[0].is_founder_override);
    }

    const totalPayable = product.price + rekberFee + platformFee;
    const orderCode = `RKB-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const { data: tx, error: txErr } = await supabaseAdmin
      .from('transactions')
      .insert({
        order_code: orderCode,
        product_id: product.id,
        buyer_id: user.id,
        seller_id: product.seller_id,
        rekber_admin_id: product.type === 'game_account' ? rekber_admin_id : null,
        product_type: product.type,
        item_price: product.price,
        rekber_fee: rekberFee,
        platform_fee: platformFee,
        total_payable: totalPayable,
        fee_override_by_founder: isFounderOverride,
        status: 'pending_payment',
      })
      .select('*')
      .single();

    if (txErr) {
      return new Response(JSON.stringify({ error: txErr.message }), { status: 500, headers: corsHeaders });
    }

    const midtransServerKey = Deno.env.get('PAYMENT_GATEWAY_SERVER_KEY')!;
    const isProd = Deno.env.get('MIDTRANS_IS_PRODUCTION') === 'true';
    const snapUrl = isProd
      ? 'https://app.midtrans.com/snap/v1/transactions'
      : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

    const snapRes = await fetch(snapUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${btoa(`${midtransServerKey}:`)}`,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: orderCode,
          gross_amount: totalPayable,
        },
        customer_details: {
          email: user.email,
        },
      }),
    });

    const snapData = await snapRes.json();
    return new Response(
      JSON.stringify({
        transaction: tx,
        snap_token: snapData.token,
        redirect_url: snapData.redirect_url,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders });
  }
});
