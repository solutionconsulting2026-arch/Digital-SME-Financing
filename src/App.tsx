import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProductStep } from './features/apply/ProductStep';
import { BusinessStep } from './features/apply/BusinessStep';
import { DetailsStep } from './features/apply/DetailsStep';
import { DocumentsStep } from './features/apply/DocumentsStep';
import { ConsentStep } from './features/apply/ConsentStep';
import { Confirmation } from './features/apply/Confirmation';
import { Tracker } from './features/track/Tracker';
import { KycFlow } from './features/kyc/KycFlow';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/apply" replace />} />
        <Route path="/apply" element={<ProductStep />} />
        <Route path="/apply/business" element={<BusinessStep />} />
        <Route path="/apply/details" element={<DetailsStep />} />
        <Route path="/apply/documents" element={<DocumentsStep />} />
        <Route path="/apply/consent" element={<ConsentStep />} />
        <Route path="/apply/done/:ref" element={<Confirmation />} />
        <Route path="/track" element={<Tracker />} />
        <Route path="/track/:ref" element={<Tracker />} />
        <Route path="/kyc/:ref/:directorId" element={<KycFlow />} />
        <Route path="*" element={<Navigate to="/apply" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
