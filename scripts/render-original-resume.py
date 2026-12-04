"""Render candidate data using styles and page geometry from trusted source DOCX files.

Source paragraph formatting, table grids and cell borders are reused. Body text is rebuilt;
sample text, pictures, comments, hyperlinks, headers and metadata are not copied.
"""
import copy
import json
import posixpath
import sys
import zipfile
import xml.etree.ElementTree as ET

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
ET.register_namespace("w", W)
def q(name):
    return "{%s}%s" % (W, name)
def node(name, **attrs):
    return ET.Element(q(name), {q(k): str(v) for k,v in attrs.items()})
def add(parent, name, **attrs):
    el = node(name, **attrs)
    parent.append(el)
    return el

def paragraph(text, style="Normal", prototype=None, color=None, shade=None):
    p = node("p")
    pp = add(p, "pPr")
    if prototype is not None:
        old = prototype.find(q("pPr"))
        if old is not None:
            for item in old:
                if item.tag in {q(k) for k in ("pStyle","jc","spacing","ind","keepNext","keepLines","pBdr","tabs","shd","widowControl")}:
                    pp.append(copy.deepcopy(item))
    if pp.find(q("pStyle")) is None:
        pp.insert(0, node("pStyle", val=style))
    # Keep headings with the following paragraph, not an entire long body.
    for tag in ("keepNext","keepLines","pageBreakBefore","bidi"):
        old=pp.find(q(tag))
        if old is not None:
            pp.remove(old)
        add(pp,tag,val="0")
    r = add(p, "r")
    rp = None
    if prototype is not None:
        old = next((r.find(q("rPr")) for r in prototype.iter(q("r")) if r.find(q("rPr")) is not None and r.find(q("t")) is not None),None)
        if old is not None:
            rp = copy.deepcopy(old)
            r.append(rp)
    if rp is None:
        rp=add(r,"rPr")
    # Source heading styles may use all-caps and expanded tracking; keep
    # candidate names and job titles readable and preserve the actual text.
    for tag in ("caps","smallCaps","spacing","rtl","fitText"):
        old=rp.find(q(tag))
        if old is not None:
            rp.remove(old)
    add(rp,"caps",val="0")
    add(rp,"smallCaps",val="0")
    add(rp,"spacing",val="0")
    add(rp,"rtl",val="0")
    if shade:
        if rp is None:
            rp=add(r,"rPr")
        for old in list(rp):
            if old.tag==q("shd"):
                rp.remove(old)
        add(rp,"shd",val="clear",fill=shade)
    if color:
        if rp is None:
            rp = add(r, "rPr")
        for old in list(rp):
            if old.tag == q("color"):
                rp.remove(old)
        add(rp, "color", val=color)
    for i,line in enumerate(text.split("\n")):
        if i:
            add(r, "br")
        t = add(r,"t")
        t.set("{http://www.w3.org/XML/1998/namespace}space","preserve")
        t.text = "".join(c for c in line if ord(c)>=32 and ord(c) not in (0xfffe,0xffff))
    return p

def table(widths, columns, fill=None):
    tbl=node("tbl")
    pr=add(tbl,"tblPr")
    add(pr,"tblW",w=sum(widths),type="dxa")
    add(pr,"bidiVisual",val="0")
    add(pr,"tblLayout",type="fixed")
    mar=add(pr,"tblCellMar")
    for side in ("top","bottom","left","right"):
        add(mar,side,w=90,type="dxa")
    grid=add(tbl,"tblGrid")
    for width in widths:
        add(grid,"gridCol",w=width)
    tr=add(tbl,"tr")
    for i,(width,items) in enumerate(zip(widths,columns)):
        tc=add(tr,"tc")
        cp=add(tc,"tcPr")
        add(cp,"tcW",w=width,type="dxa")
        if fill and i==0:
            add(cp,"shd",val="clear",fill=fill)
        add(cp,"vAlign",val="top")
        tc.extend(items or [paragraph("")])
    return tbl

