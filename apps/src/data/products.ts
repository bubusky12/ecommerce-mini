export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  description: string;
  category: string;
  stock: number;
}

export const products: Product[] = [
  {
    id: "1",
    name: "Kaos Premium Cotton",
    price: 89000,
    originalPrice: 129000,
    image: "/products/tshirt.jpg",
    description: "Kaos premium dengan bahan cotton combed 30s yang nyaman dan adem. Cocok untuk aktivitas sehari-hari.",
    category: "Pakaian",
    stock: 50,
  },
  {
    id: "2",
    name: "Hoodie Oversize",
    price: 185000,
    originalPrice: 250000,
    image: "/products/hoodie.jpg",
    description: "Hoodie oversize dengan bahan fleece tebal. Nyaman dipakai di cuaca dingin.",
    category: "Pakaian",
    stock: 30,
  },
  {
    id: "3",
    name: "Tote Bag Canvas",
    price: 65000,
    image: "/products/totebag.jpg",
    description: "Tote bag canvas premium dengan desain minimalis. Kapasitas besar dan tahan lama.",
    category: "Aksesoris",
    stock: 100,
  },
  {
    id: "4",
    name: "Snapback Cap",
    price: 75000,
    originalPrice: 95000,
    image: "/products/cap.jpg",
    description: "Topi snapback dengan bordir berkualitas. Adjustable size untuk semua ukuran kepala.",
    category: "Aksesoris",
    stock: 45,
  },
  {
    id: "5",
    name: "Celana Cargo",
    price: 165000,
    originalPrice: 220000,
    image: "/products/cargo.jpg",
    description: "Celana cargo dengan banyak kantong praktis. Bahan ripstop yang kuat dan tahan lama.",
    category: "Pakaian",
    stock: 25,
  },
  {
    id: "6",
    name: "Sling Bag Mini",
    price: 95000,
    image: "/products/slingbag.jpg",
    description: "Sling bag mini yang compact dan stylish. Cocok untuk bawa barang-barang essential.",
    category: "Aksesoris",
    stock: 60,
  },
];

export const formatPrice = (price: number): string => {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
};
