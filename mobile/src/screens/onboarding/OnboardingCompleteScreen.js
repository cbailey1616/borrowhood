import { useRef, useState } from 'react';
import OnboardingLayout from '../../components/OnboardingLayout';
import { useAuth } from '../../context/AuthContext';
import useNavigationTask from '../../hooks/useNavigationTask';
import api from '../../services/api';

// Existing accounts can resume here from an older setup or verification flow.
// New accounts finish on the neighborhood screen.
export default function OnboardingCompleteScreen({ navigation }) {
  const { user, refreshUser } = useAuth();
  const startTask = useNavigationTask(navigation, user?.id);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const finish = async () => {
    if (submitting.current) return;
    const isCurrent = startTask();
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      await api.completeOnboarding();
      if (isCurrent()) await refreshUser();
    } catch {
      if (isCurrent()) setError('Could not finish setup. Please try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  return <OnboardingLayout
    title={user?.city ? `Browse near ${user.city}` : 'Browse nearby items'}
    description="You can change your neighborhood from Profile."
    buttonTestID="Onboarding.Complete.startExploring" buttonLabel="Continue to Borrowhood"
    busy={busy} error={error} onContinue={finish} />;
}
