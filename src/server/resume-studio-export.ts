import { resumeTemplates, type ResumeTemplate } from '@/lib/resume-studio-templates';
import { chromium } from 'playwright-core';
export type ExportResume={title:string;template:ResumeTemplate;font?:string;sections:{title:string;content:string}[]};
export function escapeMarkup(value:string) {
 return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]!));
}
export function resumeHtml(draft:ExportResume) {
 const t=resumeTemplates[draft.template];
 return '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><style>'+
 '@page{size:letter;margin:'+t.margin+'mm}body{font-family:"'+t.font+'","Noto Sans Malayalam","Noto Sans Devanagari","Noto Sans CJK SC",sans-serif;font-size:'+t.size+'pt;line-height:1.4;color:#202020;margin:0;overflow-wrap:anywhere}h2{font-size:'+t.heading+'pt;color:#'+t.color+';border-bottom:1px solid #'+t.color+';margin:12pt 0 5pt;break-after:avoid}p{margin:0 0 3pt;white-space:pre-wrap;orphans:2;widows:2}</style></head><body>'+
 draft.sections.filter(s=>s.content.trim()).map(s=>'<section><h2>'+escapeMarkup(s.title)+'</h2>'+s.content.split(/\r?\n/).map(line=>'<p>'+escapeMarkup(line)+'</p>').join('')+'</section>').join('')+'</body></html>';
}
let rendering=false;
export async function renderResumePdf(draft:ExportResume) {
 if(rendering) throw new Error('export_busy');
 rendering=true;
 let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
 try {
  browser=await chromium.launch({executablePath:process.env.RESUME_CHROMIUM_PATH||undefined,headless:true,timeout:15000,args:['--disable-dev-shm-usage']});
  const page=await browser.newPage({javaScriptEnabled:false});
  await page.route('**/*',route=>route.abort());
  await page.setContent(resumeHtml(draft),{waitUntil:'load',timeout:10000});
  page.setDefaultTimeout(15000);
  return await page.pdf({format:'Letter',preferCSSPageSize:true,printBackground:true});
 } finally {try {await browser?.close();} finally {rendering=false;}}
}
// Minimal uncompressed ZIP for OOXML; all names are fixed ASCII paths.
function crc32(data:Buffer) {
 let crc=0xffffffff;
 for(const byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 return (crc^0xffffffff)>>>0;
}
export function zipParts(parts:Record<string,string>) {
 const local:Buffer[]=[],central:Buffer[]=[];let offset=0;
 for(const [path,xml] of Object.entries(parts)){
  const name=Buffer.from(path),data=Buffer.from(xml,'utf8'),crc=crc32(data);
  const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(name.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(offset,42);
  local.push(h,name,data);central.push(c,name);offset+=h.length+name.length+data.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(Object.keys(parts).length,8);end.writeUInt16LE(Object.keys(parts).length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,directory,end]);
}
export function renderResumeDocx(draft:ExportResume) {
 const t=resumeTemplates[draft.template],margin=Math.round(t.margin*1440/25.4);
 const paragraph=(value:string,heading=false)=>'<w:p><w:pPr>'+(heading?'<w:keepNext/><w:spacing w:before="240" w:after="100"/>':'<w:widowControl/><w:spacing w:after="60"/>')+'</w:pPr><w:r><w:rPr><w:rFonts w:ascii="'+t.font+'" w:hAnsi="'+t.font+'" w:eastAsia="Noto Sans CJK SC" w:cs="Noto Sans Malayalam"/>'+(heading?'<w:b/><w:color w:val="'+t.color+'"/>':'')+'<w:sz w:val="'+Math.round((heading?t.heading:t.size)*2)+'"/><w:szCs w:val="'+Math.round((heading?t.heading:t.size)*2)+'"/></w:rPr><w:t xml:space="preserve">'+escapeMarkup(value)+'</w:t></w:r></w:p>';
 const content=draft.sections.filter(s=>s.content.trim()).map(s=>paragraph(s.title,true)+s.content.split(/\r?\n/).map(line=>paragraph(line)).join('')).join('');
 return zipParts({
 '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
 '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
 'word/document.xml':'<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+content+'<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="'+margin+'" w:bottom="'+margin+'" w:left="'+margin+'" w:right="'+margin+'" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>'
 });
}
