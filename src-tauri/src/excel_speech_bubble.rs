use crate::export_xlsx::{ExcelExportSpeechBubbleLeader, ExcelExportSpeechBubbleShape};

const EMU_PER_PX: u64 = 9525;
/// 先頭文行（row 0）の高さ（36pt = 48px）。
const TITLE_ROW_HEIGHT_PX: u32 = 48;
/// Excel 吹き出し箱の枠線幅（origin/develop と同じ 12700 EMU）。
const BOX_LINE_WIDTH_EMU: u64 = 12700;
/// Excel 吹き出しリーダー線幅（origin/develop と同じ 14288 EMU）。
const LEADER_LINE_WIDTH_EMU: u64 = 14288;

/// 吹き出し・リーダー線の幾何と既定の線幅（色・フォントはペイロード側）。
#[derive(Clone, Copy, Debug)]
pub(crate) struct SpeechBubbleDrawConfig {
    pub box_geom: &'static str,
    pub box_line_width_emu: u64,
    pub leader_line_width_emu: u64,
}

impl Default for SpeechBubbleDrawConfig {
    fn default() -> Self {
        Self {
            box_geom: "roundRect",
            box_line_width_emu: BOX_LINE_WIDTH_EMU,
            leader_line_width_emu: LEADER_LINE_WIDTH_EMU,
        }
    }
}

/// Excel シート上の行番号ごとの高さ（吹き出しの縦アンカー用）。
#[derive(Clone, Copy, Debug)]
pub(crate) struct SpeechBubbleRowLayout {
    pub milestone_row_count: u32,
    pub body_row_height_px: u32,
    pub header_row_height_px: u32,
}

impl SpeechBubbleRowLayout {
    fn header_row_index(self) -> u32 {
        1 + self.milestone_row_count
    }

    fn row_height_px(self, row: u32) -> u32 {
        if row == 0 {
            TITLE_ROW_HEIGHT_PX
        } else if row < self.header_row_index() {
            self.body_row_height_px
        } else if row == self.header_row_index() {
            self.header_row_height_px
        } else {
            self.body_row_height_px
        }
        .max(1)
    }
}

/// 等幅の日付列のうち、列内オフセットと幅から終端の列と列内オフセット（px）を求める。
fn horizontal_span_end_px(
    start_col: u32,
    start_col_off_px: u32,
    span_width_px: u32,
    date_col_width_px: u32,
) -> (u32, u32) {
    let col_w = u64::from(date_col_width_px.max(1));
    let mut col = start_col;
    let mut x2 = u64::from(start_col_off_px) + u64::from(span_width_px.max(1));
    while x2 >= col_w {
        x2 -= col_w;
        col += 1;
    }
    (col, x2 as u32)
}

/// 列内オフセットが列幅を超えた分を次の列へ繰り上げる。
fn normalize_col_offset_px(
    anchor_col: u32,
    x_offset_px: u32,
    date_col_width_px: u32,
) -> (u32, u32) {
    let col_w = u64::from(date_col_width_px.max(1));
    let mut col = anchor_col;
    let mut off = u64::from(x_offset_px);
    while off >= col_w {
        off -= col_w;
        col += 1;
    }
    (col, off as u32)
}

/// 負の X は日付エリア起点（`anchor_col` の列内 0）へクランプ。正は `normalize_col_offset_px` へ進める。
fn anchor_col_off_from_signed_px(
    anchor_col: u32,
    x_offset_px: i32,
    date_col_width_px: u32,
) -> (u32, u32) {
    let clamped = i64::from(x_offset_px).max(0) as u32;
    normalize_col_offset_px(anchor_col, clamped, date_col_width_px)
}

fn clamped_x_offset_px_for_span(x_offset_px: i32) -> u32 {
    i64::from(x_offset_px).max(0) as u32
}

fn vertical_span_end_px(
    start_row: u32,
    start_row_off_px: u32,
    span_height_px: u32,
    row_layout: SpeechBubbleRowLayout,
) -> (u32, u32) {
    let mut row = start_row;
    let mut y2 = u64::from(start_row_off_px) + u64::from(span_height_px.max(1));
    loop {
        let row_h = u64::from(row_layout.row_height_px(row));
        if y2 < row_h {
            break;
        }
        y2 -= row_h;
        row += 1;
    }
    (row, y2 as u32)
}

/// 行内オフセットがその行の高さを超えた分を次の行へ繰り上げる（列の `normalize_col_offset_px` と同型）。
fn normalize_row_offset_px(
    anchor_row: u32,
    y_offset_px: u32,
    row_layout: SpeechBubbleRowLayout,
) -> (u32, u32) {
    let mut row = anchor_row;
    let mut off = u64::from(y_offset_px);
    loop {
        let row_h = u64::from(row_layout.row_height_px(row));
        if off < row_h {
            break;
        }
        off -= row_h;
        row += 1;
    }
    (row, off as u32)
}

/// 負のオフセットは従来どおり `body_row_height_px` で繰り上げ、正は `normalize_row_offset_px` で次行へ進める。
fn anchor_row_off_from_signed_px(
    row: u32,
    offset_px: i32,
    row_layout: SpeechBubbleRowLayout,
) -> (u32, u32) {
    let body_row_height = i64::from(row_layout.body_row_height_px.max(1));
    let mut anchor_row = i64::from(row);
    let mut offset = i64::from(offset_px);
    while offset < 0 {
        if anchor_row <= 0 {
            offset = 0;
            break;
        }
        anchor_row -= 1;
        offset += body_row_height;
    }
    normalize_row_offset_px(anchor_row as u32, offset as u32, row_layout)
}

fn anchor_corner_xml(col: u32, row: u32, col_off: u64, row_off: u64) -> String {
    format!(
        "<xdr:col>{col}</xdr:col><xdr:colOff>{col_off}</xdr:colOff><xdr:row>{row}</xdr:row><xdr:rowOff>{row_off}</xdr:rowOff>"
    )
}

fn escape_xml_text(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

struct SpeechBubbleBoxPlacement {
    anchor_col: u32,
    x_offset_px: i32,
    row: u32,
    y_offset_px: i32,
    width_px: u32,
    height_px: u32,
    date_column_width_px: u32,
    row_layout: SpeechBubbleRowLayout,
}

/// 日付エリア内の矩形を twoCellAnchor の from / to に変換する。
fn speech_bubble_box_anchors(placement: &SpeechBubbleBoxPlacement) -> (String, String) {
    let width_px = placement.width_px.max(5);
    let height_px = placement.height_px.max(5);
    let start_x_px = clamped_x_offset_px_for_span(placement.x_offset_px);
    let (from_col, from_col_off_px) = anchor_col_off_from_signed_px(
        placement.anchor_col,
        placement.x_offset_px,
        placement.date_column_width_px,
    );
    let (to_col, to_col_off_px) = horizontal_span_end_px(
        placement.anchor_col,
        start_x_px,
        width_px,
        placement.date_column_width_px,
    );
    let (from_row, from_row_off_px) = anchor_row_off_from_signed_px(
        placement.row,
        placement.y_offset_px,
        placement.row_layout,
    );
    let (to_row, to_row_off_px) = vertical_span_end_px(
        from_row,
        from_row_off_px,
        height_px,
        placement.row_layout,
    );

    let from_anchor = anchor_corner_xml(
        from_col,
        from_row,
        u64::from(from_col_off_px) * EMU_PER_PX,
        u64::from(from_row_off_px) * EMU_PER_PX,
    );
    let to_anchor = anchor_corner_xml(
        to_col,
        to_row,
        u64::from(to_col_off_px) * EMU_PER_PX,
        u64::from(to_row_off_px) * EMU_PER_PX,
    );
    (from_anchor, to_anchor)
}

/// リーダー端点を日付列・行に独立して変換する。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct SpeechBubblePointCorner {
    col: u32,
    row: u32,
    col_off: u64,
    row_off: u64,
}

