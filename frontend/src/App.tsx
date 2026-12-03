import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { DasborPage } from './pages/DasborPage';
import { DetailProdukPage } from './pages/DetailProdukPage';
import { MasukPage } from './pages/MasukPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { RekomendasiPage } from './pages/RekomendasiPage';

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/+$/, '')}>
      <Routes>
        <Route path="/" element={<Navigate to="/masuk" replace />} />
        <Route path="/masuk" element={<MasukPage />} />
        <Route path="/dasbor" element={<DasborPage />} />
        <Route path="/rekomendasi" element={<RekomendasiPage />} />
        <Route path="/produk" element={<DetailProdukPage />} />
        <Route path="/produk/:id" element={<DetailProdukPage />} />
        <Route
          path="/impor"
          element={
            <PlaceholderPage
              title="Impor Data"
              description="Fitur unggah dan sinkronisasi data CSV toko."
            />
          }
        />
        <Route
          path="/pengaturan"
          element={
            <PlaceholderPage
              title="Pengaturan"
              description="Pengaturan toko, akun Supabase Auth, dan preferensi margin."
            />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
