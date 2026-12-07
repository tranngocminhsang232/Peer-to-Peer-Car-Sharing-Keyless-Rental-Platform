'use client';

import React, { useEffect, useRef, useState } from 'react';
import { formatDate, parseDateInput } from '../lib/format-date';

type DateSegmentKey = 'day' | 'month' | 'year';

interface DateSegmentMeta {
  key: DateSegmentKey;
  placeholder: string;
  start: number;
  end: number;
  maxLen: number;
  min: number;
  max: number;
}

const MASK = 'dd/mm/yyyy';
const MASK_REGEX = /^(?:\d{2}|dd)\/(?:\d{2}|mm)\/(?:\d{4}|yyyy)$/;

// Offsets inside "dd/mm/yyyy" (length 10)
const SEGMENTS: DateSegmentMeta[] = [
  { key: 'day', placeholder: 'dd', start: 0, end: 2, maxLen: 2, min: 1, max: 31 },
  { key: 'month', placeholder: 'mm', start: 3, end: 5, maxLen: 2, min: 1, max: 12 },
  { key: 'year', placeholder: 'yyyy', start: 6, end: 10, maxLen: 4, min: 1900, max: 2100 },
];

function getSegment(idx: number): DateSegmentMeta {
  const clamped = Math.max(0, Math.min(SEGMENTS.length - 1, idx));
  return SEGMENTS[clamped]!;
}

function segmentIndexFromCaret(pos: number | null): number {
  const p = pos ?? 0;
  for (let i = 0; i < SEGMENTS.length; i++) {
    if (p <= getSegment(i).end) return i;
  }
  return SEGMENTS.length - 1;
}

interface DateSegmentInputProps {
  id?: string;
  name?: string;
  value: string;
  min?: string;
  required?: boolean;
  className?: string;
  calendarAriaLabel: string;
  onChange: (isoDate: string) => void;
}

export function DateSegmentInput({
  id,
  name,
  value,
  min,
  required,
  className,
  calendarAriaLabel,
  onChange,
}: DateSegmentInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pickerRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState(() => (value ? formatDate(value) : MASK));
  const [activeSegIdx, setActiveSegIdx] = useState<number>(0);
  const digitBufferRef = useRef<string>('');

  useEffect(() => {
    if (value) {
      setText(formatDate(value));
    } else if (value === '') {
      setText((prev) => (!prev || parseDateInput(prev) !== null ? MASK : prev));
    }
  }, [value]);

  const selectSegment = (idx: number) => {
    const clamped = Math.max(0, Math.min(SEGMENTS.length - 1, idx));
    setActiveSegIdx(clamped);
    digitBufferRef.current = '';
    const seg = getSegment(clamped);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el && document.activeElement === el && MASK_REGEX.test(el.value)) {
        el.setSelectionRange(seg.start, seg.end);
      }
    });
  };

  const commitText = (nextText: string, nextSegIdx?: number) => {
    setText(nextText);
    const parsed = parseDateInput(nextText);
    onChange(parsed ?? '');
    if (typeof nextSegIdx === 'number') {
      selectSegment(nextSegIdx);
    }
  };

  const replaceSegmentSlice = (baseText: string, seg: DateSegmentMeta, sliceText: string) =>
    baseText.slice(0, seg.start) + sliceText + baseText.slice(seg.end);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (!MASK_REGEX.test(text)) return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectSegment(activeSegIdx - 1);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === '/') {
      e.preventDefault();
      selectSegment(activeSegIdx + 1);
      return;
    }

    const seg = getSegment(activeSegIdx);

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      digitBufferRef.current = '';
      const rawSeg = text.slice(seg.start, seg.end);
      let nextNum: number;
      if (!/^\d+$/.test(rawSeg)) {
        nextNum = seg.key === 'year' ? new Date().getFullYear() : seg.min;
      } else {
        const cur = Number(rawSeg);
        const delta = e.key === 'ArrowUp' ? 1 : -1;
        nextNum = cur + delta;
        if (nextNum > seg.max) nextNum = seg.min;
        if (nextNum < seg.min) nextNum = seg.max;
      }
      const padded = String(nextNum).padStart(seg.maxLen, '0').slice(-seg.maxLen);
      commitText(replaceSegmentSlice(text, seg, padded), activeSegIdx);
      return;
    }

    if (/^\d$/.test(e.key)) {
      e.preventDefault();
      const nextBuf = (digitBufferRef.current + e.key).slice(-seg.maxLen);
      digitBufferRef.current = nextBuf;

      const num = Number(nextBuf);
      const shouldAdvance =
        nextBuf.length >= seg.maxLen ||
        (seg.key === 'day' && num > 3) ||
        (seg.key === 'month' && num > 1);

      const clampedNum =
        shouldAdvance && num < seg.min ? seg.min : shouldAdvance && num > seg.max ? seg.max : num;

      const padded = String(clampedNum).padStart(seg.maxLen, '0');
      const nextText = replaceSegmentSlice(text, seg, padded);
      setText(nextText);
      const parsed = parseDateInput(nextText);
      onChange(parsed ?? '');

      if (shouldAdvance && activeSegIdx < SEGMENTS.length - 1) {
        selectSegment(activeSegIdx + 1);
      } else {
        requestAnimationFrame(() => {
          const el = inputRef.current;
          if (el && document.activeElement === el) {
            el.setSelectionRange(seg.start, seg.end);
          }
        });
      }
      return;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      digitBufferRef.current = '';
      commitText(replaceSegmentSlice(text, seg, seg.placeholder), activeSegIdx);
    }
  };

  const isPlaceholderOnly = text === MASK;

  return (
    <div
      className={
        className ??
        'relative flex items-center rounded-lg border border-slate-300 bg-white transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20'
      }
    >
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        required={required}
        placeholder="dd/mm/yyyy"
        value={text}
        onClick={(e) => {
          if (MASK_REGEX.test(e.currentTarget.value)) {
            selectSegment(segmentIndexFromCaret(e.currentTarget.selectionStart));
          }
        }}
        onFocus={(e) => {
          if (MASK_REGEX.test(e.currentTarget.value)) {
            selectSegment(segmentIndexFromCaret(e.currentTarget.selectionStart));
          }
        }}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          const raw = e.target.value;
          if (!raw.trim()) {
            setText(MASK);
            onChange('');
            return;
          }
          setText(raw);
          const parsed = parseDateInput(raw);
          onChange(parsed ?? '');
        }}
        onBlur={() => {
          digitBufferRef.current = '';
          const parsed = parseDateInput(text);
          if (parsed) {
            setText(formatDate(parsed));
          } else if (!text.trim()) {
            setText(MASK);
          }
        }}
        className={`w-full bg-transparent px-3 py-2 pr-9 text-sm tabular-nums selection:bg-blue-600 selection:text-white focus:outline-none ${
          isPlaceholderOnly ? 'text-slate-400' : 'text-slate-800'
        }`}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={calendarAriaLabel}
        onClick={() => {
          try {
            pickerRef.current?.showPicker?.();
          } catch {
            pickerRef.current?.focus();
          }
        }}
        className="absolute right-2 flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
          />
        </svg>
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        min={min}
        value={value}
        onChange={(e) => {
          const val = e.target.value;
          onChange(val);
          setText(val ? formatDate(val) : MASK);
        }}
        className="pointer-events-none absolute right-2 h-6 w-6 opacity-0"
      />
    </div>
  );
}
