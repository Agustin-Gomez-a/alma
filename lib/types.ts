export type Product = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string | null;
  category: string;
  price_ars: number;
  stock: number;
  image_url: string | null;
  featured: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type CartItem = {
  productId: string;
  quantity: number;
};

export type OrderItem = {
  product_id: string | null;
  product_title: string;
  unit_price_ars: number;
  quantity: number;
};

export type Order = {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  delivery_address: string | null;
  notes: string | null;
  total_ars: number;
  status: "pendiente" | "confirmado" | "cancelado";
  created_at: string;
  items: OrderItem[];
};

export type ProductInput = {
  title: string;
  subtitle: string;
  description: string;
  category: string;
  price_ars: number;
  stock: number;
  image_url: string;
  featured: boolean;
  active: boolean;
};

export type StoreSettings = {
  whatsapp_number: string;
  announcement_text: string;
  instagram_url: string;
  shipping_note: string;
};
