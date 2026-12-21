import { h as __h } from '../../lib/runtime.js';
import LegalPage from '../../components/LegalPage/LegalPage.js';
import { cookies } from '../../content/legal/cookies.js';

const CookiePolicyPage = () => __h(LegalPage, {documento: cookies});

export default CookiePolicyPage;
