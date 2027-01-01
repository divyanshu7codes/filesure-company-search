export interface Company {
  company_number: string; name: string; old_name: string; state: string;
  incorporated: string; status: string; paid_up_capital_inr: number;
}
export type Match = 'Current name' | 'Previous name' | 'CIN' | 'Browse';
export interface Result { company: Company; match: Match; kind: 'Exact'|'Partial'|'Fuzzy'|'Browse'; score: number }
export type PreviousNameFilter = 'all' | 'has' | 'none';
export interface Filters { state?: string; status?: string; previousName?: PreviousNameFilter }

export function matchesFilters(company: Company, filters: Filters): boolean {
  if (filters.state && company.state !== filters.state) return false;
  if (filters.status && company.status !== filters.status) return false;
  const hasPreviousName = Boolean(company.old_name?.trim());
  if (filters.previousName === 'has' && !hasPreviousName) return false;
  if (filters.previousName === 'none' && hasPreviousName) return false;
  return true;
}
export const MAX_QUERY = 120;
export function normalize(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/[^a-z0-9]+/g,' ').replace(/\bpvt\b/g,'private')
    .replace(/\bltd\b/g,'limited').trim().replace(/\s+/g,' ');
}
export function distance(a:string,b:string):number {
  const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j:j===0?i:0));
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}
const legal=new Set(['private','limited','india']);
type LegalSuffix='private limited'|'limited';
function legalSuffix(n:string):LegalSuffix|undefined {
  if (/(?:^| )private limited$/.test(n)) return 'private limited';
  if (/(?:^| )limited$/.test(n)) return 'limited';
  return undefined;
}
// Only honor an explicit complete suffix alongside a meaningful name.
// An incomplete suffix or generic-only lookup retains the existing behavior.
function requestedSuffix(q:string):LegalSuffix|undefined {
  return q.split(' ').some(t=>t&&!legal.has(t))?legalSuffix(q):undefined;
}
function nameScore(q:string, n:string):{score:number;kind:Result['kind']}|null {
  if(!n)return null;
  if(n===q)return {score:1000,kind:'Exact'};
  if(n.startsWith(q))return {score:850,kind:'Partial'};
  if((' '+n+' ').includes(' '+q))return {score:800,kind:'Partial'};
  const tokens=q.split(' '), words=n.split(' ');
  if(tokens.every(t=>words.some(w=>w.startsWith(t))))return {score:760,kind:'Partial'};
  const meaningful=tokens.filter(t=>!legal.has(t));
  if(!meaningful.length||meaningful.some(t=>t.length<3))return null;
  let cost=0;
  for(const t of meaningful){
    const min=Math.min(...words.map(w=>distance(t,w)));
    const limit=t.length<=4?1:t.length<=8?2:3;
    if(min>limit||min/t.length>.34)return null;
    cost+=min/t.length;
  }
  if(cost/meaningful.length>.27)return null;
  return {score:600-200*cost/meaningful.length,kind:'Fuzzy'};
}
// Relevance gates and match classifications remain unchanged. Demote only
// already-accepted candidates whose matched field has a conflicting suffix.
// The highest possible non-exact mismatch score is 425 (850 × 0.5),
// below the minimum accepted fuzzy score of 546.
function rankedName(q:string,n:string,suffix:LegalSuffix|undefined){
  const match=nameScore(q,n);
  if(!match||!suffix||match.kind==='Exact'||legalSuffix(n)===suffix)return match;
  return {...match,score:match.score*0.5};
}
export function makeSearch(companies:Company[]){
  const index=companies.map(company=>({company,name:normalize(company.name),old:normalize(company.old_name||''),cin:company.company_number.toLowerCase()}));
  return (raw:string,filters:Filters={}):Result[]=>{
    if(raw.length>MAX_QUERY)return [];
    const q=normalize(raw), trimmed=raw.trim(), cin=trimmed.toLowerCase().replace(/[\s-]/g,'');
    if(trimmed&&!q)return [];
    const suffix=requestedSuffix(q);
    const likelyCin=/^[a-z]?\d{3,}/.test(cin)||(/^[a-z0-9]+$/.test(cin)&&/\d/.test(cin)&&cin.length>=6);
    const exactCin=likelyCin&&index.some(item=>item.cin===cin);
    const out:Result[]=[];
    for(const item of index){
      const {company}=item;
      if(!matchesFilters(company,filters))continue;
      if(!trimmed){out.push({company,match:'Browse',kind:'Browse',score:0});continue;}
      if(likelyCin){
        if(cin===item.cin)out.push({company,match:'CIN',kind:'Exact',score:1200});
        else if(!exactCin&&item.cin.includes(cin))out.push({company,match:'CIN',kind:'Partial',score:900});
        else if(!exactCin&&cin.length>=17&&Math.abs(cin.length-item.cin.length)<=2&&distance(cin,item.cin)<=2)out.push({company,match:'CIN',kind:'Fuzzy',score:650-distance(cin,item.cin)*10});
        continue;
      }
      const current=rankedName(q,item.name,suffix), old=rankedName(q,item.old,suffix);
      if(current&&(!old||current.score>=old.score))out.push({company,match:'Current name',...current});
      else if(old)out.push({company,match:'Previous name',...old});
    }
    return out.sort((a,b)=>b.score-a.score||a.company.name.localeCompare(b.company.name)||a.company.company_number.localeCompare(b.company.company_number));
  };
}
