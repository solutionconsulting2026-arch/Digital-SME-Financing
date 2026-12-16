import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProductStep } from './features/apply/ProductStep';
import { BusinessStep } from './features/apply/BusinessStep';
import { DetailsStep } from './features/apply/DetailsStep';
import { NeedStep } from './features/apply/NeedStep';
import { ReviewStep } from './features/apply/ReviewStep';
import { Confirmation } from './features/apply/Confirmation';
import { Tracker } from './features/track/Tracker';
import { KycFlow } from './features/kyc/KycFlow';
import { FaqAssistant } from './features/faq/FaqAssistant';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/apply" replace />} />
        <Route path="/apply" element={<ProductStep />} />
        <Route path="/apply/business" element={<BusinessStep />} />
        <Route path="/apply/details" element={<DetailsStep />} />
        <Route path="/apply/need" element={<NeedStep />} />
        <Route path="/apply/review" element={<ReviewStep />} />
        {/* Old in-journey steps: consent and documents now come through CRM links. */}
        <Route path="/apply/consent" element={<Navigate to="/apply/review" replace />} />
        <Route path="/apply/documents" element={<Navigate to="/apply/review" replace />} />
        <Route path="/apply/done/:ref" element={<Confirmation />} />
        <Route path="/track" element={<Tracker />} />
        <Route path="/track/:ref" element={<Tracker />} />
        <Route path="/kyc/:ref/:directorId" element={<KycFlow />} />
        {/* /consent/* and /documents/* are separate apps (consentsme and
            documentsuploadsme repos), served on this domain by vercel.json / vite proxy. */}
        <Route path="*" element={<Navigate to="/apply" replace />} />
      </Routes>
      <FaqAssistant />
    </BrowserRouter>
  );
}

export default App;
