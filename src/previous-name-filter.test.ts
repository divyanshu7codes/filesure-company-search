import { describe, expect, it } from 'vitest';
import data from './companies.json';
import { makeSearch, matchesFilters, type Company } from './search';

const search = makeSearch(data);
const renamedCin = 'U91543WB1991PTC100411';
const unrenamedCin = 'U63545DL2023PTC158499';
const duplicateName = 'Quillon Agro India Private Limited';

describe('previous company name filter', () => {
  it('defaults to all 600 companies', () => {
    expect(search('', { previousName: 'all' })).toEqual(search(''));
    expect(search('')).toHaveLength(600);
  });

  it('returns exactly 90 companies with a previous name', () => {
    const rows = search('', { previousName: 'has' });
    expect(rows).toHaveLength(90);
    expect(rows.every(r => Boolean(r.company.old_name.trim()))).toBe(true);
  });

  it('returns exactly 510 companies without a previous name', () => {
    const rows = search('', { previousName: 'none' });
    expect(rows).toHaveLength(510);
    expect(rows.every(r => !r.company.old_name.trim())).toBe(true);
  });

  it('partitions the dataset without losing or duplicating CINs', () => {
    const rows = [...search('', { previousName: 'has' }), ...search('', { previousName: 'none' })];
    expect(rows).toHaveLength(600);
    expect(new Set(rows.map(r => r.company.company_number)).size).toBe(600);
  });

  it('combines with state and status using AND', () => {
    const rows = search('', { state: 'Uttar Pradesh', status: 'Active', previousName: 'has' });
    expect(rows).toHaveLength(11);
    expect(rows.every(r => r.company.state === 'Uttar Pradesh' &&
      r.company.status === 'Active' && Boolean(r.company.old_name.trim()))).toBe(true);
  });

  it('preserves current-name matching and separates same-name registrations', () => {
    const has = search(duplicateName, { previousName: 'has' });
    const none = search(duplicateName, { previousName: 'none' });
    expect(has.find(r => r.company.company_number === renamedCin)?.kind).toBe('Exact');
    expect(none.find(r => r.company.company_number === unrenamedCin)?.kind).toBe('Exact');
    expect(has.some(r => r.company.company_number === unrenamedCin)).toBe(false);
    expect(none.some(r => r.company.company_number === renamedCin)).toBe(false);
  });

  it('keeps old-name matches and respects the no-previous-name filter', () => {
    expect(search('Everline Foods', { previousName: 'has' })[0]?.company.company_number).toBe(renamedCin);
    expect(search('Everline Foods', { previousName: 'has' })[0]?.match).toBe('Previous name');
    expect(search('Everline Foods', { previousName: 'none' }).some(r => r.company.company_number === renamedCin)).toBe(false);
  });

  it('keeps fuzzy old-name matching', () => {
    expect(search('Everlne Foods', { previousName: 'has' }).some(r =>
      r.company.company_number === renamedCin && r.kind === 'Fuzzy')).toBe(true);
  });

  it('keeps exact CIN authoritative even when excluded by the filter', () => {
    expect(search(renamedCin, { previousName: 'has' }).map(r => r.company.company_number)).toEqual([renamedCin]);
    expect(search(renamedCin, { previousName: 'none' })).toEqual([]);
    expect(search(unrenamedCin, { previousName: 'none' }).map(r => r.company.company_number)).toEqual([unrenamedCin]);
    expect(search(unrenamedCin, { previousName: 'has' })).toEqual([]);
  });

  it('filters without changing scores or relative order, and restores defaults', () => {
    for (const query of ['Arohan Agro Private Limited', 'Quillon Agro', 'Everline Foods', '']) {
      const original = search(query);
      expect(search(query, { previousName: 'all' })).toEqual(original);
      expect(search(query, { previousName: 'has' })).toEqual(original.filter(r => r.company.old_name.trim()));
      expect(search(query, { previousName: 'none' })).toEqual(original.filter(r => !r.company.old_name.trim()));
    }
  });

  it('treats whitespace-only old names as absent', () => {
    const company: Company = { ...data[0], old_name: '  \t ' };
    expect(matchesFilters(company, { previousName: 'has' })).toBe(false);
    expect(matchesFilters(company, { previousName: 'none' })).toBe(true);
    expect(makeSearch([company])('', { previousName: 'none' })).toHaveLength(1);
  });

  it('does not invent results for invalid or unrelated queries', () => {
    for (const previousName of ['all', 'has', 'none'] as const) {
      expect(search('zzqv womble', { previousName })).toEqual([]);
      expect(search('!!!', { previousName })).toEqual([]);
    }
  });
});
