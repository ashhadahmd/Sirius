import { parse, type HTMLElement } from 'node-html-parser';
import { PortalError } from './errors';
import type { AdmitCard, ClassSlot, FeeBank, FeeInstallment, FeeSummary, LectureRecord, UserProfile } from './types';

const clean = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
const textOf = (el?: HTMLElement | null) => clean(el?.text);

/** Just the page's <main>, without scripts or styles: the rest is site chrome that only costs parse time. */
const withoutScripts = (html: string) => html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, '');

function mainHtml(html: string): string {
  const start = html.search(/<main[\s>]/i);
  const end = html.toLowerCase().lastIndexOf('</main>');
  return withoutScripts(start >= 0 && end > start ? html.slice(start, end + 7) : html);
}

function mainOf(html: string, page: string): HTMLElement {
  const root = parse(mainHtml(html));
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

/** "10 Dec 2026 09:00" → "2026-12-10T09:00"; date-only input gives midnight. */
export function isoDateTime(raw: string): string | undefined {
  const date = isoDate(raw);
  if (!date) return undefined;
  const t = raw.match(/(\d{1,2}):(\d{2})(?!.*\d{1,2}:\d{2})/);
  return `${date}T${t ? `${pad(Number(t[1]))}:${t[2]}` : '00:00'}`;
}

/** "08:50 - 09:40" → ["08:50", "09:40"]. */
function timeRange(raw: string): [string, string] | null {
  const m = raw.match(/(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})/);
  return m ? [`${pad(Number(m[1]))}:${m[2]}`, `${pad(Number(m[3]))}:${m[4]}`] : null;
}

/** "PKR 132,000" → { currency: "PKR", amount: 132000 }. */
function money(raw: string): { currency: string; amount: number } | null {
  // Only real currency codes count, so a label like "DUE 50,000" isn't read as a currency.
  const m = raw.match(/(?:\b(PKR|USD|EUR|GBP|AED|SAR)\b)?\s*([\d,]+(?:\.\d+)?)/i);
  if (!m) return null;
  return { currency: m[1]?.toUpperCase() ?? 'PKR', amount: Number(m[2].replace(/,/g, '')) };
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

  const installments = parseInstallments(main, html);
  return {
    outstanding: amount?.amount ?? 0,
    currency: amount?.currency ?? 'PKR',
    dueDate: isoDate(dueText),
    billNumber: details['fee bill number'] ?? details['bill number'],
    billStatus: /\bunpaid\b/i.test(billStatusText) ? 'generated' : /\bpaid\b/i.test(billStatusText) ? 'paid' : billStatusText ? 'generated' : undefined,
    registrationStatus: registration ? titleCase(registration) : undefined,
    banks: installments ? undefined : feeBanks(main, html),
    installments,
  };
}

/** The "Two installments" section, shown once a student opts to split the bill. */
/** "… on or before 15 Jan 2026 …" or "Due 15 Jan 2026", whether or not a late fee is mentioned. */
function dueDateOf(notes: string[]): string | undefined {
  for (const note of notes) {
    const after = note.split(/on or before|\bdue(?: date)?:?/i)[1];
    const iso = after ? isoDate(after) : undefined;
    if (iso) return iso;
  }
  return undefined;
}

