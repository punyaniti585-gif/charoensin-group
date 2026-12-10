import type { LanguageCode } from "@/data/languages";

/* ==========================================================================
   404 page (app/not-found.tsx) — phrases
   Thai key → [en, zh-CN, zh-TW, ja]. The three shortcut labels that are also
   menu items ("ธุรกิจของเรา", "ติดต่อเรา") come from i18n/menu.ts.
   ========================================================================== */

type Lang = Exclude<LanguageCode, "th">;

const table: Record<string, [string, string, string, string]> = {
  "ไม่พบหน้า": ["Page not found", "页面不存在", "頁面不存在", "ページが見つかりません"],
  "ไม่พบหน้าที่คุณต้องการ": [
    "We couldn't find that page",
    "找不到您要访问的页面",
    "找不到您要造訪的頁面",
    "お探しのページが見つかりません",
  ],
  "หน้านี้อาจถูกย้าย เปลี่ยนชื่อ หรือไม่มีอยู่แล้ว เลือกทางลัดด้านล่างเพื่อไปต่อได้เลย": [
    "The page may have been moved, renamed or removed. Pick a shortcut below to carry on.",
    "该页面可能已被移动、更名或删除。请从下方快捷入口继续浏览。",
    "該頁面可能已被移動、更名或刪除。請從下方捷徑繼續瀏覽。",
    "ページが移動・名称変更・削除された可能性があります。下のショートカットからお進みください。",
  ],
  "กลับหน้าแรก": ["Back to home", "返回首页", "返回首頁", "ホームに戻る"],
  "ทางลัดไปยังหน้าหลัก": ["Shortcuts to main pages", "主要页面快捷入口", "主要頁面捷徑", "主要ページへのショートカット"],
};

const LANGS: Lang[] = ["en", "zh-CN", "zh-TW", "ja"];
export const notFoundPhrases = Object.fromEntries(
  LANGS.map((l, i) => [l, Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v[i]]))]),
) as Record<Lang, Record<string, string>>;
