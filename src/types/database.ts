export type UserRole = 'founder' | 'admin_rekber' | 'seller' | 'buyer';
export type KycStatus = 'unverified' | 'pending' | 'verified' | 'rejected';
export type ProductType = 'game_account' | 'instant_topup';
export type FeeModel = 'flat' | 'percent' | 'hybrid';
export type TransactionStatus =
  | 'pending_payment'
  | 'paid_in_escrow'
  | 'in_progress'
  | 'completed'
  | 'disputed'
  | 'refunded'
  | 'cancelled';
export type ForumStatus = 'active' | 'closed';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  kyc_status: KycStatus;
  balance: number;
  is_active: boolean;
}

export interface RekberFeeConfig {
  admin_id: string;
  fee_type: FeeModel;
  flat_amount: number;
  percent_rate: number;
  min_fee: number;
  max_fee: number;
  is_available: boolean;
  is_locked_by_founder: boolean;
  founder_override_flat: number | null;
  founder_override_percent: number | null;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'kyc_status'>;
}

export interface Product {
  id: string;
  seller_id: string;
  game_title: string;
  title: string;
  description: string;
  type: ProductType;
  price: number;
  stock: number;
  is_active: boolean;
}

export interface Transaction {
  id: string;
  order_code: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  rekber_admin_id: string | null;
  product_type: ProductType;
  item_price: number;
  rekber_fee: number;
  platform_fee: number;
  total_payable: number;
  fee_override_by_founder: boolean;
  status: TransactionStatus;
  created_at: string;
}

export type Database = Record<string, unknown>;
