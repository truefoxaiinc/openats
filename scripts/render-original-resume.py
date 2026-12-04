"""Render candidate data using styles and page geometry from trusted source DOCX files.

Only style/font/theme parts are copied. All body text and tables are rebuilt;
sample text, pictures, comments, hyperlinks, headers and metadata are not copied.
"""
import copy
import json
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
                if item.tag in {q(k) for k in ("pStyle","jc","spacing","ind","keepNext","keepLines","pBdr")}:
                    pp.append(copy.deepcopy(item))
    if pp.find(q("pStyle")) is None:
        pp.insert(0, node("pStyle", val=style))
    if shade:
        add(pp,"shd",val="clear",fill=shade)
    r = add(p, "r")
    rp = None
    if prototype is not None:
        old = prototype.find("./"+q("r")+"/"+q("rPr"))
        if old is not None:
            rp = copy.deepcopy(old)
            r.append(rp)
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
        pending=[s for s in draft["sections"] if s["content"].strip()]
        def take(title):
            for i,s in enumerate(pending):
                if s["title"].strip().casefold()==title.casefold():
                    return pending.pop(i)
            return None
        def block(s, heading="Heading1", body="Normal", color=None):
            if s is None:
                return []
            return [paragraph(s["title"],heading,color=color,shade="D2EEFF" if template=="original-2" else None)]+[
                paragraph(line,body,color=color) for line in s["content"].split("\n")]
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
            body.extend(block(summary)+block(skills)+block(exp))
            for s in pending[:]:
                if s["title"].casefold() in ("projects","certifications"):
                    body.extend(block(s))
                    pending.remove(s)
            body.extend(block(edu))
        elif template=="original-2":
            body.append(table([6750,3330],[[paragraph(name,"Title")] if name else [],[paragraph(line) for line in contacts]]))
            body.extend(block(summary))
            if exp or edu:
                body.append(table([4320,1530,4230],[block(exp),[],block(edu)]))
            body.extend(block(skills))
        elif template in ("original-3","original-4","original-6"):
            dark=template=="original-6"
            color="FFFFFF" if dark else None
            side_heading="Heading1Alt" if dark else "Heading1"
            side_body="Whitetext" if dark else "Normal"
            sidebar=[]
            if template=="original-3":
                sidebar.extend(block(take("Objective")))
            if dark and name:
                sidebar.append(paragraph("".join(part[0] for part in name.split()[:2]),"Title",color="D14140",shade="FFFFFF"))
            if contacts:
                sidebar.append(paragraph("Contact",side_heading,color=color))
                sidebar.extend(paragraph(line,side_body,color=color) for line in contacts)
            if not dark:
                sidebar.extend(block(edu,side_heading,side_body,color)+block(skills,side_heading,side_body,color))
                edu=skills=None
            main=[]
            if name:
                if template=="original-4":
                    body.append(table([width],[[paragraph(name,"Title")]],fill="E5D3C3"))
                else:
                    main.append(paragraph(name,"Subtitle" if dark else "Title"))
            main.extend(block(summary)+block(exp)+block(edu)+block(skills))
            for s in pending:
                main.extend(block(s))
            pending=[]
            widths={"original-3":[3692,737,6371],"original-4":[3294,432,6354],"original-6":[2497,867,7436]}[template]
            # Normalize widths to the original page's printable width.
            widths[-1]=width-sum(widths[:-1])
            body.append(table(widths,[sidebar,[],main],fill="D14140" if dark else "D3CCF8" if template=="original-3" else None))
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
        for path,kind,ctype in (
            ("word/styles.xml","styles","application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"),
            ("word/fontTable.xml","fontTable","application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"),
            ("word/theme/theme1.xml","theme","application/vnd.openxmlformats-officedocument.theme+xml"),
        ):
            if path in z.namelist():
                parts[path]=z.read(path)
                rels.append('<Relationship Id="rId%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/%s" Target="%s"/>'%(len(rels)+1,kind,path[5:]))
                overrides.append(("/"+path,ctype))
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
