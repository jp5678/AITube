// 학습 기록을 문서 파일(.docx)로 만든다. Google 문서, 한글, Word에서 열린다. 외부 프로그램 없이 브라우저 안에서 만든다.
AIN.docx = (function () {
  const TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const PACK = 'http://schemas.openxmlformats.org/package/2006';
  const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const FONT = '맑은 고딕';
  const TABLE_WIDTH = 9026; // A4에서 여백을 뺀 너비(1/20포인트)
  // 문서 파일에 넣을 수 없는 제어 문자는 지운다.
  const safe = (s) => AIN.core.escape(String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1'));

  const run = (text, bold) => `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}${safe(text).split(/\r\n|\r|\n/).map((t) => `<w:t xml:space="preserve">${t}</w:t>`).join('<w:br/>')}</w:r>`;
  const para = (text, style, bold) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${run(text, bold)}</w:p>`;
  function table({ widths, rows }) {
    const sum = widths.reduce((a, b) => a + b, 0);
    const size = widths.map((w) => Math.round((w / sum) * TABLE_WIDTH));
    const edge = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((k) => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="BBBBBB"/>`).join('');
    const cell = (text, i, head) => `<w:tc><w:tcPr><w:tcW w:w="${size[i]}" w:type="dxa"/></w:tcPr>${para(text, '', head)}</w:tc>`;
    return `<w:tbl><w:tblPr><w:tblW w:w="${TABLE_WIDTH}" w:type="dxa"/><w:tblBorders>${edge}</w:tblBorders></w:tblPr><w:tblGrid>${size.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>`
      + `${rows.map((r, n) => `<w:tr>${r.map((t, i) => cell(t, i, n === 0)).join('')}</w:tr>`).join('')}</w:tbl>${para('')}`;
  }
  const style = (id, name, size, space, extra) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${space}" w:after="120"/>${extra}</w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const styles = () => `${HEAD}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:eastAsia="${FONT}"/><w:sz w:val="21"/><w:lang w:val="en-US" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>${style('Title', 'Title', 40, 0, '')}${style('Heading1', 'heading 1', 30, 360, '<w:outlineLvl w:val="0"/>')}${style('Heading2', 'heading 2', 24, 240, '<w:outlineLvl w:val="1"/>')}</w:styles>`;
  const relation = (id, type, target) => `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"/>`;
  const relations = (inner) => `${HEAD}<Relationships xmlns="${PACK}/relationships">${inner}</Relationships>`;
  // blocks: { style, text } 문단 또는 { widths, rows } 표
  function parts(blocks) {
    const body = blocks.map((b) => (b.rows ? table(b) : para(b.text, b.style))).join('');
    const part = (name, kind) => `<Override PartName="/word/${name}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${kind}+xml"/>`;
    return {
      '[Content_Types].xml': `${HEAD}<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('document', 'document.main')}${part('styles', 'styles')}</Types>`,
      '_rels/.rels': relations(relation('rId1', 'officeDocument', 'word/document.xml')),
      'word/_rels/document.xml.rels': relations(relation('rId1', 'styles', 'styles.xml')),
      'word/document.xml': `${HEAD}<w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`,
      'word/styles.xml': styles()
    };
  }

  const TABLE = Array.from({ length: 256 }, (_, n) => Array.from({ length: 8 }).reduce((c) => (c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1), n) >>> 0);
  const crc32 = (bytes) => (bytes.reduce((c, b) => TABLE[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
  const u16 = (n) => [n & 255, (n >>> 8) & 255];
  const u32 = (n) => [...u16(n & 65535), ...u16(n >>> 16)];
  const UTF8 = 0x0800;
  const DAY_ONE = 0x0021; // 1980-01-01. 날짜가 꼭 있어야 하는 칸이라 고정값을 쓴다.
  // 압축하지 않고 묶기만 하는 ZIP. docx 파일은 여러 XML을 ZIP으로 묶은 것이다.
  function zip(files) {
    const text = new TextEncoder();
    const list = Object.entries(files).map(([name, body]) => ({ name: text.encode(name), data: text.encode(body) }));
    const info = (f) => [...u16(20), ...u16(UTF8), ...u16(0), ...u16(0), ...u16(DAY_ONE), ...u32(crc32(f.data)), ...u32(f.data.length), ...u32(f.data.length), ...u16(f.name.length), ...u16(0)];
    const local = list.map((f) => [Uint8Array.from([...u32(0x04034b50), ...info(f)]), f.name, f.data]);
    const size = (chunks) => chunks.reduce((n, c) => n + c.length, 0);
    const starts = local.map((_, i) => size(local.slice(0, i).flat()));
    const central = list.map((f, i) => [Uint8Array.from([...u32(0x02014b50), ...u16(20), ...info(f), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(starts[i])]), f.name]);
    const end = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(list.length), ...u16(list.length), ...u32(size(central.flat())), ...u32(size(local.flat())), ...u16(0)]);
    return [...local.flat(), ...central.flat(), end];
  }
  return { TYPE, parts, build: (blocks) => zip(parts(blocks)) };
})();
