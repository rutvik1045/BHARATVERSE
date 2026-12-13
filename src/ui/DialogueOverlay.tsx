// GDD §8.7 — dialogue panel. Typewriter at 40 chars/s, tap/click to complete,
// options with locked styling, "Step away" always visible.
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  advanceDialogue,
  chooseDialogue,
  closeDialogue,
} from '../game/dialogue/dialogueController';
import { useDialogueStore } from '../game/dialogue/dialogueStore';
import { useSettingsStore } from '../store/useSettingsStore';

const CHARS_PER_SECOND = 40;

export function DialogueOverlay() {
  const open = useDialogueStore((state) => state.open);
  const speakerName = useDialogueStore((state) => state.speakerName);
  const page = useDialogueStore((state) => state.page);
  const pageIndex = useDialogueStore((state) => state.pageIndex);
  const pageCount = useDialogueStore((state) => state.pageCount);
  const options = useDialogueStore((state) => state.options);
  const reducedMotion = useSettingsStore((state) => state.reducedMotion);
  const typewriterSpeed = useSettingsStore((state) => state.typewriterSpeed);
  const subtitleSize = useSettingsStore((state) => state.subtitleSize);

  const [shown, setShown] = useState(0);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    if (reducedMotion || typewriterSpeed === 'instant') {
      setShown(page.length);
      return;
    }
    setShown(0);
    timer.current = window.setInterval(() => {
      setShown((current) => {
        if (current >= page.length) {
          if (timer.current !== null) window.clearInterval(timer.current);
          return current;
        }
        return current + Math.max(1, Math.round(CHARS_PER_SECOND / 40));
      });
    }, 24);
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
      timer.current = null;
    };
  }, [page, open, reducedMotion, typewriterSpeed]);

  const complete = shown >= page.length;

  const onAdvance = useCallback(() => {
    if (!open) return;
    if (!complete) {
      setShown(page.length);
      return;
    }
    advanceDialogue();
  }, [complete, open, page.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3' || event.code === 'Digit4') {
        const index = Number(event.code.slice(5)) - 1;
        if (options[index] && !options[index].locked) chooseDialogue(index);
        event.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, options]);

  if (!open) return null;

  return (
    <div className="dialogue" onClick={onAdvance} role="dialog" aria-label={`Dialogue with ${speakerName}`}>
      <div className={`dialogue__panel dialogue__panel--text-${subtitleSize.toLowerCase()}`}>
        <p className="dialogue__speaker">{speakerName}</p>

        <p className="dialogue__text">
          {page.slice(0, shown)}
          {!complete && <span className="dialogue__caret">▍</span>}
        </p>

        {options.length > 0 && complete && (
          <ul className="dialogue__options">
            {options.map((option, index) => (
              <li key={`${option.text}_${index}`}>
                <button
                  type="button"
                  className={`dialogue__option${option.locked ? ' is-locked' : ''}`}
                  disabled={option.locked}
                  onClick={(event) => {
                    event.stopPropagation();
                    chooseDialogue(index);
                  }}
                >
                  <span className="dialogue__index">{index + 1}</span>
                  <span>{option.text}</span>
                  {option.locked && <span className="dialogue__lock">locked</span>}
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="dialogue__footer">
          <span className="dialogue__page">
            {pageCount > 1 ? `${pageIndex + 1}/${pageCount}` : 'E to continue'}
          </span>
          <button
            type="button"
            className="dialogue__step-away"
            onClick={(event) => {
              event.stopPropagation();
              closeDialogue();
            }}
          >
            Step away
          </button>
        </div>
      </div>
    </div>
  );
}
