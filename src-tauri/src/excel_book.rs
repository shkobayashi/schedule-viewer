//! 書き出した xlsx の XML を読み、図形の契約をテストする。

use std::io::{Cursor, Read};

use zip::ZipArchive;

pub const EMU_PER_PX: u64 = 9525;

pub fn read_zip_entry(bytes: &[u8], name: &str) -> Option<String> {
    let cursor = Cursor::new(bytes);
    let mut archive = ZipArchive::new(cursor).ok()?;
    let mut file = archive.by_name(name).ok()?;
    let mut xml = String::new();
    file.read_to_string(&mut xml).ok()?;
    Some(xml)
}

pub fn drawing_xml(bytes: &[u8]) -> String {
    read_zip_entry(bytes, "xl/drawings/drawing1.xml")
        .expect("xl/drawings/drawing1.xml")
}

pub fn sheet_xml(bytes: &[u8]) -> String {
    read_zip_entry(bytes, "xl/worksheets/sheet1.xml")
        .expect("xl/worksheets/sheet1.xml")
}

pub fn shared_strings_xml(bytes: &[u8]) -> Option<String> {
    read_zip_entry(bytes, "xl/sharedStrings.xml")
}

pub fn workbook_contains_text(bytes: &[u8], text: &str) -> bool {
    if let Some(shared) = shared_strings_xml(bytes) {
        if shared.contains(text) {
            return true;
        }
    }
    sheet_xml(bytes).contains(text)
}

fn parse_u32_tag(block: &str, tag: &str) -> Option<u32> {
    let open = format!("<{tag}>");
    let close = format!("</{tag}>");
    let start = block.find(&open)? + open.len();
    let end = block[start..].find(&close)? + start;
    block[start..end].trim().parse().ok()
}