function parseInstallments(main: HTMLElement, html: string): FeeInstallment[] | undefined {
  const section = main.querySelector('.cw-installments');
  if (!section) return undefined;
  // Download forms usually sit in Bootstrap modals, which can be outside the section or even <main>.
  let page: HTMLElement | null = null;
  const byId = (id: string) => {
    const selector = `[id="${id}"]`;
    const near = section.querySelector(selector) ?? main.querySelector(selector);
    if (near) return near;
    page ??= parse(withoutScripts(html));
    return page.querySelector(selector);
  };
  const out: FeeInstallment[] = [];
  for (const card of section.querySelectorAll('.cw-card')) {
    const number = toInt(textOf(card.querySelector('.cw-between strong')));
    const price = money(textOf(card.querySelector('.cw-big')));
    if (!number || !price) continue;
    const notes = card.querySelectorAll('.cw-muted').map(textOf);
    const late = notes.find((n) => /\bafter it\b/i.test(n));
    const lateAmount = late?.match(/,\s*[A-Z]{3}\s*([\d,]+)\s+after/i)?.[1];
    const target = card.querySelector('[data-bs-target]')?.getAttribute('data-bs-target')?.replace(/^#/, '');
    const form = target ? parseFormIn(byId(target)) : null;
    const chip = textOf(card.querySelector('.status-chip'));
    out.push({
      number,
      // Only an explicit "Paid" counts; "Overdue", "Pending" or a missing chip stay unpaid.
      status: /\bpaid\b/i.test(chip) && !/\bunpaid\b/i.test(chip) ? 'paid' : 'unpaid',
      amount: price.amount,
      currency: price.currency,
      billNumber: notes.find((n) => /^[A-Z]{2,}\d{6,}$/.test(n)),
      dueDate: dueDateOf(notes),
      lateAmount: lateAmount ? Number(lateAmount.replace(/,/g, '')) : undefined,
      validUntil: isoDate(notes.find((n) => /valid up to/i.test(n)) ?? ''),
      feeBillId: form?.fields.feeBillId,
      banks: form?.banks.length ? form.banks : undefined,
    });
  }
  return out.length ? out.sort((a, b) => a.number - b.number) : undefined;
}

export type FeeBillForm = {
  /** Where the bill request is posted, e.g. "/student/StartFeeBillPdfJob". */
  action: string;
  /** The form's hidden fields: the anti-forgery token and the bill's ids. */
  fields: Record<string, string>;
  banks: FeeBank[];
};

const BILL_FORM = 'form[data-download-form], form[action*="FeeBill"]';
const billFormsIn = (scope: HTMLElement) => scope.querySelectorAll(BILL_FORM).map(parseFormIn).filter((f) => f !== null);

/** The bill-download form for a voucher: the given feeBillId, else the page's first one. */
export function parseFeeBillForm(html: string, feeBillId?: string): FeeBillForm | null {
  // The whole page, not just <main>: the download form can sit in a modal outside it.
  return billFormsIn(parse(withoutScripts(html))).find((f) => !feeBillId || f.fields.feeBillId === feeBillId) ?? null;
}

/**
 * The banks a bill can be downloaded for. The form is normally inside <main>, which parseFees has
 * already parsed, so the page is only parsed a second time when it isn't (a modal outside <main>).
 */
function feeBanks(main: HTMLElement, html: string): FeeBank[] | undefined {
  return (billFormsIn(main)[0] ?? parseFeeBillForm(html))?.banks;
}

function parseFormIn(scope: HTMLElement | null): FeeBillForm | null {
  const form = scope?.tagName === 'FORM' ? scope : (scope?.querySelector('form[data-download-form]') ?? scope?.querySelector('form[action*="FeeBill"]'));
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

/** Admit cards page: one card per exam whose download period is set. */
export function parseAdmitCards(html: string): AdmitCard[] {
  const main = mainOf(html, 'admit cards');
  if (!/admit card/i.test(textOf(main.querySelector('.page-heading')))) throw new PortalError("Couldn't read your admit cards from the portal.");
  const cards: AdmitCard[] = [];
  for (const card of main.querySelectorAll('section.content-card')) {
    const href = card.querySelector('a[href*="/AdmitCard/"]')?.getAttribute('href');
    const id = href?.match(/\/AdmitCard\/(\d+)/i)?.[1];
    if (!href || !id) continue;
    const details = labelled(card, 'dl > div', 'dt', 'dd');
    cards.push({
      id,
      exam: textOf(card.querySelector('.bill-brand strong')) || 'Exam',
      status: textOf(card.querySelector('.bill-brand span')),
      availableFrom: isoDateTime(details['download from'] ?? ''),
      availableUntil: isoDateTime(details['download until'] ?? ''),
      downloadUrl: href,
    });
  }
  return cards;
}