fn corner_to_anchor_xml(corner: SpeechBubblePointCorner) -> String {
    anchor_corner_xml(corner.col, corner.row, corner.col_off, corner.row_off)
}

fn corner_horizontal_x(corner: SpeechBubblePointCorner, date_col_width_emu: u64) -> u64 {
    corner.col as u64 * date_col_width_emu + corner.col_off
}

fn speech_bubble_absolute_y(corner: SpeechBubblePointCorner, row_layout: SpeechBubbleRowLayout) -> u64 {
    let mut y = 0u64;
    for r in 0..corner.row {
        y += u64::from(row_layout.row_height_px(r)) * EMU_PER_PX;
    }
    y + corner.row_off
}

fn y_to_speech_row_off(y: u64, row_layout: SpeechBubbleRowLayout) -> (u32, u64) {
    let mut row = 0u32;
    let mut rem = y;
    loop {
        let h = u64::from(row_layout.row_height_px(row)) * EMU_PER_PX;
        if rem < h {
            return (row, rem);
        }
        rem -= h;
        row += 1;
    }
}

fn extend_corner_col_by_emu(
    corner: &mut SpeechBubblePointCorner,
    delta_emu: u64,
    date_column_width_px: u32,
) {
    let col_w = u64::from(date_column_width_px.max(1)) * EMU_PER_PX;
    let mut col = corner.col;
    let mut off = corner.col_off + delta_emu;
    while off >= col_w {
        off -= col_w;
        col += 1;
    }
    corner.col = col;
    corner.col_off = off;
}

fn extend_corner_row_by_emu(corner: &mut SpeechBubblePointCorner, delta_emu: u64, row_layout: SpeechBubbleRowLayout) {
    let y = speech_bubble_absolute_y(*corner, row_layout) + delta_emu;
    let (row, off) = y_to_speech_row_off(y, row_layout);
    corner.row = row;
    corner.row_off = off;
}

fn speech_bubble_point_corner(
    anchor_col: u32,
    x_offset_px: i32,
    row: u32,
    y_offset_px: i32,
    date_column_width_px: u32,
    row_layout: SpeechBubbleRowLayout,
) -> SpeechBubblePointCorner {
    let (col, col_off_px) =
        anchor_col_off_from_signed_px(anchor_col, x_offset_px, date_column_width_px);
    let (anchor_row, row_off_px) =
        anchor_row_off_from_signed_px(row, y_offset_px, row_layout);
    SpeechBubblePointCorner {
        col,
        row: anchor_row,
        col_off: u64::from(col_off_px) * EMU_PER_PX,
        row_off: u64::from(row_off_px) * EMU_PER_PX,
    }
}

/// 論理端点の top-left / bottom-right と flip を、可変行高のレイアウトで求める。
fn speech_bubble_leader_bounds(
    start: SpeechBubblePointCorner,
    end: SpeechBubblePointCorner,
    date_column_width_px: u32,
    row_layout: SpeechBubbleRowLayout,
) -> (SpeechBubblePointCorner, SpeechBubblePointCorner, bool, bool) {
    let date_col_w_emu = u64::from(date_column_width_px.max(1)) * EMU_PER_PX;
    let flip_h = corner_horizontal_x(start, date_col_w_emu) > corner_horizontal_x(end, date_col_w_emu);
    let flip_v = speech_bubble_absolute_y(start, row_layout) > speech_bubble_absolute_y(end, row_layout);

    let (left_col, left_off, right_col, right_off) =
        if corner_horizontal_x(start, date_col_w_emu) <= corner_horizontal_x(end, date_col_w_emu) {
            (start.col, start.col_off, end.col, end.col_off)
        } else {
            (end.col, end.col_off, start.col, start.col_off)
        };
    let sy = speech_bubble_absolute_y(start, row_layout);
    let ey = speech_bubble_absolute_y(end, row_layout);
    let (top_y, bottom_y) = if sy <= ey { (sy, ey) } else { (ey, sy) };
    let (top_row, top_off) = y_to_speech_row_off(top_y, row_layout);
    let (bottom_row, bottom_off) = y_to_speech_row_off(bottom_y, row_layout);

    let from = SpeechBubblePointCorner {
        col: left_col,
        col_off: left_off,
        row: top_row,
        row_off: top_off,
    };
    let mut to = SpeechBubblePointCorner {
        col: right_col,
        col_off: right_off,
        row: bottom_row,
        row_off: bottom_off,
    };
    if from.col == to.col && from.col_off == to.col_off {
        extend_corner_col_by_emu(&mut to, EMU_PER_PX, date_column_width_px);
    }
    if from.row == to.row && from.row_off == to.row_off {
        extend_corner_row_by_emu(&mut to, EMU_PER_PX, row_layout);
    }
    (from, to, flip_h, flip_v)
}

pub(crate) fn build_speech_bubble_leader_anchor(
    leader: &ExcelExportSpeechBubbleLeader,
    drawing_index: u32,
    date_column_width_px: u32,
    row_layout: SpeechBubbleRowLayout,
) -> String {
    let config = SpeechBubbleDrawConfig::default();
    let start = speech_bubble_point_corner(
        leader.from_anchor_col,
        leader.from_x_offset_px,
        leader.from_row,
        leader.from_y_offset_px,
        date_column_width_px,
        row_layout,
    );
    let end = speech_bubble_point_corner(
        leader.to_anchor_col,
        leader.to_x_offset_px,
        leader.to_row,
        leader.to_y_offset_px,
        date_column_width_px,
        row_layout,
    );
    let (from_corner, to_corner, flip_h, flip_v) =
        speech_bubble_leader_bounds(start, end, date_column_width_px, row_layout);
    let from_anchor = corner_to_anchor_xml(from_corner);
    let to_anchor = corner_to_anchor_xml(to_corner);
    let flip_h_attr = if flip_h { "1" } else { "0" };
    let flip_v_attr = if flip_v { "1" } else { "0" };
    let cnv_id = drawing_index + 1;
    let rgb = leader.stroke_rgb.trim_start_matches('#');
    format!(
        r#"<xdr:twoCellAnchor><xdr:from>{from_anchor}</xdr:from><xdr:to>{to_anchor}</xdr:to><xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="{cnv_id}" name="Speech bubble leader {drawing_index}"/><xdr:cNvSpPr/></xdr:nvSpPr><xdr:spPr><a:xfrm flipH="{flip_h_attr}" flipV="{flip_v_attr}"><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom><a:ln w="{leader_w}"><a:solidFill><a:srgbClr val="{rgb}"/></a:solidFill></a:ln><a:noFill/></xdr:spPr><xdr:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="en-US"/></a:p></xdr:txBody></xdr:sp><xdr:clientData/></xdr:twoCellAnchor>"#,
        from_anchor = from_anchor,
        to_anchor = to_anchor,
        flip_h_attr = flip_h_attr,
        flip_v_attr = flip_v_attr,
        cnv_id = cnv_id,
        leader_w = config.leader_line_width_emu,
        rgb = rgb,
        drawing_index = drawing_index,
    )
}

