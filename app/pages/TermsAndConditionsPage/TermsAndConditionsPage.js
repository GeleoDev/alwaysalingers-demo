import { h as __h } from '../../lib/runtime.js';
import LegalPage from '../../components/LegalPage/LegalPage.js';
import { terminos } from '../../content/legal/terminos.js';

const TermsAndConditionsPage = () => __h(LegalPage, {documento: terminos});

export default TermsAndConditionsPage;
