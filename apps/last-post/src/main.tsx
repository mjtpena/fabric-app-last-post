import { AlertTriangle, CalendarDays, Info, Mail, Search, Stamp } from 'lucide-react';
import type { ReactNode } from 'react';
import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const navIcons: Record<string, ReactNode> = {
  '/': <Mail />,
  '/calendar': <CalendarDays />,
  '/lookup': <Search />,
  '/stamp': <Stamp />,
  '/late-bag': <AlertTriangle />,
  '/about': <Info />,
};

mountApp(
  {
    ...config,
    nav: config.nav.map((item) => ({
      ...item,
      icon: navIcons[item.to],
    })),
  },
  <App />,
);
