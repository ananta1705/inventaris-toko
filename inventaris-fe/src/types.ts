export interface Category {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    products: number;
  };
}

export interface Product {
  id: string;
  name: string;
  sku?: string | null;
  description: string | null;
  price: number;
  stock: number;
  minStock?: number;
  categoryId: string;
  category?: Category;
  createdAt: string;
  updatedAt: string;
}

export interface ProductInput {
  name: string;
  sku?: string;
  description?: string;
  price: number;
  stock: number;
  minStock?: number;
  categoryId: string;
}

export interface ProductDraft {
  name: string;
  description: string;
  price: number;
  stock: number;
  categoryId: string | null;
  suggestedCategoryName: string | null;
  fallbackUsed: boolean;
  warnings: string[];
}
