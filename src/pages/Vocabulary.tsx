import { BookA, CheckCircle2, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useLocalModels } from "../components/useLocalModels";
import { useT } from "../i18n/context";
import { LOCAL } from "../lib/api";
import { parseWords } from "../lib/vocabulary";
import { useHablar } from "../state";
import { Button, Card, Chip, Input } from "../ui";

const EXAMPLES = ["Hembitec", "Kubernetes", "Plougastel", "Groq"];

export function Vocabulary() {
  const { t } = useT();
  const { settings, update } = useHablar();
  const [draft, setDraft] = useState("");
  const words = parseWords(settings.vocabulary);
  // Parakeet transcribes without hints: say so rather than let words pile up unused.
  const local = useLocalModels();
  const model = settings.provider === LOCAL ? local.chosen : undefined;
  const other = local.models.find((m) => m.supportsVocabulary);
  const ignored = model && !model.supportsVocabulary && other;

  const save = (next: string[]) => update({ vocabulary: next.join(", ") });

  const add = (event?: FormEvent) => {
    event?.preventDefault();
    const added = parseWords(draft);
    if (added.length === 0) return;
    save(parseWords([...words, ...added].join(",")));
    setDraft("");
  };

  return (
    <>
      <header className="rise mb-6 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-title text-text">{t("vocabulary.title")}</h1>
          <p className="mt-1.5 max-w-[52ch] text-[14px] text-text-2">{t("vocabulary.hint")}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-surface px-3 py-1.5 font-mono text-[11.5px] whitespace-nowrap text-accent-text shadow-[inset_0_0_0_1px_var(--border)]">
          <CheckCircle2 className="size-3.5" />
          {t("vocabulary.activeCount", { n: words.length })}
        </span>
      </header>

      {ignored && (
        <p className="rise mb-4 rounded-xl bg-warning-soft px-3.5 py-2.5 text-[12.5px] leading-snug text-text">
          {t("local.vocabularyIgnored", { model: model.name, other: other.name })}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card className="rise flex flex-col gap-5">
            <form onSubmit={add} className="flex gap-2">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t("vocabulary.placeholder")}
                autoFocus
              />
              <Button type="submit" variant="primary" disabled={!draft.trim()} className="h-11">
                <Plus className="size-4" />
                {t("vocabulary.add")}
              </Button>
            </form>

            {words.length > 0 ? (
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-2">
                  {words.map((word) => (
                    <Chip
                      key={word}
                      removeLabel={t("vocabulary.remove", { word })}
                      onRemove={() => save(words.filter((w) => w !== word))}
                    >
                      {word}
                    </Chip>
                  ))}
                </div>
                <p className="text-[12px] text-text-3">{t("vocabulary.count", { n: words.length })}</p>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] text-text-3">{t("vocabulary.empty")}</span>
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => save([example])}
                    className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[13px] text-text-2 shadow-[inset_0_0_0_1px_var(--border-strong)] hover:text-text"
                  >
                    <Plus className="size-3.5" />
                    {example}
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        <aside className="lg:col-span-4">
          <Card className="rise flex flex-col gap-3" >
            <header className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-surface-2 text-accent">
                <BookA className="size-[18px]" strokeWidth={1.9} />
              </span>
              <h2 className="font-display text-[19px] leading-tight text-text">{t("vocabulary.how.title")}</h2>
            </header>
            <ol className="flex flex-col gap-3">
              {["step1", "step2", "step3"].map((step, i) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-[11px] text-accent-text">{i + 1}.</span>
                  <p className="text-[12.5px] leading-relaxed text-text-2">
                    {t(`vocabulary.how.${step}`)}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </>
  );
}
