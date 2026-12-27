import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/components/legal-page';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/privacy')({ head: () => pageHead('Privacy policy', 'How Quizlith uses account details, questions, browser allowances and referral data.'), component: () => <LegalPage kind="privacy" /> });
