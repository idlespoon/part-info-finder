'use client';

import { submitFeedback } from '@/app/account/actions';
import { ActionForm } from './ActionForm';
import { Checkbox, inputClass } from './fields';

/** With a part, asks whether the part was right. Without one, takes general feedback. */
export function FeedbackForm({ partId, signedIn }: { partId?: string; signedIn: boolean }) {
  return (
    <ActionForm action={submitFeedback} submitLabel="Send feedback" resetOnSuccess>
      {partId ? (
        <>
          <input type="hidden" name="kind" value="part_match" />
          <input type="hidden" name="partId" value={partId} />
          <fieldset className="text-sm">
            <legend className="font-medium">Was this the part you needed?</legend>
            <div className="mt-2 flex flex-wrap gap-4">
              {[
                ['right', 'Yes'],
                ['partly', 'Close, but not exact'],
                ['wrong', 'No'],
              ].map(([value, label]) => (
                <label key={value} className="flex items-center gap-2">
                  <input type="radio" name="verdict" value={value} required />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      ) : (
        <label className="block text-sm font-medium">
          What is it about?
          <select name="kind" className={inputClass} defaultValue="idea">
            <option value="idea">An idea or request</option>
            <option value="problem">Something is wrong or confusing</option>
          </select>
        </label>
      )}
      <label className="block text-sm font-medium">
        {partId ? 'What was right or wrong? (optional)' : 'Your feedback'}
        <textarea name="comment" rows={3} maxLength={2000} required={!partId} className={inputClass} />
      </label>
      <Checkbox name="mayPublish">You may show this comment on the site.</Checkbox>
      {signedIn && <Checkbox name="mayContact">You may email me about this.</Checkbox>}
    </ActionForm>
  );
}
