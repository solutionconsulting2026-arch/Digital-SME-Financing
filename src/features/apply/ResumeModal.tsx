import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiClientError } from '../../lib/api';
import { formatMYPhone } from '../../lib/format';
import { isValidBRN, isValidMYMobile } from '../../lib/validation';
import { useDraftStore } from '../../store/draftStore';
import { Button } from '../../components/Button';
import { Field, inputBaseClass } from '../../components/Field';
import { OtpInput } from '../../components/OtpInput';
import { SheetModal } from '../../components/SheetModal';

interface ResumeModalProps {
  open: boolean;
  onClose: () => void;
}

export function ResumeModal({ open, onClose }: ResumeModalProps) {
  const navigate = useNavigate();
  const loadDraft = useDraftStore((s) => s.loadDraft);

  const [brn, setBrn] = useState('');
  const [mobile, setMobile] = useState('+60 ');
  const [otpPhase, setOtpPhase] = useState(false);
  const [requestId, setRequestId] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidBRN(brn)) {
      setError('Please enter a valid 12-digit SSM Business Registration No.');
      return;
    }
    if (!isValidMYMobile(mobile)) {
      setError('Please enter a valid Malaysian mobile number starting with 1 (e.g. +60 12-345 6789).');
      return;
    }

    setLoading(true);
    try {
      const res = await api.sendOtp(mobile);
      setRequestId(res.requestId);
      setOtpPhase(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndResume = async () => {
    if (otp.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const verified = await api.verifyOtp(requestId, otp);
      const draft = await api.getDraft(brn.replace(/\D/g, ''), mobile, verified.token);
      loadDraft(draft);
      onClose();
      const target =
        draft.step === 'details'
          ? '/apply/details'
          : draft.step === 'documents'
            ? '/apply/documents'
            : draft.step === 'consent'
              ? '/apply/consent'
              : '/apply/business';
      navigate(target);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'No saved draft matched those details.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Resume your application"
      description="Enter your Business Registration No. and mobile number to continue where you left off."
    >
      {!otpPhase ? (
        <form onSubmit={handleSendOtp} className="space-y-4">
          <Field
            id="resume-brn"
            label="Business Registration No. (BRN)"
            hint="12-digit SSM format, e.g. 201901031904"
            required
          >
            <input
              id="resume-brn"
              type="text"
              inputMode="numeric"
              maxLength={12}
              value={brn}
              onChange={(e) => setBrn(e.target.value.replace(/\D/g, '').slice(0, 12))}
              placeholder="201901031904"
              className={`${inputBaseClass} tabular-nums`}
            />
          </Field>

          <Field id="resume-mobile" label="Applicant mobile number" required>
            <input
              id="resume-mobile"
              type="tel"
              inputMode="tel"
              value={mobile}
              onChange={(e) => setMobile(formatMYPhone(e.target.value))}
              placeholder="+60 12-345 6789"
              className={`${inputBaseClass} tabular-nums`}
            />
          </Field>

          {error && (
            <p role="alert" className="text-12 font-medium text-danger">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={loading}>
              Send OTP
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <p className="text-14 text-muted">
            Enter the 6-digit code sent to <strong className="text-ink">{mobile}</strong>.
          </p>
          {import.meta.env.VITE_DEMO_MODE === 'true' && (
            <p className="inline-flex rounded-full bg-primary-soft px-3 py-1 text-12 font-medium text-primary">
              Demo OTP: 123456
            </p>
          )}
          <OtpInput value={otp} onChange={setOtp} error={error || undefined} idPrefix="resume-otp" />
          <div className="flex justify-between gap-2 pt-2">
            <Button variant="ghost" onClick={() => setOtpPhase(false)}>
              Change details
            </Button>
            <Button onClick={handleVerifyAndResume} loading={loading}>
              Verify &amp; resume
            </Button>
          </div>
        </div>
      )}
    </SheetModal>
  );
}
