import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircleQuestion, Phone, Send, Sparkles, X } from 'lucide-react';
import { theme } from '../../theme';
import { answerFaq, suggestionsFor, type FaqAnswer } from '../../lib/faq';
import { useDraftStore } from '../../store/draftStore';

interface Msg {
  id: number;
  from: 'bot' | 'user';
  text: string;
  answer?: FaqAnswer;
}

/** Bullet lines ("• ...") render as a list; other lines as paragraphs. */
function RichText({ text }: { text: string }) {
  const lines = text.split('\n');
  const out: JSX.Element[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      out.push(
        <ul key={`u${out.length}`} className="my-1 list-disc space-y-0.5 pl-4">
          {bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      );
      bullets = [];
    }
  };
  for (const l of lines) {
    if (l.startsWith('• ')) bullets.push(l.slice(2));
    else {
      flush();
      out.push(
        <p key={`p${out.length}`} className="my-1 first:mt-0 last:mb-0">
          {l}
        </p>
      );
    }
  }
  flush();
  return <>{out}</>;
}

/**
 * FAQ assistant: a floating chat on every page of the journey. Answers common
 * questions from a curated knowledge base, personalised with the customer's draft
 * (product, amount, tenure). Hands over to a specialist when it has no answer.
 */
export function FaqAssistant() {
  const location = useLocation();
  const draft = useDraftStore((s) => s.draft);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const nextId = useRef(1);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hidden = location.pathname.startsWith('/kyc');
  const suggestions = suggestionsFor(location.pathname);

  useEffect(() => {
    if (open && msgs.length === 0) {
      const name = draft.company.name ? ` for ${draft.company.name}` : '';
      setMsgs([
        {
          id: nextId.current++,
          from: 'bot',
          text: `Hi! I'm the ${theme.brand.shortName} SME Financing assistant. Ask me anything about your application${name}: eligibility, documents, rates, timelines or the next steps.`,
        },
      ]);
    }
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, typing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (hidden) return null;

  const ask = (q: string) => {
    const question = q.trim();
    if (!question || typing) return;
    setInput('');
    setMsgs((m) => [...m, { id: nextId.current++, from: 'user', text: question }]);
    setTyping(true);
    const answer = answerFaq(question, {
      productId: draft.productId,
      // Amount and tenure are the customer's own only once they have set them at step 3.
      amount: draft.financing.aiConfidence ? draft.financing.amount : undefined,
      tenureMonths: draft.financing.aiConfidence ? draft.financing.tenureMonths : undefined,
      companyName: draft.company.name,
      path: location.pathname,
    });
    setTimeout(() => {
      setTyping(false);
      setMsgs((m) => [...m, { id: nextId.current++, from: 'bot', text: answer.text, answer }]);
    }, 450);
  };

  const last = [...msgs].reverse().find((m) => m.from === 'bot');
  const chips = last?.answer?.followUps ?? (msgs.length <= 1 ? suggestions : []);

  return (
    <>
      {!open && (
        <button
          type="button"
          data-testid="faq-launcher"
          onClick={() => setOpen(true)}
          aria-label="Ask a question"
          className="fixed bottom-24 right-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-primary pl-4 pr-5 text-14 font-semibold text-white shadow-lg shadow-primary/30 transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 sm:bottom-6 sm:right-6"
        >
          <MessageCircleQuestion className="h-5 w-5" aria-hidden="true" />
          <span>Ask us</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="SME Financing assistant"
          data-testid="faq-panel"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-2xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:max-h-[calc(100dvh-3rem)] sm:w-[400px] sm:rounded-2xl"
        >
          <header className="flex items-center gap-3 bg-primary px-4 py-3 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-14 font-semibold leading-tight">SME Financing Assistant</p>
              <p className="flex items-center gap-1.5 text-12 text-white/80">
                <span className="h-2 w-2 rounded-full bg-emerald-300" aria-hidden="true" /> Online · replies instantly
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              data-testid="faq-close"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-bg px-4 py-4" aria-live="polite">
            {msgs.map((m) =>
              m.from === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-14 text-white">{m.text}</p>
                </div>
              ) : (
                <div key={m.id} className="flex justify-start" data-testid="faq-bot-msg">
                  <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-line bg-surface px-3.5 py-2.5 text-14 text-ink">
                    <RichText text={m.text} />
                    {m.answer?.link && (
                      <Link
                        to={m.answer.link.to}
                        onClick={() => setOpen(false)}
                        className="mt-2 inline-flex text-14 font-semibold text-primary hover:underline"
                      >
                        {m.answer.link.label} →
                      </Link>
                    )}
                    {m.answer?.id === 'fallback' || m.answer?.id === 'contact' ? (
                      <a
                        href={`tel:${theme.brand.supportPhone.replace(/\s+/g, '')}`}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-primary/30 px-2.5 py-1.5 text-12 font-semibold text-primary hover:bg-primary-soft"
                      >
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" /> Call {theme.brand.supportPhone}
                      </a>
                    ) : null}
                  </div>
                </div>
              )
            )}
            {typing && (
              <div className="flex justify-start" aria-label="Assistant is typing">
                <div className="flex gap-1 rounded-2xl rounded-bl-md border border-line bg-surface px-3.5 py-3">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-muted/60" style={{ animationDelay: `${i * 120}ms` }} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {chips.length > 0 && !typing && (
            <div className="flex flex-wrap gap-2 border-t border-line bg-surface px-4 pt-3" data-testid="faq-chips">
              {chips.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => ask(c)}
                  className="rounded-full border border-primary/30 bg-primary-soft/40 px-3 py-1.5 text-12 font-medium text-primary hover:bg-primary-soft"
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="flex items-center gap-2 bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"
          >
            <label htmlFor="faq-input" className="sr-only">
              Your question
            </label>
            <input
              id="faq-input"
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question…"
              maxLength={300}
              autoComplete="off"
              className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3.5 text-16 sm:text-14 text-ink placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!input.trim() || typing}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white hover:bg-primary-hover disabled:opacity-40"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          <p className="bg-surface px-4 pb-2 text-center text-[11px] text-muted">
            General information only. Your offer letter sets the final terms.
          </p>
        </section>
      )}
    </>
  );
}
