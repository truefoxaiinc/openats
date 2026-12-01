import type { ReactNode } from 'react';

// Restricted text markup, rendered as React text rather than executable HTML.
function inline(value: string): ReactNode[] {
  return value.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|__[^_\n]+__)/g).map((part,i) =>
    part.startsWith('**') && part.endsWith('**') && part.length>4 ? <strong key={i}>{part.slice(2,-2)}</strong> :
    part.startsWith('__') && part.endsWith('__') && part.length>4 ? <u key={i}>{part.slice(2,-2)}</u> :
    part.startsWith('*') && part.endsWith('*') && part.length>2 ? <em key={i}>{part.slice(1,-1)}</em> : part);
}
export function JobDescription({description}: {description:string}) {
  const lines=description.replace(/\r\n?/g,'\n').split('\n');
  const blocks: ReactNode[]=[];
  for(let i=0;i<lines.length;i++){
    const line=lines[i].trim();
    if(!line) continue;
    const heading=/^(#{1,3})\s+(.+)$/.exec(line);
    if(heading){blocks.push(<h3 key={i} className={heading[1].length===1?'text-xl font-semibold text-ink':heading[1].length===2?'text-lg font-semibold text-ink':'text-base font-semibold text-ink'}>{inline(heading[2])}</h3>);continue;}
    const bullet=/^[-*]\s+/;
    const numbered=/^\d+\.\s+/;
    if(bullet.test(line)||numbered.test(line)){
      const start=i, pattern=bullet.test(line)?bullet:numbered;
      const items:ReactNode[]=[];
      while(i<lines.length&&pattern.test(lines[i].trim())){items.push(<li key={i}>{inline(lines[i].trim().replace(pattern,''))}</li>);i++;}
      i--;
      blocks.push(pattern===bullet?<ul key={start} className="list-disc space-y-1 pl-5">{items}</ul>:<ol key={start} className="list-decimal space-y-1 pl-5">{items}</ol>);continue;
    }
    blocks.push(<p key={i} className="whitespace-pre-wrap">{inline(line)}</p>);
  }
  return <div className="space-y-4 break-words text-sm leading-7 text-ink-2">{blocks}</div>;
}
