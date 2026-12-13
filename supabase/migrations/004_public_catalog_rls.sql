-- 004_public_catalog_rls.sql
-- Izinkan pengunjung publik (anon) melihat katalog produk aktif sebelum login

DROP POLICY IF EXISTS "products_select_active" ON public.products;

CREATE POLICY "products_select_active"
  ON public.products FOR SELECT
  TO anon, authenticated
  USING (
    is_active = TRUE
    OR seller_id = auth.uid()
    OR public.current_user_role() = 'founder'
  );