def source_table(source, rows, sidebar_fill=None):
    """Copy only source layout properties, never the sample paragraphs or shapes.
    rows contains (source row index, candidate paragraphs per physical cell).
    Preserve grid spans, vertical merges and actual divider borders.
    """
    result=node("tbl")
    for tag in ("tblPr","tblGrid"):
        old=source.find(q(tag))
        if old is not None:
            result.append(copy.deepcopy(old))
    pr=result.find(q("tblPr"))
    if pr is not None:
        direction=pr.find(q("bidiVisual"))
        if direction is None:
            direction=add(pr,"bidiVisual",val="0")
        else:
            direction.set(q("val"),"0")
    originals=source.findall(q("tr"))
    for index,columns in rows:
        row=add(result,"tr")
        cells=originals[index].findall(q("tc"))
        if len(cells)!=len(columns):
            raise ValueError("Unexpected template cell layout")
        for i,(old,content) in enumerate(zip(cells,columns)):
            cell=add(row,"tc")
            props=old.find(q("tcPr"))
            pr=copy.deepcopy(props) if props is not None else node("tcPr")
            if sidebar_fill and i==0:
                for child in list(pr):
                    if child.tag==q("shd"):
                        pr.remove(child)
                add(pr,"shd",val="clear",fill=sidebar_fill)
            direction=pr.find(q("textDirection"))
            if direction is not None:
                pr.remove(direction)
            add(pr,"textDirection",val="lrTb")
            cell.append(pr)
            cell.extend(content or [paragraph("")])
    return result

def property_element(parent, tag):
    el=parent.find(q(tag))
    if el is None:
        el=add(parent,tag)
    return el

def section_rule(p, color, heading=False):
    """Explicit visible rule so a section does not depend on a missing style."""
    pp=property_element(p,"pPr")
    for tag in ("pBdr","spacing"):
        old=pp.find(q(tag))
        if old is not None:
            pp.remove(old)
    if heading:
        property_element(pp,"keepNext").set(q("val"),"1")
        property_element(pp,"keepLines").set(q("val"),"1")
    border=add(pp,"pBdr")
    add(border,"bottom",val="single",sz=6 if heading else 4,space=3,color=color)
    add(pp,"spacing",before=120 if heading else 0,after=100 if heading else 140,line=240,lineRule="auto")
    if heading:
        for run in p.findall(q("r")):
            props=run.find(q("rPr"))
            if props is None:
                props=node("rPr")
                run.insert(0,props)
            for tag in ("b","sz","szCs"):
                old=props.find(q(tag))
                if old is not None:
                    props.remove(old)
            add(props,"b",val=1)
            add(props,"sz",val=24)
            add(props,"szCs",val=24)
    return p

def flow_columns(source, columns, fill=None, row_index=0, sidebar_index=0):
    # A single flow row uses the source grid/span widths without a vertical
    # merge across several pages. LibreOffice can split the row across pages.
    tbl=source_table(source,[(row_index,columns)])
    pr=property_element(tbl,"tblPr")
    layout=property_element(pr,"tblLayout")
    layout.set(q("type"),"fixed")
    widths=[int(c.get(q("w"))) for c in tbl.find(q("tblGrid"))]
    tw=property_element(pr,"tblW")
    tw.set(q("type"),"dxa")
    tw.set(q("w"),str(sum(widths)))
    for i,cell in enumerate(tbl.find(q("tr")).findall(q("tc"))):
        cp=cell.find(q("tcPr"))
        for tag in ("vMerge","vAlign","shd"):
            old=cp.find(q(tag))
            if old is not None:
                cp.remove(old)
        if fill and i==sidebar_index:
            add(cp,"shd",val="clear",fill=fill)
        if i==sidebar_index:
            borders=property_element(cp,"tcBorders")
            old=borders.find(q("right"))
            if old is not None:
                borders.remove(old)
            add(borders,"right",val="single",sz=4,color=fill or "D8BCA4")
        add(cp,"vAlign",val="top")
    return tbl

