import {describe,it,expect} from 'vitest';
import data from './companies.json';
import {makeSearch,normalize,MAX_QUERY,distance} from './search';
const search=makeSearch(data);
const cin='U67246MH2007PTC135483';
describe('dataset integrity',()=>{
 it('contains 600 unique CINs',()=>{expect(data).toHaveLength(600);expect(new Set(data.map(c=>c.company_number)).size).toBe(600)});
 it('has 90 former names',()=>expect(data.filter(c=>c.old_name)).toHaveLength(90));
});
describe('search relevance',()=>{
 it('returns both identical registered names',()=>expect(search('Aarohan Agro Private Limited').filter(r=>r.kind==='Exact')).toHaveLength(2));
 it('normalizes case, punctuation and legal suffixes',()=>expect(search('AAROHAN Agro Pvt. Ltd.').slice(0,2).every(r=>r.kind==='Exact')).toBe(true));
 it('handles typo in current name',()=>expect(search('Arohan Agro').some(r=>r.company.company_number===cin&&r.kind==='Fuzzy')).toBe(true));
 it('handles transpositions',()=>expect(distance('agor','agro')).toBe(1));
 it('finds historical names',()=>expect(search('Everline Foods')[0].match).toBe('Previous name'));
 it('finds misspelled historical names',()=>expect(search('Everlne Foods').some(r=>r.match==='Previous name')).toBe(true));
 it('exact CIN ranks first',()=>expect(search(cin)[0].company.company_number).toBe(cin));
 it('finds lowercase and spaced CIN',()=>expect(search('u67246 mh2007ptc135483')[0].kind).toBe('Exact'));
 it('finds partial CIN',()=>expect(search('135483').some(r=>r.company.company_number===cin)).toBe(true));
 it('finds near CIN',()=>expect(search('U67246MH2007PTC135484').some(r=>r.company.company_number===cin&&r.kind==='Fuzzy')).toBe(true));
 it('does not invent results for random text',()=>expect(search('xyzabc123')).toEqual([]));
 it('blank query browses all',()=>expect(search('  ')).toHaveLength(600));
 it('rejects punctuation-only and oversized query',()=>{expect(search('!!!')).toEqual([]);expect(search('a'.repeat(MAX_QUERY+1))).toEqual([])});
 it('combines both filters with query',()=>{const rows=search('Aarohan Agro',{state:'Maharashtra',status:'Active'});expect(rows.length).toBeGreaterThan(0);expect(rows.every(r=>r.company.state==='Maharashtra'&&r.company.status==='Active')).toBe(true)});
 it('handles empty filtered results',()=>expect(search(cin,{state:'Delhi'})).toEqual([]));
 it('does not collapse duplicate CIN-independent rows',()=>expect(new Set(search('Aarohan Agro').map(r=>r.company.company_number)).size).toBe(search('Aarohan Agro').length));
 it('normalizes whitespace',()=>expect(normalize(' AAROHAN   Agro Pvt. Ltd. ')).toBe('aarohan agro private limited'));
});
