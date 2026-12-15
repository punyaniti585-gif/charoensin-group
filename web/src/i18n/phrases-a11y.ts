import type { LanguageCode } from "@/data/languages";

/* Accessibility zoom widget (components/common/ZoomControl.tsx) — phrases.
   Thai key → [en, zh-CN, zh-TW, ja]. */

type Lang = Exclude<LanguageCode, "th">;

const table: Record<string, [string, string, string, string]> = {
  "ปรับขนาดการแสดงผล": ["Display size", "调整显示大小", "調整顯示大小", "表示サイズの調整"],
  "ขยายขนาดหน้าจอ": ["Zoom in", "放大", "放大", "拡大"],
  "ย่อขนาดหน้าจอ": ["Zoom out", "缩小", "縮小", "縮小"],
  "คืนค่าขนาดปกติ (100%)": ["Reset to 100%", "恢复默认大小 (100%)", "恢復預設大小 (100%)", "100%に戻す"],
  "พับเก็บ": ["Collapse", "收起", "收起", "閉じる"],
  "กำลังขยายที่ {n}%": ["zoomed to {n}%", "当前缩放 {n}%", "目前縮放 {n}%", "現在 {n}% に拡大中"],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const a11yPhrases = Object.fromEntries(
  LANGS.map((l, i) => [l, Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v[i]]))]),
) as Record<Lang, Record<string, string>>;
