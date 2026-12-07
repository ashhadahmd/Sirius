import { parse, type HTMLElement } from 'node-html-parser';
import { PortalError } from './errors';
import type { ClassSlot, FeeBank, FeeSummary, LectureRecord, UserProfile } from './types';

const clean = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
const textOf = (el?: HTMLElement | null) => clean(el?.text);

function mainOf(html: string, page: string): HTMLElement {
  const root = parse(html);
  const main = root.querySelector('main#main-content') ?? root.querySelector('main');
  if (!main) throw new PortalError(`Couldn't read the portal's ${page} page.`);
  return main;
}

function labelled(scope: HTMLElement | null | undefined, rowSel: string, labelSel: string, valueSel: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of scope?.querySelectorAll(rowSel) ?? []) {
    const key = textOf(row.querySelector(labelSel)).toLowerCase();
    if (key && !(key in out)) out[key] = textOf(row.querySelector(valueSel));
  }
  return out;
}

/** "ASHHAD AHMED" → "Ashhad Ahmed"; "SUBMITTED" → "Submitted". */
export function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, sep: string, c: string) => sep + c.toUpperCase());
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "Tue, 01 Dec 2026", "07 December 2026" → "2026-12-01". */
export function isoDate(raw: string): string | undefined {
  const m = raw.match(/(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\.?\s+(\d{4})/);
  if (!m) return undefined;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  return month < 0 ? undefined : `${m[3]}-${pad(month + 1)}-${pad(Number(m[1]))}`;
}

/** "08:50 - 09:40" → ["08:50", "09:40"]. */
function timeRange(raw: string): [string, string] | null {
  const m = raw.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  return m ? [`${pad(Number(m[1]))}:${m[2]}`, `${pad(Number(m[3]))}:${m[4]}`] : null;
}

/** "PKR 132,000" → { currency: "PKR", amount: 132000 }. */
function money(raw: string): { currency: string; amount: number } | null {
  const m = raw.match(/([A-Z]{3})?\s*([\d,]+(?:\.\d+)?)/);
  if (!m) return null;
  return { currency: m[1] ?? 'PKR', amount: Number(m[2].replace(/,/g, '')) };
}

const toInt = (raw: string) => {
  const n = parseInt(raw.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : 0;
};

/** The portal's numeric course id, from links like /student/Course/1368. */
const courseIdOf = (href?: string) => href?.match(/\/Course\/(\d+)/i)?.[1];

/** /student: name, roll number, program, semester, term and section. */
export function parseDashboard(html: string): UserProfile {
  const main = mainOf(html, 'dashboard');
  const fields = labelled(main.querySelector('.student-academic-profile'), 'div', 'span', 'strong');
  const regNo = fields['roll no.'] ?? fields['roll no'];
  if (!regNo) throw new PortalError("Couldn't read your details from the portal dashboard.");

  const welcome = textOf(main.querySelector('.page-heading h1')).match(/welcome back,\s*(.+)/i)?.[1];
  return {
    name: welcome ? titleCase(welcome) : undefined,
    regNo,
    program: fields['program'] ?? '',
    semester: fields['semester']?.replace(/\s*semester$/i, '') || undefined,
    term: fields['semester type'] || undefined,
    section: fields['section'] || undefined,
    status: '',
  };
}

export type PortalCourse = {
  id: string;
  code: string;
  name: string;
  creditHours?: number;
  section?: string;
  teacher?: string;
};

export function parseCourses(html: string): PortalCourse[] {
  const main = mainOf(html, 'courses');
  const cards = main.querySelectorAll('article.course-overview-card');
  if (!cards.length && !main.querySelector('.course-list-grid, .page-heading')) {
    throw new PortalError("Couldn't read your courses from the portal.");
  }
  const courses: PortalCourse[] = [];
  for (const card of cards) {
    const id = courseIdOf(card.querySelector('a[href*="/Course/"]')?.getAttribute('href'));
    const code = textOf(card.querySelector('.course-overview-card__topline .eyebrow'));
    if (!id || !code) continue;
    const course: PortalCourse = { id, code, name: textOf(card.querySelector('h2')) };
    for (const part of textOf(card.querySelector('p')).split('|').map(clean).filter(Boolean)) {
      const credits = part.match(/^(\d+(?:\.\d+)?)\s*credit/i);
      const section = part.match(/^section\s+(.+)$/i);
      if (credits) course.creditHours = Number(credits[1]);
      else if (section) course.section = section[1];
      else course.teacher = part;
    }
    courses.push(course);
  }
  return courses;
}

export type PortalAttendance = {
  id: string;
  code: string;
  name: string;
  /** Classes counted towards the percentage (the portal's "Taken"). */
  taken: number;
  present: number;
  absent: number;
  lateReg: number;
  /** Newest first, as the portal lists them. */
  lectures: LectureRecord[];
};

function lectureStatus(raw: string): LectureRecord['status'] | null {
  if (/late\s*reg/i.test(raw)) return 'LR';
  if (/present/i.test(raw)) return 'P';
  if (/absent/i.test(raw)) return 'A';
  if (/late/i.test(raw)) return 'L';
  return null;
}

export function parseAttendance(html: string): PortalAttendance[] {
  const main = mainOf(html, 'attendance');
  const cards = main.querySelectorAll('article.cw-attendance');
  if (!cards.length && !main.querySelector('.cw-tiles, .page-heading')) {
    throw new PortalError("Couldn't read your attendance from the portal.");
  }
  const out: PortalAttendance[] = [];
  for (const card of cards) {
    const link = card.querySelector('a[href*="/Course/"]');
    const id = courseIdOf(link?.getAttribute('href'));
    if (!id) continue;
    const counts = labelled(card.querySelector('dl.cw-counts'), 'div', 'dt', 'dd');
    const lectures: LectureRecord[] = [];
    for (const row of card.querySelectorAll('table.cw-table tbody tr')) {
      const cells = row.querySelectorAll('td').map(textOf);
      const status = lectureStatus(row.getAttribute('data-status') ?? cells[3] ?? '');
      const date = isoDate(cells[1] ?? '');
      if (!status || !date) continue;
      const times = timeRange(cells[2] ?? '');
      lectures.push({
        date,
        status,
        classNumber: toInt(cells[0] ?? '') || undefined,
        startTime: times?.[0],
        endTime: times?.[1],
      });
    }
    out.push({
      id,
      code: textOf(link),
      name: textOf(card.querySelector('.cw-attendance__head .cw-muted')),
      taken: toInt(counts['taken'] ?? ''),
      present: toInt(counts['present'] ?? ''),
      absent: toInt(counts['absent'] ?? ''),
      lateReg: toInt(counts['late reg.'] ?? counts['late reg'] ?? ''),
      lectures,
    });
  }
  return out;
}

const WEEKDAYS: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

export function parseTimetable(html: string): ClassSlot[] {
  const main = mainOf(html, 'timetable');
  const table = main.querySelector('table.timetable-calendar__table');
  if (!table) {
    if (main.querySelector('.timetable-page')) return []; // No timetable published.
    throw new PortalError("Couldn't read your timetable from the portal.");
  }

  const days = table.querySelectorAll('thead th.timetable-calendar__day-heading').map((th) => WEEKDAYS[textOf(th.querySelector('strong')).slice(0, 3).toLowerCase()]);
  const rows = table.querySelectorAll('tbody tr');
  const periods = rows.map((tr) => timeRange(textOf(tr.querySelector('th'))));

  const slots: ClassSlot[] = [];
  const ids = new Set<string>();
  const covered = days.map(() => 0);
  rows.forEach((tr, r) => {
    const cells = tr.querySelectorAll('td');
    let next = 0;
    for (let col = 0; col < days.length; col++) {
      if (covered[col] > 0) {
        covered[col]--;
        continue;
      }
      const td = cells[next++];
      if (!td) break;
      const span = Math.max(1, toInt(td.getAttribute('rowspan') ?? '1') || 1);
      covered[col] = span - 1;
      const start = periods[r]?.[0];
      const end = periods[Math.min(r + span - 1, periods.length - 1)]?.[1];
      const day = days[col];
      if (day === undefined || !start || !end) continue;
      for (const event of td.querySelectorAll('article.timetable-event')) {
        const courseCode = textOf(event.querySelector('small'));
        const courseName = textOf(event.querySelector('strong'));
        if (!courseCode && !courseName) continue;
        let id = `${day}-${start}-${courseCode || courseName}`;
        while (ids.has(id)) id += '+';
        ids.add(id);
        slots.push({
          id,
          day,
          start,
          end,
          courseCode,
          courseName,
          room: textOf(event.querySelector('span')).replace(/^room\s+/i, '') || undefined,
        });
      }
    }
  });
  return slots;
}

export function parseFees(html: string): FeeSummary {
  const main = mainOf(html, 'fee');
  const isFeePage = main.querySelector('.fee-summary-grid, .registration-status-card, .bill-card, form[data-download-form]');
  if (!isFeePage) throw new PortalError("Couldn't read your fee details from the portal.");

  const metrics: Record<string, { value: string; note: string }> = {};
  for (const metric of main.querySelectorAll('.dashboard-metric')) {
    const label = textOf(metric.querySelector('.dashboard-metric__label')).toLowerCase();
    if (label && !(label in metrics)) metrics[label] = { value: textOf(metric.querySelector('strong')), note: textOf(metric.querySelector('small')) };
  }
  const details = labelled(main, 'dl > div', 'dt', 'dd');

  const balance = metrics['outstanding balance'];
  const amount = money(balance?.value ?? textOf(main.querySelector('.registration-status-card__amount strong')));

  const dueText = balance?.note || textOf(main.querySelector('.registration-status-card__amount small'));
  const billStatusText = details['payment status'] ?? details['bill status'] ?? metrics['bill status']?.value ?? '';
  const registration = details['registration status'] ?? metrics['registration']?.value;
  if (!amount) {
    if (!/not generated|pending/i.test(`${billStatusText} ${balance?.value ?? ''}`)) throw new PortalError("Couldn't read your fee details from the portal.");
    return { outstanding: 0, currency: 'PKR', billStatus: 'pending', registrationStatus: registration ? titleCase(registration) : undefined };
  }

  return {
    outstanding: amount?.amount ?? 0,
    currency: amount?.currency ?? 'PKR',
    dueDate: isoDate(dueText),
    billNumber: details['fee bill number'] ?? details['bill number'],
    billStatus: /\bunpaid\b/i.test(billStatusText) ? 'generated' : /\bpaid\b/i.test(billStatusText) ? 'paid' : billStatusText ? 'generated' : undefined,
    registrationStatus: registration ? titleCase(registration) : undefined,
    banks: parseFeeBillForm(html)?.banks,
  };
}

export type FeeBillForm = {
  /** Where the bill request is posted, e.g. "/student/StartFeeBillPdfJob". */
  action: string;
  /** The form's hidden fields: the anti-forgery token and the bill's ids. */
  fields: Record<string, string>;
  banks: FeeBank[];
};

export function parseFeeBillForm(html: string): FeeBillForm | null {
  const root = parse(html);
  const form = root.querySelector('form[data-download-form]') ?? root.querySelector('form[action*="FeeBill"]');
  const action = form?.getAttribute('action');
  if (!form || !action) return null;
  const fields: Record<string, string> = {};
  for (const input of form.querySelectorAll('input[type="hidden"]')) {
    const name = input.getAttribute('name');
    if (name) fields[name] = input.getAttribute('value') ?? '';
  }
  const banks: FeeBank[] = [];
  for (const option of form.querySelectorAll('label')) {
    const id = option.querySelector('input[name="bankId"]')?.getAttribute('value');
    const name = textOf(option.querySelector('strong')) || textOf(option);
    if (id && name) banks.push({ id, name });
  }
  return { action, fields, banks };
}
