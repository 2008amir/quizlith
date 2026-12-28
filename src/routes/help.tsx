import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowUpRight, LifeBuoy, MessageSquare, Puzzle } from 'lucide-react';
import { PublicLayout, PageIntro } from '@/components/public-layout';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { pageHead } from '@/lib/membership';

export const Route = createFileRoute('/help')({
  head: () => pageHead('Support', 'Find help with Quizlith accounts, the Chrome extension, answer counts and study settings. No sign-in needed.'),
  component: PublicSupport,
});

const questions = [
  { question: 'How do I use the extension shortcut?', answer: 'Open your quiz page and press Ctrl+Shift+2 to request an answer. If Chrome has assigned that shortcut to something else, open chrome://extensions/shortcuts and check the Quizlith shortcut. Reload your quiz page after updating the extension.' },
  { question: 'Why do the website and extension show different sign-in states?', answer: 'Use the published Quizlith website with the latest extension, rather than a preview website. Reload the website and quiz page after installing or updating. The website and extension are designed to share the same sign-in and sign-out.' },
  { question: 'What do the answer counts mean?', answer: 'Total used is the number of successful answers used by your account. Today’s used shows successful answers used today, with the day changing at midnight UTC. Remaining shows the answers available to you. Counts update automatically.' },
  { question: 'How do I change typing and cursor movement?', answer: 'Use the settings in your portal or the extension to change human-like typing, typing speed and the objective moving arrow. These preferences are shared. The moving-arrow switch applies to objective answers; essay answers always use the moving arrow.' },
  { question: 'How do I report an incorrect answer?', answer: 'Send the full question, every answer option, the answer Quizlith gave and the answer you expected. Include a screenshot if helpful in your private member support chat. Never include passwords or sensitive information.' },
  { question: 'What if I cannot sign in?', answer: 'Use “Forgot password?” on the Quizlith login page. If you still need help, use the contact page without signing in and describe what happened. Do not send your password.' },
];

function PublicSupport() {
  return <PublicLayout>
    <main className="mx-auto max-w-6xl px-5 py-16">
      <PageIntro eyebrow="WE’RE HERE TO HELP" title="Support, without the sign-in." description="Find a quick answer, get help with the extension, or reach the Quizlith team. This page is open to everyone." />
      <div className="grid gap-5 md:grid-cols-3">
        <section className="flex flex-col rounded-2xl border border-border bg-card p-7">
          <MessageSquare size={28} className="text-primary" />
          <h2 className="mt-5 font-display text-xl font-semibold">Contact the team</h2>
          <p className="mt-3 mb-6 flex-1 text-sm leading-7 text-muted-foreground">Can’t access your account or have a general question? Send a message without signing in.</p>
          <Button asChild><Link to="/contacts">Send a message <ArrowUpRight size={16} /></Link></Button>
        </section>
        <section className="flex flex-col rounded-2xl border border-border bg-card p-7">
          <LifeBuoy size={28} className="text-primary" />
          <h2 className="mt-5 font-display text-xl font-semibold">Private member support</h2>
          <p className="mt-3 mb-6 flex-1 text-sm leading-7 text-muted-foreground">Already have an account? Sign in to continue your private conversation and attach screenshots or files.</p>
          <Button variant="outline" asChild><Link to="/support">Open support chat <ArrowUpRight size={16} /></Link></Button>
        </section>
        <section className="flex flex-col rounded-2xl border border-border bg-card p-7">
          <Puzzle size={28} className="text-primary" />
          <h2 className="mt-5 font-display text-xl font-semibold">Extension help</h2>
          <p className="mt-3 mb-6 flex-1 text-sm leading-7 text-muted-foreground">After installing an update, reload the extension in Chrome and reload your quiz page. Check the answers below for common issues.</p>
          <Button variant="outline" asChild><Link to="/">Visit the home page <ArrowUpRight size={16} /></Link></Button>
        </section>
      </div>
      <section className="mt-14 max-w-3xl" aria-labelledby="support-questions">
        <p className="eyebrow">QUICK ANSWERS</p>
        <h2 id="support-questions" className="mt-3 mb-5 font-display text-3xl font-semibold">Frequently asked questions</h2>
        <Accordion type="single" collapsible>
          {questions.map(({ question, answer }) => <AccordionItem key={question} value={question} className="border-border">
            <AccordionTrigger className="gap-4 py-5 text-base">{question}</AccordionTrigger>
            <AccordionContent className="text-sm leading-7 text-muted-foreground">{answer}</AccordionContent>
          </AccordionItem>)}
        </Accordion>
      </section>
    </main>
  </PublicLayout>;
}