def build(draft, source, output):
    template=draft["template"]
    with zipfile.ZipFile(source) as z:
        root=ET.fromstring(z.read("word/document.xml"))
        original=root.find(q("body"))
        if original is None:
            raise ValueError("Invalid template")
        section=original.find(q("sectPr"))
        if section is None:
            raise ValueError("Missing page geometry")
        size=section.find(q("pgSz"))
        margins=section.find(q("pgMar"))
        if size is None or margins is None:
            raise ValueError("Missing page geometry")
        width=int(size.get(q("w")))-int(margins.get(q("left")))-int(margins.get(q("right")))
        original_paragraphs=original.findall(q("p"))
        tables=original.findall(q("tbl"))
        prototypes={}
        for p in original.iter(q("p")):
            pr=p.find(q("pPr"))
            st=pr.find(q("pStyle")) if pr is not None else None
            style=st.get(q("val")) if st is not None else "Normal"
            if any(t.text and t.text.strip() for t in p.iter(q("t"))):
                prototypes.setdefault(style,p)
        pending=[s for s in draft["sections"] if s["content"].strip()]
        def take(title):
            for i,s in enumerate(pending):
                if s["title"].strip().casefold()==title.casefold():
                    return pending.pop(i)
            return None
        def para(text,style="Normal",color=None,shade=None):
            return paragraph(text,style,prototype=prototypes.get(style),color=color,shade=shade)
        rule_color="1F3864" if template in ("original-gcc","original-lorem") else "404040"
        def heading(s,style="Heading1",color=None):
            if not s:
                return []
            p=para(s["title"],style,color,"D2EEFF" if template=="original-2" else None)
            return [section_rule(p,color or rule_color,True)]
        def finish(items,color=None):
            if items:
                # Put the closing rule on the last nonempty paragraph,
                # not on a blank spacer that could move to the next page.
                while len(items)>1 and not any(t.text for t in items[-1].iter(q("t"))):
                    items.pop()
                section_rule(items[-1],color or "B7B7B7")
            return items
        def contents(s,style="Normal",color=None,entries=False):
            if not s:
                return []
            result=[]
            for group in s["content"].split("\n\n"):
                for i,line in enumerate(group.split("\n")):
                    selected=("Heading2" if i==0 else "Heading3" if i==1 else style) if entries else style
                    result.append(para(line,selected,color))
                if entries:
                    result.append(paragraph(""))
            return result
        def block(s,style="Heading1",body_style="Normal",color=None,entries=False):
            return heading(s,style,color)+finish(contents(s,body_style,color,entries),color)
        contact=take("Contact information")
        lines=contact["content"].split("\n") if contact else []
        name=lines[0] if lines else ""
        contacts=lines[1:]
        summary=take("Professional summary")
        exp=take("Experience")
        edu=take("Education")
        skills=take("Skills")
        doc=node("document")
        body=add(doc,"body")
        if template in ("original-gcc","original-lorem"):
            if name:
                body.append(paragraph(name,prototype=original_paragraphs[0]))
            if contacts:
                body.append(paragraph(" | ".join(contacts),prototype=original_paragraphs[2]))
            # The source heading has a direct paragraph border, not just a named style.
            # Preserve that source border for every section.
            def single(s,entries=False):
                if not s:
                    return []
                result=[section_rule(paragraph(s["title"],"Heading1",prototype=original_paragraphs[3]),rule_color,True)]
                for group in s["content"].split("\n\n"):
                    for i,line in enumerate(group.split("\n")):
                        proto=original_paragraphs[15 if i==0 else 16] if entries and i<2 else original_paragraphs[4]
                        result.append(paragraph(line,prototype=proto))
                return [result[0]]+finish(result[1:])
            body.extend(single(summary)+single(skills)+single(exp,True))
            for s in pending[:]:
                if s["title"].casefold() in ("projects","certifications"):
                    body.extend(single(s,s["title"].casefold()=="projects"))
                    pending.remove(s)
            body.extend(single(edu,True))
            for s in pending:
                body.extend(single(s))
            pending=[]
        elif template=="original-2":
            # Source header has merged rows; keep its two-column widths and
            # right aligned contact fields while allowing variable contact count.
            header=table([6750,3330],[[para(name,"Title")] if name else [],
                [paragraph(line,prototype=next((p for p in tables[0].iter(q("p")) if any(t.text and t.text.strip() for t in p.iter(q("t"))) and p.find("./"+q("pPr")+"/"+q("jc")) is not None),None)) for line in contacts]])
            body.append(header)
            if summary:
                body.append(source_table(tables[1],[(0,[heading(summary)]),(2,[finish(contents(summary))])]))
            if exp or edu:
                # Both column headings and bodies flow in the same row.
                # Separate header rows can be orphaned by a long experience.
                body.append(flow_columns(tables[2],[block(exp,entries=True),[],block(edu,entries=True)],row_index=2))
            if skills:
                # Preserve source three-column skills grid without inventing items.
                items=[line.strip() for line in skills["content"].replace("\n",",").split(",") if line.strip()]
                cols=[[],[],[]]
                for i,item in enumerate(items):
                    cols[i%3].append(para(item,"ListBullet"))
                body.append(source_table(tables[3],[(0,[heading(skills)]),(2,[finish(col) for col in cols])]))
            for s in pending:
                body.append(source_table(tables[4],[(0,[heading(s)]),(2,[finish(contents(s))])]))
            pending=[]
        elif template=="original-4":
            if name:
                body.append(table([width],[[para(name,"Title")]],fill="E5D3C3"))
            sidebar=block({"title":"Contact","content":"\n".join(contacts)}) if contacts else []
            education=block(edu,entries=True)+block(skills)+block(take("Interests"))
            main=block(exp,entries=True)
            for s in pending:
                main.extend(block(s))
            pending=[]
            body.append(flow_columns(tables[0],[[],sidebar+education,[],block(summary)+main],row_index=1,sidebar_index=1))
        elif template=="original-3":
            sidebar=block(take("Objective"))
            if contacts:
                sidebar+=block({"title":"Contact","content":"\n".join(contacts)})
            sidebar+=block(edu,entries=True)+block(skills)
            main=([para(name,"Title")] if name else [])+block(summary)+block(exp,entries=True)
            for item in pending:
                main.extend(block(item,entries=item["title"].casefold()=="projects"))
            pending=[]
            body.append(flow_columns(tables[0],[sidebar,[],main],"D3CCF8"))
        elif template=="original-6":
            initials="".join(part[0] for part in name.split()[:2])
            sidebar=[para(initials,"Title","D14140","FFFFFF")] if initials else []
            if contacts:
                sidebar+=block({"title":"Contact","content":"\n".join(contacts)},"Heading1Alt","Whitetext","FFFFFF")
            main=([para(name,"Subtitle")] if name else [])+block(summary)+block(exp,entries=True)+block(edu,entries=True)+block(skills)
            for item in pending:
                main.extend(block(item,entries=item["title"].casefold()=="projects"))
            pending=[]
            body.append(flow_columns(tables[0],[sidebar,[],main],"D14140"))
        else:
            raise ValueError("Unknown original template")
        for s in pending:
            body.extend(block(s))
        if len(body)==0:
            body.append(paragraph(""))
        # A user-selected font overrides the Latin typeface without changing
        # sizes, weights, spacing, colors, or non-Latin fallback fonts.
        font=draft.get("font")
        if font is not None:
            if font not in {"Noto Sans","Noto Serif","Liberation Sans","Liberation Serif","Liberation Mono"}:
                raise ValueError("Unknown font")
            for run in body.iter(q("r")):
                props=run.find(q("rPr"))
                if props is None:
                    props=node("rPr")
                    run.insert(0,props)
                fonts=props.find(q("rFonts"))
                if fonts is None:
                    fonts=node("rFonts")
                    props.insert(0,fonts)
                for attr in ("asciiTheme","hAnsiTheme"):
                    fonts.attrib.pop(q(attr),None)
                fonts.set(q("ascii"),font)
                fonts.set(q("hAnsi"),font)
        sect=add(body,"sectPr")
        sect.append(copy.deepcopy(size))
        sect.append(copy.deepcopy(margins))
        parts={"word/document.xml":ET.tostring(doc,encoding="utf-8",xml_declaration=True)}
        rels=[]
        overrides=[("/word/document.xml","application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml")]
        # Resolve the trusted source relationships instead of assuming
        # styles.xml/theme1.xml (templates 2, 4, 6 use styles2.xml).
        source_rels=ET.fromstring(z.read("word/_rels/document.xml.rels"))
        allowed={
            "styles":"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml",
            "fontTable":"application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml",
            "theme":"application/vnd.openxmlformats-officedocument.theme+xml",
        }
        canonical={"styles":"word/styles.xml","fontTable":"word/fontTable.xml","theme":"word/theme/theme1.xml"}
        copied=set()
        for relationship in source_rels:
            kind=relationship.get("Type","").rsplit("/",1)[-1]
            target=relationship.get("Target","")
            if kind not in allowed or kind in copied or relationship.get("TargetMode")=="External":
                continue
            source_path=posixpath.normpath(posixpath.join("word",target))
            if not source_path.startswith("word/") or source_path not in z.namelist():
                continue
            path=canonical[kind]
            parts[path]=z.read(source_path)
            rels.append('<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/%s" Target="%s"/>'%(len(rels)+1,kind,path[5:]))
            overrides.append(("/"+path,allowed[kind]))
            copied.add(kind)
        if "styles" not in copied:
            raise ValueError("Missing source styles")
        relns="http://schemas.openxmlformats.org/package/2006/relationships"
        parts["word/_rels/document.xml.rels"]='<Relationships xmlns="%s">%s</Relationships>'%(relns,"".join(rels))
        parts["_rels/.rels"]='<Relationships xmlns="%s"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'%relns
        parts["[Content_Types].xml"]='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>%s</Types>'%"".join('<Override PartName="%s" ContentType="%s"/>'%v for v in overrides)
        with zipfile.ZipFile(output,"w",zipfile.ZIP_DEFLATED) as out:
            for path,data in parts.items():
                out.writestr(path,data)

if __name__=="__main__":
    with open(sys.argv[2],encoding="utf-8") as file:
        build(json.load(file),sys.argv[1],sys.argv[3])