pub(crate) fn build_speech_bubble_shape_anchor(
    shape: &ExcelExportSpeechBubbleShape,
    drawing_index: u32,
    date_column_width_px: u32,
    row_layout: SpeechBubbleRowLayout,
) -> String {
    let config = SpeechBubbleDrawConfig::default();
    let width_px = shape.width_px.max(5);
    let height_px = shape.height_px.max(5);
    let placement = SpeechBubbleBoxPlacement {
        anchor_col: shape.anchor_col,
        x_offset_px: shape.x_offset_px,
        row: shape.row,
        y_offset_px: shape.y_offset_px,
        width_px,
        height_px,
        date_column_width_px,
        row_layout,
    };
    let (from_anchor, to_anchor) = speech_bubble_box_anchors(&placement);
    let width = u64::from(width_px) * EMU_PER_PX;
    let height = u64::from(height_px) * EMU_PER_PX;
    let cnv_id = drawing_index + 1;
    let fill = shape.fill_rgb.trim_start_matches('#');
    let border = shape.border_rgb.trim_start_matches('#');
    let text_rgb = shape.text_rgb.trim_start_matches('#');
    let text = escape_xml_text(&shape.text);
    let font_sz = shape.font_size_pt * 100;
    let bold = if shape.bold { 1 } else { 0 };
    let wrap = if shape.collapsed_marker { "none" } else { "square" };
    format!(
        r#"<xdr:twoCellAnchor><xdr:from>{from_anchor}</xdr:from><xdr:to>{to_anchor}</xdr:to><xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="{cnv_id}" name="Speech bubble {drawing_index}"/><xdr:cNvSpPr txBox="1"/></xdr:nvSpPr><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="{width}" cy="{height}"/></a:xfrm><a:prstGeom prst="{box_geom}"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="{fill}"/></a:solidFill><a:ln w="{box_line_w}"><a:solidFill><a:srgbClr val="{border}"/></a:solidFill></a:ln></xdr:spPr><xdr:txBody><a:bodyPr wrap="{wrap}" anchor="ctr" rtlCol="0"/><a:lstStyle/><a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="ja-JP" sz="{font_sz}" b="{bold}" i="0" u="none" strike="noStrike"><a:solidFill><a:srgbClr val="{text_rgb}"/></a:solidFill><a:latin typeface="+mn-lt"/><a:ea typeface="+mn-ea"/></a:rPr><a:t>{text}</a:t></a:r></a:p></xdr:txBody></xdr:sp><xdr:clientData/></xdr:twoCellAnchor>"#,
        from_anchor = from_anchor,
        to_anchor = to_anchor,
        width = width,
        height = height,
        box_geom = config.box_geom,
        box_line_w = config.box_line_width_emu,
        cnv_id = cnv_id,
        fill = fill,
        border = border,
        text_rgb = text_rgb,
        text = text,
        font_sz = font_sz,
        bold = bold,
        wrap = wrap,
        drawing_index = drawing_index,
    )
}

#[cfg(test)]
mod tests {
    use super::*;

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

    fn anchor_from_block(xml: &str) -> &str {
        let start = xml.find("<xdr:from>").unwrap() + "<xdr:from>".len();
        let end = xml[start..].find("</xdr:from>").unwrap() + start;
        &xml[start..end]
    }

    fn anchor_to_block(xml: &str) -> &str {
        let start = xml.find("<xdr:to>").unwrap() + "<xdr:to>".len();
        let end = xml[start..].find("</xdr:to>").unwrap() + start;
        &xml[start..end]
    }