fn parse_u64_tag(block: &str, tag: &str) -> Option<u64> {
    let open = format!("<{tag}>");
    let close = format!("</{tag}>");
    let start = block.find(&open)? + open.len();
    let end = block[start..].find(&close)? + start;
    block[start..end].trim().parse().ok()
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TwoCellAnchor {
    pub from_col: u32,
    pub from_row: u32,
    pub from_col_off: u64,
    pub from_row_off: u64,
    pub to_col: u32,
    pub to_row: u32,
    pub to_col_off: u64,
    pub to_row_off: u64,
    pub is_bar: bool,
    pub is_connector: bool,
    pub is_line: bool,
    pub bent_connector: bool,
    pub straight_connector: bool,
    pub dotted_pattern: bool,
    pub st_cxn_idx3: bool,
    pub end_cxn_idx1: bool,
    pub triangle_tail: bool,
}

pub fn parse_two_cell_anchors(drawing_xml: &str) -> Vec<TwoCellAnchor> {
    let mut anchors = Vec::new();
    let mut pos = 0usize;
    while let Some(rel) = drawing_xml[pos..].find("<xdr:twoCellAnchor") {
        let abs = pos + rel;
        let end_rel = drawing_xml[abs..]
            .find("</xdr:twoCellAnchor>")
            .map(|e| abs + e + "</xdr:twoCellAnchor>".len());
        let end = end_rel.unwrap_or(drawing_xml.len());
        let chunk = &drawing_xml[abs..end];
        let Some(from_rel) = chunk.find("<xdr:from>") else {
            pos = end;
            continue;
        };
        let from_start = from_rel + "<xdr:from>".len();
        let from_end = chunk[from_start..]
            .find("</xdr:from>")
            .map(|i| from_start + i)
            .unwrap_or(from_start);
        let Some(to_rel) = chunk.find("<xdr:to>") else {
            pos = end;
            continue;
        };
        let to_start = to_rel + "<xdr:to>".len();
        let to_end = chunk[to_start..]
            .find("</xdr:to>")
            .map(|i| to_start + i)
            .unwrap_or(to_start);
        let from_block = &chunk[from_start..from_end];
        let to_block = &chunk[to_start..to_end];
        anchors.push(TwoCellAnchor {
            from_col: parse_u32_tag(from_block, "xdr:col").unwrap_or(0),
            from_row: parse_u32_tag(from_block, "xdr:row").unwrap_or(0),
            from_col_off: parse_u64_tag(from_block, "xdr:colOff").unwrap_or(0),
            from_row_off: parse_u64_tag(from_block, "xdr:rowOff").unwrap_or(0),
            to_col: parse_u32_tag(to_block, "xdr:col").unwrap_or(0),
            to_row: parse_u32_tag(to_block, "xdr:row").unwrap_or(0),
            to_col_off: parse_u64_tag(to_block, "xdr:colOff").unwrap_or(0),
            to_row_off: parse_u64_tag(to_block, "xdr:rowOff").unwrap_or(0),
            is_bar: chunk.contains("<xdr:sp") && !chunk.contains("<xdr:cxnSp"),
            is_connector: chunk.contains("<xdr:cxnSp"),
            is_line: chunk.contains("prst=\"line\""),
            bent_connector: chunk.contains("bentConnector3"),
            straight_connector: chunk.contains("straightConnector1"),
            dotted_pattern: chunk.contains("pct20") || chunk.contains("Dotted20Percent"),
            st_cxn_idx3: chunk.contains("idx=\"3\""),
            end_cxn_idx1: chunk.contains("idx=\"1\""),
            triangle_tail: chunk.contains("type=\"triangle\""),
        });
        pos = end;
    }
    anchors
}

pub fn emu(px: u32) -> u64 {
    u64::from(px) * EMU_PER_PX
}

pub fn anchor_from_inner(block: &str) -> Option<String> {
    let start = block.find("<xdr:from>")? + "<xdr:from>".len();
    let end = block[start..].find("</xdr:from>")? + start;
    Some(block[start..end].to_string())
}

pub fn anchor_to_inner(block: &str) -> Option<String> {
    let start = block.find("<xdr:to>")? + "<xdr:to>".len();
    let end = block[start..].find("</xdr:to>")? + start;
    Some(block[start..end].to_string())
}

fn parse_attr_u32(block: &str, attr: &str) -> Option<u32> {
    let needle = format!("{attr}=\"");
    let start = block.find(&needle)? + needle.len();
    let end = block[start..].find('"')? + start;
    block[start..end].parse().ok()
}

pub fn parse_ext_cx_cy(block: &str) -> Option<(u64, u64)> {
    let pos = block.find("<a:ext ")?;
    let chunk = &block[pos..];
    let cx = parse_attr_u32(chunk, "cx")? as u64;
    let cy = parse_attr_u32(chunk, "cy")? as u64;
    Some((cx, cy))
}

pub fn connector_st_cxn_idx(block: &str) -> Option<u32> {
    let start = block.find("<a:stCxn")?;
    let end = block[start..].find("/>")? + start + 2;
    parse_attr_u32(&block[start..end], "idx")
}

pub fn connector_end_cxn_idx(block: &str) -> Option<u32> {
    let start = block.find("<a:endCxn")?;
    let end = block[start..].find("/>")? + start + 2;
    parse_attr_u32(&block[start..end], "idx")
}

pub fn connector_flip_h_v(block: &str) -> (bool, bool) {
    let flip_h = block.contains("flipH=\"1\"");
    let flip_v = block.contains("flipV=\"1\"");
    (flip_h, flip_v)
}

pub fn bar_anchor_blocks(drawing_xml: &str) -> Vec<String> {
    let mut blocks = Vec::new();
    let mut pos = 0usize;
    while let Some(rel) = drawing_xml[pos..].find("<xdr:twoCellAnchor") {
        let abs = pos + rel;
        let end_rel = drawing_xml[abs..]
            .find("</xdr:twoCellAnchor>")
            .map(|e| abs + e + "</xdr:twoCellAnchor>".len());
        let end = end_rel.unwrap_or(drawing_xml.len());
        let chunk = drawing_xml[abs..end].to_string();
        if chunk.contains("<xdr:sp") && !chunk.contains("<xdr:cxnSp") {
            blocks.push(chunk);
        }
        pos = end;
    }
    blocks
}

pub fn connector_anchor_blocks(drawing_xml: &str) -> Vec<String> {
    let mut blocks = Vec::new();
    let mut pos = 0usize;
    while let Some(rel) = drawing_xml[pos..].find("<xdr:twoCellAnchor") {
        let abs = pos + rel;
        let end_rel = drawing_xml[abs..]
            .find("</xdr:twoCellAnchor>")
            .map(|e| abs + e + "</xdr:twoCellAnchor>".len());
        let end = end_rel.unwrap_or(drawing_xml.len());
        let chunk = drawing_xml[abs..end].to_string();
        if chunk.contains("<xdr:cxnSp") {
            blocks.push(chunk);
        }
        pos = end;
    }
    blocks
}

pub fn line_anchor_blocks(drawing_xml: &str) -> Vec<String> {
    let mut blocks = Vec::new();
    let mut pos = 0usize;
    while let Some(rel) = drawing_xml[pos..].find("<xdr:twoCellAnchor") {
        let abs = pos + rel;
        let end_rel = drawing_xml[abs..]
            .find("</xdr:twoCellAnchor>")
            .map(|e| abs + e + "</xdr:twoCellAnchor>".len());
        let end = end_rel.unwrap_or(drawing_xml.len());
        let chunk = drawing_xml[abs..end].to_string();
        if chunk.contains("prst=\"line\"") {
            blocks.push(chunk);
        }
        pos = end;
    }
    blocks
}

pub fn milestone_merge_refs(sheet: &str) -> Vec<String> {
    let mut refs = Vec::new();
    let mut pos = 0usize;
    while let Some(rel) = sheet[pos..].find("mergeCell ref=\"") {
        let abs = pos + rel + "mergeCell ref=\"".len();
        let end = abs + sheet[abs..].find('"').unwrap_or(sheet.len());
        let reference = sheet[abs..end].to_string();
        if !reference.starts_with("A1:") {
            refs.push(reference);
        }
        pos = end;
    }
    refs
}

fn column_label(col_0: u32) -> String {
    let mut n = col_0 + 1;
    let mut label = String::new();
    while n > 0 {
        let rem = (n - 1) % 26;
        label.insert(0, (b'A' + rem as u8) as char);
        n = (n - 1) / 26;
    }
    label
}

pub fn sheet_cell_ref(row_0: u32, col_0: u32) -> String {
    format!("{}{}", column_label(col_0), row_0 + 1)
}

#[derive(Debug, Clone, PartialEq)]
pub enum SheetCellValue {
    Empty,
    Number(f64),
    SharedStringIndex(usize),
    InlineString(String),
}

pub fn sheet_cell_at(sheet_xml: &str, row_0: u32, col_0: u32) -> SheetCellValue {
    let cell_ref = sheet_cell_ref(row_0, col_0);
    let needle = format!(r#"r="{cell_ref}""#);
    let Some(rel) = sheet_xml.find(&needle) else {
        return SheetCellValue::Empty;
    };
    let start = sheet_xml[..rel].rfind("<c ").unwrap_or(rel);
    let end = sheet_xml[rel..]
        .find("</c>")
        .map(|i| rel + i + "</c>".len())
        .unwrap_or(rel);
    let block = &sheet_xml[start..end];
    let cell_type = if let Some(start) = block.find(" t=\"") {
        let rest = &block[start + 4..];
        rest.split('"').next().map(|s| s.to_string())
    } else if let Some(start) = block.find("t=\"") {
        let rest = &block[start + 3..];
        rest.split('"').next().map(|s| s.to_string())
    } else {
        None
    };
    let value = parse_u32_tag(block, "v").map(f64::from);
    match cell_type.as_deref() {
        Some("s") => {
            let index = value.map(|v| v as usize).unwrap_or(0);
            SheetCellValue::SharedStringIndex(index)
        }
        Some("inlineStr") => SheetCellValue::InlineString(inline_string_in_block(block)),
        Some("str") => SheetCellValue::InlineString(inline_string_in_block(block)),
        _ => match value {
            Some(number) => SheetCellValue::Number(number),
            None => SheetCellValue::Empty,
        },
    }
}

fn inline_string_in_block(block: &str) -> String {
    let open = "<t>";
    let close = "</t>";
    let start = block.find(open).map(|i| i + open.len());
    let end = start.and_then(|s| block[s..].find(close).map(|e| s + e));
    match (start, end) {
        (Some(s), Some(e)) => block[s..e].to_string(),
        _ => String::new(),
    }
}

pub fn shared_string_at(bytes_or_shared: &str, index: usize) -> Option<String> {
    let shared = if bytes_or_shared.contains("<sst") {
        bytes_or_shared.to_string()
    } else {
        return None;
    };
    let mut pos = 0usize;
    let mut current = 0usize;
    while let Some(rel) = shared[pos..].find("<si>") {
        let abs = pos + rel;
        let end = shared[abs..]
            .find("</si>")
            .map(|i| abs + i + "</si>".len())
            .unwrap_or(shared.len());
        if current == index {
            let chunk = &shared[abs..end];
            return Some(inline_string_in_block(chunk));
        }
        current += 1;
        pos = end;
    }
    None
}

pub fn shared_string_in_workbook(bytes: &[u8], index: usize) -> Option<String> {
    let shared = shared_strings_xml(bytes)?;
    shared_string_at(&shared, index)
}

pub fn resolved_sheet_cell(bytes: &[u8], row_0: u32, col_0: u32) -> SheetCellValue {
    let sheet = sheet_xml(bytes);
    match sheet_cell_at(&sheet, row_0, col_0) {
        SheetCellValue::SharedStringIndex(index) => shared_string_in_workbook(bytes, index)
            .map(SheetCellValue::InlineString)
            .unwrap_or(SheetCellValue::Empty),
        other => other,
    }
}

pub fn styles_contains_num_format(bytes: &[u8], code: &str) -> bool {
    read_zip_entry(bytes, "xl/styles.xml")
        .map(|xml| xml.contains(code))
        .unwrap_or(false)
}

fn parse_attr_in_block(block: &str, attr: &str) -> Option<String> {
    let needle = format!(r#"{attr}=""#);
    let start = block.find(&needle)? + needle.len();
    let end = block[start..].find('"')? + start;
    Some(block[start..end].to_string())
}

pub fn sheet_cell_block(sheet_xml: &str, row_0: u32, col_0: u32) -> Option<String> {
    let cell_ref = sheet_cell_ref(row_0, col_0);
    let needle = format!(r#"r="{cell_ref}""#);
    let rel = sheet_xml.find(&needle)?;
    let start = sheet_xml[..rel].rfind("<c ").unwrap_or(rel);
    let end = sheet_xml[rel..]
        .find("</c>")
        .map(|i| rel + i + "</c>".len())?;
    Some(sheet_xml[start..end].to_string())
}

pub fn cell_style_index(bytes: &[u8], row_0: u32, col_0: u32) -> Option<u32> {
    let sheet = sheet_xml(bytes);
    let block = sheet_cell_block(&sheet, row_0, col_0)?;
    parse_attr_in_block(&block, "s")?.parse().ok()
}

pub fn num_format_code_for_style_index(bytes: &[u8], style_index: u32) -> Option<String> {
    let styles = read_zip_entry(bytes, "xl/styles.xml")?;
    let xf_open = "<cellXfs";
    let xf_start = styles.find(xf_open)?;
    let xf_body_start = styles[xf_start..]
        .find('>')
        .map(|i| xf_start + i + 1)?;
    let xf_body_end = styles[xf_body_start..]
        .find("</cellXfs>")
        .map(|i| xf_body_start + i)?;
    let xfs_body = &styles[xf_body_start..xf_body_end];
    let mut xf_index = 0u32;
    let mut pos = 0usize;
    let mut target_xf: Option<&str> = None;
    while let Some(rel) = xfs_body[pos..].find("<xf ") {
        let abs = pos + rel;
        let end = xfs_body[abs..]
            .find("/>")
            .or_else(|| xfs_body[abs..].find("</xf>"))
            .map(|i| abs + i)
            .unwrap_or(xfs_body.len());
        if xf_index == style_index {
            target_xf = Some(&xfs_body[abs..end]);
            break;
        }
        xf_index += 1;
        pos = end;
    }
    let xf = target_xf?;
    let num_fmt_id: u32 = parse_attr_in_block(xf, "numFmtId")?.parse().ok()?;
    if let Some(custom_start) = styles.find("<numFmts") {
        let body_start = styles[custom_start..]
            .find('>')
            .map(|i| custom_start + i + 1)?;
        let body_end = styles[body_start..]
            .find("</numFmts>")
            .map(|i| body_start + i)
            .unwrap_or(styles.len());
        let body = &styles[body_start..body_end];
        let mut pos = 0usize;
        while let Some(rel) = body[pos..].find("<numFmt ") {
            let abs = pos + rel;
            let end = body[abs..]
                .find("/>")
                .map(|i| abs + i)
                .unwrap_or(body.len());
            let chunk = &body[abs..end];
            let id: u32 = parse_attr_in_block(chunk, "numFmtId")?.parse().ok()?;
            if id == num_fmt_id {
                return parse_attr_in_block(chunk, "formatCode");
            }
            pos = end;
        }
    }
    None
}

pub fn sheet_column_width(sheet_xml: &str, col_0: u32) -> Option<f64> {
    let col_num = col_0 + 1;
    let mut pos = 0usize;
    while let Some(rel) = sheet_xml[pos..].find("<col ") {
        let abs = pos + rel;
        let end = sheet_xml[abs..]
            .find("/>")
            .or_else(|| sheet_xml[abs..].find("</col>"))
            .map(|i| abs + i)
            .unwrap_or(sheet_xml.len());
        let chunk = &sheet_xml[abs..end];
        let min: u32 = parse_attr_in_block(chunk, "min")?.parse().ok()?;
        let max: u32 = parse_attr_in_block(chunk, "max")?.parse().ok()?;
        if col_num >= min && col_num <= max {
            return parse_attr_in_block(chunk, "width")?.parse().ok();
        }
        pos = end;
    }
    None
}

pub fn anchor_block_xml(drawing_xml: &str, index: usize) -> Option<String> {
    let mut pos = 0usize;
    let mut count = 0usize;
    while let Some(rel) = drawing_xml[pos..].find("<xdr:twoCellAnchor") {
        let abs = pos + rel;
        let end_rel = drawing_xml[abs..]
            .find("</xdr:twoCellAnchor>")
            .map(|e| abs + e + "</xdr:twoCellAnchor>".len());
        let end = end_rel?;
        let chunk = drawing_xml[abs..end].to_string();
        if count == index {
            return Some(chunk);
        }
        count += 1;
        pos = end;
    }
    None
}
