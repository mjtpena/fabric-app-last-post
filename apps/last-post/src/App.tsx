import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { CalendarDeskPage } from './pages/CalendarDeskPage';
import { DateLookupPage } from './pages/DateLookupPage';
import { DispatchBoardPage } from './pages/DispatchBoardPage';
import { LateBagPage } from './pages/LateBagPage';
import { StampPage } from './pages/StampPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<DispatchBoardPage />} />
      <Route path="/calendar" element={<CalendarDeskPage />} />
      <Route path="/lookup" element={<DateLookupPage />} />
      <Route path="/stamp" element={<StampPage />} />
      <Route path="/late-bag" element={<LateBagPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