    fn parse_flip_h_v(xml: &str) -> (bool, bool) {
        let xfrm_start = xml.find("<a:xfrm").unwrap();
        let xfrm_end = xml[xfrm_start..].find('>').unwrap() + xfrm_start;
        let xfrm = &xml[xfrm_start..xfrm_end];
        let flip_h = xfrm.contains(r#"flipH="1""#);
        let flip_v = xfrm.contains(r#"flipV="1""#);
        (flip_h, flip_v)
    }

    #[derive(Copy, Clone)]
    struct LeaderAnchorExpect {
        from_col: u32,
        from_col_off: u64,
        from_row: u32,
        from_row_off: u64,
        to_col: u32,
        to_col_off: u64,
        to_row: u32,
        to_row_off: u64,
        flip_h: bool,
        flip_v: bool,
    }

    fn assert_leader_anchor(xml: &str, expect: LeaderAnchorExpect) {
        let from = anchor_from_block(xml);
        let to = anchor_to_block(xml);
        assert_eq!(parse_u32_tag(from, "xdr:col").unwrap(), expect.from_col);
        assert_eq!(parse_u64_tag(from, "xdr:colOff").unwrap(), expect.from_col_off);
        assert_eq!(parse_u32_tag(from, "xdr:row").unwrap(), expect.from_row);
        assert_eq!(parse_u64_tag(from, "xdr:rowOff").unwrap(), expect.from_row_off);
        assert_eq!(parse_u32_tag(to, "xdr:col").unwrap(), expect.to_col);
        assert_eq!(parse_u64_tag(to, "xdr:colOff").unwrap(), expect.to_col_off);
        assert_eq!(parse_u32_tag(to, "xdr:row").unwrap(), expect.to_row);
        assert_eq!(parse_u64_tag(to, "xdr:rowOff").unwrap(), expect.to_row_off);
        let (flip_h, flip_v) = parse_flip_h_v(xml);
        assert_eq!(flip_h, expect.flip_h);
        assert_eq!(flip_v, expect.flip_v);
    }

    fn col_width_emu(date_column_width_px: u32) -> u64 {
        u64::from(date_column_width_px.max(1)) * EMU_PER_PX
    }

    fn test_row_layout(body_row_h: u32) -> SpeechBubbleRowLayout {
        SpeechBubbleRowLayout {
            milestone_row_count: 0,
            body_row_height_px: body_row_h,
            header_row_height_px: body_row_h,
        }
    }

    fn assert_anchor_tags_non_negative(xml: &str) {
        for tag in ["xdr:col", "xdr:row", "xdr:colOff", "xdr:rowOff"] {
            let mut search_from = 0usize;
            while let Some(rel) = xml[search_from..].find(&format!("<{tag}>")) {
                let start = search_from + rel + tag.len() + 2;
                let end_rel = xml[start..].find(&format!("</{tag}>")).unwrap();
                let value = xml[start..start + end_rel].trim();
                assert!(
                    !value.starts_with('-'),
                    "{tag} must not be negative, got {value} in {xml}"
                );
                search_from = start + end_rel;
            }
        }
    }

    fn assert_col_off_within_date_column(block: &str, date_column_width_px: u32) {
        let max = col_width_emu(date_column_width_px);
        if let Some(off) = parse_u64_tag(block, "xdr:colOff") {
            assert!(off < max, "colOff {off} must be < {max}");
        }
    }

    fn assert_anchor_corner(
        block: &str,
        col: u32,
        col_off_px: u32,
        row: u32,
        row_off_px: u32,
    ) {
        assert_eq!(parse_u32_tag(block, "xdr:col").unwrap(), col);
        assert_eq!(
            parse_u64_tag(block, "xdr:colOff").unwrap(),
            u64::from(col_off_px) * EMU_PER_PX
        );
        assert_eq!(parse_u32_tag(block, "xdr:row").unwrap(), row);
        assert_eq!(
            parse_u64_tag(block, "xdr:rowOff").unwrap(),
            u64::from(row_off_px) * EMU_PER_PX
        );
    }

    /// 同一行のリーダーについて、X クランプ後の bbox と flip の期待値（px）を返す。
    fn expected_single_row_leader_bbox_px(
        leader: &ExcelExportSpeechBubbleLeader,
    ) -> (u32, u32, u32, u32, bool, bool) {
        let start_x = i64::from(leader.from_x_offset_px).max(0) as u32;
        let end_x = i64::from(leader.to_x_offset_px).max(0) as u32;
        let (left_x, right_x) = if start_x <= end_x {
            (start_x, end_x)
        } else {
            (end_x, start_x)
        };
        let from_y = leader.from_y_offset_px;
        let to_y = leader.to_y_offset_px;
        let (top_y, bottom_y) = if from_y <= to_y {
            (from_y, to_y)
        } else {
            (to_y, from_y)
        };
        let mut to_col_off = right_x;
        let mut to_row_off = bottom_y;
        if left_x == right_x {
            to_col_off = left_x + 1;
        }
        if top_y == bottom_y {
            to_row_off = bottom_y + 1;
        }
        let flip_h = start_x > end_x;
        let flip_v = from_y > to_y;
        (left_x, top_y as u32, to_col_off, to_row_off as u32, flip_h, flip_v)
    }

    fn assert_single_row_leader_bbox_and_flip(
        leader_xml: &str,
        anchor_col: u32,
        row: u32,
        leader: &ExcelExportSpeechBubbleLeader,
    ) {
        let (from_x, from_y, to_x, to_y, flip_h, flip_v) =
            expected_single_row_leader_bbox_px(leader);
        let lf = anchor_from_block(leader_xml);
        let lt = anchor_to_block(leader_xml);
        assert_anchor_corner(lf, anchor_col, from_x, row, from_y);
        assert_anchor_corner(lt, anchor_col, to_x, row, to_y);
        let (fh, fv) = parse_flip_h_v(leader_xml);
        assert_eq!(fh, flip_h);
        assert_eq!(fv, flip_v);
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_negative_x_box_and_leader_clamp_to_date_origin() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = test_row_layout(BODY_ROW_H);
        let col_w_emu = col_width_emu(DATE_COL_W);

        let shape = ExcelExportSpeechBubbleShape {
            row: 3,
            anchor_col: 4,
            x_offset_px: -132,
            y_offset_px: 0,
            width_px: 160,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "clip".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let shape_xml = build_speech_bubble_shape_anchor(&shape, 1, DATE_COL_W, row_layout);
        assert_anchor_tags_non_negative(&shape_xml);
        let sf = anchor_from_block(&shape_xml);
        let st = anchor_to_block(&shape_xml);
        assert_eq!(parse_u32_tag(sf, "xdr:col").unwrap(), 4);
        assert_eq!(parse_u64_tag(sf, "xdr:colOff").unwrap(), 0);
        assert_eq!(parse_u32_tag(st, "xdr:col").unwrap(), 7);
        assert_eq!(parse_u64_tag(st, "xdr:colOff").unwrap(), 16 * EMU_PER_PX);
        assert!(parse_u64_tag(sf, "xdr:colOff").unwrap() < col_w_emu);
        assert!(parse_u64_tag(st, "xdr:colOff").unwrap() < col_w_emu);

        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: -146,
            from_y_offset_px: 11,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: -20,
            to_y_offset_px: 4,
            stroke_rgb: "E3E6EB".into(),
        };
        let leader_xml =
            build_speech_bubble_leader_anchor(&leader, 2, DATE_COL_W, row_layout);
        assert_anchor_tags_non_negative(&leader_xml);
        assert_single_row_leader_bbox_and_flip(&leader_xml, 4, 3, &leader);
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_negative_x_diagonal_leader_clamps_then_bbox_and_flip() {
        const DATE_COL_W: u32 = 48;
        let row_layout = test_row_layout(22);
        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 2,
            from_anchor_col: 4,
            from_x_offset_px: -146,
            from_y_offset_px: 11,
            to_row: 2,
            to_anchor_col: 4,
            to_x_offset_px: -20,
            to_y_offset_px: 4,
            stroke_rgb: "E3E6EB".into(),
        };
        let leader_xml =
            build_speech_bubble_leader_anchor(&leader, 1, DATE_COL_W, row_layout);
        assert_anchor_tags_non_negative(&leader_xml);
        assert_single_row_leader_bbox_and_flip(&leader_xml, 4, 2, &leader);
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_negative_x_clamps_for_all_five_places() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = test_row_layout(BODY_ROW_H);
        let milestone_layout = SpeechBubbleRowLayout {
            milestone_row_count: 2,
            body_row_height_px: BODY_ROW_H,
            header_row_height_px: BODY_ROW_H,
        };

        struct Case {
            shape: ExcelExportSpeechBubbleShape,
            leader: ExcelExportSpeechBubbleLeader,
            layout: SpeechBubbleRowLayout,
        }

        let base_shape = || ExcelExportSpeechBubbleShape {
            row: 3,
            anchor_col: 4,
            x_offset_px: -100,
            y_offset_px: 0,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "t".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let base_leader = || ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: -80,
            from_y_offset_px: 10,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 20,
            to_y_offset_px: 10,
            stroke_rgb: "CCCCCC".into(),
        };

        let cases = [
            Case {
                shape: base_shape(),
                leader: base_leader(),
                layout: row_layout,
            },
            Case {
                shape: ExcelExportSpeechBubbleShape {
                    x_offset_px: -132,
                    row: 5,
                    ..base_shape()
                },
                leader: ExcelExportSpeechBubbleLeader {
                    from_row: 5,
                    to_row: 5,
                    from_x_offset_px: -146,
                    to_x_offset_px: -20,
                    ..base_leader()
                },
                layout: row_layout,
            },
            Case {
                shape: ExcelExportSpeechBubbleShape {
                    row: 2,
                    x_offset_px: -60,
                    ..base_shape()
                },
                leader: ExcelExportSpeechBubbleLeader {
                    from_row: 2,
                    to_row: 2,
                    from_x_offset_px: -40,
                    to_x_offset_px: -5,
                    ..base_leader()
                },
                layout: milestone_layout,
            },
            Case {
                shape: ExcelExportSpeechBubbleShape {
                    row: 6,
                    x_offset_px: -226,
                    ..base_shape()
                },
                leader: ExcelExportSpeechBubbleLeader {
                    from_row: 6,
                    to_row: 6,
                    from_x_offset_px: -146,
                    to_x_offset_px: -30,
                    ..base_leader()
                },
                layout: row_layout,
            },
            Case {
                shape: ExcelExportSpeechBubbleShape {
                    row: 7,
                    x_offset_px: -90,
                    ..base_shape()
                },
                leader: ExcelExportSpeechBubbleLeader {
                    from_row: 7,
                    to_row: 7,
                    from_x_offset_px: -120,
                    to_x_offset_px: 10,
                    ..base_leader()
                },
                layout: row_layout,
            },
        ];

        const ANCHOR_COL: u32 = 4;
        const BOX_TO_COL: u32 = 5;
        const BOX_TO_COL_OFF_PX: u32 = 32;

        for (idx, case) in cases.iter().enumerate() {
            let shape_xml = build_speech_bubble_shape_anchor(
                &case.shape,
                idx as u32 * 2 + 1,
                DATE_COL_W,
                case.layout,
            );
            assert_anchor_tags_non_negative(&shape_xml);
            let shape_from = anchor_from_block(&shape_xml);
            let shape_to = anchor_to_block(&shape_xml);
            assert_eq!(parse_u32_tag(shape_from, "xdr:col").unwrap(), ANCHOR_COL);
            assert_eq!(parse_u64_tag(shape_from, "xdr:colOff").unwrap(), 0);
            assert_eq!(parse_u32_tag(shape_to, "xdr:col").unwrap(), BOX_TO_COL);
            assert_eq!(
                parse_u64_tag(shape_to, "xdr:colOff").unwrap(),
                u64::from(BOX_TO_COL_OFF_PX) * EMU_PER_PX
            );
            assert_col_off_within_date_column(shape_from, DATE_COL_W);
            assert_col_off_within_date_column(shape_to, DATE_COL_W);

            let leader_xml = build_speech_bubble_leader_anchor(
                &case.leader,
                idx as u32 * 2 + 2,
                DATE_COL_W,
                case.layout,
            );
            assert_anchor_tags_non_negative(&leader_xml);
            assert_single_row_leader_bbox_and_flip(
                &leader_xml,
                ANCHOR_COL,
                case.leader.from_row,
                &case.leader,
            );
            assert_col_off_within_date_column(anchor_from_block(&leader_xml), DATE_COL_W);
            assert_col_off_within_date_column(anchor_to_block(&leader_xml), DATE_COL_W);
        }

        let collapsed = ExcelExportSpeechBubbleShape {
            row: 3,
            anchor_col: ANCHOR_COL,
            x_offset_px: -146,
            y_offset_px: 0,
            width_px: 18,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "+".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: true,
        };
        let collapsed_xml =
            build_speech_bubble_shape_anchor(&collapsed, 99, DATE_COL_W, row_layout);
        assert_anchor_tags_non_negative(&collapsed_xml);
        let collapsed_from = anchor_from_block(&collapsed_xml);
        let collapsed_to = anchor_to_block(&collapsed_xml);
        assert_eq!(
            parse_u32_tag(collapsed_from, "xdr:col").unwrap(),
            ANCHOR_COL
        );
        assert_eq!(parse_u64_tag(collapsed_from, "xdr:colOff").unwrap(), 0);
        assert_eq!(parse_u32_tag(collapsed_to, "xdr:col").unwrap(), ANCHOR_COL);
        assert_eq!(
            parse_u64_tag(collapsed_to, "xdr:colOff").unwrap(),
            18 * EMU_PER_PX
        );
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_out_of_bounds_right_and_bottom_still_builds_valid_anchors() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = test_row_layout(BODY_ROW_H);

        let shape = ExcelExportSpeechBubbleShape {
            row: 3,
            anchor_col: 4,
            x_offset_px: 4144,
            y_offset_px: 400,
            width_px: 160,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "big".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let shape_xml = build_speech_bubble_shape_anchor(&shape, 1, DATE_COL_W, row_layout);
        assert_anchor_tags_non_negative(&shape_xml);
        let sf = anchor_from_block(&shape_xml);
        let st = anchor_to_block(&shape_xml);
        assert_anchor_corner(sf, 90, 16, 21, 4);
        assert_anchor_corner(st, 93, 32, 22, 6);

        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: 4144,
            from_y_offset_px: 400,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 4304,
            to_y_offset_px: 424,
            stroke_rgb: "CCCCCC".into(),
        };
        let leader_xml =
            build_speech_bubble_leader_anchor(&leader, 2, DATE_COL_W, row_layout);
        assert_anchor_tags_non_negative(&leader_xml);
        let lf = anchor_from_block(&leader_xml);
        let lt = anchor_to_block(&leader_xml);
        assert_anchor_corner(lf, 90, 16, 21, 4);
        assert_anchor_corner(lt, 93, 32, 22, 6);
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_negative_y_still_walks_to_previous_row() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = test_row_layout(BODY_ROW_H);
        let shape = ExcelExportSpeechBubbleShape {
            row: 3,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: -10,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "up".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let xml = build_speech_bubble_shape_anchor(&shape, 1, DATE_COL_W, row_layout);
        let from = anchor_from_block(&xml);
        let to = anchor_to_block(&xml);
        assert_anchor_corner(from, 4, 0, 2, BODY_ROW_H - 10);
        assert_anchor_corner(to, 5, 32, 3, 14);

        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: 0,
            from_y_offset_px: -10,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 24,
            to_y_offset_px: -5,
            stroke_rgb: "CCCCCC".into(),
        };
        let leader_xml =
            build_speech_bubble_leader_anchor(&leader, 3, DATE_COL_W, row_layout);
        let leader_from = anchor_from_block(&leader_xml);
        let leader_to = anchor_to_block(&leader_xml);
        assert_anchor_corner(leader_from, 4, 0, 2, BODY_ROW_H - 10);
        assert_anchor_corner(leader_to, 4, 24, 2, BODY_ROW_H - 5);
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_drawing_is_round_rect_and_plain_line() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = test_row_layout(BODY_ROW_H);
        let col_w_emu = col_width_emu(DATE_COL_W);

        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: 0,
            from_y_offset_px: 11,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 24,
            to_y_offset_px: 4,
            stroke_rgb: "E3E6EB".into(),
        };
        let leader_xml =
            build_speech_bubble_leader_anchor(&leader, 10, DATE_COL_W, row_layout);
        assert!(leader_xml.contains("prst=\"line\""));
        assert!(!leader_xml.contains("prst=\"straightConnector1\""));
        assert!(!leader_xml.contains("<a:tailEnd"));
        assert_leader_anchor(
            &leader_xml,
            LeaderAnchorExpect {
                from_col: 4,
                from_col_off: 0,
                from_row: 3,
                from_row_off: 4 * EMU_PER_PX,
                to_col: 4,
                to_col_off: 24 * EMU_PER_PX,
                to_row: 3,
                to_row_off: 11 * EMU_PER_PX,
                flip_h: false,
                flip_v: true,
            },
        );

        let wide_leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: 160,
            from_y_offset_px: 11,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 172,
            to_y_offset_px: 4,
            stroke_rgb: "E3E6EB".into(),
        };
        let wide_leader_xml =
            build_speech_bubble_leader_anchor(&wide_leader, 20, DATE_COL_W, row_layout);
        let lf = anchor_from_block(&wide_leader_xml);
        let lt = anchor_to_block(&wide_leader_xml);
        let from_col = parse_u32_tag(lf, "xdr:col").unwrap();
        let to_col = parse_u32_tag(lt, "xdr:col").unwrap();
        let from_off = parse_u64_tag(lf, "xdr:colOff").unwrap();
        let to_off = parse_u64_tag(lt, "xdr:colOff").unwrap();
        assert!(from_col > wide_leader.from_anchor_col || from_off < col_w_emu);
        assert!(
            to_col > from_col || to_off > from_off,
            "leader endpoints must not collapse to one overflowing offset"
        );
        assert!(from_off < col_w_emu);
        assert!(to_off < col_w_emu);
        let (flip_h, flip_v) = parse_flip_h_v(&wide_leader_xml);
        assert!(!flip_h);
        assert!(flip_v);
        assert_eq!(parse_u64_tag(lf, "xdr:rowOff").unwrap(), 4 * EMU_PER_PX);
        assert_eq!(parse_u64_tag(lt, "xdr:rowOff").unwrap(), 11 * EMU_PER_PX);

        let shape = ExcelExportSpeechBubbleShape {
            row: 3,
            anchor_col: 4,
            x_offset_px: 12,
            y_offset_px: 2,
            width_px: 80,
            height_px: 36,
            fill_rgb: "F8F9FB".into(),
            text_rgb: "1F2937".into(),
            border_rgb: "E3E6EB".into(),
            text: "メモ".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let shape_xml = build_speech_bubble_shape_anchor(&shape, 11, DATE_COL_W, row_layout);
        assert!(shape_xml.contains("prst=\"roundRect\""));
        assert!(shape_xml.contains("<a:t>メモ</a:t>"));
        assert!(shape_xml.contains("sz=\"1100\""));
        assert!(shape_xml.contains("b=\"0\""));
        assert!(!shape_xml.contains("schemeClr val=\"lt1\""));
        assert!(!shape_xml.contains("<xdr:style>"));
        assert!(shape_xml.contains("val=\"1F2937\""));

        let wide_shape = ExcelExportSpeechBubbleShape {
            width_px: 160,
            height_px: 36,
            x_offset_px: 0,
            ..shape.clone()
        };
        let wide_shape_xml =
            build_speech_bubble_shape_anchor(&wide_shape, 21, DATE_COL_W, row_layout);
        let sf = anchor_from_block(&wide_shape_xml);
        let st = anchor_to_block(&wide_shape_xml);
        let shape_from_col = parse_u32_tag(sf, "xdr:col").unwrap();
        let shape_to_col = parse_u32_tag(st, "xdr:col").unwrap();
        let shape_to_off = parse_u64_tag(st, "xdr:colOff").unwrap();
        assert!(
            shape_to_col > shape_from_col,
            "160px-wide bubble must advance to a later column"
        );
        assert!(shape_to_off < col_w_emu);

        let sm = ExcelExportSpeechBubbleShape {
            font_size_pt: 9,
            ..shape.clone()
        };
        let sm_xml = build_speech_bubble_shape_anchor(&sm, 12, DATE_COL_W, row_layout);
        assert!(sm_xml.contains("sz=\"900\""));
        assert!(sm_xml.contains("b=\"0\""));

        let lg_bold = ExcelExportSpeechBubbleShape {
            font_size_pt: 14,
            bold: true,
            text: "大きい".into(),
            ..shape.clone()
        };
        let lg_xml = build_speech_bubble_shape_anchor(&lg_bold, 13, DATE_COL_W, row_layout);
        assert!(lg_xml.contains("sz=\"1400\""));
        assert!(lg_xml.contains("b=\"1\""));

        let collapsed = ExcelExportSpeechBubbleShape {
            text: "+".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: true,
            ..shape
        };
        let collapsed_xml =
            build_speech_bubble_shape_anchor(&collapsed, 14, DATE_COL_W, row_layout);
        assert!(collapsed_xml.contains("<a:t>+</a:t>"));
        assert!(collapsed_xml.contains("sz=\"1100\""));
        assert!(collapsed_xml.contains("b=\"0\""));
        assert!(collapsed_xml.contains("wrap=\"none\""));

        let negative_y = ExcelExportSpeechBubbleShape {
            y_offset_px: -10,
            height_px: 24,
            ..sm
        };
        let neg_xml = build_speech_bubble_shape_anchor(&negative_y, 15, DATE_COL_W, row_layout);
        assert!(neg_xml.contains("<xdr:row>2</xdr:row>"));
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_160px_box_and_leader_span_date_columns() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = test_row_layout(BODY_ROW_H);
        let col_w_emu = col_width_emu(DATE_COL_W);

        let shape = ExcelExportSpeechBubbleShape {
            row: 5,
            anchor_col: 4,
            x_offset_px: 12,
            y_offset_px: 0,
            width_px: 160,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "span".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let xml = build_speech_bubble_shape_anchor(&shape, 1, DATE_COL_W, row_layout);
        let from = anchor_from_block(&xml);
        let to = anchor_to_block(&xml);
        let from_col = parse_u32_tag(from, "xdr:col").unwrap();
        let to_col = parse_u32_tag(to, "xdr:col").unwrap();
        let to_col_off = parse_u64_tag(to, "xdr:colOff").unwrap();
        assert_eq!(from_col, 4);
        assert!(to_col > from_col, "box ending at 12+160 px must cross columns");
        assert!(to_col_off < col_w_emu);

        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 5,
            from_anchor_col: 4,
            from_x_offset_px: 160,
            from_y_offset_px: 20,
            to_row: 5,
            to_anchor_col: 4,
            to_x_offset_px: 172,
            to_y_offset_px: 20,
            stroke_rgb: "333333".into(),
        };
        let leader_xml = build_speech_bubble_leader_anchor(&leader, 2, DATE_COL_W, row_layout);
        let lf = anchor_from_block(&leader_xml);
        let lt = anchor_to_block(&leader_xml);
        let l_from_col = parse_u32_tag(lf, "xdr:col").unwrap();
        let l_to_col = parse_u32_tag(lt, "xdr:col").unwrap();
        let l_from_off = parse_u64_tag(lf, "xdr:colOff").unwrap();
        let l_to_off = parse_u64_tag(lt, "xdr:colOff").unwrap();
        assert!(l_from_col >= 7);
        assert!(l_to_col >= l_from_col);
        assert!(l_from_off < col_w_emu);
        assert!(l_to_off < col_w_emu);
        assert!(
            l_to_col > l_from_col || l_to_off > l_from_off,
            "leader from 160px to 172px must not use one cell with overflow colOff"
        );
        let l_from_row_off = parse_u64_tag(lf, "xdr:rowOff").unwrap();
        let l_to_row_off = parse_u64_tag(lt, "xdr:rowOff").unwrap();
        assert_eq!(l_from_row_off, 20 * EMU_PER_PX);
        assert_eq!(l_to_row_off, 21 * EMU_PER_PX);
        assert!(
            l_to_row_off > l_from_row_off,
            "horizontal leader bbox must have non-zero height"
        );
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_wide_shapes_span_columns_with_srgb_text() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = test_row_layout(BODY_ROW_H);
        let col_w_emu = col_width_emu(DATE_COL_W);
        let cases: &[(i32, u32, u32)] = &[
            (0, 160, 2),
            (12, 160, 3),
            (40, 100, 4),
            (80, 160, 5),
        ];
        for &(x_offset, width, shape_index) in cases {
            let shape = ExcelExportSpeechBubbleShape {
                row: 3,
                anchor_col: 4,
                x_offset_px: x_offset,
                y_offset_px: 0,
                width_px: width,
                height_px: 24,
                fill_rgb: "FFFFFF".into(),
                text_rgb: "111827".into(),
                border_rgb: "3F3F46".into(),
                text: "span".into(),
                font_size_pt: 11,
                bold: false,
                collapsed_marker: false,
            };
            let xml = build_speech_bubble_shape_anchor(
                &shape,
                shape_index,
                DATE_COL_W,
                row_layout,
            );
            assert!(xml.contains("val=\"111827\""));
            assert!(!xml.contains("schemeClr val=\"lt1\""));
            let from = anchor_from_block(&xml);
            let to = anchor_to_block(&xml);
            let from_col = parse_u32_tag(from, "xdr:col").unwrap();
            let to_col = parse_u32_tag(to, "xdr:col").unwrap();
            let to_col_off = parse_u64_tag(to, "xdr:colOff").unwrap();
            if u64::from(x_offset.max(0) as u32) + u64::from(width) > u64::from(DATE_COL_W) {
                assert!(
                    to_col > from_col,
                    "x={x_offset} width={width} must advance columns"
                );
            }
            assert!(to_col_off < col_w_emu);
        }
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_line_widths_are_12700_and_14288() {
        const DATE_COL_W: u32 = 48;
        let row_layout = test_row_layout(22);
        let shape = ExcelExportSpeechBubbleShape {
            row: 3,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: 0,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "w".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let shape_xml = build_speech_bubble_shape_anchor(&shape, 1, DATE_COL_W, row_layout);
        assert!(shape_xml.contains(r#"w="12700""#));
        assert!(!shape_xml.contains(r#"w="9525""#));

        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: 0,
            from_y_offset_px: 10,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 40,
            to_y_offset_px: 10,
            stroke_rgb: "CCCCCC".into(),
        };
        let leader_xml =
            build_speech_bubble_leader_anchor(&leader, 2, DATE_COL_W, row_layout);
        assert!(leader_xml.contains(r#"w="14288""#));
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_positive_y_overflow_advances_body_rows() {
        const DATE_COL_W: u32 = 48;
        const EMU: u64 = 9525;
        let row_layout = SpeechBubbleRowLayout {
            milestone_row_count: 0,
            body_row_height_px: 22,
            header_row_height_px: 22,
        };

        let shape = ExcelExportSpeechBubbleShape {
            row: 6,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: 28,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "y".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let shape_xml = build_speech_bubble_shape_anchor(&shape, 1, DATE_COL_W, row_layout);
        let from = anchor_from_block(&shape_xml);
        let to = anchor_to_block(&shape_xml);
        assert_eq!(parse_u32_tag(from, "xdr:row").unwrap(), 7);
        assert_eq!(parse_u64_tag(from, "xdr:rowOff").unwrap(), 6 * EMU);
        assert_eq!(parse_u32_tag(to, "xdr:row").unwrap(), 8);
        assert_eq!(parse_u64_tag(to, "xdr:rowOff").unwrap(), 8 * EMU);

        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 6,
            from_anchor_col: 4,
            from_x_offset_px: 0,
            from_y_offset_px: 38,
            to_row: 6,
            to_anchor_col: 4,
            to_x_offset_px: 40,
            to_y_offset_px: 38,
            stroke_rgb: "CCCCCC".into(),
        };
        let leader_xml =
            build_speech_bubble_leader_anchor(&leader, 2, DATE_COL_W, row_layout);
        let lf = anchor_from_block(&leader_xml);
        let lt = anchor_to_block(&leader_xml);
        assert_eq!(parse_u32_tag(lf, "xdr:row").unwrap(), 7);
        assert_eq!(parse_u64_tag(lf, "xdr:rowOff").unwrap(), 16 * EMU);
        assert_eq!(parse_u32_tag(lt, "xdr:row").unwrap(), 7);
        assert_eq!(
            parse_u64_tag(lt, "xdr:rowOff").unwrap(),
            16 * EMU + EMU_PER_PX,
            "horizontal leader box needs non-zero height"
        );
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_predecessor_connection_and_second_milestone_y_span_rows() {
        const DATE_COL_W: u32 = 48;
        const EMU: u64 = 9525;
        const BODY_ROW_H: u32 = 22;
        let single_band_layout = test_row_layout(BODY_ROW_H);

        let pred_shape = ExcelExportSpeechBubbleShape {
            row: 6,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: 28,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "pred".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let pred_xml =
            build_speech_bubble_shape_anchor(&pred_shape, 1, DATE_COL_W, single_band_layout);
        let pred_from = anchor_from_block(&pred_xml);
        let pred_from_row = parse_u32_tag(pred_from, "xdr:row").unwrap();
        let pred_from_off = parse_u64_tag(pred_from, "xdr:rowOff").unwrap();
        assert!(pred_from_row > pred_shape.row);
        assert!(pred_from_off < u64::from(BODY_ROW_H) * EMU);

        let conn_shape = ExcelExportSpeechBubbleShape {
            row: 7,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: 37,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "conn".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let conn_xml =
            build_speech_bubble_shape_anchor(&conn_shape, 2, DATE_COL_W, single_band_layout);
        let conn_from = anchor_from_block(&conn_xml);
        let conn_from_row = parse_u32_tag(conn_from, "xdr:row").unwrap();
        let conn_from_off = parse_u64_tag(conn_from, "xdr:rowOff").unwrap();
        assert!(conn_from_row > conn_shape.row);
        assert!(conn_from_off < u64::from(BODY_ROW_H) * EMU);

        let milestone_row_layout = SpeechBubbleRowLayout {
            milestone_row_count: 2,
            body_row_height_px: BODY_ROW_H,
            header_row_height_px: BODY_ROW_H,
        };
        let ms_shape = ExcelExportSpeechBubbleShape {
            row: 2,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: 31,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "ms".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let ms_xml =
            build_speech_bubble_shape_anchor(&ms_shape, 3, DATE_COL_W, milestone_row_layout);
        let ms_from = anchor_from_block(&ms_xml);
        let ms_to = anchor_to_block(&ms_xml);
        assert_eq!(parse_u32_tag(ms_from, "xdr:row").unwrap(), 3);
        assert_eq!(parse_u64_tag(ms_from, "xdr:rowOff").unwrap(), 9 * EMU);
        assert_eq!(parse_u32_tag(ms_to, "xdr:row").unwrap(), 4);
        assert_eq!(parse_u64_tag(ms_to, "xdr:rowOff").unwrap(), 11 * EMU);
        assert!(parse_u64_tag(ms_from, "xdr:rowOff").unwrap() < u64::from(BODY_ROW_H) * EMU);
        assert!(parse_u64_tag(ms_to, "xdr:rowOff").unwrap() < u64::from(BODY_ROW_H) * EMU);

        let conn_leader = ExcelExportSpeechBubbleLeader {
            from_row: 6,
            from_anchor_col: 4,
            from_x_offset_px: 0,
            from_y_offset_px: 49,
            to_row: 6,
            to_anchor_col: 4,
            to_x_offset_px: 40,
            to_y_offset_px: 49,
            stroke_rgb: "CCCCCC".into(),
        };
        let conn_leader_xml = build_speech_bubble_leader_anchor(
            &conn_leader,
            4,
            DATE_COL_W,
            single_band_layout,
        );
        let conn_lf = anchor_from_block(&conn_leader_xml);
        let conn_lt = anchor_to_block(&conn_leader_xml);
        let conn_lf_row_off = parse_u64_tag(conn_lf, "xdr:rowOff").unwrap();
        let conn_lt_row_off = parse_u64_tag(conn_lt, "xdr:rowOff").unwrap();
        assert_eq!(parse_u32_tag(conn_lf, "xdr:row").unwrap(), 8);
        assert_eq!(conn_lf_row_off, 5 * EMU);
        assert_eq!(parse_u32_tag(conn_lt, "xdr:row").unwrap(), 8);
        assert_eq!(conn_lt_row_off, 5 * EMU + EMU_PER_PX);
        assert!(conn_lf_row_off < u64::from(BODY_ROW_H) * EMU);
        assert!(conn_lt_row_off < u64::from(BODY_ROW_H) * EMU);

        let ms43_shape = ExcelExportSpeechBubbleShape {
            row: 2,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: 43,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "ms43".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let ms43_xml = build_speech_bubble_shape_anchor(
            &ms43_shape,
            4,
            DATE_COL_W,
            milestone_row_layout,
        );
        let ms43_from = anchor_from_block(&ms43_xml);
        let ms43_to = anchor_to_block(&ms43_xml);
        assert_eq!(parse_u32_tag(ms43_from, "xdr:row").unwrap(), 3);
        assert_eq!(parse_u64_tag(ms43_from, "xdr:rowOff").unwrap(), 21 * EMU);
        assert_eq!(parse_u32_tag(ms43_to, "xdr:row").unwrap(), 5);
        assert_eq!(parse_u64_tag(ms43_to, "xdr:rowOff").unwrap(), 1 * EMU);
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_month_header_height_used_when_crossing_header() {
        const DATE_COL_W: u32 = 48;
        const EMU: u64 = 9525;
        let row_layout = SpeechBubbleRowLayout {
            milestone_row_count: 2,
            body_row_height_px: 22,
            header_row_height_px: 28,
        };
        let shape = ExcelExportSpeechBubbleShape {
            row: 2,
            anchor_col: 4,
            x_offset_px: 0,
            y_offset_px: 31,
            width_px: 80,
            height_px: 24,
            fill_rgb: "FFFFFF".into(),
            text_rgb: "000000".into(),
            border_rgb: "CCCCCC".into(),
            text: "hdr".into(),
            font_size_pt: 11,
            bold: false,
            collapsed_marker: false,
        };
        let xml = build_speech_bubble_shape_anchor(&shape, 1, DATE_COL_W, row_layout);
        let from = anchor_from_block(&xml);
        let to = anchor_to_block(&xml);
        assert_eq!(parse_u32_tag(from, "xdr:row").unwrap(), 3);
        assert_eq!(parse_u64_tag(from, "xdr:rowOff").unwrap(), 9 * EMU);
        assert_eq!(parse_u32_tag(to, "xdr:row").unwrap(), 4);
        assert_eq!(parse_u64_tag(to, "xdr:rowOff").unwrap(), 5 * EMU);
        assert_ne!(parse_u64_tag(to, "xdr:rowOff").unwrap(), 11 * EMU);
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_leader_bbox_and_flip_all_quadrants_and_axes() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        const EMU: u64 = EMU_PER_PX;
        let row_layout = test_row_layout(BODY_ROW_H);
        let row = 5u32;
        let anchor_col = 4u32;

        struct Case {
            name: &'static str,
            from_x: i32,
            from_y: i32,
            to_x: i32,
            to_y: i32,
            expect: LeaderAnchorExpect,
        }

        let cases = [
            Case {
                name: "down_right",
                from_x: 10,
                from_y: 10,
                to_x: 40,
                to_y: 18,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 10 * EMU,
                    from_row: 5,
                    from_row_off: 10 * EMU,
                    to_col: 4,
                    to_col_off: 40 * EMU,
                    to_row: 5,
                    to_row_off: 18 * EMU,
                    flip_h: false,
                    flip_v: false,
                },
            },
            Case {
                name: "up_right",
                from_x: 10,
                from_y: 18,
                to_x: 40,
                to_y: 10,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 10 * EMU,
                    from_row: 5,
                    from_row_off: 10 * EMU,
                    to_col: 4,
                    to_col_off: 40 * EMU,
                    to_row: 5,
                    to_row_off: 18 * EMU,
                    flip_h: false,
                    flip_v: true,
                },
            },
            Case {
                name: "down_left",
                from_x: 40,
                from_y: 10,
                to_x: 10,
                to_y: 18,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 10 * EMU,
                    from_row: 5,
                    from_row_off: 10 * EMU,
                    to_col: 4,
                    to_col_off: 40 * EMU,
                    to_row: 5,
                    to_row_off: 18 * EMU,
                    flip_h: true,
                    flip_v: false,
                },
            },
            Case {
                name: "up_left",
                from_x: 40,
                from_y: 18,
                to_x: 10,
                to_y: 10,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 10 * EMU,
                    from_row: 5,
                    from_row_off: 10 * EMU,
                    to_col: 4,
                    to_col_off: 40 * EMU,
                    to_row: 5,
                    to_row_off: 18 * EMU,
                    flip_h: true,
                    flip_v: true,
                },
            },
            Case {
                name: "horizontal_ltr",
                from_x: 10,
                from_y: 12,
                to_x: 42,
                to_y: 12,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 10 * EMU,
                    from_row: 5,
                    from_row_off: 12 * EMU,
                    to_col: 4,
                    to_col_off: 42 * EMU,
                    to_row: 5,
                    to_row_off: 13 * EMU,
                    flip_h: false,
                    flip_v: false,
                },
            },
            Case {
                name: "horizontal_rtl",
                from_x: 42,
                from_y: 12,
                to_x: 10,
                to_y: 12,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 10 * EMU,
                    from_row: 5,
                    from_row_off: 12 * EMU,
                    to_col: 4,
                    to_col_off: 42 * EMU,
                    to_row: 5,
                    to_row_off: 13 * EMU,
                    flip_h: true,
                    flip_v: false,
                },
            },
            Case {
                name: "vertical_down",
                from_x: 20,
                from_y: 8,
                to_x: 20,
                to_y: 20,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 20 * EMU,
                    from_row: 5,
                    from_row_off: 8 * EMU,
                    to_col: 4,
                    to_col_off: 21 * EMU,
                    to_row: 5,
                    to_row_off: 20 * EMU,
                    flip_h: false,
                    flip_v: false,
                },
            },
            Case {
                name: "vertical_up",
                from_x: 20,
                from_y: 20,
                to_x: 20,
                to_y: 8,
                expect: LeaderAnchorExpect {
                    from_col: 4,
                    from_col_off: 20 * EMU,
                    from_row: 5,
                    from_row_off: 8 * EMU,
                    to_col: 4,
                    to_col_off: 21 * EMU,
                    to_row: 5,
                    to_row_off: 20 * EMU,
                    flip_h: false,
                    flip_v: true,
                },
            },
        ];

        for (i, case) in cases.iter().enumerate() {
            let leader = ExcelExportSpeechBubbleLeader {
                from_row: row,
                from_anchor_col: anchor_col,
                from_x_offset_px: case.from_x,
                from_y_offset_px: case.from_y,
                to_row: row,
                to_anchor_col: anchor_col,
                to_x_offset_px: case.to_x,
                to_y_offset_px: case.to_y,
                stroke_rgb: "000000".into(),
            };
            let xml =
                build_speech_bubble_leader_anchor(&leader, i as u32, DATE_COL_W, row_layout);
            assert_leader_anchor(&xml, case.expect);
            let from = anchor_from_block(&xml);
            let to = anchor_to_block(&xml);
            assert!(
                parse_u64_tag(to, "xdr:colOff").unwrap() > parse_u64_tag(from, "xdr:colOff").unwrap()
                    || parse_u32_tag(to, "xdr:col").unwrap() > parse_u32_tag(from, "xdr:col").unwrap(),
                "{} must have non-zero width",
                case.name
            );
            assert!(
                parse_u64_tag(to, "xdr:rowOff").unwrap() > parse_u64_tag(from, "xdr:rowOff").unwrap()
                    || parse_u32_tag(to, "xdr:row").unwrap() > parse_u32_tag(from, "xdr:row").unwrap(),
                "{} must have non-zero height",
                case.name
            );
        }
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_cross_row_up_right_leader_bbox_and_flip_v() {
        const DATE_COL_W: u32 = 48;
        const BODY_ROW_H: u32 = 22;
        let row_layout = SpeechBubbleRowLayout {
            milestone_row_count: 0,
            body_row_height_px: BODY_ROW_H,
            header_row_height_px: BODY_ROW_H,
        };
        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: 10,
            from_y_offset_px: 14,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 40,
            to_y_offset_px: -20,
            stroke_rgb: "E3E6EB".into(),
        };
        let xml =
            build_speech_bubble_leader_anchor(&leader, 1, DATE_COL_W, row_layout);
        assert_leader_anchor(
            &xml,
            LeaderAnchorExpect {
                from_col: 4,
                from_col_off: 10 * EMU_PER_PX,
                from_row: 2,
                from_row_off: 2 * EMU_PER_PX,
                to_col: 4,
                to_col_off: 40 * EMU_PER_PX,
                to_row: 3,
                to_row_off: 14 * EMU_PER_PX,
                flip_h: false,
                flip_v: true,
            },
        );
    }

    // feature: EXPORT-01, EDIT-24
    #[test]
    fn speech_bubble_header_row_height_used_for_cross_row_up_right_leader() {
        const DATE_COL_W: u32 = 48;
        let row_layout = SpeechBubbleRowLayout {
            milestone_row_count: 2,
            body_row_height_px: 22,
            header_row_height_px: 28,
        };
        let leader = ExcelExportSpeechBubbleLeader {
            from_row: 3,
            from_anchor_col: 4,
            from_x_offset_px: 10,
            from_y_offset_px: 24,
            to_row: 3,
            to_anchor_col: 4,
            to_x_offset_px: 40,
            to_y_offset_px: -10,
            stroke_rgb: "E3E6EB".into(),
        };
        let xml =
            build_speech_bubble_leader_anchor(&leader, 1, DATE_COL_W, row_layout);
        assert_leader_anchor(
            &xml,
            LeaderAnchorExpect {
                from_col: 4,
                from_col_off: 10 * EMU_PER_PX,
                from_row: 2,
                from_row_off: 12 * EMU_PER_PX,
                to_col: 4,
                to_col_off: 40 * EMU_PER_PX,
                to_row: 3,
                to_row_off: 24 * EMU_PER_PX,
                flip_h: false,
                flip_v: true,
            },
        );
    }
}
