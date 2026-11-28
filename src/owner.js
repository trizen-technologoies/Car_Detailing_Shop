import '@fontsource-variable/archivo/wdth.css';
import './styles/base.css';
import './styles/owner.css';

import { initDashboard } from './owner/dashboard.js';
import { personalisation, personalise } from './ui/personalise.js';

personalise(personalisation());
initDashboard();
