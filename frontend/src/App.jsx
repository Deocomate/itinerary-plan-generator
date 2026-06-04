import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import GeneratorPage from './pages/GeneratorPage';
import AdminPage from './pages/AdminPage';

function Header() {
  const location = useLocation();
  const isGen = location.pathname === '/';

  return (
    <header className="bg-primary text-white sticky top-0 z-[100] shadow-md">
      <div className="max-w-[1600px] mx-auto px-5 flex items-center justify-between h-14">
        <div className="flex items-center gap-3">
          <span className="text-2xl">✈️</span>
          <div>
            <div className="text-lg font-bold tracking-tight">Asia Mystika</div>
            <div className="text-[11px] opacity-80 leading-tight">Itinerary Generator V2</div>
          </div>
        </div>
        <nav className="flex gap-2">
          <Link
            to="/"
            className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors ${isGen ? 'bg-white/20' : 'hover:bg-white/10'}`}
          >
            ✍️ Generator
          </Link>
          <Link
            to="/admin"
            className={`px-4 py-1.5 rounded-full text-[13px] font-medium transition-colors ${!isGen ? 'bg-white/20' : 'hover:bg-white/10'}`}
          >
            ⚙️ Admin
          </Link>
        </nav>
      </div>
    </header>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen min-w-[960px] flex flex-col bg-bg">
        <Header />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<GeneratorPage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
